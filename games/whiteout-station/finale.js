/* Whiteout Station finale: the rescue that goes wrong. In order (FN.st): board, ride, crash, fight, down, then the You won screen.
   The Operator is what has been answering on Dead Air. Its weak spots (throat, a knee, the switchboard it carries) are never pointed out on screen:
   they spark amber and ring like a telephone, and any you crack from the chopper stay cracked on the ground. */
const FN = { st: '', t: 0, E: null, cracked: {}, crateT: 0, dawn: 0, dawnTo: 0, t0: 0, fade: 0, fadeTo: 0, spots: new Set() };
Object.assign(XP, { operator: 1500 });
const BOSS = { hp: 24000, ride: 0.42, floor: 0.7, body: 1, mult: { throat: 2, knee: 1.5, board: 3 }, crack: 1500, cut: 130, knee: 1100, kneel: 6, slam: 42, sweep: 30, rock: 36, bite: 46, call: 4 };
const beatC = () => { const b = CRASH[G.station].beat; return new V3((b[0] + b[2]) / 2 + PADM, 0, (b[1] + b[3]) / 2 + PADM); };
$('hud').insertAdjacentHTML('beforebegin', '<div id="boss" hidden><b>The Operator</b><i><u></u></i></div><div id="fade"></div>');

/* ---------- sound ---------- */
Snd.bell = function (n = 1, v = 1) { if (!this.ctx) return; const t = this.ctx.currentTime; for (let i = 0; i < n * 6; i++) [1046, 1318, 2637].forEach((f, j) => this.tone(t + i * 0.045, 'sine', f * (i % 2 ? 1.06 : 1), f, 0.11 * v / (j + 1), 0.16, [this.bus, this.room])); };
Snd.boom = function (v = 1) { if (!this.ctx) return; const t = this.ctx.currentTime; this.tone(t, 'sine', 90, 26, 1.1 * v, 0.5, [this.bus]); this.hiss(t, 'lowpass', 900, 90, 0.7, 0.9 * v, 0.4, [this.bus, this.room]); };
Snd.crash = function () { if (!this.ctx) return; this.boom(1.2); const t = this.ctx.currentTime; for (let i = 0; i < 9; i++) { this.metal(260 + Math.random() * 900, 0.9, 0.5, i * 0.09 + Math.random() * 0.06); if (i % 2) this.wood(0.9, i * 0.1); } this.hiss(t + 0.1, 'bandpass', 1800, 300, 0.8, 0.8, 1.3, [this.bus, this.room]); };
let birdSnd = null;
function chop(v) { const c = Snd.ctx; if (!c) return; if (!birdSnd) { if (v <= 0) return; const n = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(), g = c.createGain(), o = c.createOscillator(), d = c.createGain(); n.buffer = Snd.noise; n.loop = true; f.type = 'lowpass'; f.frequency.value = 420; a.gain.value = 0.55; o.frequency.value = 11; d.gain.value = 0.45; o.connect(d); d.connect(a.gain); n.connect(f); f.connect(a); a.connect(g); g.gain.value = 0; g.connect(Snd.bus); n.start(); o.start(); birdSnd = g; } birdSnd.gain.setTargetAtTime(v, c.currentTime, 0.25); }

/* ---------- amber sparks, warning rings, the things it throws ---------- */
const amber = new T.MeshBasicMaterial({ color: 0xffb040 }); amber.color.setRGB(3.2, 1.5, 0.3); const sparks = Pool(new T.BoxGeometry(0.03, 0.03, 0.09), amber, 120, 0.4), ringM = new T.MeshBasicMaterial({ color: 0xff7a30, transparent: true, opacity: 0.9, depthWrite: false }), ringF = new T.MeshBasicMaterial({ color: 0xff5a1c, transparent: true, opacity: 0.2, depthWrite: false });
const marks = [0, 1, 2].map(() => { const g = new T.Group(), a = new T.Mesh(new T.TorusGeometry(1, 0.035, 5, 44), ringM), b = new T.Mesh(new T.CircleGeometry(1, 30), ringF); a.rotation.x = b.rotation.x = -HP; g.add(a, b); g.userData.fill = b; g.visible = false; scene.add(g); return g; });
const markAt = (i, x, y, z, r, k) => { const m = marks[i]; m.visible = true; m.position.set(x, y + 0.07, z); m.scale.set(r, 1, r); m.userData.fill.scale.setScalar(clamp(k, 0.02, 1)); };
const rockG = new T.IcosahedronGeometry(0.75, 1); { const a = rockG.attributes.position; for (let i = 0; i < a.count; i++) { const q = 1 + (N3(a.getX(i) * 3 + 9, a.getY(i) * 3, a.getZ(i) * 3) - 0.5) * 0.5; a.setXYZ(i, a.getX(i) * q, a.getY(i) * q, a.getZ(i) * q); } rockG.computeVertexNormals(); }
const rock = { o: new T.Mesh(rockG, mat.ice), on: false, v: new V3(), t: 0 }; rock.o.visible = false; rock.o.castShadow = true; scene.add(rock.o);
const cableM = new T.MeshStandardMaterial({ color: 0x15171b, roughness: 0.6 }), cableG = new T.CylinderGeometry(0.06, 0.06, 1, 7).rotateX(HP), lines = [0, 1].map(() => { const o = new T.Mesh(cableG, cableM); o.visible = false; o.frustumCulled = false; scene.add(o); return o; });
const strand = (o, a, b, w = 1) => { o.visible = true; o.position.copy(a).add(b).multiplyScalar(0.5); o.scale.set(w, w, Math.max(0.01, a.distanceTo(b))); o.lookAt(b); };

/* ---------- the Operator ---------- */
const DEEP = [0.03, 0.06, 0.1], icy = up => q => { const n = N3(q[0] * 1.7 + 5, q[1] * 1.7, q[2] * 1.7), m = N3(q[0] * 5, q[1] * 5, q[2] * 5 + 3); return mixc(mixc(DEEP, [0.1, 0.26, 0.38], n * 1.1), FROSTC, clamp((n - 0.62) * 1.7 + (m - 0.5) * 0.8 + up, 0, 0.8)); };
const craggy = k => q => { const n = (N3(q[0] * 2.1 + 3, q[1] * 2.1, q[2] * 2.1 + 7) - 0.5) * k; return [q[0] * (1 + n), q[1] + n * 0.3, q[2] * (1 + n)]; };
/* a hanging cord through a few points, rounded off */
function cord(P0, r, seg) { const s = new Sculpt(), at = t => { const n = P0.length - 1, i = Math.min(n - 1, Math.floor(t * n)), u = t * n - i, g = j => P0[clamp(j, 0, n)], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return [0, 1, 2].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); }; for (let i = 0; i < 8; i++) s.bone(at(i / 8), at((i + 1) / 8), r, r, seg, () => [1, 1, 1], 1); return s.done(); }
let OPG = null;
function opParts() {
  if (OPG) return OPG; const S1 = () => new Sculpt(), up = icy(0.02), dn = icy(-0.15), o = OPG = {};
  { const s = S1(); s.tube([[0, -0.35, 0, 0.62, 0.5], [0, 0, 0, 0.85, 0.66], [0, 0.5, 0, 0.78, 0.6], [0, 1, 0.02, 0.92, 0.68], [0, 1.6, 0.04, 1.2, 0.82], [0, 2.1, 0, 1.34, 0.82], [0, 2.45, -0.06, 1.05, 0.66], [0, 2.7, -0.05, 0.5, 0.42]], 15, up, craggy(0.42)); for (let i = 0; i < 16; i++) { const k = i % 2 ? 1 : -1, x = k * rnd(0.4, 1.25), y = rnd(2, 2.45), l = rnd(0.5, 1.5); s.crystal([x * 0.85, y - 0.3, rnd(-0.5, 0.1)], [x + k * l * rnd(0.1, 0.5), y + l * rnd(0.5, 0.95), rnd(-0.9, -0.1)], rnd(0.09, 0.22), ICEC); } for (let i = 0; i < 7; i++) s.crystal([rnd(-0.7, 0.7), rnd(-0.4, 0), 0.3], [rnd(-0.8, 0.8), rnd(-1.1, -0.6), 0.4], rnd(0.05, 0.1), ICEC); o.torso = s.done(true); }
  { const s = S1(); s.tube([[0, -0.42, 0.1, 0.2, 0.2], [0, -0.3, 0.1, 0.33, 0.36], [0, 0, 0.04, 0.44, 0.46], [0, 0.3, 0, 0.42, 0.44], [0, 0.5, -0.02, 0.24, 0.26]], 12, q => q[2] > 0.3 && Math.abs(Math.abs(q[0]) - 0.17) < 0.12 && q[1] > -0.05 && q[1] < 0.2 ? PIT : icy(0.12)(q), craggy(0.35)); [-1, 1].forEach(k => { s.crystal([k * 0.3, 0.25, 0], [k * 0.95, 0.95, -0.25], 0.12, ICEC); s.crystal([k * 0.55, 0.5, -0.1], [k * 1.15, 0.65, 0], 0.08, ICEC); }); for (let i = 0; i < 6; i++) s.crystal([(i - 2.5) * 0.1, -0.35, 0.3], [(i - 2.5) * 0.13, -0.62 - rnd(0, 0.2), 0.34], 0.035, ICEC); o.head = s.done(true); }
  { const s = S1(); s.tube([[0, -1.95, 0, 0.26, 0.26], [0, -1.4, 0, 0.36, 0.36], [0, -0.7, 0, 0.42, 0.44], [0, 0, 0, 0.5, 0.5], [0, 0.32, 0, 0.3, 0.3]], 10, up, craggy(0.5)); o.up = s.done(true); }
  { const s = S1(); s.tube([[0, -1.9, 0, 0.42, 0.34], [0, -1.4, 0, 0.44, 0.42], [0, -0.7, 0, 0.36, 0.38], [0, 0.1, 0, 0.3, 0.3]], 10, up, craggy(0.55)); [-0.3, -0.1, 0.1, 0.3].forEach((x, i) => s.crystal([x, -1.8, 0.05], [x * 1.5, -2.55 - (i % 3) * 0.12, 0.25], 0.12, ICEC)); s.crystal([0.1, -1.7, -0.2], [0.25, -2.2, -0.45], 0.1, ICEC); o.fore = s.done(true); }
  { const s = S1(); s.tube([[0, -1.5, 0, 0.32, 0.34], [0, -0.8, 0, 0.42, 0.46], [0, 0, 0, 0.5, 0.52], [0, 0.3, 0, 0.3, 0.3]], 10, dn, craggy(0.45)); o.thigh = s.done(true); }
  { const s = S1(); s.tube([[0, -1.7, 0.12, 0.5, 0.72], [0, -1.5, 0.08, 0.46, 0.62], [0, -1.25, 0, 0.36, 0.4], [0, -0.6, 0, 0.38, 0.42], [0, 0.15, 0, 0.32, 0.34]], 10, dn, craggy(0.4)); o.shin = s.done(true); }
  Object.values(o).forEach(g => shared.add(g)); return o;
}
/* v: where the weak spots sit this time. Overtime moves them about */
function spawnOperator(v = {}) {
  const O = opParts(), g = new T.Group(), b = new T.Group(); g.add(b); scene.add(g); const put = (geo, m, x, y, z, p) => { const o = add(geo, m, x, y, z, p); o.castShadow = true; return o; }, node = (p, x, y, z) => { const n = new T.Group(); n.position.set(x, y, z); p.add(n); return n; };
  const lap = G.ot ? G.ot.lap : 0, hp = BOSS.hp * Math.pow(1.35, lap) * (G.n > 1 ? 1.6 : 1), E = { kind: 'operator', k: { s: 2, dmg: 0, scrap: 150, sp: 1, pitch: 30 }, g, b, legs: [], arms: [], shins: [], fores: [], dead: 0, hp, max: hp, r: 1.3, ph: 0, stag: 0, flash: 0, cd: 2.5, ringCd: 9, act: null, glow: 0, pitch: 0, drop: 0, arm: [0, 0], kneel: 0, kn: 0, cut: 0, spd: 0, tone: 1, spot: { throat: 0, knee: 0, board: 0 }, cr: { ...FN.cracked } };
  const t = E.torso = node(b, 0, 3.15, 0); put(O.torso, rime, 0, 0, 0, t); const hd = E.head = node(t, 0, 3.15, 0.18); put(O.head, rime, 0, 0, 0, hd); [-0.17, 0.17].forEach(x => { const e = put(eg.eye, mat.core, x, 0.07, 0.46, hd); e.scale.setScalar(3); });
  [-1, 1].forEach((s, i) => { const a = node(t, s * 1.42, 2.1, 0), f = node(a, 0, -1.85, 0); put(O.up, rime, 0, 0, 0, a); put(O.fore, rime, 0, 0, 0, f); E.arms.push(a); E.fores.push(f); const l = node(b, s * 0.6, 3.1, 0), h2 = node(l, 0, -1.45, 0); put(O.thigh, rime, 0, 0, 0, l); put(O.shin, rime, 0, 0, 0, h2); E.legs.push(l); E.shins.push(h2);
    for (let c = 0; c < 2; c++) { const pts = [[0, 0, 0.3], [0.35 * s, -0.7, 0.45 - c * 0.7], [0.1 * s, -1.5, 0.3 - c * 0.5], [0.2 * s, -2.5, 0.1]]; put(cord(pts, 0.045, 5), cableM, 0, 0, 0, a); } });
  /* the relay mast it tore off, strapped across its back */
  const m = node(t, -0.35, 1.6, -0.8); m.rotation.set(-0.12, 0, 0.32); [[-0.14, 0], [0.14, 0], [0, 0.22]].forEach(([x, z]) => put(new T.CylinderGeometry(0.035, 0.035, 5, 5), mat.iron, x, 0.9, -z, m)); for (let i = 0; i < 8; i++) put(new T.BoxGeometry(0.34, 0.035, 0.035), mat.iron, 0, -1.4 + i * 0.62, 0, m).rotation.z = i % 2 ? 0.5 : -0.5;
  const lamp = c => { const q = new T.MeshBasicMaterial({ color: 0 }); q.userData = { c }; return q; }; E.throatM = lamp(1); E.kneeM = lamp(1); E.boardM = lamp(1);
  const th = put(new T.IcosahedronGeometry(0.27, 1), E.throatM, 0, 2.62, 0.52, t); th.scale.set(1.15, 0.8, 0.6); th.castShadow = false;
  const side = v.knee || 0, kn = E.shins[side]; for (let i = 0; i < 7; i++) { const c = put(new T.BoxGeometry(0.035, rnd(0.25, 0.5), 0.04), E.kneeM, Math.sin(i * 0.8 - 2.4) * 0.36, rnd(-0.2, 0.25), Math.cos(i * 0.8 - 2.4) * 0.38, kn); c.rotation.set(rnd(-0.6, 0.6), 0, rnd(-0.7, 0.7)); c.castShadow = false; }
  const at = [[0, 1.35, -0.78, Math.PI], [0, 0.75, 0.68, 0], [1.05, 2.35, -0.3, Math.PI]][v.board || 0], bd = node(t, at[0], at[1], at[2]); bd.rotation.y = at[3]; put(new T.BoxGeometry(1.25, 1.1, 0.28), M.wood, 0, 0, 0, bd); put(new T.BoxGeometry(1.1, 0.95, 0.04), M.dark, 0, 0, 0.15, bd); for (let i = 0; i < 15; i++) put(new T.CylinderGeometry(0.045, 0.045, 0.05, 8).rotateX(HP), i % 4 === 1 ? E.boardM : M.brass, -0.4 + (i % 5) * 0.2, 0.28 - (i / 5 | 0) * 0.28, 0.18, bd); for (let i = 0; i < 4; i++) { const x = -0.4 + i * 0.25, pts = [[x, 0.25, 0.2], [x + 0.05, -0.1, 0.42], [x + 0.2, -0.35, 0.2]]; put(cord(pts, 0.02, 4), i % 2 ? mat.cloth : cableM, 0, 0, 0, bd); }
  const M0 = (p, x, y, z, r, k) => ({ o: node(p, x, y, z), r, k }); E.marks = [M0(t, 0, 0.2, 0, 0.85), M0(t, 0, 1.1, 0, 0.9), M0(t, 0, 1.95, -0.05, 1.05), M0(t, 0.75, 2, 0, 0.7), M0(t, -0.75, 2, 0, 0.7), M0(hd, 0, 0, 0, 0.52), M0(t, 0, 2.62, 0.5, 0.4, 'throat'), M0(kn, 0, 0, 0.05, 0.56, 'knee'), M0(bd, 0, 0, 0.05, 0.68, 'board')];
  E.arms.forEach((a, i) => { E.marks.push(M0(a, 0, -0.5, 0, 0.46), M0(a, 0, -1.3, 0, 0.42), M0(E.fores[i], 0, -0.7, 0, 0.42), M0(E.fores[i], 0, -1.6, 0.05, 0.5)); E.marks.push(M0(E.legs[i], 0, -0.5, 0, 0.52), M0(E.shins[i], 0, -0.7, 0, 0.44), M0(E.shins[i], 0, -1.35, 0.1, 0.5)); });
  E.hand = node(E.fores[1], 0, -2.2, 0.15); E.v = v; G.enemies.push(E); FN.E = E; return E;
}
{ const raw = hitEnemy; hitEnemy = function (E, o, d) { if (E.kind !== 'operator') return raw(E, o, d); let t = 1e9, k = null; for (const m of E.marks) { m.o.getWorldPosition(v3); const q = raySph(o, d, v3.x, v3.y, v3.z, m.r); if (!q) continue; const dd = v2.copy(v3).sub(o), off = dd.lengthSq() - q * q, s = q - Math.sqrt(Math.max(0, m.r * m.r - off)); if (s < t) { t = s; k = m.k || null; } } return t < 1e9 ? { t: Math.max(0.1, t), k: 'body', part: k || undefined } : null; }; }
{ const raw = paint; paint = function (E, on) { if (E.kind !== 'operator') raw(E, on); }; }
{ const raw = wound; wound = function (E, amt, dir) { if (E.kind !== 'operator') return raw(E, amt, dir); if (E.dead) return; bossHit(E, amt, dir, v1.set(E.g.position.x, E.g.position.y + 1.7, E.g.position.z).clone(), { knee: amt * 0.5 }, true); }; }
{ const raw = damage; damage = function (E, amt, kind, dir, pt, parts) { E.kind === 'operator' ? bossHit(E, amt, dir, pt, parts) : raw(E, amt, kind, dir, pt, parts); }; }
{ const raw = kill; kill = function (E, dir, head) { E.kind === 'operator' ? bossDown(E) : raw(E, dir, head); }; }
{ const raw = enemyStep; enemyStep = function (E, dt) { return E.kind === 'operator' ? bossStep(E, dt) : raw(E, dt); }; }

function bossHit(E, amt, dir, pt, parts, quiet) {
  if (E.dead || FN.st === 'crash') return; const ride = FN.st === 'ride'; { const c = amt > 300 ? (300 + (amt - 300) * 0.35) / amt : 1; amt *= c; if (parts && c < 1) { parts = { ...parts }; for (const k in parts) parts[k] *= c; } } let weak = null, w = 0, total = amt; if (parts) for (const k in BOSS.mult) if (parts[k]) { const n = parts[k]; total += n * (BOSS.mult[k] * (E.cr[k] ? 1.33 : 1) - 1); E.spot[k] += n; if (n > w) { w = n; weak = k; } }
  if (weak) { if (!G.ot) FN.spots.add(weak); if (ride && !E.cr[weak] && E.spot[weak] > BOSS.crack) { E.cr[weak] = FN.cracked[weak] = 1; Snd.bell(3, 1.2); Snd.shatter(true); E.stag = 0.9; if (weak === 'throat') E.act = null; for (let i = 0; i < 30; i++) sparks.spawn(pt.x, pt.y, pt.z, rnd(-4, 4), rnd(0, 6), rnd(-4, 4), rnd(1, 3), rnd(0.8, 2)); if (Object.keys(FN.cracked).length === 3 && !G.test) tally('ears'); } }
  E.hp -= total * (ride ? BOSS.ride : 1); if (ride) E.hp = Math.max(E.max * BOSS.floor, E.hp);
  const n = quiet ? 1 : 3 + Math.min(6, amt / 60) | 0; for (let i = 0; i < n; i++) (weak ? sparks : shards).spawn(pt.x, pt.y, pt.z, -dir.x * rnd(0, 4) + rnd(-2.4, 2.4), rnd(0.5, 4.5), -dir.z * rnd(0, 4) + rnd(-2.4, 2.4), weak ? rnd(1, 2.4) : rnd(0.7, 2.2), rnd(0.7, 1.6));
  if (!quiet) { G.hits++; if (weak) { if (G.time - (E.rang || -9) > 0.09) { E.rang = G.time; Snd.bell(1, 0.55); } } else { Snd.hit('body'); puff(pt.x, pt.y, pt.z, 0.7, 0.3, 0xe4f1fa, 0.5); } mark('hit'); }
  if (!ride) {
    if (parts && parts.throat && E.act && E.act.lit && !E.act.done) { E.cut += parts.throat; if (E.cut > BOSS.cut * (E.cr.throat ? 0.5 : 1)) { E.act = null; E.cut = 0; E.stag = 1.3; E.cd = 1.6; marks.forEach(m => m.visible = false); Snd.vox('pain', E.g.position, 1.5, 0.4); Snd.bell(2); } }
    if (parts && parts.knee && !E.kneel) { E.kn += parts.knee; if (E.kn > BOSS.knee * E.kmax() * (E.cr.knee ? 0.6 : 1)) kneel(E); }
  }
  if (E.hp <= 0) { mark('kill'); bossDown(E); }
}
function kneel(E) { E.kneel = BOSS.kneel; E.kn = 0; E.knees = (E.knees || 0) + 1; E.act = null; marks.forEach(m => m.visible = false); lines.forEach(l => l.visible = false); Snd.shatter(true); Snd.vox('pain', E.g.position, 1.6, 0.35); setTimeout(() => Snd.boom(0.8), 350); S.shake = 0.8; if (E.knees === 1) all(() => say('It\'s down on one knee', '')); }

const angTo = (E, p) => Math.atan2(p.x - E.g.position.x, p.z - E.g.position.z), wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
function strike(x, y, z, r, dmg) { for (const q of up1()) if (Math.hypot(q.pos.x - x, q.pos.z - z) < r && Math.abs(q.pos.y - y) < 1.7) { const o = P; as(q); hurt(dmg, { x, z }); as(o); if (G.mode !== 'play') return; } }
function thump(x, y, z, r) { Snd.boom(1); live().forEach(q => { const d = Math.hypot(q.pos.x - x, q.pos.z - z); q.S.shake = Math.max(q.S.shake, clamp(1.3 - d * 0.07, 0.2, 1)); }); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; puff(x + Math.cos(a) * r * 0.6, y + 0.3, z + Math.sin(a) * r * 0.6, 1.7, 0.9, 0xe8f2fb, 0.5, 0.8); } for (let i = 0; i < 22; i++) shards.spawn(x + rnd(-1, 1), y + 0.2, z + rnd(-1, 1), rnd(-5, 5), rnd(2, 7), rnd(-5, 5), rnd(0.6, 2), rnd(0.8, 1.8)); }
function throwRock(E, to, T0) { E.hand.getWorldPosition(rock.o.position); rock.on = rock.o.visible = true; rock.t = 0; rock.T = T0; rock.to = to; const p = rock.o.position; rock.v.set((to.x - p.x) / T0, (to.y - p.y + 4.5 * T0 * T0) / T0, (to.z - p.z) / T0); Snd.hiss(Snd.ctx && Snd.ctx.currentTime, 'bandpass', 300, 900, 1, 0.6, 0.6, [Snd.bus]); }
function rockStep(dt) { if (!rock.on) return; rock.t += dt; rock.v.y -= 9 * dt; const p = rock.o.position; p.addScaledVector(rock.v, dt); rock.o.rotation.x += dt * 4; rock.o.rotation.z += dt * 3; if (!rock.to.miss) markAt(1, rock.to.x, rock.to.y, rock.to.z, 2.4, rock.t / rock.T); if (rock.t < rock.T) return; if (rock.to.miss) { if (rock.t < rock.T + 1.2) return; } else { thump(p.x, rock.to.y, p.z, 2.4); Snd.shatter(true); strike(rock.to.x, rock.to.y, rock.to.z, 2.4, BOSS.rock); marks[1].visible = false; } rock.on = rock.o.visible = false; }

function bossStep(E, dt) {
  const p = E.g.position, ride = FN.st === 'ride' || FN.st === 'crash'; E.kmax = E.kmax || (() => 1 + (E.knees || 0) * 0.5); if (E.dead) return downStep(E, dt);
  let q = null, bd = 1e9; for (const o of up1()) { const d = Math.hypot(o.pos.x - p.x, o.pos.z - p.z); if (d < bd) { bd = d; q = o; } } if (!q) return true; as(q);
  const C = CRASH[G.station], B = C.beat, low = E.hp < E.max * 0.5, hid = !ride && roofed(q.pos.x, q.pos.z, q.pos.y); E.stag = Math.max(0, E.stag - dt); if (E.kneel > 0) E.kneel = Math.max(0, E.kneel - dt);
  // where to stand: as near as its patch of yard allows, but not on top of you
  let gx, gz; if (ride) { const c = beatC(); gx = c.x; gz = c.z; } else { const a = angTo(E, q.pos), keep = 3.4; gx = clamp(q.pos.x - Math.sin(a) * keep, B[0] + PADM, B[2] + PADM); gz = clamp(q.pos.z - Math.cos(a) * keep, B[1] + PADM, B[3] + PADM); }
  const dx = gx - p.x, dz = gz - p.z, dl = Math.hypot(dx, dz), busy = E.act || E.kneel > 0 || E.stag > 0, far = dl > 12, want = busy || dl < 0.6 ? 0 : (far ? 3.4 : low ? 2 : 1.55); E.spd = lerp(E.spd, want, Math.min(1, dt * 3)); if (dl > 0.05) { p.x += dx / dl * E.spd * dt; p.z += dz / dl * E.spd * dt; }
  for (const [x, z, r] of C.tall) { const a = p.x - x - PADM, b = p.z - z - PADM, d = Math.hypot(a, b); if (d < r && d > 0.01) { p.x += a / d * (r - d) * Math.min(1, dt * 4); p.z += b / d * (r - d) * Math.min(1, dt * 4); } } p.y = 0;
  for (const o of up1()) if (!ride) { const a = o.pos.x - p.x, b = o.pos.z - p.z, d = Math.hypot(a, b); if (d < 1.5 && o.pos.y < 3 && d > 0.01) { const c = P; as(o); const X = o.pos.x + a / d * (1.5 - d), Z = o.pos.z + b / d * (1.5 - d); if (free(X, Z)) { o.pos.x = X; o.pos.z = Z; } as(c); } }
  const look = ride ? bird.position : q.pos, da = wrapA((E.act && E.act.face !== undefined ? E.act.face : angTo(E, look)) - E.g.rotation.y), tr = E.kneel > 0 ? 0 : (ride ? 0.34 : low ? 1.3 : 1); E.g.rotation.y += clamp(da, -tr * dt, tr * dt);
  // choose what to do
  if (!E.act && !E.kneel && !E.stag && !far && FN.st !== 'crash') { E.cd -= dt; E.ringCd -= dt * (hid ? 2 : 1); if (E.cd <= 0 && Math.abs(da) < 0.7) pickAct(E, q, bd, hid, ride, low); }
  if (E.act) runAct(E, dt, q, ride, low);
  if (G.mode !== 'play') return true;
  /* pose */
  const A = E.act, k = Math.min(1, dt * 7), on = E.kneel > 0, st = Math.min(1, E.spd / 1.5); E.ph += dt * (1.1 + E.spd * 0.95); const s = Math.sin(E.ph), bad = E.v.knee || 0;
  E.pitch += ((on ? 1.2 : A && A.pitch !== undefined ? A.pitch : E.stag > 0 ? -0.18 : 0.1) - E.pitch) * Math.min(1, dt * (on ? 5 : 4)); E.drop += ((on ? 1.35 : 0) - E.drop) * Math.min(1, dt * 5);
  E.b.position.y = -E.drop + Math.abs(Math.cos(E.ph)) * 0.1 * st - (s * (bad ? -1 : 1) > 0 ? 0.13 * st : 0); E.torso.rotation.set(E.pitch, 0, s * 0.05 * st); E.head.rotation.set(-E.pitch * 0.65 + (A && A.lit ? -0.3 : 0), clamp(da, -0.6, 0.6) * 0.6, Math.sin(G.time * 0.7) * 0.06);
  [0, 1].forEach(i => { const g = i ? -s : s, lame = i === bad ? 0.5 : 1, w = A && A.arm && A.arm[i] !== undefined ? A.arm[i] : on ? -0.7 : 0.05 - g * 0.32 * st; E.arm[i] += (w - E.arm[i]) * Math.min(1, dt * (A && A.quick ? 22 : 5)); E.arms[i].rotation.set(E.arm[i], 0, (i ? 1 : -1) * 0.14); E.fores[i].rotation.x = on ? -0.4 : -0.28 - Math.max(0, -E.arm[i]) * 0.1; E.legs[i].rotation.x = on ? (i === bad ? 0.15 : -1.35) : -g * 0.42 * st * lame; E.shins[i].rotation.x = on ? (i === bad ? 1.45 : 1.4) : Math.max(0, g) * 0.55 * st * lame; });
  // hides the switchboard behind an arm when you can see it from the air
  if (ride && Math.abs(da) > 1.3) { E.arms[0].rotation.x = lerp(E.arms[0].rotation.x, 0.95, k); E.arms[0].rotation.z = 0.5; }
  if (E.spd > 0.4) { const f = Math.sign(s); if (f !== E.foot) { E.foot = f; const d = ride ? 14 : bd; Snd.boom(0.5 / (1 + d * 0.09)); live().forEach(o => o.S.shake = Math.max(o.S.shake, 0.3 / (1 + d * 0.12))); puff(p.x + rnd(-0.6, 0.6), 0.2, p.z, 1.4, 0.7, 0xe8f2fb, 0.4); } }
  E.glow = lerp(E.glow, A && A.lit ? 1 : 0, Math.min(1, dt * 6)); const lit = (m, v) => m.color.setRGB(2.6 * v, 0.95 * v, 0.1 * v); lit(E.throatM, 0.07 + E.glow * 0.95 + (E.cr.throat ? 0.22 : 0)); lit(E.kneeM, (E.cr.knee ? 0.5 : 0.1) + (on ? 0.5 : 0)); lit(E.boardM, (E.cr.board ? 0.6 : 0.22) + 0.06 * Math.sin(G.time * 1.7));
  return true;
}
function pickAct(E, q, d, hid, ride, low) {
  const go = (k, o) => { E.act = { k, t: 0, ...o }; E.cut = 0; }, r = Math.random(), adds = G.enemies.filter(o => o !== E && !o.dead).length; E.cd = low ? rnd(0.8, 1.5) : rnd(1.3, 2.2);
  if (ride) { E.cd = rnd(2.4, 3.6); return go('rock', { lit: 1 }); }
  if (E.ringCd <= 0 && adds < 5) { E.ringCd = 20; return go('ring', { lit: 1 }); } if (hid) { E.cd = 0.8; if (r < 0.35 && d < 13) go('slam', { roof: 1 }); return; }
  const roof = onRoof(q.pos.x, q.pos.z, q.pos.y); if (d > 9.5 || r > 0.84) return go('rock', { lit: 1 }); if (low && roof && d < 8.5 && r < 0.36) return go('lean', { lit: 1 }); go(r < 0.5 || E.last === 'sweep' && r < 0.8 ? 'slam' : 'sweep'); E.last = E.act.k;
}
function runAct(E, dt, q, ride, low) {
  const A = E.act, p = E.g.position, t0 = A.t; A.t += dt * (low ? 1.12 : 1); const t = A.t, cross = x => t0 < x && t >= x, end = () => { E.act = null; marks.forEach((m, i) => { if (i !== 1) m.visible = false; }); lines.forEach(l => l.visible = false); };
  if (A.k === 'slam') {   // an arm goes up, a ring shows where it lands
    if (!A.x) { A.x = q.pos.x + q.vel.x * 0.35; A.z = q.pos.z + q.vel.z * 0.35; A.y = A.roof ? Math.max(3.8, upAt(A.x, A.z)) : hf(A.x, A.z, q.pos.y); A.face = Math.atan2(A.x - p.x, A.z - p.z); A.i = Math.random() * 2 | 0; Snd.vox('heave', p, 1.2, 0.45); }
    if (t < 1.15) { A.arm = { [A.i]: -2.9 }; A.pitch = -0.12; if (!A.roof) markAt(0, A.x, A.y, A.z, 2.5, t / 1.15); } else { A.quick = 1; A.arm = { [A.i]: -0.85 }; A.pitch = 0.5; }
    if (cross(1.28)) { thump(A.x, A.y, A.z, 2.5); marks[0].visible = false; A.roof ? q.hurtT > 1 && chips.spawn(q.pos.x, 2.4, q.pos.z, 0, 0, 0, 1.5, 1.5) : strike(A.x, A.y, A.z, 2.5, BOSS.slam); if (A.roof) { for (let i = 0; i < 14; i++) chips.spawn(q.pos.x + rnd(-1.5, 1.5), q.pos.y + 2.3, q.pos.z + rnd(-1.5, 1.5), rnd(-1, 1), 0, rnd(-1, 1), rnd(0.8, 2), 2); Snd.wood(0.9); } if (G.mode !== 'play') return; } if (t > 2) end(); return; }
  if (A.k === 'sweep') {   // cables drag across at ankle height: jump them
    if (A.y === undefined) { A.y = hf(q.pos.x, q.pos.z, q.pos.y); A.face = Math.atan2(q.pos.x - p.x, q.pos.z - p.z); A.dir = Math.random() < 0.5 ? 1 : -1; Snd.metal(300, 0.8, 0.9); Snd.metal(240, 0.8, 0.9, 0.3); A.hit = new Set(); }
    const w = 1.05, L = 0.95, u = clamp((t - w) / L, 0, 1), a = A.face + A.dir * lerp(-1.15, 1.15, ease(u)); A.arm = { 1: -1.35 }; A.pitch = 0.32; E.hand.getWorldPosition(v3); const h2 = v3.clone(), near2 = new V3(p.x + Math.sin(a) * 3, A.y + 0.22, p.z + Math.cos(a) * 3), tip = new V3(p.x + Math.sin(a) * 11, A.y + 0.2, p.z + Math.cos(a) * 11);
    if (u < 1) { strand(lines[0], h2, near2, 1.2); strand(lines[1], near2, tip, 1.5); if (u > 0 && Math.random() < dt * 40) { const k = rnd(3, 11); puff(p.x + Math.sin(a) * k, A.y + 0.2, p.z + Math.cos(a) * k, 0.8, 0.5, 0xe8f2fb, 0.45); } } else lines.forEach(l => l.visible = false); if (cross(w)) Snd.hiss(Snd.ctx && Snd.ctx.currentTime, 'bandpass', 400, 1900, 1, 1, 0.8, [Snd.bus]);
    if (u > 0 && u < 1) for (const o of up1()) { const d = Math.hypot(o.pos.x - p.x, o.pos.z - p.z), b = wrapA(Math.atan2(o.pos.x - p.x, o.pos.z - p.z) - a); if (A.was !== undefined) { const c = wrapA(Math.atan2(o.pos.x - p.x, o.pos.z - p.z) - A.was); if (!A.hit.has(o) && d > 2.4 && d < 11.2 && Math.abs(b) < 1 && Math.sign(b) !== Math.sign(c)) { A.hit.add(o); if (o.pos.y - A.y < 0.3 && o.pos.y - A.y > -0.8) { const z = P; as(o); hurt(BOSS.sweep, p); as(z); if (G.mode !== 'play') return; } } } } A.was = a; if (t > w + L + 0.45) end(); return; }
  if (A.k === 'rock') {   // the throat lights before it throws
    if (t0 === 0) { Snd.vox('heave', p, ride ? 1.6 : 1.2, 0.4); Snd.bell(1, 0.3); } if (t < 1.25) { A.arm = { 1: -2.7 }; A.pitch = -0.2; rock.on || (E.hand.getWorldPosition(rock.o.position), rock.o.visible = true, rock.o.scale.setScalar(clamp(t, 0.1, 1))); } else { A.quick = 1; A.arm = { 1: -0.9 }; A.pitch = 0.35; A.lit = 0; A.done = 1; }
    if (cross(1.32)) { rock.o.scale.setScalar(1); if (ride) { const c = bird.position, s = Math.random() < 0.5 ? 1 : -1; throwRock(E, { x: c.x + s * rnd(2.6, 4), y: c.y + rnd(1, 4), z: c.z + rnd(-2, 2), miss: 1 }, 1.1); setTimeout(() => { if (FN.st === 'ride') { players.forEach(o => o.S.shake = 0.8); Snd.hiss(Snd.ctx && Snd.ctx.currentTime, 'bandpass', 900, 250, 0.8, 0.9, 0.35, [Snd.bus]); } }, 1050); } else { const x = q.pos.x + q.vel.x * 0.6, z = q.pos.z + q.vel.z * 0.6, ok = inside(x, z); throwRock(E, { x: ok ? x : q.pos.x, y: hf(ok ? x : q.pos.x, ok ? z : q.pos.z, q.pos.y), z: ok ? z : q.pos.z }, 1.15); } } if (t > 1.9) end(); return; }
  if (A.k === 'ring') {   // calls for help: shoot the throat to hang up on it
    A.pitch = -0.28; A.arm = { 0: -1.1, 1: -1.1 }; if (t0 === 0) Snd.vox('alert', p, 1.6, 0.4); if (Math.floor(t0 / 0.75) !== Math.floor(t / 0.75) && t < 2.3) Snd.bell(2, 0.8);
    if (cross(2.4)) { A.lit = 0; A.done = 1; const n = Math.min(BOSS.call + (low ? 2 : 0) + (G.n > 1 ? 2 : 0), 9 - G.enemies.length); for (let i = 0; i < n; i++) spawnEnemy(Math.random() < 0.45 ? 'skitter' : 'drifter'); all(() => say('It called for help', '')); } if (t > 2.9) end(); return; }
  if (A.k === 'lean') {   // leans in over the roof and bites. The throat is wide open
    if (A.x === undefined) { A.x = q.pos.x; A.z = q.pos.z; A.y = hf(A.x, A.z, q.pos.y); A.face = Math.atan2(A.x - p.x, A.z - p.z); Snd.vox('heave', p, 1.5, 0.35); } A.arm = { 0: -1.6, 1: -1.6 }; A.pitch = t < 1.5 ? 0.62 : 0.85; if (t < 1.5) markAt(0, A.x, A.y, A.z, 2.6, t / 1.5);
    if (cross(1.5)) { thump(A.x, A.y, A.z, 2.6); marks[0].visible = false; strike(A.x, A.y, A.z, 2.6, BOSS.bite); if (G.mode !== 'play') return; } if (t > 2.9) end(); }
}

/* ---------- beating it ---------- */
function clearFx() { marks.forEach(m => m.visible = false); lines.forEach(l => l.visible = false); rock.on = rock.o.visible = false; }
function bossDown(E) {
  if (E.dead) return; E.dead = 0.001; E.act = null; clearFx(); FN.st = 'down'; FN.t = 0; $('boss').hidden = true; G.stop = 0.5; Snd.vox('death', E.g.position, 1.8, 0.35); Snd.bell(4, 1); G.kills++; players.forEach(p => { p.S.shake = 1; }); all(p => { p.scrap += 150; if (p.down) getUp(p); }); gain(G.ot ? 600 : XP.operator); tally('operator');
  if (!G.ot) { G.won = { t: G.time - FN.t0, wave: G.held, kills: G.kills, heads: G.heads, acc: G.shots ? Math.min(100, Math.round(G.hits / G.shots * 100)) : 0, spots: [...FN.spots] }; save.wins = (save.wins || 0) + 1; if (G.n > 1) tally('duo'); } G.newPart = unlockPart(); store(); medalCheck(false); all(hud);
}
function downStep(E, dt) {
  E.dead += dt; const t = E.dead, p = E.g.position, k = ease(clamp(t / 1.5, 0, 1)); E.b.position.y = lerp(E.b.position.y, -1.5, Math.min(1, dt * 3)); E.torso.rotation.x = lerp(E.torso.rotation.x, 0.9 * k, Math.min(1, dt * 4)); E.legs.forEach(l => l.rotation.x = lerp(l.rotation.x, -1.2, dt * 3)); E.shins.forEach(l => l.rotation.x = lerp(l.rotation.x, 1.4, dt * 3)); [E.throatM, E.kneeM, E.boardM].forEach(m => m.color.setRGB(3.4 * (1 - k * 0.4), 1.6 * (1 - k * 0.4), 0.3)); if (Math.random() < dt * 30) sparks.spawn(p.x + rnd(-1, 1), rnd(1, 4.5), p.z + rnd(-1, 1), rnd(-3, 3), rnd(1, 5), rnd(-3, 3), rnd(1, 2.6), rnd(0.6, 1.5));
  if (t < 2.1) return true; const d0 = new V3(0, 0, 0); for (let i = 0; i < 30; i++) gib(['chunk', 'chunk', 'claw', 'chunk'][i % 4], mat.ice, T1.set(p.x + rnd(-1.3, 1.3), rnd(0.8, 4.4), p.z + rnd(-1.3, 1.3)), new V3(rnd(-7, 7), rnd(2, 9), rnd(-7, 7)), rnd(2, 4.6)); for (let i = 0; i < 150; i++) shards.spawn(p.x + rnd(-1.2, 1.2), rnd(0.5, 4.8), p.z + rnd(-1.2, 1.2), rnd(-8, 8), rnd(1, 9), rnd(-8, 8), rnd(1, 3.4), rnd(1.5, 3.5)); for (let i = 0; i < 60; i++) sparks.spawn(p.x, rnd(1, 4), p.z, rnd(-8, 8), rnd(2, 9), rnd(-8, 8), rnd(1.5, 3), rnd(1, 2.4)); for (let i = 0; i < 12; i++) puff(p.x + rnd(-2, 2), rnd(0.5, 4), p.z + rnd(-2, 2), 3.2, 1.6, 0xe6f3fc, 0.6, 0.5); Snd.shatter(true); Snd.shatter(true); Snd.boom(1.3); players.forEach(q => q.S.shake = 1); FN.E = null; return false;
}

/* ---------- the chopper ---------- */
const bird = new T.Group(); bird.visible = false; scene.add(bird); const birdY = new T.MeshStandardMaterial({ color: 0xc8962a, metalness: 0.35, roughness: 0.5, envMapIntensity: 0.8 }), birdD = new T.MeshStandardMaterial({ color: 0x2a2f33, metalness: 0.5, roughness: 0.6 }); let disc, tailTip, ladder, beam;
{ const bxx = (w, h2, d, m, x, y, z) => { const o = new T.Mesh(new T.BoxGeometry(w, h2, d), m); o.position.set(x, y, z); bird.add(o); return o; };
  bxx(3.6, 0.1, 1.9, birdD, 0, -0.05, 0); bxx(3.6, 0.1, 1.9, birdY, 0, 2.2, 0); bxx(3.6, 2.2, 0.06, birdD, 0, 1.1, -0.93); [-1.68, 1.68].forEach(x => bxx(0.24, 2.2, 0.08, birdY, x, 1.1, 0.93)); bxx(2.6, 0.12, 0.1, birdY, 0, 2.1, 0.94); bxx(0.06, 2.2, 1.9, birdD, 1.8, 1.1, 0); bxx(0.8, 0.45, 0.5, mat.cloth, 0, 0.23, -0.6);
  const nose = new T.Mesh(new T.SphereGeometry(1.15, 16, 10), birdY); nose.scale.set(1.25, 0.95, 0.84); nose.position.set(-1.9, 1.05, 0); bird.add(nose); const wind = new T.Mesh(new T.SphereGeometry(1.17, 14, 8, 2.2, 1.9, 0.6, 0.95), new T.MeshBasicMaterial({ color: 0x2c4256 })); wind.scale.copy(nose.scale); wind.position.copy(nose.position); bird.add(wind);
  const boom = new T.Mesh(new T.CylinderGeometry(0.2, 0.55, 5.6, 12), birdY); boom.rotation.z = -HP; boom.position.set(4.5, 1.6, 0); bird.add(boom); bxx(0.7, 1.4, 0.1, birdY, 7.1, 2.1, 0); tailTip = new T.Group(); tailTip.position.set(6.6, 1.6, 0); bird.add(tailTip); [-0.95, 0.95].forEach(z => { const s = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 4, 8), birdD); s.rotation.z = HP; s.position.set(0, -0.75, z); bird.add(s); [-1, 1].forEach(x => bxx(0.06, 0.75, 0.06, birdD, x, -0.4, z)); }); bxx(0.3, 0.6, 0.3, birdD, 0, 2.5, 0);
  disc = new T.Group(); disc.position.y = 2.85; const dm = new T.Mesh(new T.CircleGeometry(6.2, 40), new T.MeshBasicMaterial({ color: 0x9fb0be, transparent: true, opacity: 0.13, side: T.DoubleSide, depthWrite: false })); dm.rotation.x = -HP; disc.add(dm); for (let i = 0; i < 3; i++) { const b2 = new T.Mesh(new T.BoxGeometry(6.1, 0.05, 0.3), new T.MeshBasicMaterial({ color: 0x20262b, transparent: true, opacity: 0.35 })); b2.geometry.translate(3.05, 0, 0); b2.rotation.y = i * 2.094; disc.add(b2); } bird.add(disc);
  ladder = new T.Group(); [-0.2, 0.2].forEach(x => { const r = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 6.4, 5), cableM); r.position.set(x, -3.2, 1); ladder.add(r); }); for (let i = 0; i < 16; i++) { const r = new T.Mesh(new T.BoxGeometry(0.4, 0.035, 0.035), mat.lamp); r.position.set(0, -0.3 - i * 0.4, 1); ladder.add(r); } bird.add(ladder);
  beam = new T.Mesh(new T.CylinderGeometry(0.5, 2.2, 7, 24, 1, true), new T.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0.1, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending })); beam.position.set(0, -3.4, 1); bird.add(beam); }
const birdL = new T.PointLight(0xffe2b0, 0, 18, 1.2); scene.add(birdL);
Object.assign(GUNS, { doorgun: { ...GUNS.longhaul, name: 'Door gun', cal: 'on its mount, never runs dry', cost: 0, tier: 0, dmg: 92, mag: 100, res: 0, rate: 0.1, spread: 0.02, range: 120, kick: 0.75 } }); if (typeof VOICE !== 'undefined') { VOICE.doorgun = { ...VOICE.longhaul }; delete VOICE.doorgun.mech; } const doorTakes = () => { if (typeof Takes !== 'undefined' && Takes.sets && Takes.sets.longhaul) Takes.sets.doorgun = Takes.sets.longhaul; };
const LZT = ['It is over the yard. Go out through the porch.', 'It is over the yard. Take the passage below the office.'];
function lzPos() { const l = CRASH[G.station].lz; return { x: l[0] + PADM, y: 0, z: l[1] + PADM }; }
/* the crew is overhead: get to the ladder */
function toBoard() { G.rescue = 0; FN.st = 'board'; FN.t = 0; G.spawnT = 2; const l = lzPos(); bird.visible = ladder.visible = beam.visible = true; bird.rotation.set(0, 0, 0); bird.position.set(l.x, 6.7, l.z - 1); airText('LADDER DOWN', 'get to the yard', '#ffe08a'); Snd.sting(true); all(() => say('The chopper is here', LZT[G.station])); }
function boardUp() {
  if (FN.st !== 'board') return; FN.st = 'lift'; FN.t = 0; FN.fadeTo = 1; save.rescued++; gain(XP.rescue); store(); Snd.sting(true);
}
function startRide() {
  doorTakes(); FN.st = 'ride'; FN.t = 0; FN.cracked = {}; FN.spots.clear(); G.enemies.forEach(E => scene.remove(E.g)); G.enemies = []; G.flares.forEach(f => scene.remove(f.o)); G.flares = []; rimedReset(); G.toSpawn = 0; G.dark = 0; ladder.visible = beam.visible = false;
  FN.a = 2.2; FN.ft = 0; FN.ry = undefined; flyBird(0); all(p => { if (P.offer) tuck(); closeShop(); if (P.carry) dropIce(); if (P.down) getUp(P); P.hp = hpMax(); cur().rel = null; P.kit = { guns: P.guns, slot: P.slot }; cur().root.visible = false; P.guns = [give('doorgun')]; P.slot = 0; cur().root.visible = true; P.swap = 0.5; P.ride = 1; P.air = false; P.yaw = bird.rotation.y + Math.PI; P.pitch = -0.35; seat(); hud(); });
  const E = spawnOperator(), c = beatC(); E.g.position.set(c.x + 6, 0, c.z + 24); E.g.rotation.y = Math.PI; E.cd = 4; FN.fadeTo = 0; all(() => say('You made it', 'Hang on, they\'re pulling away'));
}
/* circle the yard with the door always facing in; players turn with it */
function flyBird(dt) {
  const c = beatC(), t = FN.ft = (FN.ft || 0) + dt, up = ease(clamp(t / 9, 0, 1)), r = lerp(9, 13.5, up), y = lerp(6.7, 9.2, up) + Math.sin(t * 0.9) * 0.35; FN.a -= dt * lerp(0.05, 0.2, up); bird.position.set(c.x + Math.cos(FN.a) * r, y, c.z + Math.sin(FN.a) * r); const ry = Math.atan2(c.x - bird.position.x, c.z - bird.position.z), d = FN.ry === undefined ? 0 : wrapA(ry - FN.ry); FN.ry = ry; bird.rotation.set(0.05 + Math.sin(t * 1.1) * 0.02, ry, Math.sin(t * 0.8) * 0.03); live().forEach(p => p.yaw += d);
}
function seat() { const i = P.i, s = G.n > 1 ? (i ? 0.45 : -0.45) : 0; bird.updateMatrixWorld(); v1.set(s, 0, 0.12).applyMatrix4(bird.matrixWorld); P.pos.copy(v1); P.vel.set(0, 0, 0); P.air = false; P.fall = 0; P.bob = 0; const c = bird.rotation.y + Math.PI, a = wrapA(P.yaw - c); if (FN.st === 'ride') { P.yaw = c + clamp(a, -1.15, 1.15); P.pitch = clamp(P.pitch, -1.25, 0.45); } P.sprint = 0; P.fig.scale.setScalar(0.001); }
{ const raw = playerStep; playerStep = function (dt, rdt, pd) { raw(dt, rdt, pd); if (P.ride) { if (cur().id === 'doorgun') cur().mag = 100; seat(); } }; }
{ const j = jump, t = throwFlare, e = equip, n = nextGun, m = melee, r = startReload; jump = function () { if (!P.ride) j(); }; throwFlare = function () { if (!P.ride) t(); }; equip = function (i) { if (!P.ride) e(i); }; nextGun = function (k) { if (!P.ride) n(k); }; melee = function () { if (!P.ride) m(); }; startReload = function (g) { if (!P.ride) r(g); }; }
/* the cable, the spin and the roof */
function startCrash() { FN.st = 'crash'; FN.t = 0; FN.from = bird.position.clone(); FN.r0 = bird.rotation.y; const E = FN.E; if (E) { E.act = null; } clearFx(); Snd.vox('alert', E ? E.g.position : bird.position, 1.8, 0.35); }
function crashStep(dt) {
  const t = FN.t, E = FN.E, H = UP.on ? UP.hole : shiftR(CRASH[G.station].hole), hx = (H[0] + H[2]) / 2, hz = (H[1] + H[3]) / 2; bird.updateMatrixWorld();
  if (t < 1.1) { flyBird(dt); FN.r0 = bird.rotation.y; FN.from.copy(bird.position); } else { const k = clamp((t - 1.1) / 3.7, 0, 1), q = k * k * (3 - 2 * k), spin = (t - 1.1) * 0.5 + Math.pow(k, 2) * 3.2, d = FN.r0 + spin - bird.rotation.y; bird.position.set(lerp(FN.from.x, hx, q), lerp(FN.from.y, 4.6, k * k) + Math.sin(k * 9) * 0.5 * (1 - k), lerp(FN.from.z, hz, q)); bird.rotation.set(0.05 + k * 0.28, FN.r0 + spin, Math.sin(t * 2.2) * 0.12 + k * 0.2); live().forEach(p => { p.yaw += d; p.S.shake = Math.max(p.S.shake, 0.35 + k * 0.5); p.S.vroll += dt * 9; }); }
  if (E) { E.arm[1] = -2.2; E.act = null; E.hand.getWorldPosition(v3); const a = v3.clone(), b = tailTip.getWorldPosition(new V3()), k = clamp((t - 0.35) / 0.6, 0, 1); if (t > 0.35 && t < 2.6) strand(lines[0], a, a.clone().lerp(b, k), 1.6); else lines[0].visible = false; }
  if (!FN.hook && t > 0.95) { FN.hook = 1; Snd.metal(220, 1, 1); Snd.metal(330, 1, 0.8, 0.1); live().forEach(p => p.S.shake = 1); all(() => say('It has the tail', 'Hold on')); }
  if (t > 4.7 && !FN.black) { FN.black = 1; FN.fade = FN.fadeTo = 1; Snd.crash(); chop(0); live().forEach(p => p.S.shake = 1); FN.hold = 0; }
  if (FN.black && ++FN.hold > 3) wake();
}
function wake() {
  FN.black = FN.hook = 0; clearFx(); bird.visible = false; birdL.intensity = 0; UP.art = wreckArt; wreckStation(); apply(); for (let i = 0; i < SN; i++) flake(i); for (let i = 0; i < 60; i++) holes[i].visible = false; const C = CRASH[G.station], w = C.wake; FN.crate = { x: w[0] + PADM + 0.9, y: 0, z: w[1] + PADM + 0.5 }; FN.crateT = 0;
  if (Q.at && inR(ST.R.stairs[0], Q.at.x, Q.at.z)) place(w[0] + PADM - 0.7, 0, w[1] + PADM);
  all(p => { P.vm.remove(cur().root); P.guns = P.kit.guns; P.slot = P.kit.slot; P.kit = null; P.ride = 0; P.fig.scale.setScalar(1); cur().root.visible = true; P.swap = 0.42; P.pos.set(w[0] + PADM, 0, w[1] + PADM + P.i * 0.7); P.vel.set(0, 0, 0); P.yaw = w[2]; P.pitch = 0.1; P.hp = hpMax(); P.hurtT = 9; P.dx = P.dz = 0; hud(); });
  G.heat = Math.max(G.heat, 75); G.enemies = G.enemies.filter(E => E === FN.E || (scene.remove(E.g), false)); const E = FN.E, c = beatC(); if (E) { E.g.position.set(c.x, 0, c.z + 9); E.g.rotation.y = Math.PI; E.act = null; E.cd = 5; E.ringCd = 16; E.hp = Math.max(E.max * BOSS.floor, E.hp); }
  FN.st = 'fight'; FN.t = 0; FN.fade = 1.6; FN.fadeTo = 0; flowT = 0; $('boss').hidden = false; all(() => say('The crew is gone', 'And it followed you down. Climb the wreck to reach the roof.')); Snd.beat();
}
/* what is left of the chopper, drawn with the station */
function wreckArt() {
  const r = ST.R.stairs[0], X0 = r[0], X1 = r[2], up = r[6] > r[5], zc = (r[1] + r[3]) / 2, w = r[3] - r[1], lo = up ? X0 : X1, hi = up ? X1 : X0, s = up ? 1 : -1, H = Math.max(r[5], r[6]), P3 = (k, y, z) => [lerp(lo, hi, k), lerp(0, H, k) + y, z], mk = (g, m, p, rot) => { const o = add(g, m, ...p); if (rot) o.rotation.set(...rot); o.castShadow = o.receiveShadow = true; return o; }, tilt = Math.atan2(H, Math.abs(hi - lo)) * s;
  for (let i = 0; i < 9; i++) { const p = P3((i + 0.5) / 9, 0.02, zc); mk(new T.BoxGeometry(0.07, 0.035, w), birdD, p, [0, 0, tilt]); } [r[1], r[3]].forEach((z, i) => { const p = P3(0.5, -0.12, z); mk(new T.BoxGeometry(Math.hypot(H, hi - lo), 0.34, 0.07), birdY, p, [i ? 0.12 : -0.12, 0, tilt]); });
  const tail = P3(1, 1.2, zc); mk(new T.CylinderGeometry(0.2, 0.5, 5, 12), birdY, [hi + s * 1.6, H + 1.25, r[1] - 0.75], [0.25, 0, -s * 1.1]); mk(new T.BoxGeometry(0.7, 1.3, 0.09), birdY, [hi + s * 3.7, H + 2.5, r[1] - 0.95], [0.3, 0, -s * 0.5]);
  mk(new T.BoxGeometry(6, 0.05, 0.32), birdD, [hi - s * 3.2, H + 0.12, r[3] + 1.4], [0, 0.35, 0.02]); const n = mk(new T.SphereGeometry(0.85, 14, 9), birdY, [lo - s * 0.05, 0.25, r[3] + 0.75], [0.3, 0.6, 0.4]); n.scale.set(1.2, 0.75, 0.8); const wn = mk(new T.SphereGeometry(0.87, 12, 7, 2.2, 1.9, 0.6, 0.95), new T.MeshBasicMaterial({ color: 0x18222c }), [lo - s * 0.05, 0.25, r[3] + 0.75], [0.3, 0.6, 0.4]); wn.scale.copy(n.scale);
  const h2 = UP.hole; for (let i = 0; i < 16; i++) { const side = i % 4, x = side < 2 ? rnd(h2[0], h2[2]) : side === 2 ? h2[0] : h2[2], z = side < 2 ? (side ? h2[3] : h2[1]) : rnd(h2[1], h2[3]); if (Math.abs(z - zc) < w / 2 + 0.1 && Math.abs(x - hi) < 0.6) continue; mk(new T.BoxGeometry(0.14, 0.05, rnd(0.5, 1.2)), i % 3 ? FIN.beam : FIN.trim, [x, H - 0.25 + rnd(-0.12, 0.2), z], [rnd(-0.7, 0.7), side < 2 ? rnd(-0.4, 0.4) : HP + rnd(-0.4, 0.4), rnd(-0.4, 0.4)]); }
  const c = FN.crate; if (c) { mk(new T.BoxGeometry(0.72, 0.36, 0.42), mat.green, [c.x, 0.18, c.z], [0, 0.4, 0]); mk(new T.BoxGeometry(0.74, 0.05, 0.44), birdD, [c.x, 0.38, c.z], [0, 0.4, 0]); mk(new T.BoxGeometry(0.2, 0.1, 0.02), M.brass, [c.x + 0.08, 0.2, c.z + 0.2], [0, 0.4, 0]); }
  const cw = CRASH[G.station].wake; [[lo - s * 0.75, r[1] - 0.45, 0.6], [cw[0] + PADM - 0.4, cw[1] + PADM + 1.5, 2.4]].forEach(([x, z, a], i) => { const b = new T.Group(); b.position.set(x, 0.17, z); b.rotation.set(-HP + 0.05, 0, a); level.add(b); const o = (g, m, X, Y, Z) => { const q = add(g, m, X, Y, Z, b); q.castShadow = true; return q; }; o(KIT[0].coat, crewM, 0, -1, 0); o(new T.SphereGeometry(0.15, 12, 10), birdY, 0, 0.66, 0); [-0.11, 0.11].forEach(X => o(KIT[1].leg, flesh, X, -0.2, 0)); [-1, 1].forEach(S2 => { const q = o(KIT[0].up, crewM, S2 * 0.3, 0.38, 0); q.rotation.z = S2 * (0.7 + i * 0.5); }); });
}
const crewM = new T.MeshStandardMaterial({ color: 0xb98a1c, roughness: 0.95 });

/* ---------- the running order ---------- */
{ const raw = target; target = function () {
  if (P.ride || FN.st === 'lift' || FN.st === 'down') return null; if (FN.st === 'board' && !P.down && near(lzPos(), 2.4)) return { text: 'Climb the ladder', act: boardUp };
  if (UP.on && FN.crate && !P.down && near(FN.crate, 1.5)) return FN.crateT > 0 ? { text: `Crew's crate · empty for ${Math.ceil(FN.crateT)}s` } : { text: 'Take rounds from the crew\'s crate', act() { FN.crateT = 60; const o = P; all(refill); as(o); } }; return raw(); }; }
{ const raw = airTarget; airTarget = function () { const t = raw(); if (t && (FN.st || G.ot || G.won) && t.act2 === callRescue) { t.alt = ''; t.act2 = null; } return t; }; }
{ const raw = waveStep; waveStep = function (dt) {
  FN.crateT = Math.max(0, FN.crateT - dt); if (!FN.st) return raw(dt); FN.t += dt; const alive = G.enemies.filter(E => !E.dead).length;
  if (FN.st === 'board') { bird.position.y = 6.7 + Math.sin(FN.t * 1.3) * 0.12; const l = lzPos(), o = P; chop(clamp(1.1 - Math.hypot(P.pos.x - l.x, P.pos.z - l.z) * 0.035, 0.25, 1)); if (alive < (FN.t < 25 ? 7 : 12) && (G.spawnT -= dt) <= 0) { G.spawnT = 1.6; spawnEnemy(pick()); } }
  else if (FN.st === 'lift') { if (FN.fade >= 0.99) startRide(); }
  else if (FN.st === 'ride') { flyBird(dt); all(seat); chop(0.8); G.heat = Math.min(100, G.heat + dt * 0.8); const E = FN.E; if (E && (FN.t > 60 || (E.hp <= E.max * BOSS.floor + 1 && FN.t > 24))) startCrash(); if (FN.t > 7 && !FN.said) { FN.said = 1; all(() => say('What is that', 'Open fire')); } }
  else if (FN.st === 'crash') { chop(0.9); crashStep(dt); if (FN.st === 'crash') all(seat); }
  else if (FN.st === 'fight') { const E = FN.E; G.heat = Math.min(100, G.heat + dt * 0.45); if (E) $('boss').querySelector('u').style.width = Math.max(0, E.hp / E.max * 100).toFixed(1) + '%'; }
  else if (FN.st === 'down') { if (FN.t > 0.4 && FN.t < 4) for (const E of G.enemies) if (!E.dead && E.kind !== 'operator' && Math.random() < dt * 5) { E.last = { amt: 1, g: cur() }; kill(E, v1.set(rnd(-1, 1), 0, rnd(-1, 1)).normalize().clone(), false); } if (!G.ot) FN.dawnTo = 1; if (FN.t > (G.ot ? 3.2 : 5.2) && !G.enemies.some(E => !E.dead)) G.ot ? lapDone() : wonScreen(); }
}; }
{ const raw = hurt; hurt = function (n, from) { if (P.ride || FN.st === 'lift' || FN.st === 'down') return; raw(n, from); }; }
{ const raw = screen; screen = function (dt) { raw(dt); const L = { board: 'Get to the ladder', lift: 'Climbing', ride: 'Door gun', crash: 'Going down', fight: 'Bring it down', down: '' }; if (FN.st) txt('left', L[FN.st]); if (P.ride) { txt('use', ''); h('kills').textContent = ''; h('res').textContent = ''; } }; }
{ const raw = heavyWorld; heavyWorld = function (dt) { raw(dt); rockStep(dt); }; }
{ const raw = step; step = function (rdt) { raw(rdt); sparks.step(rdt * (G.stop > 0 ? 0.06 : 1)); if (bird.visible) { disc.rotation.y += rdt * 19; birdL.intensity = lerp(birdL.intensity, FN.st === 'board' ? 7 : 3, 0.05); v1.set(0, 1.2, 0.4).applyMatrix4(bird.matrixWorld); birdL.position.copy(v1); if (FN.st === 'board') birdL.position.y -= 3.5; }
  if (FN.fade !== FN.fadeTo) { FN.fade = FN.fade < FN.fadeTo ? Math.min(FN.fadeTo, FN.fade + rdt * 2.2) : Math.max(FN.fadeTo, FN.fade - rdt * 0.9); } const o = clamp(FN.fade, 0, 1).toFixed(2); if (FN.fo !== o) { FN.fo = o; $('fade').style.opacity = o; }
  if (Math.abs(FN.dawn - FN.dawnTo) > 0.001) { FN.dawn += clamp(FN.dawnTo - FN.dawn, -rdt * 0.05, rdt * 0.28); dawnLight(); } }; }
/* the storm breaks: the sky warms from the horizon up, then in Overtime the night creeps back */
const NIGHT = { sky: new T.Color(), fog: new T.Color(), a: new T.Color(0xf0a878) }; let dawnB = -1;
function dawnLight() { const k = FN.dawn; NIGHT.fog.set(ST.fog).lerp(NIGHT.a, k * 0.62); scene.fog.color.copy(NIGHT.fog); scene.background.copy(NIGHT.fog); skyM.uniforms.fogc.value.copy(NIGHT.fog); skyM.uniforms.dawn.value = k; if (lights.hemi) lights.hemi.intensity = 1.25 + k * 1.7; if (moonL) { moonL.color.set(0x86aef0).lerp(NIGHT.a, k); moonL.intensity = 1.5 + k * 1.6; } if (Math.abs(k - dawnB) > 0.04 || k === FN.dawnTo) { dawnB = k; bakeSky(); } }

/* ---------- You won ---------- */
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, SPOTN = { throat: 'throat', knee: 'left knee', board: 'switchboard' };
const RULES = [];
function wonScreen() {
  FN.st = ''; G.mode = 'won'; overT = performance.now(); hush(); chop(0); [0, 0.35, 0.7].forEach(d => setTimeout(() => Snd.sting(true), d * 1000)); const w = G.won; $('wsum').innerHTML = [['Time', clock(w.t)], ['Waves held', w.wave], ['Shattered', w.kills], ['Headshots', w.heads], ['On target', w.acc + '%'], ['Weak spots', w.spots.length + ' of 3']].map(([a, b]) => `<div><dd>${b}</dd><dt>${a}</dt></div>`).join('');
  $('wspot').textContent = w.spots.length === 3 ? 'You found every weak spot: its throat, its left knee and the switchboard on its back.' : w.spots.length ? `You found its ${w.spots.map(k => SPOTN[k]).join(' and ')}. It has ${3 - w.spots.length === 1 ? 'one more weak spot' : `${3 - w.spots.length} more weak spots`}.` : 'You did it the hard way. It has three weak spots, and you never needed one.';
  $('wgot').innerHTML = fresh.map(m => `<div class="goal got"><i class="md on"></i><b>${m.name}</b><span>Unlocked: ${giftOf(m)}</span></div>`).join(''); $('wtimes').textContent = G.test ? 'This was a practice run from the test link, so it isn\'t saved.' : save.wins > 1 ? `That's ${save.wins} times you've beaten it.` : 'Your first win. It\'s saved, and nothing can take it away.'; players.forEach(p => p.hud.hidden = true); toasts.length = 0; $('toast').className = ''; show('won'); if (document.pointerLockElement) document.exitPointerLock();
}
function keepGoing() { if (G.mode !== 'won' || performance.now() - overT < 700) return; G.mode = 'play'; prev = performance.now(); live().forEach(p => { p.hud.hidden = false; p.hp = 100; }); G.ot = { lap: 1, w: 0, w0: G.wave, tw: twistOrder() }; G.lull = 24; G.held = G.wave; G.offerIn = 1.8; FN.dawnTo = 0; show(''); setLoose(true); lock(); all(p => { P.hp = hpMax(); refill(); hud(); say('Overtime', 'You already won. Now see how far you can go.'); }); }
function finishHere() { if (G.mode !== 'won' || performance.now() - overT < 700) return; over(true); }
$('wgo').onclick = keepGoing; $('wend').onclick = finishHere;

function finaleReset() {
  Object.assign(FN, { st: '', t: 0, E: null, cracked: {}, crate: null, crateT: 0, dawn: 0, dawnTo: 0, t0: G.time, fade: 0, fadeTo: 0, said: 0, black: 0, hook: 0 }); FN.spots.clear(); G.ot = null; G.won = null; G.newPart = null; clearFx(); sparks.clear(); bird.visible = false; birdL.intensity = 0; chop(0); $('boss').hidden = true; players.forEach(p => { p.ride = 0; p.kit = null; p.fig.scale.setScalar(1); }); if (skyM.uniforms.dawn.value) dawnLight();
}
{ const raw = nightReset; nightReset = function () { raw(); finaleReset(); if (G.test) testKit(); }; }
/* the test link (?boss=chopper, ?boss=ground or ?boss=overtime) skips straight to a part of the finale. Nothing done there is saved */
G.test = new URLSearchParams(location.search).get('boss');
function testKit() { setTimeout(() => { all(p => { P.scrap = 900; takeGun('garrison', true); takeGun('longhaul'); hud(); }); G.wave = G.held = 8; G.shelf = 3; if (G.test === 'ground') { G.lull = 0; startRide(); FN.st = 'crash'; FN.t = 9; FN.from = bird.position.clone(); FN.r0 = bird.rotation.y; FN.hook = 1; } else if (G.test === 'overtime') { G.lull = 0; startRide(); FN.st = 'crash'; FN.t = 9; FN.from = bird.position.clone(); FN.r0 = bird.rotation.y; FN.hook = 1; setTimeout(() => FN.E && bossDown(FN.E), 5000); } else { G.lull = 0; toBoard(); const l = lzPos(); all(p => { P.pos.set(l.x + 3 + P.i, 0, l.z); P.yaw = HP; }); } }, 60); }
