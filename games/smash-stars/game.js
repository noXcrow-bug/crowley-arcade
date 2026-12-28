/* Smash Stars: controls, what's drawn over the picture, menus and the main loop. */
(function () {
'use strict';
const $ = q => document.querySelector(q), { WEP, wrap, clamp } = SS, V = VIEW, PI = Math.PI;
const COARSE = matchMedia('(any-pointer: coarse)').matches, FINE = matchMedia('(any-pointer: fine)').matches;
const SHOP = {
  hat: [['pot', 'Pot Helm', 0], ['horns', 'Horned Helm', 0], ['bucket', 'Bucket', 10], ['frog', 'Frog', 15], ['bear', 'Bear', 20], ['pumpkin', 'Pumpkin', 25], ['wizard', 'Wizard', 30], ['shark', 'Shark', 40], ['crown', 'Crown', 50], ['unicorn', 'Unicorn', 60]],
  cape: [['team', 'Team colours', 0], ['red', 'Red', 8], ['leaf', 'Leaf', 8], ['night', 'Midnight', 12], ['pink', 'Pink', 12], ['snow', 'Snow', 16], ['gold', 'Gold', 30]]
};
/* ---------------- saving ---------------- */
const KEY = 'smash-stars.v1', FRESH = { stars: 0, games: 0, wins: 0, smashes: 0, best: 0, trophies: {}, forged: {}, own: { pot: 1, horns: 1, team: 1 }, fit: [{ hat: 'pot', cape: 'team' }, { hat: 'horns', cape: 'team' }], set: { sound: true, look: 1, shake: true, players: 1, diff: 'easy', map: 0 } };
let D; try { D = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { D = {}; } D = Object.assign(JSON.parse(JSON.stringify(FRESH)), D); D.set = Object.assign({}, FRESH.set, D.set); D.own = Object.assign({}, FRESH.own, D.own);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} };

/* ---------------- drawing setup ---------------- */
const hud = $('#hud'), g2 = hud.getContext('2d'), R = { low: false }; let gl;
gl = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: (window.devicePixelRatio || 1) < 2.5, powerPreference: 'high-performance' }); gl.outputEncoding = THREE.sRGBEncoding; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false; gl.autoClear = false;
let VW = 0, VH = 0, ratio = Math.min(window.devicePixelRatio || 1, COARSE ? 1.8 : 2), HR = Math.min(window.devicePixelRatio || 1, 2), safe = { t: 0, b: 0, l: 0, r: 0 };
const cams = [0, 1].map(() => new THREE.PerspectiveCamera(60, 1, .12, 230));
let panes = [], S = null, X = null, humans = [], state = 'home', t0 = 0, count = 0, endT = 0, touchSeen = COARSE && !FINE, cabin = null, menuMode = 'home';

function layout() {
  VW = innerWidth; VH = innerHeight; const cs = getComputedStyle($('#safe')); safe = { t: parseFloat(cs.paddingTop) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0, r: parseFloat(cs.paddingRight) || 0 };
  gl.setPixelRatio(ratio); gl.setSize(VW, VH, false); hud.width = Math.round(VW * HR); hud.height = Math.round(VH * HR);
  const two = humans.length > 1, tall = VH > VW; panes = [];
  if (!two) panes.push({ x: 0, y: 0, w: VW, h: VH });
  else if (tall) { const face = humans.every(h => h.how === 'touch'), a = VH / 2 - 2; panes.push({ x: 0, y: VH - a, w: VW, h: a }, { x: 0, y: 0, w: VW, h: a, flip: face }); }
  else { const a = VW / 2 - 2; panes.push({ x: 0, y: 0, w: a, h: VH }, { x: VW - a, y: 0, w: a, h: VH }); }
  panes.forEach((p, i) => { p.i = i; p.cam = cams[i]; const u = p.u = clamp(Math.min(p.w, p.h) / 390, .74, 1.35);
    /* room for the notch and the home bar, whichever way up this view is */
    p.top = p.flip ? safe.b * 0 : p.y < 5 ? safe.t : 0; p.bot = p.flip ? safe.t : p.y + p.h > VH - 5 ? safe.b : 0; p.lt = p.x < 5 ? safe.l : 0; p.rt = p.x + p.w > VW - 5 ? safe.r : 0;
    const r = p.r = 54 * u, m = 26 * u + (p.h < 480 && p.w > p.h ? 14 : 0); p.L = [p.lt + m + r, p.h - p.bot - m - r]; p.R = [p.w - p.rt - m - r, p.h - p.bot - m - r]; const wide = p.w > 560 && p.w > p.h, sr = (p.h < 480 ? 29 : 34) * u; p.star = [p.w - p.rt - sr - 14 * u - (wide ? 122 * u : 0), p.h - p.bot - m - r * 2 - (wide ? -4 : p.h < 480 ? 34 : 52) * u, sr];
    p.swap = wide ? [p.w - p.rt - sr - 10 * u, p.star[1] - sr * 1.5, sr * .86] : [p.star[0], p.star[1] - sr * 2 - 8 * u, sr * .86];
    V.lens(p.cam, p.w, p.h); p.cam.back = null; p.pops = p.pops || []; });
}
let lay = 0; const relay = () => { clearTimeout(lay); lay = setTimeout(layout, 60); layout(); }; addEventListener('resize', relay); addEventListener('orientationchange', () => setTimeout(layout, 250)); document.addEventListener('fullscreenchange', relay);

/* ---------------- controls ---------------- */
const keys = {}, touches = new Map(), mouse = { dx: 0, dy: 0, down: false, up: false, slam: false };
const local = (p, x, y) => p.flip ? [p.x + p.w - x, p.y + p.h - y] : [x - p.x, y - p.y];
const paneAt = (x, y) => panes.find(p => x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h) || panes[0];
hud.addEventListener('pointerdown', e => {
  SND.wake(); if (state !== 'play') return; e.preventDefault();
  if (e.pointerType === 'mouse') { if (document.pointerLockElement !== hud) { lock(); if (hud.requestPointerLock) return; } if (e.button === 2) mouse.slam = true; else if (e.button === 0) mouse.down = true; return; }
  touchSeen = true; if (humans.length === 1 && humans[0].how !== 'touch') { humans[0].how = 'touch'; layout(); }
  const p = paneAt(e.clientX, e.clientY), [x, y] = local(p, e.clientX, e.clientY), h = humans[p.i]; if (!h || h.how !== 'touch') return;
  const used = s => [...touches.values()].some(t => t.p === p.i && t.s === s);
  if (Math.hypot(x - p.star[0], y - p.star[1]) < p.star[2] * 1.35 && !used('R')) { S.ks[h.k].in.slam = true; if (S.ks[h.k].star < 1) h.nostar = .4; touches.set(e.pointerId, { p: p.i, s: 'star' }); return; }
  if (Math.hypot(x - p.swap[0], y - p.swap[1]) < p.swap[2] * 1.3) { S.ks[h.k].in.swap = true; touches.set(e.pointerId, { p: p.i, s: 'star' }); return; }
  const s = x < p.w * .47 ? 'L' : 'R'; if (used(s)) return;
  /* the stick comes to your thumb, but stays far enough in to pull every way */
  const r = p.r * .9; touches.set(e.pointerId, { p: p.i, s, ox: clamp(x, p.lt + r * .7, p.w - p.rt - r * .7), oy: clamp(y, r, p.h - p.bot - r * .75), x, y, sx: x, sy: y, t: performance.now(), far: 0, dx: 0, dy: 0 });
});
hud.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') return; const t = touches.get(e.pointerId); if (!t || t.s === 'star') return; const [x, y] = local(panes[t.p] || panes[0], e.clientX, e.clientY); t.dx += x - t.x; t.dy += y - t.y; t.x = x; t.y = y; t.far = Math.max(t.far, Math.hypot(x - t.sx, y - t.sy));
});
const lift = e => {
  if (e.pointerType === 'mouse') { if (e.button === 0 && mouse.down) { mouse.down = false; mouse.up = true; } return; }
  const t = touches.get(e.pointerId); if (!t) return; touches.delete(e.pointerId); if (t.s !== 'R' || !S || !humans[t.p]) return; const k = S.ks[humans[t.p].k];
  if (e.type === 'pointercancel' || cancelling(t)) { k.in.draw = false; k.ch = 0; return; }
  if (performance.now() - t.t < 210 && t.far < 13) k.in.quick = true; else k.in.fire = true;
};
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
/* while the bow is drawn, the star button turns into "put it away" */
const cancelling = t => { const p = panes[t.p]; return p && t.far > 20 && Math.hypot(t.x - p.star[0], t.y - p.star[1]) < p.star[2] * 1.15; };
const lock = () => { if (!COARSE || FINE) try { const q = hud.requestPointerLock && hud.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } catch (e) {} };
document.addEventListener('mousemove', e => { if (document.pointerLockElement === hud) { mouse.dx += clamp(e.movementX, -250, 250); mouse.dy += clamp(e.movementY, -250, 250); if (humans[0] && humans[0].how === 'touch' && !touches.size && humans.length === 1) { humans[0].how = 'keys'; layout(); } } });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && state === 'play' && humans.some(h => h.how === 'keys')) pause(); });
addEventListener('contextmenu', e => { if (state === 'play') e.preventDefault(); }); for (const n of ['touchmove', 'gesturestart']) document.addEventListener(n, e => { if (state === 'play') e.preventDefault(); }, { passive: false });
addEventListener('keydown', e => { if (e.repeat) { if (state === 'play' && /Space|Arrow/.test(e.code)) e.preventDefault(); return; } keys[e.code] = true; if (state === 'play') { if (e.code === 'Escape' || e.code === 'KeyP') pause(); if (e.code === 'KeyF' || e.code === 'Tab') { const h = humans.find(h => h.how === 'keys'); if (h) S.ks[h.k].in.swap = true; } if (/Space|Arrow|Tab/.test(e.code)) e.preventDefault(); if (humans.length === 1 && /Key[WASD]/.test(e.code) && humans[0].how === 'touch') { humans[0].how = 'keys'; layout(); } } else if (state === 'paused' && e.code === 'Escape') resume(); });
addEventListener('keyup', e => keys[e.code] = false); addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.down = false; });
const pads = () => { try { return [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(p => p && p.connected && p.axes.length >= 4 && p.buttons.length >= 10); } catch (e) { return []; } };
const dz = v => Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84;
let padOld = [];
/* aim help for thumbs: [how near counts, turning speed over a target, pull]. Never aims or picks a target. */
/* fastest the view keeps turning with the thumb outside the ring (radians a second) */
const EDGE = 1.35;
const AID = { easy: [.035, .7, .9], normal: [.012, .8, 0], hard: [0, .9, 0] };
function control(h, dt) {
  const k = S.ks[h.k], i = k.in, p = panes[h.n]; if (!p) return; let mx = 0, mz = 0, yaw = 0, pit = 0, aim = false, assist = 0; const look = D.set.look; h.nostar = Math.max(0, (h.nostar || 0) - dt);
  if (h.how === 'touch') {
    assist = AID[D.set.diff][0]; let l = null, r = null; for (const t of touches.values()) if (t.p === h.n) { if (t.s === 'L') l = t; if (t.s === 'R') r = t; }
    if (l) { let x = (l.x - l.ox) / p.r, y = (l.y - l.oy) / p.r; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; l.ox = l.x - x * p.r; l.oy = l.y - y * p.r; } if (m > .14) { mx = x; mz = -y; } h.sl = [x, y]; } else h.sl = null;
    if (r) {
      h.rest = 0;
      const held = performance.now() - r.t; if (held > 130 || r.far > 9) aim = !cancelling(r);
      /* the thumb turns you directly, always at the same rate. Only when it's pushed right outside the ring does the view
         also keep turning: slowly, easing in, and stopping at once when the thumb comes back or reverses */
      const mv = clamp(r.dx, -70, 70); yaw = -mv * .0066 * look / Math.max(.85, p.u); pit = -clamp(r.dy, -70, 70) * .0042 * look; r.dx = r.dy = 0; const x = (r.x - r.ox) / p.r, y = (r.y - r.oy) / p.r, m = Math.hypot(x, y); const out = clamp((Math.abs(x) - 1.08) / .4, 0, 1), want = cancelling(r) || mv * x < -.5 ? 0 : Math.sign(x) * out * out * (3 - 2 * out) * EDGE; r.spin = !want || want * (r.spin || 0) < 0 ? 0 : (r.spin || 0) + (want - (r.spin || 0)) * (1 - Math.exp(-dt * 3.5)); if (Math.abs(r.spin) > Math.abs(want)) r.spin = want; h.spin = r.spin; yaw -= r.spin * look * dt; h.sr = [m > 1 ? x / m : x, m > 1 ? y / m : y]; h.put = cancelling(r);
    } else { h.sr = null; h.put = false; h.spin = 0; h.rest = (h.rest || 0) + dt; if (l) yaw -= mx * Math.min(1, .35 + Math.abs(mx)) * .95 * clamp((h.rest - .45) / .6, 0, 1) * look * dt; if (l) k.pitch *= Math.exp(-dt * .5); }
    if (!k.dead) i.draw = aim;
  }
  if (h.how === 'keys' || humans.length === 1) {
    const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0); if (f || s) { mx = s; mz = f; }
    if (h.how === 'keys') { yaw -= mouse.dx * .0023 * look; pit -= mouse.dy * .002 * look; i.draw = mouse.down; if (mouse.up) i.fire = true; }
    if (mouse.slam || keys.KeyE || keys.KeyQ) i.slam = true; if (keys.Space) { i.jump = true; } mouse.dx = mouse.dy = 0; mouse.up = mouse.slam = false;
  }
  const gp = h.pad != null ? pads()[h.pad] : null;
  if (gp) {
    const o = padOld[h.pad] || {}, b = n => gp.buttons[n] && gp.buttons[n].value > .35, x = dz(gp.axes[0]), y = dz(gp.axes[1]), rx = dz(gp.axes[2]), ry = dz(gp.axes[3]); if (x || y) { mx = x; mz = -y; } const any = x || y || rx || ry || b(7) || b(0);
    if (any && humans.length === 1 && h.how !== 'pad') { h.how = 'pad'; layout(); } if (h.how === 'pad') { assist = AID[D.set.diff][0]; yaw -= rx * Math.abs(rx) * 3.5 * look * dt; pit -= ry * Math.abs(ry) * 2 * look * dt; const tr = b(7) || b(5); i.draw = tr; if (o.tr && !tr) i.fire = true; if (b(0) && !o.a) i.jump = true; if ((b(3) || b(4) || b(6)) && !o.y) i.slam = true; if ((b(2) || b(1)) && !o.x) i.swap = true; padOld[h.pad] = { x: b(2) || b(1), tr, a: b(0), y: b(3) || b(4) || b(6), st: b(9) }; if (b(9) && !o.st) pause(); }
  }
  k.assist = assist; if (k.dead) return;
  /* thumbs turn a little slower when the crosshair passes a target; only Easy also nudges them towards it */
  if (h.how !== 'keys') { const [, drag, pull] = AID[D.set.diff], u = S.under(k, .2, 24); if (u) { if (u[1] < .1) { yaw *= drag; pit *= drag; } if (pull && (k.draw || i.draw)) { const o = S.look(k), ty = Math.atan2(u[0].x - o.x, u[0].z - o.z), tp = Math.atan2(u[0].y + .85 - o.y, Math.hypot(u[0].x - o.x, u[0].z - o.z)); yaw += clamp(wrap(ty - k.yaw), -1, 1) * dt * pull; pit += (tp - k.pitch) * dt * pull; } } }
  k.yaw = wrap(k.yaw + yaw); k.pitch = clamp(k.pitch + pit, -.95, .7); i.mx = mx; i.mz = mz;
}

/* ---------------- a match ---------------- */
function begin() {
  const two = D.set.players > 1, vs = D.set.players === 3, gps = pads(), me = (window.CA && CA.active && CA.active()) || null;
  humans = [{ n: 0, team: 0, name: two ? 'Player 1' : me ? me.name : 'You' }]; if (two) humans.push({ n: 1, team: vs ? 1 : 0, name: 'Player 2' });
  if (!two) { humans[0].how = touchSeen ? 'touch' : 'keys'; humans[0].pad = 0; }
  else if (gps.length > 1 && !COARSE) { humans[0].how = 'pad'; humans[0].pad = 0; humans[1].how = 'pad'; humans[1].pad = 1; }
  else if (gps.length) { humans[0].how = touchSeen ? 'touch' : 'keys'; humans[1].how = 'pad'; humans[1].pad = 0; }
  else if (COARSE) humans.forEach(h => h.how = 'touch'); else return say2('Player 2 needs a controller. Plug one in, press any button on it, then hit Play. On a tablet or phone, two people can share the screen.');
  humans.forEach((h, i) => { Object.assign(h, D.fit[i]); h.tip = 0; h.hits = []; h.msg = []; h.seen = {}; });
  if (X) X.dispose(); S = SS.Sim({ map: D.set.map, humans, diff: D.set.diff }); humans.forEach(h => h.k = S.ks.find(k => k.human === h.n).i); X = V.World(S, R); X.shakeAmt = D.set.shake ? .45 : 0; window.SSG.S = S; window.SSG.X = X;
  touches.clear(); feed = []; padOld = []; mouse.dx = mouse.dy = 0; mouse.down = mouse.up = false; screen(null); state = 'play'; count = 3.2; endT = 0; layout(); X.tick(0, 0); $('#pause').hidden = false; document.body.classList.add('playing'); SND.ear = ear; SND.wake(); if (humans[0].how === 'keys') lock();
}
function ear(x, z) { let b = null, bd = 1e9; for (const h of humans) { const k = S.ks[h.k], d = Math.hypot(k.x - x, k.z - z); if (d < bd) { bd = d; b = k; } } const s = humans.length > 1 ? 0 : clamp((-(x - b.x) * Math.cos(b.yaw) + (z - b.z) * Math.sin(b.yaw)) / Math.max(3, bd), -1, 1) * .7; return [bd, s]; }
let feed = [];
const mine = k => humans.find(h => h.k === k), tell = (h, a, b, c) => { h.msg = h.msg.filter(m => !m.big || !c); h.msg.push({ a, b, t: 0, big: c }); if (h.msg.length > 3) h.msg.shift(); };
function buzz(h, a, ms) { const gp = h.pad != null && h.how === 'pad' && pads()[h.pad]; if (gp && gp.vibrationActuator && gp.vibrationActuator.playEffect) try { gp.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: a, weakMagnitude: a }).catch(() => {}); } catch (e) {} else if (h.how === 'touch' && humans.length === 1 && navigator.vibrate) try { navigator.vibrate(ms * .4); } catch (e) {} }
function heard(e) {
  X.event(e); const k = e.k != null ? S.ks[e.k] : null, h = k && mine(e.k), b = e.by >= 0 ? mine(e.by) : null, A = SND.at;
  if (e.t === 'shot') A(e.w, e.x, e.z, h ? 1 : .6, e.q); else if (e.t === 'draw') { if (h && k.wep === 'bow') SND.play('draw', .5); }
  else if (e.t === 'swing') A('sword', k.x, k.z, h ? .8 : .5, e.q); else if (e.t === 'guard') { A(e.broke ? 'broken' : 'guard', e.x, e.z, h || b ? .9 : .5); if (h) { buzz(h, .4, 70); if (e.broke) tell(h, 'Shield knocked aside!', ''); } if (b) { const q = panes[b.n]; if (q) q.pops.push({ x: e.x, y: e.y + .8, z: e.z, n: e.broke ? 'Broken!' : 'Blocked', t: 0 }); } }
  else if (e.t === 'tink') A('stick', e.x, e.z, .5); else if (e.t === 'swap') { if (h) SND.play('swap', .7); }
  else if (e.t === 'full') { if (h && WEP[k.wep].sweet) SND.play('ready', .5); }
  else if (e.t === 'block') A('block', e.x, e.z, .5, e.b); else if (e.t === 'collapse') SND.play('fall', .8); else if (e.t === 'boom') A(e.how === 'slam' ? 'slam' : 'boom', e.x, e.z, 1); else if (e.t === 'stick') A('stick', e.x, e.z, .45);
  else if (e.t === 'hit') { if (b) { SND.play('ding', .75); b.mark = .16; panes[b.n] && panes[b.n].pops.push({ x: e.x, y: e.y + .7, z: e.z, n: e.n, w: e.bonk ? 'Bonk!' : e.perfect ? 'Perfect!' : '', t: 0 }); if (e.bonk) SND.play('bonk', .9); } if (h) { SND.play('ouch', .8); h.hits.push({ x: k.from[0], z: k.from[1], t: 0 }); buzz(h, .5, 90); } if (!b && !h) A('clank', e.x, e.z, .4); }
  else if (e.t === 'smash') { const a = e.by >= 0 ? S.ks[e.by] : null; A('smash', e.x, e.z, .9); if (a) { feed.push({ a, k, w: e.how, t: 0 }); if (feed.length > 3) feed.shift(); }
    if (b) { SND.play('win1', .8); buzz(b, .8, 160); if (e.how === 'slam') { if (S.t - (b.slamT || -9) < .3 && b.slamN) { b.slamN++; award('double'); } else { b.slamT = S.t; b.slamN = 1; } } const r = S.ks[e.by].run; tell(b, r >= 5 ? 'UNSTOPPABLE!' : r === 4 ? 'QUAD SMASH!' : r === 3 ? 'TRIPLE SMASH!' : r === 2 ? 'DOUBLE SMASH!' : 'SMASH!', k.name, 1); } if (h) { tell(h, 'Smashed!', a ? 'by ' + a.name : '', 1); touches.forEach((t, id) => { if (t.p === h.n && t.s === 'R') touches.delete(id); }); } }
  else if (e.t === 'pick') A('pick', e.x, e.z, h ? .7 : .3); else if (e.t === 'ore') { if (h) { SND.play('ore', .8); tell(h, k.ore + ' of 3 ore', k.ore === 3 ? 'Run it to your forge' : ''); } } else if (e.t === 'got') { if (h) { const f = k.star >= 1 && !h.full; SND.play(f ? 'full' : e.what === 'ore' ? 'ore' : 'star', .7); } }
  else if (e.t === 'forge') { A('forge', e.x, e.z, h ? 1 : .5); if (h) { D.forged[e.w] = 1; SND.play('star', .7); tell(h, V.CLASS[e.w].name + '!', WEP[e.w].name + ': ' + { cross: 'hits hard from far away', cannon: 'blows holes in walls', staff: 'shots bend round corners' }[e.w], 1); if (D.forged.cross && D.forged.cannon && D.forged.staff) award('smith'); } }
  else if (e.t === 'jump' && h) SND.play('jump', .4); else if (e.t === 'land' && h) SND.play('land', .6); else if (e.t === 'leap') A('leap', k.x, k.z, .9); else if (e.t === 'spawn' && h) { SND.play('spawn', .6); const p = panes[h.n]; p.cam.back = null; p.cam.ey = null; h.msg = []; }
  else if (e.t === 'tick') SND.play('tick', .7); else if (e.t === 'extra') { SND.play('go', .8); humans.forEach(q => tell(q, 'TIED!', 'Next smash wins', 1)); }
  else if (e.t === 'end') { endT = 2.2; humans.forEach(q => { q.msg = []; tell(q, e.win < 0 ? 'DRAW' : e.win === S.ks[q.k].team ? 'YOU WIN!' : 'SO CLOSE!', S.score[S.ks[q.k].team] + ' to ' + S.score[1 - S.ks[q.k].team], 1); }); SND.play(e.win === 0 || D.set.players === 3 ? 'win' : 'lose', .9); }
}
let fresh = []; function award(id) { if (!D.trophies[id]) { D.trophies[id] = 1; fresh.push(id); save(); if (humans[0]) tell(humans[0], 'Trophy!', TROPHY.find(t => t[0] === id)[1]); } }
function finish() {
  state = 'over'; $('#pause').hidden = true; document.body.classList.remove('playing'); if (document.exitPointerLock) document.exitPointerLock(); const vs = D.set.players === 3, won = S.score[0] > S.score[1], tie = S.score[0] === S.score[1]; let got = 0;
  humans.forEach((h, i) => { const k = S.ks[h.k]; got += k.k; if (k.k >= 10) award('ten'); if (i === 0 || !vs) { D.smashes += k.k; D.best = Math.max(D.best, k.k); } }); const bonus = won && !vs ? 5 : 0; got += 2 + bonus; D.stars += got; D.games++; if (won && !vs) { D.wins++; award(S.map.id); if (D.set.diff === 'hard') award('hard'); } if (D.smashes >= 100) award('hundred'); save();
  $('#ot').textContent = tie ? "It's a draw" : vs ? (won ? 'Player 1 wins!' : 'Player 2 wins!') : won ? 'You win!' : 'So close!'; $('#os').innerHTML = `<b class="t0">${S.score[0]}</b><i>to</i><b class="t1">${S.score[1]}</b>`;
  $('#og').innerHTML = `<b><svg class="st"><use href="#star"/></svg>+${got}</b><span>${got - 2 - bonus} from smashes, 2 for playing${bonus ? ', 5 for the win' : ''}</span>`; $('#on').innerHTML = fresh.map(f => { const t = TROPHY.find(t => t[0] === f); return `<p><b>New trophy: ${t[1]}</b> ${t[2]}. It's on your cabin shelf.</p>`; }).join(''); fresh = [];
  const esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';'); $('#ob').innerHTML = [0, 1].map(t => `<table class="t${t}"><thead><tr><th>${V.TEAM[t].n}</th><th>Smashes</th><th>Falls</th><th>Ore</th></tr></thead><tbody>${S.ks.filter(k => k.team === t).sort((a, b) => b.k - a.k).map(k => `<tr${k.human >= 0 ? ' class="me"' : ''}><td>${esc(k.name)}</td><td>${k.k}</td><td>${k.d}</td><td>${k.mined}</td></tr>`).join('')}</tbody></table>`).join(''); screen('over');
}
function pause() { if (state !== 'play') return; state = 'paused'; touches.clear(); mouse.down = false; if (S) S.ks.forEach(k => { if (k.human >= 0) { k.in.draw = false; k.ch = 0; k.in.mx = k.in.mz = 0; } }); if (document.exitPointerLock) document.exitPointerLock(); screen('paused'); $('#pause').hidden = true; document.body.classList.remove('playing'); }
function resume() { screen(null); state = 'play'; $('#pause').hidden = false; document.body.classList.add('playing'); SND.wake(); if (humans[0].how === 'keys') lock(); layout(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); SND.rest(); } else SND.wake(); });

/* ---------------- drawn over the picture ---------------- */
const F1 = 'Lilita, "Arial Black", sans-serif', F2 = 'Nunito, system-ui, sans-serif', v3 = new THREE.Vector3();
function txt(s, x, y, size, col, al, f, edge) { g2.font = (f === F2 ? '800 ' : '') + size + 'px ' + (f || F1); g2.textAlign = al || 'center'; g2.textBaseline = 'middle'; if (edge !== 0) { g2.lineJoin = 'round'; g2.lineWidth = Math.max(3, size * (edge || .2)); g2.strokeStyle = 'rgba(16,20,36,.85)'; g2.strokeText(s, x, y); } g2.fillStyle = col; g2.fillText(s, x, y); }
function pill(x, y, w, h, c) { g2.fillStyle = c; g2.beginPath(); const r = Math.min(h / 2, w / 2); g2.arc(x + r, y + r, r, PI / 2, PI * 1.5); g2.arc(x + w - r, y + r, r, -PI / 2, PI / 2); g2.closePath(); g2.fill(); }
function star(x, y, r, c, line) { g2.beginPath(); for (let i = 0; i < 10; i++) { const a = i * PI / 5, q = i % 2 ? r * .48 : r; g2[i ? 'lineTo' : 'moveTo'](x + Math.sin(a) * q, y - Math.cos(a) * q); } g2.closePath(); g2.lineJoin = 'round'; if (line) { g2.lineWidth = line; g2.strokeStyle = 'rgba(16,20,36,.85)'; g2.stroke(); } g2.fillStyle = c; g2.fill(); }
function gem(x, y, r, on) { g2.beginPath(); g2.moveTo(x, y - r); g2.lineTo(x + r * .8, y); g2.lineTo(x, y + r); g2.lineTo(x - r * .8, y); g2.closePath(); g2.lineWidth = 3; g2.strokeStyle = 'rgba(16,20,36,.85)'; g2.stroke(); g2.fillStyle = on ? '#45e8d8' : 'rgba(16,20,36,.55)'; g2.fill(); if (on) { g2.fillStyle = 'rgba(255,255,255,.7)'; g2.beginPath(); g2.moveTo(x, y - r); g2.lineTo(x + r * .3, y - r * .1); g2.lineTo(x - r * .5, y); g2.closePath(); g2.fill(); } }
/* a point in the world, on this view: [x, y, in front?] */
function spot(p, x, y, z) { v3.set(x, y, z).project(p.cam); const q = p.flip ? -1 : 1; return [(v3.x * q * .5 + .5) * p.w, (-v3.y * q * .5 + .5) * p.h, v3.z < 1]; }
function chev(x, y, a, r, c) { g2.save(); g2.translate(x, y); g2.rotate(a); g2.beginPath(); g2.moveTo(0, -r); g2.lineTo(r * .85, r * .6); g2.lineTo(0, r * .15); g2.lineTo(-r * .85, r * .6); g2.closePath(); g2.lineWidth = 4; g2.lineJoin = 'round'; g2.strokeStyle = 'rgba(16,20,36,.8)'; g2.stroke(); g2.fillStyle = c; g2.fill(); g2.restore(); }
/* pin something to the edge when it's off this view: [x, y, angle or null] */
function edge(p, k, x, y, z) { const q = spot(p, x, y, z), m = 30 * p.u, bt = p.h - p.bot - (humans[p.i].how === 'touch' ? p.r * 2 + 66 * p.u : 80 * p.u), tp = p.top + 84 * p.u; if (q[2] && q[0] > m && q[0] < p.w - m && q[1] > tp && q[1] < bt) return [q[0], q[1], null]; const a = wrap(Math.atan2(x - k.x, z - k.z) - k.yaw), cx = p.w / 2, cy = (tp + bt) / 2, dx = -Math.sin(a), dy = -Math.cos(a), s = Math.min((cx - m) / Math.max(.001, Math.abs(dx)), ((bt - tp) / 2) / Math.max(.001, Math.abs(dy))); return [cx + dx * s, cy + dy * s, Math.atan2(dx, -dy)]; }
function overlay(p, dt) {
  const h = humans[p.i], k = S.ks[h.k], u = p.u, cx = p.w / 2, cy = p.h / 2, touch = h.how === 'touch', foe = V.TEAM[1 - k.team].l, own = V.TEAM[k.team].l;
  g2.save(); g2.translate(p.x + (p.flip ? p.w : 0), p.y + (p.flip ? p.h : 0)); if (p.flip) g2.rotate(PI); g2.beginPath(); g2.rect(0, 0, p.w, p.h); g2.clip();
  /* names and health */
  h.eye = (h.eye || 0) - dt; const look = h.eye <= 0; if (look) h.eye = .12;
  for (const e of S.ks) { if (e === k || e.dead) continue; const pal = e.team === k.team, d = Math.hypot(e.x - k.x, e.z - k.z); if (look) h.seen[e.i] = d < 28 && S.sees(k, e); if (!pal && !h.seen[e.i] || d > (pal ? 16 : 28)) continue; const q = spot(p, e.x, e.y + 2.15, e.z); if (!q[2] || q[0] < 0 || q[0] > p.w || q[1] < p.top + 40) continue; const s = clamp(13 / d, .55, 1) * u; if (pal || d < 13) txt(e.name, q[0], q[1] - 11 * s, 14 * s, pal ? own : foe, 'center', F2, .26); const w = 46 * s; pill(q[0] - w / 2 - 2, q[1] - 2, w + 4, 10 * s, 'rgba(16,20,36,.8)'); if (e.hp > 0) pill(q[0] - w / 2, q[1], Math.max(6 * s, w * e.hp / 100), 6 * s, pal ? own : foe); if (e.star >= 1) star(q[0] + w / 2 + 10 * s, q[1] + 3 * s, 7 * s, '#ffd23f', 3); }
  if (!k.dead) {
    /* where to go: ore while you have the bow, your forge once you have three */
    if (k.ore >= 3) { for (const d of S.pads) if (d.team === k.team && d.wep !== k.rng) { const q = edge(p, k, d.x, d.y + 2.1, d.z); if (q[2] == null) { { txt(V.CLASS[d.wep].name, q[0], q[1] - 15 * u, 18 * u, '#ffd23f'); txt(WEP[d.wep].name, q[0], q[1] + 2 * u, 12 * u, '#fff', 'center', F2, .28); } } else if (d.wep === 'cannon') { chev(q[0], q[1], q[2], 13 * u, '#ffd23f'); txt('Forge', clamp(q[0], 34 * u, p.w - 34 * u), q[1] + 22 * u, 14 * u, '#ffd23f'); } } }
    else if (k.rng === 'bow') { let o = null, b = 1e9; for (const e of S.ore) if (e.on) { const d = Math.hypot(e.x - k.x, e.z - k.z); if (d < b) { b = d; o = e; } } if (o && b > 2.2) { const q = edge(p, k, o.x, o.y + 1.5, o.z); gem(q[0], q[1], 8 * u, 1); if (q[2] == null) txt(Math.round(b) + ' m', q[0], q[1] + 17 * u, 12 * u, '#c9fff8', 'center', F2, .28); } }
    /* foes beside or behind you who can see you */
    for (const e of S.ks) if (e.team !== k.team && !e.dead && h.seen[e.i] && Math.hypot(e.x - k.x, e.z - k.z) < 17) { const q = edge(p, k, e.x, e.y + 1, e.z); if (q[2] != null) chev(q[0], q[1], q[2], 12 * u, foe); }
    for (const t of h.hits) { const a = wrap(Math.atan2(t.x - k.x, t.z - k.z) - k.yaw); g2.globalAlpha = Math.max(0, 1 - t.t / 1.1); g2.strokeStyle = '#ff4a3a'; g2.lineCap = 'round'; g2.lineWidth = 8 * u; g2.beginPath(); g2.arc(cx, cy, 78 * u, -PI / 2 - a - .34, -PI / 2 - a + .34); g2.stroke(); g2.globalAlpha = 1; }
    /* crosshair: closes as you draw */
    const w = WEP[k.wep], ch = clamp(k.ch / w.draw, 0, 1), on = look || !h.on ? (h.on = { v: S.under(k, k.wep === 'sword' ? .25 : .004, k.wep === 'sword' ? 3 : 40) }).v : h.on.v, c = on ? foe : '#fff', r = (17 - ch * 9) * u; for (const lw of [5.5, 2.5]) { g2.lineWidth = lw * u; g2.strokeStyle = lw > 5 ? 'rgba(16,20,36,.6)' : c; g2.lineCap = 'round'; for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; g2.beginPath(); g2.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g2.lineTo(cx + Math.cos(a) * (r + 6 * u), cy + Math.sin(a) * (r + 6 * u)); g2.stroke(); } } g2.fillStyle = c; g2.beginPath(); g2.arc(cx, cy, 2.4 * u, 0, 7); g2.fill();
    const load = k.cd > .15 ? 1 - k.cd / w.cd : 0; if (load > 0 && !w.sweet) { g2.lineWidth = 4 * u; g2.strokeStyle = 'rgba(255,255,255,.9)'; g2.beginPath(); g2.arc(cx, cy, 25 * u, -PI / 2, -PI / 2 + load * PI * 2); g2.stroke(); }
    if (w.sweet && k.draw && k.ch > 0) { /* a ring closes in; let go while it's gold */
      const gold = k.ch >= w.draw && k.ch < w.draw + SS.SWEET, q = ch >= 1 ? 19 : 19 + (1 - ch) * 34; g2.globalAlpha = gold ? 1 : ch >= 1 ? .35 : .25 + ch * .6; g2.lineWidth = (gold ? 6 : 3) * u; g2.strokeStyle = gold ? '#ffd23f' : '#fff'; g2.beginPath(); g2.arc(cx, cy, q * u, 0, 7); g2.stroke(); g2.globalAlpha = 1; }
    if (h.mark > 0) { g2.lineWidth = 4 * u; g2.strokeStyle = '#ffd23f'; for (let i = 0; i < 4; i++) { const a = i * PI / 2; g2.beginPath(); g2.moveTo(cx + Math.cos(a) * 11 * u, cy + Math.sin(a) * 11 * u); g2.lineTo(cx + Math.cos(a) * 20 * u, cy + Math.sin(a) * 20 * u); g2.stroke(); } }
    if (k.mine > 0) { g2.lineWidth = 8 * u; g2.strokeStyle = 'rgba(16,20,36,.7)'; g2.beginPath(); g2.arc(cx, cy + 62 * u, 19 * u, 0, 7); g2.stroke(); g2.strokeStyle = '#45e8d8'; g2.lineWidth = 5 * u; g2.beginPath(); g2.arc(cx, cy + 62 * u, 19 * u, -PI / 2, -PI / 2 + k.mine / SS.MINE * PI * 2); g2.stroke(); gem(cx, cy + 62 * u, 9 * u, 1); }
  }
  for (const o of p.pops) { o.t += dt; const q = spot(p, o.x, o.y + o.t * 1.3, o.z); if (q[2]) { g2.globalAlpha = clamp(2 - o.t * 2.4, 0, 1); txt(o.n, q[0] + 16 * u, q[1], (o.n > 60 ? 27 : 20) * u, o.n > 60 ? '#ffd23f' : '#fff'); if (o.w) txt(o.w, q[0] + 16 * u, q[1] - 22 * u, 19 * u, '#ffd23f'); g2.globalAlpha = 1; } } p.pops = p.pops.filter(o => o.t < .85);
  /* score and clock */
  { const y = p.top + 26 * u, s = Math.ceil(S.left), m = 40 * u; pill(cx - 98 * u, y - 17 * u, 196 * u, 34 * u, 'rgba(16,20,36,.62)'); pill(cx - 98 * u, y - 17 * u, 60 * u, 34 * u, k.team ? '#e0660f' : '#2463d6'); pill(cx + 38 * u, y - 17 * u, 60 * u, 34 * u, k.team ? '#2463d6' : '#e0660f'); txt(S.score[k.team], cx - 68 * u, y + 1, 24 * u, '#fff', 'center', F1, 0); txt(S.score[1 - k.team], cx + 68 * u, y + 1, 24 * u, '#fff', 'center', F1, 0); txt(S.extra ? 'Next!' : (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'), cx, y + 1, 21 * u, s < 11 && !S.extra ? '#ffd23f' : '#fff', 'center', F1, 0);
    feed.forEach((f, i) => { const yy = y + (34 + i * 19) * u; g2.globalAlpha = clamp(4.5 - f.t, 0, 1); g2.font = '800 ' + 13 * u + 'px ' + F2; const a = f.a.name, b = f.k.name, wa = g2.measureText(a).width, wb = g2.measureText(b).width, x = cx - (wa + wb + 26 * u) / 2; txt(a, x, yy, 13 * u, V.TEAM[f.a.team].l, 'left', F2, .28); star(x + wa + 13 * u, yy, 7 * u, '#ffd23f', 3); txt(b, x + wa + 26 * u, yy, 13 * u, V.TEAM[f.k.team].l, 'left', F2, .28); g2.globalAlpha = 1; }); }
  /* health, ore and what you're holding */
  { const w = Math.min(230 * u, touch ? p.R[0] - p.L[0] - p.r * 2 - 22 * u : 230 * u), narrow = w < 150 * u, x = cx - w / 2, y = p.h - p.bot - (touch && !narrow ? 34 : 30) * u; pill(x - 3, y - 3, w + 6, 16 * u + 6, 'rgba(16,20,36,.75)'); const f = clamp(k.hp / 100, 0, 1); if (!k.dead && f > 0) pill(x, y, Math.max(16 * u, w * f), 16 * u, f < .35 ? '#ff4a3a' : '#6fe04f'); for (let i = 0; i < 3; i++) gem(cx + (i - 1) * 24 * u, y - 20 * u, 9 * u, k.ore > i); txt(V.CLASS[k.wep].name, cx, y - 45 * u, 16 * u, '#fff'); if (k.wep === 'sword' && (k.guard < 1 || k.draw)) { pill(x, y - 9 * u, w, 6 * u, 'rgba(16,20,36,.75)'); if (k.guard > .03) pill(x, y - 9 * u, Math.max(6 * u, w * k.guard), 6 * u, k.broke > 0 ? '#ff7a4a' : '#8fd0ff'); }
    if (!touch) { const sx = p.w - p.rt - 52 * u, sy = p.h - p.bot - 52 * u; starBtn(sx, sy, 32 * u, k, h, u); swapBtn(sx - 74 * u, sy + 6 * u, 25 * u, k, u, h.how === 'pad' ? 'X' : 'F'); if (k.star >= 1) txt(h.how === 'pad' ? 'Y' : 'E', sx, sy + 2, 17 * u, '#5a3b00', 'center', F1, 0); } }
  if (touch && !S.over) {
    const base = (q, s, c) => { let o = q; for (const t of touches.values()) if (t.p === p.i && t.s === c) o = [t.ox, t.oy]; g2.globalAlpha = s ? .95 : .7; g2.fillStyle = 'rgba(16,20,36,.32)'; g2.beginPath(); g2.arc(o[0], o[1], p.r, 0, 7); g2.fill(); g2.lineWidth = 3 * u; g2.strokeStyle = 'rgba(255,255,255,.55)'; g2.stroke(); const n = s || [0, 0], kx = o[0] + n[0] * p.r * .62, ky = o[1] + n[1] * p.r * .62; g2.fillStyle = c === 'L' ? 'rgba(255,255,255,.88)' : k.cd > .15 && k.wep !== 'bow' ? 'rgba(190,190,200,.8)' : 'rgba(255,122,60,.95)'; g2.beginPath(); g2.arc(kx, ky, p.r * .43, 0, 7); g2.fill(); g2.globalAlpha = 1; return [kx, ky]; };
    if (!k.dead) { const a = base(p.L, h.sl, 'L'); g2.fillStyle = 'rgba(16,20,36,.5)'; for (let i = 0; i < 4; i++) { const q = i * PI / 2; g2.beginPath(); g2.arc(a[0] + Math.cos(q) * 11 * u, a[1] + Math.sin(q) * 11 * u, 2.6 * u, 0, 7); g2.fill(); } const b = base(p.R, h.sr, 'R'); if (h.spin) { let o = p.R; for (const t of touches.values()) if (t.p === p.i && t.s === 'R') o = [t.ox, t.oy]; const a = h.spin > 0 ? 0 : PI; g2.globalAlpha = .35 + .65 * Math.abs(h.spin) / EDGE; g2.strokeStyle = '#ffd23f'; g2.lineWidth = 6 * u; g2.lineCap = 'round'; g2.beginPath(); g2.arc(o[0], o[1], p.r, a - .6, a + .6); g2.stroke(); g2.globalAlpha = 1; } g2.strokeStyle = '#fff'; g2.lineWidth = 3 * u; g2.beginPath(); g2.arc(b[0], b[1], 8 * u, 0, 7); g2.stroke(); g2.fillStyle = '#fff'; g2.beginPath(); g2.arc(b[0], b[1], 2.5 * u, 0, 7); g2.fill();
      if (k.draw || h.put) { const [x, y, r] = p.star; g2.fillStyle = h.put ? '#ff4a3a' : 'rgba(16,20,36,.6)'; g2.beginPath(); g2.arc(x, y, r, 0, 7); g2.fill(); g2.strokeStyle = '#fff'; g2.lineWidth = 5 * u; g2.lineCap = 'round'; for (const s of [-1, 1]) { g2.beginPath(); g2.moveTo(x - 9 * u, y - 9 * u * s); g2.lineTo(x + 9 * u, y + 9 * u * s); g2.stroke(); } } else starBtn(...p.star, k, h, u); swapBtn(...p.swap, k, u); }
  }
  /* big words */
  let my = cy - p.h * .2; for (const m of h.msg) { const s = m.big ? Math.min(1, .55 + m.t * 5) : 1, a = clamp((m.big ? (S.over ? 9 : 1.5) : 2.3) - m.t, 0, .3) / .3; g2.globalAlpha = a; const z = Math.min((m.big ? 38 : 22) * u, p.w / (m.a.length * .56)); txt(m.a, cx, my, z * s, m.big ? '#ffd23f' : '#fff'); if (m.b) txt(m.b, cx, my + z * .5 + 14 * u, 17 * u, '#fff', 'center', F2, .26); g2.globalAlpha = 1; my += z + 28 * u; }
  if (k.dead && !S.over) { txt('Back in ' + Math.max(1, Math.ceil(k.wait)), cx, cy + 20 * u, 26 * u, '#fff'); }
  if (count > 0) { const n = Math.ceil(count - .2), f = 1 - (count - .2) % 1; txt(n > 0 ? n : 'Smash!', cx, cy - p.h * .16, (n > 0 ? 92 - f * 24 : 56) * u, '#ffd23f'); if (n > 0) txt('You start as a ' + V.CLASS[k.wep].name, cx, cy - p.h * .16 + 66 * u, 22 * u, '#fff'); }
  else tips(h, k, p, dt);
  g2.restore();
}
/* shows what you'd change to */
function swapBtn(x, y, r, k, u, key) {
  const to = k.wep === 'sword' ? k.rng : 'sword', s = r / 26; g2.fillStyle = 'rgba(16,20,36,.6)'; g2.beginPath(); g2.arc(x, y, r, 0, 7); g2.fill(); g2.lineWidth = 3 * u; g2.strokeStyle = 'rgba(255,255,255,.55)'; g2.stroke();
  g2.save(); g2.translate(x, y); g2.scale(s, s); g2.lineCap = g2.lineJoin = 'round'; const ln = (c, w, ...p) => { g2.strokeStyle = c; g2.lineWidth = w; g2.beginPath(); for (let i = 0; i < p.length; i += 2) g2[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); g2.stroke(); };
  if (to === 'sword') { ln('#fff', 5, -7, 7, 11, -11); ln('#ffc53a', 4.5, -11, 1, -1, 11); ln('#c98d4e', 4.5, -8, 8, -12, 12); }
  else if (to === 'cannon') { ln('#aab2c4', 11, -7, 5, 7, -4); ln('#ffc53a', 4, 6, -11, 12, -1); }
  else if (to === 'staff') { ln('#c98d4e', 4.5, -8, 12, 4, -4); g2.fillStyle = '#c99bff'; g2.beginPath(); g2.arc(7, -8, 6, 0, 7); g2.fill(); }
  else { g2.strokeStyle = '#e0a865'; g2.lineWidth = 4.5; g2.beginPath(); g2.arc(-5, 5, 15, -PI * .62, PI * .12); g2.stroke(); ln('#fff', 1.8, -10.5, -9.5, 9, 10.5); ln('#fff', 3.4, -11, 11, 9, -9); if (to === 'cross') ln('#ffc53a', 4, -11, 11, -3, 3); }
  g2.restore(); if (key) txt(key, x, y - r - 9 * u, 14 * u, '#fff');
}
function starBtn(x, y, r, k, h, u) { const full = k.star >= 1, pl = full ? 1 + Math.sin(performance.now() / 130) * .06 : h.nostar > 0 ? 1 + Math.sin(h.nostar * 50) * .08 : 1; g2.fillStyle = full ? '#fff3bf' : 'rgba(16,20,36,.55)'; g2.beginPath(); g2.arc(x, y, r * pl, 0, 7); g2.fill(); g2.lineWidth = 5 * u; g2.strokeStyle = 'rgba(255,255,255,.25)'; g2.stroke(); g2.strokeStyle = '#ffd23f'; g2.lineCap = 'round'; if (k.star > .01) { g2.beginPath(); g2.arc(x, y, r * pl, -PI / 2, -PI / 2 + k.star * PI * 2); g2.stroke(); } star(x, y, r * .62 * pl, full ? '#ffb800' : 'rgba(255,255,255,.45)'); }
/* short help that appears when it's needed, for the first few matches */
function tips(h, k, p, dt) {
  if (D.games > 2 || k.dead || S.over || h.msg.length) return; const t = h.how === 'touch', pd = h.how === 'pad'; h.did = h.did || { mv: 0, sh: 0, st: 0 }; const d = h.did; d.mv += Math.hypot(k.in.mx, k.in.mz) * dt; if (k.shotT > 0 && k.shotT !== d.last) { d.last = k.shotT; d.sh++; } if (k.leaping) d.st = 1; if (d.wp && d.wp !== k.wep) d.sw = 1; d.wp = k.wep; let a = '';
  if (d.mv < 1.2) a = t ? 'Left thumb: run' : pd ? 'Left stick: run' : 'W A S D to run, mouse to look'; else if (k.wep === 'sword' && d.sh < 3) a = t ? 'Hold to raise your shield. Let go to swing!' : pd ? 'Hold the right trigger for your shield. Let go to swing!' : 'Hold the mouse button for your shield. Let go to swing!'; else if (d.sh >= 3 && !d.sw) a = t ? 'Tap the round button to swap sword and bow' : pd ? 'Press X to swap sword and bow' : 'Press F to swap sword and bow'; else if (d.sh < 3) a = t ? 'Hold and drag to aim. Let go when the ring turns gold!' : pd ? 'Hold the right trigger. Let go when the ring turns gold!' : 'Hold the mouse button. Let go when the ring turns gold!'; else if (k.star >= 1 && !d.st) a = t ? 'Tap the star to Star Smash!' : pd ? 'Press Y to Star Smash!' : 'Press E to Star Smash!'; else if (k.ore >= 3) a = 'Step on a weapon at your forge and change!'; else if (k.rng === 'bow' && !k.ore) a = 'Stand beside glowing ore to mine it'; else if (k.ore) a = 'Three ore makes a weapon. Don\'t get smashed!';
  if (!a) return; const s = 16 * p.u, y = p.top + Math.max(p.h * .2, 112 * p.u); g2.font = '800 ' + s + 'px ' + F2; const max = p.w - 50 * p.u, ls = []; let l = ''; for (const w of a.split(' ')) { if (g2.measureText(l + ' ' + w).width > max) { ls.push(l); l = w; } else l = l ? l + ' ' + w : w; } ls.push(l); const w = Math.max(...ls.map(q => g2.measureText(q).width)) + 28 * p.u, hh = ls.length * s * 1.3 + 14 * p.u; g2.fillStyle = 'rgba(16,20,36,.72)'; rr(p.w / 2 - w / 2, y - hh / 2, w, hh, 12 * p.u); ls.forEach((q, i) => txt(q, p.w / 2, y + (i - (ls.length - 1) / 2) * s * 1.3, s, '#fff', 'center', F2, 0));
}
function rr(x, y, w, h, r) { g2.beginPath(); g2.moveTo(x + r, y); g2.arcTo(x + w, y, x + w, y + h, r); g2.arcTo(x + w, y + h, x, y + h, r); g2.arcTo(x, y + h, x, y, r); g2.arcTo(x, y, x + w, y, r); g2.fill(); }

/* ---------------- menus ---------------- */
function screen(id) { document.querySelectorAll('.sheet').forEach(s => s.hidden = s.id !== id); if (id === 'home') { state = 'home'; menuMode = 'home'; paint(); } $('#top').hidden = !(id === 'home' || id === 'dress'); }
function say2(s) { $('#note').textContent = s; $('#note').hidden = false; }
let who = 0, tab = 'hat';
function paint() {
  $('#note').hidden = true; $('#wallet').innerHTML = `<svg class="st"><use href="#star"/></svg>${D.stars}`; for (const b of document.querySelectorAll('[data-set]')) { const [k, v] = b.dataset.set.split(':'); b.setAttribute('aria-pressed', String(D.set[k]) === v); } $('#mline').textContent = SS.MAPS[D.set.map].line; $('#how2').textContent = D.set.players === 1 ? '' : COARSE && !pads().length ? 'Turn it upright and sit across from each other, or turn it sideways and sit side by side.' : 'Player 2 plays on a controller.'; $('#how2').hidden = D.set.players === 1; $('#snd').checked = D.set.sound; $('#shk').checked = D.set.shake; $('#lok').value = D.set.look;
  if (cabin) { cabin.dress(menuMode === 'dress' && who && D.set.players === 3 ? 1 : 0, D.fit[menuMode === 'dress' ? who : 0].hat, D.fit[menuMode === 'dress' ? who : 0].cape); cabin.shelf(D.trophies, D.forged); }
  $('#who').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', i === who)); $('#tabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === tab));
  if (tab === 'trophy') $('#rack').innerHTML = TROPHY.map(t => `<div class="tr${D.trophies[t[0]] ? ' got' : ''}"><b>${t[1]}</b><span>${D.trophies[t[0]] ? 'Earned' : t[2]}</span></div>`).join('');
  else $('#rack').innerHTML = SHOP[tab].map(([id, n, c]) => { const own = D.own[id] || !c, on = D.fit[who][tab] === id; return `<button data-item="${id}" aria-pressed="${on}" class="${own ? '' : 'buy'}${!own && D.stars < c ? ' poor' : ''}">${tab === 'cape' ? `<i style="background:${id === 'team' ? 'linear-gradient(90deg,#2f7dff 50%,#ff7a1f 50%)' : '#' + V.CAPE[id].toString(16).padStart(6, '0')}"></i>` : ''}<b>${n}</b><span>${on ? 'Wearing' : own ? 'Yours' : `<svg class="st"><use href="#star"/></svg>${c}`}</span></button>`; }).join('');
}
document.addEventListener('click', e => {
  const b = e.target.closest('button,a'); if (!b) return; SND.wake(); if (b.id !== 'go') SND.play('tap', .5);
  if (b.dataset.set) { const [k, v] = b.dataset.set.split(':'); D.set[k] = isNaN(v) ? v : +v; save(); paint(); }
  else if (b.dataset.tab) { tab = b.dataset.tab; paint(); } else if (b.dataset.who) { who = +b.dataset.who; paint(); }
  else if (b.dataset.item) { const it = SHOP[tab].find(i => i[0] === b.dataset.item), own = D.own[it[0]] || !it[2]; if (!own) { if (D.stars < it[2]) { SND.play('no', .8); $('#need').textContent = `${it[1]} costs ${it[2]} stars. You have ${D.stars}. Every smash earns one.`; cabin.dress(0, tab === 'hat' ? it[0] : D.fit[who].hat, tab === 'cape' ? it[0] : D.fit[who].cape); return; } D.stars -= it[2]; D.own[it[0]] = 1; SND.play('buy', .7); } $('#need').textContent = ''; D.fit[who][tab] = it[0]; save(); paint(); $(`[data-item="${it[0]}"]`).focus({ preventScroll: true }); }
  else if (b.id === 'go' || b.id === 'again') { SND.play('go', .6); begin(); } else if (b.id === 'dressb') { menuMode = 'dress'; who = 0; $('#need').textContent = ''; screen('dress'); paint(); } else if (b.classList.contains('homeb')) { if (X) { X.dispose(); X = null; S = null; } screen('home'); } else if (b.id === 'setb') { $('#sets').hidden = !$('#sets').hidden; b.setAttribute('aria-expanded', !$('#sets').hidden); } else if (b.id === 'pause') pause(); else if (b.id === 'res') resume(); else if (b.id === 'full') full();
});
const full = () => { const d = document.documentElement; if (document.fullscreenElement) document.exitFullscreen(); else if (d.requestFullscreen) d.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); }; $('#full').hidden = !document.documentElement.requestFullscreen || !document.fullscreenEnabled;
$('#snd').onchange = e => { D.set.sound = e.target.checked; SND.set(D.set.sound); save(); }; $('#shk').onchange = e => { D.set.shake = e.target.checked; save(); }; $('#lok').oninput = e => { D.set.look = +e.target.value; save(); }; SND.on = D.set.sound;
let drag = null; $('#c').addEventListener('pointerdown', e => drag = e.clientX); addEventListener('pointermove', e => { if (drag != null && cabin) { cabin.spin((e.clientX - drag) * .012); drag = e.clientX; } }); addEventListener('pointerup', () => drag = null);
addEventListener('gamepadconnected', () => { if (state === 'home') paint(); });
/* menus on a controller: A plays */
let padA = true; function padMenu() { const gp = pads()[0], a = !!(gp && gp.buttons[0].pressed); if (a && !padA) { if (state === 'home' && menuMode === 'home') begin(); else if (state === 'paused') resume(); else if (state === 'over') begin(); } padA = a; }

/* ---------------- the loop ---------------- */
let last = 0, slow = 0, frames = 0, spent = 0, shadowTick = 0;
function draw() {
  const pr = gl.getPixelRatio(); gl.setScissorTest(true); gl.setClearColor(0x0c1020); shadowTick++; gl.shadowMap.needsUpdate = !R.low || shadowTick % 3 === 0;
  for (const p of panes) { const y = VH - p.y - p.h; gl.setViewport(p.x, y, p.w, p.h); gl.setScissor(p.x, y, p.w, p.h); gl.clear(); V.clear(p.cam, S, S.ks[humans[p.i].k], X); gl.render(X.sc, p.cam); gl.shadowMap.needsUpdate = false; }
  gl.setScissorTest(false);
}
/* one frame of a match; also used by tests */
function frame(dt) {
  t0 += dt; if (state === 'play') {
    const c0 = Math.ceil(count - .2); if (count > 0) { count -= dt; const c1 = Math.ceil(count - .2); if (c1 !== c0) SND.play(c1 > 0 ? 'tick' : 'go', .8); }
    humans.forEach(h => { control(h, dt); h.mark = Math.max(0, (h.mark || 0) - dt); h.hits.forEach(t => t.t += dt); h.hits = h.hits.filter(t => t.t < 1.1); h.msg.forEach(m => m.t += dt); h.msg = h.msg.filter(m => m.t < (m.big ? S.over ? 9 : 1.5 : 2.3)); const k = S.ks[h.k]; if (k.star >= 1 && !h.full) { h.full = 1; SND.play('full', .6); } if (k.star < 1) h.full = 0; });
    if (count <= .2) { const n = Math.ceil(dt / .021); for (let i = 0; i < n; i++) { S.step(dt / n); for (const e of S.ev) heard(e); S.ev.length = 0; } } else S.ks.forEach(k => { if (k.human >= 0) { k.in.draw = k.in.fire = k.in.quick = k.in.slam = false; k.ch = 0; if (k.in.swap) { k.in.swap = false; S.swap(k); S.ev.length = 0; SND.play('swap', .6); } } });
    feed.forEach(f => f.t += dt); feed = feed.filter(f => f.t < 4.5); X.tick(dt, t0); panes.forEach((p, i) => V.follow(p.cam, S, S.ks[humans[i].k], X, dt, p.flip, i)); if (endT > 0) { endT -= dt; if (endT <= 0) finish(); }
  }
}
function paintHud(dt) { g2.setTransform(HR, 0, 0, HR, 0, 0); g2.clearRect(0, 0, VW, VH); if (state === 'play' && S) panes.forEach(p => overlay(p, dt)); if (state === 'play' && panes.length > 1) { g2.fillStyle = '#0c1020'; if (VH > VW) g2.fillRect(0, VH / 2 - 2, VW, 4); else g2.fillRect(VW / 2 - 2, 0, 4, VH); } }
function loop(now) {
  if (window.SSG.hold) return; requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; const dt = clamp(raw, .001, .05); padMenu();
  if (S && X && state !== 'home') { frame(dt); if (X) { draw(); paintHud(dt); } pace(raw); }
  else { t0 += dt; cabin.tick(dt, t0, VW, VH, menuMode); gl.setViewport(0, 0, VW, VH); gl.clear(); gl.render(cabin.sc, cabin.cam); g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(0, 0, hud.width, hud.height); }
}
/* if this device can't keep up, soften the picture a step at a time instead of stuttering */
function pace(raw) { if (state !== 'play' || count > 0 || raw > .3) return; spent += raw; if (++frames < 70) return; const ms = spent / frames * 1000; frames = 0; spent = 0; if (ms > 21) slow++; else slow = Math.max(0, slow - .5); if (slow >= 2) { slow = 0; if (ratio > 1.05) { ratio = Math.max(1, ratio * .82); layout(); } else if (!R.low) { R.low = true; X.sun.shadow.mapSize.set(1024, 1024); if (X.sun.shadow.map) { X.sun.shadow.map.dispose(); X.sun.shadow.map = null; } } else if (ratio > .7) { ratio = Math.max(.7, ratio * .85); layout(); } } }
window.SSG = { get humans() { return humans; }, get panes() { return panes; }, get state() { return state; }, set count(v) { count = v; }, D, begin, frame, draw, paintHud, layout, touches, screen, paint, gl, get cabin() { return cabin; }, R, home() { cabin.tick(.016, t0, VW, VH, menuMode); gl.setViewport(0, 0, VW, VH); gl.clear(); gl.render(cabin.sc, cabin.cam); } };
cabin = Cabin(); layout(); screen('home'); $('#load').remove(); requestAnimationFrame(t => { last = t; loop(t); });
if (document.fonts && document.fonts.load) { document.fonts.load('20px Lilita'); document.fonts.load('800 16px Nunito'); }
})();
