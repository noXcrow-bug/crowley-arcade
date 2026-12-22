/* Lays out Merryfield's ready-made coasters and writes ../coasters.js.   node tools/make-coasters.js
   Each entry below is a wish list; the maker sketches random layouts, nudges each until it no longer clips itself, and keeps the best one that
   stays on its plot, clears the station and never turns too sharply. Change a seed to get a different layout. */
globalThis.self = globalThis; globalThis.THREE = require('../three.min.js'); globalThis.MF = {RIDES: [], STALLS: [], SCENERY: []};
const fs = require('fs'), path = require('path'); require('../models.js');
const TAU = Math.PI * 2, rng = s => { let a = s >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
/* id, name, style, w, d, top height, times round, bends, hills, tricks, colours, theme, seed, words */
const L = [
 // small and friendly
 ['caterpillar','Lettuce Express','kid',6,4,1.5,1,1,2,'',['#6fae4e','#ffd25e','#c8e07a'],'garden',1,'A leaf-green grub, very late for lunch and in no hurry at all.','bug'],
 ['bumble','Bumblebounce','kid',7,4,1.8,1,2,4,'',['#ffc53d','#3a3f4d','#fff0c2'],'garden',2,'Four little hops, each one with a buzz in it.','bee'],
 ['molehill','Mole Hills','kid',7,5,1.7,2,1,3,'',['#8a5a34','#c9a06a','#6fae4e'],'garden',3,'Up and down and under the neighbour\u2019s lawn.','mole'],
 ['snail','Snail Mail','kid',6,5,1.6,2,1,2,'',['#d9558a','#fdf3e0','#8fd6e8'],'garden',4,'Delivery in three to five business minutes.','snail'],
 ['duckling','Duckling Dash','kid',8,4,2.0,1,2,4,'',['#ffd25e','#f0803c','#4fb3d9'],'harbour',5,'Follow the leader, but quicker and with more quacking.','duck'],
 // tight little tracks
 ['crumbs','Crumb Chaser','mouse',7,5,3.0,0,0,3,'',['#f0803c','#dfe6ee','#ffd25e'],'candy',6,'Hairpin after hairpin, each one late.'],
 ['jam','Traffic Jam','mouse',8,6,3.6,0,0,4,'',['#e8504a','#ffd25e','#3f8fc4'],'space',7,'Little cars, tight corners and nobody indicating.'],
 ['daisies','Dizzy Daisies','spin',8,5,3.1,0,0,4,'',['#f08cb8','#ffd25e','#6fae4e'],'garden',8,'The track goes one way. Your seat has other plans.'],
 ['whirligig','Whirligig Run','spin',8,6,3.4,2,1,4,'',['#3aa6a0','#fdf3e0','#f0803c'],'garden',9,'Spinning pots of people, let loose downhill.'],
 // timber
 ['hayloft','Hayloft Hurtle','wood',10,5,3.6,2,1,5,'',['#b8854a','#c8413a','#ffd25e'],'garden',10,'Built from an old barn, and it still creaks like one.'],
 ['splinter','Old Splinterback','wood',12,6,4.4,2,3,7,'',['#8f5d3b','#fdf3e0','#3f9e63'],'winter',11,'Nobody remembers building it. Everybody remembers riding it.'],
 ['boardwalk','Boardwalk Bruiser','wood',14,5,4.2,1,2,8,'',['#dfe6ee','#e8504a','#3f8fc4'],'harbour',12,'A long white out-and-back with hop after hop after hop.'],
 ['giant','The Creaking Giant','wood',14,8,6.0,3,1,8,'',['#7a5138','#ffc53d','#c8413a'],'winter',13,'So much timber the squirrels hold meetings about it.'],
 ['porridge','Three Bears Racer','wood',11,6,3.8,2,2,6,'',['#c9935a','#6fae4e','#fdf3e0'],'winter',14,'Not too fast, not too slow. Actually, a bit too fast.'],
 // mine trains
 ['lantern','Lost Lantern Mine','mine',10,6,3.0,2,2,6,'',['#a8573a','#ffc53d','#6b5a4a'],'spooky',15,'The brakes were the first thing they forgot to dig up.'],
 ['pickaxe','Runaway Pickaxe','mine',12,7,3.8,3,1,7,'',['#c97a3a','#3aa6a0','#5b4a3c'],'harbour',16,'Three laps of the mountain with nobody at the front.'],
 // loops and twists
 ['pretzel','Pretzel Panic','steel',11,6,4.6,2,1,4,'loop cork',['#c8823a','#fdf3e0','#8a4b2c'],'candy',17,'Salty, twisted and gone in half a minute.'],
 ['knot','Double Knot','steel',12,7,5.0,2,1,4,'loop loop',['#3f8fc4','#ffffff','#e8504a'],'harbour',18,'Two loops back to back. Check your shoelaces.'],
 ['ribbon','Ribbon Riot','steel',12,6,4.6,2,1,4,'cork cork',['#d9558a','#ffffff','#7c5bc4'],'candy',19,'Two corkscrews tied in a bow.'],
 ['marmalade','Marmalade Twist','steel',13,7,5.2,2,3,5,'loop cork cork',['#f0803c','#ffd25e','#6fae4e'],'garden',20,'Bittersweet, sticky and upside down three times.'],
 ['magpie','Magpie\u2019s Muddle','steel',14,8,6.0,3,1,5,'loop loop cork',['#2c2a34','#ffffff','#3aa6a0'],'spooky',21,'It stole bits of every other coaster and kept the shiny ones.'],
 ['ladder','Snakes No Ladders','steel',14,8,6.2,2,1,5,'loop loop loop',['#3f9e63','#ffd25e','#e8504a'],'space',22,'Three loops in a row and only one way down.'],
 // hanging under the track
 ['owl','Upside Owl','hang',12,7,5.2,2,1,4,'loop',['#6a5a8c','#ffc53d','#9ad15e'],'spooky',23,'Hang below the rails with your feet in the night air.'],
 ['bats','Bat Out Of Breath','hang',13,7,5.6,2,1,5,'cork loop',['#2c2a34','#e8504a','#7c5bc4'],'spooky',24,'It hangs, it flaps and it never quite catches up.'],
 ['laundry','Laundry Day','hang',11,6,3.8,2,1,5,'',['#4fb3d9','#fdf3e0','#ff8fa8'],'harbour',25,'Pegged to the line in a very strong wind.'],
 // shot out of the station
 ['sneeze','The Big Sneeze','fast',11,6,5.0,1,2,4,'loop',['#a3d36a','#fdf3e0','#3aa6a0'],'candy',26,'Ah. Ah. Aaah.'],
 ['radish','Rocket Radish','fast',13,6,6.4,1,2,4,'',['#e8405a','#fdf3e0','#5ba54c'],'space',27,'Zero to vegetable in two seconds flat.'],
 ['hare','Slingshot Hare','fast',13,7,5.6,2,1,5,'loop cork',['#a87a4c','#6fe0d8','#fdf3e0'],'space',28,'The tortoise has asked for a rematch.'],
 // very tall
 ['gulp','Mount Gulp','tall',14,7,8.0,2,1,5,'',['#3f6fc4','#ffffff','#ffc53d'],'winter',29,'You can see the next town from the top. Briefly.'],
 ['goose','Skyscraper Goose','tall',15,7,9.0,1,2,6,'',['#fdf3e0','#f0803c','#3f5573'],'space',30,'Long neck, bad temper and a terrifying way of landing.'],
 // wings
 ['paper','Paper Plane','wing',12,7,5.0,2,1,4,'cork',['#ffffff','#3f8fc4','#e8504a'],'space',31,'Seats out on the wings with nothing above or below you.'],
 ['swan','Swan Dive','wing',13,8,6.2,2,1,4,'loop cork',['#fdf3e0','#2c2a34','#f0803c'],'harbour',32,'All grace on top. All panic underneath.'],
 // sliding in a channel
 ['toboggan','Toboggan Tumble','bob',10,7,4.0,2,1,3,'',['#4fb3d9','#ffffff','#e8504a'],'winter',33,'No rails. Just you, a sled and a very polished gutter.'],
 ['icicle','Icicle Run','bob',12,7,4.6,3,1,3,'',['#a9e2fb','#ffffff','#7c5bc4'],'winter',34,'Round and round the frozen drain, faster every time.'],
 // splashy
 ['otter','Otter Chaos','wet',11,6,4.2,2,1,4,'',['#8a5a34','#4fb3d9','#ffd25e'],'harbour',35,'Half coaster, half puddle, entirely the otter\u2019s idea.'],
 ['puddle','Puddle Jumpers','wet',10,5,3.2,1,2,4,'',['#ffd25e','#3f8fc4','#3f9e63'],'harbour',36,'Yellow boots strongly recommended.']
];
const S = {kid: {lo: .42, near: .55, cap: 12, cars: 6, per: 2}, mouse: {lo: .45, near: .55, cap: 16, cars: 4, per: 4}, spin: {lo: .45, near: .62, cap: 16, cars: 4, per: 4}, wood: {lo: .5, near: .66, cap: 20, cars: 5, per: 4}, mine: {lo: .45, near: .66, cap: 20, cars: 5, per: 4}, steel: {lo: .5, near: .64, cap: 20, cars: 5, per: 4}, hang: {lo: 1.0, near: .95, cap: 16, cars: 8, per: 2}, fast: {lo: .5, near: .64, cap: 16, cars: 4, per: 4}, tall: {lo: .5, near: .66, cap: 24, cars: 6, per: 4}, wing: {lo: .62, near: .95, cap: 16, cars: 4, per: 4}, bob: {lo: .5, near: .72, cap: 12, cars: 6, per: 2}, wet: {lo: .42, near: .66, cap: 16, cars: 4, per: 4}};
const cr = (a, b, c, d, t) => { const u = (c - a) * .5, v = (d - b) * .5; return b + u * t + (-3 * b + 3 * c - 2 * u - v) * t * t + (2 * b - 2 * c + u + v) * t * t * t; };
const dense = (P, k) => { const o = [], n = P.length; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const t = j / k, g = q => cr(P[(i + n - 1) % n][q], P[i][q], P[(i + 1) % n][q], P[(i + 2) % n][q], t); o.push([g(0), g(1), g(2)]); } return o; };
function plan(e, R) {   // the shape seen from above, starting at the middle of the front and heading left
  const [, , st, w, d, , rounds, bends] = e, A = w / 2 - .62, B = d / 2 - .6; let P = [];
  if (rounds === 0) { // rows of hairpins behind a straight front
    const rows = d >= 6 ? 5 : 3, z0 = B, gap = 2 * B / rows, m = A - .42; P.push([0, z0], [-1.3, z0], [-m, z0]); const up = -B; P.push([-A, z0 - .6], [-A, 0], [-A, up + .6], [-m, up]); let x = 1; for (let r = 0; r < rows; r++) { const z = up + r * gap, zz = z + gap, inset = r === rows - 1 ? 0 : 0; if (r === rows - 1) { P.push([x > 0 ? -1.2 : m - .6, z], [x > 0 ? .9 : .2, z], [x > 0 ? m : -.9, z]); if (x > 0) P.push([A, z + .45], [A, z0 - .5], [m, z0]); break; } const s = -m + .95; if (x > 0) P.push([s + .7, z], [0, z], [m - .3, z], [A, z + gap / 2], [m - .3, zz]); else P.push([0, z], [s + .6, z], [s - .05, z + gap / 2], [s + .6, zz]); x = -x; } if (x < 0) return null; P.push([1.3, z0]); return P.map(p => [p[0] + (R() - .5) * .06, p[1]]); }
  const dep = rounds === 1 ? .1 + R() * .5 : .42 + R() * .3, k = bends, ph = R() * .5 - .25, sq = .62 + R() * .3, n = Math.round((A + B) * 2 * rounds * .74); const wob = R() * .12, wp = R() * 6;
  for (let i = 0; i < n; i++) { const th = i / n * TAU * rounds, r = 1 - dep * (.5 - .5 * Math.cos(k * th / rounds + ph * Math.sin(th / rounds))) + wob * Math.sin(th * 1.5 / rounds + wp) * Math.sin(th / rounds / 2), sx = Math.sin(th), cz = Math.cos(th); P.push([-Math.sign(sx) * Math.pow(Math.abs(sx), sq) * r * A, Math.sign(cz) * Math.pow(Math.abs(cz), sq) * r * B]); }
  P = P.filter((p, i) => i === 0 || !(p[1] > B - .5 && Math.abs(p[0]) < 1.9 && (i < 4 || i > n - 4))); P[0] = [0, B]; P.splice(1, 0, [-1.25, B]); P.push([1.25, B]); return P;
}
let trickN = 0;
function attempt(e, R) {
  const [, , st, w, d, H, rounds, , hills, tr] = e, q = S[st], lo = q.lo, P = plan(e, R); if (!P) return null; const n = P.length, D = [0]; for (let i = 1; i <= n; i++) D[i] = D[i - 1] + Math.hypot(P[i % n][0] - P[i - 1][0], P[i % n][1] - P[i - 1][1]); const T = D[n], fast = st === 'fast';
  const l0 = 1.45, l1 = Math.min(T * .34, l0 + H * (fast ? 1.0 : 1.25 + R() * .4)), end = T - 1.9, dropL = Math.max(1.25, H * (.42 + R() * .3)), tricks = tr ? tr.split(' ') : []; const seg = (end - l1 - dropL) / Math.max(1, hills), am = []; for (let i = 0; i < hills; i++) am.push((.82 - i / hills * .5) * (.6 + R() * .4)); const phase = R() * .3;
  const Y = s => { if (s < l0 || s > end) return lo; if (s < l1) { const t = (s - l0) / (l1 - l0); return lo + (H - lo) * (t * .75 + t * t * (3 - 2 * t) * .25); } s -= l1; if (rounds === 0) { const t = s / (end - l1); return lo + (H - lo) * Math.pow(1 - t, .9) + Math.sin(t * TAU * hills) * .16 * (1 - t) * (t > .3 ? 1 : 0); } if (s < dropL) { const t = s / dropL; return lo + .05 + (H - lo - .05) * (1 - t * t * (3 - 2 * t)); } s -= dropL; const i = Math.min(hills - 1, Math.floor(s / seg)), t = s / seg - i; return lo + .05 + (H - lo) * am[i] * Math.pow(Math.sin(Math.PI * t), 2) * (st === 'bob' ? .5 : 1) + (st === 'bob' ? (H - lo) * .35 * (1 - (s + dropL) / (end - l1)) : 0); };
  let C = P.map((p, i) => [p[0], Y(D[i]), p[1]]); if (D[n] < 6) return null; C[0][1] = C[1][1] = C[n - 1][1] = lo;
  let used = [];
  for (const k of tricks) { // put each trick in a low, straight-ish place
    let done = false; for (let t = 0; t < 14 && !done; t++) { const m = C.length, i = 5 + Math.floor(R() * (m - 9)); if (used.some(u => u === C[i] || u === C[i + 1])) continue; const a = C[i], b = C[(i + 1) % m]; if (a.length > 3 || b.length > 3 || C[i - 1].length > 3 || C[(i + 2) % m].length > 3) continue; const pr = C[i - 1], nx = C[(i + 2) % m]; let hx = nx[0] - pr[0], hz = nx[2] - pr[2]; const hl = Math.hypot(hx, hz); if (hl < 1.8) continue; hx /= hl; hz /= hl; const s = R() < .5 ? 1 : -1, lx = -hz * s, lz = hx * s, c = [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2], y0 = lo + .08, ins = [];
      if (k === 'loop') { const r = Math.min(1.35, (H * .74 - y0) / 2) * (.8 + R() * .2), g = q.near * 1.34; if (r < .7) return null; const N = 12; ins.push([c[0] - hx * r * 1.05 - lx * g / 2, y0, c[2] - hz * r * 1.05 - lz * g / 2, 0, 1, 0]); for (let j = 1; j < N; j++) { const A = j / N * TAU, f = j / N - .5, x = Math.sin(A) * r * (1 - .16 * (1 - Math.cos(A)) / 2), y = (1 - Math.cos(A)) * r; ins.push([c[0] + hx * x + lx * g * f, y0 + y, c[2] + hz * x + lz * g * f, -Math.sin(A) * hx, Math.cos(A), -Math.sin(A) * hz]); } ins.push([c[0] + hx * r * 1.05 + lx * g / 2, y0, c[2] + hz * r * 1.05 + lz * g / 2, 0, 1, 0]); }
      else { const r = .42 + R() * .12, len = 2.5, N = 8; for (let j = 0; j <= N; j++) { const A = j / N * TAU, f = (j / N - .5) * len; ins.push([c[0] + hx * f + lx * Math.sin(A) * r, y0 + .12 + (1 - Math.cos(A)) * r, c[2] + hz * f + lz * Math.sin(A) * r, -lx * Math.sin(A), Math.cos(A), -lz * Math.sin(A)]); } }
      const gid = ++trickN; ins.forEach(p => p.g = gid); const reach = k === 'loop' ? 1.5 : 1.75, near = p => { const f = (p[0] - c[0]) * hx + (p[2] - c[2]) * hz; return Math.abs(f) < reach && Math.hypot(p[0] - c[0], p[2] - c[2]) < reach + .8; }; let a0 = i, a1 = i + 1; while (a0 > 3 && near(C[a0])) a0--; while (a1 < m - 3 && near(C[a1])) a1++; if (C.slice(a0 + 1, a1).some(p => p.length > 3)) continue; C = C.slice(0, a0 + 1).concat(ins, C.slice(a1)); done = true; }
    if (!done) return null;
  }
  C.forEach((p, i) => { if (p.length === 3) p.g = 0; });  return mend(C, e, R);
}
/* how wrong a layout is: 0 means it can be built */
function faults(C, e) {
  const [, , st, w, d, H, , , , tr] = e, q = S[st], lo = q.lo, X = w / 2 - .3 - (st === 'wing' ? .25 : 0), Z = d / 2 - .3 - (st === 'wing' ? .2 : 0), K = 5, V = dense(C, K), m = V.length, len = [0], tan = []; let F = 0;
  for (let i = 0; i < m; i++) { const a = V[i], b = V[(i + 1) % m], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) + 1e-6; len.push(len[i] + l); tan.push([(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l]); F += Math.max(0, Math.abs(a[0]) - X) * 3 + Math.max(0, Math.abs(a[2]) - Z) * 3 + Math.max(0, lo - .1 - a[1]) * 3 + Math.max(0, a[1] - H * 1.05) * 2; }
  const maxK = st === 'mouse' || st === 'spin' ? 3.4 : st === 'kid' ? 2.5 : 2.2, LEN = len[m], near = q.near, roof = lo + 1.75; let up = 0;
  for (let i = 0; i < m; i++) { const a = tan[i], b = tan[(i + 2) % m], dt = a[0] * b[0] + a[1] * b[1] + a[2] * b[2], l = ((i + 2 <= m ? len[i + 2] : LEN + len[i + 2 - m]) - len[i]) || .2, kv = Math.acos(Math.max(-1, Math.min(1, dt))) / l; F += Math.max(0, kv - maxK) * .35; up += Math.abs(a[1]) * (len[i + 1] - len[i]); if (!C[Math.floor(i / K)].g) F += Math.max(0, Math.abs(a[1]) - .93) * 3; }
  for (let i = 0; i < m; i++) { const a = V[i]; if (len[i] > 1.75 && len[i] < LEN - 1.75 && Math.abs(a[0]) < 1.45 && a[2] > d / 2 - 1.65) F += Math.min(Math.max(0, roof - a[1]), a[2] - d / 2 + 1.65 + .02, 1.45 - Math.abs(a[0]) + .02) * 2; for (let j = i + 2; j < m; j++) { const s = len[j] - len[i]; if (s < 1.5 || s > LEN - 1.5) continue; const b = V[j], x = a[0] - b[0], z = a[2] - b[2]; if (x > 1.2 || x < -1.2 || z > 1.2 || z < -1.2) continue; const y = a[1] - b[1], D = Math.sqrt(x * x + y * y + z * z); if (D < near) F += (near - D) * 1.5; const h = Math.hypot(x, z), nv = st === 'hang' ? 1.15 : .82; if (h < .4 && Math.abs(y) < nv) F += (nv - Math.abs(y)) * (.4 - h) * 3; } }
  return {F, LEN, up};
}
function mend(C, e, R) {
  const IT = e[9] ? 5200 : 2600; let f = faults(C, e); const n = C.length, groups = [...new Set(C.map(p => p.g))].filter(g => g); for (let k = 0; k < IT && f.F > 1e-9; k++) { const a = Math.max(.05, .55 * (1 - k / IT)), N = C.slice(), d = [(R() - .5) * a * 2, (R() - .5) * a * 2.4, (R() - .5) * a * 2]; if (groups.length && R() < .3) { const g = groups[Math.floor(R() * groups.length)], a = (R() - .5) * (k < IT / 2 ? .7 : .2), co = Math.cos(a), si = Math.sin(a), M = C.filter(p => p.g === g), cx = M.reduce((t, p) => t + p[0], 0) / M.length, cz = M.reduce((t, p) => t + p[2], 0) / M.length, sc = k < IT / 2 && M.length > 10 ? .94 + R() * .1 : 1, y0 = M[0][1]; d[1] *= .25; if (y0 + d[1] < S[e[2]].lo) d[1] = 0; for (let i = 0; i < n; i++) if (C[i].g === g) { const p = C[i], x = p[0] - cx, z = p[2] - cz; N[i] = [cx + (x * co - z * si) + d[0], y0 + (p[1] - y0) * sc + d[1], cz + (x * si + z * co) + d[2], p[3] * co - p[5] * si, p[4], p[3] * si + p[5] * co]; N[i].g = g; } } else { const i = 2 + Math.floor(R() * (n - 3)); if (C[i].g) continue; const w = R() < .4 ? 1 : 0; for (let j = i - w; j <= i + w; j++) { if (j < 2 || j > n - 2 || C[j].g) continue; N[j] = C[j].slice(); N[j].g = 0; const s = j === i ? 1 : .5; for (let q = 0; q < 3; q++) N[j][q] += d[q] * s; } } const t = faults(N, e); if (t.F <= f.F) { C = N; f = t; } if (k === 900 && f.F > 9) return null; }
  if (process.env.WHY && f.F > 1e-9) console.log('   left', f.F.toFixed(2)); return f.F > 1e-9 ? null : {C, score: f.LEN * .35 + f.up * 1.2, LEN: f.LEN, up: f.up};
}
const out = [], cat = []; let bad = 0;
for (const e of L) { if (process.env.ONLY && !process.env.ONLY.split(',').includes(e[0])) continue;
  const [id, name, st, w, d, H, rounds, , , tr, col, theme, seed, desc, head] = e, R = rng(seed * 991 + 5); let best = null, ok = 0; const t0 = Date.now(); for (let i = 0; i < 3000 && ok < 7 && Date.now() - t0 < 26000; i++) { const a = attempt(e, R); if (a) { ok++; if (!best || a.score > best.score) best = a; } }
  if (!best) { console.log('NO LAYOUT', id); bad++; continue; }
  const q = S[st], pts = best.C.map(p => p.map(v => Math.round(v * 100) / 100)), o = {n: Math.round(Math.min(680, Math.max(240, best.LEN * 9))), bank: st === 'bob' ? 2.6 : st === 'kid' || st === 'mouse' || st === 'spin' ? .5 : 1.6, lift: st === 'kid' ? 1 : st === 'fast' ? 1.8 : 1.4, g: st === 'kid' ? 3.6 : 5.2}; if (st === 'fast') o.launch = Math.sqrt(2 * o.g * H * 1.18) + .5; if (st === 'kid' || st === 'mouse' || st === 'spin') o.vmax = 4.2;
  const trk = new MF.Track(pts, o), vm = Math.max(...trk.vs), inv = (tr.match(/loop|cork/g) || []).length; let secs = 0; trk.vs.forEach(v => secs += trk.L / trk.n / v);
  const F = {kid: [3.1, 1.2, 1.0], mouse: [4.0, 3.4, 2.4], spin: [4.3, 3.6, 4.4], wood: [4.3, 3.1, 1.6], mine: [4.4, 2.8, 1.4], steel: [4.4, 3.6, 1.9], hang: [4.8, 3.7, 2.2], fast: [4.7, 4.1, 1.7], tall: [4.6, 3.8, 1.5], wing: [4.8, 3.6, 2.0], bob: [4.3, 3.2, 1.7], wet: [4.5, 2.7, 1.3]}[st], r = (v, a, b) => Math.round(Math.min(b, Math.max(a, v)) * 10) / 10;
  const exc = r(F[0] + H * .27 + inv * .38 + best.up * .035 + best.LEN * .012, 2, 9.4), int = r(F[1] + H * .36 + inv * .62 + (vm - 4) * .14, 1, 9.3), nau = r(F[2] + inv * .75 + best.LEN * .012 + H * .12, .6, 7.5), cost = Math.round((900 + w * d * 28 + best.LEN * 62 + H * 330 + inv * 720) * (st === 'kid' ? .37 : st === 'wood' ? .55 : .6) / 50) * 50;
  cat.push({id, name, cat: 'coaster', style: st, w, d, cost, cap: q.cap, dur: Math.round(Math.min(34, Math.max(14, 9 + best.LEN * .3))), exc, int, nau, run: Math.round(cost * .011 + 9), rel: st === 'kid' ? 94 : st === 'wood' ? 88 : st === 'fast' ? 84 : 87, theme, col, desc, wet: st === 'wet' ? 1 : undefined, top: Math.round(H * 10) / 10, inv, track: Math.round(best.LEN * 9), fast: Math.round(vm * 9.5)}); out.push([id, {st, head, pts, o, cars: q.cars, per: q.per}]); console.log(id.padEnd(12), st.padEnd(6), 'ok', String(ok).padStart(3), 'len', best.LEN.toFixed(0), 'up', best.up.toFixed(0), 'exc', exc, 'int', int, 'nau', nau, '$' + cost, (Date.now() - t0) + 'ms');
}
if (!process.env.ONLY) fs.writeFileSync(path.join(__dirname, '../coasters.js'), `/* Written by tools/make-coasters.js. Names, prices and ratings can be edited here; layouts are easier to change in the maker. */\n(function (G) {\n'use strict';\nconst MF = G.MF;\nMF.RIDES.push(\n${cat.map(c => ' ' + JSON.stringify(c)).join(',\n')}\n);\n/* pts: x, height, z, and where a trick needs it, which way is up */\nMF.COASTERS = {\n${out.map(o => ' ' + o[0] + ': ' + JSON.stringify(o[1])).join(',\n')}\n};\n})(typeof globalThis !== 'undefined' ? globalThis : window);\n`); console.log(cat.length, 'coasters', bad, 'missing');
