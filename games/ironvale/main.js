'use strict';
/* Ironvale — players (one or two, splitscreen), input, game loop, save, boot */
let state = 'title', started = false;
const DAYLEN = 420;
let tDay = .04, dayN = 1, isNight = false, light = 1, time = 0, purse = 0, raidsOn = true, seed = 1;
// The "current knight": these globals hold whichever player is being updated; loadPl/storePl swap them.
let P = null, yaw = 0, pitch = 0, inv = {}, hotbar = [], sel = 0, hp = 20, hunger = 20, armour = null, dead = false, deadT = 0;
let swingT = 0, atkCd = 0, mineT = 0, mineTgt = null, drawing = false, drawT = 0, xLoaded = false, xReload = 0, walkT = 0;
let hurtT = 0, lastHit = 99, regenT = 0, hungerT = 0, envT = 0, lavaT = 0, curHit = null, lookEnt = null, spawnPt = null, tooWeakT = 0, popT = 0, mouseL = false;
let vmItem = null, vmId = -2, vmParts = {}, vmLook = -1, hand = null, lastTitle = '';
let cp = 0, curPl = null;
const players = [];
const K = {};
let chests = {};
let locked = false, wasLocked = false, lockFailed = false, saved = null, p2Saved = null, growT = 1, clockLbl = '';
const held = () => { const id = hotbar[sel]; return id != null && (inv[id] || 0) > 0 ? id : null; };
const NAMES_P = ['Aldric', 'Elowen'];

/* ---------- viewmodel scene (one hand per knight) ---------- */
const vmScene = new THREE.Scene(), vmCam = new THREE.PerspectiveCamera(60, 1, .01, 10);


/* ---------- player objects ---------- */
function dressKnight(o, look) { if (o.model) scene.remove(o.model); const g = o.model = knightModel(o.skin, look); g.userData.skin = o.skin; g.traverse(q => q.layers.set(1 + o.i)); scene.add(g); }
function newPlayer(i) {
  const o = { i, P: { pos: new THREE.Vector3(), vel: new THREE.Vector3(), w: .6, h: 1.8, onGround: false, hitWall: false, mob: false, riding: null, slowT: 0 },
    yaw: 0, pitch: 0, inv: {}, hotbar: Array(9).fill(null), sel: 0, hp: 20, hunger: 20, armour: null, dead: false, deadT: 0, swingT: 0, atkCd: 0, mineT: 0, mineTgt: null, drawing: false, drawT: 0,
    xLoaded: false, xReload: 0, walkT: 0, hurtT: 0, lastHit: 99, regenT: 0, hungerT: 0, envT: 0, lavaT: 0, curHit: null, lookEnt: null, spawnPt: new THREE.Vector3(), tooWeakT: 0, popT: 0, mouseL: false,
    vmItem: null, vmId: -2, vmParts: {}, vmLook: -1, lastTitle: '', hud: HUD[i], prevPad: [], useHeld: false };
  o.cam = i === 0 ? camera0 : new THREE.PerspectiveCamera(72, 1, .08, 260); o.cam.rotation.order = 'YXZ'; o.cam.layers.enable(i === 0 ? 2 : 1);
  o.selBox = i === 0 ? selBox0 : selBox0.clone(); if (i) scene.add(o.selBox); o.selBox.layers.set(10 + i); o.cam.layers.enable(10 + i);
  o.hand = new THREE.Group(); o.hand.visible = false; vmScene.add(o.hand);
  o.skin = i; o.model = null; dressKnight(o, 0); Object.assign(o, { panel: null, pnTab: null, pnData: null, rcat: 'All', packKind: 'All', craftQ: '', craftNow: true, packSel: null, padFocusKey: null, hoverId: null });
  return o;
}
function loadPl(o) {
  P = o.P; yaw = o.yaw; pitch = o.pitch; inv = o.inv; hotbar = o.hotbar; sel = o.sel; hp = o.hp; hunger = o.hunger; armour = o.armour; dead = o.dead; deadT = o.deadT;
  swingT = o.swingT; atkCd = o.atkCd; mineT = o.mineT; mineTgt = o.mineTgt; drawing = o.drawing; drawT = o.drawT; xLoaded = o.xLoaded; xReload = o.xReload; walkT = o.walkT;
  hurtT = o.hurtT; lastHit = o.lastHit; regenT = o.regenT; hungerT = o.hungerT; envT = o.envT; lavaT = o.lavaT; curHit = o.curHit; lookEnt = o.lookEnt; spawnPt = o.spawnPt; tooWeakT = o.tooWeakT; popT = o.popT; mouseL = o.mouseL;
  vmItem = o.vmItem; vmId = o.vmId; vmParts = o.vmParts; vmLook = o.vmLook; hand = o.hand; lastTitle = o.lastTitle; camera = o.cam; selBox = o.selBox; cp = o.i; curPl = o;
  panel = o.panel; pnTab = o.pnTab; pnData = o.pnData; rcat = o.rcat; packKind = o.packKind; craftQ = o.craftQ; craftNow = o.craftNow; packSel = o.packSel; padFocusKey = o.padFocusKey; hoverId = o.hoverId;
}
function storePl(o) {
  o.yaw = yaw; o.pitch = pitch; o.inv = inv; o.hotbar = hotbar; o.sel = sel; o.hp = hp; o.hunger = hunger; o.armour = armour; o.dead = dead; o.deadT = deadT;
  o.swingT = swingT; o.atkCd = atkCd; o.mineT = mineT; o.mineTgt = mineTgt; o.drawing = drawing; o.drawT = drawT; o.xLoaded = xLoaded; o.xReload = xReload; o.walkT = walkT;
  o.hurtT = hurtT; o.lastHit = lastHit; o.regenT = regenT; o.hungerT = hungerT; o.envT = envT; o.lavaT = lavaT; o.curHit = curHit; o.lookEnt = lookEnt; o.spawnPt = spawnPt; o.tooWeakT = tooWeakT; o.popT = popT; o.mouseL = mouseL;
  o.vmItem = vmItem; o.vmId = vmId; o.vmParts = vmParts; o.vmLook = vmLook; o.lastTitle = lastTitle;
  o.panel = panel; o.pnTab = pnTab; o.pnData = pnData; o.rcat = rcat; o.packKind = packKind; o.craftQ = craftQ; o.craftNow = craftNow; o.packSel = packSel; o.padFocusKey = padFocusKey; o.hoverId = hoverId;
}
function withPlayer(o, fn) { if (!o || o === curPl) return fn(); const prev = curPl; storePl(prev); loadPl(o); try { return fn(); } finally { storePl(o); loadPl(prev); } }
const split = () => players.length > 1;

/* ---------- inventory ---------- */
function add(id, n) { if (n <= 0) return; inv[id] = (inv[id] || 0) + n; if (!hotbar.includes(id) && beltWorthy(id)) { const L = lockOf(), e = hotbar.findIndex((h, i) => h == null && !L[i]); if (e >= 0) hotbar[e] = id; } renderHot(); if (panel && panel !== 'map') renderPanel(); }
function take(id, n) { inv[id] = (inv[id] || 0) - n; if (inv[id] <= 0) { delete inv[id]; const L = lockOf(); hotbar = hotbar.map((h, i) => h === id && !L[i] ? null : h); } renderHot(); }
function selectSlot(i) { sel = (i + 9) % 9; drawing = false; renderHot(); showName(held()); }

/* ---------- titles ---------- */
function titleName() {
  const top = Math.max(0, ...villages.map(v => v.tier)), f = cp === 1, nm = NAMES_P[cp] || 'Aldric';
  if (lairs[4] && lairs[4].beaten) return (f ? 'Queen ' : 'King ') + nm;
  if (villages.filter(v => v.tier >= 3).length >= 2 || top >= 5) return (f ? 'Baroness ' : 'Baron ') + nm;
  if (top >= 3) return (f ? 'Lady ' : 'Lord ') + nm;
  if (top >= 2 || (lairs[0] && lairs[0].beaten)) return (f ? 'Dame ' : 'Sir ') + nm;
  return 'Squire ' + nm;
}
function updateTitle() { const t = titleName(); if (lastTitle && t !== lastTitle) { msg(`Thou art now ${t}!`); sfx('fanfare'); } lastTitle = t; renderPortrait(); }

/* ---------- viewmodel ---------- */
const vmLitK = { value: new THREE.Vector2(1, 0) };
function buildVM(id) {
  if (vmItem) hand.remove(vmItem); vmItem = new THREE.Group(); hand.add(vmItem); vmId = id; vmParts = {}; vmLook = armour ? IT[armour].look : 0;
  const K_ = LOOKS[curPl.skin] || LOOKS[0], A0 = KARM[vmLook], k = A0.k, A = K_.metal ? Object.assign({}, A0, { m: mixC(A0.m, K_.metal, .62), d: mixC(A0.d, shadeC(K_.metal, .7), .62) }) : A0, H_ = (key, fn, x, y, z, p) => { const m = new THREE.Mesh(cached(key, fn), matHeld); m.position.set(x || 0, y || 0, z || 0); (p || vmItem).add(m); return m; };
  H_('fist' + vmLook + '_' + curPl.skin, g => { const skin = K_.skin, gl = k >= 2 ? A.m : k === 1 ? LEATHER : skin, c = K_.c; g.ell(0, -.03, .02, .085, .075, .09, gl, { seg: 12 }); for (let i = 0; i < 4; i++) g.limb(-.055 + i * .036, .0, -.04, -.055 + i * .036, -.06, -.055, .023, .022, k >= 2 ? shadeC(gl, i % 2 ? .92 : 1.06) : gl, { seg: 7 }); g.limb(.07, -.01, .0, .03, .015, -.07, .026, .022, gl, { seg: 7 }); g.cyl(0, -.05, .1, .02, -.09, .2, .078, .098, k >= 2 ? A.d : LEATHER, { seg: 12 }); if (k >= 2) g.cyl(.018, -.085, .19, .021, -.093, .21, .106, .108, A.t, { seg: 12, cap: false }); g.cyl(.02, -.09, .2, .07, -.2, .62, .09, .115, k >= 3 ? A.m : c, { seg: 12 }); });
  if (id == null) return;
  if (isBlock(id)) { const m = blockModel(id, OPQ[id] && !PROP[id] ? (heldShape(id) === S_ ? 3 : heldShape(id)) : 0), tall = id === 49 || id === 31, q = new THREE.Group(); q.add(m); q.scale.setScalar(tall ? .17 : PLN[id] ? .36 : .2); q.position.set(-.03, tall ? .2 : .14, -.08); q.rotation.set(.18, .6, 0); vmItem.add(q); return; }
  const it = IT[id], s = new THREE.Group(); vmItem.add(s);
  if (it.k === 'sword') { s.rotation.set(-.62, .35, .2); s.position.set(0, -.02, -.02); H_('it' + id, itemFn(id), 0, 0, 0, s).scale.setScalar(.76); }
  else if (it.k === 'pick' || it.k === 'hoe' || it.k === 'rod' || it.k === 'chisel') { s.rotation.set(-.45, it.k === 'pick' ? 1.1 : .8, .1); H_('it' + id, itemFn(id), 0, 0, 0, s); }
  else if (it.k === 'bow') { s.rotation.set(0, .1, .16); s.position.set(-.03, .02, -.04); H_('bowns', g => g.at(0, 0, 0, [0, 0, 0], .8, q => bowModel(q, 0, true)), 0, 0, 0, s); vmParts.str = [0, 1].map(i => H_('vstr', g => g.cyl(0, 0, 0, 0, 1, 0, .004, .004, 0xf4ecd8, { seg: 4, cap: false }), 0, 0, 0, s)); vmParts.arw = H_('varw', g => g.at(0, 0, .12, [-1.5708, 0, 0], .92, q => arrowModel(q)), 0, 0, 0, s); vmParts.arw.visible = false; setString(0); }
  else if (it.k === 'xbow') { s.position.set(-.05, .05, -.08); H_('it' + id, itemFn(id), 0, 0, 0, s); vmParts.xs = [0, 1].map(() => H_('vstr', g => g.cyl(0, 0, 0, 0, 1, 0, .004, .004, 0xf4ecd8, { seg: 4, cap: false }), 0, 0, 0, s)); vmParts.bolt = H_('vbolt', g => { g.cyl(0, 0, .12, 0, 0, -.2, .013, .013, 0x9a6a3a, { seg: 6 }); g.cyl(0, 0, -.2, 0, 0, -.3, .03, .002, 0xc2cad6, { seg: 4 }); }, 0, .07, -.12, s); }
  else { const m = H_('it' + id, itemFn(id) || (g => g.ell(0, .1, 0, .1, .1, .1, 0x9a8a7a)), -.02, .03, -.07, s); m.scale.setScalar(it.k === 'arm' ? .5 : .56); m.rotation.set(.2, .5, 0); }
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const strand = (m, a, b) => { _a.copy(b).sub(a); const l = _a.length(); m.position.copy(a); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(_up, _a.divideScalar(l)); };
function setString(dr) { const n = new THREE.Vector3(0, 0, .045 + dr * .3); vmParts.str.forEach((m, i) => strand(m, new THREE.Vector3(0, (i ? 1 : -1) * .45, .028), n)); vmParts.arw.position.z = dr * .3 + .02; }
function updateVM(dt) {
  swingT = Math.max(0, swingT - dt / .28);
  const hs = Math.hypot(P.vel.x, P.vel.z), bob = P.onGround ? Math.min(1, hs / 4) : 0, o = curPl; o.swX = lerp(o.swX || 0, clamp((yaw - (o.pyaw == null ? yaw : o.pyaw)) * .6, -.09, .09), Math.min(1, dt * 9)); o.swY = lerp(o.swY || 0, clamp((pitch - (o.ppit == null ? pitch : o.ppit)) * .5, -.07, .07), Math.min(1, dt * 9)); o.pyaw = yaw; o.ppit = pitch;
  hand.position.set(.42 + Math.cos(walkT) * .02 * bob + o.swX, -.4 + Math.abs(Math.sin(walkT)) * .03 * bob + Math.sin(time * 1.4) * .004 - o.swY, -.75); hand.rotation.set(0, o.swX * 1.4, 0);
  if (swingT > 0) { const t = 1 - swingT, k = Math.sin(t * Math.PI), w = Math.sin(Math.min(1, t * 1.7) * Math.PI); hand.rotation.x = -k * 1.05; hand.rotation.y += k * .55; hand.rotation.z = w * .35; hand.position.x -= k * .2; hand.position.z -= k * .2; hand.position.y += w * .07; }
  const it = IT[held()];
  if (it && it.k === 'bow' && vmParts.str) { const dr = drawing ? Math.min(1, drawT / .8) : 0; hand.position.x = lerp(.42, .14, dr); hand.position.y += dr * .1; vmParts.arw.visible = drawing; setString(dr); }
  if (it && it.k === 'xbow' && vmParts.xs) { vmParts.bolt.visible = xLoaded; const z = xLoaded ? .02 : -.25; vmParts.xs.forEach((m, i) => strand(m, new THREE.Vector3((i ? 1 : -1) * .33, .02, -.25), new THREE.Vector3(0, .045, z))); if (xReload > 0) { hand.rotation.x = -.6; hand.position.y -= .12; } }
  if ((armour ? IT[armour].look : 0) !== vmLook || held() !== vmId || o.vmSh !== heldShape(held())) { o.vmSh = heldShape(held()); buildVM(held()); }
  // the knight's body as the other player sees it
  const lk = armour ? IT[armour].look : 0; if (split() && (o.model.userData.look !== lk || o.model.userData.skin !== o.skin)) dressKnight(o, lk);
  const md = o.model, u = md.userData; md.position.set(P.pos.x, P.vy0 == null ? P.pos.y : P.vy0, P.pos.z); if (P.riding) md.position.y += .86; md.rotation.set(dead ? -Math.PI / 2 : 0, yaw + Math.PI, 0); if (dead) md.position.y += .3;
  if (split()) { litAt([u.mat], P.pos.x, P.pos.y + 1, P.pos.z); const id = held(); if (u.toolId !== id) { u.toolId = id; while (u.tool.children.length) u.tool.remove(u.tool.children[0]); if (id != null) { let m; if (isBlock(id)) { m = blockModel(id); m.scale.setScalar(.3); m.position.y = .14; } else { m = new THREE.Mesh(itemGeo(id), u.mat); m.castShadow = true; if (!IT[id].k || IT[id].k === 'arm') m.scale.setScalar(.6); } m.traverse(q => q.layers.set(1 + o.i)); u.tool.add(m); } } }
  const st = Math.sin(walkT * 2) * .6 * Math.min(1, hs / 2); u.legs[0].rotation.x = P.riding ? -1.3 : st; u.legs[1].rotation.x = P.riding ? -1.3 : -st; u.arms[0].rotation.x = -.3 - st * .4; u.arms[1].rotation.x = swingT > 0 ? -2 * Math.sin((1 - swingT) * Math.PI) : -.2 + st * .5; u.head.rotation.x = -pitch * .5;
}

/* ---------- harm ---------- */
function hurtPlayer(n, fx, fz, kind, pl) {
  if (pl && pl !== curPl) return withPlayer(pl, () => hurtPlayer(n, fx, fz, kind));
  if (dead || state !== 'play' || (panel && split())) return; // no harm comes to a knight busy in a menu
  const ap = armour ? IT[armour].ap : 0, raw = kind === 'cold' || kind === 'heat' || kind === 'lava' || kind === 'hunger';
  const d = (raw ? n * (kind === 'lava' && diff <= 1 ? .5 : 1) : n * (1 - ap / 20) * DMG_MUL[diff]);
  hp = Math.max(0, hp - d); lastHit = 0;
  if (!raw) { P.vel.x += fx * 7; P.vel.z += fz * 7; if (!P.riding) P.vel.y = Math.max(P.vel.y, 4.5); }
  if (kind === 'ice') P.slowT = 2; if (curPl && curPl.homeT > 0) { curPl.homeT = 0; msg('The homestone\'s spell breaks.'); } sfx('hurt'); hurtT = .35; renderHP(); if (hp <= 0) die();
}
function die() { jingle('fall'); dead = true; deadT = 4; drawing = false; mouseL = false; if (P.riding) P.riding = null; hx('dead').hidden = false; if (split()) msg(`${titleName()} has fallen!`); }
function respawn() { dead = false; hp = 20; hunger = Math.max(hunger, 12); renderHP(); P.pos.copy(spawnPt); P.vel.set(0, 0, 0); hx('dead').hidden = true; for (const m of mobs.slice()) if (m.E && m.E.boss == null && !m.raid && m.pos.distanceTo(spawnPt) < 16) removeMob(m); }

/* ---------- bosses ---------- */
function bossDefeated(m) {
  const k = m.E.boss, l = lairs[k]; l.beaten = true; jingle(k === 4 ? 'win' : 'victory');
  for (const pl of players) withPlayer(pl, () => { for (const [id, n] of BOSSES[k].drop) add(id, n); });
  msg(`${BOSSES[k].n} is slain!`); msg(`Its spoils open ${BOSSES[k].unlock}.${split() ? ' Each knight claims a share.' : ''}`);
  if (k === 0) msg('Craft the antler pick from the antler and two planks.');
  if (k < 4) { lairs[k + 1].found = true; msg(`Its death-cry echoes toward ${BOSSES[k + 1].n}'s lair. It is marked on thy map and compass.`); }
  else $('win').hidden = false;
  for (const pl of players) withPlayer(pl, updateTitle); save();
}
function summonAt(x, y, z) {
  const l = lairs.find(q => q.x === x && q.z === z); if (!l) return;
  const B = BOSSES[l.k];
  if (l.beaten) { msg(`The stone is silent. ${B.n} is no more.`); return; }
  if (mobs.some(m => m.E && m.E.boss != null)) { msg('A great foe already stirs.'); return; }
  const need = Object.entries(B.offer);
  if (!need.every(([id, c]) => (inv[id] || 0) >= c)) { msg(`The stone hungers for ${need.map(([id, c]) => c + ' ' + nameOf(+id)).join(' and ')}.`); sfx('deny'); return; }
  for (const [id, c] of need) take(+id, c);
  l.found = true; jingle('boss'); msg(`Thou offerest ${need.map(([id, c]) => c + ' ' + nameOf(+id)).join(' and ')}... ${B.n} awakens!`);
  const a = Math.random() * 6.28, bx = x + .5 + Math.cos(a) * 4, bz = z + .5 + Math.sin(a) * 4, by = topY(bx, bz);
  const b = spawnMob('b' + l.k, bx, by > 0 ? by : y + 1, bz, { lair: { x: x + .5, y: y, z: z + .5 } });
  if (split()) { b.hp = b.maxhp = Math.round(b.maxhp * 1.5); }
}

/* ---------- actions ---------- */
function swing(quiet) { swingT = 1; if (!quiet) sfx('swing'); }
function meleeTarget(dir, maxT) { let best = null, bd = 3.6; const e = camera.position;
  for (const m of mobs) { const cy = m.segs ? m.pos.y + .5 : m.pos.y + m.h * .55, cx = m.pos.x - e.x, cz = m.pos.z - e.z, cyy = cy - e.y, dist = Math.hypot(cx, cyy, cz); const reach = 3.3 + (m.w > 1 ? m.w * .6 : 0); if (dist > reach || dist > maxT + .7 + m.w) continue; const dot = (cx * dir.x + cyy * dir.y + cz * dir.z) / dist; if (dot < (dist < 2 ? .4 : .8)) continue; if (dist < bd + m.w) { best = m; bd = dist; } } return best; }
function entityTarget(dir, maxT) { let best = null, bd = 3.6; const e = camera.position;
  for (const list of [villagers, animals]) for (const a of list) { if (players.some(pl => pl.P.riding === a)) continue; const cx = a.pos.x - e.x, cy = a.pos.y + a.h * .6 - e.y, cz = a.pos.z - e.z, d = Math.hypot(cx, cy, cz); if (d > bd || d > maxT + .5) continue; if ((cx * dir.x + cy * dir.y + cz * dir.z) / d < .86) continue; best = a; bd = d; } return best; }
function useDown() {
  if (state !== 'play' || panel || dead || curPl.wheel) return;
  const id = held(), it = IT[id];
  if (lookEnt) {
    if (lookEnt.role) { const q = lookEnt, v = villages.find(o => o.id === q.vid);
      if (v && v.req && v.req.by === q.id) { if ((inv[v.req.id] || 0) >= v.req.n) fulfil(v); else msg(`${q.name}: "${reqQuote(v.req)}"`); return; }
      msg(`${q.name} the ${ROLES[q.role].n.toLowerCase()} of ${v ? v.name : 'nowhere'}: "${q.knocked ? 'Ugh... I need rest.' : !q.home ? 'I have no bed, my lord.' : QUOTES[q.role]}"`); return; }
    const a = lookEnt;
    if (a.type === 'dog') { useDog(a); return; }
    if (a.type === 'horse') { if (!P.riding && !players.some(pl => pl.P.riding === a)) { P.riding = a; msg('Mounted. Q (or B on a pad) to dismount.'); sfx('animal'); } return; }
    if (a.cd > 0) { msg(`The ${a.type} has nothing to give yet.`); return; }
    a.cd = 60; sfx('animal'); if (a.type === 'sheep') add(55, 1); else if (a.type === 'cow') { add(152, 1); if (Math.random() < .25) { add(153, 1); msg('The cow sheds a scrap of leather.'); } } else if (a.type === 'chicken') add(151, 1); return;
  }
  const h = curHit;
  if (it && (it.k === 'chisel' || it.k === 'bucket' || it.k === 'wbucket')) { useTool(it.k, h); return; }
  if (h) {
    const b = h.id;
    if (b === 77) { summonAt(h.x, h.y, h.z); return; }
    if (b === 78) { const r = runestones.find(q => q.x === h.x && q.z === h.z); if (r) { const l = lairs[r.lair]; l.found = true; const ang = Math.atan2(l.x - h.x, -(l.z - h.z)) * 180 / Math.PI; const dirs = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']; msg(`The runes glow: "${BOSSES[l.k].n} dwells to the ${dirs[Math.round(((ang + 360) % 360) / 45) % 8]}. Bring ${Object.entries(BOSSES[l.k].offer).map(([i, c]) => c + ' ' + nameOf(+i)).join(', ')}."`); sfx('level'); } return; }
    if (b === 33) { const v = villageAt(h.x + .5, h.z + .5); if (v) openPanel('village', v, 'Storehouse'); else { const k = vkey(h.x, h.y, h.z); if (!chests[k]) chests[k] = {}; treasureOpened(k); openPanel('chest', { name: 'Chest', stock: chests[k] }); } return; }
    if (b === 49 || b === 48) { const v = villageAt(h.x + .5, h.z + .5); if (v) { openPanel('village', v); return; } }
    if (b === 44) { const v = villageAt(h.x + .5, h.z + .5); if (v && villagers.some(q => q.vid === v.id && q.role === 'merchant')) { openPanel('market', v); return; } msg('No merchant tends this stall yet.'); return; }
    if (b === 32 && !(it && it.k === 'bp')) { spawnPt.set(h.x + .5, h.y + 1, h.z + .5); if (isNight) { if (mobs.some(m => m.kind !== 'dummy' && nearestPl(m.pos) < 16)) msg('Thou canst not rest with foes nearby.'); else { tDay = .999; msg('The knights sleep until dawn.'); } } else msg('Thou wilt rise here after falling.'); return; }
  }
  if (id == null) return;
  if (it && it.food) { if (hunger >= 20) { msg('Thou art full.'); return; } hunger = Math.min(20, hunger + it.food * 2); take(id, 1); sfx('eat'); renderHP(); return; }
  if (it && it.k === 'arm') { const old = armour; armour = id; take(id, 1); if (old) add(old, 1); msg(`${titleName()} dons the ${it.n}.`); sfx('clang'); renderPortrait(); return; }
  if (it && it.k === 'hoe') { if (h && (h.id === 1 || h.id === 2 || h.id === 57) && !get(h.x, h.y + 1, h.z)) { setBlock(h.x, h.y, h.z, 16); swing(true); sfx('place'); } return; }
  if (it && it.plant) { if (h && h.id === 16 && !get(h.x, h.y + 1, h.z)) { setBlock(h.x, h.y + 1, h.z, it.plant); take(id, 1); sfx('place'); } else msg('Plant it on tilled soil. Till grass with a hoe.'); return; }
  if (it && it.k === 'rod') { castRod(); return; }
  if (it && it.k === 'home') { useHomestone(); return; }
  if (it && it.k === 'tmap') { useTreasureMap(); return; }
  if (it && it.k === 'bp') { if (h && h.n) placeBlueprint(bpSel, h.x + h.n[0], h.y + h.n[1], h.z + h.n[2], yaw); else openPanel('blueprints'); return; }
  if (it && it.k === 'bow') { if (!(inv[105] > 0)) { msg('No arrows left'); sfx('deny'); return; } drawing = true; drawT = 0; return; }
  if (it && it.k === 'xbow') { if (xLoaded) { shoot('bolt', 1); xLoaded = false; sfx('xbow'); swingT = .5; if (inv[106] > 0) xReload = 1.3; } else if (xReload <= 0) { if (inv[106] > 0) xReload = 1.3; else { msg('No bolts left'); sfx('deny'); } } return; }
  if (isBlock(id)) placeBlock(id);
}
function useUp() { dragEnd(); if (drawing) { drawing = false; if (drawT > .15 && inv[105] > 0) { take(105, 1); shoot('arrow', Math.min(1, drawT / .8)); sfx('bow'); } } }
function shoot(kind, power) { const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion); const sp = kind === 'arrow' ? 16 + 24 * power : 48; fire(kind, camera.position.clone().addScaledVector(dir, .45), dir, sp, kind === 'arrow' ? Math.max(1, Math.round(1 + 5 * power)) : 8, 'p', curPl); }
function breakBlock(h) {
  const id = h.id, B = BL[id];
  setBlock(h.x, h.y, h.z, 0);
  if (id === 31) { if (get(h.x, h.y + 1, h.z) === 31) setBlock(h.x, h.y + 1, h.z, 0); else if (get(h.x, h.y - 1, h.z) === 31) setBlock(h.x, h.y - 1, h.z, 0); }
  let drop = B.dr === 0 ? null : (B.dr || id), n = 1;
  if (B.ripe) { if (B.crop === 'w') { add(107, 1 + (Math.random() < .5 ? 1 : 0)); add(115, 1 + (Math.random() < .5 ? 1 : 0)); drop = null; } else if (B.crop === 'c') { drop = 108; n = 2 + (Math.random() < .5 ? 1 : 0); } else { drop = 109; n = 2; } }
  if (B.seed && Math.random() < .15) add(115, 1);
  if (B.leaf && Math.random() < (id === 7 ? .1 : .06)) add(24, 1);
  stats.mined[id] = (stats.mined[id] || 0) + 1;
  if (id === 33) { const k = vkey(h.x, h.y, h.z), c = chests[k]; treasureOpened(k); if (c) { for (const [cid, n] of Object.entries(c)) add(+cid, n); delete chests[k]; } }
  if (id === 53) { const bw = barrows.find(q => q.x === h.x && q.z === h.z); if (bw) bw.cleared = true; add(103, 1); add(10, 2); add(160, 2); add(100, 2); msg('The barrow heart shatters. The dead here sleep again.'); sfx('fanfare'); drop = null; }
  if (drop != null) { add(drop, n); if (!split()) msg(`+${n} ${nameOf(drop)}`); }
  puff(h.x + .5, h.y + .5, h.z + .5, avgCol[B.t[1]], 7); sfx('break');
}

/* ---------- save ---------- */
const SKEY = 'ironvale-save-v3', SKEY2 = 'ironvale-save-v2';
function plData(o) { return { inv: o.inv, hot: o.hotbar, lock: o.lock || null, pin: o.pin == null ? null : o.pin, sel: o.sel, pos: [o.P.pos.x, o.P.pos.y, o.P.pos.z], yaw: o.yaw, pitch: o.pitch, hp: o.hp, hunger: o.hunger, armour: o.armour, xl: o.xLoaded, skin: o.skin, sp: [o.spawnPt.x, o.spawnPt.y, o.spawnPt.z] }; }
function applyPl(o, d) { o.inv = d.inv || {}; o.hotbar = (d.hot || []).slice(0, 9); while (o.hotbar.length < 9) o.hotbar.push(null); o.lock = Array.isArray(d.lock) ? d.lock.slice(0, 9) : Array(9).fill(false); o.pin = d.pin == null ? null : d.pin; o.sel = d.sel | 0; o.P.pos.set(d.pos[0], d.pos[1], d.pos[2]); o.yaw = d.yaw || 0; o.pitch = d.pitch || 0; o.hp = d.hp || 20; o.hunger = d.hunger == null ? 20 : d.hunger; o.armour = d.armour || null; o.xLoaded = !!d.xl; if (LOOKS[d.skin]) o.skin = d.skin; if (d.sp) o.spawnPt.set(d.sp[0], d.sp[1], d.sp[2]); }
function makeSave() {
  if (curPl) storePl(curPl);
  const p1 = players[0] ? plData(players[0]) : {};
  return { v: 3, seed, prot: protUsed, mods: Array.from(mods), shp: Array.from(shape), ...p1, t: tDay, day: dayN, purse, raidsOn, diff, musicOn, split: split(),
    stats, claimed, wps, tre: treasures.map(t => [t.found ? 1 : 0, t.shown ? 1 : 0, t.hallSeen ? 1 : 0]),
    p2: players[1] ? plData(players[1]) : p2Saved,
    lairs: lairs.map(l => [l.found ? 1 : 0, l.beaten ? 1 : 0]), barrows: barrows.map(b => b.cleared ? 1 : 0), bpSel,
    villages: villages.map(v => ({ id: v.id, name: v.name, x: v.x, y: v.y, z: v.z, r: v.r, stock: v.stock, tier: v.tier, happy: v.happy, food: v.food, trophies: v.trophies, blue: v.blue, orders: v.orders, lowDays: v.lowDays, req: v.req || null, reqJoy: v.reqJoy || 0 })),
    folk: villagers.map(q => ({ id: q.id, name: q.name, role: q.role, job: q.job, home: q.home, vid: q.vid, pos: [q.pos.x, q.pos.y, q.pos.z], skin: q.skin, hair: q.hair })),
    chests, animals: animals.map(a => ({ type: a.type, pos: [a.pos.x, a.pos.y, a.pos.z], pen: a.pen ? [a.pen.x, a.pen.y, a.pen.z] : null, tame: a.tame || null })), loose: looseBlue };
}
function save() { if (!started) return; try { localStorage.setItem(SKEY, JSON.stringify(makeSave())); } catch (e) { } }
function loadLocal() { try { const s = JSON.parse(localStorage.getItem(SKEY)); if (s && s.v === 3) return s; const o = JSON.parse(localStorage.getItem(SKEY2)); return o && o.v === 2 ? o : null; } catch (e) { return null; } }
let protUsed = [];

/* ---------- second knight ---------- */
function starterP2(o) { o.inv = { 110: 1, 130: 1, 120: 1, 105: 16, 150: 6, 6: 8, 51: 4, 186: 1, 194: 1 }; o.hotbar = [110, 130, 120, 6, 51, 150, null, null, null]; o.sel = 0; }
function addP2(data) {
  if (players.length > 1 || !started) return;
  const o = newPlayer(1), p1 = players[0];
  storePl(curPl);
  if (data && data.inv) applyPl(o, data); else { starterP2(o); o.spawnPt.copy(p1.spawnPt); o.P.pos.copy(p1.P.pos).add(new THREE.Vector3(1.2, .2, .6)); o.yaw = p1.yaw; }
  if (o.P.pos.y < 1 || collides(o.P)) o.P.pos.copy(p1.P.pos);
  players.push(o); document.body.classList.add('split'); HUD[1].root.hidden = false; HUD[1].bar.hidden = false;
  withPlayer(o, () => { lastTitle = titleName(); renderHot(); renderHP(); renderPortrait(); buildVM(held()); });
  loadPl(p1); resize(); updateP2Info();
  msg(`${withPlayer(o, titleName)} rides beside thee! ${padFor(1) ? 'She plays on the gamepad.' : 'No gamepad found: she plays on the arrow keys (see Pause).'}`); sfx('fanfare');
}
function removeP2() {
  if (players.length < 2) return; const o = players[1];
  if (curPl === o) { storePl(o); loadPl(players[0]); }
  p2Saved = plData(o); if (o.P.riding) o.P.riding = null;
  scene.remove(o.model); scene.remove(o.selBox); if (o.panel) { PNL[1].hidden = true; } o.hud.wheel.hidden = true; ghosts[1].g.visible = false; ghosts[1].b.count = 0; vmScene.remove(o.hand); players.pop();
  document.body.classList.remove('split'); HUD[1].root.hidden = true; HUD[1].bar.hidden = true; resize(); updateP2Info(); msg('Dame Elowen rests at home.');
}
function updateP2Info() { $('bP2').textContent = split() ? 'Send the second knight home' : 'Add a second knight (splitscreen)'; }

/* ---------- input ---------- */
function relock() { if (lockFailed || state !== 'play') return; try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch (e) { } }
function lockIn() {
  if (lockFailed || !started || state !== 'play' || panel) return;
  try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => { lockFailed = true; }); } catch (e) { lockFailed = true; }
  setTimeout(() => { if (!document.pointerLockElement && state === 'play' && !panel && !wasLocked) lockFailed = true; }, 700);
}
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === cv; if (locked) wasLocked = true; if (!locked && wasLocked && state === 'play' && !panel && !players[0].dead) { mouseL = false; drawing = false; setPause(true); } });
document.addEventListener('pointerlockerror', () => { lockFailed = true; });
function setPause(p, sub) {
  if (p) { state = 'paused'; $('pTitle').textContent = sub ? 'Ironvale' : 'Paused'; $('pSub').textContent = sub || 'Click Resume to take up thy sword'; $('pause').hidden = false; }
  else { state = 'play'; $('pause').hidden = true; lockIn(); if (AC && AC.state !== 'running') AC.resume(); }
}
$('bResume').onclick = () => setPause(false);
$('bP2').onclick = () => { if (split()) removeP2(); else addP2(p2Saved); };
$('diff').onchange = e => { setDiff(+e.target.value); save(); };
$('gfx').onchange = e => { gfx = e.target.value; applyGfx(); };
$('view').addEventListener('mousedown', e => {
  if (state !== 'play' || panel || players[0].dead || e.target.closest('.ov,.hot')) return;
  if (!locked && !lockFailed) { lockIn(); return; }
  if (curPl.wheel) { if (e.button === 0) wheelStep(curPl, 1); return; }
  if (e.button === 0) mouseL = true; else if (e.button === 2) useDown();
});
window.addEventListener('mouseup', e => { if (!started || panel) return; if (e.button === 0) { mouseL = false; mineT = 0; } else if (e.button === 2) useUp(); });
$('view').addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('mousemove', e => { if (state !== 'play' || panel) return; if (curPl.wheel) { wheelMove(curPl, e.movementX, e.movementY); return; } if (locked || lockFailed) { yaw -= e.movementX * .0024; pitch = clamp(pitch - e.movementY * .0024, -1.55, 1.55); } });
$('view').addEventListener('wheel', e => { if (state === 'play' && !panel) { if (e.target.closest('.ov')) return; e.preventDefault(); if (curPl.wheel) { wheelStep(curPl, e.deltaY > 0 ? 1 : -1); return; } selectSlot(sel + (e.deltaY > 0 ? 1 : -1)); } }, { passive: false });
const P2KEYS = ['Semicolon', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Comma', 'Period', 'PageUp', 'PageDown', 'Slash', 'Enter', 'NumpadEnter', 'ShiftRight', 'BracketLeft', 'BracketRight', 'Backslash', 'Quote'];
const p2kb = () => split() && !padFor(1);
window.addEventListener('keydown', e => {
  if (state === 'title' || state === 'loading') return;
  if (e.target && e.target.tagName === 'INPUT') return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Slash', 'Quote'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyM') { toggleMusic(); return; }
  if (state !== 'play') return;
  if (p2kb() && P2KEYS.includes(e.code)) {
    const o = players[1]; if (e.repeat && !o.panel) { K[e.code] = true; return; }
    withPlayer(o, () => {
      if (panel) { if (e.code === 'Backslash') closePanel(); else if (e.code === 'ArrowUp') padMove(0, -1); else if (e.code === 'ArrowDown') padMove(0, 1); else if (e.code === 'ArrowLeft') padMove(-1, 0); else if (e.code === 'ArrowRight') padMove(1, 0); else if (e.code === 'Enter') padPress('a'); else if (e.code === 'ShiftRight') padPress('x'); else if (e.code === 'BracketLeft') padTab(-1); else if (e.code === 'BracketRight') padTab(1); return; }
      if (o.wheel) { if (e.code === 'ArrowLeft' || e.code === 'Comma' || e.code === 'ArrowRight' || e.code === 'Period') { const w = o.wheel; w.c = (w.c + (e.code === 'ArrowLeft' || e.code === 'Comma' ? 7 : 1)) % 8; w.i = (o.wIdx || {})[w.c] || 0; drawWheel(o); } else if (e.code === 'ArrowUp' || e.code === 'BracketLeft') wheelStep(o, -1); else if (e.code === 'ArrowDown' || e.code === 'BracketRight') wheelStep(o, 1); return; }
      K[e.code] = true; if (dead) return;
      if (e.code === 'ShiftRight') { o.useHeld = true; useDown(); }
      else if (e.code === 'BracketLeft') selectSlot(sel - 1); else if (e.code === 'BracketRight') selectSlot(sel + 1);
      else if (e.code === 'Backslash') { for (const k of P2KEYS) K[k] = false; openPanel('craft'); }
      else if (e.code === 'Quote' && P.riding) { P.riding.pos.x += 1; P.riding = null; }
      else if (e.code === 'Semicolon') { if (IT[held()] && IT[held()].k === 'bp') cycleBp(1); else wheelOpen(); } });
    return;
  }
  if (panel) { if (e.code === 'Escape' || ((e.code === 'KeyC' || e.code === 'KeyE' || e.code === 'Tab') && panel === 'craft') || (e.code === 'KeyV' && panel === 'village') || (e.code === 'KeyN' && panel === 'map') || (e.code === 'KeyG' && panel === 'guide') || (e.code === 'KeyB' && panel === 'blueprints') || (e.code === 'KeyJ' && panel === 'journal') || (e.code === 'Backslash' && !split() && panel === 'craft')) closePanel(); return; }
  if (players[0].dead) return;
  if (e.code === 'KeyC' || e.code === 'KeyE' || e.code === 'Tab') { openPanel('craft'); return; }
  if (e.code === 'KeyT') { topUpNearby(); return; }
  if (e.code === 'KeyV') { const v = villageAt(P.pos.x, P.pos.z, 12); if (v) openPanel('village', v); else msg('Thou art not in a village. Place a Village banner to found one.'); return; }
  if (e.code === 'KeyN') { openPanel('map'); return; }
  if (e.code === 'KeyG') { openPanel('guide'); return; }
  if (e.code === 'KeyB') { openPanel('blueprints'); return; }
  if (e.code === 'KeyJ') { openPanel('journal'); return; }
  if (e.code === 'KeyP') { addWaypoint(); return; }
  if (e.code === 'KeyH') { toggleHint(); return; }
  if (e.code === 'KeyR' && IT[held()] && IT[held()].k === 'bp') { cycleBp(1); return; }
  if (e.code === 'KeyR' && held() != null && isBlock(held())) { const id = held(); curPl.bMode = bMode(id) === 'wall' ? 'floor' : 'wall'; curPl.bModeFor = id; if (!curPl.dragB) showNameText(`Hold right-click to drag out a ${curPl.bMode}`); return; }
  if (e.code === 'KeyX') { if (!e.repeat) wheelOpen(); return; }
  if (e.code === 'KeyZ') { undoBuild(); return; }
  if (e.code === 'KeyQ') { if (P.riding) { P.riding.pos.x += 1; P.riding = null; msg('Thou dismountest.'); } return; }
  if (/^Digit[1-9]$/.test(e.code)) { selectSlot(+e.code.slice(5) - 1); return; }
  if (e.code === 'KeyF' && !e.repeat) useDown();
  K[e.code] = true;
});
window.addEventListener('keyup', e => { K[e.code] = false; if (!started) return;
  if (e.code === 'KeyF' && !panel) useUp(); if (e.code === 'KeyX' && curPl.wheel) wheelClose(true);
  if (e.code === 'Semicolon' && split() && players[1].wheel) withPlayer(players[1], () => wheelClose(true));
  if (e.code === 'ShiftRight' && p2kb() && players[1].useHeld) { players[1].useHeld = false; withPlayer(players[1], useUp); } });
window.addEventListener('blur', () => { for (const o of players) if (o.wheel) withPlayer(o, () => wheelClose(false)); for (const k in K) K[k] = false; mouseL = false; });
document.addEventListener('click', e => {
  const bar = e.target.closest('.bar'); if (!bar || !started) return; const o = players[bar.id === 'bar1' ? 1 : 0]; if (!o) return;
  const slot = e.target.closest('.slot'); if (slot) { withPlayer(o, () => selectSlot(+slot.dataset.i)); withPlayer(o, () => { if (panel === 'craft') renderPanel(); }); return; }
});
$('bGuide').onclick = () => { if (started) { if (state !== 'play') setPause(false); openPanel('guide'); } };
function cycleBp(d) { bpSel = (bpSel + d + BPS.length) % BPS.length; showNameText(`${BPS[bpSel].n} — ${BPS[bpSel].d}`); sfx('craft'); }
function toggleMusic() { initAudio(); musicOn = !musicOn; $('bMus').textContent = 'Music: ' + (musicOn ? 'on' : 'off'); if (musicGain) musicGain.gain.value = musicOn ? .3 : 0; }
$('bMus').onclick = toggleMusic;
$('bLook').onclick = () => { if (started) { if (state !== 'play') setPause(false); openPanel('look'); } };
$('bWin').onclick = () => { $('win').hidden = true; };
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

/* ---------- gamepads ---------- */
function padFor(i) {
  const gps = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
  if (!split()) return i === 0 ? gps[0] || null : null;
  if (gps.length >= 2) return gps[i];
  return i === 1 ? gps[0] || null : null;
}
const dz = v => Math.abs(v) < .18 ? 0 : (v - Math.sign(v) * .18) / .82;
function readInput(o) {
  const inp = { f: 0, s: 0, lx: 0, ly: 0, jump: false, run: false, strike: false };
  const pad = padFor(o.i), btn = k => pad && pad.buttons[k] && (pad.buttons[k].pressed || pad.buttons[k].value > .4);
  if (o.i === 0) {
    inp.f = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0); inp.s = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0); inp.run = K.ShiftLeft || (!split() && K.ShiftRight); inp.jump = K.Space; inp.strike = mouseL;
    if (!split()) { inp.lx = (K.ArrowLeft ? 1 : 0) - (K.ArrowRight ? 1 : 0); inp.ly = (K.ArrowUp ? 1 : 0) - (K.ArrowDown ? 1 : 0); }
  } else if (!pad) {
    inp.f = (K.ArrowUp ? 1 : 0) - (K.ArrowDown ? 1 : 0); inp.s = (K.ArrowRight ? 1 : 0) - (K.ArrowLeft ? 1 : 0); inp.lx = (K.Comma ? 1 : 0) - (K.Period ? 1 : 0); inp.ly = (K.PageUp ? 1 : 0) - (K.PageDown ? 1 : 0);
    inp.jump = K.Slash; inp.strike = K.Enter || K.NumpadEnter;
  }
  if (pad) {
    const ax = pad.axes; inp.f -= dz(ax[1] || 0); inp.s += dz(ax[0] || 0); inp.lx -= dz(ax[2] || 0) * 1.4; inp.ly -= dz(ax[3] || 0) * 1.1;
    inp.jump = inp.jump || btn(0); inp.run = inp.run || btn(10) || btn(2); inp.strike = inp.strike || btn(7);
    const pr = o.prevPad, now = pad.buttons.map((b, k) => btn(k)), edge = k => now[k] && !pr[k], up = k => !now[k] && pr[k];
    o.prevPad = now;
    if (edge(9)) { state === 'play' ? setPause(true) : setPause(false); return null; }
    if (panel) { padMenu(o, pad, edge); return null; }
    if (o.wheel) { const x = Math.hypot(ax[2] || 0, ax[3] || 0) > .5 ? [ax[2], ax[3]] : [ax[0] || 0, ax[1] || 0]; wheelMove(o, x[0], x[1], true); if (edge(4) || edge(12)) wheelStep(o, -1); if (edge(5) || edge(13) || edge(0)) wheelStep(o, 1); if (!btn(15)) wheelClose(true); return null; }
    if (!dead) {
      if (edge(6)) { o.useHeldPad = true; useDown(); } if (up(6) && o.useHeldPad) { o.useHeldPad = false; useUp(); }
      if (edge(4)) selectSlot(sel - 1); if (edge(5)) selectSlot(sel + 1);
      if (edge(1) && P.riding) { P.riding.pos.x += 1; P.riding = null; }
      if (edge(3)) { openPanel('craft'); return null; }
      if (edge(8)) { const v = villageAt(P.pos.x, P.pos.z, 12); if (v) openPanel('village', v); else openPanel('map'); return null; }
      if ((edge(14) || edge(15)) && IT[held()] && IT[held()].k === 'bp') cycleBp(edge(14) ? -1 : 1); else if (edge(14)) undoBuild(); else if (edge(15)) { wheelOpen(); return null; }
      if (edge(12)) { openPanel('map'); return null; }
      if (edge(13)) { openPanel('journal'); return null; }
    }
  }
  return inp;
}
function pollPausePads() { for (const o of players) { const pad = padFor(o.i); if (!pad) continue; const b9 = pad.buttons[9] && pad.buttons[9].pressed, b0 = pad.buttons[0] && pad.buttons[0].pressed, b1 = pad.buttons[1] && pad.buttons[1].pressed;
  if (state === 'paused' && (b9 && !o.prevPad[9] || b0 && !o.prevPad[0])) setPause(false);
  o.prevPad = pad.buttons.map(b => b.pressed || b.value > .4); } }

/* ---------- spawning ---------- */
let spawnT = 0;
function spawnHostiles(dt) {
  if (!raidsOn) return; spawnT -= dt / players.length; if (spawnT > 0) return; spawnT = diff === 1 ? 5 : 3;
  const tyP = topY(P.pos.x, P.pos.z), LP = lightAt(P.pos.x, P.pos.y + 1, P.pos.z);
  if (tyP > 0 && P.pos.y < tyP - 5 && LP[0] < 4) { // underground
    const capU = [0, 1, 3, 4][diff]; if (mobs.filter(m => m.cave && m.pos.distanceTo(P.pos) < 30).length >= capU) return;
    const a = Math.random() * 6.283, r = 9 + Math.random() * 9, x = Math.floor(P.pos.x + Math.cos(a) * r), z = Math.floor(P.pos.z + Math.sin(a) * r); let y = -1;
    for (let yy = Math.floor(P.pos.y) + 5; yy > Math.floor(P.pos.y) - 7; yy--) if (!isSolid(x, yy, z) && !isSolid(x, yy + 1, z) && isSolid(x, yy - 1, z) && !get(x, yy, z)) { y = yy; break; }
    if (y < 1 || players.some(pl => pl.P.pos.distanceTo(new THREE.Vector3(x, y, z)) < 8)) return; const L = lightAt(x, y, z); if (L[1] >= 6 || L[0] > 2) return;
    const pool = y < 20 ? ['ghoul', 'ghoul', 'archer', 'brute'] : ['ghoul', 'ghoul', 'archer'], m = spawnMob(pool[Math.floor(Math.random() * pool.length)], x + .5, y, z + .5, { f: BF[Math.min(4, Math.max(biomeAt(x, z), bossesBeaten()))] }); m.daySpawn = true; m.cave = true; return; }
  const b = biomeAt(P.pos.x, P.pos.z), day = !isNight; if (day && (b === 0 || Math.random() < .5)) return;
  const cap = Math.round(([4, 6, 6, 5, 6][b] + (split() ? 2 : 0)) * SPAWN_MUL[diff]); if (!cap) return;
  if (mobs.filter(m => !m.raid && m.E && m.E.boss == null && m.pos.distanceTo(P.pos) < 45).length >= cap) return;
  let x, z; const bar = barrows.find(q => !q.cleared && Math.hypot(q.x - P.pos.x, q.z - P.pos.z) < 32);
  if (bar && isNight && Math.random() < .5) { x = bar.x + (Math.random() - .5) * 8; z = bar.z + (Math.random() - .5) * 8; }
  else { const a = Math.random() * 6.283, r = 16 + Math.random() * 14; x = P.pos.x + Math.cos(a) * r; z = P.pos.z + Math.sin(a) * r; }
  if (x < 2 || z < 2 || x > W - 3 || z > D - 3) return; const y = topY(x, z); if (y < 0) return;
  if (players.some(pl => Math.hypot(pl.P.pos.x - x, pl.P.pos.z - z) < 12)) return;
  const L = lightAt(x, y, z); if (L[1] >= 7) return; if (day && L[0] >= 13 && b === 1) return;
  if (villageAt(x, z, 4)) return;
  const pools = [['ghoul'], ['ghoul', 'ghoul', 'archer'], ['bogghoul', 'bogghoul', 'brute'], ['wolf'], ['imp', 'imp', 'embrute']];
  const pool = pools[biomeAt(x, z)], m = spawnMob(pool[Math.floor(Math.random() * pool.length)], x, y, z); if (day) m.daySpawn = true;
}

/* ---------- per-knight update ---------- */
const dirV = new THREE.Vector3();
function playerUpdate(dt, inp) {
  if (dead) { deadT -= dt; if (deadT <= 0) respawn(); }
  if (P.riding && !animals.includes(P.riding)) P.riding = null;
  if (!inp) inp = { f: 0, s: 0, lx: 0, ly: 0 };
  yaw += inp.lx * 2.4 * dt; pitch = clamp(pitch + inp.ly * 1.9 * dt, -1.55, 1.55);
  let mx = 0, mz = 0; const sy = Math.sin(yaw), cy = Math.cos(yaw);
  if (!dead) { mx = -sy * inp.f + cy * inp.s; mz = -cy * inp.f - sy * inp.s; }
  const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
  const run = inp.run, liq = inLiquid(P);
  const web = BL[get(Math.floor(P.pos.x), Math.floor(P.pos.y + .4), Math.floor(P.pos.z))]?.web || BL[get(Math.floor(P.pos.x), Math.floor(P.pos.y + 1.4), Math.floor(P.pos.z))]?.web;
  let spd = P.riding ? (run ? 12 : 8.5) : (run ? 6.2 : 4.3); if (drawing) spd *= .5; if (web) { spd *= .3; P.vel.y = Math.max(P.vel.y, -2); } if (hunger <= 0) spd *= .7; if (liq) spd *= .55; if (P.slowT > 0) { spd *= .5; P.slowT -= dt; }
  const ac = P.onGround || P.riding ? 12 : 3; P.vel.x += (mx * spd - P.vel.x) * Math.min(1, ac * dt); P.vel.z += (mz * spd - P.vel.z) * Math.min(1, ac * dt);
  const ladder = BL[get(Math.floor(P.pos.x), Math.floor(P.pos.y + .2), Math.floor(P.pos.z))]?.ladder || BL[get(Math.floor(P.pos.x), Math.floor(P.pos.y + 1), Math.floor(P.pos.z))]?.ladder;
  if (liq) { P.vel.y = Math.max(P.vel.y - 8 * dt, -2.5); if (inp.jump) P.vel.y = 3.2; }
  else if (ladder) { P.vel.y = (inp.jump || inp.f > .3) ? 3.5 : inp.f < -.3 ? -3 : Math.max(P.vel.y - 26 * dt, -1.5); }
  else { if (inp.jump && P.onGround && !dead) P.vel.y = P.riding ? 10 : 8.6; P.vel.y = Math.max(-40, P.vel.y - 26 * dt); }
  if (P.riding) { const oh = P.h, ow = P.w; P.h = 1.8; P.w = .9; moveBody(P, dt); P.h = oh; P.w = ow; } else moveBody(P, dt);
  if (P.riding && P.hitWall && P.onGround) P.vel.y = 9;
  if (P.pos.y < -4) { P.pos.copy(spawnPt); P.vel.set(0, 0, 0); }
  const hs = Math.hypot(P.vel.x, P.vel.z); if (P.onGround && hs > .5) walkT += hs * dt * 1.6;
  hungerT += dt * (run && hs > 1 ? 2 : 1) * (diff <= 1 ? .6 : 1); if (hungerT > 38) { hungerT = 0; hunger = Math.max(0, hunger - 1); renderHP(); if (hunger === 4) msg(`${titleName()} is hungry. Eat something.`); }
  const vy = visY(P, dt); camera.position.set(P.pos.x, vy + (P.riding ? 2.5 : 1.62) + (P.onGround && !P.riding ? Math.sin(walkT * 2) * .035 : 0), P.pos.z); camera.rotation.set(pitch, yaw, 0); camera.updateMatrixWorld();
  dirV.set(0, 0, -1).applyQuaternion(camera.quaternion);
  // environment
  const bio = biomeAt(P.pos.x, P.pos.z), tyU = topY(P.pos.x, P.pos.z); let status = '';
  const coldOk = inv[175] || (armour && (IT[armour].cold || IT[armour].heat)), heatOk = inv[176] || (armour && IT[armour].heat);
  envT -= dt;
  if (bio === 3 && !coldOk) { status = 'Freezing! Wear the wyrmhide cloak.'; if (envT <= 0) { envT = 3; hurtPlayer(1, 0, 0, 'cold'); } }
  else if (bio === 4 && !heatOk) { status = 'Scorching! Carry the drakescale ward.'; if (envT <= 0) { envT = 2.5; hurtPlayer(1.5, 0, 0, 'heat'); } }
  if (liq === 'lava') { lavaT -= dt; status = 'Burning in lava!'; if (lavaT <= 0) { lavaT = .5; hurtPlayer(3, 0, 0, 'lava'); } }
  if (hunger <= 0) status = status || 'Starving. Eat something.';
  hx('status').textContent = status; hx('status').style.display = status ? 'block' : 'none';
  // targets
  curHit = dead ? null : raycast(camera.position, dirV, 6);
  lookEnt = dead ? null : entityTarget(dirV, curHit ? curHit.t : 99);
  selBox.visible = !!curHit && !lookEnt && !(held() != null && isBlock(held())); if (curHit) selBox.position.set(curHit.x + .5, curHit.y + .5, curHit.z + .5);
  let lbl = '';
  if (lookEnt) { const lv = lookEnt.role && villages.find(o => o.id === lookEnt.vid);
    lbl = lookEnt.role ? `${lookEnt.name} · ${ROLES[lookEnt.role].n}${lv && lv.req && lv.req.by === lookEnt.id ? ' · has a request' : ''}` : lookEnt.type === 'dog' ? (lookEnt.tame ? `${lookEnt.tame.name} · use to ${lookEnt.tame.sit ? 'call' : 'make sit'}` : 'Stray pup · use with a bone') : lookEnt.type[0].toUpperCase() + lookEnt.type.slice(1) + (lookEnt.type === 'horse' ? ' · use to ride' : lookEnt.cd ? '' : ' · use'); }
  else if (curHit) { const b = curHit.id; lbl = BL[b].n + ({ 77: ' · bring an offering', 78: ' · use to read', 49: ' · use', 48: ' · use', 33: ' · use', 44: ' · use to trade', 32: ' · use to rest', 85: ' · cook here (C)' }[b] || ''); }
  hx('look').textContent = lbl;
  updateFish(dt); updateHome(dt);
  if (tyU > 0 && P.pos.y < tyU - 3 && lightAt(P.pos.x, P.pos.y + 1.6, P.pos.z)[0] < 6) stats.under = 1; if (!dead) stats.deep = Math.min(stats.deep, Math.floor(P.pos.y));
  curPl.miniT = (curPl.miniT || 0) - dt; if (curPl.miniT <= 0) { curPl.miniT = .2; drawMini(curPl); }
  curPl.hintT = (curPl.hintT || 0) - dt; if (curPl.hintT <= 0) { curPl.hintT = 1.2; updateHint(curPl); updatePin(curPl); }
  updateBuild();
  { const c = curPl; c.calmT = (hp >= 20 && hunger >= 16 && lastHit > 5 || 0) ? (c.calmT || 0) + dt : 0; const q = c.calmT > 5; if (c._calm !== q) { c._calm = q; hx('vit').classList.toggle('calm', q); } }
  // melee / mine
  mouseL = !!inp.strike && !curPl.wheel;
  const id = held(), it = id != null && !isBlock(id) ? IT[id] : null; atkCd -= dt;
  const book = it && it.k === 'bp' && !dead;
  updatePreview(cp, book && curHit && curHit.n && !lookEnt, bpSel, curHit ? curHit.x + (curHit.n ? curHit.n[0] : 0) : 0, curHit ? curHit.y + (curHit.n ? curHit.n[1] : 0) : 0, curHit ? curHit.z + (curHit.n ? curHit.n[2] : 0) : 0, yaw);
  if (book) { const over = curHit && blueprintAt(curHit.x, curHit.y, curHit.z);
    hx('look').textContent = over ? `${over[0].n} blueprint · left-click to remove it` : `Blueprint: ${BPS[bpSel].n} · ${cp === 1 && !padFor(1) ? '; key' : cp === 1 ? 'D-pad' : 'R'} to change · right-click to place`;
    if (mouseL && atkCd <= 0) { atkCd = .4; if (over) { removeBlueprint(over[0]); msg(`The ${over[0].n} blueprint is torn up.`); sfx('deny'); } }
    mouseL = false; }
  if (mouseL && !dead) {
    const mob = meleeTarget(dirV, curHit ? curHit.t : 99);
    if (mob) { if (atkCd <= 0) { swing(); damageMob(mob, it && it.dmg ? it.dmg : 1, dirV, 'p', curPl); atkCd = it && it.cd ? it.cd : .4; } mineT = 0; mineTgt = null; }
    else if (lookEnt && !lookEnt.role) { if (atkCd <= 0) { swing(); atkCd = .4; } }
    else if (curHit) {
      if (!mineTgt || mineTgt.x !== curHit.x || mineTgt.y !== curHit.y || mineTgt.z !== curHit.z) { mineTgt = { x: curHit.x, y: curHit.y, z: curHit.z }; mineT = 0; }
      const B = BL[curHit.id], pick = it && it.k === 'pick' ? it : null, ptier = pick ? pick.tier : 0;
      if ((B.tier || 0) > 1 && ptier < B.tier) { tooWeakT -= dt; if (tooWeakT <= 0) { tooWeakT = 2; msg(`Thy pick is too weak for ${B.n}.${B.tier === 2 ? ' Grimhorn\'s antler makes a pick strong enough.' : B.tier === 3 ? ' Forge a steel pick.' : ' Forge a moonsilver pick.'}`); } if (swingT <= 0) swing(true); hx('mine').style.display = 'none'; }
      else { const need = B.pk ? B.hd / (pick ? pick.pm : .3) : B.hd / (pick ? 1.6 : 1); mineT += dt; if (swingT <= 0) swing(true);
        if (mineT >= need) { breakBlock(curHit); mineT = 0; mineTgt = null; }
        hx('mine').style.display = isFinite(need) ? 'block' : 'none'; hx('mine').firstChild.style.width = Math.min(100, mineT / need * 100) + '%'; }
    } else if (atkCd <= 0) { swing(); atkCd = .35; }
  } else { mineT = 0; mineTgt = null; }
  if (!mouseL || !curHit) hx('mine').style.display = 'none';
  if (drawing) { if (!it || it.k !== 'bow') drawing = false; else drawT += dt; }
  if (it && it.k === 'xbow' && xReload > 0) { xReload -= dt; if (xReload <= 0 && inv[106] > 0) { take(106, 1); xLoaded = true; sfx('load'); } }
  camera.fov = lerp(camera.fov, drawing && drawT > .5 ? 62 : 72, Math.min(1, dt * 8));
  spawnHostiles(dt);
  // health
  lastHit += dt; regenT += dt;
  const healer = villages.some(v => v.scan && v.scan.work.some(w => w.role === 'healer' && villagers.some(q => q.job === w.k) && Math.hypot(pkey(w.k)[0] - P.pos.x, pkey(w.k)[2] - P.pos.z) < 8));
  const rate = (hunger >= 12 ? 3 : hunger >= 6 ? 7 : Infinity) / (healer ? 3 : 1);
  if (!dead && lastHit > 4 && hp < 20 && regenT > rate) { hp = Math.min(20, hp + 1); regenT = 0; renderHP(); }
  // HUD
  const v = villageAt(P.pos.x, P.pos.z);
  hx('vhud').textContent = v ? `${v.name} · ${TIERS[v.tier] || 'Banner raised'} · ${villagers.filter(q => q.vid === v.id).length} folk · ${v.happy}% happy` : BIOMES[bio].n;
  hx('raidb').style.display = raid.active ? 'block' : 'none'; if (raid.active) hx('raidb').textContent = `Raid on ${raid.vil.name}: ${raid.left + mobs.filter(m => m.raid).length} foes left`;
  const boss = mobs.find(m => m.E && m.E.boss != null);
  if (boss && boss.pos.distanceTo(P.pos) < 70) { hx('boss').style.display = 'block'; hx('bossN').textContent = BOSSES[boss.E.boss].n; hx('bossF').style.width = Math.max(0, boss.hp / boss.maxhp * 100) + '%'; } else hx('boss').style.display = 'none';
  updateCompass();
  if (titleName() !== lastTitle) updateTitle();
}

/* ---------- shared world update ---------- */
function worldUpdate(dt) {
  time += dt;
  const prevT = tDay; tDay += dt / DAYLEN;
  if (tDay >= 1) { tDay -= 1; dayN++; msg(`Dawn of day ${dayN}.`); jingle('dawn'); endRaidAtDawn(); villageDawn(); requestDawn(); save(); }
  timeU.value = time; updateLife(dt);
  if (prevT < .47 && tDay >= .47) maybeRaid();
  updateDoors(dt); updateProjs(dt); updateMobs(dt); updateAnimals(dt); updateVillages(dt); updateParts(dt);
  growT -= dt; if (growT <= 0) { growT = 1; for (const i of Array.from(crops)) if (Math.random() < 1 / 45) { const x = i % W, z = ((i / W) | 0) % D, y = (i / (W * D)) | 0, b = world[i]; setBlock(x, y, z, b === 17 ? 18 : b === 18 ? 19 : b === 20 ? 21 : 23); }
    for (const i of Array.from(saps)) if (Math.random() < 1 / 150) { const x = i % W, z = ((i / W) | 0) % D, y = (i / (W * D)) | 0; let ok = true; for (let k = 1; k < 7; k++) if (get(x, y + k, z)) ok = false; if (ok) { world[i] = 0; saps.delete(i); const bb = biomeAt(x, z); if (bb === 1 || bb === 3) pine(x, y - 1, z, seed); else tree(x, y - 1, z, seed); for (let yy = y; yy < y + 9; yy++) for (let dz_ = -2; dz_ <= 2; dz_++) for (let dx = -2; dx <= 2; dx++) { const j = idx(clamp(x + dx, 0, W - 1), Math.min(H - 1, yy), clamp(z + dz_, 0, D - 1)); mods.set(j, world[j]); setSoft(clamp(x + dx, 0, W - 1), Math.min(H - 1, yy), clamp(z + dz_, 0, D - 1)); } relight(x, y + 3, z); markAround(x, z); } } }
  const boss = mobs.find(m => m.E && m.E.boss != null), near = p => nearestPl(p);
  const bard = villagers.some(q => q.act === 'play' && near(q.pos) < 18), inVil = players.some(pl => villageAt(pl.P.pos.x, pl.P.pos.z));
  const p0 = players[0].P.pos, bioM = biomeAt(p0.x, p0.z), Lm = lightAt(p0.x, p0.y + 1.6, p0.z), ty = topY(p0.x, p0.z), under = Lm[0] < 5 && ty > 0 && p0.y < ty - 3, vil0 = villageAt(p0.x, p0.z);
  const raidNear = raid.active && players.some(pl => Math.hypot(raid.vil.x - pl.P.pos.x, raid.vil.z - pl.P.pos.z) < raid.vil.r + 30);
  musicMode = boss && near(boss.pos) < 50 ? (boss.E.boss >= 2 ? 'boss2' : 'boss') : raidNear ? 'raid' : (festival() && inVil && !isNight) ? 'festival' : bard ? 'tavern' : under ? 'cave'
    : (vil0 && !isNight) ? 'village' : bioM === 0 ? (isNight ? 'night' : 'meadow') : ['meadow', 'darkwood', 'fen', 'frost', 'ember'][bioM];
  saveT -= dt; if (saveT <= 0) { saveT = 20; save(); }
}
let saveT = 20;

/* ---------- sky + rendering ---------- */
const cV = (...a) => new THREE.Color(...a);
const H_NIGHT = cV(.1, .14, .27), H_DAY = cV(.76, .85, .9), H_DUSK = cV(.98, .66, .42), T_NIGHT = cV(.02, .035, .1), T_DAY = cV(.27, .5, .79), T_DUSK = cV(.33, .36, .6), C_CAVE = cV(.035, .035, .06);
const BIO_H = [cV(.79, .87, .88), cV(.6, .71, .7), cV(.7, .74, .6), cV(.86, .91, .97), cV(.62, .34, .24)], BIO_T = [cV(.27, .5, .79), cV(.24, .4, .56), cV(.42, .5, .5), cV(.42, .62, .86), cV(.26, .12, .12)];
const S_NIGHT = cV(.3, .4, .72), S_DAY = cV(1.62, 1.42, 1.08), S_DUSK = cV(1.7, .92, .46), A_NIGHT = cV(.13, .18, .36), A_DAY = cV(.46, .58, .76), A_DUSK = cV(.44, .42, .56), G_DAY = cV(.36, .32, .2), G_NIGHT = cV(.05, .06, .09);
const tmpC = new THREE.Color(), tmpT = new THREE.Color(), sunV = new THREE.Vector3();
let dayK = 1, duskK = 0, sunUp = true;
function skyGlobal() {
  const a = tDay * Math.PI * 2, sunH = Math.sin(a);
  dayK = clamp((sunH + .12) / .4, 0, 1); duskK = Math.max(0, 1 - Math.abs(sunH - .06) / .3); light = .18 + .82 * dayK; isNight = sunH < -.05;
  // the sun keeps low and to the south so shadows stay long and the light stays warm
  sunV.set(Math.cos(a), sunH * .92, .62).normalize(); sunUp = sunH > -.06; const L = U.uSunDir.value; if (sunUp) L.set(sunV.x, Math.max(.16, sunV.y), sunV.z).normalize(); else L.set(-sunV.x, Math.max(.3, -sunV.y), sunV.z).normalize();
  const edge = clamp(Math.abs(sunH + .06) / .1, .25, 1); U.uSun.value.copy(S_NIGHT).lerp(S_DAY, dayK).lerp(S_DUSK, duskK * .75 * (sunUp ? 1 : 0)).multiplyScalar(edge);
  U.uSky.value.copy(A_NIGHT).lerp(A_DAY, dayK).lerp(A_DUSK, duskK * .5); U.uGnd.value.copy(G_NIGHT).lerp(G_DAY, dayK); U.uNight.value = 1 - dayK; amb.intensity = .25 + .5 * light; sunL.intensity = .7 * light;
  skyU.sunCol.value.setRGB(1, .93, .74).lerp(tmpC.setRGB(1, .62, .3), duskK).multiplyScalar(dayK); skyU.glow.value = 1 + duskK * 1.6;
  cloudU.col.value.setRGB(.24, .28, .42).lerp(tmpC.setRGB(1, .99, .96), dayK).lerp(tmpC.setRGB(1, .8, .62), duskK * .6); cloudU.shade.value.setRGB(.1, .12, .22).lerp(tmpC.setRGB(.72, .79, .88), dayK).lerp(tmpC.setRGB(.72, .48, .52), duskK * .6); cloudU.off.value.set(time * .0011, time * .0004);
  const lbl = `Day ${dayN} · ${tDay < .06 ? 'Dawn' : tDay < .44 ? 'Day' : tDay < .52 ? 'Dusk' : 'Night'}${festival() ? ' · Market day' : ''}`;
  if (lbl !== clockLbl) { clockLbl = lbl; HUD.forEach(h => h.clock.textContent = lbl); }
}
function skyFor(o) {
  const pos = o.P.pos, cam = o.cam, bio = biomeAt(pos.x, pos.z), S = o.sky || (o.sky = { h: BIO_H[bio].clone(), t: BIO_T[bio].clone(), f: 1 });
  S.h.lerp(BIO_H[bio], .02); S.t.lerp(BIO_T[bio], .02); S.f = lerp(S.f, [1, .82, .62, 1, .72][bio], .02);
  tmpC.copy(H_NIGHT).lerp(S.h, dayK).lerp(H_DUSK, duskK * .5); tmpT.copy(T_NIGHT).lerp(S.t, dayK).lerp(T_DUSK, duskK * .4); skyU.hor.value.copy(tmpC); skyU.top.value.copy(tmpT); skyU.sunDir.value.copy(sunV);
  skyDome.position.copy(cam.position); clouds.position.set(cam.position.x, 128, cam.position.z); cloudU.cam.value.copy(cam.position);
  const L = lightAt(cam.position.x, cam.position.y, cam.position.z), ty = topY(pos.x, pos.z), cave = ty > 0 && cam.position.y < ty - 3 ? clamp(1 - L[0] / 8, 0, 1) : 0; o.cave = lerp(o.cave || 0, cave, .08);
  const far = gfx === 'smooth' ? .8 : 1; U.uFogR.value.set(lerp((isNight ? 14 : 24) * S.f * far, 8, o.cave), lerp((isNight ? 84 : 132) * S.f * far, 50, o.cave));
  tmpC.lerp(C_CAVE, o.cave); scene.background.copy(tmpC); U.uFog.value.copy(tmpC); fog.color.copy(tmpC); fog.near = U.uFogR.value.x; fog.far = U.uFogR.value.y; U.uFogSun.value.copy(tmpC).lerp(skyU.sunCol.value, dayK * .7 * (1 - o.cave));
  moon.position.copy(cam.position).addScaledVector(sunV, -200); moon.lookAt(cam.position); moon.visible = !sunUp; stars.position.copy(cam.position); stars.material.opacity = clamp(1 - dayK * 1.6, 0, 1);
  const lx = L[0] / 15, ly = L[1] / 15; matHeld.lit.set(Math.max(lx, .12), ly); isoLit.value.set(Math.max(lx, .12), ly);
  // only draw land the mist has not swallowed
  const cx = cam.position.x, cz = cam.position.z, r = U.uFogR.value.y + 14, up = cam.position.y > DEEP + 5 && o.cave < .5;
  for (const a of chunks) if (a) { const d = Math.hypot(a.cx - cx, a.cz - cz); for (const m of a) m.visible = d < r && !(m.userData.deep && up && d > 40); }
  return cave;
}
function aimSun(x, y, z) { // the shadow picture follows the knights, moving in whole steps so edges do not crawl
  const s = 84 / 2048 * 8, d = U.uSunDir.value; x = Math.round(x / s) * s; y = Math.round(y / s) * s; z = Math.round(z / s) * s; sunL.target.position.set(x, y, z); sunL.position.set(x + d.x * 90, y + d.y * 90, z + d.z * 90); sunL.target.updateMatrixWorld(); sunL.updateMatrixWorld();
}
const rsz = new THREE.Vector2();
let frameN = 0;
function render() {
  renderer.getSize(rsz); const n = players.length, vw = Math.floor(rsz.x / n), vh = rsz.y, sh = renderer.shadowMap.enabled; frameN++;
  const near = n > 1 && players[0].P.pos.distanceTo(players[1].P.pos) < 46;
  renderer.setScissorTest(false); renderer.setViewport(0, 0, rsz.x, rsz.y); renderer.setClearColor(0x000000, 1); renderer.clear();
  renderer.setScissorTest(n > 1);
  for (const o of players) {
    const x = o.i * vw; renderer.setViewport(x, 0, vw, vh); renderer.setScissor(x, 0, vw, vh);
    if (Math.abs(o.cam.aspect - vw / vh) > .001) { o.cam.aspect = vw / vh; }
    o.cam.updateProjectionMatrix(); skyFor(o);
    if (sh) { const p = o.P.pos; if (near) { const q = players[0].P.pos, w = players[1].P.pos; aimSun((q.x + w.x) / 2, (q.y + w.y) / 2, (q.z + w.z) / 2); renderer.shadowMap.needsUpdate = o.i === 0 && frameN % 2 === 0; } else if (n > 1) { aimSun(p.x, p.y, p.z); renderer.shadowMap.needsUpdate = true; } else { if (frameN % (autoK < .8 ? 4 : 2) === 0) { const f = dirV; aimSun(p.x + f.x * 18, p.y, p.z + f.z * 18); renderer.shadowMap.needsUpdate = true; } } }
    renderer.render(scene, o.cam); renderer.clearDepth();
    for (const q of players) q.hand.visible = q === o;
    vmCam.aspect = vw / vh; vmCam.updateProjectionMatrix(); if (!o.dead) renderer.render(vmScene, vmCam);
  }
  renderer.setScissorTest(false);
}
let last = performance.now(), autoK = 1, slowN = 0, msAvg = 16;
function loop(now) {
  requestAnimationFrame(loop);
  const raw = now - last, dt = Math.min(.05, raw / 1000); last = now;
  if (state === 'loading') { processDirty(60, players[0].P.pos.x, players[0].P.pos.z); $('loadP').style.width = Math.round((1 - dirty.size / (NC * NC)) * 100) + '%'; if (!dirty.size) { state = 'paused'; $('loading').hidden = true; resize(); setPause(true, 'Click Resume to take up thy sword'); } return; }
  if (!started) return;
  // if the computer struggles for a few seconds, draw a little less sharply rather than stutter
  if (state === 'play' && raw < 400) { msAvg += (raw - msAvg) * .03; if (msAvg > 30 && autoK > .6) { if (++slowN > 200) { slowN = 0; autoK -= .15; resize(); } } else slowN = 0; }
  skyGlobal();
  const busy = players.filter(o => (o === curPl ? panel : o.panel)).length, frozen = busy === players.length; // alone, a menu pauses the world; with two knights the other plays on
  if (state === 'play') {
    for (const o of players) { if (o !== curPl) { storePl(curPl); loadPl(o); } const inp = readInput(o); if (frozen) continue; if (panel) { if (split()) { playerUpdate(dt, null); updateVM(dt); } continue; } playerUpdate(dt, inp); updateVM(dt); }
    if (curPl !== players[0]) { storePl(curPl); loadPl(players[0]); } if (!frozen) worldUpdate(dt);
  } else pollPausePads();
  processDirty(state === 'play' ? 7 : 14, players[0].P.pos.x, players[0].P.pos.z);
  if (curPl) storePl(curPl);
  for (const o of players) { const h = o.hud; o.popT -= dt; h.pop.style.opacity = clamp(o.popT / .3, 0, 1); h.pop.style.transform = `translateY(${-(.7 - Math.max(0, o.popT)) * 30}px)`; o.hurtT -= dt; h.hurt.style.opacity = o.hurtT > 0 ? 1 : 0; h.port.classList.toggle('hit', o.hurtT > 0); }
  if (curPl) loadPl(curPl);
  render();
}
function resize() { const r = $('view').getBoundingClientRect(); if (!r.width || !r.height) return; const pr = gfx === 'smooth' ? .7 : Math.min(window.devicePixelRatio || 1, 1.5) * autoK; renderer.setPixelRatio(pr); renderer.setSize(Math.floor(r.width), Math.floor(r.height), false); }
const ro = new ResizeObserver(resize); ro.observe($('view'));

/* ---------- start ---------- */
function startWorld(d, two) {
  if (d && d.v === 2) d = migrateV2(d);
  seed = d && d.seed != null ? d.seed : (Math.random() * 1e9 | 0);
  protUsed = (d && d.prot) || []; genWorld(seed, protUsed); mods = new Map();
  if (d && Array.isArray(d.mods)) for (const [i, id] of d.mods) if (i >= 0 && i < N3) { world[i] = id; mods.set(i, id); }
  shape.clear(); if (d && Array.isArray(d.shp)) for (const [i, s] of d.shp) if (world[i] && SHAPES[s]) shape.set(i, s);
  softAll(); scanTracked(); computeAllLight(); markAllDirty();
  const SX = CX, SZ = CZ;
  const p1 = newPlayer(0); players.push(p1); p1.spawnPt.set(SX + .5, H0 + 1, SZ + 4.5);
  [[SX - 6, SZ - 2], [SX - 6, SZ - 5], [SX - 6, SZ - 8]].forEach(p => makeDummy(p[0] + .5, topY(p[0], p[1]), p[1] + .5));
  if (d && d.inv) {
    applyPl(p1, d); tDay = d.t || .04; dayN = d.day || 1; purse = d.purse || 0; setDiff(d.diff != null ? d.diff : d.raidsOn === false ? 0 : 2);
    stats = Object.assign(newStats(), d.stats || {}); stats.loot = Object.assign({ shaft: 0, ruin: 0, buried: 0 }, stats.loot); claimed = d.claimed || []; wps = d.wps || [];
    (d.tre || []).forEach((q, i) => { if (treasures[i]) { treasures[i].found = !!q[0]; treasures[i].shown = !!q[1]; treasures[i].hallSeen = !!q[2]; } }); if (d.musicOn === false) musicOn = false; bpSel = d.bpSel || 0; p2Saved = d.p2 || null;
    (d.lairs || []).forEach((q, i) => { if (lairs[i]) { lairs[i].found = !!q[0]; lairs[i].beaten = !!q[1]; } });
    (d.barrows || []).forEach((q, i) => { if (barrows[i]) barrows[i].cleared = !!q; });
    villages = (d.villages || []).map(v => Object.assign({ scan: null, settleT: 30, safeHit: 0, missing: {} }, v));
    for (const q of d.folk || []) { const v = villages.find(o => o.id === q.vid); if (v) makeVillager(v, q); }
    nextVid = Math.max(1, ...villagers.map(q => q.id)) + 1;
    for (const a of d.animals || []) { if (!ANIMAL[a.type]) continue; const b = spawnAnimal(a.type, a.pos[0], a.pos[1], a.pos[2]); if (a.pen) b.pen = new THREE.Vector3(a.pen[0], a.pen[1], a.pen[2]); if (a.tame) b.tame = a.tame; }
    looseBlue = d.loose || []; chests = d.migrated ? Object.assign({}, genChests, d.chests || {}) : (d.chests || {});
    if (d.migrated) { for (const o of [p1.inv, d.p2 && d.p2.inv]) if (o) { o[186] = (o[186] || 0) + 1; o[194] = (o[194] || 0) + 1; }
      if (!animals.some(a => a.type === 'dog')) spawnDog(); }
    villages.forEach(scanVillage);
  } else {
    p1.inv = { 110: 1, 130: 1, 120: 1, 105: 16, 122: 1, 6: 16, 51: 6, 150: 6, 123: 1, 49: 1, 32: 1, 115: 8 }; p1.hotbar = [110, 130, 120, 122, 6, 51, 49, 32, 123]; p1.P.pos.copy(p1.spawnPt);
    tDay = .04; dayN = 1; purse = 10; chests = Object.assign({}, genChests); p1.inv[186] = 1; p1.inv[194] = 1; spawnDog();
    const R = rng(seed + 5); let tries = 0;
    for (const [type, n] of [['sheep', 5], ['cow', 3], ['chicken', 5], ['horse', 3]]) for (let i = 0; i < n && tries < 400; tries++) { const a = R() * 6.283, r = 14 + R() * 26, x = SX + Math.cos(a) * r, z = SZ + Math.sin(a) * r, y = topY(x, z); if (y < 0 || biomeAt(x, z) !== 0) continue; spawnAnimal(type, x, y, z); i++; }
  }
  if (p1.P.pos.y < 1 || collides(p1.P)) p1.P.pos.copy(p1.spawnPt);
  loadPl(p1);
  started = true; lastTitle = titleName(); renderHot(); renderHP(); renderPortrait(); buildVM(held()); buildMapImage();
  $('bMus').textContent = 'Music: ' + (musicOn ? 'on' : 'off'); $('diff').value = String(diff); checkGoals(true);
  if (two) addP2(p2Saved);
  updateP2Info();
  if (!d || !d.inv) { msg('Welcome, Squire Aldric.'); msg('Read the runestone by the old tower (right-click it).'); msg('Place thy Village banner and a roofed bed to found a village.'); msg('A stray pup waits near the tower. A bone wins its heart.'); msg('Press J for thy journal, G for the guide, C to craft, N for the map.'); }
  else if (d.migrated) { msg('Ironvale has grown deep! Caves, old mineshafts and lost halls now lie beneath thy land.'); msg('A tinker left each knight a fishing rod and a homestone (in thy satchel, C).'); msg('A stray pup waits near the tower. A bone wins its heart. Press J for the new journal.'); save(); }
}

/* ---------- title + boot ---------- */
function drawTitle() { // a painted dawn over the vale, with the two knights rendered from their real models
  const c = $('tc'), W_ = c.width = Math.max(600, innerWidth), H_ = c.height = Math.max(420, innerHeight), g = c.getContext('2d'), r = rng(12), G = (y0, y1, st) => { const q = g.createLinearGradient(0, y0, 0, y1); st.forEach(([t, k]) => q.addColorStop(t, k)); return q; }, hz = H_ * .62;
  g.fillStyle = G(0, hz, [[0, '#2c4a7c'], [.45, '#7d86a8'], [.76, '#eaae84'], [1, '#ffdf9e']]); g.fillRect(0, 0, W_, H_);
  const sx = W_ * .66, sy = hz - H_ * .08, s = g.createRadialGradient(sx, sy, 0, sx, sy, H_ * .62); s.addColorStop(0, 'rgba(255,248,214,1)'); s.addColorStop(.07, 'rgba(255,236,176,.95)'); s.addColorStop(.12, 'rgba(255,214,140,.5)'); s.addColorStop(1, 'rgba(255,190,120,0)'); g.fillStyle = s; g.fillRect(0, 0, W_, H_);
  for (let i = 0; i < 26; i++) { const x = r() * W_, y = H_ * (.08 + r() * .36), w = 60 + r() * 210; g.save(); g.translate(x, y); g.scale(1, .16); for (let k = 0; k < 9; k++) { const X = (r() - .5) * w * 2.6, Y = (r() - .5) * w * .5, R_ = w * (.4 + r() * .5), q = g.createRadialGradient(X, Y, 0, X, Y, R_); q.addColorStop(0, `rgba(255,${214 + r() * 20},${182 + r() * 24},.17)`); q.addColorStop(1, 'rgba(255,220,190,0)'); g.fillStyle = q; g.fillRect(X - R_, Y - R_, R_ * 2, R_ * 2); } g.restore(); }
  const ridge = (base, amp, f, seed_, top, bot, jag) => { const y = x => base - H_ * amp * (fbm(x / W_ * f + 3, seed_, 5) - .3) - (jag ? H_ * jag * Math.abs(noise2(x / W_ * f * 5, seed_, 8) - .5) : 0); g.beginPath(); g.moveTo(0, H_); for (let x = 0; x <= W_ + 4; x += 4) g.lineTo(x, y(x)); g.lineTo(W_, H_); g.fillStyle = G(base - H_ * amp, base + H_ * .2, [[0, top], [1, bot]]); g.fill(); return y; };
  ridge(hz, .34, 4, 1, '#8d8fae', '#f0bd92', .1); ridge(hz + H_ * .04, .22, 5, 9, '#6f7a92', '#dca886', .05); const m = ridge(hz + H_ * .1, .16, 4, 17, '#4f6a70', '#b89a78');
  // the castle on its hill
  const cx = W_ * .8, cy = m(cx) + 8, u = H_ * .0022, wall = '#3d4a5a', lit = '#ffd98a', tw = (x, w, h, roof) => { g.fillStyle = wall; g.fillRect(cx + (x - w / 2) * u, cy - h * u, w * u, h * u + 26); for (let k = 0; k < 5; k++) g.fillRect(cx + (x - w / 2 - 2 + k * (w + 4) / 4.6) * u, cy - (h + 6) * u, 4.5 * u, 7 * u); if (roof) { g.beginPath(); g.moveTo(cx + (x - w / 2 - 4) * u, cy - (h + 4) * u); g.lineTo(cx + x * u, cy - (h + 44) * u); g.lineTo(cx + (x + w / 2 + 4) * u, cy - (h + 4) * u); g.fillStyle = '#7a4a48'; g.fill(); } g.fillStyle = lit; for (let k = 0; k < 2; k++) g.fillRect(cx + (x - 1.6) * u, cy - (h - 14 - k * 24) * u, 3.4 * u, 7.5 * u); };
  tw(0, 110, 44); tw(-52, 24, 74, 1); tw(52, 24, 80, 1); tw(-14, 30, 104, 1); tw(22, 20, 126, 1);
  const pine = (x, y, h, k) => { g.fillStyle = k; for (let i = 0; i < 4; i++) { const t = i / 4, w = h * (.1 + t * .16); g.beginPath(); g.moveTo(x, y - h + t * h * .72); g.lineTo(x - w, y - h + t * h * .72 + h * .38); g.lineTo(x + w, y - h + t * h * .72 + h * .38); g.fill(); } };
  const n1 = ridge(hz + H_ * .18, .12, 3, 25, '#3b5a4c', '#7f8a62'); for (let i = 0; i < 90; i++) { const x = r() * W_; pine(x, n1(x) + 8, H_ * (.05 + r() * .06), ['#2c4a42', '#35564a', '#274239'][i % 3]); }
  // a hamlet with lit windows
  for (const [t, q] of [[.42, 1], [.5, .85], [.57, 1.1]]) { const x = W_ * t, y = n1(x) + H_ * .035, w = H_ * .062 * q; g.fillStyle = '#e0c9a0'; g.fillRect(x - w, y - w * .8, w * 2, w * .95); g.fillStyle = '#50382a'; for (const k of [-1, -.05, .9]) g.fillRect(x + k * w, y - w * .8, w * .1, w * .95); g.beginPath(); g.moveTo(x - w * 1.25, y - w * .75); g.lineTo(x - w * .5, y - w * 1.75); g.lineTo(x + w * .5, y - w * 1.75); g.lineTo(x + w * 1.25, y - w * .75); g.fillStyle = '#a8803c'; g.fill(); g.fillStyle = '#ffdf8e'; g.fillRect(x - w * .62, y - w * .55, w * .3, w * .32); g.fillRect(x + w * .35, y - w * .55, w * .3, w * .32); }
  const n2 = ridge(H_ * .93, .16, 2.2, 33, '#46602f', '#22361f'); for (let i = 0; i < 1300; i++) { const x = r() * W_, y = n2(x) + r() * r() * H_ * .22, h = H_ * (.012 + r() * .024); g.strokeStyle = ['#5f8238', '#7a9a44', '#3f5e2c', '#93ac52'][i % 4]; g.lineWidth = 1.4 + r() * 1.6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 3, y - h * .6, x + (r() - .3) * 12, y - h); g.stroke(); } for (let i = 0; i < 60; i++) { const x = r() * W_, y = n2(x) + r() * H_ * .1; g.fillStyle = ['#e8604a', '#fff2d0', '#f6c84a'][i % 3]; g.beginPath(); g.arc(x, y, 2.4 + r() * 2.2, 0, 7); g.fill(); }
  try { matIcon.lit.set(1, 0); const kn = (i, ry, sw) => { const k = knightModel(i, i ? 5 : 4, matIcon); scene.remove(k); k.traverse(o => o.layers.set(0)); k.userData.tool.add(new THREE.Mesh(itemGeo(sw), matIcon)); k.userData.tool.rotation.set(.75, 0, i ? .12 : -.12); k.userData.arms[1].rotation.x = -.85; k.userData.arms[0].rotation.x = -.3; const o = new THREE.Group(); o.add(k); k.rotation.y = ry; return shoot3([o], 420, 560, { c: new THREE.Vector3(0, 1.2, 0), r: 1.5 }); };
    const h = H_ * .62, w = h * .75, small = W_ < 900; for (const [i, x, k] of small ? [[0, .16, .62], [1, .84, .6]] : [[1, .235, .84], [0, .115, 1]]) { const y = Math.min(n2(W_ * x) + H_ * .045, H_ * .99); g.fillStyle = 'rgba(14,26,12,.42)'; g.beginPath(); g.ellipse(W_ * x, y - h * k * .055, w * k * .27, h * k * .028, 0, 0, 7); g.fill(); g.drawImage(kn(i, i ? .35 : .65, i ? 112 : 113), W_ * x - w * k / 2, y - h * k, w * k, h * k); } } catch (e) { console.warn('title knights', e); }
}
function begin(fresh, two) {
  initAudio(); if (AC && AC.state !== 'running') AC.resume();
  if (fresh) try { localStorage.removeItem(SKEY); } catch (e) { }
  $('title').hidden = true; $('loading').hidden = false; $('loadT').textContent = 'Forging the world…';
  setTimeout(() => { startWorld(fresh ? null : saved, two); state = 'loading'; $('loadT').textContent = 'Raising the land…'; }, 50);
}
$('title').addEventListener('pointerdown', () => { if (!started) startTitleMusic(); });
window.addEventListener('keydown', () => { if (!started && state === 'title') startTitleMusic(); });
$('bGo').onclick = () => begin(false, false);
$('bGo2').onclick = () => begin(false, true);
$('bNew').onclick = () => begin(true, false);
function spawnDog() { const x = CX - 3, z = CZ + 7, y = topY(x, z); spawnAnimal('dog', x + .5, y > 0 ? y : H0 + 1, z + .5); }
function boot(data) {
  saved = (data && (data.v === 3 || data.v === 2)) ? data : loadLocal();
  if (saved) { $('bGo').textContent = 'Continue'; $('bGo2').textContent = 'Continue, two knights'; $('bNew').hidden = false; }
  else { try { if (localStorage.getItem('ironvale-save-v1')) $('tnote').textContent = 'The village update needs a fresh world. Thy old one stays behind.'; } catch (e) { } }
  if (saved && saved.v === 2) $('tnote').textContent = 'Continue to carry thy world into the deep update. Thy villages and builds come with thee.';
  if (matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches) $('tnote').textContent = 'Ironvale needs a keyboard and mouse. Open it on thy PC.';
}
window.addEventListener('gamepadconnected', e => { if (started) msg(`Gamepad ready: ${String(e.gamepad.id).slice(0, 40)}`); });
drawTitle(); window.addEventListener('resize', () => { if (!$('title').hidden) drawTitle(); }); renderHP(); applyGfx();
const hotApi = window.claude && window.claude.hot;
if (hotApi && hotApi.snapshot) hotApi.snapshot(() => started ? makeSave() : (saved || {}));
if (hotApi && hotApi.ready) hotApi.ready(boot); else boot(hotApi && hotApi.data || {});
requestAnimationFrame(loop);
