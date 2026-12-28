'use strict';
/* Ironvale — building made easy: the piece wheel, ghosts, dragging out walls and floors, undo, and crafting from chests close by */

/* ---------- what lies in chests within reach ---------- */
function nearStocks() { // stocks of plain chests and storehouses within 6 blocks, looked up at most twice a second
  const o = curPl; if (!o) return []; if (o.nsT && performance.now() - o.nsT < 500) return o.ns; const px = Math.floor(P.pos.x), py = Math.floor(P.pos.y), pz = Math.floor(P.pos.z), out = [];
  for (let dy = -3; dy <= 3; dy++) for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) { if (get(px + dx, py + dy, pz + dz) !== 33) continue; const v = villageAt(px + dx + .5, pz + dz + .5, 0), s = v ? v.stock : chests[vkey(px + dx, py + dy, pz + dz)]; if (s && !out.some(q => q.s === s)) out.push({ s, v }); }
  o.ns = out; o.nsT = performance.now(); return out;
}
const nearHave = id => nearStocks().reduce((a, q) => a + (q.s[id] || 0), 0);
const haveAll = id => (inv[id] || 0) + nearHave(id);
function pay(id, c) { const own = Math.min(c, inv[id] || 0); if (own) take(id, own); c -= own; for (const q of nearStocks()) { if (c <= 0) break; const n = Math.min(c, q.s[id] || 0); if (!n) continue; if (q.v) stockAdd(q.v, id, -n); else { q.s[id] -= n; if (q.s[id] <= 0) delete q.s[id]; } c -= n; } }
function autoMake(id) { const r = RC.find(q => q.o === id && canCraft(q)); if (!r) return false; for (const [k, c] of Object.entries(r.i)) pay(+k, c); inv[id] = (inv[id] || 0) + r.n; stats.crafted[id] = (stats.crafted[id] || 0) + r.n; return true; }
function canHave(id) { let n = inv[id] || 0; for (const r of RC) if (r.o === id && (!r.st || nearSt(r.st))) { n += r.n * Math.min(...Object.entries(r.i).map(([k, c]) => Math.floor(haveAll(+k) / c))); break; } return n; }

/* ---------- the wheel ---------- */
const S_ = 'stair';
const WHEEL = [
  { n: 'Walls', p: [6, 28, 213, 29, 12, 4, 212, 210, 214] }, { n: 'Roofs', p: [27, 211, 30] }, { n: 'Floors', p: [[6, 1], 6, 215, [12, 1], 220] }, { n: 'Stairs', p: [[6, S_], [12, S_], [4, S_], [212, S_], 56] },
  { n: 'Doors and windows', p: [31, 216, 26, 217] }, { n: 'Lights', p: [51, 14, 219, 91, 85, 97] }, { n: 'Furniture', p: [32, 33, 86, 87, 88, 89, 90] }, { n: 'Garden and trim', p: [50, 218, 221, 92, 99, 73] }
];
const wId = q => Array.isArray(q) ? q[0] : q, wSh = q => Array.isArray(q) ? q[1] : 0, FLOORY = new Set([215, 27, 30, 211, 220]);
const pieceName = (id, s) => nameOf(id) + (s === S_ ? ' stairs' : s === 1 ? ' slab' : '');
const shIcon = {}; function pieceIcon(id, s) { if (!s) return iconFor(id); const k = id + '_' + s; if (!shIcon[k]) { const g = new THREE.Group(), q = new THREE.Group(); q.add(blockModel(id, s === S_ ? 5 : 1)); q.rotation.y = .72; g.add(q); g.rotation.x = .42; shIcon[k] = shoot3([g], 96).toDataURL(); } return shIcon[k]; }
function wheelOpen() { const o = curPl; if (dead || panel || o.wheel) return; o.wheel = { c: o.wCat || 0, i: (o.wIdx || {})[o.wCat || 0] || 0, x: 0, y: 0 }; mouseL = false; drawWheel(o); o.hud.wheel.hidden = false; }
function wheelClose(pick) { const o = curPl, w = o.wheel; if (!w) return; o.wheel = null; o.hud.wheel.hidden = true; o.wCat = w.c; o.wIdx = o.wIdx || {}; o.wIdx[w.c] = w.i; if (pick) pickPiece(WHEEL[w.c].p[w.i]); }
function wheelMove(o, dx, dy, abs) { const w = o.wheel; if (abs) { w.x = dx; w.y = dy; } else { w.x += dx; w.y += dy; const l = Math.hypot(w.x, w.y); if (l > 90) { w.x *= 90 / l; w.y *= 90 / l; } } if (Math.hypot(w.x, w.y) < (abs ? .5 : 26)) return; const c = (Math.round((Math.atan2(w.x, -w.y) / 6.283) * 8) + 8) % 8; if (c !== w.c) { w.c = c; w.i = (o.wIdx || {})[c] || 0; drawWheel(o); sfx('craft'); } }
function wheelStep(o, d) { const w = o.wheel, n = WHEEL[w.c].p.length; w.i = (w.i + d + n) % n; o.wIdx = o.wIdx || {}; o.wIdx[w.c] = w.i; drawWheel(o); }
function drawWheel(o) {
  const w = o.wheel, C = 235, R1 = 226, R0 = 96, pt = (a, r) => `${C + Math.sin(a) * r} ${C - Math.cos(a) * r}`; let ps = '', cs = '';
  WHEEL.forEach((c, i) => { const a0 = (i - .485) / 8 * 6.283, a1 = (i + .485) / 8 * 6.283, a = i / 8 * 6.283, q = c.p[(o.wIdx || {})[i] || 0]; ps += `<path class="${i === w.c ? 'on' : ''}" d="M${pt(a0, R1)}A${R1} ${R1} 0 0 1 ${pt(a1, R1)}L${pt(a1, R0)}A${R0} ${R0} 0 0 0 ${pt(a0, R0)}Z"/>`; cs += `<div class="wc" style="left:${C + Math.sin(a) * 164}px;top:${C - Math.cos(a) * 164}px"><img src="${pieceIcon(wId(q), wSh(q))}" alt="">${c.n}</div>`; });
  const L = WHEEL[w.c].p, q = L[w.i], id = wId(q), n = canHave(id), r = RC.find(x => x.o === id);
  o.hud.wheel.innerHTML = `<div class="wh"><svg viewBox="0 0 470 470">${ps}</svg>${cs}<div class="wm"><img src="${pieceIcon(id, wSh(q))}" alt=""><b>${esc(pieceName(id, wSh(q)))}</b><small>${n ? `${n} to build with` : r ? 'Needs ' + Object.entries(r.i).filter(([k, c]) => haveAll(+k) < c).map(([k, c]) => `${c} ${esc(nameOf(+k).toLowerCase())}`).slice(0, 2).join(', ') + (r.st && !nearSt(r.st) ? ` at a ${STN[r.st]}` : '') : 'None left'}</small></div><div class="wr">${L.map((x, i) => `<i class="${i === w.i ? 'on' : ''}${canHave(wId(x)) ? '' : ' no'}"><img src="${pieceIcon(wId(x), wSh(x))}" alt=""></i>`).join('')}</div></div>`;
}
function pickPiece(q) {
  const id = wId(q), o = curPl; if (!(inv[id] > 0) && !autoMake(id)) { const r = RC.find(x => x.o === id); msg(r ? `${nameOf(id)}: needs ${Object.entries(r.i).map(([k, c]) => `${c} ${nameOf(+k).toLowerCase()}`).join(', ')}${r.st ? ` at a ${STN[r.st]}` : ''}.` : `No ${nameOf(id).toLowerCase()} left.`); sfx('deny'); return; }
  let s = hotbar.indexOf(id); if (s < 0) { const L = lockOf(); s = o.wSlot != null && !L[o.wSlot] && o.wPiece != null && hotbar[o.wSlot] === o.wPiece ? o.wSlot : hotbar.findIndex((h, i) => h == null && !L[i]); if (s < 0) s = hotbar.findIndex((h, i) => h != null && isBlock(h) && !L[i]); if (s < 0) s = sel; hotbar[s] = id; }
  o.wSlot = s; o.wPiece = id; o.bShape = wSh(q); o.bFor = id; sel = s; renderHot(); showNameText(pieceName(id, o.bShape)); sfx('craft');
}
const heldShape = id => curPl.bFor === id ? curPl.bShape : 0;
const shapeNow = id => { const s = heldShape(id); return s === S_ ? (Math.abs(dirV.x) > Math.abs(dirV.z) ? (dirV.x > 0 ? 4 : 6) : (dirV.z > 0 ? 3 : 5)) : s || 0; };

/* ---------- placing ---------- */
function canPlaceAt(x, y, z, id) {
  if (x < 0 || z < 0 || x >= W || z >= D || y < 1 || y >= H - 1) return false; const cur = get(x, y, z); if (cur && !WAT[cur] && !PLN[cur]) return false; const B = BL[id];
  if (B.crop) return false; if (id === 24 && ![1, 2, 57, 16].includes(get(x, y - 1, z))) return false; if (B.pl && !OPQ[get(x, y - 1, z)] && !ROOF[get(x, y - 1, z)]) return false; const tall = id === 31; if (tall && get(x, y + 1, z) && !PLN[get(x, y + 1, z)]) return false;
  const ov = b => x + 1 > b.pos.x - b.w / 2 && x < b.pos.x + b.w / 2 && z + 1 > b.pos.z - b.w / 2 && z < b.pos.z + b.w / 2 && y + (tall ? 2 : 1) > b.pos.y + .02 && y < b.pos.y + b.h;
  return NSL[id] || !(players.some(pl => ov(pl.P)) || mobs.some(ov) || villagers.some(ov) || animals.some(ov));
}
function placeAt(x, y, z, id, sh, grp) { if (!canPlaceAt(x, y, z, id)) return false; if (!(inv[id] > 0) && !autoMake(id)) return false; const was = get(x, y, z); setBlock(x, y, z, id); if (id === 31) setBlock(x, y + 1, z, 31); if (sh && OPQ[id] && !PROP[id]) setShape(x, y, z, sh); inv[id]--; grp.push([x, y, z, id, was]); stats.placed[id] = (stats.placed[id] || 0) + 1; return true; }
function settleInv(id) { if (!(inv[id] > 0)) { delete inv[id]; if (!(curPl.bFor === id && autoMake(id))) { const L = lockOf(); hotbar = hotbar.map((h, i) => h === id && !L[i] ? null : h); } } renderHot(); }
function placeBlock(id) {
  const h = curHit; if (!h || !h.n) return; let x = h.x + h.n[0], y = h.y + h.n[1], z = h.z + h.n[2]; if (PLN[h.id]) { x = h.x; y = h.y; z = h.z; }
  if (id === 24 && ![1, 2, 57, 16].includes(get(x, y - 1, z))) { msg('Plant saplings on grass or dirt.'); return; }
  const grp = []; if (!placeAt(x, y, z, id, shapeNow(id), grp)) return; settleInv(id); sfx('place'); swing(true); curPl.undo = curPl.undo || []; curPl.undo.push(grp); if (curPl.undo.length > 30) curPl.undo.shift();
  if (id === 85) msg('A campfire! Stand near it to cook fish and stew.'); if (id === 49) foundVillage(x, y, z); if (id === 13) msg('A forge! Stand near it to smelt and forge.');
  const solo = PROP[id] && id !== 50 && id !== 221 && id !== 220 && id !== 216 && id !== 214 && id !== 56 || PLN[id] && id !== 220; if (!solo) curPl.dragB = { s: [x, y, z], id, sh: shapeNow(id), grp, cells: [], t: 0 };
}
function dragCells(o) { // from where the drag began to where the knight now looks
  const D_ = o.dragB, s = D_.s, e = camera.position, d = dirV, floor = bMode(D_.id) === 'floor', out = [], lim = 15; D_.t += .016;
  if (floor) { let t = (s[1] + .5 - e.y) / d.y; if (!(t > 0) || t > 40) t = 12; const X = clamp(Math.floor(e.x + d.x * t) - s[0], -lim, lim), Z = clamp(Math.floor(e.z + d.z * t) - s[2], -lim, lim); for (let i = 0; i <= Math.abs(X); i++) for (let j = 0; j <= Math.abs(Z); j++) out.push([s[0] + i * Math.sign(X), s[1], s[2] + j * Math.sign(Z)]); }
  else { const alongX = Math.abs(d.z) >= Math.abs(d.x), a = alongX ? 0 : 2, c = alongX ? 2 : 0, de = [d.x, d.y, d.z], ee = [e.x, e.y, e.z]; let t = (s[c] + .5 - ee[c]) / de[c]; if (!(t > 0) || t > 40) t = 12; const A = clamp(Math.floor(ee[a] + de[a] * t) - s[a], -lim, lim), Y = clamp(Math.floor(ee[1] + de[1] * t) - s[1], 0, 9); for (let y = 0; y <= Y; y++) for (let i = 0; i <= Math.abs(A); i++) { const q = s.slice(); q[a] += i * Math.sign(A); q[1] += y; out.push(q); } }
  return out.filter(q => !(q[0] === s[0] && q[1] === s[1] && q[2] === s[2])).slice(0, 160);
}
const bMode = id => (curPl.bMode && curPl.bModeFor === id) ? curPl.bMode : FLOORY.has(id) || heldShape(id) === 1 ? 'floor' : 'wall';
function dragEnd() { const o = curPl, D_ = o.dragB; if (!D_) return; o.dragB = null; const cells = D_.cells || []; if (!cells.length || dead) return; let n = 0; for (const q of cells) if (placeAt(q[0], q[1], q[2], D_.id, D_.sh, D_.grp)) n++; settleInv(D_.id); if (n) { sfx('place'); showNameText(`${n + 1} placed · Z to undo`); } }
function undoBuild() { const u = curPl.undo; if (!u || !u.length) { showNameText('Nothing to undo'); return; } const g = u.pop(); let n = 0; for (const [x, y, z, id, was] of g.slice().reverse()) { if (get(x, y, z) !== id) continue; if (id === 33 && chests[vkey(x, y, z)] && Object.keys(chests[vkey(x, y, z)]).length) { msg('That chest still holds things.'); continue; } if (id === 31 && get(x, y + 1, z) === 31) setBlock(x, y + 1, z, 0); setBlock(x, y, z, WAT[was] ? was : 0); inv[id] = (inv[id] || 0) + 1; stats.placed[id] = Math.max(0, (stats.placed[id] || 0) - 1); n++; } renderHot(); sfx('deny'); showNameText(n ? `Took back ${n}` : 'Nothing to undo'); }

/* ---------- ghosts ---------- */
const ghostMats = isoMats.map(m => { const c = m.clone(); c.uniforms = Object.assign({}, m.uniforms, THREE.UniformsUtils.clone(THREE.UniformsLib.lights), { uTint: { value: new THREE.Color(.5, 1, .6) } }); c.fragmentShader = m.fragmentShader.replace(/void main\(\)\{/, 'uniform vec3 uTint; void main(){').replace(/\}\s*$/, 'gl_FragColor.rgb = mix(gl_FragColor.rgb, uTint, 0.38); gl_FragColor.a = 0.62; }'); c.transparent = true; c.depthWrite = true; return c; });
const ghosts = [0, 1].map(i => { const g = new THREE.Group(); g.visible = false; scene.add(g); const b = new THREE.InstancedMesh(new THREE.BoxGeometry(1.01, 1.01, 1.01), new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: .3, depthWrite: false }), 170); b.count = 0; b.frustumCulled = false; b.layers.set(10 + i); scene.add(b); return { g, b, key: '' }; });
const _gm = new THREE.Matrix4();
function updateBuild() {
  const o = curPl, G = ghosts[o.i], id = held(), blk_ = id != null && isBlock(id) && !dead && !panel && !o.wheel; let hint = '';
  if (o.dragB) { if (!blk_ || id !== o.dragB.id) o.dragB = null; else { const c = o.dragB.cells = dragCells(o), max = canHave(id); let n = 0; for (const q of c) { if (n >= max || !canPlaceAt(q[0], q[1], q[2], id)) continue; _gm.makeTranslation(q[0] + .5, q[1] + .5, q[2] + .5); G.b.setMatrixAt(n++, _gm); } G.b.count = n; G.b.instanceMatrix.needsUpdate = true; G.g.visible = false; hint = n ? `<b>${n + 1}</b> ${esc(nameOf(id).toLowerCase())} · let go to build · R for ${bMode(id) === 'wall' ? 'floor' : 'wall'}` : ''; } }
  if (!o.dragB) { G.b.count = 0; const h = curHit; if (!blk_ || !h || !h.n || lookEnt) G.g.visible = false; else {
    let x = h.x + h.n[0], y = h.y + h.n[1], z = h.z + h.n[2]; if (PLN[h.id]) { x = h.x; y = h.y; z = h.z; } const sh = shapeNow(id), k = id + '_' + sh; if (G.key !== k) { G.key = k; while (G.g.children.length) G.g.remove(G.g.children[0]); for (const [q, m] of isoMeshes(id, OPQ[id] && !PROP[id] ? sh : 0)) { const me = new THREE.Mesh(q, ghostMats[m]); me.layers.set(10 + o.i); me.renderOrder = 3; G.g.add(me); } }
    const ok = canPlaceAt(x, y, z, id); G.g.visible = true; G.g.position.set(x, y + (PLN[id] ? groundOff(x + .5, y, z + .5) : 0), z); for (const m of ghostMats) m.uniforms.uTint.value.setRGB(...(ok ? [.55, 1, .6] : [1, .3, .22])); G.ok = ok; } }
  if (o._bh !== hint) { o._bh = hint; hx('bhint').innerHTML = hint; }
}
const SORTB = id => { if (id == null) return 99; const it = IT[id]; if (!it) return id === 51 ? 7 : 6; return { sword: 0, pick: 1, bow: 2, xbow: 2.5, hoe: 3, rod: 3.5, chisel: 4, bp: 4.2, home: 4.5, bucket: 4.6 }[it.k] ?? (it.food ? 8 : 5); };
function sortBelt() { const L = lockOf(), free = hotbar.map((h, i) => i).filter(i => !L[i]), v = free.map(i => hotbar[i]).sort((a, b) => SORTB(a) - SORTB(b)); free.forEach((i, k) => hotbar[i] = v[k]); renderHot(); }

/* ---------- six looks for a knight ---------- */
const lookPics = {};
function lookHTML() { const lk = armour ? IT[armour].look : 0, sw = [114, 113, 112, 111, 110].find(i => inv[i]) || 110;
  return `<p class="hint">Shown in the armour thou wearest now. Colours, emblem and face change; strength does not.</p><div class="looks">${LOOKS.map((q, i) => { const k = [i, lk, sw].join(); lookPics[k] = lookPics[k] || poseKnight(i, lk, sw, 210, 270).toDataURL(); return `<button class="lk${curPl.skin === i ? ' on' : ''}" data-act="lk-set" data-i="${i}"><img src="${lookPics[k]}" alt=""><b>${q.n}</b><small>${curPl.skin === i ? 'Wearing now' : q.d}</small></button>`; }).join('')}</div><p style="margin:14px 0 0"><button class="bb sm" data-act="lk-back">Back to pack</button></p>`; }
onPanel('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
  if (a === 'look') openPanel('look'); else if (a === 'lk-back') openPanel('craft');
  else if (a === 'lk-set') { curPl.skin = +b.dataset.i; dressKnight(curPl, armour ? IT[armour].look : 0); curPl.model.userData.toolId = -1; buildVM(held()); renderPortrait(); sfx('clang'); renderPanel(); save(); } });
