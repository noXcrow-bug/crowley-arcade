/* Whiteout Station: what makes the Rimed the Rimed. Voices, limbs that break, how each one falls, and the two that want something other than you.
   Glazier: keeps its distance and lobs frost that hurts to stand in. It never slows you down.
   Douser: walks past you to smother the furnace. */
Object.assign(XP, { glazier: 20, douser: 30 });
/* ---------- voices: built from a model of a throat, packed in voices.mp3. VOX is [start, length] in seconds ---------- */
const VOX = {"idle0":[0.1,2.0],"idle1":[2.17,1.7],"idle2":[3.94,2.3],"idle3":[6.31,1.5],"idle4":[7.88,1.9],"alert0":[9.85,1.0],"alert1":[10.92,1.0],"alert2":[11.99,1.0],"pain0":[13.06,0.42],"pain1":[13.55,0.36],"pain2":[13.98,0.32],"pain3":[14.37,0.5],"death0":[14.94,1.25],"death1":[16.26,1.25],"death2":[17.58,1.25],"death3":[18.9,1.25],"chit0":[20.22,0.75],"chit1":[21.04,0.75],"chit2":[21.86,0.75],"chit3":[22.68,0.75],"crawl0":[23.5,1.7],"crawl1":[25.27,1.7],"crawl2":[27.04,1.7],"heave0":[28.81,1.05],"heave1":[29.93,1.05],"snap0":[31.05,0.6],"snap1":[31.72,0.6],"snap2":[32.39,0.6],"snap3":[33.06,0.6],"frost0":[33.73,0.9],"frost1":[34.7,0.9]};
const Vox = { bank: null, sets: {}, last: {}, n: 0 }; for (const k in VOX) (Vox.sets[k.slice(0, -1)] = Vox.sets[k.slice(0, -1)] || []).push(k);
Vox.ready = (async () => { try { const q = await fetch('whiteout-station/voices.mp3?v=1'); if (!q.ok) return; const d = await q.arrayBuffer(), O = window.OfflineAudioContext || window.webkitOfflineAudioContext, c = new O(1, 1, 44100); Vox.bank = await new Promise((y, n) => c.decodeAudioData(d, y, n)); } catch (e) { } })();
/* play a voice from where it is in the room: panned, quieter with distance, duller behind you */
Snd.vox = function (set, at, v = 1, r = 1) {
  if (!this.ctx || !Vox.bank || Vox.n > 9) return false; const L = Vox.sets[set]; let i = Math.floor(Math.random() * L.length); if (i === Vox.last[set]) i = (i + 1) % L.length; Vox.last[set] = i;
  const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), x = at ? at.x - P.pos.x : 0, z = at ? at.z - P.pos.z : 0, d = Math.hypot(x, z) || 1, back = at ? facingMe(at) < 0 : false; s.buffer = Vox.bank; s.playbackRate.value = r * (0.94 + Math.random() * 0.12); f.type = 'lowpass'; f.frequency.value = Math.max(900, (back ? 4200 : 9000) / (1 + d * 0.07)); g.gain.value = v / (1 + d * 0.16);
  s.connect(f); f.connect(g); let o = g; if (at && c.createStereoPanner) { o = c.createStereoPanner(); o.pan.value = clamp((x * Math.cos(P.yaw) - z * Math.sin(P.yaw)) / d * 0.85, -1, 1); g.connect(o); } o.connect(this.bus); const w = c.createGain(); w.gain.value = 0.35; o.connect(w); w.connect(this.room); Vox.n++; s.onended = () => Vox.n--; const [a, l] = VOX[L[i]]; s.start(t, Math.max(0, a - 0.01), l + 0.05); return true;
};
const throat = E => ({ skitter: 1.15, bulwark: 0.78, caller: 0.55, douser: 0.7, glazier: 1.05, magpie: 1.5 }[E.kind] || 1) * (E.tone || (E.tone = rnd(0.88, 1.14)));
{ const old = Snd.groan; Snd.groan = function (d, pitch, E) { if (!E) return old.call(this, d, pitch); const p = E.g.position; let set = E.kind === 'skitter' ? 'chit' : E.crawl ? 'crawl' : 'idle'; if (!E.hail && d < 8) { E.hail = 1; if (E.kind !== 'skitter' && Math.random() < 0.6) set = 'alert'; } if (!this.vox(set, p, set === 'alert' ? 0.75 : 0.6, throat(E)) && !Vox.bank) old.call(this, d, pitch); }; }

/* ---------- pieces that come off and stay on the floor a while ---------- */
const gibs = [], GG = { arm: eg.limb, leg: eg.limb, head: eg.head, claw: eg.spike, chunk: eg.chunk, torso: eg.torso }; let gk = 0;
for (let i = 0; i < 36; i++) { const o = new T.Mesh(eg.limb, mat.ice); o.visible = false; o.castShadow = true; scene.add(o); gibs.push({ o, life: 0, v: new V3(), w: new V3() }); }
function gib(kind, m, at, v, s) { const b = gibs[gk = (gk + 1) % gibs.length]; b.o.geometry = GG[kind]; b.o.material = m; b.o.position.copy(at); b.o.rotation.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)); b.o.scale.setScalar(s); b.s = s; b.v.copy(v); b.w.set(rnd(-11, 11), rnd(-11, 11), rnd(-11, 11)); b.life = rnd(7, 11); b.hit = 0; b.o.visible = true; }
function gibStep(dt) { for (const b of gibs) if (b.life > 0) { b.life -= dt; const p = b.o.position; if (!b.rest) { b.v.y -= 11 * dt; const nx = p.x + b.v.x * dt, nz = p.z + b.v.z * dt; if (solidAt(nx, p.y, nz)) { b.v.x *= -0.35; b.v.z *= -0.35; } else { p.x = nx; p.z = nz; } p.y += b.v.y * dt; const fy = gh(p.x, p.z, p.y + 0.3) + 0.05 * b.s; if (p.y < fy) { p.y = fy; if (b.v.y < -1.4) { if (!b.hit) { b.hit = 1; Snd.vox('snap', p, 0.12, 1.5); } b.v.y *= -0.34; b.v.x *= 0.6; b.v.z *= 0.6; b.w.multiplyScalar(0.5); } else { b.v.set(b.v.x * 0.8, 0, b.v.z * 0.8); b.w.multiplyScalar(0.7); } } b.o.rotation.x += b.w.x * dt; b.o.rotation.y += b.w.y * dt; b.o.rotation.z += b.w.z * dt; } b.o.scale.setScalar(b.s * clamp(b.life / 1.2, 0.001, 1)); if (b.life <= 0) b.o.visible = false; } }
const T1 = new V3(), fling = (dir, a, b) => new V3(dir.x * rnd(a, b) + rnd(-1.6, 1.6), rnd(1.6, 4.4), dir.z * rnd(a, b) + rnd(-1.6, 1.6));
const chipOff = (p, dir, n, sz) => { for (let i = 0; i < n; i++) shards.spawn(p.x + rnd(-0.08, 0.08), p.y + rnd(-0.12, 0.12), p.z + rnd(-0.08, 0.08), dir.x * rnd(0, 4) + rnd(-2, 2), rnd(0.5, 3.5), dir.z * rnd(0, 4) + rnd(-2, 2), rnd(0.3, sz), rnd(1.2, 2.6)); };

/* ---------- limbs ---------- */
const tally = (k, n = 1) => { save.tally = save.tally || {}; save.tally[k] = (save.tally[k] || 0) + n; };
function limbs(E, parts, dir) {
  if (E.dead || E.kind === 'caller' || E.kind === 'magpie') return; const wk = has('brittle') ? 0.5 : 1; E.lh = E.lh || {};
  for (const k in parts) { E.lh[k] = (E.lh[k] || 0) + parts[k]; const leg = k[0] === 'l', o = (leg ? E.legs : E.arms)[+k[1]]; if (!o.visible || (leg && E.crawl) || E.lh[k] < E.max * (leg ? 0.38 : 0.3) * wk) continue; snapOff(E, k, dir); }
}
function snapOff(E, k, dir) {
  const leg = k[0] === 'l', o = (leg ? E.legs : E.arms)[+k[1]]; if (!o.visible) return; o.getWorldPosition(T1); if (leg) T1.y -= 0.3 * E.k.s; o.visible = false; const s = E.k.s; gib(leg ? 'leg' : 'arm', leg ? mat.rag : mat.ice, T1, fling(dir, 1, 4), s * 1.1); gib(leg ? 'chunk' : 'claw', mat.ice, T1, fling(dir, 1, 4), s * (leg ? 0.6 : 0.9)); chipOff(T1, dir, 9, 1); puff(T1.x, T1.y, T1.z, 0.5, 0.35, 0xd8f4ff, 0.5); Snd.vox('snap', T1, 1, leg ? 0.9 : 1.1); Snd.vox('pain', T1, 0.7, throat(E)); tally(leg ? 'legs' : 'arms');
  if (leg) { E.crawl = 0.001; E.sp = Math.max(0.6, E.sp * 0.45); E.land = 0; E.hold = false; E.stag = 0.5; if (E.plate > 0) { E.plate = 0; E.pm.visible = false; Snd.shatter(true); chipOff(T1, dir, 18, 1.6); } }
  else { const n = E.arms.filter(a => a.visible).length; E.bite = n ? 0.7 : 0.45; if (!n) E.sp *= 1.12; }
}
/* once a leg goes it drags itself along by its hands */
function crawlPose(E, dt) {
  const t = E.crawl = Math.min(1, E.crawl + dt * 3.2), k = ease(t), b = E.b, s = Math.sin(E.ph * 0.9), up = E.back || 0; b.rotation.x = lerp(b.rotation.x, 1.36 - up * 0.35, k); b.rotation.z = s * 0.13 * k; b.position.set(0, 0.17 * k, -0.78 * k); E.head.rotation.x = -0.95 * k; E.legs.forEach((l, i) => l.rotation.x = 0.12 + (i ? s : -s) * 0.12); E.arms.forEach((a, i) => { const q = i ? s : -s; a.rotation.x = -2.55 + q * 0.5 - up * 0.5; a.rotation.z = (i ? 1 : -1) * (0.2 + Math.max(0, -q) * 0.3); });
}

/* ---------- how they fall ---------- */
const upper = E => E.b.children.filter(o => !E.legs.includes(o));
function dieHow(E, dir, head) {
  const L = E.last || {}, g = L.g || cur(), d = g.def, p = E.g.position, near = Math.hypot(p.x - P.pos.x, p.z - P.pos.z), s = E.k.s; { const w = G.axe ? 'hatchet' : E.torch && E.burn > 0 ? 'melter' : g.id; tally('k_' + w); night('k_' + w); tally('kills'); if (head) { tally('heads'); tally('heads_' + g.id); } if (d.heavy) NT.other = 1; if (E.kind === 'glazier' && E.toss > 0) tally('glass'); } if (E.crawl) tally('crawlers'); tally('kind_' + E.kind);
  if (!Snd.vox(E.kind === 'skitter' ? 'chit' : 'death', p, head ? 0.35 : 0.85, throat(E)) && E.kind === 'caller') Snd.groan(1, 30);
  if (E.kind === 'caller') { Snd.vox('death', p, 1.3, 0.45); for (let i = 0; i < 14; i++) gib(['chunk', 'arm', 'claw', 'head'][i % 4], mat.ice, T1.set(p.x + rnd(-0.4, 0.4), p.y + rnd(0.8, 2.4), p.z + rnd(-0.4, 0.4)), fling(dir, 1, 5), rnd(1, 1.9)); return 'halve'; }
  const big = L.amt > 500 && d.stop && !d.shell, close = d.shell && d.pellets > 1 && near < 7 && L.amt > E.max * 0.7;
  if (E.crawl) return 'flat'; if (E.burn > 0) return 'melt'; if (d.heavy === 'saw') return 'halve'; if (big || close) {
    E.head.getWorldPosition(T1); if (!head) gib('head', mat.ice, T1, fling(dir, big ? 4 : 2, big ? 9 : 5), s); E.arms.forEach(a => { if (a.visible) { a.getWorldPosition(T1); gib('arm', mat.body, T1, fling(dir, 1, big ? 8 : 5), s); gib('claw', mat.ice, T1, fling(dir, 1, big ? 8 : 5), s); } }); T1.set(p.x, p.y + 1.2 * s, p.z); for (let i = 0; i < (big ? 5 : 3); i++) gib('chunk', i % 2 ? mat.body : mat.ice, T1, fling(dir, 1, big ? 9 : 5), s * rnd(0.6, 1.1)); chipOff(T1, dir, 16, 1.6); Snd.vox('snap', T1, 1, 0.7); E.shove = big ? 1 : 5; return 'halve'; }
  if (head) return 'kneel'; if (L.amt > 100) return 'spin'; return Math.random() < 0.5 ? 'stagger' : 'kneel';
}
function dieStep(E, dt) {
  const g = E.g, p = g.position, b = E.b, how = E.die || 'stagger', t0 = E.dead; E.dead += dt; const t = E.dead; if (!E.from) { E.from = [b.rotation.x, b.rotation.z, b.position.y, g.rotation.y, b.position.z]; E.turn = (Math.random() < 0.5 ? -1 : 1) * rnd(1.4, 2.6); if (how === 'halve') upper(E).forEach(o => o.visible = false); }
  const F = E.from, a = Math.atan2(E.dir.x, E.dir.z) - g.rotation.y, k2 = (x, l) => { const q = clamp(x / l, 0, 1); return q * q; }, push = v => { const x = p.x + E.dir.x * v * dt, z = p.z + E.dir.z * v * dt; if (!solidAt(x, p.y + 0.5, z)) { p.x = x; p.z = z; } };
  const topple = (k, ang) => { b.rotation.x = lerp(F[0], Math.cos(a) * ang, k); b.rotation.z = lerp(F[1], -Math.sin(a) * ang, k); };
  if (how === 'halve') { topple(k2(t - (E.shove > 2 ? 0.05 : 0.4), 0.45), 1.5); if (E.shove) push(E.shove * Math.max(0, 1 - t / 0.45)); }
  else if (how === 'spin') { g.rotation.y = F[3] + E.turn * ease(clamp(t / 0.55, 0, 1)); topple(k2(t, 0.55), 1.5); push(2.6 * Math.max(0, 1 - t / 0.5)); E.arms.forEach((r, i) => r.rotation.z = (i ? 1 : -1) * 1.1 * Math.min(1, t * 4)); }
  else if (how === 'kneel') { const k = ease(clamp((t - 0.14) / 0.3, 0, 1)), f = k2(t - 0.62, 0.42); b.position.y = lerp(F[2], F[2] - 0.42, k); E.legs.forEach(l => l.rotation.x = 1.35 * k * (1 - f)); E.arms.forEach(r => r.rotation.x = lerp(r.rotation.x, 0.1, Math.min(1, dt * 7))); b.rotation.x = lerp(lerp(F[0], 0.05, k), 1.5, f); b.rotation.z = lerp(F[1], 0.25 * Math.sign(E.turn), f); b.position.y = lerp(b.position.y, F[2] + 0.14, f); b.position.z = lerp(F[4], -0.75, f); }
  else if (how === 'stagger') { const st = clamp(t / 0.5, 0, 1); push(1.9 * (1 - st)); E.legs.forEach((l, i) => l.rotation.x = Math.sin(t * 15 + i * Math.PI) * 0.6 * (1 - st)); topple(k2(t - 0.32, 0.5), 1.5); }
  else if (how === 'melt') { const k = ease(clamp(t / 1.5, 0, 1)); b.scale.set(1 + k * 0.7, Math.max(0.06, 1 - k * 0.95), 1 + k * 0.7); if (t < 1.4 && Math.random() < dt * 14) puff(p.x + rnd(-0.3, 0.3), p.y + 0.4, p.z + rnd(-0.3, 0.3), 0.6, 0.9, 0xffffff, 0.35, 0.9); }
  else { b.rotation.z = lerp(F[1], 0.9 * Math.sign(E.turn), k2(t, 0.4)); E.arms.forEach(r => r.rotation.x = lerp(r.rotation.x, -2.2, Math.min(1, dt * 6))); }
  const fy = hf(p.x, p.z, p.y); if (p.y > fy && t < 1.9) p.y = Math.max(fy, p.y - dt * 3.2); const land = how === 'kneel' ? 1 : 0.55; if (t0 < land && t >= land && how !== 'melt') { puff(p.x, p.y + 0.1, p.z, 0.9, 0.5, 0xdfeaf2, 0.25); Snd.vox('snap', p, 0.22, 0.6); } if (t > 1.9) p.y -= dt * 0.5; return t < 3.1;
}

/* ---------- frost on the floor ---------- */
const frosts = [], globs = [], FR = 1.8, frM = new T.MeshStandardMaterial({ color: 0x2f3fc4, emissive: 0x2a1fb0, emissiveIntensity: 0.7, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.8, depthWrite: false }), rgM = new T.MeshBasicMaterial({ color: 0x7a5cff, transparent: true, opacity: 0.95, depthWrite: false }), glM = new T.MeshStandardMaterial({ color: 0xcfe4ff, emissive: 0x6a55ff, emissiveIntensity: 1.1, roughness: 0.2, flatShading: true });
const coreG = new T.MeshBasicMaterial({ color: 0xa08cff }), coreD = new T.MeshBasicMaterial({ color: 0xffb45e });
for (let i = 0; i < 6; i++) { const g = new T.Group(), disc = new T.Mesh(new T.CircleGeometry(FR, 22), frM), sp2 = new T.Group(); disc.rotation.x = -HP; disc.position.y = 0.035; g.add(disc); const rim = new T.Mesh(new T.TorusGeometry(FR, 0.05, 5, 40), rgM); rim.rotation.x = -HP; rim.position.y = 0.04; g.add(rim); for (let j = 0; j < 15; j++) { const c = new T.Mesh(eg.spike, mat.ice), a = rnd(0, 6.28), q = Math.sqrt(Math.random()) * FR * 0.92; c.position.set(Math.cos(a) * q, 0.09, Math.sin(a) * q); c.rotation.set(rnd(-0.5, 0.5), 0, rnd(-0.5, 0.5)); c.scale.setScalar(rnd(0.45, 1.05)); sp2.add(c); } g.add(sp2); g.visible = false; scene.add(g); frosts.push({ g, sp: sp2, life: 0, x: 0, y: 0, z: 0 }); }
for (let i = 0; i < 4; i++) { const o = new T.Mesh(new T.IcosahedronGeometry(0.17, 0), glM), r = new T.Mesh(new T.TorusGeometry(FR * 0.94, 0.045, 5, 36), rgM); r.rotation.x = -HP; o.visible = r.visible = false; scene.add(o, r); globs.push({ o, r, on: false, v: new V3(), t: 0 }); }
function lob(E) {
  const b = globs.find(q => !q.on); if (!b) return; const from = new V3(E.g.position.x, E.g.position.y + 2.1 * E.k.s, E.g.position.z), T0 = 0.95; let x = P.pos.x + P.vel.x * 0.55, z = P.pos.z + P.vel.z * 0.55; if (!inside(x, z) || solidAt(x, P.pos.y + 0.6, z)) { x = P.pos.x; z = P.pos.z; } const y = hf(x, z, P.pos.y);
  b.o.position.copy(from); b.v.set((x - from.x) / T0, (y - from.y + 4.5 * T0 * T0) / T0, (z - from.z) / T0); b.t = 0; b.T = T0; b.x = x; b.y = y; b.z = z; b.on = b.o.visible = b.r.visible = true; b.r.position.set(x, y + 0.05, z); b.r.scale.setScalar(0.3);
}
function frostAt(x, y, z) { let f = frosts.find(q => q.life <= 0) || frosts.reduce((a, q) => q.life < a.life ? q : a); f.life = 8; f.x = x; f.y = y; f.z = z; f.g.position.set(x, y, z); f.g.rotation.y = rnd(0, 6); f.g.visible = true; f.grow = 0; Snd.vox('frost', f, 1.1, 1); for (let i = 0; i < 12; i++) shards.spawn(x + rnd(-0.5, 0.5), y + 0.15, z + rnd(-0.5, 0.5), rnd(-3, 3), rnd(1, 3.5), rnd(-3, 3), rnd(0.4, 1), 1.4); puff(x, y + 0.2, z, 1.8, 0.6, 0xcfdcff, 0.45); }
function frostStep(dt) {
  for (const b of globs) if (b.on) { b.t += dt; b.v.y -= 9 * dt; const p = b.o.position; p.addScaledVector(b.v, dt); b.o.rotation.x += dt * 7; b.o.rotation.y += dt * 5; b.r.scale.setScalar(0.3 + 0.7 * Math.min(1, b.t / b.T)); if (Math.random() < dt * 30) puff(p.x, p.y, p.z, 0.22, 0.4, 0xc9d4ff, 0.4, 0);
    const wall = b.t > 0.12 && b.t < b.T * 0.93 && p.y > b.y + 1.3 && solidAt(p.x, p.y, p.z); if (wall || b.t >= b.T) { b.on = b.o.visible = b.r.visible = false; if (wall) { chipOff(p, T1.set(0, 0, 0), 10, 1); Snd.vox('snap', p, 0.5, 1.4); } else frostAt(b.x, b.y, b.z); } }
  live().forEach(p => p.cold = Math.max(0, (p.cold || 0) - dt * 1.4));
  for (const f of frosts) if (f.life > 0) { f.grow = Math.min(1, f.grow + dt * 5); let melt = 1; for (const q of G.flares) if (q.stuck && Math.hypot(q.p.x - f.x, q.p.z - f.z) < FR + 0.5) melt = 5; for (const q of live()) if (q.burnL > 0) { const x = f.x - q.pos.x, z = f.z - q.pos.z, d = Math.hypot(x, z); if (d < 7 && (d < FR || (-Math.sin(q.yaw) * x - Math.cos(q.yaw) * z) / d > 0.85)) melt = 9; } f.life -= dt * melt; const k = Math.min(f.grow, clamp(f.life / 0.8, 0, 1)); f.g.scale.set(0.2 + 0.8 * k, Math.max(0.01, k), 0.2 + 0.8 * k); if (f.life <= 0) { f.g.visible = false; continue; }
    const o = P; for (const q of up1()) if (Math.hypot(q.pos.x - f.x, q.pos.z - f.z) < FR && Math.abs(q.pos.y - f.y) < 0.3 && G.mode === 'play' && f.grow >= 1) { as(q); P.cold = Math.min(0.75, P.cold + dt * 3.4); P.hurtT = Math.min(P.hurtT, 2); if ((P.bitT = (P.bitT || 0) - dt) <= 0) { P.bitT = 0.4; P.hp -= 5; NT.hit = 1; Snd.vox('snap', null, 0.4, 1.9); rumble(0.2, 0.5, 80); if (P.hp <= 0) goDown(); } } as(o); }
}

/* ---------- the two new ones ---------- */
{ const raw = spawnEnemy; spawnEnemy = function (kind) {
  const E = raw(kind); E.max = E.hp; const put = (o, par) => { o.userData.m = o.material; (par || E.b).add(o); return o; }, mk = (g, m, x, y, z, par) => { const o = put(new T.Mesh(g, m), par); o.position.set(x, y, z); return o; }, eyes = m => E.b.traverse(o => { if (o.isMesh && o.material === mat.core) { o.material = o.userData.m = m; } });
  if (kind === 'glazier') { eyes(coreG); for (let i = 0; i < 7; i++) { const a = -1.5 + i * 0.5, c = mk(eg.spike, mat.ice, Math.sin(a) * 0.17, 0.2, -0.06, E.head); c.rotation.set(-0.35, 0, -a * 0.75); c.scale.set(0.55, 1.5 + Math.cos(a) * 0.9, 0.55); } E.ball = mk(new T.IcosahedronGeometry(0.17, 0), glM, 0, 2.02, 0.12); E.ball.visible = false; E.cd = rnd(0.4, 1.4); }
  if (kind === 'douser') { eyes(coreD); const d = mk(new T.IcosahedronGeometry(0.4, 1), mat.snow, 0, 1.42, -0.3); d.scale.set(1.15, 1, 0.8); [[-0.3, 1.62, -0.2, 0.2], [0.27, 1.68, -0.24, 0.22], [0, 1.16, -0.4, 0.26]].forEach(([x, y, z, r]) => mk(new T.IcosahedronGeometry(r, 1), mat.snow, x, y, z)); E.errand = true; E.flow = spareFlow(); E.next = 0; all(() => say('A Douser is loose', 'It\'s heading for the furnace')); }
  return E; }; }
const fcell = () => { let best = -1, bd = 1e9; const c = ni(FURN.x, FURN.z); for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const k = c + j * NW + i; if (k < 0 || k >= flow.length || !nIn[k] || !shut(k) || nSh[k] || Math.abs(nHt[k] - (FURN.y || 0)) > 0.4) continue; const d = i * i + j * j; if (d < bd) { bd = d; best = k; } } return best; };
{ const raw = enemyStep; enemyStep = function (E, dt) {
  if (E.dead) return raw(E, dt); const p = E.g.position; let keep = null, r;
  if (E.kind === 'glazier' && !E.crawl) {
    E.face = null; E.hold = false; E.cd -= dt; let b = null, bd = 1e9; for (const o of up1()) { const k = Math.hypot(o.pos.x - p.x, o.pos.z - p.z); if (k < bd) { bd = k; b = o; } } if (b) { as(b); const e = v2.set(p.x, p.y + 1.7, p.z), to = new V3(b.pos.x - p.x, b.pos.y - p.y - 0.5, b.pos.z - p.z), q = to.length(); if ((E.look = (E.look || 0) - dt) <= 0) { E.look = 0.15; E.clear = !nSh[ni(p.x, p.z, p.y)] && bd < 12 && cast(e, to.divideScalar(q), q) >= q - 0.4; }
      if (E.wound0 !== undefined && E.toss > 0.3 && E.stag > 0.2) { E.toss = 0; E.cd = 2.2; }
      if (!(E.toss > 0) && E.cd <= 0 && E.clear && bd > 2 && E.stag <= 0 && globs.some(q => !q.on)) { E.toss = 1.05; E.wound0 = E.hp; E.cd = rnd(4.6, 7); Snd.vox('heave', p, 1, throat(E)); }
      if (E.toss > 0) { const w = E.toss; E.toss -= dt; E.hold = true; E.face = b.pos; if (w > 0.34 && E.toss <= 0.34) lob(E); } else if (E.clear && bd > 3.6 && bd < 7.5) { E.hold = true; E.face = b.pos; } }
    E.ball.visible = E.toss > 0.34; if (E.ball.visible) E.ball.scale.setScalar(0.3 + 0.7 * clamp((1.05 - E.toss) / 0.5, 0, 1));
  }
  if (E.kind === 'douser' && E.errand) {
    const d = Math.hypot(p.x - FURN.x, p.z - FURN.z), b = up1().find(o => Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < 1.5 && Math.abs(o.pos.y - p.y) < 1.2); E.hold = false; E.face = null;
    if (E.hp < E.max * 0.55 || (b && E.hp < E.max)) { E.errand = false; Snd.vox('alert', p, 1.1, throat(E)); E.sp *= 1.35; }
    else { if ((E.next -= dt) <= 0) { E.next = 1.6; const c = fcell(), k = flow; if (c >= 0) { flow = E.flow; flowField(c); flow = k; } } if (d < 2 && Math.abs(p.y - (FURN.y || 0)) < 0.6) { E.hold = true; E.face = FURN; if (!E.said) { E.said = 1; all(() => say('The fire is going out', 'Get that Douser off the furnace')); } G.heat = Math.max(0, G.heat - dt * 5); if ((E.hiss = (E.hiss || 0) - dt) <= 0) { E.hiss = 0.45; const c = Snd.ctx && Snd.ctx.currentTime; Snd.hiss(c, 'highpass', 2400, 1300, 0.7, 0.32 / (1 + Math.hypot(P.pos.x - p.x, P.pos.z - p.z) * 0.12), 0.4, [Snd.bus]); for (let i = 0; i < 3; i++) puff(FURN.x + rnd(-0.4, 0.4), (FURN.y || 0) + rnd(0.7, 1.3), FURN.z + rnd(-0.4, 0.4), 0.8, 0.9, 0xf2f6ff, 0.45, 0.8); } } keep = flow; flow = E.flow; }
  }
  try { r = raw(E, dt); } finally { if (keep) flow = keep; }
  if (E.dead) return r; if (E.crawl) crawlPose(E, dt);
  if (E.toss > 0) { const w = E.toss, up = ease(clamp((1.05 - w) / 0.4, 0, 1)), th = w < 0.4 ? ease(clamp((0.4 - w) / 0.16, 0, 1)) : 0; E.arms.forEach((a, i) => { a.rotation.x = -2.95 * up + th * 2.1; a.rotation.z = (i ? -1 : 1) * 0.22 * up; }); E.b.rotation.x += -0.22 * up + th * 0.5; }
  else if (E.kind === 'douser' && E.hold) { const s = Math.sin(G.time * 5); E.arms.forEach((a, i) => a.rotation.x = -1.5 + (i ? s : -s) * 0.45); E.b.rotation.x = 0.4 + s * 0.05; }
  return r; }; }
{ const raw = damage; damage = function (E, amt, kind, dir, pt, parts) { const was = E.dead; raw(E, amt, kind, dir, pt, parts); if (!was && !E.dead && kind !== 'plate' && G.time - (E.yelp || -9) > 1.1 && Math.random() < 0.55) { E.yelp = G.time; Snd.vox(E.kind === 'skitter' ? 'chit' : 'pain', E.g.position, 0.55, throat(E)); } }; }
{ const raw = pick; pick = function () { const w = G.wave, n = k => G.enemies.filter(E => !E.dead && E.kind === k).length, r = Math.random(); if (w >= 7 && !n('douser') && r < 0.07) return 'douser'; if (w >= 6 && n('glazier') < (w > 11 ? 3 : 2) && r > 0.88) return 'glazier'; return raw(); }; }
{ const raw = nextWave; nextWave = function () { raw(); G.first = G.wave === 6 ? 'glazier' : G.wave === 7 ? 'douser' : null; }; const rw = pick; pick = function () { if (G.first && !G.rescue) { const k = G.first; G.first = null; return k; } return rw(); }; }
{ const raw = heavyWorld; heavyWorld = function (dt) { raw(dt); gibStep(dt); frostStep(dt); }; }
function rimedReset() { gibs.forEach(b => { b.life = 0; b.o.visible = false; }); frosts.forEach(f => { f.life = 0; f.g.visible = false; }); globs.forEach(b => b.on = b.o.visible = b.r.visible = false); G.first = null; }
gibModels();
