/* Black Spruce Colliery: the floor plan, in metres (x east, z south), and how rock, brick and timber are drawn.
   The surface is written out by hand. The mine is a list of rooms, and its rock walls are worked out from where rooms meet.
   No floor sits above another: the levels lie side by side, and the hoist ride hides the jump. */
const LV1 = -3.2, LV2 = -5, LV3 = -6.8, LVC = -7.6;
const DIG = (() => {
  const g = (zn, y, c, ...rs) => rs.map(r => ({ n: 'dig', zn, y, c, w: 'rock', r })), nest = (zn, y, ...rs) => rs.map(r => ({ n: 'nest', zn, y, c: y + 2.25, w: 'rock', nest: 1, r }));
  return [
    { n: 'adit', zn: '1', y: 0, c: 2.35, w: 'rock', r: [6, 32, 9.4, 36], slope: 1 }, { n: 'adit', zn: '1', y: -1.6, c: 0.85, w: 'rock', r: [6, 36, 9.4, 40], slope: 1 },
    ...g('1', LV1, -0.2, [4, 40, 12, 47], [12, 41, 26, 46], [26, 40, 34, 50], [4, 47, 10, 62], [10, 56, 26, 62], [26, 50, 34, 62], [16, 46, 20, 56]), ...nest('1', LV1, [2, 53, 4, 55], [15, 39, 17, 41], [17, 62, 19, 64], [34, 58, 36, 60], [29, 38, 31, 40]),
    { n: 'incline', zn: '2', y: LV1, c: -0.6, w: 'rock', r: [34, 52, 40, 56], slope: 1 },
    ...g('2', LV2, -1.6, [40, 49, 50, 59], [50, 51, 62, 56], [62, 47, 70, 64], [43, 46, 47, 49], [46, 59, 62, 64], [64, 41, 70, 47]), { n: 'pump', zn: '2', y: LV2, c: -1.4, w: 'brick', r: [44, 40, 64, 46] }, ...nest('2', LV2, [42, 59, 44, 61], [55, 49, 57, 51], [70, 60.5, 72, 62.5], [53, 64, 55, 66], [50, 38, 52, 40]),
    { n: 'incline', zn: '3', y: LV2, c: -2.3, w: 'rock', r: [70, 53, 76, 57], slope: 1 },
    ...g('3', LV3, -3.2, [76, 48, 84, 60], [84, 48, 96, 53], [96, 46, 104, 62], [84, 57, 96, 62], [88, 53, 92, 57]), ...nest('3', LV3, [78, 60, 80, 62], [91, 62, 93, 64], [104, 52, 106, 54], [100, 44, 102, 46]),
    { n: 'throat', zn: '3', y: LV3, c: -4.2, w: 'rock', r: [78, 42, 82, 48], slope: 1 }, { n: 'cut', zn: 'c', y: LVC, c: 0.4, w: 'rock', big: 1, r: [72, 14, 98, 42] },
    { n: 'shaft', zn: 'h', y: -6, c: 1.4, w: 'rock', r: [56, 4, 64, 12] }, ...nest('h', -6, [54, 7, 56, 9], [64, 7, 66, 9])];
})();
const TOP = [
  { n: 'hall', zn: 's', r: [14, 6, 26, 16], c: 4.4, w: 'brick', v: [6.8, 'x'] }, { n: 'lamps', zn: 's', r: [4, 6, 14, 16], c: 3, w: 'cream' }, { n: 'shop', zn: 's', r: [26, 6, 37, 16], c: 3.6, w: 'green' }, { n: 'magazine', zn: 's', r: [37, 6, 46, 15], c: 2.75, w: 'stone' }, { n: 'winding', zn: 's', r: [37, 15, 46, 26], c: 5, w: 'board' },
  { n: 'yard', zn: 's', r: [4, 16, 37, 32], c: 2.5, w: 'board', open: true }];
const RAMPS = [[6, 32, 9.4, 40, 'z', 0, LV1, LV1 - 0.2, 0, 'dirt'], [34, 52, 40, 56, 'x', LV1, LV2, LV2 - 0.2, 0, 'dirt'], [70, 53, 76, 57, 'x', LV2, LV3, LV3 - 0.2, 0, 'dirt'], [78, 42, 82, 48, 'z', LVC, LV3, LVC - 0.2, 0, 'dirt']];
/* work out the rock walls: one wherever a room meets solid ground, a timbered arch where two rooms of different height meet, a boarded hole at every nest */
const DIGWALLS = (() => {
  const all = [...TOP, ...DIG], hit = (x, z) => all.find(({ r }) => x > r[0] && x < r[2] && z > r[1] && z < r[3]), out = [], seen = new Set(), fl = (x, z, R) => { const s = RAMPS.find(q => x > q[0] - 0.01 && x < q[2] + 0.01 && z > q[1] - 0.01 && z < q[3] + 0.01 && R.slope); return s ? s[5] + (s[6] - s[5]) * Math.max(0, Math.min(1, s[4] === 'x' ? (x - s[0]) / (s[2] - s[0]) : (z - s[1]) / (s[3] - s[1]))) : R.y; };
  const LOCKS = [['x', 34, 53.1, 54.9, LV1, 'i'], ['x', 70, 54.1, 55.9, LV2, 'j'], ['z', 42, 79.1, 80.9, LVC, 'k'], ['z', 46, 44.7, 46.3, LV2, 'u'], ['x', 64, 42.7, 44.3, LV2, 'u']];
  for (const R of DIG) for (const [ax, c] of [['z', R.r[1]], ['z', R.r[3]], ['x', R.r[0]], ['x', R.r[2]]]) {
    const X = ax === 'z', lo = X ? R.r[0] : R.r[1], hi = X ? R.r[2] : R.r[3], cut = new Set([lo, hi]); for (const { r } of all) if ([X ? r[1] : r[0], X ? r[3] : r[2]].includes(c)) [X ? r[0] : r[1], X ? r[2] : r[3]].forEach(v => { if (v > lo && v < hi) cut.add(v); }); const L = [...cut].sort((a, b) => a - b);
    for (let i = 0; i < L.length - 1; i++) {
      const a = L[i], b = L[i + 1], m = (a + b) / 2, k = `${ax}${c}:${a}:${b}`; if (seen.has(k)) continue; seen.add(k); const A = X ? hit(m, c - 0.05) : hit(c - 0.05, m), B = X ? hit(m, c + 0.05) : hit(c + 0.05, m); if ((A && A.zn === 's') || (B && B.zn === 's')) continue; const op = [], lk = LOCKS.find(l => l[0] === ax && l[1] === c && l[2] > a && l[3] < b);
      if (lk) op.push([lk[2], lk[3], 'lock', lk[4], lk[5]]); else if (A && B) { const y = Math.max(X ? fl(m, c, A) : fl(c, m, A), X ? fl(m, c, B) : fl(c, m, B)); if (A.nest || B.nest) op.push([m - 0.65, m + 0.65, 'bar', y]); else if (A.c === B.c && !A.slope && !B.slope) continue; else op.push([a + 0.12, b - 0.12, 'arch', y]); }
      out.push([X ? 'x' : 'z', c, a, b, op]); // station.js names a wall by the way it runs
    }
  } return out;
})();
STATIONS.push({ name: 'Black Spruce Colliery', mine: 1, wings: { a: ['Lamp House', 30], b: ['Machine Shop', 50], c: ['Magazine', 50], d: ['Winding House', 120], p: ['mine portal', 0, 'stick'], i: ['rail incline', 0, 'sat'], u: ['pump house', 150], j: ['lower incline', 0, 'keg'], k: ['last wall', 0, 'sun'] },
  size: [107, 67], mid: [25, 19], span: 34, cell: 0.42, low: -9, snow: [-4, -2, 54, 42], start: [17, 13.6], cam: [9, 2.2, 30, 21, 1.8, 15], sky: 0x0b1420, fog: 0x0e1822, hemi: [0xa6bbd4, 0x5a4432], lamp: 0xffd6a0,
  rooms: [...TOP, ...DIG],
  floors: [[14, 6, 26, 16, 0, 'slab'], [4, 6, 14, 16, 0, 'oak'], [26, 6, 37, 16, 0, 'slab'], [37, 6, 46, 15, 0, 'slab'], [37, 15, 46, 26, 0, 'oak'], [4, 16, 37, 32, 0, 'pack'], ...DIG.filter(d => !d.slope).map(d => [...d.r, d.y, d.n === 'pump' ? 'slab' : 'dirt', d.y - 0.2])],
  stairs: RAMPS, drifts: [],
  walls: [['x', 6, 4, 46, [[8, 9.2, 'win', 0], [17, 18.2, 'win', 0], [22.4, 23.6, 'win', 0], [30, 31.2, 'win', 0]]], ['x', 16, 4, 37, [[7.6, 9.1, 'lock', 0, 'a'], [17.2, 18.8, 'door', 0], [31, 32.5, 'lock', 0, 'b']]], ['x', 15, 37, 46, [[40.6, 42.1, 'lock', 0, 'd']]], ['x', 26, 37, 46, []],
    ['z', 4, 6, 32, [[8.8, 10, 'win', 0], [22, 23.4, 'bar', 0]]], ['z', 14, 6, 16, [[9.6, 11.1, 'lock', 0, 'a']]], ['z', 26, 6, 16, [[9.6, 11.1, 'lock', 0, 'b']]], ['z', 37, 6, 32, [[9.6, 11.1, 'lock', 0, 'c'], [19.4, 20.9, 'lock', 0, 'd']]], ['z', 46, 6, 26, [[8.4, 9.7, 'bar', 0], [17.6, 18.9, 'bar', 0]]],
    ['x', 32, 4, 37, [[6.8, 8.6, 'lock', 0, 'p'], [14, 15.4, 'bar', 0], [27, 28.4, 'bar', 0]]], ...DIGWALLS],
  rails: [], posts: [],
  spots: { F: [20, 11, 0, 0], W: [20.3, 6.5, 0, 0], T: [34.4, 6.5, 0, 0], V: [36.3, 14.8, 0, -HP], R: [4.6, 13.6, 0, HP] }, hall: [14, 6, 26, 16],
  lamps: [[17, 13, 3.7], [31.4, 11.4, 3], [9, 11, 2.6], [41.5, 10.6, 2.4], [41.5, 20.4, 3.9], [11.6, 24, 3.4], [23.6, 26.4, 3.4], [32.8, 20.4, 3.4], [7.7, 38.6, 0.2],
    [8, 43.5, -0.75], [19, 43.4, -0.75], [30, 44.6, -0.75], [7, 55, -0.75], [18, 59, -0.75], [30, 57, -0.75], [45, 54, -2.3], [56, 53.5, -2.3], [66, 51, -2.3], [66, 59.5, -2.3], [54, 43, -2.2], [54, 61.6, -2.3], [80, 54, -4], [90, 50.5, -4], [100, 54, -4], [90, 59.6, -4], [79, 33, -3], [91, 33, -3], [79, 21, -3], [91, 21, -3], [60, 8, -1.2], [23.4, 13, 3.7]],
  props: [['locker', 6.4, 15.6, 0, Math.PI], ['table', 10.6, 13.4, 0, 0], ['chair', 11.6, 13.5, 0, -HP], ['coats', 13.86, 13, 0, -HP], ['rug', 9.4, 10.6, 0, 0], ['wood', 15, 6.5, 0, 0], ['coal', 24.9, 9.2, 0, -HP], ['barrel', 25.4, 12.2, 0, 0], ['shelf', 28.4, 15.7, 0, Math.PI], ['crate', 36.2, 7, 0, 0], ['table', 30.4, 10.6, 0, HP], ['shelf', 45.6, 13, 0, -HP], ['crate', 38, 6.9, 0, 0], ['crate', 38.1, 25.2, 0, 0], ['barrel', 45.4, 15.7, 0, 0], ['barrel', 45.4, 25.3, 0, 0], ['map', 13.86, 8, 1.6, -HP],
    ['cat', 14.4, 27.2, 0, HP], ['bank', 21.4, 21.6, 0, 0], ['bank', 30.4, 29.8, 0, 0], ['crate', 5, 17.1, 0, 0], ['crate', 24.6, 31, 0, 0], ['barrel', 36.2, 16.8, 0, 0], ['barrel', 35.5, 16.7, 0, 0], ['wood', 20.4, 31.4, 0, Math.PI], ['crate', 36, 24.6, 0, 0], ['mast', 29.6, 24.4, 0, 0],
    ['crate', 11.2, 40.9, LV1, 0], ['barrel', 26.7, 40.7, LV1, 0], ['crate', 33.2, 61.2, LV1, 0], ['barrel', 9.4, 61.4, LV1, 0], ['sled', 24, 57.2, LV1, HP], ['crate', 40.9, 58.3, LV2, 0], ['barrel', 62.6, 47.7, LV2, 0], ['pumpset', 54, 41.6, LV2, 0], ['pumpset', 60.6, 41.6, LV2, 0], ['locker', 46.4, 40.4, LV2, 0], ['crate', 69.2, 63.2, LV2, 0], ['bunkbed', 47, 62.6, LV2, 0], ['bunkbed', 78, 59, LV3, HP], ['table', 81, 58.6, LV3, 0], ['crate', 83.3, 48.8, LV3, 0], ['barrel', 96.7, 61.3, LV3, 0], ['crate', 73.1, 40.8, LVC, 0], ['crate', 97, 40.9, LVC, 0], ['rubble', 77, 30, LVC, 0], ['rubble', 92.6, 29, LVC, 0], ['rubble', 85, 34.6, LVC, 0]] });

/* the cart runs along this line, and so do the rails: Level 2 up to the coal chute outside the Boiler House */
const RAIL = [[47, 54, LV2], [40, 54, LV2], [34, 54, LV1], [30, 54, LV1], [30, 43.5, LV1], [7.7, 43.5, LV1], [7.7, 40, LV1], [7.7, 32, 0], [7.7, 23.5, 0], [22.9, 18.6, 0], [22.9, 17.4, 0]];
{ const raw = finishes; finishes = function () { raw(); const std = (f, r, o) => new T.MeshStandardMaterial({ map: tex(512, 512, f, [1, 1]), roughness: r, envMapIntensity: 0.3, ...o }), blob = (g, w, h, n, c, a, b) => { for (let i = 0; i < n; i++) { g.fillStyle = c(); const x = rnd(0, w), y = rnd(0, h), q = rnd(a, b), k = rnd(0.35, 0.9), t = rnd(0, 3); for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { if (x + dx < -b || x + dx > w + b || y + dy < -b || y + dy > h + b) continue; g.beginPath(); g.ellipse(x + dx, y + dy, q, q * k, t, 0, 7); g.fill(); } } };
  FIN.rock = std((g, w, h) => { g.fillStyle = '#3d3a38'; g.fillRect(0, 0, w, h); blob(g, w, h, 60, () => `hsla(${rnd(20, 40)},${rnd(3, 9)}%,${rnd(16, 34)}%,.55)`, 30, 90); blob(g, w, h, 130, () => `hsla(${rnd(200, 230)},${rnd(3, 9)}%,${rnd(14, 38)}%,.5)`, 8, 30); g.lineCap = 'round'; for (let i = 0; i < 34; i++) { g.strokeStyle = `rgba(${Math.random() < 0.7 ? '10,9,9' : '120,116,110'},${rnd(0.25, 0.6)})`; g.lineWidth = rnd(1, 4); let x = rnd(0, w), y = rnd(0, h); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) g.lineTo(x += rnd(-46, 46), y += rnd(-22, 30)); g.stroke(); } speck(g, w, h, 1800, 0.16); }, 0.96);
  FIN.dirt = std((g, w, h) => { g.fillStyle = '#322d29'; g.fillRect(0, 0, w, h); blob(g, w, h, 90, () => `hsla(${rnd(20, 36)},${rnd(6, 14)}%,${rnd(11, 25)}%,.5)`, 14, 60); blob(g, w, h, 260, () => `hsla(30,5%,${rnd(8, 36)}%,.8)`, 2, 7); speck(g, w, h, 1600, 0.16); }, 1);
  FIN.brick = std((g, w, h) => { g.fillStyle = '#2f2723'; g.fillRect(0, 0, w, h); for (let r = 0; r < 16; r++) for (let c = -1; c < 8; c++) { g.fillStyle = `hsl(${rnd(8, 18)},${rnd(22, 36)}%,${rnd(20, 31)}%)`; g.fillRect(c * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 28); } speck(g, w, h, 1600, 0.16); }, 0.94);
  FIN.seam = new T.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.28, metalness: 0.25, flatShading: true, envMapIntensity: 1.1 }); }; }
Object.assign(PROP, {
  rubble(q, x, y, z) { for (let i = 0; i < 13; i++) { const a = rnd(0, 6.3), d = Math.sqrt(Math.random()) * 0.95, k = rnd(0.25, 0.6), o = add(new T.IcosahedronGeometry(1, 0), FIN.rock, x + Math.cos(a) * d, y + k * 0.3, z + Math.sin(a) * d); o.scale.set(k * 1.2, k, k); o.rotation.set(rnd(0, 6), rnd(0, 6), 0); o.castShadow = o.receiveShadow = true; } q.s(0, 0.35, 0, 1.7, 0.7, 1.7); },
  pumpset(q) { q.b(mat.iron, 0, 0.2, 0, 2.2, 0.4, 1.1); q.b(mat.green, -0.35, 0.85, 0, 1, 0.9, 0.8); q.b(M.dark, 0.6, 0.75, 0, 0.7, 0.7, 0.7); q.b(mat.iron, 0.6, 1.9, -0.2, 0.18, 1.9, 0.18); q.b(mat.iron, -0.6, 1.9, -0.2, 0.18, 1.9, 0.18); q.b(mat.iron, 0, 2.85, -0.2, 1.4, 0.18, 0.18); q.b(M.brass, -0.35, 1.36, 0.2, 0.3, 0.14, 0.3); q.b(mat.ice, -0.2, 0.5, 0.5, 1.4, 0.8, 0.3); q.s(0, 0.8, 0, 2.2, 1.6, 1.1); }
});
