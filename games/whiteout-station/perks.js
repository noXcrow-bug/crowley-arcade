/* Whiteout Station rations: after every second wave each player picks one of three. They last one night and stack up, so no two runs play alike. */
const PERKS = {
  quick: ['Quick Hands', 'Reload a third faster'], legs: ['Long Legs', 'Dash farther, and again sooner'], parka: ['Thick Parka', 'Half again as much health'], pockets: ['Deep Pockets', 'Carry half again as many spare rounds, filled now'],
  eye: ['Steady Eye', 'Headshots hit a third harder'], scav: ['Scavenger', '3 extra scrap for every kill'], coals: ['Hot Coals', 'The furnace burns fuel much slower'], carp: ['Carpenter', 'Planks go up twice as fast and cost nothing'],
  wind: ['Second Wind', 'Get back up once when you would have gone down'], brittle: ['Brittle Bones', 'Arms and legs snap off twice as easily'], hatchet: ['Heavy Hatchet', 'It hits far harder, and a kill heals you'], last: ['Last Word', 'The last round in the gun does double damage']
};
function has(k) { return !!(P.perks && P.perks.has(k)); }
function anyHas(k) { return live().some(p => p.perks && p.perks.has(k)); }
function hpMax() { return has('parka') ? 150 : 100; }
function resOf(g) { return Math.round(g.def.res * (g.tuned ? 1.5 : 1) * (has('pockets') && !g.def.heavy ? 1.5 : 1)); }
function perkReset() { P.perks = new Set(); P.offer = null; P.owed = []; h('perk').hidden = true; perkList(); }
function perkList() { h('perks').innerHTML = [...P.perks].map(k => `<li>${PERKS[k][0]}</li>`).join(''); }
/* going down with Second Wind: everything near you is thrown back and you keep your feet */
function secondWind() { if (!has('wind')) return false; P.perks.delete('wind'); perkList(); P.hp = 60; P.hurtT = 0; Snd.steam(); S.shake = 1; for (const E of G.enemies) if (!E.dead) { const x = E.g.position.x - P.pos.x, z = E.g.position.z - P.pos.z, d = Math.hypot(x, z) || 1; if (d < 5) { E.stag = 1.4; E.land = 0; E.vx += x / d * 9; E.vz += z / d * 9; } } for (let i = 0; i < 10; i++) puff(P.pos.x + rnd(-1, 1), P.pos.y + rnd(0.3, 1.5), P.pos.z + rnd(-1, 1), 1.2, 0.7, 0xffd9a0, 0.4); say('Second Wind', 'Back on your feet. That was the only one.'); return true; }
function offer(kept) { const L = Object.keys(PERKS).filter(k => !P.perks.has(k)); if (!L.length) return; for (let i = L.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [L[i], L[j]] = [L[j], L[i]]; } P.offer = [...new Set([...(kept || []).filter(k => L.includes(k)), ...L])].slice(0, 3); P.offerAt = G.time; P.shop = true; P.sel = 0; cur().rel = null; P.ads = 0; P.ms.r = false; h('perk').hidden = false; h('shop').hidden = true; h('say').className = 'say'; drawShop(); }
/* not now: the same three cards wait for you, and come back with E in any quiet spell */
function tuck() { P.owed.push(P.offer); P.offer = null; P.shop = null; P.sel = 0; P.ms.lp = true; h('perk').hidden = true; say('Saved for later', `Press ${pad ? 'X' : 'E'} between waves to pick`); }
{ const raw = target; target = function () { return raw() || (!P.down && P.owed.length && G.lull > 0 ? { text: isPart(P.owed[0][0]) ? 'Pick your gun part' : 'Pick your ration', act() { offer(P.owed.shift()); } } : null); }; }
function takePerk(k) { P.perks.add(k); P.offer = null; P.shop = null; P.sel = 0; h('perk').hidden = true; P.ms.lp = true; perkList(); Snd.sting(true); Snd.take('lift0', { v: 0.6 }); if (k === 'parka') P.hp = 150; if (k === 'pockets') refill(); say(PERKS[k][0], PERKS[k][1]); tally('perks'); hud(); }
{ const d = drawShop, m = shopMove, b = shopBuy, c = closeShop;
  drawShop = function () { if (!P.offer) return d(); h('cards').innerHTML = P.offer.map((k, i) => `<li class="${i === P.sel ? 'on' : ''}"><small>${i + 1}</small><b>${PERKS[k][0]}</b><span>${PERKS[k][1]}</span></li>`).join(''); };
  shopMove = function (n) { if (!P.offer) return m(n); P.sel = (P.sel + n + P.offer.length) % P.offer.length; Snd.metal(1300, 0.25, 0.02); drawShop(); };
  shopBuy = function () { if (!P.offer) return b(); if (G.time - P.offerAt > 0.7) takePerk(P.offer[P.sel] || P.offer[0]); };   // a beat of grace, so the shot that ended the wave can't pick for you
  closeShop = function () { if (!P.offer) c(); }; }
/* the clock between waves waits while anyone is choosing, but not forever */
{ const raw = waveStep; waveStep = function (dt) {
  const L = live(), was = G.held; if (G.offerIn > 0 && (G.offerIn -= dt) <= 0) all(() => { if (!P.down && !P.offer) offer(); });
  const open = L.filter(p => p.offer); if (open.length) { if (G.rescue > 0 || G.time - open[0].offerAt > 45) open.forEach(p => { const o = P; as(p); takePerk(p.offer[p.sel]); as(o); }); else if (G.lull > 0) return; }
  raw(dt); if (G.held !== was && G.held % 2 === 0) G.offerIn = 1.6; }; }
