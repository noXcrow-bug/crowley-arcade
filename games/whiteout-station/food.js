/* Whiteout Station food. The Rimed drop tins; the pot by the furnace turns a tin into hot stew; H (or left on the D-pad) eats.
   Stew is the big heal. With no stew, H eats a tin cold for a smaller one, so nobody is stuck far from the fire. Also here: the health bar. */
const FD = { on: 0, q: [], ready: 0, g: null }, STEW = 70, COLD = 25, STEWS = 3, TINS = 9, POTMAX = 3, STEWCOST = 10, BITE = 1.15;

/* ---------- the pot: red enamel on an iron stand, on the corner of the furnace's stone ---------- */
const enamel = new T.MeshStandardMaterial({ color: 0xb3261c, metalness: 0.15, roughness: 0.28 }), cream = new T.MeshStandardMaterial({ color: 0xe9e2d0, roughness: 0.35 }), brothM = new T.MeshStandardMaterial({ color: 0x8a4a1c, roughness: 0.25 }), tinM = new T.MeshStandardMaterial({ color: 0xb9c0c6, metalness: 0.9, roughness: 0.3 });
function buildPot() {
  const g = FD.g = new T.Group(); g.position.set(FURN.x - 0.8, (FURN.y || 0) + 0.09, FURN.z + 0.74); level.add(g); const m = (geo, mt, x, y, z) => { const o = add(geo, mt, x, y, z, g); o.castShadow = o.receiveShadow = true; return o; };
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5, o = m(new T.CylinderGeometry(0.014, 0.018, 0.62, 8), M.dark, Math.cos(a) * 0.17, 0.3, Math.sin(a) * 0.17); o.rotation.set(Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12); }
  m(new T.TorusGeometry(0.17, 0.014, 8, 24), M.dark, 0, 0.6, 0).rotation.x = HP; m(new T.CylinderGeometry(0.13, 0.1, 0.05, 18), M.dark, 0, 0.36, 0); FD.coal = m(new T.CylinderGeometry(0.1, 0.1, 0.02, 16), new T.MeshBasicMaterial({ color: 0xff6a20 }), 0, 0.387, 0); FD.coal.castShadow = false;
  m(new T.CylinderGeometry(0.2, 0.17, 0.24, 26), enamel, 0, 0.73, 0); m(new T.TorusGeometry(0.2, 0.011, 8, 28), cream, 0, 0.85, 0).rotation.x = HP; [-1, 1].forEach(s => { const o = m(new T.TorusGeometry(0.045, 0.01, 8, 14), M.dark, s * 0.215, 0.79, 0); o.rotation.x = HP; });
  FD.broth = m(new T.CylinderGeometry(0.186, 0.186, 0.01, 24), brothM, 0, 0.835, 0); FD.lid = new T.Group(); FD.lid.position.set(0, 0.855, 0); g.add(FD.lid); const lid = (geo, mt, y) => { const o = add(geo, mt, 0, y, 0, FD.lid); o.castShadow = true; return o; }; lid(new T.CylinderGeometry(0.07, 0.2, 0.05, 26), enamel, 0.025); lid(new T.SphereGeometry(0.024, 12, 8), M.dark, 0.066);
  [[0.3, 0, 0.1], [0.24, 0, 0.22], [0.28, 0.11, 0.16]].forEach(([x, y, z]) => { m(new T.CylinderGeometry(0.042, 0.042, 0.105, 16), tinM, x, y + 0.053, z); m(new T.CylinderGeometry(0.0432, 0.0432, 0.07, 16, 1, true), cream, x, y + 0.053, z); });
}
{ const raw = world; world = function () { raw(); buildPot(); }; } buildPot();
const potAt = () => FD.g.position, gulp = n => { if (!Snd.ctx) return; const t = Snd.ctx.currentTime; for (let i = 0; i < n; i++) Snd.tone(t + i * 0.24, 'sine', 210, 120, 0.22, 0.1, [Snd.bus], 0.02); };
function cook() { if (P.tins < 1) { Snd.no(); return say('No food tins', 'The Rimed drop them now and then'); } if (!pay(STEWCOST)) return; P.tins--; FD.q.push(9); Snd.metal(900, 0.5, 0.12); Snd.hiss(Snd.ctx && Snd.ctx.currentTime, 'bandpass', 2600, 900, 0.8, 0.35, 0.9, [Snd.bus]); }
function ladle() { const n = Math.min(FD.ready, STEWS - P.stews); if (n < 1) { Snd.no(); return say('Your hands are full', `${STEWS} stews at most`); } FD.ready -= n; P.stews += n; Snd.metal(1200, 0.35, 0.08); say(n > 1 ? `${n} hot stews` : 'Hot stew', `Press ${pad ? 'left on the D-pad' : 'H'} to eat when you're hurt`); }
function potTarget() {
  const n = FD.q.length, more = P.tins > 0 && n + FD.ready < POTMAX, add2 = `Cook a stew · 1 tin, ${STEWCOST} scrap`; if (FD.ready && P.stews < STEWS) return { text: `Take the stew · ${FD.ready} ready`, act: ladle, alt: more ? add2 : '', act2: more ? cook : null };
  if (more) return { text: `${add2} · you have ${plural(P.tins, 'tin')}`, act: cook }; if (n) return { text: G.heat > 0 ? `Simmering · ${Math.ceil(FD.q[0] / potRate())}s` : 'The pot has gone cold. Light the furnace' }; return FD.ready ? { text: `${FD.ready} ready · you can't carry any more` } : { text: 'The stew pot · you need a food tin' };
}
const potRate = () => G.heat <= 0 ? 0.001 : G.heat > 60 ? 1.5 : 1;
/* the pot stands right beside the furnace, so whichever one you look at is the one you use */
const facing = o => { const a = Math.atan2(-(o.x - P.pos.x), -(o.z - P.pos.z)) - P.yaw; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); };
{ const raw = target; target = function () { const t = raw(); if ((t && t.up) || P.down || P.carry || P.cage || P.ride || !FD.g) return t; const p = potAt(); if (!near(p, 2) || (t && facing(p) > facing(FURN))) return t; return facing(p) < 0.75 ? potTarget() : t; }; }
function potStep(dt) {
  if (!FD.g) return; const hot = G.heat > 0; FD.coal.visible = hot; if (FD.q.length && (FD.q[0] -= dt * potRate()) <= 0) { FD.q.shift(); FD.ready++; const o = P; as(players[0]); const p = potAt(); if (up1().some(q => Math.hypot(q.pos.x - p.x, q.pos.z - p.z) < 14 && Math.abs(q.pos.y - p.y) < 3)) Snd.metal(1500, 0.4, 0.4); as(o); }
  const busy = FD.q.length && hot; FD.broth.visible = !!(FD.q.length || FD.ready); FD.lid.position.x = FD.ready && !busy ? 0.13 : 0; FD.lid.rotation.z = FD.ready && !busy ? -0.35 : busy ? Math.sin(G.time * 17) * 0.02 : 0; FD.lid.position.y = 0.855 + (busy ? Math.abs(Math.sin(G.time * 11)) * 0.006 : 0);
  if ((busy || FD.ready) && Math.random() < dt * (busy ? 5 : 2.2)) puff(potAt().x + rnd(-0.08, 0.08), potAt().y + 0.95, potAt().z + rnd(-0.08, 0.08), 0.22, 1.1, 0xf4efe6, 0.32, 0.5);
}

/* ---------- eating ---------- */
players.forEach(p => {
  const g = p.mug = new T.Group(), put = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; }; g.visible = false; p.vm.add(g);
  p.mugA = new T.Group(); p.mugB = new T.Group(); g.add(p.mugA, p.mugB); const into = (o, q) => (q.add(o), o);
  into(put(new T.CylinderGeometry(0.047, 0.043, 0.09, 26, 1, true), new T.MeshStandardMaterial({ color: 0xb3261c, metalness: 0.15, roughness: 0.28, side: T.DoubleSide }), 0, 0, 0), p.mugA); into(put(new T.TorusGeometry(0.047, 0.003, 8, 26), cream, 0, 0.045, 0), p.mugA).rotation.x = HP; into(put(new T.CylinderGeometry(0.044, 0.044, 0.004, 24), brothM, 0, 0.03, 0), p.mugA); into(put(new T.TorusGeometry(0.026, 0.006, 8, 16), enamel, 0.06, 0, 0), p.mugA); [[-0.016, 0.01, 0xd9772b], [0.014, -0.014, 0xd8c08a], [0.012, 0.018, 0x5f8a3a]].forEach(([x, z, c]) => { into(put(new T.SphereGeometry(0.009, 8, 6), new T.MeshStandardMaterial({ color: c, roughness: 0.5 }), x, 0.033, z), p.mugA); });
  into(put(new T.CylinderGeometry(0.037, 0.037, 0.1, 24), tinM, 0, 0, 0), p.mugB); into(put(new T.CylinderGeometry(0.0375, 0.0375, 0.07, 24, 1, true), cream, 0, 0, 0), p.mugB); into(put(new T.CylinderGeometry(0.0378, 0.0378, 0.02, 24, 1, true), enamel, 0, 0.004, 0), p.mugB); into(put(new T.CylinderGeometry(0.034, 0.034, 0.003, 20), brothM, 0, 0.05, 0), p.mugB);
  const hd = new T.Group(); hd.position.set(0.004, -0.012, 0.03); g.add(hd); bx(hd, 0.075, 0.07, 0.035, M.glove, 0.01, 0, 0.026); for (let i = 0; i < 4; i++) bx(hd, 0.05, 0.0145, 0.018, M.glove, -0.045, 0.026 - i * 0.017, -0.008).rotation.y = -0.75; bx(hd, 0.018, 0.018, 0.06, M.glove, 0.05, 0.022, -0.004).rotation.y = 0.3; const sl = new T.Mesh(new T.CylinderGeometry(0.04, 0.052, 0.3, 14), p.i ? BLUE : M.sleeve); sl.position.set(0.06, -0.13, 0.13); sl.rotation.set(-0.8, 0, 0.42); hd.add(sl); p.eatSleeve = sl;
});
function eat() {
  if (P.down || P.shop || P.offer || P.eat || P.melee > 0 || G.mode !== 'play') return; if (P.carry) return say('Your hands are full', 'Put the ice down first'); if (!P.stews && !P.tins) { Snd.no(); return say('Nothing to eat', 'Cook food tins in the pot by the furnace'); } if (P.hp >= hpMax() - 1) return say('You\'re at full health', '');
  P.eat = { t: 0, stew: P.stews > 0, g: 0 }; P.mugA.visible = P.eat.stew; P.mugB.visible = !P.eat.stew; if (!P.i) P.eatSleeve.material = sleeveMat(look().sleeve); cur().rel = null; P.ads = 0; Snd.metal(P.eat.stew ? 1300 : 800, 0.3, 0.07);
}
function eatStep(dt) {
  if (P.mend > 0) { const n = Math.min(P.mend, dt * 60); P.mend -= n; if (!P.down) P.hp = Math.min(hpMax(), P.hp + n); if (P.hp >= hpMax()) P.mend = 0; } const E = P.eat; if (!E) return; if (P.down || P.melee > 0 || P.carry) { P.eat = null; P.mug.visible = false; return; } // swinging the hatchet drops the meal, but you keep the food
  E.t += dt; P.swap = Math.max(P.swap, 0.42); if (!E.g && E.t > 0.42) { E.g = 1; gulp(3); } if (E.t < BITE) return; P.eat = null; P.mug.visible = false; if (E.stew) { P.stews--; P.mend = STEW; P.cold = 0; } else { P.tins--; P.mend = COLD; } tally('meals'); Snd.metal(700, 0.25, 0.06);
}
{ const raw = playerStep; playerStep = function (dt, rdt, pd) { if (!P.shop && pd.hit(14)) eat(); eatStep(dt); raw(dt, rdt, pd); }; }
{ const raw = view; view = function (rdt, dt) { raw(rdt, dt); const E = P.eat; if (!P.mug) return; P.mug.visible = !!E; if (!E) return; const k = E.t / BITE, up = ease(clamp(k / 0.32, 0, 1)) * (1 - ease(clamp((k - 0.86) / 0.14, 0, 1))), sip = ease(clamp((k - 0.3) / 0.2, 0, 1)); P.mug.position.set(0.07 - 0.05 * sip, -0.36 + 0.25 * up + 0.025 * sip + Math.sin(E.t * 13) * 0.003 * sip, -0.36 + 0.06 * sip); P.mug.rotation.set(0.12 + 0.62 * sip, 0, 0.06); }; }
addEventListener('keydown', e => { if (e.code === 'KeyH' && !e.repeat && G.mode === 'play') { as(players[0]); eat(); } }); if (typeof OWN !== 'undefined') OWN.push('KeyH');

/* ---------- tins from the Rimed: about one in seven, and never a long dry spell ---------- */
{ const raw = kill; kill = function (E, dir, head) { const was = E.dead, big = BIG(E) || E.kind === 'operator'; raw(E, dir, head); if (was || !E.dead || big || G.mode !== 'play') return; P.dry = (P.dry || 0) + 1; if (Math.random() > (E.kind === 'bulwark' ? 0.4 : 0.1) && P.dry < 13) return; P.dry = 0; if (P.tins >= TINS) return; P.tins++; P.tinT = 1.6; Snd.metal(1050, 0.4, 0.14, 0.12); if (!P.tinTold) { P.tinTold = 1; if (!(P.sayT > 0)) say('Food tin', 'Cook it in the pot by the furnace'); } }; }
{ const raw = nightReset; nightReset = function () { raw(); FD.q.length = 0; FD.ready = 0; players.forEach(p => { p.stews = 1; p.tins = 1; p.eat = null; p.mend = 0; p.dry = 0; p.tinT = 0; p.tinTold = 0; if (p.mug) p.mug.visible = false; }); }; }

/* ---------- the health bar, always under the furnace ---------- */
players.forEach(p => { const s = p.hud.querySelector('.stat'), g = p.hud.querySelector('.mgauge'); if (g) s.appendChild(g); s.insertAdjacentHTML('beforeend', '<div class="hpw"><span>Health</span><b class="hpn"></b><div class="bar"><div class="hpb"></div></div></div><div class="food"></div>'); });
document.head.insertAdjacentHTML('beforeend', `<style>.stat{width:240px}.stat .mgauge{margin-top:8px}.hpw{margin-top:7px;font-size:15px;display:flex;flex-wrap:wrap;justify-content:space-between}.hpw .bar{width:100%;height:12px}.hpb{height:100%;background:linear-gradient(180deg,#8fe08a,#3f9a4a)}.hpw.hurt .hpb{background:linear-gradient(180deg,#ffd07a,#d98a24)}.hpw.low .hpb{background:linear-gradient(180deg,#ff8f78,#cf3322)}.hpw.low{color:#ffb3a3}.hpn{font-variant-numeric:tabular-nums}.food{margin-top:5px;font-size:15px;color:#cfe0ec;white-space:nowrap}.food b{color:#ffd08a}.food.new{color:#ffe3a8}.dig .perks{bottom:calc(3vh + 236px)}</style>`);
{ const raw = screen; screen = function (dt) {
  raw(dt); const m = hpMax(), v = Math.max(0, Math.min(m, P.hp)), k = v / m; css('hpb', 'width', (k * 100).toFixed(1) + '%'); txt('hpn', `${Math.ceil(v)}`); const c = k <= 0.35 ? 'hpw low' : k <= 0.7 ? 'hpw hurt' : 'hpw'; if (P.last.hpc !== c) { P.last.hpc = c; h('hpw').className = c; }
  if (P.tinT > 0) P.tinT -= dt; const key = pad ? 'D-pad left' : 'H', any = P.stews || P.tins, f = (any && k < 0.7 ? `<b>${key}: ${P.stews ? 'eat stew' : 'eat a cold tin'}</b> · ` : '') + `${plural(P.stews, 'stew')} · ${plural(P.tins, 'tin')}`; if (P.last.food !== f) { P.last.food = f; h('food').innerHTML = f; } const n = P.tinT > 0 ? 'food new' : 'food'; if (P.last.foodc !== n) { P.last.foodc = n; h('food').className = n; } }; }
{ const raw = step; step = function (rdt) { raw(rdt); if (G.mode === 'play' && !(G.stop > 0)) potStep(rdt); }; }
