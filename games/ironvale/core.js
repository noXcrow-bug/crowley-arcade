'use strict';
/* Ironvale — core data: noise, blocks, items, recipes, textures, icons, sprites */
// ids that live inside a knight's own panel are looked up in that knight's half of the screen
const PIDS = new Set(['panel', 'pnTitle', 'pnTabs', 'pnClose', 'pnBody', 'pnInfo', 'craftQ', 'craftList', 'mapc', 'dogIn', 'dollc']), PNL = [];
const $ = id => PIDS.has(id) && PNL.length ? (id === 'panel' ? PNL[cp] : PNL[cp].querySelector('#' + id)) : document.getElementById(id);

function hash2(x, z, s) { let h = (Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(s, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function hash3(x, y, z, s) { return hash2(x * 31 + y * 1009, z * 17 + Math.imul(y, 7919), s); }
function rng(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const sm = t => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function noise2(x, z, s) { const xi = Math.floor(x), zi = Math.floor(z), xf = sm(x - xi), zf = sm(z - zi); const a = hash2(xi, zi, s), b = hash2(xi + 1, zi, s), c = hash2(xi, zi + 1, s), d = hash2(xi + 1, zi + 1, s); return lerp(lerp(a, b, xf), lerp(c, d, xf), zf); }
function fbm(x, z, s) { let v = 0, amp = .5, f = 1; for (let i = 0; i < 4; i++) { v += noise2(x * f, z * f, s + i * 101) * amp; amp *= .5; f *= 2; } return v / .9375; }
function noise3(x, y, z, s) { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = sm(x - xi), yf = sm(y - yi), zf = sm(z - zi); const h = (i, j, k) => hash3(xi + i, yi + j, zi + k, s);
  return lerp(lerp(lerp(h(0, 0, 0), h(1, 0, 0), xf), lerp(h(0, 1, 0), h(1, 1, 0), xf), yf), lerp(lerp(h(0, 0, 1), h(1, 0, 1), xf), lerp(h(0, 1, 1), h(1, 1, 1), xf), yf), zf); }

/* ---------- biomes ---------- */
const BIOMES = [
  { n: 'Meadowvale', col: '#5aa040' },
  { n: 'Darkwood', col: '#2e5a2a' },
  { n: 'Fenmarsh', col: '#5a6a3a' },
  { n: 'Frostpeaks', col: '#dfe8f2' },
  { n: 'Emberwaste', col: '#5a3a30' }
];

/* ---------- blocks ---------- */
// t:[top,side,bottom] tiles. Flags: tr cutout/transparent, ns not solid, pl cross plant, wt water, lava, lt light, gl fullbright,
// pk needs a pick, tier min pick tier, key village building key, roof needs roof, wood (brutes break it), dr drop id.
const BL = [null];
function B(id, n, t, o) { BL[id] = Object.assign({ n, t: Array.isArray(t) ? t : [t, t, t], hd: 1 }, o || {}); }
B(1, 'Grass', [0, 1, 2], { hd: .6, dr: 2, seed: 1 });
B(2, 'Dirt', 2, { hd: .5 });
B(3, 'Stone', 3, { hd: 2.2, pk: 1, tier: 1, dr: 4 });
B(4, 'Cobblestone', 4, { hd: 2.2, pk: 1, tier: 1 });
B(5, 'Oak log', [6, 5, 6], { hd: 1.5, wood: 1, log: 1 });
B(6, 'Oak planks', 7, { hd: 1.1, wood: 1 });
B(7, 'Leaves', 8, { hd: .25, leaf: 1, dr: 0 });
B(8, 'Sand', 9, { hd: .5 });
B(9, 'Coal ore', 10, { hd: 2.6, pk: 1, tier: 1, dr: 100 });
B(10, 'Iron ore', 11, { hd: 3, pk: 1, tier: 2 });
B(11, 'Gold ore', 12, { hd: 3, pk: 1, tier: 2 });
B(12, 'Castle stone', 13, { hd: 2.6, pk: 1, tier: 1, wall: 1 });
B(13, 'Forge', [15, 14, 16], { hd: 2.6, pk: 1, tier: 1, lt: 10, gl: 1 });
B(14, 'Lantern', 17, { hd: .3, gl: 1, lt: 15 });
B(15, 'Bedrock', 18, { hd: Infinity });
B(16, 'Tilled soil', [20, 2, 2], { hd: .5, dr: 2 });
B(17, 'Wheat', 21, { pl: 1, ns: 1, hd: .05, crop: 'w', dr: 115 });
B(18, 'Wheat', 22, { pl: 1, ns: 1, hd: .05, crop: 'w', dr: 115 });
B(19, 'Ripe wheat', 23, { pl: 1, ns: 1, hd: .05, crop: 'w', ripe: 1 });
B(20, 'Carrots', 24, { pl: 1, ns: 1, hd: .05, crop: 'c', dr: 108 });
B(21, 'Ripe carrots', 25, { pl: 1, ns: 1, hd: .05, crop: 'c', ripe: 1 });
B(22, 'Flax', 26, { pl: 1, ns: 1, hd: .05, crop: 'f', dr: 109 });
B(23, 'Ripe flax', 27, { pl: 1, ns: 1, hd: .05, crop: 'f', ripe: 1 });
B(24, 'Sapling', 28, { pl: 1, ns: 1, hd: .05 });
B(25, 'Water', 29, { wt: 1, ns: 1, tr: 1, hd: Infinity });
B(26, 'Glass', 30, { tr: 1, hd: .4 });
B(27, 'Thatch', 31, { hd: .6, wood: 1 });
B(28, 'Timber frame', 32, { hd: 1.2, wood: 1 });
B(29, 'Plaster', 33, { hd: 1 });
B(30, 'Slate', 34, { hd: 1.8, pk: 1, tier: 1 });
B(31, 'Door', 35, { hd: 1, door: 1, ns: 1, wood: 1 });
B(32, 'Bed', [36, 37, 72], { hd: .6, key: 'bed', roof: 1, wood: 1 });
B(33, 'Storehouse chest', [39, 38, 72], { hd: 1, key: 'store', wood: 1 });
B(34, 'Oven', [16, 40, 16], { hd: 2, pk: 1, tier: 1, key: 'baker', roof: 1, lt: 8, gl: 1 });
B(35, 'Anvil', [42, 41, 41], { hd: 2.5, pk: 1, tier: 1, key: 'smith', roof: 1 });
B(36, 'Hay bale', [43, 44, 43], { hd: .5, key: 'farmer' });
B(37, 'Chopping block', [45, 5, 6], { hd: 1.2, key: 'woodcutter', wood: 1 });
B(38, "Miner's post", [72, 46, 72], { hd: 1.2, key: 'miner', wood: 1 });
B(39, 'Fletching table', [47, 48, 72], { hd: 1.2, key: 'fletcher', wood: 1 });
B(40, 'Feed trough', [50, 49, 72], { hd: 1, key: 'herder', wood: 1 });
B(41, "Mason's bench", [51, 52, 72], { hd: 1.5, key: 'mason' });
B(42, 'Weapon rack', [72, 53, 72], { hd: 1.2, key: 'guard', wood: 1 });
B(43, 'Arrow rack', [72, 54, 72], { hd: 1.2, key: 'archer', wood: 1 });
B(44, 'Market stall', [56, 55, 72], { hd: 1.2, key: 'merchant', wood: 1 });
B(45, 'Ale barrel', [58, 57, 58], { hd: 1, key: 'innkeeper', roof: 1, wood: 1 });
B(46, 'Lute stand', [72, 59, 72], { hd: .8, key: 'bard', wood: 1 });
B(47, 'Altar', [61, 60, 60], { hd: 2.5, pk: 1, tier: 1, key: 'healer', roof: 1, lt: 6, gl: 1 });
B(48, 'Lectern', [63, 62, 72], { hd: 1, key: 'hall', roof: 1, wood: 1 });
B(49, 'Village banner', [72, 64, 72], { hd: 1, key: 'banner', wood: 1 });
B(50, 'Fence', 65, { tr: 1, hd: .8, wood: 1, deco: 1 });
B(51, 'Torch', 66, { pl: 1, ns: 1, hd: .05, lt: 13, gl: 1 });
B(52, 'Flower', 67, { pl: 1, ns: 1, hd: .05, deco: 1 });
B(53, 'Barrow heart', 68, { hd: 5, pk: 1, tier: 1, lt: 5, gl: 1 });
B(54, 'Mossy cobble', 69, { hd: 2.2, pk: 1, tier: 1, wall: 1 });
B(55, 'Wool', 70, { hd: .5, deco: 1 });
B(56, 'Ladder', 71, { tr: 1, ns: 1, hd: .5, ladder: 1, wood: 1 });
B(57, 'Darkgrass', [73, 74, 2], { hd: .6, dr: 2, seed: 1 });
B(58, 'Dark log', [76, 75, 76], { hd: 1.8, wood: 1, log: 1 });
B(59, 'Dark needles', 77, { hd: .25, leaf: 1, dr: 0 });
B(60, 'Mud', 78, { hd: .6 });
B(61, 'Bog iron ore', 79, { hd: 1.6, pk: 1, tier: 1 });
B(62, 'Reeds', 80, { pl: 1, ns: 1, hd: .05, dr: 0 });
B(63, 'Bog lily', 81, { pl: 1, ns: 1, hd: .05, dr: 161 });
B(64, 'Snow', 82, { hd: .5 });
B(65, 'Ice', 83, { hd: .6 });
B(66, 'Moonsilver ore', 84, { hd: 4, pk: 1, tier: 3, lt: 4 });
B(67, 'Frost crystal', 85, { pl: 1, ns: 1, hd: .3, lt: 8, gl: 1, dr: 162 });
B(68, 'Frost marble', 86, { hd: 3, pk: 1, tier: 1, wall: 1 });
B(69, 'Ash', 87, { hd: .5 });
B(70, 'Basalt', 88, { hd: 3, pk: 1, tier: 1, wall: 1 });
B(71, 'Sunstone ore', 89, { hd: 4.5, pk: 1, tier: 4, lt: 8, gl: 1 });
B(72, 'Lava', 90, { lava: 1, ns: 1, hd: Infinity, lt: 15, gl: 1 });
B(73, 'Gilded block', 91, { hd: 3, pk: 1, tier: 1, deco: 1 });
B(74, 'Throne', [93, 92, 92], { hd: 3, deco: 1, key: 'throne' });
B(75, 'Blast forge', [101, 94, 101], { hd: 3, pk: 1, tier: 1, lt: 10, gl: 1 });
B(76, 'Heartfire forge', [101, 95, 101], { hd: 3, pk: 1, tier: 1, lt: 13, gl: 1 });
B(77, 'Summoning stone', [97, 96, 96], { hd: Infinity, lt: 7, gl: 1 });
B(78, 'Runestone', [96, 98, 96], { hd: Infinity, lt: 5 });
B(79, 'Charred log', [100, 99, 100], { hd: 1.2, wood: 1, log: 1 });
B(80, 'Tall grass', 102, { pl: 1, ns: 1, hd: .05, dr: 0, seed: 1 });
B(81, 'Glowcap', 103, { pl: 1, ns: 1, hd: .05, lt: 9, gl: 1 });
B(82, 'Crystal cluster', 104, { pl: 1, ns: 1, hd: .6, lt: 11, gl: 1, dr: 191 });
B(83, 'Gem ore', 105, { hd: 3.4, pk: 1, tier: 2, dr: 192, lt: 3 });
B(84, 'Cobweb', 106, { pl: 1, ns: 1, hd: .4, dr: 104, web: 1 });
B(85, 'Campfire', 107, { pl: 1, ns: 1, hd: .5, lt: 14, gl: 1 });
B(86, 'Table', [108, 109, 108], { tr: 1, hd: 1, wood: 1, deco: 1 });
B(87, 'Chair', [108, 110, 108], { tr: 1, hd: 1, wood: 1, deco: 1 });
B(88, 'Bookshelf', [7, 111, 7], { hd: 1.2, wood: 1, deco: 1 });
B(89, 'Crate', 112, { hd: 1, wood: 1, deco: 1 });
B(90, 'Painting', [7, 113, 7], { hd: .8, wood: 1, deco: 1 });
B(91, 'Candles', 114, { pl: 1, ns: 1, hd: .05, lt: 12, gl: 1, deco: 1 });
B(92, 'Potted flower', 115, { pl: 1, ns: 1, hd: .1, deco: 1 });
B(93, 'Red wool', 116, { hd: .5, deco: 1 });
B(94, 'Blue wool', 117, { hd: .5, deco: 1 });
B(95, 'Green wool', 118, { hd: .5, deco: 1 });
B(96, 'Yellow wool', 119, { hd: .5, deco: 1 });
B(97, 'Crystal lamp', 120, { hd: .8, lt: 15, gl: 1, deco: 1 });
B(98, 'Deepstone', 121, { hd: 2.8, pk: 1, tier: 1, dr: 4 });
B(99, 'Well', [122, 123, 4], { hd: 2.2, pk: 1, tier: 1, deco: 1 });
// the medieval set (numbers above the items, so old saves never clash)
B(210, 'Oak beam', 124, { hd: 1.4, wood: 1 }); B(211, 'Clay roof', 125, { hd: 1.4, pk: 1, tier: 1 }); B(212, 'Brick', 126, { hd: 2.2, pk: 1, tier: 1, wall: 1 }); B(213, 'Braced timber', 33, { hd: 1.2, wood: 1 });
B(214, 'Stone pillar', 13, { hd: 2.2, pk: 1, tier: 1, deco: 1, tr: 1 }); B(215, 'Paving stone', 127, { hd: 2, pk: 1, tier: 1 }); B(216, 'Shuttered window', 7, { tr: 1, hd: .8, wood: 1, deco: 1 }); B(217, 'Stained glass', 128, { tr: 1, hd: .4, deco: 1 });
B(218, 'Flower box', 7, { tr: 1, hd: .5, wood: 1, deco: 1 }); B(219, 'Hanging lantern', 17, { tr: 1, ns: 1, hd: .3, lt: 15, gl: 1, deco: 1 }); B(220, 'Rug', 129, { pl: 1, ns: 1, hd: .1, deco: 1 }); B(221, 'Bunting', 70, { tr: 1, ns: 1, hd: .1, deco: 1 });
const NBL = BL.length;

/* ---------- items ---------- */
const IT = {
  100: { n: 'Coal' }, 101: { n: 'Iron ingot' }, 102: { n: 'Steel ingot' }, 103: { n: 'Gold ingot' }, 104: { n: 'Twine' },
  105: { n: 'Arrows' }, 106: { n: 'Crossbow bolts' },
  107: { n: 'Wheat', food: 1, feed: 1 }, 108: { n: 'Carrot', food: 3, plant: 20 }, 109: { n: 'Flax', plant: 22 },
  110: { n: 'Wooden sword', k: 'sword', dmg: 2, cd: .4, col: 0xa8743e },
  111: { n: 'Iron sword', k: 'sword', dmg: 4, cd: .42, col: 0xc4ccd8 },
  112: { n: 'Steel longsword', k: 'sword', dmg: 7, cd: .5, col: 0xf2f6ff },
  113: { n: 'Moonsilver blade', k: 'sword', dmg: 10, cd: .45, col: 0xbfe4ff, frost: 1 },
  114: { n: 'Sunsteel greatsword', k: 'sword', dmg: 14, cd: .6, col: 0xffc860, fire: 1 },
  115: { n: 'Wheat seeds', plant: 17 },
  120: { n: 'Hunting bow', k: 'bow' }, 121: { n: 'Crossbow', k: 'xbow' }, 122: { n: 'Hoe', k: 'hoe' }, 123: { n: 'Blueprint book', k: 'bp' },
  130: { n: 'Stone pick', k: 'pick', pm: 2.5, tier: 1, dmg: 2, col: 0x8c8c8c },
  131: { n: 'Iron pick', k: 'pick', pm: 4, tier: 2, dmg: 3, col: 0xc4ccd8 },
  132: { n: 'Steel pick', k: 'pick', pm: 5.5, tier: 3, dmg: 4, col: 0xf2f6ff },
  133: { n: 'Moonsilver pick', k: 'pick', pm: 7, tier: 4, dmg: 5, col: 0xbfe4ff },
  134: { n: 'Antler pick', k: 'pick', pm: 3.5, tier: 2, dmg: 3, col: 0xe8dcc0 },
  140: { n: 'Padded gambeson', k: 'arm', ap: 2, look: 1 },
  141: { n: 'Mail hauberk', k: 'arm', ap: 4, look: 2 },
  142: { n: 'Iron plate', k: 'arm', ap: 6, look: 3 },
  143: { n: 'Steel plate', k: 'arm', ap: 8, look: 4 },
  144: { n: 'Gilded steel', k: 'arm', ap: 9, look: 5 },
  145: { n: 'Moonsilver plate', k: 'arm', ap: 11, look: 6, cold: 1 },
  146: { n: 'Sunsteel plate', k: 'arm', ap: 13, look: 7, heat: 1 },
  150: { n: 'Bread', food: 6 }, 151: { n: 'Egg', food: 2 }, 152: { n: 'Milk', food: 3 }, 153: { n: 'Leather' }, 154: { n: 'Carrot pie', food: 9 },
  160: { n: 'Bone' }, 161: { n: 'Bog lily' }, 162: { n: 'Frost crystal' }, 164: { n: 'Moonsilver bar' }, 165: { n: 'Sunsteel bar' },
  170: { n: "Grimhorn's antler" }, 171: { n: "The Wight's crown" }, 172: { n: 'Wyrm scale' }, 173: { n: 'Drake heart' }, 174: { n: 'Ember crown' },
  175: { n: 'Wyrmhide cloak', cloak: 1 }, 176: { n: 'Drakescale ward', ward: 1 },
  186: { n: 'Fishing rod', k: 'rod' }, 187: { n: 'Raw fish', food: 1 }, 188: { n: 'Cooked fish', food: 6 }, 189: { n: 'Fish pie', food: 11 },
  191: { n: 'Crystal shard' }, 192: { n: 'Gem' }, 193: { n: 'Mushroom stew', food: 8 }, 194: { n: 'Homestone', k: 'home' }, 195: { n: 'Treasure map', k: 'tmap' },
  196: { n: 'Old boot' }, 197: { n: 'Golden salmon', food: 4 },
  198: { n: "Mason's chisel", k: 'chisel' }, 199: { n: 'Wooden bucket', k: 'bucket' }, 200: { n: 'Bucket of water', k: 'wbucket' },
  180: { n: 'Grimhorn trophy', trophy: 0 }, 181: { n: 'Wight trophy', trophy: 1 }, 182: { n: 'Wyrm trophy', trophy: 2 }, 183: { n: 'Drake trophy', trophy: 3 }, 184: { n: 'Ember King trophy', trophy: 4 }
};
const isBlock = id => id < 100 || id >= 210;
const nameOf = id => id == null ? '' : isBlock(id) ? (BL[id] ? BL[id].n : '?') : (IT[id] ? IT[id].n : '?');

/* ---------- recipes: st = station block within 4 ---------- */
const STN = { 13: 'forge', 75: 'blast forge', 76: 'heartfire forge', 34: 'oven', 85: 'campfire' };
const RC = [
  // building blocks
  { o: 6, n: 4, i: { 5: 1 }, c: 'Blocks' }, { o: 6, n: 4, i: { 58: 1 }, c: 'Blocks' }, { o: 6, n: 2, i: { 79: 1 }, c: 'Blocks' },
  { o: 12, n: 4, i: { 4: 4 }, c: 'Blocks' }, { o: 29, n: 4, i: { 8: 2, 4: 1 }, c: 'Blocks' }, { o: 28, n: 4, i: { 6: 2, 8: 1 }, c: 'Blocks' },
  { o: 27, n: 4, i: { 107: 3 }, c: 'Blocks' }, { o: 30, n: 4, i: { 4: 3 }, c: 'Blocks' }, { o: 26, n: 4, i: { 8: 4 }, c: 'Blocks', st: 13 },
  { o: 50, n: 4, i: { 6: 3 }, c: 'Blocks' }, { o: 56, n: 4, i: { 6: 3 }, c: 'Blocks' }, { o: 51, n: 4, i: { 100: 1, 6: 1 }, c: 'Blocks' },
  { o: 14, n: 2, i: { 101: 1, 100: 1 }, c: 'Blocks', st: 13 }, { o: 31, n: 1, i: { 6: 4, 101: 1 }, c: 'Blocks', st: 13 },
  { o: 55, n: 1, i: { 109: 4 }, c: 'Blocks' }, { o: 85, n: 1, i: { 5: 2, 100: 1 }, c: 'Blocks' }, { o: 85, n: 1, i: { 58: 2, 100: 1 }, c: 'Blocks' }, { o: 73, n: 1, i: { 103: 4 }, c: 'Blocks', st: 13 }, { o: 74, n: 1, i: { 73: 4, 55: 4 }, c: 'Blocks', st: 76 },
  { o: 210, n: 4, i: { 5: 1 }, c: 'Blocks' }, { o: 210, n: 4, i: { 58: 1 }, c: 'Blocks' }, { o: 213, n: 4, i: { 6: 3, 8: 1 }, c: 'Blocks' }, { o: 212, n: 4, i: { 2: 2, 4: 2 }, c: 'Blocks' }, { o: 211, n: 4, i: { 2: 3, 100: 1 }, c: 'Blocks' }, { o: 215, n: 4, i: { 4: 2, 8: 1 }, c: 'Blocks' },
  { o: 214, n: 2, i: { 12: 2 }, c: 'Decor' }, { o: 216, n: 2, i: { 6: 3, 8: 2 }, c: 'Decor' }, { o: 217, n: 2, i: { 26: 2, 52: 1 }, c: 'Decor' }, { o: 218, n: 1, i: { 6: 2, 52: 2 }, c: 'Decor' }, { o: 219, n: 1, i: { 14: 1, 104: 1 }, c: 'Decor' }, { o: 220, n: 2, i: { 55: 1, 52: 1 }, c: 'Decor' }, { o: 221, n: 3, i: { 104: 2, 55: 1 }, c: 'Decor' },
  // tools
  { o: 104, n: 1, i: { 109: 2 }, c: 'Tools' }, { o: 104, n: 1, i: { 7: 3 }, c: 'Tools' }, { o: 104, n: 1, i: { 59: 3 }, c: 'Tools' },
  { o: 122, n: 1, i: { 6: 2, 4: 1 }, c: 'Tools' }, { o: 123, n: 1, i: { 6: 1, 104: 1 }, c: 'Tools' },
  { o: 130, n: 1, i: { 6: 2, 4: 3 }, c: 'Tools' }, { o: 186, n: 1, i: { 6: 2, 104: 2 }, c: 'Tools' }, { o: 194, n: 1, i: { 4: 4, 100: 1 }, c: 'Tools' }, { o: 198, n: 1, i: { 4: 2, 6: 1 }, c: 'Tools' }, { o: 199, n: 1, i: { 6: 3, 104: 1 }, c: 'Tools' }, { o: 134, n: 1, i: { 170: 1, 6: 2 }, c: 'Tools' },
  { o: 131, n: 1, i: { 101: 3, 6: 2 }, c: 'Tools', st: 13 }, { o: 132, n: 1, i: { 102: 3, 6: 2 }, c: 'Tools', st: 75 },
  { o: 133, n: 1, i: { 164: 3, 6: 2 }, c: 'Tools', st: 75 },
  // smelting
  { o: 101, n: 1, i: { 10: 1, 100: 1 }, c: 'Smelting', st: 13 }, { o: 103, n: 1, i: { 11: 1, 100: 1 }, c: 'Smelting', st: 13 },
  { o: 102, n: 1, i: { 61: 2, 100: 1 }, c: 'Smelting', st: 75 }, { o: 164, n: 1, i: { 66: 1, 100: 2 }, c: 'Smelting', st: 75 },
  { o: 165, n: 1, i: { 71: 1, 100: 2 }, c: 'Smelting', st: 76 },
  { o: 13, n: 1, i: { 4: 8 }, c: 'Smelting' }, { o: 75, n: 1, i: { 12: 6, 101: 4, 171: 1 }, c: 'Smelting', st: 13 },
  { o: 76, n: 1, i: { 68: 6, 102: 4, 173: 1 }, c: 'Smelting', st: 75 },
  // arms
  { o: 110, n: 1, i: { 6: 3 }, c: 'Arms' }, { o: 120, n: 1, i: { 6: 3, 104: 2 }, c: 'Arms' }, { o: 105, n: 8, i: { 6: 1, 4: 1 }, c: 'Arms' },
  { o: 111, n: 1, i: { 101: 2, 6: 1 }, c: 'Arms', st: 13 }, { o: 121, n: 1, i: { 6: 3, 101: 2, 104: 2 }, c: 'Arms', st: 13 },
  { o: 106, n: 6, i: { 101: 1, 6: 1 }, c: 'Arms', st: 13 }, { o: 112, n: 1, i: { 102: 3, 6: 1, 153: 1 }, c: 'Arms', st: 75 },
  { o: 113, n: 1, i: { 164: 4, 102: 1, 153: 1 }, c: 'Arms', st: 75 }, { o: 114, n: 1, i: { 165: 5, 164: 2 }, c: 'Arms', st: 76 },
  // armour
  { o: 140, n: 1, i: { 55: 4, 104: 2 }, c: 'Armour' }, { o: 141, n: 1, i: { 101: 4, 153: 1 }, c: 'Armour', st: 13 },
  { o: 142, n: 1, i: { 101: 6, 153: 2 }, c: 'Armour', st: 13 }, { o: 143, n: 1, i: { 102: 6, 153: 2 }, c: 'Armour', st: 75 },
  { o: 144, n: 1, i: { 102: 5, 103: 3, 153: 2 }, c: 'Armour', st: 75 }, { o: 145, n: 1, i: { 164: 8, 153: 2 }, c: 'Armour', st: 75 },
  { o: 146, n: 1, i: { 165: 8, 153: 2 }, c: 'Armour', st: 76 },
  { o: 175, n: 1, i: { 172: 1, 153: 3, 55: 2 }, c: 'Armour' }, { o: 176, n: 1, i: { 173: 1, 164: 2 }, c: 'Armour', st: 75 },
  // village
  { o: 49, n: 1, i: { 6: 2, 104: 2 }, c: 'Village' }, { o: 32, n: 1, i: { 6: 3, 55: 3 }, c: 'Village' }, { o: 32, n: 1, i: { 6: 3, 36: 1 }, c: 'Village' },
  { o: 33, n: 1, i: { 6: 8 }, c: 'Village' }, { o: 48, n: 1, i: { 6: 4, 104: 1 }, c: 'Village' }, { o: 36, n: 1, i: { 107: 6 }, c: 'Village' }, { o: 99, n: 1, i: { 4: 8, 6: 2, 200: 1 }, c: 'Village' },
  { o: 37, n: 1, i: { 5: 2 }, c: 'Village' }, { o: 38, n: 1, i: { 6: 4, 4: 2 }, c: 'Village' }, { o: 41, n: 1, i: { 6: 4, 4: 4 }, c: 'Village' },
  { o: 40, n: 1, i: { 6: 4, 107: 2 }, c: 'Village' }, { o: 34, n: 1, i: { 4: 8, 100: 1 }, c: 'Village' },
  { o: 35, n: 1, i: { 101: 5 }, c: 'Village', st: 13 }, { o: 39, n: 1, i: { 6: 4, 104: 2 }, c: 'Village' },
  { o: 42, n: 1, i: { 6: 4, 101: 1 }, c: 'Village', st: 13 }, { o: 43, n: 1, i: { 6: 3, 105: 8 }, c: 'Village' },
  { o: 44, n: 1, i: { 6: 6, 109: 2 }, c: 'Village' }, { o: 45, n: 1, i: { 6: 6, 107: 4 }, c: 'Village' },
  { o: 46, n: 1, i: { 6: 3, 104: 3 }, c: 'Village' }, { o: 47, n: 1, i: { 12: 4, 103: 1 }, c: 'Village', st: 13 },
  // food
  { o: 150, n: 1, i: { 107: 3 }, c: 'Food', st: 34 }, { o: 154, n: 1, i: { 108: 2, 107: 2, 151: 1 }, c: 'Food', st: 34 },
  { o: 188, n: 1, i: { 187: 1 }, c: 'Food', st: 85 }, { o: 188, n: 1, i: { 197: 1 }, c: 'Food', st: 85 }, { o: 193, n: 1, i: { 81: 3 }, c: 'Food', st: 85 },
  { o: 188, n: 1, i: { 187: 1 }, c: 'Food', st: 34 }, { o: 189, n: 1, i: { 188: 2, 107: 2, 151: 1 }, c: 'Food', st: 34 },
  // decor
  { o: 86, n: 1, i: { 6: 4 }, c: 'Decor' }, { o: 87, n: 2, i: { 6: 3 }, c: 'Decor' }, { o: 88, n: 1, i: { 6: 6, 55: 1 }, c: 'Decor' }, { o: 89, n: 1, i: { 6: 6 }, c: 'Decor' },
  { o: 90, n: 1, i: { 6: 2, 55: 1, 52: 2 }, c: 'Decor' }, { o: 91, n: 2, i: { 100: 1, 104: 1 }, c: 'Decor' }, { o: 92, n: 1, i: { 52: 1, 4: 1 }, c: 'Decor' },
  { o: 93, n: 1, i: { 55: 1, 52: 1 }, c: 'Decor' }, { o: 94, n: 1, i: { 55: 1, 109: 1 }, c: 'Decor' }, { o: 95, n: 1, i: { 55: 1, 7: 2 }, c: 'Decor' }, { o: 96, n: 1, i: { 55: 1, 107: 2 }, c: 'Decor' },
  { o: 97, n: 1, i: { 191: 4, 26: 1 }, c: 'Decor' }, { o: 14, n: 2, i: { 101: 1, 100: 1 }, c: 'Decor', st: 13 }
];
const RCATS = ['All', 'Blocks', 'Tools', 'Smelting', 'Arms', 'Armour', 'Village', 'Food', 'Decor'];

/* ---------- market (coin) ---------- */
const VAL = { 5: 1, 58: 1, 55: 3, 107: 1, 108: 1, 109: 1, 150: 3, 154: 6, 151: 1, 152: 2, 153: 3, 100: 2, 10: 3, 11: 6, 61: 3, 66: 8, 71: 12,
  101: 6, 103: 12, 102: 15, 164: 22, 165: 30, 160: 2, 161: 2, 162: 4, 4: 0, 6: 0,
  187: 1, 188: 3, 189: 8, 193: 5, 191: 3, 192: 15, 197: 20, 81: 1 };
const BUY = [
  { id: 115, n: 8, c: 4 }, { id: 24, n: 2, c: 3 }, { id: 55, n: 1, c: 6 }, { id: 153, n: 1, c: 6 }, { id: 101, n: 1, c: 12 },
  { id: 103, n: 1, c: 24 }, { id: 105, n: 16, c: 8 }, { id: 106, n: 12, c: 12 }, { id: 14, n: 2, c: 10 }, { id: 52, n: 4, c: 2 },
  { id: 26, n: 8, c: 6 }, { id: 186, n: 1, c: 5 }, { id: 195, n: 1, c: 25 }, { id: 'dog', n: 1, c: 30 }, { id: 'horse', n: 1, c: 40 }, { id: 'sheep', n: 1, c: 15 }, { id: 'chicken', n: 1, c: 8 }, { id: 'cow', n: 1, c: 20 }
];

/* ---------- roles ---------- */
const ROLES = {
  settler: { n: 'Settler', tier: 1, col: 0x8a7a60 },
  farmer: { n: 'Farmer', tier: 1, col: 0x6a8a3a, hat: 0xd8c070 },
  woodcutter: { n: 'Woodcutter', tier: 1, col: 0x8a4a2a },
  miner: { n: 'Miner', tier: 2, col: 0x5a5a62, hat: 0xd8b020 },
  smith: { n: 'Blacksmith', tier: 2, col: 0x3a3a3e },
  mason: { n: 'Mason', tier: 2, col: 0x9a9080 },
  herder: { n: 'Herder', tier: 2, col: 0x7a9a6a },
  merchant: { n: 'Merchant', tier: 3, col: 0x8a2a6a },
  guard: { n: 'Guard', tier: 3, col: 0x2a4ab8, helm: 1 },
  fletcher: { n: 'Fletcher', tier: 3, col: 0x3a6a3a },
  baker: { n: 'Baker', tier: 3, col: 0xe8e0d0 },
  innkeeper: { n: 'Innkeeper', tier: 3, col: 0x9a3a2a },
  archer: { n: 'Archer', tier: 4, col: 0x2a5a2a, hood: 1 },
  healer: { n: 'Healer', tier: 4, col: 0xf0f0f0 },
  bard: { n: 'Bard', tier: 4, col: 0xc83070, hat: 0xc83070 }
};
const KEY_ROLE = { farmer: 'farmer', woodcutter: 'woodcutter', miner: 'miner', smith: 'smith', mason: 'mason', herder: 'herder',
  merchant: 'merchant', guard: 'guard', fletcher: 'fletcher', baker: 'baker', innkeeper: 'innkeeper', archer: 'archer', healer: 'healer', bard: 'bard' };
const TIERS = ['', 'Camp', 'Hamlet', 'Village', 'Town', 'Castle town'];
const NAMES = ['Ada', 'Wat', 'Hugh', 'Maud', 'Alys', 'Piers', 'Godric', 'Edith', 'Osric', 'Agnes', 'Rowan', 'Tobin', 'Elsa', 'Bram', 'Wynn', 'Cedric',
  'Isolde', 'Garth', 'Hilda', 'Jory', 'Mabel', 'Ned', 'Oswin', 'Rosamund', 'Silas', 'Tilda', 'Ulric', 'Bess', 'Colin', 'Dunstan', 'Eda', 'Fenn',
  'Gwen', 'Hal', 'Ivo', 'Joan', 'Kit', 'Lettice', 'Miles', 'Nell', 'Odo', 'Petra', 'Quinn', 'Ralf', 'Sybil', 'Tam', 'Una', 'Walter'];
const VNAMES = ['Oakhold', 'Ashford', 'Brightwater', 'Thornbury', 'Elmstead', 'Kingsbridge', 'Ravensmoor', 'Hollowmere'];
const QUOTES = { farmer: 'The wheat grows well, my lord.', woodcutter: 'Plenty of oak about.', miner: 'Deeper we go!', smith: 'The anvil sings today.',
  mason: 'Give me stone and I give you walls.', herder: 'The flock is content.', merchant: 'Coin for goods, goods for coin.', guard: 'No ghoul gets past me.',
  fletcher: 'Straight shafts, true flights.', baker: 'Fresh loaves at dawn.', innkeeper: 'Ale for the weary!', archer: 'I watch the dark.',
  healer: 'Rest, and be mended.', bard: 'A song for the knight!', settler: 'Is there work to be had?' };

/* ---------- bosses ---------- */
const BOSSES = [
  { n: 'Grimhorn, the Stag King', short: 'Grimhorn', biome: 0, offer: { 107: 5 }, hp: 140, drop: [[170, 1], [180, 1]], unlock: 'the antler pick, which mines iron, gold and gems' },
  { n: 'The Barrow Wight', short: 'Wight', biome: 1, offer: { 160: 3 }, hp: 260, drop: [[171, 1], [181, 1]], unlock: 'the blast forge, which smelts bog iron into steel' },
  { n: 'Morghast, the Bog Wyrm', short: 'Morghast', biome: 2, offer: { 161: 5 }, hp: 380, drop: [[172, 1], [182, 1], [153, 4]], unlock: 'the wyrmhide cloak, which keeps out the cold' },
  { n: 'Hrimfang, the Frost Drake', short: 'Hrimfang', biome: 3, offer: { 162: 3 }, hp: 520, drop: [[173, 2], [183, 1]], unlock: 'the heartfire forge and the drakescale ward' },
  { n: 'The Ember King', short: 'Ember King', biome: 4, offer: { 165: 3 }, hp: 800, drop: [[174, 1], [184, 1]], unlock: 'the crown of Ironvale' }
];

/* ---------- colours for the map and for dust: one per painted tile ---------- */
const avgCol = []; for (let i = 0; i < 140; i++) avgCol[i] = 0x9a8a72;
function tileUV(n, u, v) { const e = .006; return [((n % 16) + e + u * (1 - 2 * e)) / 16, 1 - (Math.floor(n / 16) + 1) / 16 + (e + v * (1 - 2 * e)) / 16]; }
