/* Whiteout Station: finding things and staying up. The minimap, the arrows to a Magpie or a downed partner, the revive ring, and the plate vest. */
const VEST = 100, VESTCOST = 120, MAPR = 17, MS = 9;

/* ---------- the plate vest: takes hits before you do, then breaks ---------- */
const vestCost = () => Math.max(20, Math.ceil(VESTCOST * (1 - (P.vest || 0) / VEST) / 5) * 5), vestFull = () => (P.vest || 0) >= VEST;
function buyVest() { if (vestFull()) return Snd.no(); const had = P.vest > 0; if (!pay(vestCost())) return; P.vest = VEST; Snd.metal(300, 0.9, 0.25); Snd.metal(420, 0.7, 0.2, 0.14); say(had ? 'Armour repaired' : 'Armour on', 'It takes the hits until it breaks'); tally('vests'); }
/* called from hurt(): returns what still gets through to your health */
function soak(n) {
  if (!(P.vest > 0)) return n; const took = Math.min(P.vest, n); P.vest -= took; Snd.metal(260 + rnd(0, 80), 0.9, 0.16); const f = fwd.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)); for (let i = 0; i < 5; i++) sparks.spawn(P.pos.x + f.x * 0.5, P.pos.y + 1.2, P.pos.z + f.z * 0.5, rnd(-2, 2), rnd(0, 3), rnd(-2, 2), 0.5, 0.6);
  if (P.vest < 0.5) { P.vest = 0; Snd.metal(150, 1.3, 0.6); Snd.metal(520, 0.8, 0.35, 0.1); Snd.metal(380, 0.7, 0.35, 0.24); for (let i = 0; i < 12; i++) chips.spawn(P.pos.x + f.x * 0.45, P.pos.y + 1.2, P.pos.z + f.z * 0.45, rnd(-3, 3), rnd(1, 4), rnd(-3, 3), rnd(0.6, 1.3), 1.2); S.shake = 1; rumble(1, 1, 260); say('Armour destroyed', 'Buy another at the workbench'); } return n - took;
}
players.forEach(p => { const g = p.vestO = new T.Group(); g.visible = false; p.fig.add(g); const o = add(new T.CylinderGeometry(0.285, 0.31, 0.46, 9), M.steel, 0, 1.16, 0, g); o.castShadow = true; [1.0, 1.16, 1.32].forEach(y => add(new T.CylinderGeometry(0.315, 0.315, 0.025, 9), M.dark, 0, y, 0, g)); [-0.13, 0.13].forEach(x => add(new T.BoxGeometry(0.06, 0.03, 0.42), M.wood, x, 1.43, 0, g)); });
{ const raw = nightReset; nightReset = function () { raw(); players.forEach(p => { p.vest = 0; p.rev = 0; }); }; }

/* ---------- the plan of the building, drawn once and again whenever a door opens ---------- */
const PLAN = { c: document.createElement('canvas'), key: '' };
function planDraw() {
  const key = `${ST.name}|${UP.on}|${doors.map(d => +d.open).join('')}`; if (key === PLAN.key) return; PLAN.key = key; const c = PLAN.c, Q = ST.R; c.width = Math.ceil(WX * MS); c.height = Math.ceil(WZ * MS); const x = c.getContext('2d'); x.scale(MS, MS);
  for (const { r, open, nest, w } of Q.rooms) { x.fillStyle = nest ? '#2b2624' : open ? '#5d7384' : w === 'rock' ? '#5c5148' : '#6e5a45'; x.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]); }
  x.lineWidth = 0.1; x.strokeStyle = 'rgba(255,240,215,.42)'; for (const s of Q.stairs) { const X = s[4] === 'x', a = X ? s[0] : s[1], b = X ? s[2] : s[3]; x.beginPath(); for (let v = a + 0.2; v < b; v += 0.45) X ? (x.moveTo(v, s[1]), x.lineTo(v, s[3])) : (x.moveTo(s[0], v), x.lineTo(s[2], v)); x.stroke(); }
  const line = (w, a, b, col, th) => { x.strokeStyle = col; x.lineWidth = th; x.beginPath(); w.ax === 'x' ? (x.moveTo(a, w.c), x.lineTo(b, w.c)) : (x.moveTo(w.c, a), x.lineTo(w.c, b)); x.stroke(); };
  for (const w of Q.walls) { let at = w.a; for (const o of [...w.op].sort((p, q) => p[0] - q[0])) { if (o[0] > at) line(w, at, o[0], '#efe6d6', 0.26); at = o[1]; if (o[2] === 'win' || o[2] === 'bar') line(w, o[0], o[1], '#8fd8ff', 0.2); else if (o[2] === 'lock' && ST.dd[o[4]] && !ST.dd[o[4]].open) line(w, o[0], o[1], '#ffb040', 0.34); } if (at < w.b) line(w, at, w.b, '#efe6d6', 0.26); }
}
players.forEach(p => {
  p.hud.insertAdjacentHTML('afterbegin', '<canvas class="map" width="340" height="340" aria-hidden="true"></canvas><div class="trk tmag" hidden><i></i><span></span></div><div class="trk tpal" hidden><i></i><span></span></div><div class="trk tfuel" hidden><i></i><span></span></div><div class="rev" hidden><div></div><b></b></div>');
  const s = p.hud.querySelector('.hpw'); s.insertAdjacentHTML('beforebegin', '<div class="armw" hidden><span>Armour</span><b class="armn"></b><div class="bar"><div class="armb"></div></div></div>');
});
document.head.insertAdjacentHTML('beforeend', `<style>.map{left:3vw;top:3vh;width:170px;height:170px}.mgoal{top:calc(3vh + 180px)}:is(#hud,#hud2) .perks{left:auto;top:auto;right:3vw;bottom:calc(3vh + 168px);text-align:right}@media (max-height:680px){.half .map{width:130px;height:130px}.half .mgoal{top:calc(3vh + 138px)}}
.armw{margin-top:7px;font-size:15px;display:flex;flex-wrap:wrap;justify-content:space-between}.armw[hidden]{display:none}.armw .bar{width:100%;height:12px}.armb{height:100%;background:repeating-linear-gradient(90deg,transparent 0 calc(25% - 2px),#0a121b calc(25% - 2px) 25%),linear-gradient(180deg,#e3ebf2,#7f909f);background-size:240px 100%}.armn{font-variant-numeric:tabular-nums}
.trk{transform:translate(-50%,-50%);text-align:center;font-size:15px;font-weight:700;white-space:nowrap;--t:#ffd76a;color:var(--t)}.trk[hidden]{display:none}.trk i{display:block;width:26px;height:26px;margin:0 auto 2px;background:var(--t);clip-path:polygon(50% 0,100% 100%,50% 74%,0 100%)}.tpal{--t:#ff8f78}.tfuel{--t:#ffb765}
.rev{left:50%;top:50%;transform:translate(-50%,-50%);text-align:center}.rev[hidden]{display:none}.rev div{width:116px;height:116px;margin:0 auto 8px;border-radius:50%;background:conic-gradient(#8fe08a calc(var(--v)*1%),rgba(8,14,20,.72) 0);-webkit-mask:radial-gradient(circle,transparent 43px,#000 44px);mask:radial-gradient(circle,transparent 43px,#000 44px)}.rev b{font-size:20px;background:rgba(8,14,20,.6);padding:2px 10px;border-radius:3px}</style>`);

/* ---------- the minimap: you in the middle, the way you face is up ---------- */
function mapDraw() {
  const c = h('map'), x = c.getContext('2d'), k = 170 / MAPR, R0 = 162; planDraw(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 340, 340); x.translate(170, 170); x.save(); x.beginPath(); x.arc(0, 0, R0, 0, 7); x.fillStyle = 'rgba(9,15,21,.82)'; x.fill(); x.clip(); x.rotate(P.yaw); x.scale(k, k); x.translate(-P.pos.x, -P.pos.z); x.globalAlpha = 0.92; x.drawImage(PLAN.c, 0, 0, WX, WZ); x.restore();
  x.lineWidth = 7; x.strokeStyle = '#59646e'; x.beginPath(); x.arc(0, 0, R0, 0, 7); x.stroke(); x.lineWidth = 2; x.strokeStyle = '#aeb9c2'; x.beginPath(); x.arc(0, 0, R0 + 3, 0, 7); x.stroke();
  const cs = Math.cos(P.yaw), sn = Math.sin(P.yaw), dot = (o, draw2, keep) => { let dx = (o.x - P.pos.x) * k, dz = (o.z - P.pos.z) * k, X = dx * cs - dz * sn, Y = dx * sn + dz * cs; const d = Math.hypot(X, Y), m = R0 - 20; if (d > m) { if (!keep) return; X *= m / d; Y *= m / d; } x.save(); x.translate(X, Y); draw2(d > m); x.restore(); }, ink = () => { x.lineWidth = 4; x.strokeStyle = '#0a1016'; x.lineJoin = 'round'; x.stroke(); };
  const mark2 = (col, l) => () => { x.fillStyle = col; x.beginPath(); x.arc(0, 0, 13, 0, 7); ink(); x.fill(); x.fillStyle = '#10161c'; x.font = '700 18px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(l, 0, 1); }; dot(FURN, mark2('#ff8a3c', 'F')); dot(BENCH, mark2('#7fc48a', 'W')); dot(VALVE, mark2('#e6d58a', 'B')); 
  if (mine() && P.way && !P.cage) dot(P.way, () => { x.rotate(Math.PI / 4); x.fillStyle = '#ffb040'; x.beginPath(); x.rect(-9, -9, 18, 18); ink(); x.fill(); }, true);
  const tri = (col, s) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, -s); x.lineTo(s * 0.75, s * 0.8); x.lineTo(0, s * 0.42); x.lineTo(-s * 0.75, s * 0.8); x.closePath(); ink(); x.fill(); };
  for (const E of G.enemies) if (E.kind === 'magpie' && !E.dead) dot(E.g.position, () => { x.fillStyle = '#ffd76a'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - HP, r = i % 2 ? 6 : 15; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); ink(); x.fill(); }, true);
  for (const D of DROPS) dot(D, () => { x.fillStyle = '#ffe9c4'; x.beginPath(); x.rect(-10, -4, 20, 8); ink(); x.fill(); });
  for (const p of live()) if (p !== P) dot(p.pos, () => { if (p.down) { x.fillStyle = '#ff5b45'; x.beginPath(); x.arc(0, 0, 17, 0, 7); ink(); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(-7, -7); x.lineTo(7, 7); x.moveTo(7, -7); x.lineTo(-7, 7); x.stroke(); } else { x.rotate(P.yaw - p.yaw); tri('#62c4ff', 18); } }, true);
  tri('#ffffff', 17);
}

/* ---------- arrows: over the thing when you can see it, round the crosshair when you can't ---------- */
function track(el, pos, up, label) {
  const e = h(el); if (!pos) { if (!e.hidden) e.hidden = true; return; } let q = pos, far = Math.hypot(pos.x - P.pos.x, pos.z - P.pos.z); if (mine()) { const a = zoneOf(P.pos), b = zoneOf(pos); if (a !== b) { const r = route(a, b); if (r) { q = r; up = 1.4; } } }
  e.hidden = false; v1.set(q.x, (q.y || 0) + up, q.z).applyMatrix4(P.cam.matrixWorldInverse); const ahead = v1.z < -0.3; v2.copy(v1).applyMatrix4(P.cam.projectionMatrix); const see = ahead && Math.abs(v2.x) < 0.86 && v2.y > -0.6 && v2.y < 0.8; let X, Y, a;
  if (see) { X = 50 + v2.x * 50; Y = 50 - v2.y * 50; a = Math.PI; } else { a = Math.atan2(v1.x, -v1.z); const asp = P.cam.aspect; X = 50 + Math.sin(a) * 30 / asp; Y = 50 - Math.cos(a) * 30; } e.style.left = X.toFixed(2) + '%'; e.style.top = Y.toFixed(2) + '%'; e.firstElementChild.style.transform = `rotate(${a.toFixed(3)}rad)`; const t = `${label} · ${Math.round(far)} m`; if (P.last[el] !== t) { P.last[el] = t; e.lastElementChild.textContent = t; }
}
{ const raw = screen; screen = function (dt) {
  raw(dt); const hide = !!P.ride, mp = h('map'); if (mp.hidden !== hide) mp.hidden = hide; if (!hide && (P.mapT = (P.mapT || 0) - dt) <= 0) { P.mapT = 0.032; mapDraw(); }
  const E = P.down || P.shop || hide ? null : G.enemies.find(e => e.kind === 'magpie' && !e.dead); track('tmag', E && E.g.position, 2.1, 'Magpie'); const pal = G.n > 1 ? players[1 - P.i] : null, need = pal && pal.down && !P.down && !P.shop && !hide && P.repair <= 0; track('tpal', need ? pal.pos : null, 1.1, 'Partner down');
  { const g = cur(), dry = g && ['saw', 'torch'].includes(g.def.heavy) && g.mag <= 0, b = Q.parts >= 3 && !Q.torch, on = (dry || b) && !E && !need && !P.down && !P.shop && !hide && !near(b ? BENCH : VALVE, 2.2); track('tfuel', on ? (b ? BENCH : VALVE) : null, 1.7, b ? 'Build the torch' : 'Boiler fuel'); }
  /* the revive ring shows for both of you */
  let v = -1, word = ''; if (pal) { const t = !P.down && P.repair > 0 && target(); if (t && t.up) { v = P.repair / 2; word = 'Reviving'; pal.rev = v; pal.revT = G.time; } else if (P.down && P.revT !== undefined && G.time - P.revT < 0.12) { v = P.rev; word = 'Getting you up'; } } const r = h('rev'), n = v < 0 ? -1 : Math.min(100, Math.round(v * 100)); if (P.last.rev !== n) { P.last.rev = n; r.hidden = n < 0; if (n >= 0) { r.firstElementChild.style.setProperty('--v', n); r.lastElementChild.textContent = `${word} ${n}%`; } }
  const a = Math.ceil(P.vest || 0); if (P.last.vest !== a) { P.last.vest = a; h('armw').hidden = a < 1; h('armn').textContent = a; h('armb').style.width = a / VEST * 100 + '%'; P.vestO.visible = a > 0; }
}; }
/* R with a chainsaw or torch in hand says how to fill it */
{ const raw = startReload; startReload = function (g) { if (g && ['saw', 'torch'].includes(g.def.heavy)) return say(g.mag > 99 ? 'Fuel is full' : `Fuel at ${Math.ceil(g.mag)}%`, g.mag > 99 ? '' : `Fill up at the boiler, the big green tank, for ${FUELCOST} scrap`); raw(g); }; }
