/* Merryfield: the park's rules. No drawing in here, so it can be run in Node to test the balance. */
(function (G) {
'use strict';
const MF = G.MF;
const DX = [0, 1, 0, -1], DZ = [1, 0, -1, 0];          // 0 south, 1 east, 2 north, 3 west
const MONTH = 80, DT = 0.1, FAR = 65535;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const by = l => Object.fromEntries(l.map((d, i) => (d.i = i, [d.id, d])));
MF.R = by(MF.RIDES); MF.S = by(MF.STALLS); MF.C = by(MF.SCENERY);
MF.MONTH = MONTH; MF.DX = DX; MF.DZ = DZ;

const SNAP = ['h', 'ground', 'path', 'pstyle', 'ql', 'sc', 'scr', 'prop', 'beauty', 'owner'], PLACE = ['x', 'z', 'W', 'D', 'r', 'y', 'all', 'ent', 'ext', 'entDoor', 'extDoor'];
function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function noise2(seed) {
  const h = (x, z) => { let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 1274126177) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const s = t => t * t * (3 - 2 * t);
  const v = (x, z) => { const X = Math.floor(x), Z = Math.floor(z), u = s(x - X), w = s(z - Z); return (h(X, Z) * (1 - u) + h(X + 1, Z) * u) * (1 - w) + (h(X, Z + 1) * (1 - u) + h(X + 1, Z + 1) * u) * w; };
  return (x, z) => v(x, z) * .6 + v(x * 2.1 + 9, z * 2.1 + 4) * .28 + v(x * 4.3, z * 4.3) * .12;
}
MF.rng = rng; MF.noise2 = noise2;

/* Heavier-worth-more curve: what an average guest feels a ride of this excitement is worth, in dollars. */
const rideWorth = e => .5 * e + .078 * e * e;

class Sim {
  constructor(o) {
    o = o || {};
    this.park = MF.PARKS.find(p => p.id === (o.park || 'meadow'));
    this.levelId = o.level || 'classic';
    this.N = o.size || this.park.size;
    this.seed = this.park.seed || (o.seed || 7);
    this.land = o.land || this.park.land;
    this.free = this.park.id === 'sandbox';
    this.R = rng(this.seed * 7919 + (o.salt || 0));
    const N = this.N, L = this.level;
    this.h = new Float32Array((N + 1) * (N + 1));
    this.ground = new Uint8Array(N * N); this.path = new Uint8Array(N * N); this.pstyle = new Uint8Array(N * N);
    this.owner = new Int16Array(N * N); this.sc = new Uint8Array(N * N); this.scr = new Uint8Array(N * N);
    this.prop = new Uint8Array(N * N); this.fill = new Uint8Array(N * N); this.smash = new Uint8Array(N * N);
    this.litter = new Uint8Array(N * N); this.puke = new Uint8Array(N * N); this.beauty = new Float32Array(N * N);
    this.qowner = new Int16Array(N * N); this.ql = new Uint8Array(N * N);   // ql: which way each queue tile was drawn
    this.b = []; this.guests = []; this.staff = []; this.nextId = 1; this.nextG = 1;
    this.t = 0; this.month = 0; this.startMonth = this.park.start; this.week = 0;
    this.cash = Math.round(this.park.cash * (this.free ? 1 : L.cash)); this.loan = this.park.loan; this.maxLoan = Math.max(10000, this.park.loan * 2);
    this.gate = 0; this.open = false; this.name = this.park.name;
    this.books = []; this.cur = this.blank(); this.hist = [];
    this.known = {}; this.research = {level: 1, done: 0, cats: {gentle: 1, thrill: 1, water: 1, coaster: 1}, next: null};
    MF.RIDES.forEach(r => { if (this.park.open === 'all' || this.park.open.includes(r.id)) this.known[r.id] = 1; });
    this.ads = []; this.awards = []; this.news = []; this.weather = {k: 'sun', t: 40, temp: 18}; this.show = 0; this.events = {next: MONTH * 2.2};
    this.stats = {visitors: 0, rides: 0, peak: 0, best: 0, found: 0}; this.rating = 300; this.parts = {}; this.done = null; this.lateNote = false;
    this.fields = new Map(); this.netV = 1; this.ghost = 0; this.listeners = []; this.undo = []; this.redo = []; this.says = {}; this.cap = 0; this.worth = 0;
    this.landV = 1; this.sceneV = 1; this.dirtV = 1; this.bV = 1;
    this.makeLand(); this.pickResearch(); this.wx();
  }
  get level() { return MF.LEVELS[this.levelId]; }
  blank() { return {gate: 0, rides: 0, stalls: 0, stock: 0, wages: 0, upkeep: 0, build: 0, ads: 0, research: 0, interest: 0, other: 0}; }
  on(f) { this.listeners.push(f); }
  emit(type, d) { for (const f of this.listeners) f(type, d || {}); }
  say(text, kind, at) { const n = {text, kind: kind || 'info', at: at || null, m: this.month, t: Math.round(this.t)}; this.news.unshift(n); if (this.news.length > 40) this.news.pop(); this.emit('news', n); }
  pay(n, cat) { if (this.free && n > 0) { this.cur[cat] -= n; return; } this.cash -= n; this.cur[cat] -= n; }
  earn(n, cat) { if (!this.free) this.cash += n; this.cur[cat] += n; }
  can(n) { return this.free || this.cash >= n; }
  idx(x, z) { return z * this.N + x; }
  inn(x, z) { return x >= 0 && z >= 0 && x < this.N && z < this.N; }
  vi(x, z) { return z * (this.N + 1) + x; }
  get dayPhase() { return (this.t / MONTH + .14) % 1; }                       // 0 dawn .. 0.6 dusk .. night
  get night() { const p = this.dayPhase; return p > .62 && p < .97; }
  get calMonth() { return (this.startMonth + this.month) % 12; }
  get year() { return 1 + Math.floor((this.startMonth + this.month) / 12); }
  get season() { const m = this.calMonth; return m === 11 || m < 2 ? 3 : m < 5 ? 0 : m < 8 ? 1 : 2; }   // spring summer autumn winter

  /* ---------- land ---------- */
  makeLand() {
    const N = this.N, n = noise2(this.seed + 3), n2 = noise2(this.seed + 77), L = this.land, c = N / 2;
    const gz = N - 1, gx = Math.floor(c);
    for (let z = 0; z <= N; z++) for (let x = 0; x <= N; x++) {
      const dx = (x - c) / c, dz = (z - c) / c, r = Math.max(Math.hypot(dx, dz) * .86, Math.max(Math.abs(dx), Math.abs(dz)) * .9);
      const edge = 1 - r + (n(x * .13, z * .13) - .5) * .22, v = n(x * .07 + 40, z * .07);
      let y;
      if (L === 'meadow') y = 1 + Math.max(0, v - .56) * 7 - (n2(x * .09, z * .09) > .72 && dz < .2 ? 2.6 : 0);
      else if (L === 'maple') y = 1 + Math.max(0, v - .42) * 9;
      else if (L === 'cove') { const isl = (a, b, s) => s - Math.hypot(dx - a, dz - b); const k = Math.max(isl(0, .42, .4), isl(-.48, -.28, .36), isl(.46, -.3, .37)) + (n(x * .12, z * .12) - .5) * .16; y = k > .05 ? 1 + Math.max(0, k - .22) * 5 : -1.2; }
      else if (L === 'gulch') { y = 1 + (v > .55 ? 3 : v > .47 ? 1.5 : 0); }
      else if (L === 'moor') y = v < .36 ? -.8 : 1 + Math.max(0, v - .55) * 8;
      else if (L === 'frost') y = 1 + Math.max(0, .35 - dz) * 2.6 + Math.max(0, v - .5) * 9 * (.4 + Math.max(0, -dz));
      else if (L === 'lake') { const k = Math.hypot(dx * .95, dz * 1.05 + .08) + (n(x * .1, z * .1) - .5) * .14; y = k < .36 ? -1.6 : 1 + Math.max(0, v - .58) * 6; }
      else if (L === 'crater') { const k = Math.hypot(dx, dz - .06); y = k < .52 ? 1 : k < .78 ? 1 + Math.sin((k - .52) / .26 * Math.PI * .5) * 5 : 6 - (k - .78) * 14; const gap = Math.abs(dx) < .16 && dz > .2; if (gap) y = Math.min(y, 1); y += (v - .5) * 1.2; }
      if (edge < .1) y = Math.min(y, 1); if (edge < .035 || Math.min(x, z, N - x, N - z) < 2) y = -1.6; else if (Math.min(x, z, N - x, N - z) < 4) y = Math.min(y, 1);
      const nearRoad = Math.abs(x - gx - .5) < 5 && z > N * .62; if (nearRoad) y = z > N - 3 || edge < .02 ? -1 : 1;
      this.h[this.vi(x, z)] = clamp(Math.round(y * 2) / 2, -2, 12);
    }
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
      const i = this.idx(x, z), lo = this.lo(x, z), hi = this.hi(x, z), v = n2(x * .11, z * .11);
      let g = {meadow: 0, maple: 0, cove: 0, gulch: 6, moor: 5, frost: 4, lake: 0, crater: 2}[L];
      if (L === 'crater' && v > .5) g = 0; if (L === 'meadow' && v > .6) g = 7; if (hi - lo > 1.4) g = 3; if (lo < .4) g = L === 'frost' ? 4 : L === 'moor' ? 2 : 1;
      this.ground[i] = g;
    }
    this.gx = gx; this.gz = gz;
    // the bridge in, and a small starter plaza
    for (let z = gz; z > gz - 9; z--) { this.path[this.idx(gx, z)] = 1; this.path[this.idx(gx + 1, z)] = 1; const st = this.lo(gx, z) < 0 ? 3 : 0; this.pstyle[this.idx(gx, z)] = this.pstyle[this.idx(gx + 1, z)] = st; }
    let gateZ = gz; while (gateZ > gz - 8 && this.lo(gx, gateZ) < .5) gateZ--; this.gateZ = gateZ;
    const kinds = {meadow: ['oak', 'bush', 'tulips', 'birch'], maple: ['maple', 'maple', 'birch', 'oak'], cove: ['palm', 'rock', 'bush'], gulch: ['cactus', 'rock', 'cactus'], moor: ['deadtree', 'grave', 'pine', 'rock'], frost: ['pine', 'pine', 'rock'], lake: ['cherry', 'oak', 'bush'], crater: ['pine', 'rock', 'bush']}[L];
    for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) {
      const i = this.idx(x, z); if (this.path[i] || this.lo(x, z) < .5 || (Math.abs(x - gx - .5) < 4 && z > gateZ - 6)) continue;
      if (this.R() < Math.max(0, n(x * .16 + 7, z * .16) - .5) * 1.5) this.addScene(i, MF.C[kinds[Math.floor(this.R() * kinds.length)]].i, Math.floor(this.R() * 4), true);
    }
  }
  lo(x, z) { const h = this.h, a = this.vi(x, z), b = a + this.N + 1; return Math.min(h[a], h[a + 1], h[b], h[b + 1]); }
  hi(x, z) { const h = this.h, a = this.vi(x, z), b = a + this.N + 1; return Math.max(h[a], h[a + 1], h[b], h[b + 1]); }
  /* height of the ground at any point; walk = true gives the path surface (boardwalk over water) */
  yAt(px, pz, walk) {
    const N = this.N; px = clamp(px, 0, N - .001); pz = clamp(pz, 0, N - .001); const x = Math.floor(px), z = Math.floor(pz), u = px - x, w = pz - z, h = this.h, a = this.vi(x, z), b = a + N + 1;
    const f = walk ? v => Math.max(v, .12) : v => v;
    return (f(h[a]) * (1 - u) + f(h[a + 1]) * u) * (1 - w) + (f(h[b]) * (1 - u) + f(h[b + 1]) * u) * w;
  }
  pathOk(x, z) { const h = this.h, a = this.vi(x, z), b = a + this.N + 1, f = v => Math.max(v, .12), v = [f(h[a]), f(h[a + 1]), f(h[b]), f(h[b + 1])]; return Math.max(...v) - Math.min(...v) <= 1.01; }
  isGate(x, z) { return z >= this.gateZ - 1 && (x === this.gx || x === this.gx + 1); }

  addScene(i, type, rot, quiet) { this.removeScene(i, true); this.sc[i] = type + 1; this.scr[i] = rot; this.glow(i, MF.SCENERY[type].b); if (!quiet) this.sceneV++; }
  removeScene(i, quiet) { if (!this.sc[i]) return; this.glow(i, -MF.SCENERY[this.sc[i] - 1].b); this.sc[i] = 0; if (!quiet) this.sceneV++; }
  glow(i, b) { const N = this.N, x = i % N, z = (i / N) | 0; for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (this.inn(x + dx, z + dz)) { const d = Math.hypot(dx, dz); if (d < 3.7) this.beauty[this.idx(x + dx, z + dz)] += b * (1 - d / 4); } }

  /* ---------- shaping the land. mode: up, down, flat ---------- */
  shape(x, z, size, mode, target) {
    const N = this.N, h = this.h, before = [], ch = []; const s0 = x - ((size - 1) >> 1), t0 = z - ((size - 1) >> 1);
    if (mode === 'flat' && target == null) target = Math.round(this.yAt(x + .5, z + .5) * 2) / 2;
    for (let b = t0; b <= t0 + size; b++) for (let a = s0; a <= s0 + size; a++) {
      if (a < 0 || b < 0 || a > N || b > N) continue; const i = this.vi(a, b), o = h[i]; let y = mode === 'flat' ? o + clamp(target - o, -1, 1) : o + (mode === 'up' ? .5 : -.5); y = clamp(y, -2, 14); if (y !== o) ch.push([i, a, b, o, y]);
    }
    if (!ch.length) return {ok: false};
    for (const c of ch) h[c[0]] = c[4];
    let bad = null; const kept = [];
    for (const c of ch) { let ok = true; for (const [p, q] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const X = c[1] + p, Z = c[2] + q; if (!this.inn(X, Z)) continue; const i = this.idx(X, Z); if (this.owner[i]) { ok = false; bad = 'There\u2019s a building in the way.'; } else if (this.isGate(X, Z)) { ok = false; bad = 'The park entrance has to stay put.'; } } if (ok) kept.push(c); else h[c[0]] = c[3]; }
    for (let k = kept.length; k--;) { const c = kept[k]; for (const [p, q] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const X = c[1] + p, Z = c[2] + q; if (this.inn(X, Z) && this.path[this.idx(X, Z)] && !this.pathOk(X, Z)) { h[c[0]] = c[3]; bad = 'That would make the path too steep to walk.'; break; } } }
    for (const c of kept) { // rolling one corner back can upset a neighbour, so check once more
      if (h[c[0]] !== c[4]) continue; for (const [p, q] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const X = c[1] + p, Z = c[2] + q; if (this.inn(X, Z) && this.path[this.idx(X, Z)] && !this.pathOk(X, Z)) { for (const d of kept) h[d[0]] = d[3]; return {ok: false, why: 'That would make the path too steep to walk.'}; } } }
    let n = 0; for (const c of kept) if (h[c[0]] === c[4]) { n += Math.abs(c[4] - c[3]) * 2; before.push([c[0], c[3]]); }
    if (!n) return {ok: false, why: bad};
    const cost = Math.round(n * 2);
    if (!this.can(cost)) { for (const c of before) h[c[0]] = c[1]; return {ok: false, why: 'Not enough cash.'}; }
    this.pay(cost, 'build'); this.landV++; this.sceneV++; this.push({n: 'land', cost, back: () => { for (const c of before) h[c[0]] = c[1]; this.landV++; this.sceneV++; }}, 'land');
    return {ok: true, cost, target};
  }
  paint(x, z, size, g) { const s0 = x - ((size - 1) >> 1), t0 = z - ((size - 1) >> 1), old = []; for (let b = t0; b < t0 + size; b++) for (let a = s0; a < s0 + size; a++) if (this.inn(a, b)) { const i = this.idx(a, b); if (this.ground[i] !== g) { old.push([i, this.ground[i]]); this.ground[i] = g; } } if (!old.length) return {ok: false}; const cost = old.length; this.pay(cost, 'build'); this.landV++; this.push({n: 'paint', cost, back: () => { old.forEach(o => this.ground[o[0]] = o[1]); this.landV++; }}, 'paint'); return {ok: true, cost}; }
  push(u, tag) { u.stroke = this.stroke; this.redo = []; const l = this.undo[this.undo.length - 1]; if (l && l.stroke && l.stroke === this.stroke) { l.list.push(u); return; } this.undo.push({stroke: this.stroke, list: [u]}); if (this.undo.length > 60) this.undo.shift(); }
  /* a picture of everything that has been built, so Redo (and undoing a move or a sale) can put it back exactly */
  snap() { const o = {}; for (const k of SNAP) o[k] = this[k].slice(); o.b = this.b.map(b => { const g = {b, on: b.on}; for (const k of PLACE) g[k] = b[k]; return g; }); return o; }
  restore(o) {
    const keep = new Map(o.b.map(g => [g.b, g])); for (const b of this.b) { const g = keep.get(b); if (!g || g.x !== b.x || g.z !== b.z || g.r !== b.r) this.kick(b); } for (const k of SNAP) this[k].set(o[k]);
    this.b = o.b.map(g => { for (const k of PLACE) g.b[k] = g[k]; return g.b; }); this.bV++; this.landV++; this.sceneV++; this.dirtV++; this.net(); for (const g of o.b) { if (g.on && (!g.b.ride || g.b.ok)) g.b.on = true; if (g.b.ride) this.rate(g.b); }
  }
  refund(l, s) { const n = l.reduce((a, o) => a + (o.cost || 0), 0) * s; if (!this.free) this.cash += n; this.cur.build += n; }
  undoLast() { const u = this.undo.pop(); if (!u) return false; const was = this.snap(), on = this.b.filter(b => b.on); for (let k = u.list.length; k--;) u.list[k].back(); this.refund(u.list, 1); this.net(); for (const b of on) if (this.b.includes(b) && (!b.ride || b.ok)) b.on = true; this.redo.push({u, was}); return true; }
  redoLast() { const r = this.redo.pop(); if (!r) return false; const n = r.u.list.reduce((a, o) => a + (o.cost || 0), 0); if (!this.can(n)) { this.redo.push(r); return null; } this.restore(r.was); this.refund(r.u.list, -1); r.u.stroke = 0; this.undo.push(r.u); return true; }

  /* ---------- paths ---------- */
  pathCost(x, z, kind) { return (this.lo(x, z) < .1 ? 12 : 6) + (kind === 2 ? 2 : 0); }
  canPath(x, z, kind) {
    if (!this.inn(x, z)) return 'That\u2019s off the edge of the map.'; const i = this.idx(x, z);
    if (this.owner[i]) return 'Something is already built there.'; if (kind === 2 && this.isGate(x, z)) return 'The entrance has to stay open.'; if (!this.pathOk(x, z)) return 'Too steep for a path. Flatten it a little first.'; return null;
  }
  setPath(x, z, kind, style) {
    const why = this.canPath(x, z, kind); if (why) return {ok: false, why}; const i = this.idx(x, z), op = this.path[i], os = this.pstyle[i];
    if (op === kind && (kind === 2 || os === style)) return {ok: false}; const cost = op ? 3 : this.pathCost(x, z, kind); if (!this.can(cost)) return {ok: false, why: 'Not enough cash.'};
    const s = this.sc[i], sr = this.scr[i], pr = this.prop[i]; this.removeScene(i); if (kind === 2) this.dropProp(i);
    this.unlink(i); this.path[i] = kind; this.pstyle[i] = style; this.pay(cost, 'build'); this.net();
    this.push({n: 'path', cost, back: () => { this.unlink(i); this.path[i] = op; this.pstyle[i] = os; if (s) this.addScene(i, s - 1, sr); if (pr && !this.prop[i]) this.setProp(i, pr); this.net(); }}); return {ok: true, cost};
  }
  /* remember the order a queue was drawn in, so it can wind back and forth beside itself */
  dirOf(a, b) { const N = this.N, dx = b % N - a % N, dz = (b / N | 0) - (a / N | 0); for (let d = 0; d < 4; d++) if (DX[d] === dx && DZ[d] === dz) return d; return -1; }
  link(a, b) { const d = this.dirOf(a, b); if (d < 0) return; this.ql[a] |= 1 << d; this.ql[b] |= 1 << (d + 2) % 4; }
  unlink(i) { for (let d = 0; d < 4; d++) if (this.ql[i] >> d & 1) { const j = i + DX[d] + DZ[d] * this.N; if (j >= 0 && j < this.ql.length) this.ql[j] &= ~(1 << (d + 2) % 4); } this.ql[i] = 0; }
  ends(i) { let n = 0; for (let d = 0; d < 4; d++) n += this.ql[i] >> d & 1; return n; }
  clearQueue(b) { const old = b.chain.slice().map(i => [i, this.ql[i], this.pstyle[i]]); old.forEach(o => { this.unlink(o[0]); this.path[o[0]] = 0; }); this.net(); if (old.length) { this.stroke = 0; this.push({n: 'queue', back: () => { old.forEach(o => { if (!this.owner[o[0]]) { this.path[o[0]] = 2; this.ql[o[0]] = o[1]; this.pstyle[o[0]] = o[2]; } }); this.net(); }}); } }
  dropProp(i) { if (this.prop[i]) { this.glow(i, -MF.SCENERY[this.prop[i] - 1].b); this.prop[i] = 0; this.fill[i] = 0; this.smash[i] = 0; this.sceneV++; } }
  setProp(i, t) { this.prop[i] = t; this.glow(i, MF.SCENERY[t - 1].b); this.sceneV++; }
  placeScene(x, z, type, rot) {
    const d = MF.SCENERY[type]; if (!this.inn(x, z)) return {ok: false}; const i = this.idx(x, z);
    if (d.prop) { if (this.path[i] !== 1) return {ok: false, why: d.name + ' goes on a path.'}; if (this.prop[i] === type + 1 && !this.smash[i]) return {ok: false}; if (!this.can(d.cost)) return {ok: false, why: 'Not enough cash.'}; const o = this.prop[i]; this.dropProp(i); this.setProp(i, type + 1); this.pay(d.cost, 'build'); this.push({n: d.name, cost: d.cost, back: () => { this.dropProp(i); if (o) this.setProp(i, o); }}); return {ok: true, cost: d.cost}; }
    if (this.owner[i] || this.path[i]) return {ok: false, why: 'Something is already built there.'}; if (this.lo(x, z) < .05) return {ok: false, why: 'That would float away. Pick dry land.'}; if (this.sc[i] === type + 1) return {ok: false}; if (!this.can(d.cost)) return {ok: false, why: 'Not enough cash.'};
    const o = this.sc[i], or = this.scr[i]; this.addScene(i, type, rot); this.pay(d.cost, 'build'); this.push({n: d.name, cost: d.cost, back: () => { this.removeScene(i); if (o) this.addScene(i, o - 1, or); }}); return {ok: true, cost: d.cost};
  }
  clear(x, z) {   // bulldoze one tile: prop, scenery, path, litter, or say which building is here
    if (!this.inn(x, z)) return {ok: false}; const i = this.idx(x, z); if (this.owner[i]) return {ok: false, building: this.owner[i]};
    if (this.prop[i]) { const o = this.prop[i]; this.dropProp(i); this.push({n: 'item', back: () => this.setProp(i, o)}); return {ok: true}; }
    if (this.sc[i]) { const o = this.sc[i], r = this.scr[i]; this.removeScene(i); this.push({n: 'scenery', back: () => this.addScene(i, o - 1, r)}); return {ok: true}; }
    if (this.path[i]) { if (this.isGate(x, z)) return {ok: false, why: 'That\u2019s the way in. It has to stay.'}; const p = this.path[i], s = this.pstyle[i]; this.unlink(i); this.path[i] = 0; this.litter[i] = this.puke[i] = 0; this.dirtV++; this.net(); this.push({n: 'path', back: () => { this.path[i] = p; this.pstyle[i] = s; this.net(); }}); return {ok: true}; }
    return {ok: false};
  }

  /* ---------- buildings ---------- */
  def(b) { return b.ride ? MF.R[b.k] : MF.S[b.k]; }
  plan(kind, k, cx, cz, r) {   // where everything lands for a building centred near cx,cz facing r
    const d = kind === 'ride' ? MF.R[k] : MF.S[k], w = d.w || 1, dp = d.d || 1, W = r % 2 ? dp : w, D = r % 2 ? w : dp, x = cx - ((W - 1) >> 1), z = cz - ((D - 1) >> 1), p = {x, z, W, D, r, cells: []};
    for (let b = 0; b < D; b++) for (let a = 0; a < W; a++) p.cells.push([x + a, z + b]);
    const fx = DX[r], fz = DZ[r];
    if (kind === 'ride') {
      if (r === 0) { p.ent = [x, z + D]; p.ext = [x + W - 1, z + D]; } else if (r === 2) { p.ent = [x + W - 1, z - 1]; p.ext = [x, z - 1]; } else if (r === 1) { p.ent = [x + W, z + D - 1]; p.ext = [x + W, z]; } else { p.ent = [x - 1, z]; p.ext = [x - 1, z + D - 1]; }
      p.entDoor = [p.ent[0] + fx, p.ent[1] + fz]; p.extDoor = [p.ext[0] + fx, p.ext[1] + fz];
    } else p.entDoor = [x + fx, z + fz];
    p.all = p.ent ? p.cells.concat([p.ent, p.ext]) : p.cells; return p;
  }
  check(kind, k, cx, cz, r, ignore) {
    const p = this.plan(kind, k, cx, cz, r), d = kind === 'ride' ? MF.R[k] : MF.S[k], N = this.N; p.cost = d.cost; const own = {};
    for (const [x, z] of p.all) { if (!this.inn(x, z)) return Object.assign(p, {why: 'Too close to the edge of the map.'}); const i = this.idx(x, z); if (this.owner[i] && this.owner[i] !== ignore) return Object.assign(p, {why: 'Something is already built there.'}); if (this.path[i]) return Object.assign(p, {why: 'There\u2019s a path in the way.'}); own[i] = 1; }
    // level the ground under it, moving as little earth as we can
    const vs = new Map(); let sum = 0; for (const [x, z] of p.all) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const v = this.vi(x + a, z + b); if (!vs.has(v)) { vs.set(v, [x + a, z + b]); sum += this.h[v]; } }
    const avg = sum / vs.size; let best = null; const tries = []; for (let y = .5; y <= 13; y += .5) tries.push(y); tries.sort((a, b) => Math.abs(a - avg) - Math.abs(b - avg));
    for (const y of tries.slice(0, 9)) {
      let ok = true, moved = 0; const old = []; for (const [v] of vs) { old.push([v, this.h[v]]); moved += Math.abs(this.h[v] - y) * 2; this.h[v] = y; }
      out: for (const [v, [vx, vz]] of vs) for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const X = vx + a, Z = vz + b; if (!this.inn(X, Z)) continue; const i = this.idx(X, Z); if (own[i]) continue; const was = old.find(o => o[0] === v)[1]; if (this.owner[i] && this.owner[i] !== ignore && was !== y) { ok = false; break out; } if (this.path[i] && !this.pathOk(X, Z)) { ok = false; break out; } }
      for (const o of old) this.h[o[0]] = o[1]; if (ok) { best = {y, moved, vs: [...vs.keys()]}; break; }
    }
    if (!best) return Object.assign(p, {why: 'The ground is too uneven next to what\u2019s here. Flatten it first.'});
    p.y = best.y; p.vs = best.vs; p.earth = Math.round(best.moved * 2); p.total = d.cost + p.earth; p.cost = p.total; if (!this.can(p.total)) p.why = 'Not enough cash.'; p.ok = !p.why; const shut = c => c && (!this.inn(...c) || (this.owner[this.idx(...c)] && this.owner[this.idx(...c)] !== ignore)); if (p.ent) p.warn = shut(p.entDoor) ? 'Its way in would be blocked here' : shut(p.extDoor) ? 'Its way out would be blocked here' : ''; return p;
  }
  occupy(b, p) {
    const old = p.vs.map(v => [v, this.h[v]]); p.vs.forEach(v => this.h[v] = p.y); const sc = [];
    for (const [x, z] of p.all) { const i = this.idx(x, z); if (this.sc[i]) { sc.push([i, this.sc[i], this.scr[i]]); this.removeScene(i, true); } this.owner[i] = b.id; this.litter[i] = this.puke[i] = 0; }
    Object.assign(b, {x: p.x, z: p.z, W: p.W, D: p.D, r: p.r, y: p.y, all: p.all.map(c => this.idx(c[0], c[1])), ent: p.ent && this.idx(...p.ent), ext: p.ext && this.idx(...p.ext)});
    const I = c => c && this.inn(...c) ? this.idx(...c) : -1; b.entDoor = I(p.entDoor); b.extDoor = I(p.extDoor);
    this.landV++; this.sceneV++; this.bV++; return {old, sc};
  }
  vacate(b) { for (const i of b.all) if (this.owner[i] === b.id) this.owner[i] = 0; this.bV++; }
  build(kind, k, cx, cz, r, auto) {
    const p = this.check(kind, k, cx, cz, r); if (!p.ok) return p; const d = kind === 'ride' ? MF.R[k] : MF.S[k], ride = kind === 'ride';
    const same = this.b.filter(b => b.k === k).length, b = {id: this.nextId++, k, ride, name: d.name + (same ? ' ' + (same + 1) : ''), built: this.month, age: 0, on: !ride, price: ride ? Math.max(1, Math.round(rideWorth(d.exc) * 2 * .7) / 2) : d.price, col: (d.col || []).slice(), sold: 0, inc: 0, lastInc: 0, spent: 0, used: 0};
    if (ride) Object.assign(b, {speed: 1, len: 1, load: 1, chain: [], tail: -1, q: [], on2: [], phase: 'load', pt: 0, wait: 0, rel: d.rel, brk: 0, since: 0, every: 2, exc: d.exc, int: d.int, nau: d.nau, spin: 0, pop: 60});
    const u = this.occupy(b, p); this.b.push(b); this.stroke = null; this.pay(p.total, 'build'); b.spent = p.total;
    const added = []; if (ride && auto !== false) this.connect(b, added); else if (!ride && b.entDoor >= 0 && !this.path[b.entDoor] && auto !== false) this.lay(b.entDoor, 1, added);
    this.net(); if (ride) { this.rate(b); b.on = b.tail >= 0 && b.exitOk; }
    this.push({n: b.name, cost: p.total + added.reduce((s, a) => s + a[2], 0), back: () => { this.kick(b); this.vacate(b); this.b.splice(this.b.indexOf(b), 1); u.old.forEach(o => this.h[o[0]] = o[1]); u.sc.forEach(s => this.addScene(s[0], s[1] - 1, s[2], true)); added.forEach(a => { this.unlink(a[0]); this.path[a[0]] = 0; if (a[3]) this.addScene(a[0], a[3] - 1, a[4], true); }); this.landV++; this.sceneV++; }});
    this.emit('built', {b}); return Object.assign(p, {b});
  }
  /* The best free route from some tiles to the park's paths. It likes straight lines, keeps clear of other rides' gates and won't squeeze
     a queue along another path or queue unless there's no other way. bar: tiles it may not use. mine: path tiles that don't count as arriving. */
  route(from, kind, bar, mine) {
    const N = this.N, gate = new Set(); for (const b of this.b) if (b.ride) { gate.add(b.entDoor); gate.add(b.extDoor); }
    const free = i => !this.owner[i] && !this.path[i] && !bar.has(i) && this.pathOk(i % N, (i / N) | 0), goal = i => this.path[i] === 1 && !mine.has(i) && this.reach(i) && !(kind === 2 && ((i / N) | 0) > this.gateZ);
    const best = new Float32Array(N * N * 5).fill(1e9), prev = new Int32Array(N * N * 5).fill(-1), heap = []; const up = (c, st) => { let k = heap.push([c, st]) - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= c) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let k = 0; for (;;) { let c = k * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[k][0]) break; [heap[c], heap[k]] = [heap[k], heap[c]]; k = c; } } return t; };
    const src = new Set(from.map(f => f[0])); for (const [i, d] of from) { const st = i * 5 + (d == null ? 4 : d); best[st] = 0; up(0, st); }
    while (heap.length) {
      const [c, st] = pop(); if (c > best[st] + 1e-4) continue; const i = (st / 5) | 0, dir = st % 5, x = i % N, z = (i / N) | 0; let end = -1; for (let d = 0; d < 4; d++) { const X = x + DX[d], Z = z + DZ[d]; if (this.inn(X, Z) && goal(this.idx(X, Z)) && (end < 0 || d === dir)) end = this.idx(X, Z); }
      if (end >= 0) { const list = []; for (let k = st; k >= 0; k = prev[k]) list.push((k / 5) | 0); return {list: list.reverse(), end, cost: c}; }
      for (let d = 0; d < 4; d++) { const X = x + DX[d], Z = z + DZ[d]; if (!this.inn(X, Z)) continue; const j = this.idx(X, Z); if (src.has(j) || !free(j)) continue; let w = 1 + (dir < 4 && dir !== d ? .35 : 0) + (this.sc[j] ? .5 : 0) + (this.lo(X, Z) < .1 ? 1 : 0); if (gate.has(j)) w += 14; for (const n of this.nbrs(j)) { if (n === i) continue; if (gate.has(n)) w += 3; if (this.path[n] === 2 || src.has(n) || (mine.has(n) && this.path[n]) || bar.has(n)) w += kind === 2 ? 1.6 : .7; } const nst = j * 5 + d; if (c + w < best[nst]) { best[nst] = c + w; prev[nst] = st; up(c + w, nst); } }
    }
    return null;
  }
  put1(list, kind, end, added) { let last = -1; for (const j of list) { if (!this.path[j]) { const cost = this.pathCost(j % this.N, (j / this.N) | 0, kind), s = this.sc[j], sr = this.scr[j]; this.removeScene(j); this.path[j] = kind; this.pstyle[j] = this.pstyle[end]; this.pay(cost, 'build'); added.push([j, kind, cost, s, sr]); } if (kind === 2 && last >= 0) this.link(last, j); last = j; } this.fields.clear(); }
  lay(from, kind, added) { if (from < 0 || this.owner[from]) return false; if (this.path[from] === 1) return this.reach(from); if (this.path[from]) return false; const r = this.pathOk(from % this.N, (from / this.N) | 0) && this.route([[from]], kind, new Set(), new Set()); if (!r) return false; this.put1(r.list, kind, r.end, added); return true; }
  /* where a half-drawn queue has got to, and every tile of a half-drawn way out */
  loose(b, q) { const N = this.N, c = q ? b.entDoor : b.extDoor; if (c < 0 || this.owner[c]) return null; if (!this.path[c]) return this.pathOk(c % N, (c / N) | 0) ? {from: [[c, b.r]], own: new Set()} : null; const own = new Set([c]); if (q) { if (this.path[c] !== 2) return null; let e = c, go = true; while (go) { go = false; for (let d = 0; d < 4; d++) { const j = e + DX[d] + DZ[d] * N; if (this.ql[e] >> d & 1 && !own.has(j) && this.path[j] === 2) { own.add(j); e = j; go = true; break; } } } return {from: [[e]], own}; } const l = [c]; for (let k = 0; k < l.length; k++) for (const j of this.nbrs(l[k])) if (this.path[j] === 1 && !own.has(j)) { own.add(j); l.push(j); } return {from: l.map(i => [i]), own}; }
  /* Plan the queue and the way out together, in whichever order leaves them clear of each other. which: 1 way out, 2 queue, 0 both */
  connect(b, added, which) {
    added = added || []; this.net(); const needQ = b.tail < 0 && which !== 1, needX = !b.exitOk && which !== 2, Q = needQ && this.loose(b, true), X = needX && this.loose(b, false), res = {exit: b.exitOk || !needX, queue: b.tail >= 0 || !needQ, added};
    const run = (one, other, kind, plan, strict) => { const bar = new Set(plan ? plan.list : []); bar.add(kind === 2 ? b.extDoor : b.entDoor); if (kind === 1 && b.tail < 0) { const f = b.entDoor + DX[b.r] + DZ[b.r] * this.N; if (strict) bar.add(f); } const mine = new Set(one.own); if (other) other.own.forEach(i => mine.add(i)); return this.route(one.from, kind, bar, mine); };
    let pick = null; if (Q && X) { for (const strict of [true, false]) for (const first of [2, 1]) { const A = first === 2 ? run(Q, X, 2, null, strict) : run(X, Q, 1, null, strict), B = A && (first === 2 ? run(X, Q, 1, A, strict) : run(Q, X, 2, A, strict)); if (B && (!pick || A.cost + B.cost < pick.c)) pick = {c: A.cost + B.cost, q: first === 2 ? A : B, x: first === 2 ? B : A}; } }
    if (pick) { this.put1(pick.x.list, 1, pick.x.end, added); this.put1(pick.q.list, 2, pick.q.end, added); } else { // no room for both to stay apart: the way out first, and the queue may join it
      if (X) { const r = run(X, null, 1, null, true) || run(X, null, 1, null, false); if (r) this.put1(r.list, 1, r.end, added); } if (Q) { const bar = new Set([b.extDoor]), r = run(Q, null, 2, null, true) || this.route(Q.from, 2, bar, Q.own); if (r) this.put1(r.list, 2, r.end, added); } }
    this.net(); res.exit = b.exitOk; res.queue = b.tail >= 0; return res;
  }
  /* the same, as its own step for Undo */
  join(b, which) { const was = this.snap(), paid = this.cur.build, r = this.connect(b, [], which); if (r.added.length) { this.stroke = 0; this.push({n: 'paths', cost: paid - this.cur.build, back: () => this.restore(was)}); } return r; }
  sellValue(b) { const d = this.def(b); return this.month - b.built < 1 && !b.used ? b.spent : Math.round(d.cost * .6 * Math.max(.25, 1 - b.age / 90)); }
  sell(b) { const v = this.sellValue(b), was = this.snap(); this.kick(b); this.vacate(b); this.b.splice(this.b.indexOf(b), 1); if (!this.free) this.cash += v; this.cur.build += v; this.stroke = 0; this.push({n: 'sale', cost: -v, back: () => this.restore(was)}); this.net(); this.emit('sold', {b}); return v; }
  move(b, cx, cz, r) {
    const d = this.def(b), p = this.check(b.ride ? 'ride' : 'stall', b.k, cx, cz, r, b.id), fee = Math.round(d.cost * .1) + (p.earth || 0); if (!p.y) return p; if (!this.can(fee)) return Object.assign(p, {ok: false, why: 'Not enough cash.'}); const was = this.snap(), paid = this.cur.build, open = b.on;
    this.kick(b); this.vacate(b); this.occupy(b, p); this.pay(fee, 'build'); if (b.ride) this.connect(b); else if (!this.path[b.entDoor]) this.lay(b.entDoor, 1, []); this.net(); this.stroke = 0; this.push({n: 'move', cost: paid - this.cur.build, back: () => this.restore(was)}); if (b.ride) { this.rate(b); b.on = open && b.tail >= 0 && b.exitOk; } p.ok = true; this.emit('moved', {b}); return p;
  }
  kick(b) { for (const g of this.guests) if (g.at === b.id) { g.at = 0; g.st = 'walk'; g.goal = null; let c = b.extDoor >= 0 && this.path[b.extDoor] === 1 ? b.extDoor : b.tail >= 0 ? b.tail : this.near(g.x, g.z); this.put(g, c); } if (b.q) { b.q = []; b.on2 = []; b.phase = 'load'; b.pt = 0; } }
  near(x, z) { let best = this.idx(this.gx, this.gateZ), bd = 1e9; const N = this.N; for (let i = 0; i < N * N; i++) if (this.path[i] === 1) { const d = Math.abs(i % N + .5 - x) + Math.abs(((i / N) | 0) + .5 - z); if (d < bd) { bd = d; best = i; } } return best; }
  put(g, c) { g.c = g.n = c; g.f = 0; g.x = g.px = c % this.N + .5 + g.ox; g.z = g.pz = ((c / this.N) | 0) + .5 + g.oz; }

  /* anything about paths or buildings changed: forget old routes and rework the queues */
  net() {
    this.netV++; this.fields.clear(); this.qowner.fill(0); const N = this.N;
    for (const b of this.b) {
      if (!b.ride) { b.ok = b.entDoor >= 0 && this.path[b.entDoor] === 1 && this.reach(b.entDoor); continue; }
      const ch = []; let c = b.entDoor, dir = b.r; const seen = new Set();
      if (c >= 0 && this.path[c] === 1) { b.chain = []; b.tail = c; }
      else {
        while (c >= 0 && this.path[c] === 2 && !seen.has(c) && !this.qowner[c]) { seen.add(c); ch.push(c); this.qowner[c] = b.id; const x = c % N, z = (c / N) | 0; let nx = -1; for (const pass of [0, 1]) if (nx < 0) for (const k of [0, 1, 3, 2]) { const e = (dir + k) % 4; if (pass ? this.ql[c] && this.ends(c) > (ch.length > 1 ? 1 : 0) : !(this.ql[c] >> e & 1)) continue; const X = x + DX[e], Z = z + DZ[e]; if (!this.inn(X, Z)) continue; const j = this.idx(X, Z); if (this.path[j] === 2 && !seen.has(j) && !this.qowner[j] && (!pass || this.ends(j) < 2)) { nx = j; dir = e; break; } } c = nx; }
        b.tail = -1; while (ch.length) { const l = ch[ch.length - 1], x = l % N, z = (l / N) | 0; for (let d = 0; d < 4; d++) { const X = x + DX[d], Z = z + DZ[d]; if (this.inn(X, Z) && this.path[this.idx(X, Z)] === 1) { const j = this.idx(X, Z); if (b.tail < 0 || this.reach(j)) b.tail = j; } } if (b.tail >= 0) break; this.qowner[l] = 0; ch.pop(); }
        b.chain = ch;
      }
      b.exitOk = b.extDoor >= 0 && this.path[b.extDoor] === 1 && this.reach(b.extDoor); if (b.tail >= 0 && !this.reach(b.tail)) b.tail = -1; b.ok = b.tail >= 0 && b.exitOk;
      b.qlen = b.chain.length + .55; b.qcap = Math.max(8, Math.ceil(MF.R[b.k].cap * .8), Math.floor(b.qlen / .32) * 2);
      if (b.on && !b.ok) { b.on = false; this.emit('cut', {b}); }
      if (!b.ok && b.q.length) { const l = b.q.slice(); b.q = []; for (const id of l) { const g = this.guest(id); if (g) { g.at = 0; g.st = 'walk'; g.goal = null; this.put(g, this.near(g.x, g.z)); } } }
      while (b.q.length > b.qcap) { const g = this.guest(b.q.pop()); if (g) { g.at = 0; g.st = 'walk'; g.goal = null; this.put(g, b.tail); } }
    }
    for (const g of this.guests) if (g.st === 'walk' && (this.path[g.c] !== 1 || this.path[g.n] !== 1)) this.put(g, this.near(g.x, g.z));
    for (const s of this.staff) { s.route = null; if (!this.path[s.c]) { const c = this.near(s.x, s.z); s.c = s.n = c; s.x = s.px = c % N + .5; s.z = s.pz = ((c / N) | 0) + .5; s.f = 0; s.st = 'idle'; } }
  }
  reach(c) { const f = this.field(this.idx(this.gx, this.gz)); return f[c] !== FAR; }
  field(t) { let f = this.fields.get(t); if (f) return f; const N = this.N; f = new Uint16Array(N * N).fill(FAR); f[t] = 0; const q = [t]; for (let k = 0; k < q.length; k++) { const c = q[k], x = c % N, d = f[c] + 1; if (x < N - 1 && this.path[c + 1] === 1 && f[c + 1] === FAR) { f[c + 1] = d; q.push(c + 1); } if (x > 0 && this.path[c - 1] === 1 && f[c - 1] === FAR) { f[c - 1] = d; q.push(c - 1); } if (c + N < N * N && this.path[c + N] === 1 && f[c + N] === FAR) { f[c + N] = d; q.push(c + N); } if (c >= N && this.path[c - N] === 1 && f[c - N] === FAR) { f[c - N] = d; q.push(c - N); } } this.fields.set(t, f); return f; }
  nbrs(c) { const N = this.N, x = c % N, o = []; if (x < N - 1) o.push(c + 1); if (x > 0) o.push(c - 1); if (c + N < N * N) o.push(c + N); if (c >= N) o.push(c - N); return o; }

  /* ---------- ride numbers ---------- */
  around(b) { let s = 0, n = 0, th = 0; const d = this.def(b), N = this.N; for (let z = b.z - 2; z < b.z + b.D + 2; z++) for (let x = b.x - 2; x < b.x + b.W + 2; x++) if (this.inn(x, z)) { const i = this.idx(x, z); s += this.beauty[i]; n++; const c = this.sc[i]; if (c && MF.SCENERY[c - 1].set === d.theme) th += MF.SCENERY[c - 1].b; } return {b: s / n, theme: Math.min(1, th / 22)}; }
  rate(b) {
    const d = this.def(b), a = this.around(b), sc = clamp(a.b * .055, 0, .9) + a.theme * .7, sp = b.speed, ln = b.len;
    b.scenic = sc; b.theme = a.theme; b.exc = clamp(d.exc * (1 + (sp - 1) * .45 + (1 - Math.pow(1 - Math.min(1, ln / 1.6), 2) - .859) * .35) + sc, .5, 10); b.int = clamp(d.int * (1 + (sp - 1) * .9), .2, 10); b.nau = clamp(d.nau * (1 + (sp - 1) * .9 + (ln - 1) * .3), .1, 10);
    if (b.int > 9) b.exc *= 1 - (b.int - 9) * .25; const old = Math.max(.6, 1.15 - b.age * .012), dup = 1 - .12 * Math.min(3, this.b.filter(o => o.k === b.k && o.id < b.id).length); b.worth = rideWorth(b.exc) * old * dup;
  }
  runTime(b) { return this.def(b).dur * b.len / (.5 + b.speed * .5); }
  freeQueue(b) { return b.qcap - b.q.length; }

  /* ---------- guests ---------- */
  guest(id) { return this.gm && this.gm.get(id) || this.guests.find(g => g.id === id); }
  thought(g, k, b) { const v = MF.SAY[k]; if (!v) return; const l = g.th[0]; if (l && l.k === k && l.b === (b ? b.id : 0)) { l.t = this.t; return; } g.th.unshift({k, b: b ? b.id : 0, n: b ? b.name : '', t: this.t, c: g.c}); if (g.th.length > 7) g.th.pop(); if (v[1]) { const s = this.says[k + (b ? ':' + b.id : '')] = this.says[k + (b ? ':' + b.id : '')] || {k, b: b ? b.id : 0, n: b ? b.name : '', v: 0, c: 0}; s.v += 1; s.c = g.c; } if (v[1] < 0) g.mood = -1.6; else if (v[1] > 0) g.mood = 1.6; g.mk = k; }
  spawn(kind) {
    const R = this.R, L = this.level; let r = R(); const ad = this.ads.find(a => a.who); const age = kind || (ad && R() < .4 ? ad.who : r < .34 ? 'kid' : r < .6 ? 'teen' : r < .9 ? 'adult' : 'senior');
    const g = {id: this.nextG++, name: MF.NAMES[Math.floor(R() * MF.NAMES.length)] + ' ' + MF.SURN[Math.floor(R() * MF.SURN.length)], age, cash: (age === 'kid' ? 38 : age === 'teen' ? 52 : 68) * (.7 + R() * .7) * L.wallet, spent: 0,
      like: age === 'kid' ? 1 + R() * 3.4 : age === 'teen' ? 4 + R() * 4.6 : age === 'adult' ? 2.4 + R() * 4.8 : .8 + R() * 2.4, belly: 2.5 + R() * 6.5, thrift: .75 + R() * .5, happy: 68 + R() * 16, hun: R() * 40, thi: R() * 40, loo: R() * 25, tire: 0, sick: 0, st: 'walk', at: 0, goal: null, th: [], did: {}, n: 0, c: 0, f: 0, x: 0, z: 0, px: 0, pz: 0, ox: (R() - .5) * .5, oz: (R() - .5) * .5, sp: 1.25 + R() * .4, a: 0, item: '', it: 0, hold: 0, shirt: Math.floor(R() * 12), skin: Math.floor(R() * 6), hair: Math.floor(R() * 7), pants: Math.floor(R() * 6), hat: 0, wt: 0, born: this.t, rides: 0, mood: 0, idle: 0};
    this.put(g, this.idx(this.gx + (R() < .5 ? 0 : 1), this.gz)); this.guests.push(g); if (this.gm) this.gm.set(g.id, g); this.stats.visitors++; return g;
  }
  want(g, need) { return MF.STALLS.filter(s => s.cat === need); }
  /* the best place to meet a need: near, cheap and suited to the weather */
  shop(g, test) {
    let best = null, bs = -1e9; for (const b of this.b) { if (b.ride || !b.on || !b.ok || !test(b, MF.S[b.k])) continue; const f = this.field(b.entDoor), d = f[g.c]; if (d === FAR) continue; const v = MF.S[b.k], w = v.worth * g.thrift * (v.hot && this.weather.temp > 23 ? 1.5 : 1) * (v.cold && this.weather.temp < 8 ? 1.6 : 1); if (b.price > w * 1.35) { if (this.R() < .3) this.thought(g, 'price', b); continue; } if (b.price > g.cash) continue; const s = -d * .35 + (w - b.price) * 3 + this.R() * 4 - (b.busy || 0) * 1.5; if (s > bs) { bs = s; best = b; } } return best;
  }
  /* what next? */
  decide(g) {
    const R = this.R, go = (b, need) => { g.goal = {k: 'b', id: b.id, need}; g.idle = 0; return true; };
    if (g.critic === 2) return this.leave(g);
    const stay = this.t - g.born; if (g.happy < 14 || g.tire > 96 || stay > 420 || (stay > 230 && R() < .06 + (g.tire > 70 ? .1 : 0)) || (g.cash < 2 && (R() < .12 || !this.b.some(b => b.ride && b.on && b.price <= g.cash)))) return this.leave(g);
    if (g.loo > 62) { const b = this.shop(g, (b, d) => d.id === 'toilet'); if (b) return go(b, 'loo'); if (g.loo > 80) { this.thought(g, 'loo'); g.happy -= 5; } }
    if (g.sick > 55) { const b = this.shop(g, (b, d) => d.id === 'aid'); if (b) return go(b, 'aid'); }
    if (g.hun > 58 && !g.item) { const b = this.shop(g, (b, d) => d.cat === 'food'); if (b) return go(b, 'food'); if (g.hun > 74) { this.thought(g, 'hungry'); g.happy -= 4; } }
    if (g.thi > 56 && !g.item) { const b = this.shop(g, (b, d) => d.cat === 'drink' || (d.thirst || 0) > 5); if (b) return go(b, 'drink'); if (g.thi > 72) { this.thought(g, this.weather.temp > 25 ? 'hot' : 'thirsty'); g.happy -= 4; } }
    if (this.wet && !g.umb && R() < .5) { const b = this.shop(g, (b, d) => d.id === 'brolly'); if (b) return go(b, 'umb'); }
    if (g.cash < 6 && g.age !== 'kid' && !g.atm && g.happy > 55) { const b = this.shop(g, (b, d) => d.id === 'atm'); if (b) return go(b, 'atm'); }
    if (g.tire > 58 || g.sick > 60) { const c = this.bench(g); if (c >= 0) { g.goal = {k: 'sit', c}; return true; } if (g.tire > 74) { this.thought(g, 'tired'); g.happy -= 2; } }
    if (R() < .1) { const b = this.shop(g, (b, d) => (d.cat === 'shop' && !g['has_' + d.item] && d.id !== 'brolly') || (d.id === 'info' && !g.map)); if (b) return go(b, 'shop'); }
    // rides
    let best = null, bs = .1, any = false, tame = 0, scary = 0, lastB = null;
    for (const b of this.b) {
      if (!b.ride || !b.on || !b.ok || b.brk) continue; any = true; const f = this.field(b.tail), d = f[g.c]; if (d === FAR) continue; const did = g.did[b.id] || 0;
      if (b.int > g.like + 2.6) { scary++; lastB = b; continue; } if (b.nau > g.belly + 1.5 || (g.sick > 35 && b.nau > 2)) continue;
      const w = b.worth * g.thrift * (this.gate > 12 ? .85 : 1) * Math.max(.7, 1 - did * .07); if (b.price > g.cash) continue; if (b.price > w * 1.25) { if (R() < .16) this.thought(g, 'price', b); continue; }
      let s = b.exc * .75 + 1.2 - Math.max(0, g.like - b.int) * (g.age === 'teen' ? .5 : .16) - did * .8 + (w - b.price) * .55 - d * .05 - (g.last === b.id ? 2.5 : 0) + R() * 2.4; if (this.wet && !MF.R[b.k].wet && !['manor', 'bumpers'].includes(b.k)) s -= 1.6;
      const turns = b.q.length / Math.max(1, MF.R[b.k].cap); s -= turns * 1.1; if (b.q.length >= b.qcap) { if (s > bs && R() < .25) this.thought(g, 'qfull', b); continue; } if (s > bs) { bs = s; best = b; }
    }
    if (best && bs > .4) return go(best, 'ride');
    if (any) { g.bored = (g.bored || 0) + 1; if (g.bored % 4 === 3) { if (scary && !g.rides) this.thought(g, 'scary', lastB); this.thought(g, 'nothing'); g.happy -= 3; if (g.bored > 8 && R() < .3) return this.leave(g); } }
    else { g.happy -= 1.5; if (R() < .15) this.thought(g, 'nothing'); }
    g.goal = {k: 'roam', left: 4 + Math.floor(R() * 7)}; return true;
  }
  leave(g) { if (!g.goal || g.goal.k !== 'out') { this.thought(g, g.happy > 48 ? 'home' : 'homesad'); } g.goal = {k: 'out'}; return true; }
  bench(g) { const f = this.field(g.c); let best = -1, bd = 14; const N = this.N, x = g.c % N, z = (g.c / N) | 0, B = MF.C.bench.i + 1; for (let b = Math.max(0, z - 12); b < Math.min(N, z + 13); b++) for (let a = Math.max(0, x - 12); a < Math.min(N, x + 13); a++) { const i = this.idx(a, b); if (this.prop[i] === B && !this.smash[i] && f[i] < bd && (this.seats[i] || 0) < 2) { bd = f[i]; best = i; } } return best; }
  stepTo(g, target) { const f = this.field(target), here = f[g.c]; if (here === FAR || here === 0) return false; const o = this.nbrs(g.c); let bn = -1, k = 0; for (const j of o) if (f[j] < here) { k++; if (this.R() * k < 1) bn = j; } if (bn < 0) return false; g.pr = g.c; g.n = bn; g.f = 0; return true; }

  arrive(g) {   // stood in the middle of a tile: look around, then carry on
    const c = g.c, R = this.R, N = this.N;
    if (this.path[c] !== 1) return this.put(g, this.near(g.x, g.z));
    if (this.litter[c] > 1) { g.happy -= .35 * this.litter[c]; if (R() < .1) this.thought(g, 'litter'); } if (this.puke[c]) { g.happy -= 1.1; g.sick += 1; if (R() < .25) this.thought(g, 'puke'); } if (this.smash[c]) { g.happy -= .5; if (R() < .1) this.thought(g, 'smash'); }
    const bt = this.beauty[c]; if (bt > 5) { g.happy += Math.min(.5, bt * .022); if (R() < .012) this.thought(g, R() < .6 ? 'great' : 'clean'); } else if (bt < .8 && R() < .012) { this.thought(g, 'bland'); g.happy -= .6; }
    if (this.night && this.prop[c] === MF.C.lamp.i + 1) { g.happy += .3; if (R() < .03) this.thought(g, 'lights'); }
    if (g.item === 'rubbish') { if (this.prop[c] === MF.C.bin.i + 1 && !this.smash[c] && this.fill[c] < 24) { g.item = ''; this.fill[c]++; } else if ((g.it -= 1) < 0) { g.item = ''; if (this.litter[c] < 5 && R() < .75) { this.litter[c]++; this.dirtV++; } } }
    if (g.sick > 82 && R() < .3) { this.puke[c] = Math.min(3, this.puke[c] + 1); g.sick = 25; g.happy -= 9; this.thought(g, 'sick'); this.dirtV++; this.emit('puke', {g}); }
    if (g.happy < 34 && g.age !== 'senior' && this.prop[c] && !this.smash[c] && this.prop[c] !== MF.C.planter.i + 1 && R() < .05 * this.level.need) { let near = this.staff.some(s => s.k === 'guard' && Math.abs(s.x - g.x) + Math.abs(s.z - g.z) < 9); if (!near) { this.smash[c] = 1; this.sceneV++; this.vandals = (this.vandals || 0) + 1; } }
    if (!g.goal) this.decide(g);
    for (let tries = 0; tries < 3; tries++) {
      const q = g.goal; if (!q) { this.decide(g); continue; }
      if (q.k === 'out') { if (c === this.idx(this.gx, this.gz) || c === this.idx(this.gx + 1, this.gz)) { g.gone = 1; return; } if (this.stepTo(g, this.idx(this.gx, this.gz))) return; g.gone = 1; return; }
      if (q.k === 'sit') { if (c === q.c) { if ((this.seats[c] || 0) < 2) { this.seats[c] = (this.seats[c] || 0) + 1; g.st = 'sit'; g.wt = 9; g.slot = this.seats[c]; return; } g.goal = null; continue; } if (this.stepTo(g, q.c)) return; g.goal = null; continue; }
      if (q.k === 'b') {
        const b = this.b.find(o => o.id === q.id); if (!b || !b.on || !b.ok || b.brk) { g.goal = null; continue; } const t = b.ride ? b.tail : b.entDoor;
        if (c === t) {
          if (b.ride) { if (b.q.length >= b.qcap) { this.thought(g, 'qfull', b); g.happy -= 1.5; g.goal = {k: 'roam', left: 3}; continue; } if (b.price > g.cash) { g.goal = null; continue; } g.st = 'queue'; g.at = b.id; g.qs = b.qlen; g.qt = 0; b.q.push(g.id); return; }
          if (b.busy >= 6) { g.goal = {k: 'roam', left: 2}; continue; } g.st = 'buy'; g.at = b.id; g.wt = b.k === 'toilet' || b.k === 'aid' ? 3.5 : 1.6; b.busy = (b.busy || 0) + 1; return;
        } if (this.stepTo(g, t)) return; g.goal = null; continue;
      }
      if (q.k === 'roam') { if (q.left-- <= 0) { g.goal = null; continue; } const o = this.nbrs(c).filter(j => this.path[j] === 1 && !(((j / N) | 0) > this.gateZ)); if (!o.length) { g.wt = 1; g.st = 'wait'; return; } const p = o.filter(j => j !== g.pr), l = p.length ? p : o; g.pr = c; g.n = l[Math.floor(R() * l.length)]; g.f = 0; return; }
    }
    g.wt = .8; g.st = 'wait'; g.goal = null;
  }
  buy(g, b) {
    const d = MF.S[b.k], p = b.price; b.busy = Math.max(0, (b.busy || 1) - 1); g.st = 'walk'; g.at = 0; g.goal = null; if (g.cash < p) return;
    g.cash -= p; g.spent += p; this.earn(p, 'stalls'); if (d.unit) { this.earn(-d.unit, 'stock'); b.sp = (b.sp || 0) + d.unit; } b.inc += p; b.sold++; b.used++; if (p) this.emit('cash', {b, n: p});
    if (d.food) { g.hun = Math.max(0, g.hun - d.food); g.loo += 12; } if (d.thirst) { g.thi = clamp(g.thi - d.thirst, 0, 100); if (d.thirst > 0) g.loo += 18; } if (d.happy) g.happy += d.happy; g.happy += d.food || d.thirst ? 4 : 0; if (p < d.worth * .75 && p > 0 && this.R() < .2) this.thought(g, 'cheap', b); else if (d.food && this.R() < .25) this.thought(g, 'full');
    if (d.id === 'toilet') { g.loo = 0; g.happy += 4; } if (d.id === 'aid') { g.sick = 0; g.happy += 6; } if (d.id === 'atm') { g.cash += 30 * this.level.wallet; g.atm = 1; } if (d.item === 'umbrella') g.umb = 1; else if (d.item === 'hat') g.hat = 1 + Math.floor(this.R() * 4); else if (d.item === 'map') g.map = 1; else if (d.item === 'balloon' || d.item === 'plush') g.hold = d.item === 'balloon' ? 1 : 2; else if (d.item) { g.item = d.item; g.it = 12; g.lit = d.litter; }
    if (d.item) g['has_' + d.item] = 1;
  }
  rode(g, b) {
    const w = b.worth * g.thrift, gap = Math.max(0, b.int - g.like), did = g.did[b.id] || 0; g.rides++; g.did[b.id] = did + 1; g.last = b.id; g.bored = 0; const gain = 2 + b.exc * 1.35 - gap * 1.6 - did * 1.1 + (w - b.price) * .5; g.happy += clamp(gain, -8, 16); g.sick += Math.max(0, b.nau * 5.2 - g.belly * 2.7) * (g.hun < 25 ? 1.25 : 1); g.tire += 1.5;
    b.pop += ((gain > 5 ? 95 : gain > 2 ? 65 : 20) - b.pop) * .04; if (gain > 8 && this.R() < .4) this.thought(g, did ? 'again' : 'fun', b); else if (b.price < w * .6 && this.R() < .3) this.thought(g, 'deal', b); this.stats.rides++;
  }
  slot(b, k) { return Math.min(b.qlen, .3 + (k >> 1) * .32); }
  qpos(b, s, k, out) {   // a point s tiles back along the queue
    const N = this.N; let px = b.ent % N + .5, pz = ((b.ent / N) | 0) + .5, dx = DX[b.r], dz = DZ[b.r], left = s; const list = b.chain.length ? b.chain : [b.entDoor];
    for (const c of list) { const x = c % N + .5, z = ((c / N) | 0) + .5; dx = x - px; dz = z - pz; if (left <= 1) break; left -= 1; px = x; pz = z; } const o = k % 2 ? .17 : -.17; left = Math.min(left, 1); out.x = px + dx * left - dz * o; out.z = pz + dz * left + dx * o; out.a = Math.atan2(-dx, -dz); return out;
  }
  moveGuest(g, dt) {
    const L = this.level; g.px = g.x; g.pz = g.z; const nd = L.need * dt; g.hun = Math.min(100, g.hun + .45 * nd); g.thi = Math.min(100, g.thi + (this.weather.temp > 24 ? .8 : .55) * nd); g.loo = Math.min(100, g.loo + .13 * nd); g.sick = Math.max(0, g.sick - .55 * dt); if (g.mood) g.mood = Math.abs(g.mood) < dt ? 0 : g.mood - Math.sign(g.mood) * dt;
    if (g.item && g.item !== 'rubbish') { g.it -= dt; if (g.it <= 0) { if (g.lit) { g.item = 'rubbish'; g.it = 9; } else g.item = ''; } }
    if (g.hun > 85 || g.thi > 85 || g.loo > 88) g.happy -= .35 * nd; if (this.wet && !g.umb && g.st !== 'ride') { g.happy -= .16 * dt; if (this.R() < .0012) this.thought(g, 'rain'); }
    if (this.show > 0 && g.st !== 'ride') { g.happy += (this.night ? .85 : .3) * dt; if (this.R() < .01) this.thought(g, 'fire'); }
    g.happy = clamp(g.happy + (52 - g.happy) * .009 * dt, 0, 100);
    switch (g.st) {
      case 'walk': { g.tire = Math.min(100, g.tire + .2 * nd); if (g.n === g.c) { this.arrive(g); if (g.gone || g.st !== 'walk' || g.n === g.c) return; } g.f += dt * g.sp * (g.tire > 80 ? .7 : 1); const N = this.N, ax = g.c % N + .5 + g.ox, az = ((g.c / N) | 0) + .5 + g.oz, bx = g.n % N + .5 + g.ox, bz = ((g.n / N) | 0) + .5 + g.oz, f = Math.min(1, g.f); g.x = ax + (bx - ax) * f; g.z = az + (bz - az) * f; g.a = Math.atan2(bx - ax, bz - az); if (f >= 1) { g.c = g.n; g.f = 0; } break; }
      case 'queue': { const b = this.bm.get(g.at); if (!b) { g.st = 'walk'; g.goal = null; g.at = 0; break; } const k = b.q.indexOf(g.id), t = this.slot(b, k); g.qt += dt; if (g.qs > t) g.qs = Math.max(t, g.qs - dt * 1.5); this.qpos(b, g.qs, k, g);
        if (g.qt > 34) { g.happy -= .12 * dt; if (b.brk) g.happy -= .2 * dt; } if (g.qt > 75 + g.happy * .5 && k >= MF.R[b.k].cap) { b.q.splice(k, 1); this.thought(g, b.brk ? 'broken' : 'queue', b); g.happy -= 7; g.at = 0; g.st = 'walk'; g.goal = {k: 'roam', left: 3}; this.put(g, b.tail); } break; }
      case 'buy': g.wt -= dt; if (g.wt <= 0) { const b = this.bm.get(g.at); if (b) this.buy(g, b); else { g.st = 'walk'; g.at = 0; g.goal = null; } } break;
      case 'sit': g.wt -= dt; g.tire = Math.max(0, g.tire - 6.5 * dt); g.sick = Math.max(0, g.sick - 3 * dt); if (g.wt <= 0) { this.seats[g.c] = Math.max(0, (this.seats[g.c] || 1) - 1); g.st = 'walk'; g.goal = null; g.f = 0; } break;
      case 'wait': g.wt -= dt; if (g.wt <= 0) { g.st = 'walk'; g.goal = null; } break;
    }
  }

  /* ---------- rides ---------- */
  runRide(b, dt) {
    const d = MF.R[b.k]; b.spin = b.phase === 'run' && b.brk !== 2 ? Math.min(1, b.spin + dt * .5) : Math.max(0, b.spin - dt * .6);
    if (b.brk === 1) return;   // waiting for a mechanic
    if (b.phase === 'load') {
      if (!b.on) { b.pt = 0; return; } if (b.on2.length || b.q.length) b.wait += dt; b.pt -= dt;
      if (b.pt <= 0 && b.on2.length < d.cap && b.q.length) { const g = this.guest(b.q[0]); if (g && g.qs <= .75) { b.q.shift(); b.pt = .2; if (g.cash >= b.price) { g.cash -= b.price; g.spent += b.price; this.earn(b.price, 'rides'); b.inc += b.price; b.sold++; b.used++; if (b.price) this.emit('cash', {b, n: b.price}); g.st = 'ride'; g.seat = b.on2.length; b.on2.push(g.id); } else { g.st = 'walk'; g.at = 0; g.goal = null; this.put(g, b.tail); this.thought(g, 'skint'); } } else if (!g) b.q.shift(); }
      const need = [1, Math.ceil(d.cap * .25), Math.ceil(d.cap * .5), d.cap][b.load]; if (b.on2.length >= d.cap || (b.on2.length >= need && b.wait > 6) || (b.on2.length && b.wait > 40)) { b.phase = 'run'; b.pt = 0; b.wait = 0; this.emit('go', {b}); }
    } else if (b.phase === 'run') { b.pt += dt; if (b.pt >= this.runTime(b)) { b.phase = 'off'; b.pt = 1; b.cycles = (b.cycles || 0) + 1; } }
    else { b.pt -= dt; if (b.pt <= 0) { const id = b.on2.pop(); if (id == null) { b.phase = 'load'; b.pt = .5; b.wait = 0; this.wear(b); return; } b.pt = .14; const g = this.guest(id); if (g) { g.at = 0; g.st = 'walk'; g.goal = null; this.put(g, b.extDoor); this.rode(g, b); } } }
  }
  wear(b) { const d = MF.R[b.k]; b.rel = Math.max(35, b.rel - (.05 + b.speed * .06) * (1 + b.age / 50)); if (this.R() < (100 - b.rel) / 100 * .16 * this.level.brk * (b.speed > 1.1 ? 1.4 : 1)) { b.brk = 1; b.downs = (b.downs || 0) + 1; b.bt = this.t; this.say(b.name + ' has broken down.' + (this.staff.some(s => s.k === 'mechanic') ? '' : ' You need a mechanic.'), 'bad', {b: b.id}); this.emit('broke', {b}); } }

  /* ---------- staff ---------- */
  hire(k) { const d = MF.STAFF[k]; if (!this.can(d.hire)) return null; this.pay(d.hire, 'wages'); const c = this.idx(this.gx, this.gateZ - 1), s = {id: this.nextId++, k, name: MF.NAMES[Math.floor(this.R() * MF.NAMES.length)], c, n: c, f: 0, x: this.gx + .5, z: this.gateZ - .5, px: 0, pz: 0, a: 0, st: 'idle', wt: 0, home: -1, rad: 8, jobs: 0, hired: this.month}; s.px = s.x; s.pz = s.z; this.staff.push(s); return s; }
  fire(s) { const i = this.staff.indexOf(s); if (i >= 0) this.staff.splice(i, 1); for (const b of this.b) if (b.fix === s.id) b.fix = 0; }
  inPatrol(s, c) { if (s.home < 0) return true; const N = this.N; return Math.max(Math.abs(c % N - s.home % N), Math.abs(((c / N) | 0) - ((s.home / N) | 0))) <= s.rad; }
  seek(s, test, max) { const N = this.N, prev = new Map([[s.c, -1]]), q = [s.c]; for (let k = 0; k < q.length && k < (max || 1500); k++) { const c = q[k]; if (test(c)) { const r = []; for (let j = c; j !== s.c; j = prev.get(j)) r.push(j); return r; } for (const j of this.nbrs(c)) if (this.path[j] && !prev.has(j)) { prev.set(j, c); q.push(j); } } return null; }
  moveStaff(s, dt) {
    s.px = s.x; s.pz = s.z; const N = this.N;
    if (s.wt > 0) { s.wt -= dt; if (s.wt <= 0) this.finish(s); return; }
    if (s.n !== s.c) { s.f += dt * (s.k === 'mechanic' && s.job ? 2.1 : s.route ? 1.7 : 1.1); const f = Math.min(1, s.f), ax = s.c % N + .5, az = ((s.c / N) | 0) + .5, bx = s.n % N + .5, bz = ((s.n / N) | 0) + .5; s.x = ax + (bx - ax) * f; s.z = az + (bz - az) * f; s.a = Math.atan2(bx - ax, bz - az); if (f < 1) return; s.c = s.n; s.f = 0; if (s.k === 'sweeper' && s.route && s.route.length && (this.litter[s.c] || this.puke[s.c])) { s.wt = .5; return; } }
    if (s.route && s.route.length) { s.n = s.route.pop(); s.f = 0; return; }
    if (s.route) { s.route = null; this.begin(s); if (s.wt > 0) return; }
    this.think(s); if (!s.route) { if (s.home >= 0 && !this.inPatrol(s, s.c)) { const r = this.seek(s, c => this.inPatrol(s, c), 4000); if (r && r.length) { s.route = r; return; } } const o = this.nbrs(s.c).filter(j => this.path[j] === 1 && ((j / N) | 0) < this.gateZ && this.inPatrol(s, j)), p = o.filter(j => j !== s.pr), l = p.length ? p : o; if (l.length) { s.pr = s.c; s.n = l[Math.floor(this.R() * l.length)]; s.f = 0; } else { const u = this.nbrs(s.c).filter(j => this.path[j]); if (u.length) { s.n = u[Math.floor(this.R() * u.length)]; s.f = 0; } else s.wt = 1; } }
  }
  think(s) {
    if (s.k === 'sweeper') { if ((s.tick = (s.tick || 0) + 1) % 2) return; const bin = MF.C.bin.i + 1, r = this.seek(s, c => this.inPatrol(s, c) && (this.litter[c] || this.puke[c] || (this.prop[c] === bin && this.fill[c] > 14)) && !this.staff.some(o => o !== s && o.tgt === c), 700); if (r) { s.tgt = r.length ? r[0] : s.c; s.route = r; if (!r.length) { s.route = null; this.begin(s); } } }
    else if (s.k === 'mechanic') {
      let job = null, bd = 1e9; for (const b of this.b) { if (!b.ride || (b.fix && b.fix !== s.id) || b.extDoor < 0) continue; const due = b.every && b.since >= b.every && b.used; if (!b.brk && !due) continue; if (s.home >= 0 && !this.inPatrol(s, b.extDoor)) continue; const d = this.field(b.extDoor)[s.c] + (b.brk ? 0 : 500); if (d < bd) { bd = d; job = b; } }
      if (job) { const r = this.seek(s, c => c === job.extDoor, 5000); if (r) { job.fix = s.id; s.job = job.id; s.route = r; if (!r.length) { s.route = null; this.begin(s); } } }
    }
  }
  begin(s) { if (s.k === 'sweeper') { if (this.litter[s.c] || this.puke[s.c] || this.fill[s.c] > 14) s.wt = 1; else s.tgt = -1; } else if (s.k === 'mechanic' && s.job) { const b = this.bm.get(s.job); if (b && this.inn(0, 0) && s.c === b.extDoor) s.wt = b.brk ? 7 : 3; else { s.job = 0; if (b) b.fix = 0; } } }
  finish(s) { if (s.k === 'sweeper') { const c = s.c; this.litter[c] = 0; this.puke[c] = 0; this.fill[c] = 0; s.tgt = -1; s.jobs++; this.dirtV++; } else if (s.k === 'mechanic' && s.job) { const b = this.bm.get(s.job); s.job = 0; if (b) { if (b.brk) this.emit('fixed', {b}); b.brk = 0; b.fix = 0; b.since = 0; b.rel = Math.min(MF.R[b.k].rel - b.age * .25, b.rel + 14); s.jobs++; } } }

  /* ---------- weather, visitors, time ---------- */
  get wet() { const k = this.weather.k; return k === 'rain' || k === 'storm'; }
  wx() { const s = this.season, L = this.land, R = this.R(), base = [13, 25, 12, -1][s] + (L === 'gulch' ? 7 : L === 'cove' ? 3 : L === 'frost' ? -10 : 0); let k = R < .5 ? 'sun' : R < .74 ? 'cloud' : R < .93 ? 'rain' : 'storm'; if (L === 'gulch' && R > .74 && this.R() < .7) k = 'sun'; if (L === 'moor' && R < .5 && this.R() < .5) k = 'cloud'; let temp = base + (this.R() - .5) * 7 + (k === 'sun' ? 3 : k === 'cloud' ? 0 : -3); if (temp < 1 && (k === 'rain' || k === 'storm')) k = 'snow'; if (this.heat > this.t) { k = 'sun'; temp = Math.max(temp + 8, 33); } this.weather = {k, t: 22 + this.R() * 34, temp: Math.round(temp)}; this.emit('weather', this.weather); }
  figure() {   // twice a second-ish: rating, how many people want to come
    const rides = this.b.filter(b => b.ride && b.on), kinds = new Set(rides.map(b => b.k)), G = this.guests, n = G.length; let sum = 0; kinds.forEach(k => sum += Math.max(...rides.filter(b => b.k === k).map(b => b.exc)));
    let hp = 0; for (const g of G) hp += g.happy; hp = n ? hp / n : 60; let paths = 0, dirt = 0, bt = 0, sm = 0; for (let i = 0; i < this.path.length; i++) if (this.path[i]) { paths++; dirt += this.litter[i] + this.puke[i] * 3 + (this.smash[i] ? 1.5 : 0); bt += Math.min(9, this.beauty[i]); }
    const down = rides.filter(b => b.brk).length, svc = ['food', 'drink'].filter(c => this.b.some(b => !b.ride && b.ok && MF.S[b.k].cat === c)).length + (this.b.some(b => b.k === 'toilet' && b.ok) ? 1 : 0) + (this.b.some(b => b.k === 'aid' && b.ok) ? .5 : 0);
    const P = this.parts = {happy: [clamp((hp - 25) / 55, 0, 1) * 300, 300], rides: [Math.min(1, sum / 62) * 270, 270], clean: [(paths ? clamp(1.05 - dirt / Math.max(40, paths) * 2.6, 0, 1) : 0) * 140, 140], scenery: [paths ? clamp(bt / paths / 6, 0, 1) * 140 : 0, 140], care: [rides.length ? clamp(1 - down / rides.length * 3, 0, 1) * 80 : 0, 80], comfort: [Math.min(1, svc / 3.5) * 70, 70]};
    const tgt = Object.values(P).reduce((a, v) => a + v[0], 0); this.rating += (tgt - this.rating) * .06; this.mood = hp;
    this.fun = sum; const aw = this.awards.reduce((s, a) => s + (this.month - a.m < 6 ? .06 : 0), 0), ad = this.ads.reduce((s, a) => s * a.mult, 1), wx = {sun: 1.1, cloud: 1, rain: .7, storm: .5, snow: .75}[this.weather.k];
    this.cap = (10 + rides.reduce((s, b) => s + (6 + b.exc * 3.4) * (kinds.has(b.k) ? 1 : .6), 0) * (.55 + this.rating / 1100)) * ad * (1 + aw) * (this.season === 1 ? 1.12 : this.season === 3 ? .88 : 1);
    this.fair = clamp(rides.reduce((s, b) => s + Math.max(0, b.worth - b.price * .8), 0) * .55 + 1, 1, 60); const gp = this.gate / this.fair; this.pull = clamp(1.35 - gp * .6, 0, 1.2);
    const room = Math.max(0, 1 - n / Math.max(12, this.cap)); this.rate_ = this.open && rides.length ? (.12 + this.cap / 260) * room * 1.7 * wx * this.pull * (this.night ? .55 : 1) : 0;
  }
  value() { let v = this.free ? 0 : 0; for (const b of this.b) v += this.def(b).cost * Math.max(.25, 1 - b.age / 90) * (b.ride ? 1.25 : 1); return Math.round(v + this.guests.length * 28 + Math.max(0, this.rating - 300) * 14); }
  tick() {
    if (this.open) this.begun = 1; if (!this.begun) return;   // the clock waits for opening day
    const dt = DT; this.t += dt; if (!this.bm || this.bmV !== this.bV) { this.bm = new Map(this.b.map(b => [b.id, b])); this.bmV = this.bV; } if (!this.gm) this.gm = new Map(this.guests.map(g => [g.id, g])); this.seats = this.seats || {};
    const k = this.k = (this.k || 0) + 1; if (this.show > 0) this.show -= dt;
    for (const b of this.b) if (b.ride) this.runRide(b, dt);
    let gone = false; for (const g of this.guests) { this.moveGuest(g, dt); if (g.gone) gone = true; }
    if (gone) this.guests = this.guests.filter(g => { if (g.gone) { this.gm.delete(g.id); if (g.critic) this.review(g); this.emit('left', {g}); if (g.kidlost) this.lost = 0; return false; } return true; });
    for (const s of this.staff) this.moveStaff(s, dt);
    if (k % 10 === 0) {
      for (const s of this.staff) if (s.k === 'entertainer') for (const g of this.guests) if (Math.abs(g.x - s.x) + Math.abs(g.z - s.z) < 3.4 && g.st !== 'ride') { g.happy = Math.min(100, g.happy + 1.3); if (g.st === 'queue') g.qt = Math.max(0, g.qt - 1.6); if (this.R() < .02) this.thought(g, 'perform'); }
      this.weather.t -= 1; if (this.weather.t < 0) this.wx();
      this.figure(); for (const key in this.says) { const s = this.says[key]; s.v *= .985; if (s.v < .15) delete this.says[key]; }
      let r = this.rate_; while (r > 0) { if (this.R() < r) { if (this.gate > 0 && this.gate > this.fair * (.8 + this.R() * .9)) { this.turned = (this.turned || 0) + 1; } else { const g = this.spawn(); if (this.gate > g.cash * .7) g.gone = 1; else if (this.gate) { g.cash -= this.gate; g.spent += this.gate; this.earn(this.gate, 'gate'); this.emit('gate', {n: this.gate}); } } } r--; }
      if (this.guests.length > this.stats.peak) this.stats.peak = this.guests.length; this.happen();
    }
    if (k % 50 === 0) for (const b of this.b) if (b.ride) this.rate(b);
    const wk = Math.floor(this.t / (MONTH / 4)); if (wk !== this.week) { this.week = wk; this.weekly(); }
    const m = Math.floor(this.t / MONTH); if (m !== this.month) { this.month = m; this.monthly(); }
  }
  weekly() { for (const s of this.staff) this.pay(MF.STAFF[s.k].pay / 4, 'wages'); for (const b of this.b) if (b.on) { const r = this.def(b).run / 4 * (b.ride ? .6 + b.speed * .4 : 1); this.pay(r, 'upkeep'); b.sp = (b.sp || 0) + r; } const R = MF.RESEARCH[this.research.level]; if (this.research.next) { this.pay(R.cost / 4, 'research'); this.research.done += R.rate * 4.2; if (this.research.done >= 100) this.discover(); } this.goals(); }
  monthly() {
    this.pay(this.loan * .008, 'interest'); for (const b of this.b) { b.age++; b.since = (b.since || 0) + 1; b.lastInc = b.inc; b.lastSp = b.sp || 0; b.lastSold = b.sold; b.tot = (b.tot || 0) + b.inc; b.inc = 0; b.sp = 0; b.sold = 0; if (b.ride) this.rate(b); }
    const c = this.cur; c.net = Object.values(c).reduce((a, v) => a + v, 0); c.m = (this.startMonth + this.month - 1) % 12; c.guests = this.guests.length; c.rating = Math.round(this.rating); c.cash = Math.round(this.cash); this.books.unshift(c); if (this.books.length > 36) this.books.pop(); this.cur = this.blank();
    this.ads = this.ads.filter(a => { if (--a.left <= 0) { this.say(a.name + ' has finished.', 'info'); return false; } return true; }); if (this.month % 6 === 0) this.prize(); this.stats.best = Math.max(this.stats.best, Math.round(this.rating));
    if (this.cash < 0) { this.red = (this.red || 0) + 1; if (this.red === 1) this.say('The park is out of cash. Raise prices, cut costs or borrow more.', 'bad'); if (this.red === 8 && !this.free) this.say('Eight months in the red. The bank is getting twitchy.', 'bad'); } else this.red = 0; this.goals(); this.emit('month', c);
  }
  pickResearch() { let l = MF.RIDES.filter(r => !this.known[r.id] && this.research.cats[r.cat]); if (l.length) { const c = [...new Set(l.map(r => r.cat))], k = c[Math.floor(this.R() * c.length)]; l = l.filter(r => r.cat === k); } if (!l.length) { this.research.next = MF.RIDES.some(r => !this.known[r.id]) ? null : null; return; } l.sort((a, b) => a.cost - b.cost); this.research.next = l[Math.floor(this.R() * Math.min(3, l.length))].id; }
  discover() { const id = this.research.next, more = []; this.known[id] = 1; if (MF.R[id].cat === 'coaster') { const k = MF.PACKS.find(p => p.s.includes(MF.R[id].style)); MF.RIDES.filter(r => r.cat === 'coaster' && !this.known[r.id] && k.s.includes(r.style)).sort((a, b) => a.cost - b.cost).slice(0, 2).forEach(r => { this.known[r.id] = 1; more.push(r.name); }); } this.research.done = 0; this.pickResearch(); this.say((more.length ? 'New coasters ready to build: ' + [MF.R[id].name].concat(more).join(', ') : 'New ride ready to build: ' + MF.R[id].name) + '!', 'good', {ride: id}); this.emit('discover', {id}); }
  advertise(id) { const a = MF.ADS.find(x => x.id === id); if (!this.can(a.cost) || this.ads.some(x => x.id === id)) return false; this.pay(a.cost, 'ads'); this.ads.push({id, name: a.name, mult: a.mult, who: a.who, left: a.months + 1}); this.say(a.name + ' has started.', 'good'); return true; }
  fireworks() { if (this.show > 0 || !this.can(200)) return false; this.pay(200, 'ads'); this.show = 14; this.emit('show'); return true; }
  borrow(n) { if (this.free) return false; if (n > 0 && this.loan + n > this.maxLoan) return false; if (n < 0) { n = -Math.min(-n, this.loan); if (!n || this.cash < -n) return false; } this.loan += n; this.cash += n; this.goals(); return true; }
  prize() { const P = this.parts, c = []; if (!P.clean || !this.guests.length) return; if (P.clean[0] / P.clean[1] > .85) c.push('Tidiest Park'); if (P.scenery[0] / P.scenery[1] > .7) c.push('Prettiest Park'); if (P.happy[0] / P.happy[1] > .8) c.push('Friendliest Park'); if (new Set(this.b.filter(b => !b.ride && MF.S[b.k].cat === 'food').map(b => b.k)).size >= 4) c.push('Best Park Food'); if (this.b.filter(b => b.ride && b.exc > 6).length >= 4) c.push('Most Thrilling Park'); const f = c.filter(n => !this.awards.some(a => a.n === n && this.month - a.m < 12)); if (f.length) { const n = f[Math.floor(this.R() * f.length)]; this.awards.push({n, m: this.month}); this.say('You won an award: ' + n + '! More people will visit for six months.', 'good'); this.emit('award', {n}); } }
  /* surprises */
  happen() {
    const E = this.events; if (this.t < E.next || !this.open || this.guests.length < 25) return; E.next = this.t + MONTH * (1.5 + this.R() * 1.8); const r = this.R();
    if (r < .27) { const n = 14 + Math.floor(this.R() * 12); for (let i = 0; i < n; i++) { const g = this.spawn('kid'); g.cash *= .8; g.shirt = 3; } this.say('A school trip has arrived: ' + n + ' children in matching shirts.', 'good', {c: this.idx(this.gx, this.gateZ)}); }
    else if (r < .5) { const g = this.spawn('adult'); g.critic = 1; g.cash = 80; g.hat = 4; g.shirt = 11; g.happy = 55; g.name = 'Critic ' + g.name.split(' ')[1]; this.say(g.name + ' from the Gazette is here to review the park. Keep them happy!', 'star', {g: g.id}); }
    else if (r < .72 && !this.lost) { const l = this.guests.filter(g => g.age === 'kid' && g.st === 'walk' && !(g.goal && g.goal.k === 'out')); if (l.length) { const g = l[Math.floor(this.R() * l.length)]; g.kidlost = 1; g.hat = 1; g.shirt = 0; this.lost = g.id; this.lostT = this.t; this.say('Lost child! Find ' + g.name.split(' ')[0] + ': red shirt, red party hat. Tap them to help.', 'star'); } }
    else if (r < .86 && this.season === 1) { this.heat = this.t + 70; this.wx(); this.say('Heat wave! Everyone wants something cold.', 'info'); }
    else { const n = 10 + Math.floor(this.R() * 8); for (let i = 0; i < n; i++) { const g = this.spawn('teen'); g.like = 6 + this.R() * 3; g.belly = 8; g.cash += 15; } this.say('The Thrill Riders club just turned up: ' + n + ' people who want scary rides.', 'good', {c: this.idx(this.gx, this.gateZ)}); }
  }
  foundKid(g) { if (!g.kidlost) return false; g.kidlost = 0; this.lost = 0; g.happy = 100; this.stats.found++; const n = 150; if (!this.free) this.cash += n; this.cur.other += n; this.rating = Math.min(1000, this.rating + 15); this.say('You found ' + g.name.split(' ')[0] + '! A grateful family gives the park $' + n + '.', 'good'); return true; }
  review(g) { if (g.happy > 66) { this.ads.push({id: 'review', name: 'A glowing review', mult: 1.3, left: 3}); this.say('The Gazette loved it: \u201cA day well spent.\u201d Expect a crowd.', 'good'); } else if (g.happy < 42) { this.ads.push({id: 'review', name: 'A bad review', mult: .85, left: 2}); this.say('The Gazette was not impressed. Fewer visitors for a while.', 'bad'); } else this.say('The Gazette called the park \u201cfine\u201d.', 'info'); }
  goalState(g) { switch (g.t) { case 'guests': return [this.guests.length, g.n, g.n + ' guests in the park']; case 'rating': return [Math.round(this.rating), g.n, 'Park rating of ' + g.n]; case 'value': return [this.value(), g.n, 'Park value of $' + g.n.toLocaleString()]; case 'income': return [Math.round(Math.max(this.cur.rides, (this.books[0] || {}).rides || 0)), g.n, '$' + g.n.toLocaleString() + ' of ride income in a month']; case 'thrills': return [this.b.filter(b => b.ride && b.on && b.exc >= 6).length, g.n, g.n + ' rides with excitement of 6 or more']; case 'loan': return [this.park.loan && this.loan <= 0 ? 1 : 0, 1, 'Pay back the whole loan']; } }
  get deadline() { return Math.round(this.park.by * this.level.time); }
  goals() { if (this.done || !this.park.goals.length) return; const D = this.deadline; if (this.park.goals.every(g => { const s = this.goalState(g); return s[0] >= s[1]; })) { const f = (this.t / MONTH) / D, medal = f <= .6 ? 3 : f <= .8 ? 2 : f <= 1 ? 1 : 0; this.done = {medal, m: this.month}; this.emit('win', this.done); } else if (this.month >= D && !this.lateNote) { this.lateNote = true; this.emit('late'); } }

  /* ---------- saving ---------- */
  save() {
    const rle = a => { let s = '', i = 0; while (i < a.length) { let j = i; while (j < a.length && a[j] === a[i]) j++; s += (s ? ',' : '') + (j - i > 1 ? (j - i) + 'x' : '') + a[i]; i = j; } return s; };
    const G = this.guests.map(g => { const o = {}; for (const k in g) { if (['px', 'pz', 'th', 'f', 'mood', 'mk', 'ox', 'oz'].includes(k) || g[k] === 0 || g[k] === '' || g[k] == null) continue; o[k] = typeof g[k] === 'number' ? Math.round(g[k] * 100) / 100 : g[k]; } o.ox = +g.ox.toFixed(2); o.oz = +g.oz.toFixed(2); return o; });
    return {v: 1, park: this.park.id, level: this.levelId, land: this.land, seed: this.seed, N: this.N, h: rle(Array.from(this.h, v => v * 2)), ground: rle(this.ground), path: rle(this.path), pstyle: rle(this.pstyle), ql: rle(this.ql), sc: rle(this.sc), scr: rle(this.scr), prop: rle(this.prop), fill: rle(this.fill), smash: rle(this.smash), litter: rle(this.litter), puke: rle(this.puke),
      b: this.b.map(b => { const o = Object.assign({}, b); delete o.chain; o.busy = 0; o.fix = 0; return o; }), guests: G, staff: this.staff.map(s => ({id: s.id, k: s.k, name: s.name, c: s.c, home: s.home, rad: s.rad, jobs: s.jobs, hired: s.hired})),
      s: {t: this.t, month: this.month, week: this.week, cash: this.cash, loan: this.loan, gate: this.gate, open: this.open, name: this.name, books: this.books, cur: this.cur, known: this.known, research: this.research, ads: this.ads, awards: this.awards, news: this.news.slice(0, 15), weather: this.weather, events: this.events, stats: this.stats, rating: this.rating, done: this.done, lateNote: this.lateNote, nextId: this.nextId, nextG: this.nextG, lost: this.lost || 0, red: this.red || 0, tips: this.tips, begun: this.begun, hopped: this.hopped}};
  }
  static load(d) {
    const s = new Sim({park: d.park, level: d.level, land: d.land, seed: d.seed, size: d.N, salt: Math.round(d.s.t)}), un = (str, a, f) => { let i = 0; for (const p of str.split(',')) { const k = p.split('x'); if (k.length > 1) { const v = +k[1]; for (let n = +k[0]; n--;) a[i++] = f ? f(v) : v; } else a[i++] = f ? f(+p) : +p; } };
    un(d.h, s.h, v => v / 2); for (const k of ['ground', 'path', 'pstyle', 'sc', 'scr', 'prop', 'fill', 'smash', 'litter', 'puke']) un(d[k], s[k]); if (d.ql) un(d.ql, s.ql); Object.assign(s, d.s); if (s.park.open !== 'all') s.park.open.forEach(k => { s.known[k] = 1; }); else MF.RIDES.forEach(r => { s.known[r.id] = 1; }); s.owner.fill(0); s.beauty.fill(0);
    for (let i = 0; i < s.sc.length; i++) { if (s.sc[i]) s.glow(i, MF.SCENERY[s.sc[i] - 1].b); if (s.prop[i]) s.glow(i, MF.SCENERY[s.prop[i] - 1].b); }
    s.b = d.b; for (const b of s.b) { b.chain = []; for (const i of b.all) s.owner[i] = b.id; }
    s.guests = d.guests.map(g => Object.assign({cash: 0, spent: 0, hun: 0, thi: 0, loo: 0, tire: 0, sick: 0, happy: 0, at: 0, goal: null, th: [], did: {}, n: g.c, f: 0, item: '', it: 0, hold: 0, shirt: 0, skin: 0, hair: 0, pants: 0, hat: 0, wt: 0, rides: 0, mood: 0, idle: 0, a: 0, qs: 0, qt: 0, seat: 0, born: 0}, g, {n: g.st === 'walk' ? g.c : g.n || g.c, px: g.x, pz: g.z}));
    s.seats = {}; for (const g of s.guests) if (g.st === 'sit') s.seats[g.c] = (s.seats[g.c] || 0) + 1; else if (g.st === 'buy') { g.st = 'walk'; g.at = 0; g.goal = null; }
    s.staff = d.staff.map(o => { const x = o.c % s.N + .5, z = ((o.c / s.N) | 0) + .5; return Object.assign({n: o.c, f: 0, x, z, px: x, pz: z, a: 0, st: 'idle', wt: 0}, o); });
    s.gm = new Map(s.guests.map(g => [g.id, g])); s.net(); for (const b of s.b) if (b.ride) s.rate(b); s.figure(); s.landV++; s.sceneV++; s.bV++; s.dirtV++; return s;
  }
}
MF.Sim = Sim; MF.rideWorth = rideWorth;
})(typeof globalThis !== 'undefined' ? globalThis : window);
