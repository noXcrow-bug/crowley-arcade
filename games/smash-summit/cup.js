/* Smash Summit tournaments: everyone in the room, 2 to 4 controllers. Everybody plays two heats and climbs the mountain by points;
   the best climbers reach the summit and play the final. Loaded before game.js, which fills in CUP.ui. */
(function () {
'use strict';
const COLS = ['#ff4d3d', '#2f8bff', '#35c759', '#ffb800', '#a259ff', '#ff6fb5', '#13c2c2', '#ff7a1a', '#8bc220', '#5b6bff', '#9a5b34', '#6b7688'], PTS = [5, 3, 2, 1];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/* one round: everyone plays once, in groups as even as possible and never bigger than the number of controllers */
function round(ids, size, before) {
  const n = Math.ceil(ids.length / size); let best = null, bs = 1e9;
  for (let t = 0; t < 60; t++) { const o = shuffle(ids), g = Array.from({ length: n }, () => []); o.forEach((x, i) => g[i % n].push(x)); let s = 0; g.forEach(h => h.forEach((a, i) => h.slice(i + 1).forEach(b => { if (before.some(q => q.includes(a) && q.includes(b))) s++; }))); if (s < bs) { bs = s; best = g; } }
  return best;
}
const CUP = window.CUP = {
  on: false, d: null, COLS, PTS,
  /* who: [{name, char, col}], kind: 'smash' | 'race' | 'mix', pads: how many can play at once */
  make(who, kind, pads) {
    const ids = who.map((_, i) => i), a = round(ids, pads, []), b = round(ids, pads, a); if (b.length > 1 || a.length > 1) { const lastA = a[a.length - 1], k = b.findIndex(h => !h.some(x => lastA.includes(x))); if (k > 0) b.unshift(b.splice(k, 1)[0]); }
    CUP.d = { who: who.map((w, i) => Object.assign({ key: i, pts: 0, stars: 0, kos: 0, was: 0, crown: false }, w)), kind, pads, heats: a.concat(b).map((h, i) => ({ who: h, mode: kind === 'mix' ? (i % 2 ? 'race' : 'smash') : kind })), at: 0, done: false }; CUP.keep(); return CUP.d;
  },
  heat() { const d = CUP.d; return (d.now || []).map(q => q); },
  isFinal() { return CUP.d.at >= CUP.d.heats.length; },
  mode() { const d = CUP.d; return CUP.isFinal() ? (d.kind === 'race' ? 'race' : 'smash') : d.heats[d.at].mode; },
  table() { return CUP.d.who.slice().sort((a, b) => b.pts - a.pts || b.stars - a.stars || b.kos - a.kos || a.key - b.key); },
  finalists() { return CUP.table().slice(0, Math.min(CUP.d.pads, CUP.d.who.length)); },
  up() { return CUP.isFinal() ? CUP.finalists() : CUP.d.heats[CUP.d.at].who.map(k => CUP.d.who[k]); },
  crown(key) { CUP.d.who.forEach(w => w.crown = w.key === key); },
  /* riders for the match: the kids up now, plus easy computers so there are always at least three */
  riders() {
    const l = CUP.d.now.map((q, i) => { const w = CUP.d.who[q.key]; return { slot: i, dev: q.dev, char: w.char, hat: w.crown ? 'crown' : 'none', name: w.name, col: w.col, key: w.key, bot: false }; }), used = l.map(q => q.char);
    if (!CUP.isFinal()) while (l.length < 3) { const c = SIM.KEYS.find(k => !used.includes(k)); used.push(c); l.push({ slot: l.length, char: c, hat: 'none', bot: true, col: '#8b98ad' }); } return l;
  },
  /* res = the match result, best first */
  score(S, res) {
    const d = CUP.d; d.who.forEach(w => { w.was = w.pts; w.got = 0; }); const order = res.map(t => t.riders[0]).filter(r => !r.bot);
    if (CUP.isFinal()) { d.done = true; d.champ = order[0].key; d.podium = order.map(r => r.key).concat(CUP.table().map(w => w.key).filter(k => !order.some(r => r.key === k))); }
    order.forEach((r, i) => { const w = d.who[r.key]; w.stars += S.mode === 'smash' ? r.stars : 0; w.kos += r.kos; if (!d.done) { w.got = PTS[i]; if (S.mode === 'smash' && SIM.fighter(S) === r) w.got++; w.pts += w.got; } });
    d.at++; d.now = null; if (d.done) CUP.forget(); else CUP.keep();
  },
  keep() { try { localStorage.setItem('smash-summit.cup', JSON.stringify(Object.assign({}, CUP.d, { now: null }))); } catch (e) {} },
  forget() { try { localStorage.removeItem('smash-summit.cup'); } catch (e) {} },
  old() { try { const d = JSON.parse(localStorage.getItem('smash-summit.cup')); return d && d.who && !d.done ? d : null; } catch (e) { return null; } }
};
})();
