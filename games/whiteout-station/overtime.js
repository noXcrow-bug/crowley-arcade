/* Whiteout Station Overtime: what happens after you beat the Operator. Laps of five waves, the Operator again on the fifth, one twist a lap,
   and a gun part to pick after every wave. Parts last until you go down. Each time you beat the Operator one more kind of part can turn up, for good. */
const lv = (n, one, more) => n > 1 ? more : one;
const PART = {
  barrel: ['Long barrel', 'Rounds go through one more body and hit harder at range', (d, n) => { d.pen += n; d.range *= 1 + 0.3 * n; }],
  mag: ['Big magazine', 'Half again as many rounds before you reload', (d, n) => { if (d.load === 'break') { d.reload *= Math.pow(0.72, n); d.res = Math.round(d.res * (1 + 0.5 * n)); } else { d.mag = Math.ceil(d.mag * (1 + 0.5 * n)); d.res = Math.round(d.res * (1 + 0.25 * n)); } }],
  action: ['Slick action', 'Fires 20% faster', (d, n) => { d.rate = Math.max(0.05, d.rate * Math.pow(0.83, n)); }],
  hot: ['Hot loads', '25% more damage', (d, n) => { d.dmg *= 1 + 0.25 * n; }],
  splinter: ['Splinter rounds', 'A kill throws shards into whoever is beside it'],
  ringer: ['Bell ringer', 'A headshot stuns everything close by'],
  ember: ['Ember rounds', 'Hits set them alight', (d, n) => { d.burn = Math.max(d.burn || 0, 1 + n); }],
  coupler: ['Quick coupling', 'Reloads a third faster', (d, n) => { d.reload *= Math.pow(0.72, n); }],
  feeder: ['Thrifty feed', 'A headshot puts a round back in the gun'],
  magnet: ['Scrap magnet', '3 more scrap for every kill with this gun']
}, BASE = 4, PKEYS = Object.keys(PART);
save.parts = Math.max(BASE, save.parts || BASE); const openParts = () => PKEYS.slice(0, Math.min(PKEYS.length, save.parts));
/* returns the part that just opened, or null when they all have */
function unlockPart() { if (save.parts >= PKEYS.length) return null; const k = PKEYS[save.parts++]; return k; }
const isPart = k => typeof k === 'string' && k[1] === ':', mainGun = () => { const g = cur(); return g && !g.def.heavy ? g : P.guns[0]; };
function refit(g) { const d = { ...g.raw }; for (const k in g.parts) if (PART[k][2]) PART[k][2](d, g.parts[k]); g.def = d; }
function fitPart(g, k) { g.raw = g.raw || g.def; g.parts = g.parts || {}; const first = !g.parts[k]; g.parts[k] = (g.parts[k] || 0) + 1; refit(g); g.mag = magOf(g); g.res = resOf(g); g.rel = null; if (first) partMesh(g, k); }
/* each part shows on the gun */
function partMesh(g, k) { const m = g.p.muz, b = g.body, z = m[2]; if (k === 'barrel') cy(b, 0.0135, 0.12, M.brass, m[0], m[1], z - 0.05, 0, 16); else if (k === 'mag') bx(b, 0.012, 0.03, 0.06, M.brass, 0.022, -0.02, -0.03); else if (k === 'action') bx(b, 0.006, 0.01, 0.07, M.bright, 0.02, 0.03, 0); else if (k === 'hot') cy(b, 0.0155, 0.016, chm('hotring', 0xd8421a, 0.4, 0.4), m[0], m[1], z * 0.86, 0, 16); else cy(b, 0.0148, 0.01, M.brass, m[0], m[1], z * (0.8 - Object.keys(g.parts).length * 0.05), 0, 16); }
{ const raw = tune; tune = function (g) { if (!g.parts) return raw(g); g.def = g.raw; raw(g); g.raw = g.def; const p = g.parts; g.parts = {}; for (const k in p) { g.parts[k] = p[k]; partMesh(g, k); } refit(g); g.mag = magOf(g); g.res = resOf(g); }; }
function partOffer(kept) {
  const g = mainGun(); if (!g) return; const n = Object.keys(g.parts || {}).length, L = (n >= 3 ? Object.keys(g.parts) : openParts()).map(k => 'p:' + k); for (let i = L.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [L[i], L[j]] = [L[j], L[i]]; } const nk = G.newPart && n < 3 ? 'p:' + G.newPart : null; if (nk) { L.sort((a, b) => (b === nk) - (a === nk)); G.newPart = null; }
  P.offer = [...new Set([...(kept || []).filter(k => L.includes(k)), ...L])].slice(0, 3); P.offerAt = G.time; P.shop = true; P.sel = 0; g.rel = null; P.ads = 0; P.ms.r = false; h('perk').hidden = false; h('shop').hidden = true; h('say').className = 'say'; drawShop();
}
{ const raw = offer; offer = function (kept) { return (kept ? isPart(kept[0]) : G.ot) ? partOffer(kept) : raw(kept); }; }
{ const raw = drawShop; drawShop = function () { const p = P.offer && isPart(P.offer[0]), t = h('perk').querySelector('h3'); if (P.offer) t.textContent = p ? `Pick a part for your ${mainGun().def.name}` : 'Pick a ration'; if (P.offer) h('perk').querySelector('p').textContent = `Left and right to choose, ${pad ? 'A' : K('use') + ' or click'} to take it, or press 1, 2 or 3. ${p ? 'Parts stay on that gun until you go down.' : 'It lasts the night.'} The next wave waits for you. Esc saves it for later.`; if (!p) return raw(); const g = mainGun(); h('cards').innerHTML = P.offer.map((q, i) => { const k = q.slice(2), n = (g.parts || {})[k] || 0; return `<li class="${i === P.sel ? 'on' : ''}"><small>${i + 1}${n ? ` · upgrade to level ${n + 1}` : ''}</small><b>${PART[k][0]}</b><span>${PART[k][1]}</span></li>`; }).join(''); }; }
{ const raw = takePerk; takePerk = function (k) { if (!isPart(k)) return raw(k); k = k.slice(2); const g = mainGun(); P.offer = null; P.shop = null; P.sel = 0; h('perk').hidden = true; P.ms.lp = true; fitPart(g, k); Snd.sting(true); Snd.act(g, 'shut', 1.2); say(PART[k][0], `Level ${g.parts[k]} on your ${g.def.name}`); tally('parts'); hud(); }; }
{ const raw = hud; hud = function () { raw(); const g = cur(); if (g && g.parts) h('kills').textContent = Object.entries(g.parts).map(([k, n]) => PART[k][0] + (n > 1 ? ' ' + n : '')).join(' · '); }; }
/* the parts that act on a hit or a kill */
{ const raw = damage; let deep = 0; damage = function (E, amt, kind, dir, pt, parts) {
  const g = cur(), p = !deep && !G.axe && g && g.parts, was = E.dead; raw(E, amt, kind, dir, pt, parts); if (!p || E.kind === 'operator') return; const at = E.g.position, near2 = r => G.enemies.filter(o => o !== E && !o.dead && o.kind !== 'operator' && Math.hypot(o.g.position.x - at.x, o.g.position.z - at.z) < r && Math.abs(o.g.position.y - at.y) < 1.5);
  if (kind === 'head') { if (p.ringer) { near2(2.6 + p.ringer * 0.5).forEach(o => { o.stag = Math.max(o.stag, 0.9 + p.ringer * 0.3); o.land = 0; }); if (near2(3).length) Snd.bell(1, 0.35); } if (p.feeder && g.mag < magOf(g)) { g.mag = Math.min(magOf(g), g.mag + p.feeder); hud(); } }
  if (!was && E.dead) { if (p.magnet) { P.scrap += 3 * p.magnet; hud(); } if (p.splinter) { deep = 1; near2(2.4).slice(0, 5).forEach(o => { const q = o.g.position, d = new V3(q.x - at.x, 0, q.z - at.z).normalize(); raw(o, dmgOf(g) * (g.def.pellets > 1 ? 4 : 1) * 0.45 * p.splinter, 'body', d, new V3(q.x, q.y + 1.1 * o.k.s, q.z)); }); deep = 0; } }
}; }

/* ---------- laps and twists ---------- */
const TWIST = { rush: ['Skitter rush', 'Most of them are Skitters'], frost: ['Hard frost', 'Twice the Glaziers'], cold: ['Dead cold', 'The furnace burns much faster'], plates: ['Shield wall', 'Bulwarks everywhere'], boards: ['Rotten boards', 'Your shutters start each wave half gone'], callers: ['Party line', 'A Caller in every wave'] };
const twistOrder = () => Object.keys(TWIST).sort(() => Math.random() - 0.5), twist = () => G.ot ? G.ot.tw[(G.ot.lap - 1) % G.ot.tw.length] : '';
/* how tough the Rimed are. Past the win they toughen at half the pace, and numbers and twists do the rest */
function tough(w) { return G.ot ? Math.pow(1.13, G.ot.w0 - 1) * Math.pow(1.06, w - G.ot.w0) : Math.pow(1.13, w - 1); }
{ const raw = nextWave; nextWave = function () {
  if (!G.ot) return raw(); const o = G.ot; o.w++; if (o.w > 4) { G.wave++; G.lull = 0; G.toSpawn = 0; FN.st = 'fight'; FN.t = 0; const L = o.lap, E = spawnOperator({ knee: L % 2, board: L % 3 }), c = beatC(); E.g.position.set(c.x - 4, 0, c.z + 24); E.g.rotation.y = Math.PI; E.cd = 2; E.ringCd = 10; $('boss').hidden = false; Snd.sting(false); Snd.bell(4); all(() => say('It\'s calling back', 'The Operator, tougher, with its weak spots moved')); return all(hud); }
  raw(); G.toSpawn = Math.min(75, G.toSpawn); if (twist() === 'callers') G.callerDue = true; if (twist() === 'boards') shutters.forEach(s => { while (s.planks > 2) { s.planks--; s.meshes[s.planks].visible = false; } }); all(() => say(`Lap ${o.lap}, wave ${o.w} of 5`, o.w === 1 ? TWIST[twist()].join(': ') : TWIST[twist()][0])); }; }
{ const raw = pick; pick = function () { const t = twist(), r = Math.random(); if (t === 'rush' && r < 0.62) return 'skitter'; if (t === 'plates' && r < 0.42) return 'bulwark'; if (t === 'frost' && r < 0.2 && G.enemies.filter(E => !E.dead && E.kind === 'glazier').length < 6) return 'glazier'; return raw(); }; }
{ const raw = waveStep; waveStep = function (dt) { if (twist() === 'cold' && !(G.lull > 0)) G.heat = Math.max(0, G.heat - dt * 0.6); const was = G.held; raw(dt); if (G.ot && !FN.st && G.held !== was) G.offerIn = 1.6; }; }
function lapDone() { const o = G.ot; FN.st = ''; G.held = G.wave; gain(XP.wave(G.wave)); G.lull = 26; o.done = o.lap; save.lap = Math.max(save.lap || 0, o.lap); if (G.wave > save.best) save.best = G.wave; store(); medalCheck(false); Snd.sting(true); all(p => { P.hp = hpMax(); p.flares = 6; refill(); say(`Lap ${o.lap} done`, G.newPart ? `New part opened for good: ${PART[G.newPart][0]}` : 'It keeps getting harder from here'); hud(); }); o.lap++; o.w = 0; G.offerIn = 3; }
{ const raw = screen; screen = function (dt) { raw(dt); if (G.ot && !FN.st) { const n = G.toSpawn + G.enemies.filter(E => !E.dead).length; txt('left', G.lull > 0 ? `Lap ${G.ot.lap} · next wave in ${Math.ceil(G.lull)}` : `Lap ${G.ot.lap} · ${n} left`); } }; }
