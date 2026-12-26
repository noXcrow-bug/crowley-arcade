/* Smash Stars: blocks and the three maps. No screen needed (runs in Node too).
   A map is a W x L x H grid of blocks. Solid ground is layers 0 and 1, so you stand at height 2.
   Everything placed with M.s... is also placed turned half way round, so both teams get the same map. */
(function (G) {
'use strict';
const W = 30, L = 52, H = 13;
/* id: name, hp to break (0 = can't be broken), colour of the crumbs */
const B = {
  AIR: 0, GRASS: 1, DIRT: 2, ROCK: 3, COBBLE: 4, PLANK: 5, LOG: 6, HAY: 7, BRICK: 8, SAND: 9, SANDSTONE: 10,
  SNOW: 11, ICE: 12, WATER: 13, LEAF: 14, ROOF: 15, LAMP: 16, REDROCK: 17, PATH: 18, KEEP: 19
};
const HP = []; HP[4] = 65; HP[5] = 38; HP[6] = 50; HP[7] = 18; HP[8] = 70; HP[10] = 60; HP[12] = 45; HP[14] = 8; HP[15] = 40; HP[16] = 25; HP[19] = 60;
const CRUMB = { 4: 0x9a9da3, 5: 0xc98d4e, 6: 0x8a5a34, 7: 0xf0c64e, 8: 0xc0604a, 10: 0xe5b878, 12: 0x9fdcf5, 14: 0xe08a34, 15: 0xb8443a, 16: 0xffd070, 19: 0x8f9cb8 };
const solid = t => t !== 0 && t !== 13;

function Grid(ground, under, edge) {
  const g = new Uint8Array(W * L * H), at = (x, y, z) => x + W * (z + L * y);
  const M = {
    g, at,
    get(x, y, z) { return x < 0 || z < 0 || x >= W || z >= L ? 3 : y < 0 ? 3 : y >= H ? 0 : g[at(x, y, z)]; },
    set(x, y, z, t) { if (x >= 0 && z >= 0 && x < W && z < L && y >= 0 && y < H) g[at(x, y, z)] = t; },
    /* box, mirrored for the other team */
    box(x0, y0, z0, x1, y1, z1, t) {
      for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { M.set(x, y, z, t); M.set(W - 1 - x, y, L - 1 - z, t); }
    },
    col(x, z, h, t) { M.box(x, 2, z, x, 1 + h, z, t); }
  };
  for (let z = 0; z < L; z++) for (let x = 0; x < W; x++) {
    M.set(x, 0, z, under); M.set(x, 1, z, ground);
    const d = Math.min(x, z, W - 1 - x, L - 1 - z);
    if (d < 2) { /* the rim nobody can climb */
      const n = Math.sin(x * 1.7 + z * .9) + Math.sin(z * .53 - x * .4) * 1.4, h = (d ? 4 : 6) + Math.round(n * .8 + .6);
      for (let y = 2; y < 2 + h && y < H; y++) M.set(x, y, z, y === 1 + h ? edge[0] : edge[1]);
    }
  }
  return M;
}
/* the forge every base has: a brick hearth behind three weapon pads */
function forge(M, wall) {
  M.box(12, 2, 3, 17, 4, 3, wall); M.box(12, 5, 3, 17, 5, 3, B.ROOF); M.box(12, 5, 4, 17, 5, 4, B.ROOF);
  M.box(14, 5, 3, 15, 7, 3, wall); M.box(14, 2, 3, 15, 3, 3, B.LAMP); M.box(12, 2, 4, 12, 4, 4, wall); M.box(17, 2, 4, 17, 4, 4, wall);
}
const both = a => a.concat(a.map(p => [W - p[0], L - p[1]]));
const PADS = [[10.5, 7.5, 'cross'], [15, 7.5, 'cannon'], [19.5, 7.5, 'staff']];
const SPAWN = [[6.5, 7], [8.5, 8.5], [21.5, 8.5], [23.5, 7]];

const MAPS = [
{ id: 'quarry', name: 'The Quarry', line: 'Open middle. The most ore and the most danger.',
  sky: ['#4a9bd6', '#ffe2a8', '#f4b26a'], sun: [-.55, .8, .35], sunC: 0xffe6b8, sunI: 1.05, hemi: [0xcfe6ff, 0xb98a58, .78], fog: 0xf2c48c, land: 0xd9a566, fx: 'dust',
  build() {
    const M = Grid(B.SAND, B.REDROCK, [B.SANDSTONE, B.REDROCK]);
    for (let y = 2; y < H; y++) for (let z = 0; z < L; z++) for (let x = 0; x < W; x++) if (M.get(x, y, z) === B.SANDSTONE) M.set(x, y, z, B.REDROCK);
    forge(M, B.BRICK);
    /* the pit */
    for (let z = 18; z < 34; z++) for (let x = 7; x < 23; x++) { const e = Math.hypot((x - 14.5) / 8.4, (z - 25.5) / 8.4); if (e < 1) M.set(x, 1, z, 0), M.set(x, 0, z, B.REDROCK); }
    /* cover near home */
    M.box(6, 2, 11, 9, 3, 11, B.SANDSTONE); M.box(6, 4, 11, 6, 4, 11, B.SANDSTONE);
    M.box(20, 2, 11, 23, 3, 11, B.SANDSTONE); M.box(23, 2, 12, 23, 3, 13, B.SANDSTONE);
    M.box(13, 2, 13, 16, 2, 13, B.PLANK); M.box(13, 3, 13, 13, 3, 13, B.PLANK); M.box(16, 3, 13, 16, 3, 13, B.PLANK);
    /* side ledge with steps and a parapet */
    M.box(2, 2, 17, 4, 2, 25, B.SANDSTONE); M.box(2, 3, 19, 4, 3, 24, B.SANDSTONE); M.box(4, 4, 20, 4, 4, 20, B.SANDSTONE); M.box(4, 4, 23, 4, 4, 23, B.SANDSTONE);
    /* standing stones round the pit */
    M.box(8, 2, 16, 9, 4, 16, B.SANDSTONE); M.box(9, 5, 16, 9, 5, 16, B.SANDSTONE); M.box(19, 2, 17, 20, 3, 17, B.SANDSTONE);
    M.box(25, 2, 15, 26, 3, 16, B.HAY); M.box(26, 4, 16, 26, 4, 16, B.HAY); M.box(5, 2, 14, 5, 3, 14, B.PLANK);
    /* in the pit: a broken arch and crates */
    M.box(11, 1, 21, 11, 4, 21, B.COBBLE); M.box(14, 1, 21, 14, 4, 21, B.COBBLE); M.box(11, 5, 21, 14, 5, 21, B.COBBLE);
    M.box(18, 1, 22, 19, 2, 22, B.PLANK); M.box(18, 3, 22, 18, 3, 22, B.PLANK); M.box(10, 1, 25, 10, 2, 26, B.SANDSTONE);
    return M;
  },
  ore: [[15, 26], ...both([[12.5, 24.2], [18, 20.5], [3.5, 21.8]])] },

{ id: 'mill', name: 'Old Mill', line: 'Tight corners, a bridge, and a river to wade across.',
  sky: ['#5fb0d8', '#fff0c8', '#ffd08a'], sun: [.6, .7, -.35], sunC: 0xfff0cc, sunI: 1, hemi: [0xd6ecff, 0x7a8a4a, .8], fog: 0xdfe6c0, land: 0x7fa845, fx: 'leaves',
  build() {
    const M = Grid(B.GRASS, B.DIRT, [B.GRASS, B.ROCK]);
    forge(M, B.COBBLE);
    /* paths */
    M.box(13, 1, 8, 16, 1, 25, B.PATH); M.box(5, 1, 14, 24, 1, 15, B.PATH);
    /* river, with a log bridge in the middle and stepping stones at each end */
    for (let x = 0; x < W; x++) for (let z = 23; z < 29; z++) { const s = Math.round(Math.sin(x * .45) * .9), e = z - s; if (e >= 24 && e <= 27) { if (x > 1 && x < 28) { M.set(x, 1, z, B.WATER); } M.set(x, 0, z, B.SAND); } }
    M.box(13, 1, 22, 16, 1, 25, B.PLANK); M.box(12, 1, 23, 12, 2, 25, B.LOG); M.box(17, 1, 23, 17, 2, 25, B.LOG); M.box(12, 3, 23, 12, 3, 23, B.LAMP); M.box(17, 3, 23, 17, 3, 23, B.LAMP);
    M.box(5, 1, 24, 5, 1, 24, B.COBBLE); M.box(5, 1, 26, 5, 1, 26, B.COBBLE); M.box(24, 1, 25, 24, 1, 25, B.COBBLE);
    /* the mill house: walls, three doorways, half a roof */
    M.box(3, 2, 15, 9, 5, 21, B.PLANK); M.box(4, 2, 16, 8, 5, 20, 0);
    for (const c of [[3, 15], [9, 15], [3, 21], [9, 21]]) M.box(c[0], 2, c[1], c[0], 5, c[1], B.LOG);
    M.box(6, 2, 15, 7, 4, 15, 0); M.box(9, 2, 18, 9, 4, 19, 0); M.box(5, 2, 21, 6, 4, 21, 0); M.box(3, 3, 18, 3, 3, 18, 0);
    M.box(3, 6, 15, 9, 6, 16, B.ROOF); M.box(3, 6, 20, 9, 6, 21, B.ROOF); M.box(3, 7, 15, 9, 7, 15, B.ROOF); M.box(4, 2, 20, 4, 2, 20, B.HAY);
    /* orchard on the other side */
    for (const c of [[22, 18], [25, 20], [20, 21]]) { M.box(c[0], 2, c[1], c[0], 4, c[1], B.LOG); M.box(c[0] - 1, 5, c[1] - 1, c[0] + 1, 6, c[1] + 1, B.LEAF); M.box(c[0], 7, c[1], c[0], 7, c[1], B.LEAF); }
    /* haystacks, walls and carts for cover */
    M.box(20, 2, 12, 21, 3, 12, B.HAY); M.box(20, 2, 13, 20, 2, 13, B.HAY); M.box(24, 2, 15, 26, 2, 15, B.COBBLE); M.box(24, 3, 15, 24, 3, 15, B.COBBLE);
    M.box(11, 2, 11, 12, 3, 11, B.COBBLE); M.box(17, 2, 17, 18, 3, 17, B.PLANK); M.box(4, 2, 11, 6, 3, 11, B.COBBLE); M.box(12, 2, 19, 12, 3, 20, B.HAY);
    return M;
  },
  ore: [[15, 26], ...both([[7, 18.5], [8.5, 25.6], [23.5, 21.5]])], wheel: 1 },

{ id: 'frost', name: 'Frostkeep', line: 'Two towers and a great wall. The wall will not last.',
  sky: ['#1d2c5e', '#7d8fd0', '#f0b7a8'], sun: [-.5, .55, -.5], sunC: 0xffd2c0, sunI: .8, hemi: [0xb8c8ff, 0x8a96c0, .92], fog: 0xa9b2dc, land: 0xdfe8fa, fx: 'snow',
  build() {
    const M = Grid(B.SNOW, B.ROCK, [B.SNOW, B.ROCK]);
    forge(M, B.KEEP);
    /* the great wall across the middle, with three gates */
    M.box(2, 2, 25, 27, 5, 25, B.KEEP);
    for (let x = 2; x < 28; x += 2) M.box(x, 6, 25, x, 6, 25, B.ICE);
    M.box(13, 2, 25, 16, 4, 25, 0); M.box(5, 2, 25, 6, 4, 25, 0); M.box(23, 2, 25, 24, 4, 25, 0);
    M.box(12, 4, 24, 12, 4, 24, B.LAMP); M.box(17, 4, 24, 17, 4, 24, B.LAMP);
    /* a tower each, with steps up to the top */
    M.box(4, 2, 15, 8, 4, 19, B.KEEP); M.box(9, 2, 17, 9, 3, 19, B.KEEP); M.box(9, 4, 17, 9, 4, 17, B.KEEP); M.box(9, 3, 19, 9, 3, 19, 0); M.box(9, 2, 20, 9, 2, 20, 0); M.box(9, 4, 18, 9, 4, 18, 0);
    M.box(9, 2, 20, 9, 2, 20, 0); M.box(4, 5, 19, 4, 5, 19, B.ICE); M.box(6, 5, 19, 6, 5, 19, B.ICE); M.box(8, 5, 19, 8, 5, 19, B.ICE); M.box(4, 5, 15, 4, 5, 15, B.ICE); M.box(4, 5, 17, 4, 5, 17, B.ICE);
    /* cover in the yard */
    M.box(13, 2, 12, 16, 3, 12, B.ICE); M.box(20, 2, 14, 22, 3, 14, B.KEEP); M.box(22, 2, 15, 22, 3, 16, B.KEEP); M.box(12, 2, 19, 12, 3, 21, B.ICE); M.box(18, 2, 20, 19, 3, 20, B.PLANK);
    M.box(25, 2, 19, 26, 3, 20, B.PLANK); M.box(24, 2, 11, 25, 3, 11, B.ICE); M.box(5, 2, 11, 8, 2, 11, B.KEEP); M.box(5, 3, 11, 5, 3, 11, B.KEEP); M.box(15, 2, 16, 15, 4, 16, B.LOG); M.box(15, 5, 16, 15, 5, 16, B.LAMP);
    return M;
  },
  ore: [[15, 26], ...both([[6, 25.4], [15.5, 21.5], [22, 21.5]])] }
];
G.SS = Object.assign(G.SS || {}, { W, L, H, B, HP, CRUMB, solid, MAPS, PADS, SPAWN });
if (typeof module !== 'undefined') module.exports = G.SS;
})(typeof globalThis !== 'undefined' ? globalThis : window);
