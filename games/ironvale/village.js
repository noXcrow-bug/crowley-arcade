'use strict';
/* Ironvale — villages: banners, buildings, villagers and their work, happiness, blueprints, raids */
let villages = [], villagers = [], nextVid = 1;
const raid = { active: false, vil: null, left: 0, spawnT: 0, total: 0, night: -1 };
const vkey = (x, y, z) => x + ',' + y + ',' + z;
const pkey = s => s.split(',').map(Number);
function villageAt(x, z, pad) { return villages.find(v => Math.hypot(v.x + .5 - x, v.z + .5 - z) <= v.r + (pad || 0)); }
function stockAdd(v, id, n) { v.stock[id] = (v.stock[id] || 0) + n; if (v.stock[id] <= 0) delete v.stock[id]; }
const stockHas = (v, id, n) => (v.stock[id] || 0) >= n;

function foundVillage(x, y, z) {
  if (villages.some(v => Math.hypot(v.x - x, v.z - z) < 56)) { msg('Too close to another village. Raise it further away.'); return null; }
  const v = { id: Date.now() % 1e7 + villages.length, name: VNAMES[villages.length % VNAMES.length], x, y, z, r: 24, stock: { 107: 6, 6: 8 }, tier: 0, happy: 60, food: 1, safeHit: 0, trophies: [], blue: [], orders: [], scan: null, settleT: 8, lowDays: 0, coinT: 0 };
  villages.push(v); scanVillage(v); msg(`Thou raisest a banner. ${v.name} is founded!`); jingle('found'); return v;
}
function disband(v) { msg(`${v.name} is abandoned. Its folk wander away.`); for (const vl of villagers.filter(q => q.vid === v.id)) removeVillager(vl); villages.splice(villages.indexOf(v), 1); }

/* ---------- scanning buildings ---------- */
function hasRoof(x, y, z) { for (let k = 1; k <= 6; k++) { const id = get(x, y + k, z); if (id && OPQ[id]) return true; } return false; }
function nearBlock(x, y, z, ids, r) { for (let dy = -2; dy <= 2; dy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (ids.includes(get(x + dx, y + dy, z + dz))) return true; return false; }
function scanVillage(v) {
  const s = { beds: [], work: [], stores: 0, hall: null, lights: 0, deco: 0, walls: 0, castle: 0, tavern: false, throne: false, well: false };
  for (let y = Math.max(1, v.y - 10); y < Math.min(H, v.y + 16); y++) for (let z = v.z - v.r; z <= v.z + v.r; z++) for (let x = v.x - v.r; x <= v.x + v.r; x++) {
    if (x < 0 || z < 0 || x >= W || z >= D) continue; if ((x - v.x) * (x - v.x) + (z - v.z) * (z - v.z) > v.r * v.r) continue;
    const id = world[idx(x, y, z)]; if (!id) continue; const b = BL[id];
    if (b.lt && id !== 72) s.lights++; if (b.deco) s.deco++; if (b.wall || id === 4) s.walls++; if (id === 12) s.castle++; if (id === 99) s.well = true;
    if (!b.key) continue;
    const roof = !b.roof || hasRoof(x, y, z);
    if (b.key === 'bed') s.beds.push({ k: vkey(x, y, z), roof });
    else if (b.key === 'store') s.stores++;
    else if (b.key === 'hall') { if (roof) s.hall = vkey(x, y, z); }
    else if (b.key === 'throne') s.throne = true;
    else if (KEY_ROLE[b.key]) { const role = KEY_ROLE[b.key]; let ok = roof, why = roof ? '' : 'needs a roof';
      if (role === 'smith' && !nearBlock(x, y, z, [13, 75, 76], 4)) { ok = false; why = 'needs a forge nearby'; }
      if (role === 'innkeeper' && roof) s.tavern = true;
      s.work.push({ k: vkey(x, y, z), role, ok, why }); }
  }
  v.scan = s;
  const pop = villagers.filter(q => q.vid === v.id).length;
  // tier
  let t = 0; const roofed = s.beds.filter(b => b.roof).length;
  if (roofed >= 1) t = 1;
  if (t >= 1 && pop >= 5 && s.stores >= 1) t = 2;
  if (t >= 2 && pop >= 12 && s.tavern && v.trophies.includes(0)) t = 3;
  if (t >= 3 && pop >= 20 && s.walls >= 120 && v.trophies.includes(1)) t = 4;
  if (t >= 4 && s.castle >= 300 && v.trophies.includes(2)) t = 5;
  if (t > v.tier && v.tier > 0) { msg(`${v.name} grows into a ${TIERS[t]}!`); jingle('tier'); }
  v.tier = t;
  // job assignment: drop jobs whose workplace vanished, then fill free ones
  const folk = villagers.filter(q => q.vid === v.id);
  for (const q of folk) { if (q.job && !s.work.some(w => w.k === q.job)) setRole(q, 'settler', null); }
  for (const w of s.work) { const unlocked = ROLES[w.role].tier <= Math.max(1, v.tier); w.locked = !unlocked; if (!w.ok || !unlocked) continue;
    if (folk.some(q => q.job === w.k)) continue; const idle = folk.find(q => q.role === 'settler' && !q.knocked); if (idle) { setRole(idle, w.role, w.k); msg(`${idle.name} becomes ${v.name}'s ${ROLES[w.role].n.toLowerCase()}.`); } }
  // homes
  const beds = s.beds.filter(b => b.roof).map(b => b.k);
  for (const q of folk) if (q.home && !beds.includes(q.home)) q.home = null;
  for (const q of folk) if (!q.home) { const free = beds.find(b => !folk.some(o => o.home === b)); if (free) q.home = free; }
  computeHappy(v);
}
function computeHappy(v) {
  const s = v.scan, folk = villagers.filter(q => q.vid === v.id), n = folk.length;
  const roofed = s.beds.filter(b => b.roof).length;
  v.homes = n ? Math.min(1, roofed / n) : 1;
  const guards = folk.some(q => q.role === 'guard'), archers = folk.some(q => q.role === 'archer');
  v.safe = clamp(.3 + Math.min(.25, s.lights / 24) + (guards ? .15 : 0) + (archers ? .1 : 0) + (s.walls >= 120 ? .2 : 0) - Math.min(.4, v.safeHit * .05), 0, 1);
  const bard = folk.some(q => q.role === 'bard');
  v.joy = clamp(.2 + (v.reqJoy || 0) + (s.tavern ? .3 : 0) + (bard ? .15 : 0) + Math.min(.25, s.deco / 40) + (festival() ? .3 : 0) + (s.throne ? .1 : 0) + (s.well ? .1 : 0), 0, 1);
  v.happy = Math.round(100 * clamp(.35 * v.food + .25 * v.homes + .2 * v.safe + .2 * v.joy, 0, 1));
}
const festival = () => started && dayN % 7 === 0;
function nextTierHint(v) {
  const s = v.scan || { beds: [], stores: 0 }, pop = villagers.filter(q => q.vid === v.id).length, need = [];
  const t = v.tier;
  if (t < 1) need.push('a bed with a roof over it');
  else if (t < 2) { if (pop < 5) need.push(`${5 - pop} more villagers`); if (!s.stores) need.push('a storehouse chest'); }
  else if (t < 3) { if (pop < 12) need.push(`${12 - pop} more villagers`); if (!s.tavern) need.push('a tavern (ale barrel under a roof)'); if (!v.trophies.includes(0)) need.push("Grimhorn's trophy hung in the hall"); }
  else if (t < 4) { if (pop < 20) need.push(`${20 - pop} more villagers`); if (s.walls < 120) need.push(`${120 - s.walls} more wall blocks of stone`); if (!v.trophies.includes(1)) need.push("the Wight's trophy"); }
  else if (t < 5) { if (s.castle < 300) need.push(`${300 - s.castle} more castle stone`); if (!v.trophies.includes(2)) need.push("the Wyrm's trophy"); }
  return need;
}

/* ---------- villagers ---------- */
const SKINS = [0xf0c8a0, 0xd8a878, 0xb07850, 0x8a5a3a, 0xf4d8c0], HAIRS = [0x3a2414, 0x6a4020, 0xc89040, 0x1a1414, 0xa04020, 0xd8d0c0];
function makeVillager(v, d) {
  d = d || {};
  const vl = { id: d.id || (nextVid++), name: d.name || NAMES[Math.floor(Math.random() * NAMES.length)], role: d.role || 'settler', job: d.job || null, home: d.home || null, vid: v.id,
    pos: new THREE.Vector3(d.pos ? d.pos[0] : v.x + .5, d.pos ? d.pos[1] : v.y + 1, d.pos ? d.pos[2] : v.z + .5), vel: new THREE.Vector3(), w: .5, h: 1.75, mob: false,
    hp: 10, knocked: 0, tt: 0, act: null, target: null, walk: 0, stuck: 0, lastP: new THREE.Vector3(), wanderT: 0, inside: false, cd: 0,
    skin: d.skin != null ? d.skin : SKINS[Math.floor(Math.random() * SKINS.length)], hair: d.hair != null ? d.hair : HAIRS[Math.floor(Math.random() * HAIRS.length)] };
  villagerModel(vl); villagers.push(vl); return vl;
}
function removeVillager(vl) { scene.remove(vl.g); villagers.splice(villagers.indexOf(vl), 1); }
function setRole(vl, role, job) { vl.role = role; vl.job = job; scene.remove(vl.g); villagerModel(vl); vl.act = null; }
function hurtVillager(vl, n) {
  if (vl.knocked) return; vl.hp -= n; puff(vl.pos.x, vl.pos.y + 1, vl.pos.z, 0xc04040, 4); sfxAt('hurt', vl.pos);
  if (vl.hp <= 0) { const v = villages.find(q => q.id === vl.vid); const heal = v && v.scan && v.scan.work.some(w => w.role === 'healer' && villagers.some(o => o.job === w.k));
    vl.knocked = (heal ? 18 : 45) * (v && v.trophies.includes(2) ? .6 : 1); vl.hp = 0; msg(`${vl.name} is knocked down!`); if (v) v.safeHit += 2; }
}
/* ---------- villager pathfinding: A* over standable cells, so folk find doorways instead of walking into walls ---------- */
const canStand = (x, y, z) => y >= 1 && y < H - 2 && !isSolid(x, y, z, false) && !isSolid(x, y + 1, z, false) && (isSolid(x, y - 1, z, false) || get(x, y, z) === 56 || WAT[get(x, y - 1, z)] === 1) && !LAVA[get(x, y, z)] && !LAVA[get(x, y - 1, z)];
const clear2 = (x, y, z) => !isSolid(x, y, z, false) && !isSolid(x, y + 1, z, false);
const DIRS8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
function findPath(from, tx, ty, tz, near) {
  const sx = Math.floor(from.x), sz = Math.floor(from.z); let sy = Math.floor(from.y + .05);
  if (!canStand(sx, sy, sz)) { if (canStand(sx, sy + 1, sz)) sy++; else if (canStand(sx, sy - 1, sz)) sy--; else return null; }
  const gx = Math.floor(tx), gz = Math.floor(tz), reach = Math.max(1.1, (near || 1.4) - .15), key = (x, y, z) => (y * D + z) * W + x;
  const isGoal = (x, y, z) => Math.hypot(x + .5 - tx, z + .5 - tz) <= reach && Math.abs(y - ty) < 2.5;
  const g = new Map(), came = new Map(), heap = [], push = (f, n) => { heap.push([f, n]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } },
    pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const h = (x, z) => Math.hypot(x - gx, z - gz);
  const k0 = key(sx, sy, sz); g.set(k0, 0); push(h(sx, sz), [sx, sy, sz, k0]);
  let n = 0, best = null, bestH = Infinity;
  while (heap.length && n++ < 4000) {
    const [, [x, y, z, k]] = pop(), gk = g.get(k);
    if (isGoal(x, y, z)) { best = k; break; }
    const hh = h(x, z); if (hh < bestH) { bestH = hh; best = k; }
    for (const [dx, dz] of DIRS8) {
      const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= W || nz >= D) continue;
      if (dx && dz && !(clear2(x + dx, y, z) && clear2(x, y, z + dz))) continue; // no cutting corners through door frames
      let ny = null;
      if (canStand(nx, y, nz)) ny = y;
      else if (canStand(nx, y + 1, nz) && !isSolid(x, y + 2, z, false)) ny = y + 1;
      else if (clear2(nx, y, nz)) { for (let dy = 1; dy <= 3; dy++) { if (canStand(nx, y - dy, nz)) { ny = y - dy; break; } if (isSolid(nx, y - dy, nz, false)) break; } }
      if (ny === null) continue;
      const nk = key(nx, ny, nz), cost = gk + (dx && dz ? 1.414 : 1) + (ny > y ? .6 : 0) + (WAT[get(nx, ny, nz)] ? 2 : 0);
      if (cost < (g.has(nk) ? g.get(nk) : Infinity)) { g.set(nk, cost); came.set(nk, k); push(cost + h(nx, nz), [nx, ny, nz, nk]); }
    }
  }
  if (best == null || best === k0) return null;
  const path = []; for (let k = best; k !== undefined && k !== k0; k = came.get(k)) { const x = k % W, z = Math.floor(k / W) % D, y = Math.floor(k / (W * D)); path.push([x, y, z]); }
  return path.reverse();
}
function goTo(vl, tx, ty, tz, dt, near) {
  const dx = tx - vl.pos.x, dz = tz - vl.pos.z, d = Math.hypot(dx, dz);
  if (d < (near || 1.4) && Math.abs(ty - vl.pos.y) < 2.5) { vl.vel.x *= .5; vl.vel.z *= .5; vl.stuck = 0; return true; }
  const pk = Math.floor(tx) + ',' + Math.floor(ty) + ',' + Math.floor(tz);
  vl.pathT = (vl.pathT || 0) - dt;
  if (vl.pathKey !== pk || vl.pathT <= 0) { vl.pathKey = pk; vl.pathT = 4 + Math.random() * 2; vl.path = d > .5 ? findPath(vl.pos, tx, ty, tz, near) : null; vl.pi = 0; }
  let wx = tx, wy = vl.pos.y, wz = tz;
  if (vl.path) { while (vl.pi < vl.path.length) { const n = vl.path[vl.pi]; if (Math.hypot(n[0] + .5 - vl.pos.x, n[2] + .5 - vl.pos.z) < .3 && Math.abs(n[1] - vl.pos.y) < 1.1) vl.pi++; else break; }
    if (vl.pi < vl.path.length) { const n = vl.path[vl.pi]; wx = n[0] + .5; wy = n[1]; wz = n[2] + .5; } else vl.path = null; }
  const ex = wx - vl.pos.x, ez = wz - vl.pos.z, e = Math.hypot(ex, ez) || .001, sp = 2.2, k = Math.min(1, dt * 8), s2 = vl.path ? Math.min(sp, e * 4 + .6) : sp;
  vl.vel.x += (ex / e * s2 - vl.vel.x) * k; vl.vel.z += (ez / e * s2 - vl.vel.z) * k;
  if (wy > vl.pos.y + .55 && vl.onGround && e < 1.4) vl.vel.y = 8; // hop up a step
  vl.stuck += dt; if (vl.stuck > 1.5) { if (vl.lastP.distanceTo(vl.pos) < .6) { vl.pathT = 0; if (vl.onGround) vl.vel.y = 8; if (vl.stuck > 9) { const ny = topY(tx, tz); vl.pos.set(tx + (Math.random() - .5), ny > 0 ? ny : ty + 1, tz + (Math.random() - .5)); vl.vel.set(0, 0, 0); vl.stuck = 0; vl.path = null; } } else { vl.stuck = 0; vl.lastP.copy(vl.pos); } }
  if (vl.stuck === 0 || vl.lastP.lengthSq() === 0) vl.lastP.copy(vl.pos);
  return false;
}
function updateVillagers(dt) {
  const phase = tDay < .04 || tDay > .53 ? 'night' : tDay > .44 ? 'evening' : 'day';
  for (const vl of villagers) {
    const v = villages.find(q => q.id === vl.vid); if (!v) continue;
    vl.cd = Math.max(0, vl.cd - dt);
    if (vl.knocked) { vl.knocked -= dt; vl.g.rotation.x = -Math.PI / 2; vl.g.position.set(vl.pos.x, vl.pos.y + .25, vl.pos.z); if (vl.knocked <= 0) { vl.knocked = 0; vl.hp = 10; vl.g.rotation.x = 0; msg(`${vl.name} is back on their feet.`); } continue; }
    if (vl.hp < 10) vl.hp = Math.min(10, vl.hp + dt * .1);
    const night = vl.role === 'guard' || vl.role === 'archer';
    vl.inside = false; let tgt = null, work = false, sleep = false;
    const home = vl.home ? pkey(vl.home) : null, job = vl.job ? pkey(vl.job) : null;
    const hide = raid.active && raid.vil === v && !night;
    if (hide || (phase === 'night' && !night)) { if (home) { tgt = [home[0] + .5, home[1], home[2] + .5]; sleep = true; } else tgt = [v.x + .5 + Math.sin(vl.id) * 2, v.y, v.z + .5 + Math.cos(vl.id) * 2]; }
    else if (phase === 'evening' && !night && vl.role !== 'bard') { const tav = v.scan && v.scan.work.find(w => w.role === 'innkeeper' && w.ok); const p = tav ? pkey(tav.k) : [v.x, v.y, v.z]; tgt = [p[0] + .5 + Math.sin(vl.id * 3) * 1.6, p[1], p[2] + .5 + Math.cos(vl.id * 3) * 1.6]; }
    else if (night && phase !== 'night' && !raid.active) { if (job) tgt = [job[0] + .5 + Math.sin(vl.id) * 1.5, job[1], job[2] + .5 + Math.cos(vl.id) * 1.5]; }
    else if (job) { work = true; }
    else { vl.wanderT -= dt; if (vl.wanderT <= 0 || !vl.wp) { vl.wanderT = 4 + Math.random() * 6; vl.wp = [v.x + .5 + (Math.random() - .5) * 16, v.y, v.z + .5 + (Math.random() - .5) * 16]; } tgt = vl.wp; }
    if (work) roleWork(vl, v, job, dt, phase);
    else if (tgt) { const at = goTo(vl, tgt[0], tgt[1], tgt[2], dt, sleep ? 1 : 1.6); if (at && sleep) vl.inside = true; }
    // physics + anim
    vl.vel.y = Math.max(-30, vl.vel.y - 26 * dt); moveBody(vl, dt); if (vl.hitWall && vl.onGround) vl.vel.y = 8;
    if (inLiquid(vl)) vl.vel.y = 3;
    if (vl.pos.y < -3) vl.pos.set(v.x + .5, v.y + 1, v.z + .5);
    const hs = Math.hypot(vl.vel.x, vl.vel.z); if (hs > .3) vl.g.rotation.y = Math.atan2(vl.vel.x, vl.vel.z);
    vl.walk += hs * dt * 3.2; vl.legs[0].rotation.x = Math.sin(vl.walk) * .7; vl.legs[1].rotation.x = -Math.sin(vl.walk) * .7;
    if (vl.act === 'swing') { vl.arms[1].rotation.x = -1.2 - Math.sin(time * 12) * .8; } else if (vl.act === 'play') { vl.arms[0].rotation.x = -1; vl.arms[1].rotation.x = -.8 - Math.sin(time * 10) * .3; } else { vl.arms[0].rotation.x = -Math.sin(vl.walk) * .5; vl.arms[1].rotation.x = Math.sin(vl.walk) * .5; }
    place(vl, vl.g, dt, vl.mats); vl.g.rotation.x = 0; if (vl.robe) { vl.legs[0].rotation.x *= .45; vl.legs[1].rotation.x *= .45; } if (vl.head) { vl.head.rotation.y = hs > .3 ? 0 : Math.sin(time * .5 + vl.id * 2) * .4; vl.head.rotation.x = Math.sin(time * 1.1 + vl.id) * .04; }
    if (vl.inside) { vl.g.rotation.x = -Math.PI / 2; vl.g.position.y += .6; }
  }
}

/* ---------- jobs ---------- */
function findNear(cx, cy, cz, r, ry, test) { let best = null, bd = 1e9; for (let y = cy - ry; y <= cy + ry; y++) for (let z = cz - r; z <= cz + r; z++) for (let x = cx - r; x <= cx + r; x++) { const id = get(x, y, z); if (!test(id, x, y, z)) continue; const d = (x - cx) ** 2 + (z - cz) ** 2 + (y - cy) ** 2 * 2; if (d < bd) { bd = d; best = [x, y, z]; } } return best; }
function enemyNear(p, r) { let best = null, bd = r; for (const m of mobs) { if (m.kind === 'dummy') continue; const d = m.pos.distanceTo(p); if (d < bd) { bd = d; best = m; } } return best; }
function roleWork(vl, v, job, dt, phase) {
  const [jx, jy, jz] = job, R = vl.role; vl.act = null;
  const atJob = () => goTo(vl, jx + .5 + (R === 'archer' ? 0 : .9), jy, jz + .5 + (R === 'archer' ? 0 : .9), dt, 1.7);
  if (R === 'farmer') {
    if (!vl.target) { vl.tt -= dt; if (vl.tt > 0) { atJob(); return; } vl.tt = 1.2;
      // the farmer only works soil the knights have tilled with a hoe near the hay bale; he never ploughs on his own
      let t = findNear(jx, jy, jz, 8, 3, id => BL[id] && BL[id].ripe); let what = 'harvest';
      if (!t) { t = findNear(jx, jy, jz, 8, 3, (id, x, y, z) => id === 16 && !get(x, y + 1, z)); what = 'plant'; }
      if (t) vl.target = { p: t, what, t: 0 };
      else { if (!findNear(jx, jy, jz, 8, 3, id => id === 16 || (BL[id] && BL[id].crop)) && time - (vl.soilMsg || -999) > 240) { vl.soilMsg = time; msg(`${vl.name} the farmer has no field. Till some grass with a hoe near the hay bale.`); } atJob(); }
      return; }
    const [x, y, z] = vl.target.p;
    if (goTo(vl, x + .5, y + 1, z + .5, dt, 1.5)) { vl.act = 'swing'; vl.target.t += dt; if (vl.target.t > 1.2) { const id = get(x, y, z);
      if (vl.target.what === 'harvest' && BL[id] && BL[id].ripe) { const c = BL[id].crop, bonus = v.trophies.includes(0) ? 1 : 0; if (c === 'w') { stockAdd(v, 107, 2 + bonus); setBlock(x, y, z, 17); } else if (c === 'c') { stockAdd(v, 108, 3 + bonus); setBlock(x, y, z, 20); } else { stockAdd(v, 109, 2 + bonus); setBlock(x, y, z, 22); } }
      else if (vl.target.what === 'plant' && id === 16 && !get(x, y + 1, z)) { const fl = v.stock[109] || 0, ca = v.stock[108] || 0; setBlock(x, y + 1, z, fl < 6 && (x + z) % 3 === 0 ? 22 : ca < 8 && (x + z) % 3 === 1 ? 20 : 17); }
      vl.target = null; } }
    return;
  }
  if (R === 'woodcutter') {
    if (!vl.target) { vl.tt -= dt; if (vl.tt > 0) { atJob(); return; } vl.tt = 3; vl.cycle = (vl.cycle || 0) + 1;
      // plant a sapling first when the woods are thin, or every third trip anyway
      const growing = countNear(jx, jy, jz, 12, 6, (id, x, y, z) => id === 24 || isTreeBase(x, y, z));
      if ((v.stock[24] || 0) > 0 && (growing < 10) && (growing < 4 || vl.cycle % 3 === 0)) { const p = plantSpot(jx, jy, jz); if (p) { vl.target = { p, t: 0, plant: true }; return; } }
      const t = findNear(jx, jy, jz, 14, 6, (id, x, y, z) => isTreeBase(x, y, z)); if (t) vl.target = { p: t, t: 0 }; else atJob(); return; }
    const [x, y, z] = vl.target.p;
    if (vl.target.plant) { if (goTo(vl, x + .5, y + 1, z + .5, dt, 1.4)) { vl.act = 'swing'; vl.target.t += dt; if (vl.target.t > 1) { if (!get(x, y + 1, z) && [1, 2, 57].includes(get(x, y, z)) && (v.stock[24] || 0) > 0) { setBlock(x, y + 1, z, 24); stockAdd(v, 24, -1); puff(x + .5, y + 1.3, z + .5, 0x6ab04a, 5, 1); } vl.target = null; } } return; }
    if (goTo(vl, x + .5, y, z + .5, dt, 1.6)) { vl.act = 'swing'; vl.target.t += dt; if (Math.floor(vl.target.t * 2) !== Math.floor((vl.target.t - dt) * 2)) sfxAt('thunk', vl.pos);
      if (vl.target.t > 3) { const lid = get(x, y, z); if (isTreeBase(x, y, z)) { const r = fellTree(x, y, z, true); if (r.logs) stockAdd(v, lid, r.logs); if (r.saps) stockAdd(v, 24, r.saps); } vl.target = null; } }
    return;
  }
  if (R === 'miner') {
    if (!atJob()) return; vl.act = 'swing'; vl.tt -= dt; if (vl.tt > 0) return; vl.tt = 4;
    for (let y = jy; y >= 3; y--) { let found = null; for (let z = jz - 2; z <= jz + 2 && !found; z++) for (let x = jx + 2; x <= jx + 6; x++) { const id = get(x, y, z); if (id && !WAT[id] && !LAVA[id] && id !== 15 && !NSL[id] && !BL[id].key && BL[id].hd < 10) { found = [x, y, z, id]; break; } }
      if (found) { const [x, yy, z, id] = found; setBlock(x, yy, z, 0); const dr = BL[id].dr; stockAdd(v, dr === 0 ? 2 : (dr || id), 1); sfxAt('break', vl.pos); puff(x + .5, yy + .5, z + .5, avgCol[BL[id].t[1]], 4); return; } }
    return;
  }
  if (R === 'smith') {
    if (!atJob()) return; vl.tt -= dt; if (vl.tt > 0) { vl.act = 'swing'; return; } vl.tt = 7;
    const blast = nearBlock(jx, jy, jz, [75, 76], 4), heart = nearBlock(jx, jy, jz, [76], 4);
    if (v.orders.length) { const o = v.orders.shift(); stockAdd(v, o.o, o.n); msg(`${vl.name} the smith finished thy ${nameOf(o.o)}. It waits in the storehouse.`); sfxAt('clang', vl.pos); return; }
    const S = v.stock; let did = false;
    if (stockHas(v, 10, 1) && stockHas(v, 100, 1)) { stockAdd(v, 10, -1); stockAdd(v, 100, -1); stockAdd(v, 101, 1); did = true; }
    else if (stockHas(v, 11, 1) && stockHas(v, 100, 1)) { stockAdd(v, 11, -1); stockAdd(v, 100, -1); stockAdd(v, 103, 1); did = true; }
    else if (blast && stockHas(v, 61, 2) && stockHas(v, 100, 1)) { stockAdd(v, 61, -2); stockAdd(v, 100, -1); stockAdd(v, 102, 1); did = true; }
    else if (blast && stockHas(v, 66, 1) && stockHas(v, 100, 2)) { stockAdd(v, 66, -1); stockAdd(v, 100, -2); stockAdd(v, 164, 1); did = true; }
    else if (heart && stockHas(v, 71, 1) && stockHas(v, 100, 2)) { stockAdd(v, 71, -1); stockAdd(v, 100, -2); stockAdd(v, 165, 1); did = true; }
    if (did) sfxAt('clang', vl.pos); return;
  }
  if (R === 'fletcher') { if (!atJob()) return; vl.tt -= dt; if (vl.tt > 0) return; vl.tt = 8;
    if ((v.stock[105] || 0) < 64 && stockHas(v, 6, 1) && stockHas(v, 4, 1)) { stockAdd(v, 6, -1); stockAdd(v, 4, -1); stockAdd(v, 105, 8); }
    else if ((v.stock[106] || 0) < 40 && stockHas(v, 6, 1) && stockHas(v, 101, 1)) { stockAdd(v, 6, -1); stockAdd(v, 101, -1); stockAdd(v, 106, 6); } return; }
  if (R === 'baker') { if (!atJob()) return; vl.tt -= dt; if (vl.tt > 0) return; vl.tt = 8;
    if (stockHas(v, 108, 2) && stockHas(v, 107, 2) && stockHas(v, 151, 1)) { stockAdd(v, 108, -2); stockAdd(v, 107, -2); stockAdd(v, 151, -1); stockAdd(v, 154, 1); }
    else if (stockHas(v, 107, 3)) { stockAdd(v, 107, -3); stockAdd(v, 150, 1); } return; }
  if (R === 'herder') {
    const herd = animals.filter(a => a.type !== 'dog' && !players.some(pl => pl.P.riding === a) && Math.hypot(a.pos.x - jx, a.pos.z - jz) < 12); herd.forEach(a => a.pen = new THREE.Vector3(jx + .5, jy, jz + .5));
    if (!vl.target) { vl.tt -= dt; if (vl.tt > 0) { atJob(); return; } vl.tt = 6; if (herd.length) vl.target = { a: herd[Math.floor(Math.random() * herd.length)], t: 0 }; else atJob(); return; }
    const a = vl.target.a; if (!animals.includes(a)) { vl.target = null; return; }
    if (goTo(vl, a.pos.x, a.pos.y, a.pos.z, dt, 1.6)) { vl.target.t += dt; vl.act = 'swing'; if (vl.target.t > 1.5) {
      if (!a.cd) { a.cd = 60; if (a.type === 'sheep') stockAdd(v, 55, 1); else if (a.type === 'cow') { stockAdd(v, 152, 1); if (Math.random() < .25) stockAdd(v, 153, 1); } else if (a.type === 'chicken') stockAdd(v, 151, 1); sfxAt('animal', a.pos); }
      if (herd.length < 10 && stockHas(v, 107, 2) && Math.random() < .3) { stockAdd(v, 107, -2); const b = spawnAnimal(a.type, a.pos.x + .5, a.pos.y + .2, a.pos.z); b.pen = a.pen; puff(a.pos.x, a.pos.y + 1, a.pos.z, 0xff80a0, 6); }
      vl.target = null; } }
    return;
  }
  if (R === 'mason') { masonWork(vl, v, job, dt); return; }
  if (R === 'guard') {
    if (phase === 'night' || raid.active) { const e = enemyNear(vl.pos, 16); if (e) { if (goTo(vl, e.pos.x, e.pos.y, e.pos.z, dt, 1.6) && !vl.cd) { vl.cd = .8; vl.act = 'swing'; damageMob(e, 3 + (v.trophies.includes(1) ? 3 : 0) + (v.stock[111] ? 2 : 0), new THREE.Vector3(e.pos.x - vl.pos.x, 0, e.pos.z - vl.pos.z).normalize(), 'v'); } return; }
      vl.wanderT -= dt; if (vl.wanderT <= 0 || !vl.wp) { vl.wanderT = 6; const a = Math.random() * 6.283; vl.wp = [v.x + .5 + Math.cos(a) * v.r * .6, v.y, v.z + .5 + Math.sin(a) * v.r * .6]; } goTo(vl, vl.wp[0], vl.wp[1], vl.wp[2], dt, 1.6); return; }
    atJob(); return;
  }
  if (R === 'archer') {
    atJob();
    if (phase === 'night' || raid.active) { const e = enemyNear(vl.pos, 26); if (e && !vl.cd) { const from = new THREE.Vector3(vl.pos.x, vl.pos.y + 1.5, vl.pos.z), to = new THREE.Vector3(e.pos.x, e.pos.y + e.h * .6, e.pos.z);
        if (los(from, to)) { const dir = to.clone().sub(from); dir.y += from.distanceTo(to) * .05; const has = stockHas(v, 105, 1); if (has) stockAdd(v, 105, -1); fire('arrow', from, dir, 30, has ? 4 : 2, 'v'); vl.cd = has ? 1.8 : 3.5; vl.act = 'swing'; sfxAt('bow', vl.pos); } } }
    return;
  }
  if (R === 'bard') { if (phase === 'evening' || festival()) { if (atJob()) vl.act = 'play'; } else atJob(); return; }
  atJob();
}
// a real tree: a log standing on the ground with leaves above it (so builders' log walls are left alone)
function isTreeBase(x, y, z) { const id = get(x, y, z); if (!BL[id] || !BL[id].log || (BL[get(x, y - 1, z)] && BL[get(x, y - 1, z)].log)) return false;
  let top = y; while (top < y + 12 && BL[get(x, top + 1, z)] && BL[get(x, top + 1, z)].log) top++;
  for (let dy = 0; dy <= 2; dy++) for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const b = BL[get(x + dx, top + dy, z + dz)]; if (b && b.leaf) return true; } return false; }
function countNear(x0, y0, z0, r, dy, f) { let n = 0; for (let y = y0 - dy; y <= y0 + dy; y++) for (let z = z0 - r; z <= z0 + r; z++) for (let x = x0 - r; x <= x0 + r; x++) if (f(get(x, y, z), x, y, z)) n++; return n; }
// open ground a few steps from the chopping block, with room for a tree to grow and nothing growing too close
function plantSpot(jx, jy, jz) {
  const spots = [];
  for (let z = jz - 10; z <= jz + 10; z++) for (let x = jx - 10; x <= jx + 10; x++) { const d = Math.hypot(x - jx, z - jz); if (d < 3 || d > 10) continue;
    for (let y = jy - 4; y <= jy + 4; y++) { const g = get(x, y, z); if (![1, 2, 57].includes(g)) continue; let clear = true; for (let k = 1; k <= 7 && clear; k++) if (get(x, y + k, z)) clear = false; if (!clear) continue;
      let crowd = false; for (let dz = -3; dz <= 3 && !crowd; dz++) for (let dx = -3; dx <= 3 && !crowd; dx++) for (let dy2 = -1; dy2 <= 3; dy2++) { const b = get(x + dx, y + dy2, z + dz); if (b === 24 || (BL[b] && BL[b].log) || b === 16 || DOOR[b] || b === 32) { crowd = true; break; } }
      if (!crowd) spots.push([x, y, z]); break; } }
  return spots.length ? spots[Math.floor(Math.random() * spots.length)] : null;
}
function fellTree(x, y, z, counts) {
  const logId = get(x, y, z), seen = new Set(), q = [[x, y, z]], list = []; if (!BL[logId] || !BL[logId].log) return counts ? { logs: 0, saps: 0 } : 0;
  while (q.length && list.length < 120) { const [a, b, c] = q.pop(), k = vkey(a, b, c); if (seen.has(k)) continue; seen.add(k); const id = get(a, b, c);
    if (BL[id] && (BL[id].log || BL[id].leaf)) { if (BL[id].leaf && Math.abs(a - x) + Math.abs(c - z) > 4) continue; list.push([a, b, c, id]); for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) if (b + dy >= y) q.push([a + dx, b + dy, c + dz]); } }
  let logs = 0; for (const [a, b, c, id] of list) { if (BL[id].log) logs++; world[idx(a, b, c)] = 0; mods.set(idx(a, b, c), 0); }
  relight(x, y + 2, z); for (const [a, , c] of list) markAround(a, c);
  puff(x + .5, y + 2, z + .5, 0x46802a, 12); sfxAt('break', { x, y, z });
  const g = get(x, y - 1, z); if (g === 1 || g === 2 || g === 57) setBlock(x, y, z, 24); // replant the stump
  const leaves = list.length - logs, saps = leaves ? 1 + (Math.random() < .4 ? 1 : 0) : 0;
  return counts ? { logs, saps } : logs;
}

/* ---------- blueprints ---------- */
function bpBox(list, x0, x1, y0, y1, z0, z1, id) { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) list.push([x, y, z, id]); }
function bpWalls(list, w, d, h, wall, corner) { const hw = w >> 1; for (let y = 0; y < h; y++) for (let z = 0; z < d; z++) for (let x = -hw; x <= hw; x++) { const edge = x === -hw || x === hw || z === 0 || z === d - 1; if (!edge) continue; const cor = (x === -hw || x === hw) && (z === 0 || z === d - 1); list.push([x, y, z, cor ? corner : wall]); } }
function bpSet(list, x, y, z, id) { const i = list.findIndex(b => b[0] === x && b[1] === y && b[2] === z); if (i >= 0) list[i][3] = id; else list.push([x, y, z, id]); }
const BPS = [
  { n: 'Cottage', d: 'A thatched home with a bed. One more villager.', make() { const L = []; bpWalls(L, 5, 5, 3, 28, 5); bpBox(L, -2, 2, 3, 3, 0, 4, 27); bpBox(L, -1, 1, 4, 4, 0, 4, 27); bpSet(L, 0, 0, 0, 31); bpSet(L, 0, 1, 0, 31); bpSet(L, -2, 1, 2, 26); bpSet(L, 2, 1, 2, 26); bpSet(L, 0, 1, 4, 26); L.push([-1, 0, 3, 32], [1, 0, 3, 51]); return L; } },
  { n: 'Workshop', d: 'Plaster walls and a slate roof, open at the front. Put a workstation inside.', make() { const L = []; bpWalls(L, 5, 5, 3, 29, 5); for (const x of [-1, 0, 1]) for (const y of [0, 1, 2]) bpSet(L, x, y, 0, 0); bpBox(L, -2, 2, 3, 3, 0, 4, 30); L.push([1, 0, 3, 51]); return L; } },
  { n: 'Farm plot', d: 'Fenced field of tilled soil with a hay bale. A farmer works it.', make() { const L = []; for (let z = 0; z <= 6; z++) for (let x = -3; x <= 3; x++) { if (x === -3 || x === 3 || z === 0 || z === 6) { if (!(x === 0 && z === 0)) L.push([x, 0, z, 50]); } else L.push([x, -1, z, 16]); } bpSet(L, -2, 0, 1, 36); bpSet(L, -2, -1, 1, 2); return L; } },
  { n: 'Storehouse', d: 'Plank hall with two storehouse chests.', make() { const L = []; bpWalls(L, 5, 5, 3, 6, 5); bpBox(L, -2, 2, 3, 3, 0, 4, 30); bpSet(L, 0, 0, 0, 31); bpSet(L, 0, 1, 0, 31); L.push([-1, 0, 3, 33], [1, 0, 3, 33], [0, 0, 3, 51]); return L; } },
  { n: 'Tavern', d: 'Timber hall with an ale barrel and a lute stand.', make() { const L = []; bpWalls(L, 7, 7, 4, 28, 5); bpBox(L, -3, 3, 4, 4, 0, 6, 30); bpBox(L, -2, 2, 5, 5, 0, 6, 30); bpBox(L, -1, 1, 6, 6, 0, 6, 30); bpSet(L, 0, 0, 0, 31); bpSet(L, 0, 1, 0, 31); for (const z of [2, 4]) { bpSet(L, -3, 1, z, 26); bpSet(L, 3, 1, z, 26); } L.push([2, 0, 5, 45], [-2, 0, 5, 46], [-2, 0, 1, 51], [2, 0, 1, 51]); return L; } },
  { n: 'Chapel', d: 'White plaster chapel with an altar for the healer.', make() { const L = []; bpWalls(L, 5, 7, 4, 29, 12); bpBox(L, -2, 2, 4, 4, 0, 6, 30); bpBox(L, -1, 1, 5, 5, 0, 6, 30); bpSet(L, 0, 0, 0, 31); bpSet(L, 0, 1, 0, 31); bpSet(L, 0, 2, 6, 26); L.push([0, 0, 5, 47], [-1, 0, 4, 14], [1, 0, 4, 14]); return L; } },
  { n: 'Wall section', d: 'Seven blocks of castle stone with crenels.', make() { const L = []; bpBox(L, -3, 3, 0, 2, 0, 0, 12); for (let x = -3; x <= 3; x += 2) L.push([x, 3, 0, 12]); return L; } },
  { n: 'Gatehouse', d: 'A stone arch with a door. Walls meet it on each side.', make() { const L = []; bpBox(L, -3, 3, 0, 5, 0, 1, 12); for (let x = -1; x <= 1; x++) for (let y = 0; y <= 2; y++) for (let z = 0; z <= 1; z++) bpSet(L, x, y, z, 0); bpSet(L, 0, 0, 1, 31); bpSet(L, 0, 1, 1, 31); for (let x = -3; x <= 3; x += 2) L.push([x, 6, 0, 12], [x, 6, 1, 12]); L.push([-2, 3, -1, 14], [2, 3, -1, 14]); return L; } },
  { n: 'Watchtower', d: 'Cobble tower with a ladder, a lookout and an arrow rack.', make() { const L = []; for (let y = 0; y <= 6; y++) for (let z = 0; z <= 2; z++) for (let x = -1; x <= 1; x++) { if (x === 0 && z === 1) L.push([x, y, z, 56]); else L.push([x, y, z, 4]); } bpSet(L, 0, 0, 0, 31); bpSet(L, 0, 1, 0, 31); bpBox(L, -2, 2, 7, 7, -1, 3, 6); bpSet(L, 0, 7, 1, 56); for (const [x, z] of [[-2, -1], [2, -1], [-2, 3], [2, 3], [0, -1], [0, 3], [-2, 1], [2, 1]]) L.push([x, 8, z, 50]); L.push([-1, 8, 2, 43], [1, 8, 2, 14]); return L; } },
  { n: 'Keep', d: 'A great castle-stone keep: two floors, a hall and battlements.', make() { const L = []; bpWalls(L, 9, 9, 8, 12, 12); bpBox(L, -4, 4, 4, 4, 0, 8, 6); bpBox(L, -4, 4, 8, 8, 0, 8, 12); for (let i = -4; i <= 4; i += 2) { L.push([i, 9, 0, 12], [i, 9, 8, 12], [-4, 9, i + 4, 12], [4, 9, i + 4, 12]); } bpSet(L, 0, 0, 0, 31); bpSet(L, 0, 1, 0, 31); for (let y = 0; y <= 4; y++) bpSet(L, 3, y, 7, 56); bpSet(L, 3, 4, 7, 56); for (const z of [3, 5]) { bpSet(L, -4, 2, z, 26); bpSet(L, 4, 2, z, 26); bpSet(L, -4, 6, z, 26); bpSet(L, 4, 6, z, 26); } L.push([0, 0, 6, 48], [-2, 0, 2, 14], [2, 0, 2, 14], [0, 5, 6, 74], [-2, 5, 3, 14], [2, 5, 3, 14]); return L; } }
];
let bpSel = 0;
const bpCache = {};
function bpBlocks(k, ox, oy, oz, yawA) {
  let ffx, ffz; if (Math.abs(Math.sin(yawA)) > Math.abs(Math.cos(yawA))) { ffx = Math.sign(-Math.sin(yawA)); ffz = 0; } else { ffx = 0; ffz = Math.sign(-Math.cos(yawA)); }
  const rx = -ffz, rz = ffx; // right vector
  const base = bpCache[k] || (bpCache[k] = BPS[k].make());
  return base.map(([x, y, z, id]) => [ox + x * rx + z * ffx, oy + y, oz + x * rz + z * ffz, id]).filter(b => b[1] > 0 && b[1] < H && b[0] >= 0 && b[2] >= 0 && b[0] < W && b[2] < D);
}
function allBlueprints() { return villages.flatMap(v => v.blue.map(bp => [bp, v])).concat(looseBlue.map(bp => [bp, null])); }
function blueprintAt(x, y, z) { // the blueprint whose footprint contains this block (or the block just above it)
  for (const [bp, v] of allBlueprints()) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const b of bp.blocks) { x0 = Math.min(x0, b[0]); x1 = Math.max(x1, b[0]); y0 = Math.min(y0, b[1]); y1 = Math.max(y1, b[1]); z0 = Math.min(z0, b[2]); z1 = Math.max(z1, b[2]); }
    if (x >= x0 && x <= x1 && z >= z0 && z <= z1 && y >= y0 - 2 && y <= y1 + 1) return [bp, v]; }
  return null;
}
function removeBlueprint(bp) { for (const v of villages) v.blue = v.blue.filter(q => q !== bp); looseBlue = looseBlue.filter(q => q !== bp); ghostDirty = true; }
function placeBlueprint(k, ox, oy, oz, yawA) {
  const v = villageAt(ox, oz);
  const blocks = bpBlocks(k, ox, oy, oz, yawA);
  if (!blocks.length || oy < 1) { msg('A blueprint cannot go there.'); return; }
  const bp = { n: BPS[k].n, blocks, vid: v ? v.id : null };
  if (v) v.blue.push(bp); else looseBlue.push(bp);
  ghostDirty = true; sfx('place'); msg(`Blueprint placed: ${BPS[k].n}.${v ? (villagers.some(q => q.vid === v.id && q.role === 'mason') ? ' The mason will build it.' : ' A mason can build it, or fill in the ghost blocks thyself.') : ' Fill in the ghost blocks thyself, or raise a village here so a mason can.'} Left-click it with the book to remove it.`);
}
let looseBlue = [], ghostDirty = true;
function pending(bp) { return bp.blocks.filter(([x, y, z, id]) => get(x, y, z) !== id); }
const MATFOR = { 16: 2 };
function craftFromStock(v, id) { const r = RC.find(r => r.o === id && (!r.st || r.st === 13 && v.scan && v.scan.work.some(w => w.role === 'smith' && w.ok)) && Object.entries(r.i).every(([k, c]) => stockHas(v, +k, c))); if (!r) return false; for (const [k, c] of Object.entries(r.i)) stockAdd(v, +k, -c); stockAdd(v, id, r.n); return true; }
function masonWork(vl, v, job, dt) {
  const [jx, jy, jz] = job;
  if (!vl.target) { vl.tt -= dt; if (vl.tt > 0) { goTo(vl, jx + 1.4, jy, jz + 1.4, dt, 1.7); return; } vl.tt = .4;
    v.missing = {};
    for (const bp of v.blue) { const pend = pending(bp).sort((a, b) => a[1] - b[1]); if (!pend.length) continue; const minY = pend[0][1];
      for (const p of pend) { if (p[1] > minY + 1) break; const cur = get(p[0], p[1], p[2]);
        if (p[3] === 0 || (cur && cur !== p[3] && !WAT[cur])) { vl.target = { p, clear: 1, t: 0 }; return; }
        const mat = MATFOR[p[3]] || p[3]; if (!stockHas(v, mat, 1)) craftFromStock(v, mat);
        if (stockHas(v, mat, 1)) { vl.target = { p, mat, t: 0 }; return; } v.missing[mat] = (v.missing[mat] || 0) + 1; } }
    goTo(vl, jx + 1.4, jy, jz + 1.4, dt, 1.7); return; }
  const [x, y, z, id] = vl.target.p;
  if (goTo(vl, x + .5, y, z + .5, dt, 3.2) || vl.target.t > 4) { vl.act = 'swing'; vl.target.t += dt; if (vl.target.t > .7) {
    const cur = get(x, y, z);
    if (vl.target.clear) { if (cur && !WAT[cur] && BL[cur].hd < 10) { setBlock(x, y, z, 0); const dr = BL[cur].dr; if (dr !== 0 && !PLN[cur]) stockAdd(v, dr || cur, 1); } }
    else if (cur !== id && stockHas(v, vl.target.mat, 1)) { if (WAT[cur]) setBlock(x, y, z, 0); stockAdd(v, vl.target.mat, -1); setBlock(x, y, z, id); sfxAt('place', vl.pos); }
    vl.target = null; ghostDirty = true; } }
  else vl.target.t += dt * .25;
}
const ghostMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(.94, .94, .94), new THREE.MeshBasicMaterial({ color: 0x9ad0ff, transparent: true, opacity: .22, depthWrite: false }), 4000);
ghostMesh.count = 0; ghostMesh.frustumCulled = false; scene.add(ghostMesh);
const previewMesh = [0, 1].map(i => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1.004, 1.004, 1.004), new THREE.MeshBasicMaterial({ color: 0x7dff8a, transparent: true, opacity: .32, depthWrite: false }), 600); m.count = 0; m.frustumCulled = false; m.layers.set(10 + i); scene.add(m); m.userData.key = ''; return m; });
function updatePreview(i, show, k, ox, oy, oz, yawA) {
  const m = previewMesh[i]; if (!show) { m.count = 0; m.userData.key = ''; return; }
  const card = Math.abs(Math.sin(yawA)) > Math.abs(Math.cos(yawA)) ? (Math.sin(yawA) > 0 ? 1 : 3) : (Math.cos(yawA) > 0 ? 0 : 2), key = [k, ox, oy, oz, card].join(',');
  if (key === m.userData.key) return; m.userData.key = key;
  const m4 = new THREE.Matrix4(); let n = 0; for (const [x, y, z, id] of bpBlocks(k, ox, oy, oz, yawA)) { if (!id || n >= 600) continue; m4.makeTranslation(x + .5, y + .5, z + .5); m.setMatrixAt(n++, m4); }
  m.count = n; m.instanceMatrix.needsUpdate = true;
}
function updateGhosts() {
  const m4 = new THREE.Matrix4(); let n = 0;
  const all = villages.flatMap(v => v.blue).concat(looseBlue);
  for (const bp of all) { if (!bp.blocks.length) continue; if (!players.some(pl => Math.hypot(bp.blocks[0][0] - pl.P.pos.x, bp.blocks[0][2] - pl.P.pos.z) < 70)) continue; for (const [x, y, z, id] of bp.blocks) { if (!id || get(x, y, z) === id || n >= 4000) continue; m4.makeTranslation(x + .5, y + .5, z + .5); ghostMesh.setMatrixAt(n++, m4); } }
  ghostMesh.count = n; ghostMesh.instanceMatrix.needsUpdate = true;
  for (const v of villages) v.blue = v.blue.filter(bp => { if (!pending(bp).length) { msg(`${bp.n} in ${v.name} is finished!`); sfx('level'); return false; } return true; });
  looseBlue = looseBlue.filter(bp => pending(bp).length);
}

/* ---------- daily life ---------- */
function villageDawn() {
  for (const v of villages) {
    const folk = villagers.filter(q => q.vid === v.id); let fed = 0;
    const order = [[154, 1], [150, 1], [108, 2], [152, 2], [151, 2], [107, 4]];
    for (const q of folk) { for (const [id, n] of order) if (stockHas(v, id, n)) { stockAdd(v, id, -n); fed++; break; } }
    v.food = folk.length ? fed / folk.length : 1; v.safeHit = 0; computeHappy(v);
    const coin = Math.round(folk.length * (v.happy / 100) * 2 * (v.trophies.includes(3) ? 1.25 : 1));
    if (coin > 0) { purse += coin; msg(`${v.name} pays a tithe of ${coin} coin.`); sfx('coin'); }
    if (v.food < .5 && folk.length) msg(`${v.name} went hungry. Send food to the storehouse or employ a farmer and baker.`);
    if (v.happy < 25 && folk.length > 1) { v.lowDays++; if (v.lowDays >= 2) { const q = folk[folk.length - 1]; msg(`${q.name} has left ${v.name}, unhappy.`); removeVillager(q); v.lowDays = 0; } } else v.lowDays = 0;
    if (festival()) msg(`Market day in ${v.name}! The bard plays and the merchant halves his prices.`);
  }
}
function updateVillages(dt) {
  for (const v of villages.slice()) {
    if (get(v.x, v.y, v.z) !== 49) { disband(v); continue; }
    v.scanT = (v.scanT || 0) - dt; if (v.scanT <= 0) { v.scanT = 4; scanVillage(v); }
    const folk = villagers.filter(q => q.vid === v.id), beds = v.scan ? v.scan.beds.filter(b => b.roof).length : 0;
    v.settleT -= dt * (v.trophies.includes(4) ? 2 : 1);
    if (v.settleT <= 0) { v.settleT = v.scan && v.scan.tavern ? 50 : 80; if (beds > folk.length && (v.happy >= 40 || folk.length < 2)) {
      const a = Math.random() * 6.283, x = v.x + Math.cos(a) * (v.r - 2), z = v.z + Math.sin(a) * (v.r - 2), y = topY(x, z);
      const vl = makeVillager(v, { pos: [x, y > 0 ? y : v.y + 1, z] }); msg(`${vl.name} the settler arrives in ${v.name}.`); scanVillage(v); } }
  }
  updateVillagers(dt);
  if (villages.length || looseBlue.length) { updateGhosts.t = (updateGhosts.t || 0) - dt; if (updateGhosts.t <= 0 || ghostDirty) { updateGhosts.t = 1; ghostDirty = false; updateGhosts(); } }
  // raids
  if (raid.active) {
    raid.spawnT -= dt;
    if (raid.left > 0 && raid.spawnT <= 0) { raid.spawnT = 1.6; raid.left--; const v = raid.vil, a = raid.ang + (Math.random() - .5) * 1.2, x = clamp(v.x + Math.cos(a) * (v.r + 10), 2, W - 3), z = clamp(v.z + Math.sin(a) * (v.r + 10), 2, D - 3), y = topY(x, z);
      if (y > 0) { const pool = RAID_POOL.slice(0, Math.min(RAID_POOL.length, 1 + bossesBeaten() * 2)).flat(); const kind = pool[Math.floor(Math.random() * pool.length)]; spawnMob(kind, x, y, z, { raid: 1, vil: v, f: BF[Math.min(4, bossesBeaten())] }); } }
    if (raid.left <= 0 && !mobs.some(m => m.raid)) { raid.active = false; msg(`The raid on ${raid.vil.name} is beaten back! The folk cheer.`); sfx('cheer'); raid.vil.safeHit = 0; purse += 5 + raid.total; }
  }
}
const RAID_POOL = [['ghoul'], ['ghoul', 'archer'], ['archer'], ['bogghoul', 'brute'], ['brute'], ['wolf'], ['wolf'], ['imp', 'embrute'], ['embrute']];
function bossesBeaten() { return lairs.filter(l => l.beaten).length; }
function maybeRaid() {
  if (!raidsOn || raid.active || raid.night === dayN) return; raid.night = dayN;
  if (dayN < 2 || (diff === 1 ? dayN % 5 !== 4 : dayN % 3 !== 2)) return;
  const v = villages.filter(q => villagers.filter(o => o.vid === q.id).length >= 3).sort((a, b) => Math.hypot(a.x - P.pos.x, a.z - P.pos.z) - Math.hypot(b.x - P.pos.x, b.z - P.pos.z))[0]; if (!v) return;
  const n = villagers.filter(o => o.vid === v.id).length;
  raid.active = true; raid.vil = v; raid.total = Math.max(2, Math.round(Math.min(18, 3 + Math.floor(n / 2) + bossesBeaten() * 2) * [0, .6, 1, 1.25][diff])); raid.left = raid.total; raid.spawnT = 3; raid.ang = Math.random() * 6.283;
  sfx('horn'); msg(`A horn sounds in the dark! ${raid.total} foes march on ${v.name}!`);
}
function endRaidAtDawn() { if (!raid.active) return; for (const m of mobs.slice()) if (m.raid) { puff(m.pos.x, m.pos.y + 1, m.pos.z, 0x444444, 8); removeMob(m); } raid.active = false; msg('Dawn breaks and the raiders flee.'); }
function onBlockChanged(x, y, z, old, id) {
  if (old === 49) { const v = villages.find(q => q.x === x && q.y === y && q.z === z); if (v) disband(v); }
  if (BL[old || 1] && BL[old || 1].key || BL[id || 1] && BL[id || 1].key) { const v = villageAt(x + .5, z + .5); if (v) v.scanT = Math.min(v.scanT || 0, .3); }
  ghostDirty = true;
  if (typeof mapPixel === 'function' && y >= colTop(x, z) - 1) mapPixel(x, z);
}
