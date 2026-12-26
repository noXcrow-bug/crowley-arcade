/* Whiteout Station workbench: the screen for buying guns. Brushed steel, a real render of every gun in the finish you are wearing,
   and bars that compare it with the gun you would hand over. The prices and rules live in game.js; this only draws them. */
const SHELFN = { 1: 'First shelf', 2: 'Second shelf', 3: 'Top shelf' }, PICS = new Map();
const picCam = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 10), picS = new T.Scene(); picS.environment = envT;
{ const a = new T.HemisphereLight(0xc4d6ec, 0x5a3c26, 1.7), k = new T.DirectionalLight(0xffdcb4, 3.4), r = new T.DirectionalLight(0x8fc4ff, 2.2); k.position.set(2, 3, 1); r.position.set(1, 0.4, -3); picS.add(a, k, r); }
const PW = 640, PH = 200, picM = pass('uniform sampler2D s;void main(){vec4 c=texture2D(s,uv0);vec3 q=c.a>.001?c.rgb/c.a:vec3(0.);q=q*1.15;q=q*(2.51*q+.03)/(q*(2.43*q+.59)+.14);gl_FragColor=vec4(pow(clamp(q,0.,1.),vec3(1./2.2)),c.a);}', { s: U(null) }); let picA = null, picB = null;
/* photograph a gun side on, on a clear background */
function gunPic(id, tuned) {
  const fin = save.wear.finish, key = id + ':' + fin + (tuned ? ':t' : ''); if (PICS.has(key)) return PICS.get(key); PICS.set(key, '');
  const g = makeGun(id), box3 = { a: new V3(1e9, 1e9, 1e9), b: new V3(-1e9, -1e9, -1e9) }; g.p.lh.visible = g.p.rh.visible = false; dress(g.root, false); if (g.charm) g.charm.visible = false;
  if (tuned) g.body.traverse(o => { if ((o.userData.was || o.material) === (fin === 'factory' ? M.steel : M.dark)) o.material = M.tune || (M.tune = new T.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.95, roughness: 0.22 })); });
  g.root.rotation.set(0, 0.1, 0); picS.add(g.root); g.root.updateMatrixWorld(true); const hid = o => { for (; o; o = o.parent) if (!o.visible) return true; return false; };
  g.root.traverse(o => { if (!o.isMesh || hid(o)) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 1) { v1.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); for (const k of 'xyz') { box3.a[k] = Math.min(box3.a[k], v1[k]); box3.b[k] = Math.max(box3.b[k], v1[k]); } } });
  const w = (box3.b.z - box3.a.z) * 1.05, h2 = (box3.b.y - box3.a.y) * 1.12, H = Math.max(h2, w * PH / PW) / 2, W2 = H * PW / PH; Object.assign(picCam, { left: -W2, right: W2, top: H, bottom: -H }); picCam.position.set(3, (box3.a.y + box3.b.y) / 2, (box3.a.z + box3.b.z) / 2); picCam.lookAt(0, picCam.position.y, picCam.position.z); picCam.updateProjectionMatrix();
  picA = picA || new T.WebGLRenderTarget(PW, PH, { type: T.HalfFloatType, samples: 4 }); picB = picB || new T.WebGLRenderTarget(PW, PH, { depthBuffer: false });
  const col = R.getClearColor(new T.Color()), al = R.getClearAlpha(); try { R.setClearColor(0, 0); R.setRenderTarget(picA); R.clear(); R.render(picS, picCam); picM.uniforms.s.value = picA.texture; blit(picM, picB); const d = new Uint8Array(PW * PH * 4); R.readRenderTargetPixels(picB, 0, 0, PW, PH, d); const c = document.createElement('canvas'); c.width = PW; c.height = PH; const x = c.getContext('2d'), im = x.createImageData(PW, PH); for (let y = 0; y < PH; y++) im.data.set(d.subarray((PH - 1 - y) * PW * 4, (PH - y) * PW * 4), y * PW * 4); x.putImageData(im, 0, 0); PICS.set(key, c.toDataURL()); } catch (e) { console.warn(e); }
  R.setRenderTarget(null); R.setClearColor(col, al); picS.remove(g.root); g.root.traverse(o => { if (o.isMesh && !shared.has(o.geometry)) o.geometry.dispose(); }); return PICS.get(key);
}
/* take the pictures a few at a time as the night starts, so opening the bench never hitches */
{ const raw = nightReset; nightReset = function () { raw(); RACK.forEach((id, i) => setTimeout(() => gunPic(id), 400 + i * 160)); }; }

const mine2 = id => P.guns.find(g => g && g.id === id), STAT = [
  ['Damage', d => d.dmg * Math.max(1, d.pellets), v => Math.round(v), 0.5], ['Fire rate', d => 60 / Math.max(d.rate, 0.05), v => Math.round(v) + ' a minute', 0.6], ['Rounds', d => d.mag, v => Math.round(v), 0.7], ['Reach', d => d.range, v => Math.round(v) + ' m', 1], ['Pierces', d => d.pen, v => Math.round(v), 0.7]];
/* what a carried gun really does right now: tuning and parts included */
const realDef = g => g ? { ...g.def, dmg: dmgOf(g), mag: magOf(g) } : null;
const esc2 = (k, v) => { if (P.last['b' + k] !== v) { P.last['b' + k] = v; h(k).innerHTML = v; } };
function benchDraw() {
  const L = rows(), cost = r => r.flare ? 15 : r.ammo ? ammoCost(GUNS[r.id]) : priceOf(GUNS[r.id]), done = r => r.flare ? P.flares >= 6 : r.ammo && mine2(r.id).res >= resOf(mine2(r.id)); let shelf = 0, out = '';
  esc2('bkeys', pad ? '<span><kbd>▲</kbd><kbd>▼</kbd> Choose</span><span><kbd>A</kbd> Buy</span><span><kbd>B</kbd> Close</span>' : '<span><kbd>W</kbd><kbd>S</kbd> Choose</span><span><kbd>E</kbd> Buy</span><span><kbd>Esc</kbd> Close</span>');
  esc2('bscrap', `<b>${P.scrap}</b> scrap`);
  L.forEach((r, i) => {
    if (r.flare) return out += `<li class="bh">Supplies</li><li class="br" data-i="${i}"><i class="bflare"></i><b>Road flare<small>Burns, and draws them in</small></b><em class="${P.scrap < 15 && !done(r) ? 'poor' : ''}">${done(r) ? 'Full' : 15}</em></li>`; const d = GUNS[r.id], t = RACK.includes(r.id) ? d.tier : 0, own = mine2(r.id), lk = locked(r);
    if (t !== shelf || !i) { shelf = t; const n = t === G.shelf + 1 ? `${SHELF[t] - G.shelfK} more kills` : t > G.shelf ? 'Locked' : ''; out += `<li class="bh ${t > G.shelf ? 'bl' : ''}">${t ? SHELFN[t] : 'Your own'}<span>${n}</span></li>`; }
    out += `<li class="br ${lk ? 'shut' : ''} ${own ? 'own' : ''}" data-i="${i}"><img alt="" src="${gunPic(r.id, own && own.tuned && !own.def.fixed)}"><b>${d.name}<small>${own ? (done(r) ? 'Carrying, full' : `Carrying · ${own.mag} + ${own.res} rounds`) : d.cal}</small></b><em class="${!lk && !done(r) && P.scrap < cost(r) ? 'poor' : ''}">${lk ? '' : done(r) ? 'Full' : cost(r)}</em></li>`; });
  esc2('rows', out); const ul = h('rows'); ul.querySelectorAll('.br').forEach(e => e.classList.toggle('on', +e.dataset.i === P.sel));
  const r = L[P.sel], c = cost(r), lk = locked(r), k = pad ? 'A' : 'E'; let act, cls = '';
  if (lk) { const t = GUNS[r.id].tier, prev2 = RACK.filter(q => GUNS[q].tier >= G.shelf && GUNS[q].tier <= G.shelf).map(q => GUNS[q].name).join(', ').replace(/, ([^,]*)$/, ' or $1'); act = t === G.shelf + 1 ? `${SHELF[t] - G.shelfK} more kills with the ${prev2}` : `Open the ${SHELFN[t - 1].toLowerCase()} first`; cls = 'no'; } else if (done(r)) { act = r.flare ? 'You have all 6 flares' : 'Every round is full'; cls = 'no'; } else if (P.scrap < c) { act = `${c - P.scrap} scrap short`; cls = 'no'; } else act = `<kbd>${k}</kbd> ${r.flare ? 'Take a flare' : r.ammo ? 'Refill rounds' : 'Take it'} · ${c} scrap`;
  let card; if (r.flare) card = `<div class="bpic"><i class="bflare big"></i></div><h4>Road flare</h4><p>Burns for 8 seconds and draws the Rimed to it. You have ${P.flares} of 6, and get one more each wave.</p>`;
  else { const d0 = GUNS[r.id], own = mine2(r.id), d = own ? realDef(own) : d0, o = own ? null : swapped(), vs2 = own ? null : realDef(o || (cur().def.heavy ? P.guns[0] : cur())), all2 = [...RACK.map(q => GUNS[q]), ...P.guns.filter(g => g && !g.def.heavy).map(realDef)];
    card = `<div class="bpic"><img alt="" src="${gunPic(r.id, own && own.tuned && !own.def.fixed)}"></div><h4>${d0.name}${own && own.tuned && !own.def.fixed ? ' <u>Tuned</u>' : ''}</h4><p>${d0.cal}${d0.auto ? ', fully automatic' : ''}${d0.pellets > 1 ? `, ${d.pellets} pellets` : ''}</p><dl>${STAT.map(([n, f, show2, e]) => { const m = Math.max(...all2.map(f)), v = f(d), q = x => (Math.pow(Math.min(1, x / m), e) * 100).toFixed(1), w = vs2 ? f(vs2) : v, s = v > w * 1.02 ? 'up' : v < w * 0.98 ? 'dn' : ''; return `<div class="${s}"><dt>${n}</dt><dd><s style="width:${q(v)}%"></s>${vs2 ? `<i style="left:${q(w)}%"></i>` : ''}</dd><b>${show2(v)}</b></div>`; }).join('')}</dl><p class="bvs">${own ? '' : o ? `Hands over your ${o.def.name}${c < d0.cost ? `, ${d0.cost - c} scrap off` : ''}. The notch on each bar is the ${o.def.name}.` : `Goes in your empty slot. The notch on each bar is your ${(cur().def.heavy ? P.guns[0] : cur()).def.name}.`}</p>`; }
  esc2('bcard', card); esc2('bact', act); h('bact').className = 'bact ' + cls;
}
