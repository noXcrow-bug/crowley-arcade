'use strict';
/* Ironvale — gentle goals and companions: journal, villager requests, the pup, fishing, homestone,
   treasure maps, waypoints, minimap, difficulty and graphics settings */
const newStats = () => ({ mined: {}, placed: {}, crafted: {}, fish: 0, salmon: 0, deep: 999, under: 0, req: 0, dogs: 0, loot: { shaft: 0, ruin: 0, buried: 0 }, sold: 0, home: 0, wps: 0, hall: 0 });
let stats = newStats(), claimed = [], wps = [], diff = 2, gfx = 'fancy', notified = new Set();
const DIFFS = ['Peaceful', 'Gentle', 'Normal', 'Hard'];
const DMG_MUL = [.5, .5, 1, 1.4], SPAWN_MUL = [0, .5, 1, 1.4];
try { const g = localStorage.getItem('ironvale-gfx'); if (g === 'fancy' || g === 'smooth') gfx = g; else if (g === 'retro') gfx = 'smooth'; } catch (e) { }
const cnt = (o, ids) => ids.reduce((a, i) => a + (o[i] || 0), 0);
const DECO_IDS = [86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 52, 55, 14];
const topTier = () => Math.max(0, ...villages.map(v => v.tier));

/* ---------- the journal ---------- */
const GOALS = [
  { k: 'wood', c: 'Home and hearth', t: 'Timber!', d: 'Chop 10 logs.', p: () => [cnt(stats.mined, [5, 58, 79]), 10], rw: { coin: 5 } },
  { k: 'bed', c: 'Home and hearth', t: 'A place to rest', d: 'Place a bed.', p: () => [stats.placed[32] || 0, 1], rw: { coin: 5 } },
  { k: 'banner', c: 'Home and hearth', t: 'Raise a banner', d: 'Found a village with a Village banner.', p: () => [villages.length, 1], rw: { coin: 10, it: [[150, 4]] } },
  { k: 'fire', c: 'Home and hearth', t: 'Campfire', d: 'Make and place a campfire (2 logs, 1 coal).', p: () => [stats.placed[85] || 0, 1], rw: { it: [[188, 2]] } },
  { k: 'cozy', c: 'Home and hearth', t: 'A cosy home', d: 'Place 10 pieces of furniture or decoration.', p: () => [cnt(stats.placed, DECO_IDS), 10], rw: { coin: 10, it: [[91, 2]] } },
  { k: 'pup', c: 'Home and hearth', t: 'A loyal friend', d: 'Tame a pup by using a bone on it.', p: () => [stats.dogs, 1], rw: { coin: 10 } },
  { k: 'fish', c: 'Home and hearth', t: 'Gone fishing', d: 'Catch 5 fish with a fishing rod.', p: () => [stats.fish, 5], rw: { coin: 8 } },
  { k: 'cook', c: 'Home and hearth', t: 'Supper time', d: 'Cook 3 meals at a campfire or oven.', p: () => [cnt(stats.crafted, [188, 189, 193, 150, 154]), 3], rw: { coin: 6 } },
  { k: 'salmon', c: 'Home and hearth', t: 'Lucky catch', d: 'Land a golden salmon.', p: () => [stats.salmon, 1], rw: { coin: 15 } },
  { k: 'under', c: 'Into the deep', t: 'Into the dark', d: 'Go underground, into a cave or a tunnel.', p: () => [stats.under, 1], rw: { it: [[51, 6]] } },
  { k: 'torch', c: 'Into the deep', t: 'Light the way', d: 'Place 12 torches.', p: () => [stats.placed[51] || 0, 12], rw: { coin: 5 } },
  { k: 'mark', c: 'Into the deep', t: 'Mark the way', d: 'Set a waypoint with P (or on the map).', p: () => [stats.wps, 1], rw: { coin: 4 } },
  { k: 'coal', c: 'Into the deep', t: 'Coal miner', d: 'Mine 15 coal ore.', p: () => [stats.mined[9] || 0, 15], rw: { coin: 6 } },
  { k: 'glow', c: 'Into the deep', t: 'Glowcaps', d: 'Pick 6 glowing cave mushrooms.', p: () => [stats.mined[81] || 0, 6], rw: { it: [[193, 1]] } },
  { k: 'deep', c: 'Into the deep', t: 'Deep delver', d: 'Climb down to height 20 or lower (the minimap shows thy height).', p: () => [stats.deep <= 20 ? 1 : 0, 1], rw: { coin: 8 } },
  { k: 'crystal', c: 'Into the deep', t: 'Crystal caves', d: 'Gather 4 crystal shards from glowing purple crystals.', p: () => [stats.mined[82] || 0, 4], rw: { coin: 8 } },
  { k: 'shaft', c: 'Into the deep', t: 'Old workings', d: 'Open a chest in an old mineshaft.', p: () => [stats.loot.shaft, 1], rw: { it: [[195, 1]] } },
  { k: 'gem', c: 'Into the deep', t: 'Gem cutter', d: 'Mine a green gem (deep down; needs the antler pick).', p: () => [stats.mined[83] || 0, 1], rw: { coin: 10 } },
  { k: 'hall', c: 'Into the deep', t: 'The lost halls', d: 'Find one of the four lost halls. Look for mossy stairs going down.', p: () => [stats.hall, 1], rw: { coin: 20 } },
  { k: 'bottom', c: 'Into the deep', t: 'The glowing deep', d: 'Reach height 8, down where the lava glows.', p: () => [stats.deep <= 8 ? 1 : 0, 1], rw: { coin: 15 } },
  { k: 'buried', c: 'Into the deep', t: 'X marks the spot', d: 'Dig up buried treasure. A treasure map shows where.', p: () => [stats.loot.buried, 1], rw: { coin: 20 } },
  { k: 'req1', c: 'Lord of the land', t: 'A helping hand', d: 'Finish a villager\'s request (look for the gold mark).', p: () => [stats.req, 1], rw: { coin: 5 } },
  { k: 'req5', c: 'Lord of the land', t: 'Good neighbour', d: 'Finish 5 villager requests.', p: () => [stats.req, 5], rw: { coin: 25 } },
  { k: 'iron', c: 'Lord of the land', t: 'Iron in hand', d: 'Smelt 5 iron ingots at a forge.', p: () => [stats.crafted[101] || 0, 5], rw: { coin: 10 } },
  { k: 'grim', c: 'Lord of the land', t: 'The Stag King', d: 'Defeat Grimhorn.', p: () => [lairs[0] && lairs[0].beaten ? 1 : 0, 1], rw: { coin: 20 } },
  { k: 'hamlet', c: 'Lord of the land', t: 'A real hamlet', d: 'Grow a village into a Hamlet.', p: () => [topTier() >= 2 ? 1 : 0, 1], rw: { coin: 20 } },
  { k: 'trade', c: 'Lord of the land', t: 'Merchant\'s friend', d: 'Sell 20 things at a market stall.', p: () => [stats.sold, 20], rw: { coin: 10 } },
  { k: 'wight', c: 'Lord of the land', t: 'The barrow\'s end', d: 'Defeat the Barrow Wight.', p: () => [lairs[1] && lairs[1].beaten ? 1 : 0, 1], rw: { coin: 30 } }
];
const goalDone = g => { const [a, b] = g.p(); return a >= b; };
const rwText = rw => [rw.coin ? rw.coin + ' coin' : '', ...(rw.it || []).map(([id, n]) => `${n} ${nameOf(id)}`)].filter(Boolean).join(', ');
function claimGoal(k) { const g = GOALS.find(q => q.k === k); if (!g || claimed.includes(k) || !goalDone(g)) return;
  claimed.push(k); if (g.rw.coin) purse += g.rw.coin; for (const [id, n] of g.rw.it || []) add(id, n); jingle('tier'); msg(`Journal: "${g.t}" claimed. ${rwText(g.rw)}!`); renderHot(); save(); }
function journalHTML() {
  const groups = {}; for (const g of GOALS) (groups[g.c] = groups[g.c] || []).push(g);
  const done = GOALS.filter(g => claimed.includes(g.k)).length;
  return `<p class="hint">Small goals for a knight's days, in any order. None is needed to win. ${done} of ${GOALS.length} claimed.</p>` + Object.entries(groups).map(([c, list]) => `<h3>${esc(c)}</h3><div class="rlist jl">` + list.map(g => {
    const [a, b] = g.p(), ok = a >= b, cl = claimed.includes(g.k);
    return `<div class="rc${ok ? '' : ' no'}"><span class="jk${cl ? ' cl' : ok ? ' ok' : ''}">${cl ? '✓' : ok ? '!' : '·'}</span><div><b class="rn">${esc(g.t)}</b><small>${esc(g.d)}${b > 1 ? ` (${Math.min(a, b)} of ${b})` : ''} · Reward: ${esc(rwText(g.rw))}</small></div>${cl ? '<span class="fg">Claimed</span>' : `<button class="bb" data-act="jclaim" data-k="${g.k}" ${ok ? '' : 'disabled'}>Claim</button>`}</div>`; }).join('') + '</div>').join('');
}
function checkGoals(quiet) { for (const g of GOALS) { if (notified.has(g.k) || claimed.includes(g.k)) continue; if (goalDone(g)) { notified.add(g.k); if (!quiet) { msg(`Journal: "${g.t}" done! Press J to claim thy reward.`); sfx('level'); } } } }

/* ---------- villager requests ---------- */
const REQS = [[107, 6], [108, 4], [5, 8], [4, 16], [55, 3], [100, 6], [150, 2], [187, 3], [188, 2], [81, 4], [52, 4], [151, 3], [51, 8], [153, 2], [6, 16], [8, 8], [191, 2], [101, 2], [192, 1]];
function newRequest(v) {
  const folk = villagers.filter(q => q.vid === v.id && !q.knocked); if (!folk.length) return;
  const pool = REQS.filter(([id]) => v.tier >= 2 || ![101, 192, 191].includes(id)), [id, n] = pool[Math.floor(Math.random() * pool.length)], q = folk[Math.floor(Math.random() * folk.length)];
  v.req = { by: q.id, name: q.name, id, n, coin: Math.max(4, Math.round((VAL[id] || 1) * n * 1.6) + 3), gift: Math.random() < .18 ? 195 : null, days: 3 };
  msg(`${q.name} of ${v.name} has a request. Look for the gold mark.`);
}
function reqQuote(r) { return `Could thou bring me ${r.n} ${nameOf(r.id)}? I would give ${r.coin} coin${r.gift ? ' and an old treasure map' : ''}.`; }
function fulfil(v) {
  const r = v.req; if (!r || (inv[r.id] || 0) < r.n) { sfx('deny'); return false; }
  take(r.id, r.n); purse += r.coin; if (r.gift) add(r.gift, 1); stats.req++; v.req = null; v.reqCD = 120; v.reqJoy = Math.min(.2, (v.reqJoy || 0) + .1); computeHappy(v);
  msg(`${r.name}: "Bless thee, ${titleName()}! Here is ${r.coin} coin${r.gift ? ' and a treasure map' : ''}."`); jingle('found'); renderHot(); save(); return true;
}
function requestsHTML(v) {
  const r = v.req; if (!r) return `<p>No one in ${esc(v.name)} needs anything just now. ${villagers.some(q => q.vid === v.id) ? 'Another request will come soon.' : 'Requests come once folk live here.'}</p>`;
  const have = inv[r.id] || 0, ok = have >= r.n;
  return `<div class="rc${ok ? '' : ' no'}"><img src="${iconFor(r.id)}" alt=""><div><b class="rn">${esc(r.name)} asks for ${r.n} ${esc(nameOf(r.id))}</b><small>Reward: ${r.coin} coin${r.gift ? ' and a treasure map' : ''} · thou hast ${have} · ${r.days} day${r.days === 1 ? '' : 's'} left</small></div><button class="bb" data-act="give" ${ok ? '' : 'disabled'}>Give</button></div>
    <p class="hint" style="margin-top:10px">Thou canst also hand things over by using the villager with the gold mark. Finished requests make a village happier.</p>`;
}
const bangGeo = new THREE.BoxGeometry(.16, .42, .16), bangDot = new THREE.BoxGeometry(.16, .14, .16), bangMat = new THREE.MeshBasicMaterial({ color: 0xffd040, fog: false });
function requestDawn() { for (const v of villages) { v.reqJoy = (v.reqJoy || 0) * .5; if (v.req) { v.req.days--; if (v.req.days <= 0) { msg(`${v.req.name} no longer needs the ${nameOf(v.req.id).toLowerCase()}.`); v.req = null; v.reqCD = 30; } } } }
function updateRequests(dt) {
  for (const v of villages) {
    if (!v.req) { v.reqCD = (v.reqCD == null ? 45 : v.reqCD) - dt; if (v.reqCD <= 0) { v.reqCD = 60; newRequest(v); } }
    const q = v.req && villagers.find(o => o.id === v.req.by);
    if (v.req && !q) { v.req = null; v.reqCD = 20; }
    if (q) { if (!v._bang) { const g = new THREE.Group(); const a = new THREE.Mesh(bangGeo, bangMat), b = new THREE.Mesh(bangDot, bangMat); a.position.y = .3; b.position.y = -.05; g.add(a, b); scene.add(g); v._bang = g; }
      v._bang.position.set(q.pos.x, q.pos.y + 2.55 + Math.sin(time * 3) * .08, q.pos.z); v._bang.rotation.y = time * 1.5; v._bang.visible = !q.inside && !q.knocked; }
    else if (v._bang) { scene.remove(v._bang); v._bang = null; }
  }
}

/* ---------- the pup ---------- */
const DOGNAMES = ['Biscuit', 'Shadow', 'Pepper', 'Bramble', 'Maple', 'Scout', 'Pip', 'Rex', 'Comet', 'Hazel'];
function tameDog(a) { a.tame = { owner: cp, name: DOGNAMES[Math.floor(Math.random() * DOGNAMES.length)], sit: false }; stats.dogs++; sfx('fanfare'); puff(a.pos.x, a.pos.y + .8, a.pos.z, 0xff80a0, 10); openPanel('dogname', a); }
function dogNameHTML(a) { return `<p class="hint">The pup wags its tail. It will follow thee, and nip at foes that come near. Use it to make it sit or follow.</p>
  <p><label>Name: <input id="dogIn" maxlength="14" value="${esc(a.tame.name)}" class="tin" style="width:220px"></label> <button class="bb" data-act="dogok">Done</button></p>
  <p>${DOGNAMES.map(n => `<button class="bb sm" data-act="dogpick" data-n="${n}">${n}</button>`).join(' ')}</p>`; }
function dogAI(a, dt) {
  const T = a.tame, own = players[T.owner] || players[0], O = own.P.pos; a.bite = (a.bite || 0) - dt;
  if (T.sit) return { tx: 0, tz: 0, sp: 0 };
  let foe = null, fd = 10; for (const m of mobs) { if (m.kind === 'dummy' || !m.E) continue; const d = m.pos.distanceTo(a.pos); if (d < fd && m.pos.distanceTo(O) < 14) { fd = d; foe = m; } }
  if (foe) { const dx = foe.pos.x - a.pos.x, dz = foe.pos.z - a.pos.z, d = Math.hypot(dx, dz) || .01;
    if (d < 1.5 + foe.w * .5 && a.bite <= 0) { a.bite = 1; damageMob(foe, 3, new THREE.Vector3(dx / d, 0, dz / d), 'v'); sfxAt('animal', a.pos); }
    return { tx: dx / d, tz: dz / d, sp: 5.6 }; }
  const dx = O.x - a.pos.x, dz = O.z - a.pos.z, d = Math.hypot(dx, dz) || .01;
  if (d > 24 || Math.abs(O.y - a.pos.y) > 10 && d > 4) { a.pos.set(O.x - Math.sin(own.yaw) * -1.5, O.y + .2, O.z - Math.cos(own.yaw) * -1.5); if (collides(a)) a.pos.copy(O); a.vel.set(0, 0, 0); return { tx: 0, tz: 0, sp: 0 }; }
  if (d > 3.2) return { tx: dx / d, tz: dz / d, sp: Math.min(6.5, d * 1.4) };
  return { tx: 0, tz: 0, sp: 0 };
}
function useDog(a) {
  if (!a.tame) { const id = held(); if (id === 160 || id === 187 || id === 188) { take(id, 1); tameDog(a); } else msg('A stray pup. It sniffs thy hand hopefully. A bone might win its heart.'); return; }
  a.tame.sit = !a.tame.sit; msg(a.tame.sit ? `${a.tame.name} sits and waits.` : `${a.tame.name} bounds after thee.`); sfx('animal');
}

/* ---------- fishing ---------- */
const bobGeo = new THREE.BoxGeometry(.18, .18, .18), bobTop = new THREE.BoxGeometry(.18, .06, .18);
function castRod() {
  const f = curPl.fish; if (f) { if (f.bite > 0) catchFish(); else { reel(); msg('Thou reelest in.'); } return; }
  const o = camera.position, d = dirV; let hit = null;
  for (let t = 1; t < 16; t += .3) { const x = Math.floor(o.x + d.x * t), y = Math.floor(o.y + d.y * t), z = Math.floor(o.z + d.z * t), id = get(x, y, z); if (WAT[id]) { hit = [x, y, z]; break; } if (id && OPQ[id]) break; }
  if (!hit) { msg('Cast the line into water.'); sfx('deny'); return; }
  let [x, y, z] = hit; while (WAT[get(x, y + 1, z)]) y++;
  const g = new THREE.Group(), a = new THREE.Mesh(bobGeo, lamC(0xc83030)), b = new THREE.Mesh(bobTop, lamC(0xffffff)); b.position.y = .12; g.add(a, b); g.position.set(x + .5, y + .9, z + .5); scene.add(g);
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3)); const line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xe8e8e8 })); line.frustumCulled = false; scene.add(line);
  curPl.fish = { x: x + .5, y: y + .9, z: z + .5, t: 3 + Math.random() * 7, bite: 0, g, line }; swing(true); sfx('bow'); puff(x + .5, y + 1, z + .5, 0xa0c8ff, 4, 2);
}
function reel() { const f = curPl.fish; if (!f) return; scene.remove(f.g); scene.remove(f.line); f.line.geometry.dispose(); curPl.fish = null; }
function catchFish() {
  const f = curPl.fish, r = Math.random(); let id = 187;
  if (r < .05) id = 195; else if (r < .1) id = 196; else if (r < .17) id = 197;
  if (id === 187 || id === 197) stats.fish++; if (id === 197) stats.salmon++;
  add(id, 1); puff(f.x, f.y, f.z, 0xa0c8ff, 8); sfx(id === 197 ? 'fanfare' : 'coin');
  msg(id === 195 ? 'Thou fishest up a soggy treasure map!' : id === 196 ? 'An old boot. Not much of a catch!' : id === 197 ? 'A golden salmon! What luck!' : 'Thou catchest a fish!');
  reel();
}
function updateFish(dt) {
  const f = curPl.fish; if (!f) return;
  if (dead || !IT[held()] || IT[held()].k !== 'rod' || Math.hypot(f.x - P.pos.x, f.z - P.pos.z) > 18) { reel(); return; }
  if (f.bite > 0) { f.bite -= dt; f.g.position.y = f.y - .16; if (f.bite <= 0) { f.t = 3 + Math.random() * 6; showNameText('It got away…'); } }
  else { f.t -= dt; f.g.position.y = f.y + Math.sin(time * 3) * .03; if (f.t <= 0) { f.bite = 1.4; puff(f.x, f.y, f.z, 0xffffff, 6, 2); sfxAt('splash', f.g.position); showNameText('A bite! Use the rod now!'); } }
  const r = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), p = camera.position.clone().addScaledVector(dirV, .9).addScaledVector(r, .35); p.y += .25;
  const a = f.line.geometry.attributes.position; a.setXYZ(0, p.x, p.y, p.z); a.setXYZ(1, f.g.position.x, f.g.position.y + .1, f.g.position.z); a.needsUpdate = true;
}

/* ---------- homestone and treasure maps ---------- */
function useHomestone() { if (curPl.homeT > 0) { curPl.homeT = 0; msg('The homestone falls quiet.'); return; } curPl.homeT = 2; msg('The homestone hums… hold still.'); sfx('ice'); }
function updateHome(dt) {
  if (!(curPl.homeT > 0)) return;
  if (dead || lastHit < .05) { curPl.homeT = 0; msg('The homestone\'s spell breaks.'); return; }
  curPl.homeT -= dt; hx('look').textContent = 'Going home…'; if (Math.random() < .3) puff(P.pos.x, P.pos.y + 1, P.pos.z, 0x9ad0ff, 1, 1);
  if (curPl.homeT <= 0) { if (P.riding) P.riding = null; puff(P.pos.x, P.pos.y + 1, P.pos.z, 0x9ad0ff, 12); P.pos.copy(spawnPt); P.vel.set(0, 0, 0); stats.home++; sfx('level'); msg('Home again.');
    for (const a of animals) if (a.tame && players[a.tame.owner] === curPl && !a.tame.sit) a.pos.set(spawnPt.x + 1, spawnPt.y + .2, spawnPt.z); }
}
function useTreasureMap() {
  const left = treasures.filter(t => !t.found && !t.shown && t.kind !== 'shaft');
  if (!left.length) { msg('The map is faded past reading. Every treasure it knew has been found.'); return; }
  left.sort((a, b) => Math.hypot(a.x - P.pos.x, a.z - P.pos.z) - Math.hypot(b.x - P.pos.x, b.z - P.pos.z));
  const t = left[0]; t.shown = true; take(195, 1); sfx('level');
  msg(t.kind === 'ruin' ? 'The map shows a lost hall, deep below the X. Look for mossy stairs nearby.' : 'The map shows an X. Treasure lies buried a few blocks under it.'); msg('The X is marked on thy compass, minimap and map.'); save();
}
function treasureOpened(k) { const t = treasures.find(q => q.k === k); if (!t || t.found) return; t.found = true; stats.loot[t.kind] = (stats.loot[t.kind] || 0) + 1; if (t.kind === 'ruin') stats.hall = 1; jingle('found'); msg(t.kind === 'buried' ? 'Buried treasure!' : t.kind === 'ruin' ? 'The treasure of a lost hall!' : 'An old miner\'s chest!'); }

/* ---------- waypoints ---------- */
function addWaypoint() {
  if (wps.length >= 12) { msg('Twelve marks at most. Remove one on the map (N).'); sfx('deny'); return; }
  const ty = topY(P.pos.x, P.pos.z), deep = ty > 0 && P.pos.y < ty - 4;
  const w = { x: Math.floor(P.pos.x), y: Math.floor(P.pos.y), z: Math.floor(P.pos.z), n: `${deep ? 'Deep mark' : 'Mark'} ${wps.length + 1}` };
  wps.push(w); stats.wps++; sfx('place'); msg(`Waypoint "${w.n}" set. It shows on the compass and minimap in purple.`);
}
function mapExtrasHTML() {
  return `<h3>Waypoints</h3><p class="hint">Press P to mark where thou standest. Marks show on the compass and minimap in purple. Red X: treasure from a treasure map.</p><p><button class="bb sm" data-act="wpadd">Mark this spot</button></p>
    ${wps.length ? `<ul>${wps.map((w, i) => `<li>${esc(w.n)} · ${Math.round(Math.hypot(w.x - P.pos.x, w.z - P.pos.z))} blocks away, height ${w.y} <button class="bb sm" data-act="wpdel" data-i="${i}">Remove</button></li>`).join('')}</ul>` : ''}`;
}

/* ---------- minimap ---------- */
let mapCanvas = null;
function mapCol(x, z) { const y = colTop(x, z), id = world[idx(x, y, z)], up = world[idx(x, Math.min(H - 1, y + 1), z)]; let col = avgCol[BL[id] ? BL[id].t[0] : 2];
  if (WAT[up] || WAT[id]) col = 0x3a6ac8; if (LAVA[up] || LAVA[id]) col = 0xf06020; const sh = .55 + ((y - OFF + 8) / 72) * .7; return [Math.min(255, (col >> 16 & 255) * sh), Math.min(255, (col >> 8 & 255) * sh), Math.min(255, (col & 255) * sh)]; }
function mapPixel(x, z) { if (!mapImg || x < 0 || z < 0 || x >= W || z >= D) return; const c = mapCol(x, z), p = (z * 256 + x) * 4; mapImg.data[p] = c[0]; mapImg.data[p + 1] = c[1]; mapImg.data[p + 2] = c[2];
  if (mapCanvas) { const g = mapCanvas.getContext('2d'), im = g.createImageData(1, 1); im.data[0] = c[0]; im.data[1] = c[1]; im.data[2] = c[2]; im.data[3] = 255; g.putImageData(im, x, z); } }
function drawMini(o) {
  const c = o.hud.mini; if (!c || !mapImg) return; if (!mapCanvas) { mapCanvas = document.createElement('canvas'); mapCanvas.width = mapCanvas.height = 256; mapCanvas.getContext('2d').putImageData(mapImg, 0, 0); }
  const g = c.getContext('2d'), R = 34, S = c.width / (R * 2), px = P.pos.x, pz = P.pos.z;
  g.imageSmoothingEnabled = true; g.fillStyle = '#1a222c'; g.fillRect(0, 0, c.width, c.height); g.drawImage(mapCanvas, px - R, pz - R, R * 2, R * 2, 0, 0, c.width, c.height);
  const ty = topY(px, pz), deep = ty > 0 && P.pos.y < ty - 3; if (deep) { g.fillStyle = 'rgba(10,8,20,.55)'; g.fillRect(0, 0, c.width, c.height); }
  const dot = (x, z, col, r) => { const sx = (x - px + R) * S, sz = (z - pz + R) * S; if (sx < -4 || sz < -4 || sx > c.width + 4 || sz > c.height + 4) return; g.beginPath(); g.arc(sx, sz, r + 2, 0, 7); g.fillStyle = '#1a140c'; g.fill(); g.beginPath(); g.arc(sx, sz, r, 0, 7); g.fillStyle = col; g.fill(); };
  for (const v of villages) dot(v.x, v.z, '#f0c850', 6);
  for (const w of wps) dot(w.x, w.z, '#d080ff', 4);
  for (const t of treasures) if (t.shown && !t.found) { const sx = (t.x - px + R) * S, sz = (t.z - pz + R) * S; g.strokeStyle = '#ff3020'; g.lineWidth = 2; g.beginPath(); g.moveTo(sx - 4, sz - 4); g.lineTo(sx + 4, sz + 4); g.moveTo(sx + 4, sz - 4); g.lineTo(sx - 4, sz + 4); g.stroke(); }
  for (const l of lairs) if (l.found && !l.beaten) dot(l.x, l.z, '#ff5a40', 6);
  for (const a of animals) if (a.tame) dot(a.pos.x, a.pos.z, '#e8b070', 3.5);
  for (const pl of players) if (pl !== curPl) dot(pl.P.pos.x, pl.P.pos.z, pl.i ? '#ff9090' : '#ffffff', 5);
  g.save(); g.translate(c.width / 2, c.height / 2); g.rotate(-yaw); g.fillStyle = curPl.i ? '#ff9090' : '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 9); g.lineTo(0, 5); g.lineTo(-9, 9); g.closePath(); g.fill(); g.stroke(); g.restore();
  o.hud.minil.textContent = deep ? `Underground · height ${Math.floor(P.pos.y)}` : `${BIOMES[biomeAt(px, pz)].n} · height ${Math.floor(P.pos.y)}`;
}

/* ---------- settings ---------- */
function applyGfx() {
  const nice = gfx !== 'smooth'; if (renderer.shadowMap.enabled !== nice) { renderer.shadowMap.enabled = nice; for (const m of [matPaint, matTile, matLeaf, matWater]) m.needsUpdate = true; scene.traverse(o => { if (o.material && o.material.isShaderMaterial) o.material.needsUpdate = true; }); }
  try { localStorage.setItem('ironvale-gfx', gfx); } catch (e) { }
  const s = $('gfx'); if (s) s.value = gfx; autoK = 1; resize();
}
function setDiff(d) {
  diff = d; raidsOn = d > 0; const s = $('diff'); if (s) s.value = String(d);
  if (!raidsOn) { for (const m of mobs.slice()) if (m.kind !== 'dummy' && !(m.E && m.E.boss != null)) removeMob(m); raid.active = false; }
}

/* ---------- per-frame and periodic upkeep ---------- */
let lifeT = 0;
function updateLife(dt) {
  updateRequests(dt);
  lifeT -= dt; if (lifeT > 0) return; lifeT = 1;
  for (const t of treasures) if (t.hall && !t.hallSeen && players.some(pl => Math.hypot(pl.P.pos.x - t.hall.x, pl.P.pos.z - t.hall.z) < 7 && Math.abs(pl.P.pos.y - t.hall.y) < 5)) { t.hallSeen = true; if (!stats.hall) { stats.hall = 1; jingle('found'); msg('A lost hall! Its stones are older than any kingdom.'); } }
  checkGoals(false);
}

/* ---------- panel buttons ---------- */
onPanel('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
  if (a === 'jclaim') { claimGoal(b.dataset.k); renderPanel(); }
  else if (a === 'give') { fulfil(pnData); renderPanel(); }
  else if (a === 'dogpick') { const i = $('dogIn'); if (i) i.value = b.dataset.n; }
  else if (a === 'dogok') { const i = $('dogIn'), n = (i && i.value.trim()) || pnData.tame.name; pnData.tame.name = n.slice(0, 14); msg(`Welcome, ${pnData.tame.name}!`); closePanel(); save(); }
  else if (a === 'wpadd') { addWaypoint(); renderPanel(); }
  else if (a === 'wpdel') { wps.splice(+b.dataset.i, 1); renderPanel(); }
});
onPanel('keydown', e => { if (e.target.id === 'dogIn' && e.key === 'Enter') { const n = e.target.value.trim() || pnData.tame.name; pnData.tame.name = n.slice(0, 14); msg(`Welcome, ${pnData.tame.name}!`); closePanel(); save(); } });

/* ---------- migrating a save from the 64-high world ---------- */
function migrateV2(d) {
  const o = JSON.parse(JSON.stringify(d)), sh = a => a ? [a[0], a[1] + OFF, a[2]] : a, shk = k => { const p = pkey(k); return vkey(p[0], p[1] + OFF, p[2]); };
  o.mods = (d.mods || []).map(([i, id]) => { const x = i % 256, z = Math.floor(i / 256) % 256, y = Math.floor(i / 65536); return [idx(x, y + OFF, z), id]; });
  o.pos = sh(d.pos); o.sp = sh(d.sp); if (o.p2) { o.p2.pos = sh(o.p2.pos); o.p2.sp = sh(o.p2.sp); }
  o.villages = (d.villages || []).map(v => Object.assign({}, v, { y: v.y + OFF, blue: (v.blue || []).map(bp => Object.assign({}, bp, { blocks: bp.blocks.map(b => [b[0], b[1] + OFF, b[2], b[3]]) })) }));
  o.folk = (d.folk || []).map(q => Object.assign({}, q, { pos: sh(q.pos), job: q.job ? shk(q.job) : null, home: q.home ? shk(q.home) : null }));
  o.animals = (d.animals || []).map(a => Object.assign({}, a, { pos: sh(a.pos), pen: sh(a.pen) }));
  o.chests = {}; for (const k in d.chests || {}) o.chests[shk(k)] = d.chests[k];
  o.loose = (d.loose || []).map(bp => Object.assign({}, bp, { blocks: bp.blocks.map(b => [b[0], b[1] + OFF, b[2], b[3]]) }));
  const pr = o.villages.map(v => ({ x: v.x, z: v.z, r: (v.r || 24) + 8 })), grid = {};
  for (const [i] of d.mods || []) { const k = ((i % 256) >> 4) + ',' + ((Math.floor(i / 256) % 256) >> 4); grid[k] = (grid[k] || 0) + 1; }
  for (const k in grid) if (grid[k] >= 30) { const [gx, gz] = k.split(',').map(Number); pr.push({ x: gx * 16 + 8, z: gz * 16 + 8, r: 13, sq: 1 }); }
  o.prot = pr; o.v = 3; o.migrated = true; o.diff = d.raidsOn === false ? 0 : 2;
  return o;
}

/* ---------- chisel and bucket ---------- */
const NO_CHISEL = new Set([15, 13, 31, 32, 33, 34, 35, 48, 49, 53, 72, 74, 75, 76, 77, 78, 99]);
function useTool(k, h) {
  if (k === 'chisel') {
    if (!h) { msg('Use the chisel on a block to make it a slab or stairs.'); return; }
    const b = h.id; if (!OPQ[b] || NO_CHISEL.has(b) || BL[b].key || PROP[b]) { msg(`The ${BL[b].n.toLowerCase()} cannot be chiselled.`); sfx('deny'); return; }
    const cur = shape.get(idx(h.x, h.y, h.z)) || 0, ax = Math.abs(dirV.x) > Math.abs(dirV.z), f = ax ? (dirV.x > 0 ? 4 : 6) : (dirV.z > 0 ? 3 : 5);
    const nx = cur === 0 ? 1 : cur === 1 ? f : cur >= 3 ? 2 : 0;
    setShape(h.x, h.y, h.z, nx); sfx('clang'); swing(true);
    showNameText(['Full block', 'Slab', 'Upper slab', 'Stairs'][Math.min(3, nx)] + ' · use again to change'); return;
  }
  if (k === 'bucket') {
    if (h && h.id === 99) { take(199, 1); add(200, 1); sfx('splash'); msg('Thou drawest water from the well.'); return; }
    const o = camera.position; for (let t = .5; t < 5; t += .25) { const x = Math.floor(o.x + dirV.x * t), y = Math.floor(o.y + dirV.y * t), z = Math.floor(o.z + dirV.z * t), id = get(x, y, z);
      if (WAT[id]) { take(199, 1); add(200, 1); sfx('splash'); puff(x + .5, y + 1, z + .5, 0xa0c8ff, 4, 2); showNameText('Bucket of water'); return; } if (id && OPQ[id]) break; }
    msg('Dip the bucket in water or a well.'); return;
  }
  if (k === 'wbucket') {
    if (!h || !h.n) { msg('Pour the water against a block.'); return; }
    const x = h.x + h.n[0], y = h.y + h.n[1], z = h.z + h.n[2], cur = get(x, y, z);
    if (cur && !PLN[cur]) { sfx('deny'); return; }
    if (players.some(pl => Math.floor(pl.P.pos.x) === x && Math.floor(pl.P.pos.z) === z && Math.abs(pl.P.pos.y - y) < 1.5) && false) return;
    setBlock(x, y, z, 25); take(200, 1); add(199, 1); sfx('splash'); puff(x + .5, y + 1, z + .5, 0xa0c8ff, 6, 2); return;
  }
}

/* ---------- the next-step hint ---------- */
let hintOn = true; try { hintOn = localStorage.getItem('ironvale-hint') !== 'off'; } catch (e) { }
function toggleHint() { hintOn = !hintOn; try { localStorage.setItem('ironvale-hint', hintOn ? 'on' : 'off'); } catch (e) { } for (const pl of players) pl.hud.next.hidden = !hintOn; msg(hintOn ? 'Hints on (H to hide).' : 'Hints hidden. Press H to show them again.'); }
const OFFER_HOW = { 107: 'Farm wheat: hoe some grass, plant seeds (they drop from tall grass), and harvest when it turns gold.', 160: 'Ghouls drop bones. They come out at night and in dark caves.',
  161: 'Bog lilies grow beside the water in the Fenmarsh. Pick them.', 162: 'Frost crystals glow on the high slopes of the Frostpeaks.', 165: 'Mine sunstone in the Emberwaste with a moonsilver pick and smelt it at the heartfire forge (2 coal each).' };
// armour and swords in order, with the boss count that makes each one reachable
const ARM_LADDER = [[140, 0], [141, 1], [142, 1], [143, 2], [144, 2], [145, 3], [146, 4]], SWD_LADDER = [[110, 0], [111, 1], [112, 2], [113, 3], [114, 4]];
const REC_AP = [2, 4, 6, 8, 11], REC_DMG = [2, 4, 7, 10, 10];
const PICK_TIER = () => Math.max(1, ...[130, 131, 132, 133, 134].filter(i => inv[i]).map(i => IT[i].tier));
const haveN = (id, n) => (inv[id] || 0) >= (n || 1);
function missingText(r) { return Object.entries(r.i).filter(([id, c]) => (inv[id] || 0) < c).map(([id, c]) => `${c - (inv[id] || 0)} ${nameOf(+id).toLowerCase()}`).join(', '); }
function craftStep(id, why) {
  const r = RC.find(q => q.o === id); if (!r) return null; const miss = missingText(r), st = r.st ? ` at a ${STN[r.st]}` : '';
  if (!miss) return { t: `Craft ${IT[id] ? IT[id].n : BL[id].n}${st} (C)`, d: why };
  return { t: `Make ${IT[id] ? IT[id].n.toLowerCase() : BL[id].n.toLowerCase()}`, d: `${why} Still needed: ${miss}${st ? '; craft it' + st : ''}.` };
}
function nextStep() {
  const k = bossesBeaten(), ap = armour ? IT[armour].ap : 0;
  if (hunger <= 6 && Object.keys(inv).some(i => IT[i] && IT[i].food)) return { t: 'Eat something', d: 'Thy belly is rumbling. Hold some food and right-click.' };
  if (hunger <= 6) return { t: 'Find food', d: 'Catch a fish, bake bread from wheat, or take eggs and milk from chickens and cows.' };
  if (!lairs[0].found) return { t: 'Read the runestone by the old tower', d: 'Right-click the carved stone beside the tower. It tells thee where the first boss waits.' };
  if (isNight && !villages.length && dayN <= 2) return { t: 'Survive the night', d: 'Stay in the tower or by torchlight. Ghouls come out in the dark. Use a bed to sleep through it.' };
  if (!villages.length) return haveN(49) ? { t: 'Found a village', d: 'Place thy Village banner on open land. Then put a bed under a roof inside its border, and a settler will come.' } : craftStep(49, 'A village starts with a banner.');
  const v = villages.slice().sort((a, b) => Math.hypot(a.x - P.pos.x, a.z - P.pos.z) - Math.hypot(b.x - P.pos.x, b.z - P.pos.z))[0], folk = villagers.filter(q => q.vid === v.id);
  if (!v.scan || !v.scan.beds.some(b => b.roof)) return { t: `Put a bed under a roof in ${v.name}`, d: 'Build a little house inside the banner\'s border with a bed in it. Settlers need a roof to sleep under.' };
  if (folk.length && v.scan.work.filter(w => w.ok).length === 0) return { t: `Give ${v.name}'s folk work`, d: 'Place a hay bale (farmer) or a chopping block (woodcutter) inside the village. Hay bales come from 6 wheat.' };
  const ready = GOALS.find(g => !claimed.includes(g.k) && goalDone(g)); if (ready) return { t: `Claim "${ready.t}" in thy journal (J)`, d: `Reward: ${rwText(ready.rw)}.` };
  const pup = animals.find(a => a.type === 'dog' && !a.tame); if (pup && !animals.some(a => a.tame) && dayN <= 8) return { t: 'Tame the stray pup', d: 'It waits near the old tower. Use a bone or a fish on it. Ghouls drop bones.' };
  if (v.req && haveN(v.req.id, v.req.n)) return { t: `Bring ${v.req.name} the ${nameOf(v.req.id).toLowerCase()}`, d: `Thou hast what ${v.req.name} of ${v.name} asked for. Use the villager with the gold mark.` };
  // what the last boss unlocked
  if (k >= 1 && PICK_TIER() < 2) return craftStep(134, 'Grimhorn\'s antler makes a pick that mines iron, gold and gems.');
  if (k >= 2 && !stats.placed[75] && !haveN(75)) return craftStep(75, 'The blast forge makes steel from Fenmarsh bog iron.');
  if (k >= 3 && !haveN(175)) return craftStep(175, 'The wyrmhide cloak keeps out the Frostpeaks\' cold.');
  if (k >= 4 && !stats.placed[76] && !haveN(76)) return craftStep(76, 'The heartfire forge smelts sunstone into sunsteel.');
  if (k >= 4 && !haveN(176)) return craftStep(176, 'The drakescale ward keeps out the Emberwaste\'s heat.');
  if (k >= 5) return { t: 'Ironvale is free!', d: 'Grow a castle town, finish the journal, hunt treasure in the deep, and name every pup.' };
  // gear for the next boss
  const B = BOSSES[k], bn = k === 1 ? 'the Wight' : k === 4 ? 'the Ember King' : B.short;
  if (ap < REC_AP[k]) { const nxt = ARM_LADDER.find(([id, need]) => need <= k && IT[id].ap > ap); if (nxt) return craftStep(nxt[0], `Better armour before facing ${bn}.`); }
  const swd = Math.max(0, ...SWD_LADDER.map(([i]) => i).filter(i => inv[i]).map(i => IT[i].dmg));
  if (swd < REC_DMG[k]) { const nxt = SWD_LADDER.find(([id, need]) => need <= k && IT[id].dmg > swd); if (nxt) return craftStep(nxt[0], `A stronger blade before facing ${bn}.`); }
  const [oid, on] = Object.entries(B.offer)[0];
  if (!haveN(+oid, on)) return { t: `Gather ${on} ${nameOf(+oid).toLowerCase()} for ${bn}`, d: `The summoning stone needs this offering. ${OFFER_HOW[oid] || ''}` };
  const L = lairs[k], d = Math.round(Math.hypot(L.x - P.pos.x, L.z - P.pos.z));
  return { t: `Face ${B.n}`, d: `The lair is marked on thy compass and map, ${d} blocks away. Place the offering on the summoning stone. Bring food and arrows.` };
}
function updateHint(o) {
  const n = o.hud.next; if (!n) return; n.hidden = !hintOn; if (!hintOn) return;
  let s = null; try { s = nextStep(); } catch (e) { s = null; } if (!s) { n.hidden = true; return; }
  if (o.hud.nextT.textContent !== s.t) { o.hud.nextT.textContent = s.t; o.hud.nextD.textContent = s.d; n.classList.remove('calm'); clearTimeout(n._t); n._t = setTimeout(() => n.classList.add('calm'), 14000); }
}

/* ---------- the guide ---------- */
const GUIDE_TABS = ['Start', 'Progress', 'Villages', 'Underground', 'Life', 'Keys'];
const ic = (id, n) => `<span class="gi"><img src="${iconFor(id)}" alt="">${n ? n + ' ' : ''}${esc(nameOf(id))}</span>`;
function guideHTML(tab) {
  const S = (h, p) => `<h3>${h}</h3><p>${p}</p>`;
  let tip = ''; try { const s = nextStep(); if (s) tip = `<div class="gnext"><b>Next step:</b> ${esc(s.t)}. <span>${esc(s.d)}</span></div>`; } catch (e) { }
  if (tab === 'Start') return tip + S('The goal', 'Ironvale is under the shadow of five bosses, one in each land. Build villages, grow them into towns, and defeat each boss in turn. Every boss drops the key to the next metal, so thy gear grows with thy deeds.') +
    S('Thy first day', `1. Read the runestone by the old tower (right-click it).<br>2. Chop trees for logs (left-click and hold) and make planks (C).<br>3. Place thy Village banner on open land, and build a small house with a bed under its roof. A settler comes to live there.<br>4. Before night, light some torches. Ghouls come out in the dark.<br>5. Tame the stray pup by the tower with a bone or a fish.`) +
    S('Thy pack', 'Press E (or Tab) to open thy pack. Drag things onto the belt, or point at one and press 1–9. Right-click to wear armour, eat food or hang a thing on the belt. Right-click a belt slot to lock it, so it keeps its place even when empty. Crafting shows what thou canst make now; chests within 6 blocks count too. Search, make several at once, or Pin a recipe to keep its shopping list on screen. Picking things up only fills the belt with tools, weapons, food and torches.') +
    S('Hints', 'The <b>Next step</b> box in the top-left corner always suggests something to do. Press H to hide or show it. The journal (J) holds small goals with rewards.') +
    S('Staying alive', 'Thy shields are health; the drumsticks are hunger. Eat to stay full: a full belly heals. Right-click a bed to sleep through the night and to set where thou wakest. The homestone (in thy satchel) carries thee home.');
  if (tab === 'Progress') {
    const bossRows = BOSSES.map((b, i) => { const [oid, on] = Object.entries(b.offer)[0]; return `<tr><td>${i + 1}</td><td><b>${esc(b.short)}</b><br><small>${BIOMES[b.biome].n}</small></td><td>${ic(+oid, on)}</td><td>${b.drop.filter(d => d[0] < 180).map(d => ic(d[0])).join(' ')}</td><td>${esc(b.unlock[0].toUpperCase() + b.unlock.slice(1))}</td></tr>`; }).join('');
    const metals = [[100, 9, 'Coal ore, everywhere', 'Stone', 'None needed'], [101, 10, 'Iron ore, middle depths, every land', 'Antler or iron', 'Forge'], [103, 11, 'Gold ore, deep', 'Antler or iron', 'Forge'],
      [102, 61, 'Bog iron, in Fenmarsh mud', 'Stone', 'Blast forge'], [164, 66, 'Moonsilver ore, high Frostpeaks', 'Steel', 'Blast forge'], [165, 71, 'Sunstone ore, Emberwaste basalt', 'Moonsilver', 'Heartfire forge']]
      .map(([o, ore, where, pk, st]) => `<tr><td>${ic(o)}</td><td>${esc(where)}</td><td>${pk} pick</td><td>${st}</td></tr>`).join('');
    const stages = ['Start', 'After Grimhorn', 'After the Wight', 'After Morghast', 'After Hrimfang'];
    const gear = stages.map((s, i) => `<tr><td>${s}</td><td>${[130, 134, 132, 133, 133][i] && i !== 4 ? ic([130, 134, 132, 133][i]) : '–'}</td><td>${SWD_LADDER.filter(x => x[1] === i).map(x => ic(x[0])).join(' ') || '–'}</td><td>${ARM_LADDER.filter(x => x[1] === i).map(x => ic(x[0]) + ` <small>(${IT[x[0]].ap})</small>`).join(' ') || '–'}${i === 3 ? ' ' + ic(175) : ''}${i === 4 ? ' ' + ic(176) : ''}</td></tr>`).join('');
    return tip + S('How progress works', 'Each boss guards a land. Bring its offering to the summoning stone at its lair. When it falls, it drops a key to the next metal, a trophy for thy villages, and its cry reveals the next lair on thy compass and map.') +
      `<h3>The five bosses</h3><table class="gt"><tr><th>#</th><th>Boss</th><th>Offering</th><th>Drops</th><th>Unlocks</th></tr>${bossRows}</table>` +
      `<h3>Metals</h3><table class="gt"><tr><th>Metal</th><th>Found</th><th>Mine with</th><th>Smelt at</th></tr>${metals}</table>` +
      `<p class="hint">The forge is 8 cobblestone. The blast forge needs 6 castle stone, 4 iron ingots and the Wight's crown. The heartfire forge needs 6 frost marble, 4 steel ingots and a drake heart. Iron and steel gear also need leather from cows.</p>` +
      `<h3>Gear, stage by stage</h3><table class="gt"><tr><th>When</th><th>Pick</th><th>Sword</th><th>Armour (protection)</th></tr>${gear}</table>` +
      S('Cold and heat', 'The Frostpeaks freeze thee unless thou carriest the wyrmhide cloak or wearest moonsilver or sunsteel plate. The Emberwaste scorches thee unless thou carriest the drakescale ward or wearest sunsteel plate.');
  }
  if (tab === 'Villages') return S('Founding', 'Craft a Village banner (2 planks, 2 twine; twine comes from 3 leaves or 2 flax) and place it. Inside its border, a bed under a roof draws a settler. Open the village panel with V, or by using the banner, lectern or storehouse chest.') +
    S('Jobs', 'Settlers take any free workplace inside the border: hay bale (farmer: plants and harvests soil thou hast tilled with a hoe near it), chopping block (woodcutter: fells trees nearby, replants the stumps, and plants saplings from the storehouse when the woods thin out), miner\'s post, anvil next to a forge (smith), mason\'s bench, feed trough (herder), oven (baker), weapon rack (guard), arrow rack (archer), market stall (merchant), ale barrel (innkeeper), lute stand (bard), altar (healer). Most need a roof over them.') +
    S('Growing', 'Camp → Hamlet (5 folk and a storehouse chest) → Village (12 folk, a tavern and Grimhorn\'s trophy) → Town (20 folk, stone walls and the Wight\'s trophy) → Castle town (300 castle stone and the Wyrm\'s trophy). Folk eat from the storehouse at dawn; happy villages pay a tithe and draw settlers.') +
    S('Happiness', 'Folk are happier with food in store, light, decorations and furniture, a tavern and a bard, a well, market days, and when thou dost what they ask. A gold mark floats over a villager with a request.') +
    S('Blueprints', 'Hold the Blueprint book: a green ghost shows the building. R changes it, right-click places it, and a mason builds it from the storehouse (or fill it in thyself). Left-click a placed blueprint to tear it up; B lists them all.') +
    S('Raids', 'On Normal, a raid may come every third night once a village stands. Walls, lanterns, guards and archers keep folk safe. Difficulty is in the pause menu.');
  if (tab === 'Underground') return S('Getting down', 'Look for cave mouths in hillsides, deep ravines, and old mine headframes with ladders going down. Bring torches: foes only appear where it is dark.') +
    S('What lies below', 'Coal lies everywhere. Iron and gold sit deeper, and green gems glow far down near the lava. Iron, gold and gems need Grimhorn\'s antler pick or better. The minimap shows thy height.') +
    S('Places to find', 'Great caverns hold underground lakes, lava pools and grottos lit by glowcaps and purple crystals. Old mineshafts have timber supports and miner\'s chests. Four lost halls lie deep, each with mossy stairs climbing to the surface.') +
    S('Treasure', 'Treasure maps come from mineshaft chests, fishing and the market. Using one marks an X on thy compass, minimap and map. Buried treasure is a few blocks under the X.') +
    S('Getting back', 'Press P to drop a waypoint before going down. Use the homestone to go home. Lava burns fast: back out of it at once.');
  if (tab === 'Life') return S('The pup', 'Use a bone or a fish on the stray pup to tame it and name it. It follows thee, nips at foes, and comes along when thou usest the homestone. Use it to make it sit or follow. Markets sell more pups.') +
    S('Fishing and cooking', 'Craft a fishing rod (2 planks, 2 twine), cast into water, and use it again when the bobber dips. Cook fish and glowcap stew at a campfire (2 logs, 1 coal) or an oven.') +
    S('The build wheel', 'Hold <b>X</b> (d-pad right on a gamepad) for the build wheel: walls, roofs, floors, stairs, doors and windows, lights, furniture and garden pieces. Point at a kind, scroll through its pieces, let go to choose. Pieces are made on the spot from what thou carriest or keepest in chests within 6 blocks. A see-through piece shows where it will go. Hold right-click and look along to drag out a whole wall or floor; R swaps between the two. Z (d-pad left) takes back what thou just built.') + S('Roofs', 'Thatch, slate and clay roof blocks slope by themselves toward the open edge. Lay one layer, then a smaller layer on top, and the eaves, hips and ridge join up. Braced timber and timber frame join into one beamed wall.') +
    S('Building', 'The mason\'s chisel (2 cobblestone, 1 plank) turns any placed block into a slab, then stairs (facing away from thee), then an upper slab, then back. Thou canst walk up slabs and stairs without jumping. Furniture, candles, paintings, coloured wool and crystal lamps are under Decor in crafting.') +
    S('Water', 'Fill a wooden bucket (3 planks, 1 twine) from water or a well, and pour it to make ponds and moats. A well (8 cobblestone, 2 planks, a bucket of water) makes a village happier.') +
    S('Animals', 'Right-click sheep for wool, cows for milk, chickens for eggs. Hold wheat to lead them. Ride a horse by right-clicking it; Q to get off.');
  return `<div class="keys gk">
    <b>WASD</b><span>Move · Shift run · Space jump, swim, climb</span><b>Left click</b><span>Strike, mine (hold)</span><b>Right click / F</b><span>Use, place, eat</span>
    <b>1–9 · wheel</b><span>Belt</span><b>E · Tab · C</b><span>Pack: belt, satchel and crafting</span><b>T</b><span>Put things away into chests close by</span><b>Hold X</b><span>Build wheel (scroll for pieces, let go to choose)</span><b>Hold right click</b><span>Drag out a wall or floor · R swaps between them</span><b>Z</b><span>Undo what thou just built</span><b>V</b><span>Village</span><b>N</b><span>Map and waypoints</span><b>J</b><span>Journal</span><b>G</b><span>This guide</span>
    <b>B · R</b><span>Blueprint list · change blueprint</span><b>P</b><span>Set a waypoint</span><b>H</b><span>Show or hide the next-step hint</span><b>M</b><span>Music</span><b>Q</b><span>Get off a horse</span><b>Esc</b><span>Pause (difficulty, graphics, two knights)</span>
    <b>Gamepad</b><span>Sticks move and look · A jump · RT strike · LT use · LB/RB belt · Y pack · Back village · D-pad up map, down journal, left undo, hold right build wheel · Start pause</span>
    <b>Gamepad in menus</b><span>Stick or d-pad moves the blue highlight · A press · X wear, eat or hang · Y put on the chosen belt slot · LB/RB change tab · right stick scrolls · B close</span></div>`;
}
