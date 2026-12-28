'use strict';
/* Ironvale — the Pack: belt, satchel, crafting and chests in one place.
   Drag and drop, filters, search, Make 5 / Make all, pinned recipes, chest buttons, belt locks and gamepad menus. */
const KINDS = ['All', 'Tools & arms', 'Blocks', 'Food', 'Materials', 'Decor', 'Treasure'];
const TREASURE = new Set([180, 181, 182, 183, 184, 191, 192, 195, 196, 197, 170, 171, 172, 173, 174]);
const ORES = new Set([9, 10, 11, 61, 66, 71, 83]);
function kindOf(id) {
  if (TREASURE.has(id)) return 'Treasure'; const it = IT[id];
  if (it) return it.food ? 'Food' : (it.k || it.ap || it.cloak || it.ward) ? 'Tools & arms' : 'Materials';
  const b = BL[id]; if (!b || ORES.has(id)) return 'Materials'; return b.deco ? 'Decor' : 'Blocks';
}
const KIND_ORDER = Object.fromEntries(KINDS.map((k, i) => [k, i]));
const sortIds = ids => ids.sort((a, b) => (KIND_ORDER[kindOf(a)] - KIND_ORDER[kindOf(b)]) || a - b);
// things worth a belt slot when picked up; blocks and materials wait in the satchel
const beltWorthy = id => { const it = IT[id]; return (it && ((it.k && it.k !== 'arm') || it.food)) || id === 51 || id === 49; };
const lockOf = () => (curPl && curPl.lock) || (curPl ? (curPl.lock = Array(9).fill(false)) : Array(9).fill(false));

/* ---------- what things are for ---------- */
const SRC = {
  100: 'Mine coal ore (black flecks), found almost everywhere underground.', 101: 'Smelt iron ore at a forge.', 102: 'Smelt Fenmarsh bog iron and coal at a blast forge.', 103: 'Smelt gold ore at a forge.',
  104: 'Craft from 3 leaves or 2 flax.', 107: 'Grows from wheat seeds on tilled soil. Harvest when gold.', 108: 'Found growing wild, or planted on tilled soil.', 109: 'Grows wild in the meadow; plant it on tilled soil.',
  115: 'Break tall grass; seeds drop now and then.', 150: 'Bake 3 wheat at an oven.', 151: 'Use a chicken.', 152: 'Use a cow.', 153: 'Use a cow (sometimes), or defeat brutes and wolves.',
  160: 'Ghouls and skeleton archers drop bones.', 161: 'Pick it beside the water in the Fenmarsh.', 162: 'Grows on the high slopes of the Frostpeaks. Wolves sometimes drop one.',
  164: 'Smelt moonsilver ore at a blast forge.', 165: 'Smelt sunstone ore at the heartfire forge.', 170: 'Dropped by Grimhorn.', 171: 'Dropped by the Barrow Wight.', 172: 'Dropped by Morghast.', 173: 'Dropped by Hrimfang.', 174: 'Dropped by the Ember King.',
  187: 'Catch it with a fishing rod.', 191: 'Break purple crystals in caves.', 192: 'Mine green gem ore, deep near the lava (antler pick or better).', 195: 'Found in mineshaft chests, by fishing, or bought at a market.',
  5: 'Chop oak trees.', 58: 'Chop dark pines in the Darkwood.', 4: 'Mine stone.', 6: 'Craft from logs.', 55: 'Use a sheep.', 12: 'Craft from 4 cobblestone.', 81: 'Pick glowcaps in dark caves.',
  9: 'Underground, almost everywhere.', 10: 'Underground at middle depths, in every land.', 11: 'Deep underground.', 61: 'In the mud of the Fenmarsh.', 66: 'High in the Frostpeaks stone.', 71: 'In the basalt of the Emberwaste.', 83: 'Deep underground, near the lava.'
};
const TIER_TXT = { 1: 'stone, coal and bog iron', 2: 'iron, gold and gems', 3: 'moonsilver', 4: 'sunstone' };
function usesOf(id) { const out = []; for (const r of RC) if (r.i[id] && !out.includes(r.o)) out.push(r.o); return out; }
function infoText(id) {
  const it = IT[id], b = BL[id], bits = [];
  if (it) {
    if (it.food) bits.push(`Food: fills ${it.food} drumstick${it.food > 1 ? 's' : ''}. Right-click to eat.`);
    if (it.k === 'sword') bits.push(`Sword: ${it.dmg} damage.`); if (it.k === 'pick') bits.push(`Pick: mines ${TIER_TXT[it.tier]}.`);
    if (it.k === 'arm') bits.push(`Armour: protection ${it.ap}${it.cold ? ', keeps out cold' : ''}${it.heat ? ', keeps out heat' : ''}. Right-click to wear.`);
    if (it.cloak) bits.push('Keeps out the Frostpeaks cold while thou carriest it.'); if (it.ward) bits.push('Keeps out the Emberwaste heat while thou carriest it.');
    const kd = { bow: 'Bow: hold right-click to draw, needs arrows.', xbow: 'Crossbow: needs bolts.', hoe: 'Use on grass to till soil for planting.', bp: 'Shows a building to place. R changes it.', rod: 'Cast into water; use again when the bobber dips.', home: 'Use and hold still to go home.', tmap: 'Use it to mark a treasure on thy compass.', chisel: 'Use on a block: slab, stairs, upper slab, full.', bucket: 'Fill from water or a well.', wbucket: 'Pour against a block to place water.' }[it.k];
    if (kd) bits.push(kd);
  } else if (b) { bits.push(ORES.has(id) ? 'Ore. Smelt or use it in crafting.' : STN[id] ? `A crafting station (${STN[id]}). Stand near it to use its recipes.` : b.lt ? 'Gives off light.' : b.deco ? 'Decoration. Villagers like it.' : 'A building block.'); }
  if (SRC[id]) bits.push('Get: ' + SRC[id]);
  const u = usesOf(id); if (u.length) bits.push('Used for: ' + u.slice(0, 4).map(o => nameOf(o)).join(', ') + (u.length > 4 ? '…' : '') + '.');
  return `<b>${esc(nameOf(id))}</b> ${esc(bits.join(' '))}`;
}

/* ---------- belt ---------- */
function hangOn(slot, id) { const L = lockOf(); if (L[slot] && hotbar[slot] !== id) { L[slot] = false; } const j = hotbar.indexOf(id); if (j >= 0 && j !== slot) { hotbar[j] = hotbar[slot]; if (L[j]) L[j] = false; } hotbar[slot] = id; renderHot(); showName(id); }
function unhang(slot) { const L = lockOf(); hotbar[slot] = null; L[slot] = false; renderHot(); }
function firstFree() { const L = lockOf(); for (let i = 0; i < 9; i++) if (hotbar[i] == null && !L[i]) return i; return sel; }
function packUse(id) {
  const it = IT[id];
  if (it && it.k === 'arm') { const old = armour; armour = id; take(id, 1); if (old) add(old, 1); msg(`${titleName()} dons the ${it.n}.`); sfx('clang'); renderPortrait(); return; }
  if (it && it.food) { if (hunger >= 20) { msg('Thou art full.'); return; } hunger = Math.min(20, hunger + it.food * 2); take(id, 1); sfx('eat'); renderHP(); return; }
  if (!hotbar.includes(id)) hangOn(firstFree(), id);
}

/* ---------- panel state ---------- */
let packKind = 'All', craftQ = '', craftNow = true, packSel = null, padFocusKey = null;
const itemTile = (id, n, act, extra) => `<button class="it${packSel === id ? ' on' : ''}" data-act="${act}" data-id="${id}" data-drag="${id}" ${extra || ''}><img src="${iconFor(id)}" alt=""><b>${n}</b><span>${esc(nameOf(id))}</span></button>`;
function beltHTML() {
  const L = lockOf();
  return `<div class="beltrow">${hotbar.map((id, i) => { const have = id != null ? (inv[id] || 0) : 0;
    return `<button class="bslot${i === sel ? ' on' : ''}${L[i] ? ' lk' : ''}${id != null && !have ? ' gone' : ''}" data-act="pk-slot" data-slot="${i}" data-drop="belt" data-dragslot="${i}" ${id != null ? `data-id="${id}"` : ''} title="Slot ${i + 1}">${id != null ? `<img src="${iconFor(id)}" alt="">${have > 1 ? `<b>${have}</b>` : ''}` : ''}<span>${i + 1}</span>${L[i] ? '<i>⚿</i>' : ''}</button>`; }).join('')}</div>`;
}
function satchelGrid(act) {
  const ids = sortIds(Object.keys(inv).map(Number).filter(id => inv[id] > 0 && (packKind === 'All' || kindOf(id) === packKind)));
  return `<div class="kinds">${KINDS.map(k => `<button class="tb sm${k === packKind ? ' on' : ''}" data-act="pk-kind" data-k="${k}">${k}</button>`).join('')}</div>
    <div class="grid" data-drop="sat">${ids.length ? ids.map(id => itemTile(id, inv[id], act)).join('') : '<p>Nothing here.</p>'}</div>`;
}
function ingChips(r) { return Object.entries(r.i).map(([id, c]) => { const o = inv[id] || 0, h = haveAll(+id); return `<span class="ing ${h >= c ? 'ok' : 'no'}" data-act="pk-info" data-id="${id}"><img src="${iconFor(+id)}" alt="">${Math.min(h, c)}/${c} ${esc(nameOf(+id))}${o < c && h > o ? ' <em>from chest</em>' : ''}</span>`; }).join(''); }
function craftRows() {
  const q = craftQ.trim().toLowerCase();
  let list = RC.map((r, i) => [r, i]).filter(([r]) => (rcat === 'All' || r.c === rcat) && (!q || nameOf(r.o).toLowerCase().includes(q) || Object.keys(r.i).some(id => nameOf(+id).toLowerCase().includes(q))));
  if (craftNow && !q) list = list.filter(([r]) => canCraft(r));
  list.sort((a, b) => (canCraft(b[0]) - canCraft(a[0])));
  const pin = curPl && curPl.pin;
  if (!list.length) return `<p class="hint">${craftNow && !q ? 'Nothing can be made right here with what thou carriest. Try "All recipes", or stand near a forge or oven.' : 'No recipe matches.'}</p>`;
  return list.map(([r, i]) => { const ok = canCraft(r), stOk = !r.st || nearSt(r.st), mx = ok ? Math.min(99, ...Object.entries(r.i).map(([id, c]) => Math.floor(haveAll(+id) / c))) : 0;
    return `<div class="rc2${ok ? '' : ' no'}"><img src="${iconFor(r.o)}" alt="" data-act="pk-info" data-id="${r.o}"><div><b class="rn">${esc(nameOf(r.o))}${r.n > 1 ? ' ×' + r.n : ''}</b><div class="ings">${ingChips(r)}${r.st ? `<span class="ing ${stOk ? 'ok' : 'no'}">${stOk ? 'at' : 'Stand near'} a ${STN[r.st]}</span>` : ''}</div></div>
      <div class="mk"><button class="bb sm" data-act="pk-make" data-i="${i}" data-n="1" ${ok ? '' : 'disabled'}>Make</button>${mx >= 2 ? `<button class="bb sm" data-act="pk-make" data-i="${i}" data-n="${Math.min(5, mx)}">×${Math.min(5, mx)}</button>` : ''}${mx > 5 ? `<button class="bb sm" data-act="pk-make" data-i="${i}" data-n="${mx}">All ${mx}</button>` : ''}<button class="bb sm pin${pin === i ? ' on' : ''}" data-act="pk-pin" data-i="${i}" title="Pin to the screen">${pin === i ? 'Pinned' : 'Pin'}</button></div></div>`; }).join('');
}
function packHTML() {
  const worn = `<p class="hint">Worn: ${armour ? `${esc(nameOf(armour))} <button class="bb sm" data-act="unequip">Take off</button>` : 'nothing'}${inv[175] ? ' · cloak (no cold)' : ''}${inv[176] ? ' · ward (no heat)' : ''}</p>`, near = nearStocks().length;
  const sat = `<section><h3>Belt</h3>${beltHTML()}<p class="hint">Drag things onto the belt, or hover one and press 1–9. Right-click: wear, eat or hang. Right-click a belt slot to lock it.</p>${worn}
      <h3>Satchel</h3>${satchelGrid('pk-item')}<p style="margin:9px 0 0;display:flex;gap:6px;flex-wrap:wrap"><button class="bb sm" data-act="pk-sortbelt">Tidy belt</button><button class="bb sm" data-act="pk-near" ${near ? '' : 'disabled'}>Quick-stack to chests close by</button>${split() ? '<button class="bb sm" data-act="look">Change look</button>' : ''}</p></section>`;
  const cr = `<section><h3>Crafting</h3><div class="crow"><input id="craftQ" placeholder="Search recipes…" value="${esc(craftQ)}"><button class="tb sm${craftNow ? ' on' : ''}" data-act="pk-now" data-v="1">Can make</button><button class="tb sm${craftNow ? '' : ' on'}" data-act="pk-now" data-v="0">All</button></div>
      <div class="cats">${RCATS.map(c => `<button class="tb sm${c === rcat ? ' on' : ''}" data-act="cat" data-c="${c}">${c}</button>`).join('')}</div>${near ? '<p class="hint">Things in chests close by count too.</p>' : ''}<div class="rlist" id="craftList">${craftRows()}</div></section>`;
  if (split()) return `<div class="pack">${pnTab === 'Crafting' ? cr : sat}</div>`;
  return `<div class="cols pack3"><section class="doll"><canvas id="dollc" width="380" height="528"></canvas><b>${esc(titleName())}</b><span class="hint">${armour ? `${esc(nameOf(armour))}, armour ${IT[armour].ap}` : 'No armour worn'}</span><button class="bb sm" data-act="look">Change look</button></section>${sat}${cr}</div>`;
}
const dolls = {}; // the knight as he stands: armour, sword and shield
function drawDoll() { const c = $('dollc'); if (!c) return; const lk = armour ? IT[armour].look : 0, sw = [114, 113, 112, 111, 110].find(i => inv[i]) || 0, sk = curPl.skin, k = [sk, lk, sw].join(); if (!dolls[k]) dolls[k] = poseKnight(sk, lk, sw, 380, 528); const g = c.getContext('2d'); g.clearRect(0, 0, 380, 528); g.drawImage(dolls[k], 0, 0, 380, 528); }
function poseKnight(sk, lk, sw, pw, ph) { matIcon.lit.set(1, 0); const g = knightModel(sk, lk, matIcon); scene.remove(g); g.traverse(o => o.layers.set(0)); if (sw) { g.userData.tool.add(new THREE.Mesh(itemGeo(sw), matIcon)); g.userData.tool.rotation.set(.75, 0, -.12); } g.userData.arms[1].rotation.x = -.85; g.userData.arms[0].rotation.x = -.25; const o = new THREE.Group(); o.add(g); g.rotation.y = .5; o.rotation.x = .08; return shoot3([o], pw, ph, { c: new THREE.Vector3(.04, 1.17, 0), r: 1.45 }); }
function chestHTML(stock, village) {
  const ids = sortIds(Object.keys(stock).map(Number).filter(id => stock[id] > 0));
  return `<p class="hint">Drag between the two sides, or click to move a whole stack (Shift-click moves one). ${village ? 'Villagers eat from here at dawn and work with what it holds.' : ''}</p>
    <div class="cols pack"><section><h3>Thy satchel</h3>${satchelGrid('pk-dep')}<p style="margin-top:8px"><button class="bb sm" data-act="pk-storeall">Store all</button> <button class="bb sm" data-act="pk-topup">Top up</button>${village ? ' <button class="bb sm" data-act="depfood">Give all food</button>' : ''}</p>
      <p class="hint">Store all keeps thy belt things. Top up puts away only what this chest already holds. T tops up every chest close by.</p></section>
    <section><h3>${village ? 'Storehouse' : 'Chest'}</h3><div class="grid tall" data-drop="chest">${ids.length ? ids.map(id => itemTile(id, stock[id], 'pk-wd')).join('') : '<p>Empty</p>'}</div><p style="margin-top:8px"><button class="bb sm" data-act="pk-takeall">Take all</button></p></section></div>`;
}
const chestStock = () => panel === 'chest' ? pnData.stock : panel === 'village' ? pnData.stock : null;
const keepSet = () => new Set(hotbar.filter(id => id != null));
function moveIn(stock, id, n) { if (!(n > 0)) return; take(id, n); if (panel === 'village') stockAdd(pnData, id, n); else stock[id] = (stock[id] || 0) + n; }
function moveOut(stock, id, n) { if (!(n > 0)) return; if (panel === 'village') stockAdd(pnData, id, -n); else { stock[id] -= n; if (stock[id] <= 0) delete stock[id]; } add(id, n); }
function storeAll(stock) { const keep = keepSet(); for (const id of Object.keys(inv).map(Number)) if (!keep.has(id) && inv[id] > 0) moveIn(stock, id, inv[id]); sfx('place'); }
function topUp(stock) { let n = 0; for (const id of Object.keys(inv).map(Number)) if ((stock[id] || 0) > 0 && inv[id] > 0 && !beltWorthy(id)) { n += inv[id]; moveIn(stock, id, inv[id]); } return n; }
function topUpNearby() {
  const px = Math.floor(P.pos.x), py = Math.floor(P.pos.y), pz = Math.floor(P.pos.z); let n = 0, seen = new Set();
  for (let dy = -3; dy <= 3; dy++) for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) { const x = px + dx, y = py + dy, z = pz + dz; if (get(x, y, z) !== 33) continue;
    const v = villageAt(x + .5, z + .5, 0); if (v) { if (seen.has(v)) continue; seen.add(v); for (const id of Object.keys(inv).map(Number)) if ((v.stock[id] || 0) > 0 && inv[id] > 0 && !beltWorthy(id)) { n += inv[id]; stockAdd(v, id, inv[id]); take(id, inv[id]); } }
    else { const k = vkey(x, y, z), c = chests[k]; if (!c) continue; for (const id of Object.keys(inv).map(Number)) if ((c[id] || 0) > 0 && inv[id] > 0 && !beltWorthy(id)) { n += inv[id]; c[id] += inv[id]; take(id, inv[id]); } } }
  if (n) { sfx('place'); msg(`Put away ${n} thing${n > 1 ? 's' : ''} into chests close by.`); } else msg('No chest close by holds what thou carriest.');
}
function makeN(i, n) {
  const r = RC[i]; let made = 0; for (let k = 0; k < n && canCraft(r); k++) { for (const [id, c] of Object.entries(r.i)) pay(+id, c); add(r.o, r.n); made += r.n; }
  if (!made) { sfx('deny'); return; }
  stats.crafted[r.o] = (stats.crafted[r.o] || 0) + made; sfx(r.st ? 'clang' : 'craft'); msg(`${r.st ? 'Forged' : 'Made'} ${nameOf(r.o)}${made > 1 ? ' ×' + made : ''}`);
  const it = IT[r.o]; if (it && it.k === 'arm' && (!armour || IT[armour].ap < it.ap)) packUse(r.o);
  if (it && (it.k === 'sword' || it.k === 'pick')) { const same = hotbar.findIndex(h => h != null && IT[h] && IT[h].k === it.k && (it.k === 'sword' ? IT[h].dmg < it.dmg : IT[h].tier <= it.tier && h !== r.o)); if (same >= 0) { hangOn(same, r.o); msg(`The ${it.n} goes on thy belt.`); } }
  if (r.o === 134) msg('The antler pick can break iron, gold and gem ore.');
  if (r.o === 75) msg('The blast forge roars. Smelt bog iron from the Fenmarsh into steel.');
  if (r.o === 175) msg('Wrapped in wyrmhide, thou canst brave the Frostpeaks.');
  if (r.o === 176) msg('The drakescale ward will shield thee from the Emberwaste\'s heat.');
  if (curPl && curPl.pin === i && !RC[i].st && false) curPl.pin = null;
  renderPanel(); save();
}

/* ---------- pinned recipe on the HUD ---------- */
function updatePin(o) {
  const el = o.hud.pin; if (!el) return; const i = o.pin;
  if (i == null || !RC[i]) { el.hidden = true; return; }
  const r = RC[i], done = Object.entries(r.i).every(([id, c]) => haveAll(+id) >= c);
  el.hidden = false;
  const html = `<b>Pinned: ${esc(nameOf(r.o))}${done ? ' · ready!' : ''}</b>` + Object.entries(r.i).map(([id, c]) => { const h = Math.min(haveAll(+id), c); return `<span class="${h >= c ? 'ok' : ''}"><img src="${iconFor(+id)}" alt="">${h}/${c} ${esc(nameOf(+id))}</span>`; }).join('') + (r.st ? `<span class="${nearSt(r.st) ? 'ok' : ''}">at a ${STN[r.st]}</span>` : '');
  if (el._h !== html) { el._h = html; el.innerHTML = html; }
}

/* ---------- mouse: clicks, right-clicks, hover info, number keys ---------- */
let hoverId = null;
const info = h => { const e = $('pnInfo'); if (e) e.innerHTML = h || '<span class="dim">Point at anything to learn what it is for.</span>'; };
onPanel('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act; if (!a.startsWith('pk-') && a !== 'cat') return;
  if (dragging) return; const id = b.dataset.id != null ? +b.dataset.id : null, st = chestStock();
  if (a === 'pk-kind') { packKind = b.dataset.k; renderPanel(); }
  else if (a === 'pk-now') { craftNow = b.dataset.v === '1'; renderPanel(); }
  else if (a === 'pk-item') { packSel = packSel === id ? null : id; info(infoText(id)); renderPanel(); }
  else if (a === 'pk-slot') { const s = +b.dataset.slot; if (packSel != null) { hangOn(s, packSel); packSel = null; } else { sel = s; renderHot(); } renderPanel(); }
  else if (a === 'pk-info') info(infoText(id));
  else if (a === 'pk-sortbelt') { sortBelt(); sfx('craft'); renderPanel(); }
  else if (a === 'pk-near') { curPl.nsT = 0; topUpNearby(); renderPanel(); }
  else if (a === 'pk-make') makeN(+b.dataset.i, +b.dataset.n);
  else if (a === 'pk-pin') { const i = +b.dataset.i; curPl.pin = curPl.pin === i ? null : i; updatePin(curPl); renderPanel(); }
  else if (a === 'pk-dep' && st) { moveIn(st, id, e.shiftKey ? 1 : inv[id]); renderPanel(); }
  else if (a === 'pk-wd' && st) { moveOut(st, id, e.shiftKey ? 1 : st[id]); renderPanel(); }
  else if (a === 'pk-storeall' && st) { storeAll(st); renderPanel(); }
  else if (a === 'pk-topup' && st) { const n = topUp(st); msg(n ? `Topped up ${n} thing${n > 1 ? 's' : ''}.` : 'This chest holds none of what thou carriest.'); renderPanel(); }
  else if (a === 'pk-takeall' && st) { for (const k of Object.keys(st).map(Number)) moveOut(st, k, st[k]); sfx('place'); renderPanel(); }
});
onPanel('contextmenu', e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act; if (a !== 'pk-item' && a !== 'pk-slot' && a !== 'pk-dep') return; e.preventDefault();
  if (a === 'pk-slot') { const s = +b.dataset.slot, L = lockOf(); if (hotbar[s] == null) return; L[s] = !L[s]; showNameText(L[s] ? `Slot ${s + 1} locked: it keeps its place even when empty` : `Slot ${s + 1} unlocked`); renderHot(); renderPanel(); return; }
  packUse(+b.dataset.id); renderPanel();
});
onPanel('mouseover', e => { const b = e.target.closest('[data-id]'); hoverId = b ? +b.dataset.id : null; if (b) info(infoText(+b.dataset.id)); });
onPanel('input', e => { if (e.target.id !== 'craftQ') return; craftQ = e.target.value; const l = $('craftList'); if (l) l.innerHTML = craftRows(); });
window.addEventListener('keydown', e => {
  if (!panel || (panel !== 'craft' && panel !== 'chest' && !(panel === 'village' && pnTab === 'Storehouse'))) return; if (e.target && e.target.tagName === 'INPUT') return;
  const m = /^Digit([1-9])$/.exec(e.code); if (m && hoverId != null && inv[hoverId] > 0) { hangOn(+m[1] - 1, hoverId); renderPanel(); e.stopImmediatePropagation(); }
}, true);

/* ---------- drag and drop ---------- */
let drag = null, dragging = false;
onPanel('pointerdown', e => {
  if (e.button !== 0) return; const b = e.target.closest('[data-drag],[data-dragslot]'); if (!b) return;
  const slot = b.dataset.dragslot != null ? +b.dataset.dragslot : null, id = b.dataset.drag != null ? +b.dataset.drag : (slot != null ? hotbar[slot] : null); if (id == null) return;
  const from = slot != null ? 'belt' : b.dataset.act === 'pk-wd' ? 'chest' : 'sat';
  drag = { pl: curPl, id, slot, from, x: e.clientX, y: e.clientY, ghost: null };
});
window.addEventListener('pointermove', e => {
  if (!drag) return; if (!dragging && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return;
  if (!dragging) { dragging = true; const g = document.createElement('img'); g.src = iconFor(drag.id); g.className = 'dragghost'; document.body.appendChild(g); drag.ghost = g; }
  drag.ghost.style.left = e.clientX - 29 + 'px'; drag.ghost.style.top = e.clientY - 29 + 'px';
  document.querySelectorAll('.droph').forEach(x => x.classList.remove('droph')); const t = document.elementFromPoint(e.clientX, e.clientY), d = t && t.closest('[data-drop]'); if (d) d.classList.add('droph');
});
window.addEventListener('pointerup', e => {
  if (!drag) return; const d0 = drag; drag = null; if (d0.ghost) d0.ghost.remove(); document.querySelectorAll('.droph').forEach(x => x.classList.remove('droph'));
  if (!dragging) return; setTimeout(() => dragging = false, 0); withPlayer(d0.pl, () => {
  const t = document.elementFromPoint(e.clientX, e.clientY), d = t && t.closest('[data-drop]'); if (!d || !PNL[cp].contains(d)) return; const to = d.dataset.drop, st = chestStock();
  if (to === 'belt') { const s = +d.dataset.slot; if (d0.from === 'chest' && st) moveOut(st, d0.id, e.shiftKey ? 1 : st[d0.id]); if (d0.from === 'belt') { const tmp = hotbar[s], L = lockOf(); hotbar[s] = d0.id; hotbar[d0.slot] = tmp; [L[s], L[d0.slot]] = [L[d0.slot], L[s]]; renderHot(); } else if (inv[d0.id] > 0) hangOn(s, d0.id); }
  else if (to === 'sat') { if (d0.from === 'belt') unhang(d0.slot); else if (d0.from === 'chest' && st) moveOut(st, d0.id, e.shiftKey ? 1 : st[d0.id]); }
  else if (to === 'chest' && st && d0.from !== 'chest') { moveIn(st, d0.id, e.shiftKey ? 1 : inv[d0.id] || 0); if (d0.from === 'belt' && !inv[d0.id]) unhang(d0.slot); }
  renderPanel(); });
});

/* ---------- gamepad menus: the stick or d-pad moves a highlight, A presses, X right-clicks, Y hangs on the chosen belt slot ---------- */
const focusables = () => [...$('panel').querySelectorAll('button:not([disabled]),select,input,[data-act="pk-info"]')].filter(e => e.offsetParent !== null);
const fkey = e => e ? [e.dataset.act, e.dataset.id, e.dataset.i, e.dataset.slot, e.dataset.k, e.dataset.t, e.dataset.c, e.id, e.textContent.slice(0, 20)].join('|') : null;
function padFocus() { const all = focusables(); let cur = all.find(e => e.classList.contains('padf')); if (!cur && padFocusKey) cur = all.find(e => fkey(e) === padFocusKey); return { all, cur }; }
const padStart = all => all.find(e => $('pnBody').contains(e) && (e.dataset.id || e.dataset.slot)) || all.find(e => $('pnBody').contains(e)) || all[0];
function setPadFocus(el) { $('panel').querySelectorAll('.padf').forEach(x => x.classList.remove('padf')); if (!el) return; el.classList.add('padf'); padFocusKey = fkey(el); el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (el.dataset.id) { hoverId = +el.dataset.id; info(infoText(+el.dataset.id)); } }
function padMove(dx, dy) {
  const { all, cur } = padFocus(); if (!all.length) return; if (!cur) { setPadFocus(padStart(all)); return; }
  const r0 = cur.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2; let best = null, bs = Infinity;
  for (const e of all) { if (e === cur) continue; const r = e.getBoundingClientRect(), ex = r.left + r.width / 2 - cx, ey = r.top + r.height / 2 - cy, along = ex * dx + ey * dy; if (along <= 4) continue;
    const across = Math.abs(ex * dy - ey * dx), s = along + across * 2.2; if (s < bs) { bs = s; best = e; } }
  if (best) setPadFocus(best);
}
function padPress(kind) {
  const { cur } = padFocus(); if (!cur) return; const who = curPl;
  if (kind === 'a') { if (cur.tagName === 'SELECT') { const o = cur.options; cur.selectedIndex = (cur.selectedIndex + 1) % o.length; cur.dispatchEvent(new Event('change', { bubbles: true })); } else { storePl(who); cur.click(); if (curPl === who) loadPl(who); } }
  else if (kind === 'x') { storePl(who); cur.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); }
  else if (kind === 'y' && cur.dataset.id && inv[+cur.dataset.id] > 0) { hangOn(sel, +cur.dataset.id); renderPanel(); }
  { const { all, cur: c } = panel ? padFocus() : { all: [], cur: null }; if (!c && all.length) setPadFocus(all.find(e => fkey(e) === padFocusKey) || all[0]); else if (c) c.classList.add('padf'); }
}
function padTab(d) { const t = [...$('pnTabs').querySelectorAll('[data-act="tab"]')]; if (!t.length) { if (panel === 'craft') { const i = RCATS.indexOf(rcat); rcat = RCATS[(i + d + RCATS.length) % RCATS.length]; renderPanel(); } return; } const i = t.findIndex(x => x.classList.contains('on')); t[(i + d + t.length) % t.length].click(); }
function padMenu(o, pad, edge) {
  if (edge(1)) { closePanel(); return; }
  if (edge(12)) padMove(0, -1); if (edge(13)) padMove(0, 1); if (edge(14)) padMove(-1, 0); if (edge(15)) padMove(1, 0);
  const ax = pad.axes, sx = ax[0] || 0, sy = ax[1] || 0; o.menuT = (o.menuT || 0) - 1 / 60;
  if (Math.hypot(sx, sy) > .6 && o.menuT <= 0) { o.menuT = .2; if (Math.abs(sx) > Math.abs(sy)) padMove(Math.sign(sx), 0); else padMove(0, Math.sign(sy)); } else if (Math.hypot(sx, sy) < .3) o.menuT = 0;
  if (edge(0)) padPress('a'); if (edge(2)) padPress('x'); if (edge(3)) padPress('y');
  if (edge(4)) padTab(-1); if (edge(5)) padTab(1);
  const ry = ax[3] || 0; if (Math.abs(ry) > .3) $('pnBody').scrollTop += ry * 14;
  if (!$('panel').querySelector('.padf')) { const { all, cur } = padFocus(); if (cur) cur.classList.add('padf'); else if (all.length) setPadFocus(padStart(all)); }
}

/* keep the info line and the gamepad highlight across re-renders */
const _renderPanel = renderPanel;
renderPanel = function () {
  const sc = {}; for (const s of ['#pnBody', '.grid', '#craftList', '.grid.tall']) { const e = $('panel').querySelector(s); if (e) sc[s] = e.scrollTop; }
  _renderPanel(); if (!panel) return; for (const s in sc) { const e = $('panel').querySelector(s); if (e) e.scrollTop = sc[s]; }
  if (!['craft', 'chest'].includes(panel) && !(panel === 'village' && pnTab === 'Storehouse')) { const e = $('pnInfo'); if (e) e.hidden = true; }
  else { const e = $('pnInfo'); if (e) { e.hidden = false; if (!e.innerHTML) info(); } }
  if (padFocusKey) { const el = focusables().find(e => fkey(e) === padFocusKey); if (el) el.classList.add('padf'); }
};
