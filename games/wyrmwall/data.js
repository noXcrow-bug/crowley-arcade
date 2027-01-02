/* Wyrmwall numbers. Everything you would tune by feel lives here. */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

/* difficulty: dragon health, damage to you and the walls, gold, how wide the hammer's sweet spot is, dragon speed */
const LEVELS = {
  easy: { name: 'Easy', hp: .72, dmg: .6, gold: 1.2, sweet: .2, speed: .88 },
  medium: { name: 'Medium', hp: 1, dmg: 1, gold: 1, sweet: .145, speed: 1 },
  hard: { name: 'Hard', hp: 1.3, dmg: 1.2, gold: 1, sweet: .105, speed: 1.12 } };

/* the two weapons. lists run from level 0 upward */
const BAL = { dmg: [42, 56, 74, 98, 130, 172], reload: [1.9, 1.55, 1.25, 1, .78, .6], speed: [110, 130, 152, 178, 210, 250], drop: [9, 7, 5, 3.5, 2.2, 1.2], bolts: [1, 2, 3, 4, 5], fan: .0125 };
const CAN = { dmg: [230, 310, 410, 540, 700, 900], reload: [4.6, 3.9, 3.3, 2.75, 2.3, 1.9], blast: [3, 3.8, 4.7, 5.7, 6.8, 8], speed: 120, drop: 9 };
/* cannon loads. arm = how much gets through armour */
const SHOTS = {
  ball: { n: 'Heavy shot', d: 'One iron ball. Goes straight through armour.', mul: 1, arm: 1, rl: 1, cost: 0 },
  grape: { n: 'Grapeshot', d: 'A cloud of iron. Shreds flocks and crowds up close.', mul: .17, arm: .35, rl: .85, pellets: 16, cost: 350 },
  chain: { n: 'Chain shot', d: 'Wraps the wings. Drops a dragon out of the sky and holds it down.', mul: .45, arm: .8, rl: 1.1, cost: 500 },
  shell: { n: 'Dragonfire shell', d: 'Bursts near its target and leaves the ground burning.', mul: .8, arm: .6, rl: 1.25, cost: 700 },
  pierce: { n: 'Wyrmpiercer', d: 'A steel spike that passes through everything in its path.', mul: 1.35, arm: 1.2, rl: 1.4, cost: 950 } };
const SHOT_IDS = Object.keys(SHOTS);

/* the shop: id, name, what it does, first price, how fast the price climbs, top level, first wave it is sold */
const SHOP = {
  ballista: [
    ['b_dmg', 'Heavier bolts', 'More damage per bolt.', 90, 1.62, 5, 0], ['b_rl', 'Geared winch', 'Winds back faster.', 90, 1.62, 5, 0],
    ['b_fly', 'Steel arms', 'Bolts fly faster and straighter.', 70, 1.55, 5, 0], ['b_multi', 'Extra bolt', 'Looses one more bolt with every shot.', 260, 1.95, 4, 1]],
  cannon: [
    ['cannon', 'Build the cannon', 'One slow, heavy shot. Made for armour.', 400, 1, 1, 2], ['c_dmg', 'Better powder', 'More damage per shot.', 170, 1.6, 5, 2], ['c_rl', 'Drilled loading', 'Reloads faster.', 160, 1.6, 5, 2], ['c_blast', 'Wider bore', 'A bigger burst where it lands.', 140, 1.55, 5, 2],
    ...SHOT_IDS.slice(1).map((k, i) => ['s_' + k, SHOTS[k].n, SHOTS[k].d, SHOTS[k].cost, 1, 1, 3 + i])],
  castle: [
    ['w_hp', 'Thicker walls', 'Every wall takes more before it breaks.', 130, 1.5, 5, 0], ['w_oil', 'Spiked footings', 'Troops at the wall get hurt.', 160, 1.7, 3, 2], ['w_keep', 'Stronger keep', 'The keep takes more, its guards hit harder, and it mends each wave.', 180, 1.6, 4, 2], ['w_ham', 'Master\'s hammer', 'Your swings mend more stone.', 110, 1.6, 4, 1], ['w_fix', 'Mend everything', 'All walls and the keep back to full.', 120, 1, 99, 1]],
  crew: [
    ['h_carp', 'Carpenter', 'Runs to the worst wall and mends it.', 120, 1.6, 3, 1], ['h_arch', 'Archer', 'Picks off troops and small dragons. Useless on armour.', 140, 1.28, 8, 4], ['a_dmg', 'Fletching', 'All archers hit harder.', 180, 1.6, 4, 5], ['h_gun', 'Gun crew', 'Fires whichever weapon you are not on, badly.', 550, 1, 1, 8],
    ['z_frost', 'Frost wizard', 'Press 6 to slow every dragon in the sky.', 750, 1, 1, 11], ['z_storm', 'Storm wizard', 'Press 7 to send lightning through a group.', 900, 1, 1, 12], ['z_ward', 'Ward wizard', 'Press 8 to shield the weakest wall.', 850, 1, 1, 13], ['z_rl', 'Deep study', 'Wizards recharge sooner.', 400, 1.6, 3, 12]] };
const ITEM = Object.fromEntries(Object.values(SHOP).flat().map(a => [a[0], { id: a[0], n: a[1], d: a[2], cost: a[3], k: a[4], max: a[5], wave: a[6] }]));
const SPELL = { frost: { cd: 42, t: 6 }, storm: { cd: 34, dmg: 420, hops: 6 }, ward: { cd: 50, t: 11 } };

/* dragons: health, speed, size, bite = wall damage per second of breath, gold, armour = share of damage that bolts do from the front */
const DRAGONS = {
  ember: { n: 'Ember drake', hp: 125, speed: 15, size: 1, bite: 24, gold: 45, breath: 'fire', hover: 2.7, burn: 2.2, hide: 0xa82a14, hide2: 0xf0a040, wing: 0xc8401a, eye: 0xffb030, tell: 'Red, hovers to breathe fire' },
  swift: { n: 'Swift', hp: 46, speed: 27, size: .48, bite: 0, gold: 18, swoop: 1, hide: 0x2f7a2c, hide2: 0xd8e860, wing: 0x8fd02c, eye: 0xf8ff90, girth: .72, span: .86, spine: .35, horn: 0, tail: 1, tell: 'Small and green, goes for people' },
  iron: { n: 'Ironhide', hp: 620, speed: 13, size: 1.5, bite: 40, gold: 140, breath: 'fire', hover: 3.1, burn: 3, armour: .14, hide: 0x59616c, hide2: 0xff8030, wing: 0x3d3f48, eye: 0xff6a20, girth: 1.32, span: .92, spine: .5, horn: 2, plates: 1, head: 1.25, tell: 'Steel plates. Head, belly or cannon' },
  carrier: { n: 'Carrier', hp: 420, speed: 15, size: 1.35, bite: 0, gold: 110, carry: 5, hide: 0xb08a3c, hide2: 0xf0e0b0, wing: 0xd8b060, eye: 0xfff080, girth: 1.28, span: 1.22, spine: .25, horn: 0, cage: 1, tell: 'Sand coloured, hauls a cage of troops' },
  frost: { n: 'Frostwing', hp: 480, speed: 16, size: 1.2, bite: 8, gold: 130, breath: 'frost', hover: 2.5, burn: 2.2, hide: 0xbfdcee, hide2: 0xffffff, wing: 0x58b4f0, eye: 0x9ff0ff, girth: .9, span: 1.08, spine: 2.1, horn: 3, spineC: 0x8fe4ff, tell: 'White with ice spikes, freezes weapons' },
  old: { n: 'Old Cinder', hp: 4600, speed: 15, size: 2.7, bite: 46, gold: 900, breath: 'fire', hover: 3, burn: 3.4, boss: 1, armour: .5, hide: 0x2a2624, hide2: 0xff6a1e, wing: 0x7a1e0c, eye: 0xffa030, girth: 1.12, spine: 1.3, lava: 0xff5010, tell: 'Ancient and cracked with fire' },
  queen: { n: 'The Wyrm Queen', hp: 13500, speed: 18, size: 3.5, bite: 60, gold: 3000, breath: 'fire', hover: 3, burn: 3.8, boss: 2, armour: .45, hide: 0x5a2a86, hide2: 0xf06090, wing: 0xb01c6c, eye: 0xff4a70, span: 1.12, spine: 1.5, lava: 0xd020ff, spineC: 0xf0b040, tell: 'The Queen' } };
const TROOPS = {
  raider: { n: 'Raider', hp: 40, speed: 3.1, hit: 3.5, gold: 6 }, ladder: { n: 'Climber', hp: 46, speed: 3.4, hit: 4, gold: 9 },
  shield: { n: 'Shieldbearer', hp: 130, speed: 2.5, hit: 6.5, gold: 14, block: .3 }, ram: { n: 'Battering ram', hp: 900, speed: 2, hit: 120, gold: 110 } };

/* the twenty waves: [what, how many, seconds after the horn, gap between them] */
const WAVES = [
  [['ember', 3, 1, 9]],
  [['ember', 3, 1, 9], ['raider', 9, 6, 1.2]],
  [['ember', 5, 1, 8], ['raider', 10, 10, 1.1], ['ladder', 3, 22, 2]],
  [['swift', 6, 1, 1], ['ember', 4, 8, 8], ['swift', 6, 28, 1]],
  [['raider', 12, 1, .9], ['ember', 5, 5, 8], ['ladder', 4, 20, 1.5], ['swift', 5, 34, .8]],
  [['ember', 6, 1, 6], ['swift', 8, 14, .8], ['shield', 6, 10, 2]],
  [['iron', 1, 2, 1], ['ember', 4, 8, 8], ['raider', 14, 12, 1], ['swift', 6, 34, .8]],
  [['swift', 10, 1, .7], ['iron', 2, 10, 18], ['ladder', 7, 14, 1.5], ['ember', 4, 24, 8]],
  [['carrier', 2, 2, 14], ['ember', 6, 6, 7], ['shield', 8, 12, 1.8], ['iron', 1, 30, 1]],
  [['old', 1, 2, 1], ['raider', 14, 30, 1.2], ['swift', 6, 50, 1]],
  [['frost', 2, 2, 14], ['ember', 6, 6, 7], ['raider', 16, 12, .9], ['swift', 8, 30, .7]],
  [['iron', 3, 2, 12], ['carrier', 2, 10, 14], ['ladder', 12, 16, 1.2], ['swift', 10, 34, .6]],
  [['ram', 1, 1, 1], ['shield', 10, 3, 1.5], ['frost', 2, 10, 16], ['ember', 8, 14, 5]],
  [['swift', 24, 1, .55], ['iron', 3, 12, 12], ['frost', 2, 24, 12], ['swift', 14, 44, .5]],
  [['ram', 2, 1, 20], ['carrier', 4, 6, 10], ['iron', 3, 16, 11], ['raider', 22, 8, .8]],
  [['ember', 14, 1, 3.4], ['frost', 3, 10, 12], ['ladder', 16, 14, 1], ['iron', 2, 30, 12]],
  [['iron', 6, 1, 8], ['swift', 18, 14, .6], ['shield', 14, 10, 1.3], ['carrier', 3, 24, 9]],
  [['ram', 3, 1, 14], ['frost', 4, 6, 10], ['iron', 4, 16, 10], ['swift', 20, 34, .5], ['raider', 20, 12, .8]],
  [['ember', 12, 1, 3.5], ['iron', 5, 8, 9], ['carrier', 5, 14, 8], ['frost', 4, 24, 9], ['swift', 24, 46, .45], ['ram', 2, 20, 18]],
  [['queen', 1, 3, 1], ['raider', 16, 40, 1], ['ember', 5, 55, 8], ['ladder', 12, 85, 1.2], ['iron', 2, 100, 12], ['swift', 12, 125, .7]]];
/* past wave 20 the waves are mixed on the spot and keep growing */
function waveFor(n) {
  if (n <= WAVES.length) return WAVES[n - 1]; const e = n - WAVES.length, w = [], add = (k, c, t, g) => w.push([k, Math.round(c), t, g]);
  if (e % 10 === 0) add('queen', 1, 2, 1); else if (e % 5 === 0) add('old', 1 + Math.floor(e / 10), 2, 25);
  const L = [() => add('swift', 12 + e * 2, rnd(30), .5), () => add('iron', 3 + e * .6, rnd(5, 15), 8), () => add('frost', 2 + e * .5, rnd(5, 20), 9), () => add('carrier', 2 + e * .4, rnd(5, 20), 9), () => add('ram', 1 + e * .25, rnd(4, 20), 14), () => add('ladder', 10 + e, rnd(5, 20), 1), () => add('shield', 8 + e, rnd(5, 15), 1.3)];
  L.sort(() => Math.random() - .5).slice(0, 4).forEach(f => f()); add('ember', 6 + e, 2, 4); add('raider', 14 + e, 8, .9); return w;
}
const waveHp = n => (1 + (n - 1) * .085) * (n > 20 ? Math.pow(1.09, n - 20) : 1);

/* what each wave looks like: sun height and side, sky top, sky low, sun colour, fog, rain, moon */
const SKIES = [
  { k: 'dusk', from: 1, el: .2, az: -.75, top: 0x1d2c55, low: 0xe0763a, sun: 0xffa562, si: 3.1, hemi: 0x6f7fb0, hi: .75, fog: 0x8a5b52, fd: .0042, cloud: .48 },
  { k: 'blood', from: 6, el: .1, az: .55, top: 0x2a1230, low: 0xc23a1c, sun: 0xff6a34, si: 2.9, hemi: 0x7c5a80, hi: .72, fog: 0x6b2c28, fd: .0055, cloud: .62 },
  { k: 'night', from: 10, el: .55, az: -.5, top: 0x050a1c, low: 0x1c2f52, sun: 0xa9c6ff, si: 2.3, hemi: 0x4a68a0, hi: 1.05, fog: 0x152238, fd: .0052, cloud: .42, night: 1 },
  { k: 'storm', from: 14, el: .6, az: .7, top: 0x0c1118, low: 0x3a4652, sun: 0xa8c0d8, si: 1.15, hemi: 0x54687c, hi: .95, fog: 0x29333d, fd: .0078, cloud: .95, night: .5, rain: 1 },
  { k: 'queen', from: 20, el: .16, az: 0, top: 0x0d0616, low: 0x74303a, sun: 0xff8a66, si: 2.3, hemi: 0x6a4a80, hi: .85, fog: 0x33202a, fd: .0055, cloud: .7, night: .6 },
  { k: 'dawn', from: 21, el: .24, az: .3, top: 0x35589a, low: 0xffc27a, sun: 0xffd9a0, si: 3.4, hemi: 0x93a8d0, hi: .85, fog: 0xa88a7c, fd: .0036, cloud: .35 }];
const skyFor = n => n > 21 ? SKIES[[5, 0, 1, 2, 3][Math.floor((n - 21) / 2) % 5]] : SKIES.filter(s => s.from <= Math.max(1, n)).pop();

/* deeds: looks only, nothing here makes you stronger */
const DEEDS = [
  ['first', 'First blood', 'Bring down a dragon', 'b', 'Ash and iron', { wood: 0x3a3a3e, metal: 0x9aa4ae }], ['eye', 'Right between the eyes', '25 headshots', 'b', 'Gilded', { wood: 0x4a1c14, metal: 0xe0b050 }],
  ['long', 'Long shot', 'Hit a dragon from 120 m', 'b', 'Bone', { wood: 0xcabfa4, metal: 0x5a5148 }], ['two', 'Skewered', 'Kill two dragons with one volley', 'b', 'Emerald', { wood: 0x14382c, metal: 0xb8c8b0 }],
  ['mason', 'Master mason', 'Land 100 perfect hammer blows', 'f', 'Green banners', { cloth: 0x1f6a3c }], ['bucket', 'Fire brigade', 'Put out 20 fires', 'f', 'Blue banners', { cloth: 0x1f4f9a }],
  ['grounded', 'Clipped', 'Ground 10 dragons with chain shot', 'c', 'Blued steel', { metal: 0x24406a }], ['shove', 'Off my wall', 'Knock 25 climbers off', 'f', 'Black banners', { cloth: 0x17171b }],
  ['crush', 'Look out below', 'Crush 10 troops under falling dragons', 'c', 'Verdigris', { metal: 0x3f7a6a }], ['cinder', 'Old Cinder falls', 'Win wave 10', 'c', 'Cinderforged', { metal: 0x6a2016, glow: 0xff5a18 }],
  ['whole', 'Not one stone', 'Win a wave after 5 with every wall full', 'f', 'White banners', { cloth: 0xd8d4c8 }], ['queen', 'The Queen is dead', 'Win wave 20', 'b', 'Queenslayer', { wood: 0x1c1024, metal: 0xe04878, glow: 0xff2a60 }],
  ['hard', 'Hard as nails', 'Win wave 20 on Hard', 'f', 'Queen\'s purple', { cloth: 0x5a1a74 }], ['endless', 'Still standing', 'Reach wave 30', 'c', 'Dragon gold', { metal: 0xd8a438 }]];
const NEED = { eye: 25, mason: 100, bucket: 20, grounded: 10, shove: 25, crush: 10 };
