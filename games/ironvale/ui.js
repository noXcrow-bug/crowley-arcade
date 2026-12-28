'use strict';
/* Ironvale — HUD and panels */
/* per-player HUDs and panels: hud0, bar0 and panel0 are cloned for the second knight, so each has a pack, map and menus of their own */
(function () { const a = document.getElementById('panel0'), b = a.cloneNode(true); b.id = 'panel1'; a.after(b); PNL.push(a, b); })();
// run a panel's own events as the knight whose panel it is
function onPanel(ev, fn) { PNL.forEach((el, i) => el.addEventListener(ev, e => { const o = players[i]; if (!o || !o.panel && !(curPl === o && panel)) return; withPlayer(o, () => fn(e)); if (ev === 'click') for (const q of players) if (q !== o) withPlayer(q, () => { if (['chest', 'village', 'market', 'journal', 'map'].includes(panel)) renderPanel(); }); })); }
const HUD = [{}, {}];
(function () { const h0 = $('hud0'), b0 = $('bar0'), h1 = h0.cloneNode(true), b1 = b0.cloneNode(true); h1.id = 'hud1'; b1.id = 'bar1'; h1.hidden = true; b1.hidden = true; h0.after(h1); b0.after(b1);
  [[h0, b0], [h1, b1]].forEach(([h, b], i) => { for (const e of [...h.querySelectorAll('[data-h]'), ...b.querySelectorAll('[data-h]')]) HUD[i][e.dataset.h] = e; HUD[i].root = h; HUD[i].bar = b; }); })();
const hx = id => (typeof curPl !== 'undefined' && curPl ? curPl.hud : HUD[0])[id];
function msg(t) { const d = document.createElement('div'); d.textContent = t; $('log').appendChild(d); while ($('log').children.length > 6) $('log').firstChild.remove(); setTimeout(() => d.remove(), 6000); }
function pop(t) { hx('pop').textContent = t; popT = .7; }
function showNameText(t) { const e = hx('iname'); e.textContent = t; e.style.opacity = 1; clearTimeout(e._t); e._t = setTimeout(() => e.style.opacity = 0, 2400); }
function showName(id) { const e = hx('iname'); e.textContent = id == null ? '' : nameOf(id); e.style.opacity = 1; clearTimeout(e._t); e._t = setTimeout(() => e.style.opacity = 0, 1400); }
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- status bar ---------- */
function renderHot() {
  const LK = (curPl && curPl.lock) || [];
  hx('hot').innerHTML = hotbar.map((id, i) => `<button class="slot${i === sel ? ' on' : ''}${id != null && !(inv[id] > 0) ? ' gone' : ''}" data-i="${i}" aria-label="Slot ${i + 1}${id != null ? ': ' + esc(nameOf(id)) : ''}">${id != null ? `<img src="${iconFor(id)}" alt="">${(inv[id] || 0) > 1 ? `<b>${inv[id]}</b>` : ''}` : ''}<span>${i + 1}</span>${LK[i] ? '<i class="lk">⚿</i>' : ''}</button>`).join('');
  const am = [inv[105] ? `${inv[105]} arrows` : '', inv[106] ? `${inv[106]} bolts` : ''].filter(Boolean).join(' · '); hx('ammo').textContent = am;
  HUD[0].coin.textContent = HUD[1].coin.textContent = purse + ' coin';
  if (held() !== vmId) buildVM(held());
}
function renderHP() {
  const sh = []; for (let i = 0; i < 10; i++) { const v = hp - i * 2; sh.push(`<i class="${v >= 2 ? '' : v >= 1 ? 'h' : 'x'}"></i>`); } hx('hp').innerHTML = sh.join('');
  const fd = []; for (let i = 0; i < 10; i++) { const v = hunger - i * 2; fd.push(`<i class="${v >= 2 ? '' : v >= 1 ? 'h' : 'x'}"></i>`); } hx('food').innerHTML = fd.join('');
}
function renderPortrait() { const lk = armour ? IT[armour].look : 0, sk = curPl.skin, k = lk + '_' + sk; if (!faces[k]) { matIcon.lit.set(1, 0); const g = knightModel(sk, lk, matIcon); scene.remove(g); g.traverse(o => o.layers.set(0)); g.rotation.y = .42; faces[k] = shoot3([g], 128, 128, { c: new THREE.Vector3(0, 1.72, 0), r: .5 }); } const g = hx('pc').getContext('2d'); g.clearRect(0, 0, 128, 128); g.drawImage(faces[k], 0, 0); hx('nm').textContent = titleName(); hx('apv').textContent = armour ? `${nameOf(armour)} · armour ${IT[armour].ap}` : 'No armour'; }
const faces = {};

/* ---------- compass ---------- */
function updateCompass() {
  const fa = Math.atan2(-Math.sin(yaw), -Math.cos(yaw)), out = [];
  const mark = (x, z, label, cls) => { const a = Math.atan2(x - P.pos.x, z - P.pos.z); let r = a - fa; while (r > Math.PI) r -= 6.283; while (r < -Math.PI) r += 6.283; if (Math.abs(r) > 1.4) return; const d = Math.round(Math.hypot(x - P.pos.x, z - P.pos.z)); out.push(`<span class="${cls}" style="left:${50 - r / 1.4 * 50}%">${esc(label)}${d > 6 && cls !== 'cd' ? ' ' + d : ''}</span>`); };
  [['N', 0, -1e4], ['S', 0, 1e4], ['E', 1e4, 0], ['W', -1e4, 0]].forEach(([l, dx, dz]) => mark(P.pos.x + dx, P.pos.z + dz, l, 'cd'));
  mark(spawnPt.x, spawnPt.z, 'Home', 'ch');
  for (const w of wps) mark(w.x, w.z, w.n, 'cw');
  for (const t of treasures) if (t.shown && !t.found) mark(t.x, t.z, 'X', 'cx');
  for (const v of villages) mark(v.x, v.z, v.name, 'cv');
  for (const l of lairs) if (l.found && !l.beaten) mark(l.x, l.z, BOSSES[l.k].short, 'cb');
  hx('compass').innerHTML = out.join('');
}

/* ---------- generic panel ---------- */
let panel = null, pnTab = null, pnData = null, rcat = 'All';
function openPanel(kind, data, tab) {
  if (curPl.wheel) wheelClose(false); curPl.dragB = null; panel = kind; pnData = data; pnTab = tab || null; mouseL = false; drawing = false; padFocusKey = null; if (cp === 0) { for (const k in K) if (!split() || !P2KEYS.includes(k)) K[k] = false; if (document.pointerLockElement) document.exitPointerLock(); }
  $('panel').hidden = false; renderPanel();
}
function closePanel() { padFocusKey = null; packSel = null; const pi = $('pnInfo'); if (pi) pi.innerHTML = ''; panel = null; $('panel').hidden = true; if (cp === 0) relock(); }
function tabs(list) { if (!pnTab || !list.includes(pnTab)) pnTab = list[0]; $('pnTabs').innerHTML = list.map(t => `<button class="tb${t === pnTab ? ' on' : ''}" data-act="tab" data-t="${t}">${t}</button>`).join(''); }
function nearSt(st) { const px = Math.floor(P.pos.x), py = Math.floor(P.pos.y), pz = Math.floor(P.pos.z); for (let dy = -3; dy <= 3; dy++) for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) if (get(px + dx, py + dy, pz + dz) === st) return true; return false; }
const canCraft = r => (!r.st || nearSt(r.st)) && Object.entries(r.i).every(([id, c]) => haveAll(+id) >= c);
function satchelHTML(act, hl) { const ids = Object.keys(inv).map(Number).sort((a, b) => a - b); return ids.length ? ids.map(id => `<button class="it${hl === id ? ' on' : ''}" data-act="${act}" data-id="${id}"><img src="${iconFor(id)}" alt=""><b>${inv[id]}</b><span>${esc(nameOf(id))}</span></button>`).join('') : '<p>Empty</p>'; }
function recipeRow(r, i, ok, btn, act, have) { return `<div class="rc${ok ? '' : ' no'}"><img src="${iconFor(r.o)}" alt=""><div><b class="rn">${esc(nameOf(r.o))}${r.n > 1 ? ' ×' + r.n : ''}</b><small>${Object.entries(r.i).map(([id, c]) => `${c} ${esc(nameOf(+id))} (${have(+id)})`).join(', ')}${r.st ? ` · <span class="fg">at ${STN[r.st]}</span>` : ''}</small></div><button class="bb" data-act="${act}" data-i="${i}" ${ok ? '' : 'disabled'}>${btn}</button></div>`; }
function renderPanel() {
  const T = $('pnTitle'), Bd = $('pnBody'); $('pnTabs').innerHTML = '';
  if (panel === 'craft') { T.textContent = `${NAMES_P[cp]}'s pack`; if (split()) tabs(['Satchel', 'Crafting']); Bd.innerHTML = packHTML(); drawDoll(); }
  else if (panel === 'village') {
    const v = pnData; if (!villages.includes(v)) { closePanel(); return; }
    const folk = villagers.filter(q => q.vid === v.id), s = v.scan || { beds: [], work: [] };
    T.textContent = `${v.name} · ${TIERS[v.tier] || 'Banner raised'}`;
    tabs(['Overview', 'Requests', 'Folk', 'Storehouse', 'Orders', 'Blueprints', 'Trophies']);
    const bar = (l, x) => `<div class="hb"><span>${l}</span><i><b style="width:${Math.round(x * 100)}%"></b></i></div>`;
    if (pnTab === 'Overview') {
      const need = nextTierHint(v), open = s.work.filter(w => !folk.some(q => q.job === w.k));
      const miss = v.missing ? Object.entries(v.missing).map(([id, n]) => `${n} ${esc(nameOf(+id))}`).join(', ') : '';
      Bd.innerHTML = `<div class="cols"><section><p class="big">${folk.length} folk · ${s.beds.filter(b => b.roof).length} beds · happiness ${v.happy}%</p>${bar('Food', v.food)}${bar('Homes', v.homes)}${bar('Safety', v.safe)}${bar('Joy', v.joy)}
        <h3>To grow into a ${TIERS[Math.min(5, v.tier + 1)]}</h3>${v.tier >= 5 ? '<p>The greatest of towns.</p>' : `<ul>${need.map(n => `<li>${esc(n)}</li>`).join('')}</ul>`}
        ${s.beds.some(b => !b.roof) ? '<p class="warn">Some beds have no roof over them and do not count.</p>' : ''}${miss ? `<p class="warn">The mason is waiting on: ${miss}</p>` : ''}</section>
        <section><h3>Workplaces</h3>${s.work.length ? `<ul class="jobs">${s.work.map(w => { const q = folk.find(o => o.job === w.k); return `<li><b>${ROLES[w.role].n}</b> — ${w.locked ? `<span class="warn">unlocks at ${TIERS[ROLES[w.role].tier]}</span>` : !w.ok ? `<span class="warn">${w.why}</span>` : q ? esc(q.name) : '<span class="fg">open, waiting for a settler</span>'}</li>`; }).join('')}</ul>` : '<p>No workplaces yet. Craft a hay bale, chopping block, miner\'s post or other workstation and place it inside the border.</p>'}
        <h3>Raids</h3><p>${!raidsOn ? 'Peaceful: no raids.' : diff === 1 ? 'Gentle: a small raid may come every fifth night.' : 'Every third night a raid may come.'} Walls, lanterns, guards and archers keep the folk safe.</p></section></div>`;
    }
    else if (pnTab === 'Requests') Bd.innerHTML = requestsHTML(v);
    else if (pnTab === 'Folk') {
      const openJobs = s.work.filter(w => w.ok && !w.locked);
      Bd.innerHTML = folk.length ? `<table class="ft"><tr><th>Name</th><th>Role</th><th>Home</th><th>State</th><th>Change job</th></tr>${folk.map(q => `<tr><td>${esc(q.name)}</td><td>${ROLES[q.role].n}</td><td>${q.home ? 'Yes' : '<span class="warn">No bed</span>'}</td><td>${q.knocked ? '<span class="warn">Knocked down</span>' : q.inside ? 'Resting' : 'Well'}</td><td><select data-act="reassign" data-vl="${q.id}"><option value="">Keep</option><option value="settler">Settler (no job)</option>${openJobs.filter(w => !folk.some(o => o.job === w.k)).map(w => `<option value="${w.k}">${ROLES[w.role].n}</option>`).join('')}</select></td></tr>`).join('')}</table>` : '<p>No one lives here yet. Settlers come when there is a roofed bed for them.</p>';
    }
    else if (pnTab === 'Storehouse') Bd.innerHTML = chestHTML(v.stock, true);
    else if (pnTab === 'Orders') {
      const smith = folk.find(q => q.role === 'smith'), wp = smith && smith.job ? pkey(smith.job) : null;
      const stOk = st => !st || (wp && nearBlock(wp[0], wp[1], wp[2], st === 13 ? [13, 75, 76] : st === 75 ? [75, 76] : [st], 4));
      const list = RC.map((r, i) => [r, i]).filter(([r]) => ['Arms', 'Armour', 'Tools', 'Smelting'].includes(r.c) && r.st !== 34);
      Bd.innerHTML = smith ? `<p class="hint">${esc(smith.name)} the smith forges orders from the storehouse's stock, one every few moments. Queue: ${v.orders.length ? v.orders.map(o => esc(nameOf(o.o))).join(', ') : 'empty'}.</p><div class="rlist">${list.map(([r, i]) => recipeRow(r, i, stOk(r.st) && Object.entries(r.i).every(([id, c]) => stockHas(v, +id, c)), 'Order', 'order', id => v.stock[id] || 0)).join('')}</div>` : '<p>No blacksmith works here yet. Place an anvil under a roof beside a forge, inside the village, and a settler will take the job once the village is a Hamlet.</p>';
    }
    else if (pnTab === 'Blueprints') {
      Bd.innerHTML = bpGuideHTML() + `<div class="rlist">${BPS.map((b, i) => `<div class="rc"><span class="bpn">${i + 1}</span><div><b class="rn">${b.n}</b><small>${esc(b.d)} ${b.make().filter(q => q[3]).length} blocks.</small></div><button class="bb" data-act="bp" data-i="${i}">${bpSel === i ? 'Chosen' : 'Choose'}</button></div>`).join('')}</div>
        ${bpListHTML()}`;
    }
    else if (pnTab === 'Trophies') {
      const boon = ['Farmers reap an extra crop at each harvest', 'Guards strike far harder', 'Knocked-down folk recover faster', 'The tithe is a quarter larger', 'Settlers arrive twice as fast'];
      Bd.innerHTML = `<p class="hint">Trophies hang in the village hall. Each raises what the village can become and grants a lasting boon.</p><div class="rlist">${BOSSES.map((b, i) => { const hung = v.trophies.includes(i), have = inv[180 + i] > 0;
        return `<div class="rc${hung ? '' : ' no'}"><img src="${iconFor(180 + i)}" alt=""><div><b class="rn">${esc(b.n)}</b><small>${boon[i]}</small></div>${hung ? '<span class="fg">Hung</span>' : `<button class="bb" data-act="hang" data-t="${i}" ${have ? '' : 'disabled'}>${have ? 'Hang it' : 'Not won'}</button>`}</div>`; }).join('')}</div>`;
    }
  }
  else if (panel === 'chest') { T.textContent = 'Chest'; Bd.innerHTML = chestHTML(pnData.stock, false); }
  else if (panel === 'market') {
    const v = pnData, half = festival(); T.textContent = `${v.name} market · ${purse} coin`;
    const sell = Object.keys(inv).map(Number).filter(id => VAL[id] > 0).sort((a, b) => a - b);
    Bd.innerHTML = `<div class="cols"><section><h3>Sell</h3><p class="hint">Click to sell one. Shift-click sells the whole stack.</p><div class="grid">${sell.length ? sell.map(id => `<button class="it" data-act="sell" data-id="${id}"><img src="${iconFor(id)}" alt=""><b>${inv[id]}</b><span>${esc(nameOf(id))} · ${VAL[id]}c</span></button>`).join('') : '<p>Nothing the merchant wants.</p>'}</div></section>
      <section><h3>Buy${half ? ' · market day, half price!' : ''}</h3><div class="rlist">${BUY.map((b, i) => { const c = half ? Math.ceil(b.c / 2) : b.c; return `<div class="rc${purse >= c ? '' : ' no'}"><img src="${iconFor(b.id)}" alt=""><div><b class="rn">${typeof b.id === 'string' ? b.id[0].toUpperCase() + b.id.slice(1) : esc(nameOf(b.id))}${b.n > 1 ? ' ×' + b.n : ''}</b><small>${c} coin</small></div><button class="bb" data-act="buy" data-i="${i}" ${purse >= c ? '' : 'disabled'}>Buy</button></div>`; }).join('')}</div></section></div>`;
  }
  else if (panel === 'blueprints') {
    T.textContent = 'Blueprint book';
    Bd.innerHTML = bpGuideHTML() + `<div class="rlist">${BPS.map((b, i) => `<div class="rc"><span class="bpn">${i + 1}</span><div><b class="rn">${b.n}</b><small>${esc(b.d)} ${b.make().filter(q => q[3]).length} blocks.</small></div><button class="bb" data-act="bp" data-i="${i}">${bpSel === i ? 'Chosen' : 'Choose'}</button></div>`).join('')}</div>${bpListHTML()}`;
  }
  else if (panel === 'map') {
    T.textContent = 'Map of Ironvale';
    Bd.innerHTML = `<div class="cols"><div class="mapwrap"><canvas id="mapc" width="256" height="256"></canvas></div><section><p class="hint">Sir Aldric is the white arrow, Dame Elowen the pink one. Gold: villages. Red: boss lairs that a runestone or a fallen boss has revealed. Blue: runestones.</p>${mapExtrasHTML()}</section></div>`;
    drawMap($('mapc'));
  }
  else if (panel === 'journal') { T.textContent = 'Knight\'s journal'; let tip = ''; try { const st = nextStep(); if (st) tip = `<div class="gnext"><b>Next step:</b> ${esc(st.t)}. <span>${esc(st.d)}</span></div>`; } catch (e) { } Bd.innerHTML = tip + journalHTML(); }
  else if (panel === 'look') { T.textContent = `${NAMES_P[cp]}'s look`; Bd.innerHTML = lookHTML(); }
  else if (panel === 'dogname') { T.textContent = 'Name thy pup'; Bd.innerHTML = dogNameHTML(pnData); setTimeout(() => { const i = $('dogIn'); if (i) { i.focus(); i.select(); } }, 30); }
  else if (panel === 'guide') { T.textContent = 'The knight\'s guide'; tabs(GUIDE_TABS); Bd.innerHTML = `<div class="guide">${guideHTML(pnTab)}</div>`; }
}
function bpGuideHTML() { return `<p class="hint"><b style="color:var(--gold)">How blueprints work:</b> hold the Blueprint book (it is on thy belt). A green ghost shows where the chosen building will go; it faces thee. Press <b>R</b> to change which building, then <b>right-click</b> to place it. Placed blueprints show as pale blue ghost blocks: a mason villager builds them from the storehouse, or thou canst fill them in by placing the same blocks. To get rid of one, hold the book and <b>left-click</b> it, or use Remove below.</p>`; }
function bpListHTML() { const all = allBlueprints(); if (!all.length) return '<p class="hint">No blueprints placed yet.</p>';
  return `<h3>Placed blueprints</h3><ul>${all.map(([bp, v], i) => { const b0 = bp.blocks[0] || [0, 0, 0], d = Math.round(Math.hypot(b0[0] - P.pos.x, b0[2] - P.pos.z)); return `<li>${esc(bp.n)} · ${v ? esc(v.name) : 'outside any village'} · ${d} blocks away · ${pending(bp).length} blocks to go <button class="bb sm" data-act="bpx" data-i="${i}">Remove</button></li>`; }).join('')}</ul><p><button class="bb sm" data-act="bpxall">Remove all blueprints</button></p>`; }
function drawMap(c) {
  const g = c.getContext('2d'); if (mapImg) g.putImageData(mapImg, 0, 0);
  const dot = (x, z, col, r) => { g.fillStyle = '#000'; g.fillRect(x - r - 1, z - r - 1, r * 2 + 2, r * 2 + 2); g.fillStyle = col; g.fillRect(x - r, z - r, r * 2, r * 2); };
  for (const v of villages) dot(v.x, v.z, '#f0c850', 3);
  for (const r of runestones) dot(r.x, r.z, '#60b0ff', 2);
  for (const l of lairs) if (l.found) dot(l.x, l.z, l.beaten ? '#808080' : '#ff4030', 3);
  for (const w of wps) dot(w.x, w.z, '#d080ff', 2);
  g.strokeStyle = '#ff3020'; g.lineWidth = 2; for (const t of treasures) if (t.shown && !t.found) { g.beginPath(); g.moveTo(t.x - 4, t.z - 4); g.lineTo(t.x + 4, t.z + 4); g.moveTo(t.x + 4, t.z - 4); g.lineTo(t.x - 4, t.z + 4); g.stroke(); }
  for (const pl of players) { const q = pl === curPl ? P : pl.P, yw = pl === curPl ? yaw : pl.yaw; g.save(); g.translate(q.pos.x, q.pos.z); g.rotate(-yw); g.fillStyle = pl.i ? '#ff9090' : '#fff'; g.strokeStyle = '#000'; g.beginPath(); g.moveTo(0, -6); g.lineTo(4, 4); g.lineTo(-4, 4); g.closePath(); g.fill(); g.stroke(); g.restore(); }
}
let mapImg = null;
function buildMapImage() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d'), im = g.createImageData(256, 256);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const col = mapCol(x, z), p = (z * 256 + x) * 4; im.data[p] = col[0]; im.data[p + 1] = col[1]; im.data[p + 2] = col[2]; im.data[p + 3] = 255; }
  mapImg = im; mapCanvas = null;
}

/* ---------- panel events ---------- */
onPanel('click', e => { if (e.target.closest('#pnClose')) closePanel(); });
onPanel('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || b.tagName === 'SELECT') return; const a = b.dataset.act, sh = e.shiftKey;
  if (a === 'tab') { pnTab = b.dataset.t; renderPanel(); return; }
  if (a === 'cat') { rcat = b.dataset.c; renderPanel(); return; }
  if (a === 'hang' && b.dataset.id) { const id = +b.dataset.id, j = hotbar.indexOf(id); if (j >= 0) hotbar[j] = hotbar[sel]; hotbar[sel] = id; renderHot(); renderPanel(); showName(id); return; }
  if (a === 'craft') { craft(+b.dataset.i); return; }
  if (a === 'unequip') { if (armour) { add(armour, 1); armour = null; renderPortrait(); renderPanel(); } return; }
  const v = pnData;
  if (a === 'dep') { const id = +b.dataset.id, n = sh ? 1 : inv[id]; take(id, n); stockAdd(v, id, n); renderPanel(); return; }
  if (a === 'wd') { const id = +b.dataset.id, n = sh ? 1 : v.stock[id]; stockAdd(v, id, -n); add(id, n); renderPanel(); return; }
  if (a === 'depfood') { for (const id of Object.keys(inv).map(Number)) if (IT[id] && IT[id].food) { stockAdd(v, id, inv[id]); take(id, inv[id]); } renderPanel(); return; }
  if (a === 'depmat') { for (const id of Object.keys(inv).map(Number)) if ([4, 5, 58, 79, 9, 10, 11, 61, 66, 71, 100, 2, 8, 109, 55].includes(id)) { stockAdd(v, id, inv[id]); take(id, inv[id]); } renderPanel(); return; }
  if (a === 'order') { const r = RC[+b.dataset.i]; for (const [id, c] of Object.entries(r.i)) stockAdd(v, +id, -c); v.orders.push({ o: r.o, n: r.n }); msg(`Ordered: ${nameOf(r.o)}.`); sfx('craft'); renderPanel(); return; }
  if (a === 'bp') { bpSel = +b.dataset.i; if (!inv[123]) add(123, 1); const j = hotbar.indexOf(123); if (j >= 0) sel = j; renderHot(); msg(`Blueprint chosen: ${BPS[bpSel].n}. Right-click the ground with the book.`); renderPanel(); return; }
  if (a === 'bpx') { const e = allBlueprints()[+b.dataset.i]; if (e) removeBlueprint(e[0]); renderPanel(); return; }
  if (a === 'bpxall') { for (const [bp] of allBlueprints()) removeBlueprint(bp); msg('All blueprints torn up.'); renderPanel(); return; }
  if (a === 'hang' && b.dataset.t) { const t = +b.dataset.t; if (inv[180 + t] > 0) { take(180 + t, 1); v.trophies.push(t); sfx('fanfare'); msg(`${BOSSES[t].n}'s trophy now hangs in ${v.name}.`); scanVillage(v); updateTitle(); } renderPanel(); return; }
  if (a === 'sell') { const id = +b.dataset.id, n = sh ? inv[id] : 1; take(id, n); purse += VAL[id] * n; stats.sold += n; sfx('coin'); renderHot(); renderPanel(); return; }
  if (a === 'buy') { const it = BUY[+b.dataset.i], c = festival() ? Math.ceil(it.c / 2) : it.c; if (purse < c) return; purse -= c; sfx('coin');
    if (typeof it.id === 'string') { const vx = v.x + 2, vz = v.z + 2, y = topY(vx, vz), an = spawnAnimal(it.id, vx + .5, y > 0 ? y : v.y + 1, vz + .5); if (it.id === 'dog') { renderHot(); tameDog(an); return; } msg(`A ${it.id} waits by the banner.`); } else add(it.id, it.n); renderHot(); renderPanel(); return; }
});
onPanel('change', e => {
  const s = e.target; if (s.dataset.act !== 'reassign' || !s.value) return; const q = villagers.find(o => o.id === +s.dataset.vl); if (!q) return;
  if (s.value === 'settler') setRole(q, 'settler', null); else { const w = pnData.scan.work.find(w => w.k === s.value); if (w) setRole(q, w.role, w.k); }
  msg(`${q.name} is now ${ROLES[q.role].n.toLowerCase()}.`); renderPanel();
});
function craft(i) {
  const r = RC[i]; if (!canCraft(r)) { sfx('deny'); return; }
  for (const [id, c] of Object.entries(r.i)) pay(+id, c); add(r.o, r.n); stats.crafted[r.o] = (stats.crafted[r.o] || 0) + r.n; sfx(r.st ? 'clang' : 'craft'); msg(`${r.st ? 'Forged' : 'Made'} ${nameOf(r.o)}${r.n > 1 ? ' ×' + r.n : ''}`);
  if (r.o === 134) msg('The antler pick can break iron and gold ore. The Darkwood awaits.');
  if (r.o === 75) msg('The blast forge roars. Smelt bog iron from the Fenmarsh into steel.');
  if (r.o === 175) msg('Wrapped in wyrmhide, thou canst brave the Frostpeaks.');
  if (r.o === 176) msg('The drakescale ward will shield thee from the Emberwaste\'s heat.');
  renderPanel(); save();
}
