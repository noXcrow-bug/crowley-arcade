/* Smash Summit: the rules. No screen needed, so it can be tested in Node.
   Up the screen is -z. Everything the player sees or hears is announced in S.ev. */
(function (root) {
'use strict';
const TAU = Math.PI * 2, G = 20;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, hyp = Math.hypot, sgn = Math.sign;
const wrap = a => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };

/* w = weight (harder to knock), v = speed */
const RIDERS = {
  moose:   { name: 'Bruno',  say: 'Bruno the moose',    w: 1.18, v: .98, sp: 'Mega Stomp' },
  bunny:   { name: 'Zip',    say: 'Zip the bunny',      w: .93,  v: 1.07, sp: 'Zoom' },
  robot:   { name: 'Bolt',   say: 'Bolt the robot',     w: 1.06, v: .99, sp: 'Disco Time' },
  penguin: { name: 'Waddle', say: 'Waddle the penguin', w: 1,    v: 1.02, sp: 'Deep Freeze' },
  dragon:  { name: 'Ember',  say: 'Ember the dragon',   w: 1.08, v: .98, sp: 'Big Huff' },
  fox:     { name: 'Luna',   say: 'Luna the fox',       w: .96,  v: 1.04, sp: 'Twisters' }
};
const KEYS = Object.keys(RIDERS);
const ITEMS = ['snow', 'glove', 'magnet', 'yeti', 'bubble', 'giant'];
/* computer riders: how fast they think, how often they time a perfect bash, jump out of the way, and look after the edge */
const SKILL = [
  { react: 1.05, perfect: .02, dodge: .03, aim: .6, edge: 1.9, hit: .32,  greed: .5, race: -1.8, play: .42 },
  { react: .38, perfect: .3,  dodge: .3,  aim: .25, edge: 3.2, hit: .95, greed: .55, race: -.4, play: .2 },
  { react: .17, perfect: .75, dodge: .62, aim: .08, edge: 3.9, hit: 1.1, greed: .7,  race: .7, play: .08 }
];
/* Timing comes from the song (o.cue, in seconds of the song): start = where it begins, go = when riders are let loose, drop = the breakdown.
   Smash: the avalanche dash starts exactly on the drop. Race: the avalanche surges on it. Boss: Grumble goes wild on each one.
   S.clk is where the song is now (the game sets it every step); without it the match keeps its own time. */
const CUE = { smash: { start: 0, go: 3, drops: [105] }, race: { start: 0, go: 4.6, drops: [52] }, boss: { start: 0, go: 3, drops: [58, 101] } };
const LEAD = 6.2, V0 = 24.5, SURGE = 5.5, DASH = 34;   /* seconds from the last second of smashing to GO; race speed, and how much the surge adds; seconds of dash at the end */
const RACE_PTS = [5, 3, 2, 1];

/* ---------- the summit ---------- */
const IN = 13.2, SECT = 10;
const edge = a => 20 + .8 * Math.sin(3 * a + 1) + .5 * Math.sin(7 * a);
const mound = (x, z, cx, cz, r, h) => { const d = ((x - cx) ** 2 + (z - cz) ** 2) / (r * r); return d < 1 ? h * (1 - d) * (1 - d) : 0; };
/* ramp: x, z, a = which way it throws you (0 = down the screen), L long, W wide, H high */
const MAPS = [
  { id: 'day', base: (x, z) => mound(x, z, 0, 0, 7, 1.7), ice: null,
    ramps: [{ x: -10, z: 0, a: Math.PI / 2, L: 5.5, W: 4.6, H: 2 }, { x: 10, z: 0, a: -Math.PI / 2, L: 5.5, W: 4.6, H: 2 }],
    pads: [{ x: 0, z: 11 }, { x: 0, z: -11 }] },
  { id: 'dusk', base: (x, z) => mound(x, z, -8, -6, 5.5, 1.5) + mound(x, z, 8, 6, 5.5, 1.5), ice: { x: 0, z: 0, r: 4.7 },
    ramps: [{ x: 8.5, z: -7.5, a: Math.PI * 1.25, L: 5.5, W: 4.6, H: 2 }, { x: -8.5, z: 7.5, a: Math.PI * .25, L: 5.5, W: 4.6, H: 2 }],
    pads: [{ x: 12, z: -.5 }, { x: -12, z: .5 }] },
  { id: 'night', base: (x, z) => mound(x, z, 0, -9, 6, 1.5), ice: null,
    ramps: [{ x: -6.2, z: 5, a: Math.PI, L: 6, W: 5, H: 2.2 }, { x: 6.2, z: 5, a: Math.PI, L: 6, W: 5, H: 2.2 }],
    pads: [{ x: 0, z: 0 }, { x: -13, z: -4 }, { x: 13, z: -4 }] },
  { id: 'boss', base: () => 0, ice: null, ramps: [], pads: [{ x: -13.5, z: 6 }, { x: 13.5, z: 6 }] }
];
const sector = a => Math.floor(((a / TAU) % 1 + 1) % 1 * SECT) % SECT;
function rampH(p, x, z) {
  const s = Math.sin(p.a), c = Math.cos(p.a), dx = x - p.x, dz = z - p.z, u = dx * s + dz * c + p.L / 2, v = dx * c - dz * s;
  return u < 0 || u > p.L || Math.abs(v) > p.W / 2 ? 0 : p.H * Math.pow(u / p.L, 1.5);
}

/* ---------- the avalanche run ---------- */
const DROP = .3, GAP = 74, STEP = 10;
/* the slopes. bends: [how wide, how long] twice; half = half the width of the flat; bank = how steep the sides are;
   mix = which stretches turn up (0 tree gate, 1 wide ramp, 2 gifts, 3 two ramps, 4 slalom, 5 boosts, 6 ice patch with spikes); solid = what stands in the way; leap = the giant jump */
const SLOPES = [
  { id: 'alley',   name: 'Avalanche Alley', say: 'Avalanche Alley. The classic!', bends: [13, 95, 7, 41], half: 9, bank: .16, mix: [0, 1, 2, 3, 4, 5], solid: [0, 1] },
  { id: 'cave',    name: 'Ice Cave', say: 'Ice Cave! Ride up the walls, and watch for spikes.', bends: [17, 78, 6, 33], half: 7.6, bank: .1, mix: [1, 2, 3, 5, 6, 6, 4], solid: [3, 3] },
  { id: 'village', name: 'Lantern Village', say: 'Lantern Village! Mind the snowmen.', bends: [10, 60, 9, 37], half: 9, bank: .16, mix: [0, 1, 2, 4, 3, 5, 4], solid: [2, 2] },
  { id: 'leap',    name: "Giant's Leap", say: "Giant's Leap! The biggest jump on the mountain.", bends: [15, 110, 5, 45], half: 10, bank: .15, mix: [1, 3, 2, 5, 0, 1], solid: [1, 1], leap: 1 }
];
let SH = SLOPES[0], J = 1e9;   /* the slope in use, and how far down its giant jump is */
const HALFW = () => SH.half;
/* height of the middle of the slope: steady downhill, except across the canyon */
const base = z => DROP * z - (z > -J ? 0 : z > -J - GAP ? 45 : STEP);
const cx = z => { const b = SH.bends; return b[0] * Math.sin(z / b[1]) + b[2] * Math.sin(z / b[3] + 1) - b[2] * Math.sin(1); };
function makeTrack(len, rnd, slope) {
  SH = SLOPES[slope || 0]; J = SH.leap ? len - 235 : 1e9;
  const t = { len, slope: SH, J: SH.leap ? J : 0, trees: [], ramps: [], boosts: [], gifts: [], ice: [] };
  const lane = k => (k - 1) * 5.6;
  let last = -1;
  for (let z = 80; z < len - 55; z += 35) {
    if (SH.leap && z > J - 62 && z < J + GAP + 45) continue;
    const mx = SH.mix; let k = mx[Math.floor(rnd() * mx.length)]; if (k === last) k = mx[(mx.indexOf(k) + 1) % mx.length]; last = k;
    const zz = -z, c = cx(zz);
    if (k === 0) { const gap = Math.floor(rnd() * 3); for (let i = 0; i < 3; i++) if (i !== gap) t.trees.push({ x: c + lane(i) + rnd() * 1.4 - .7, z: zz + rnd() * 3, r: [.75, 1.1, .95, .85][SH.solid[0]], k: SH.solid[0] }); t.boosts.push({ x: c + lane(gap), z: zz - 5 }); }
    else if (k === 1) t.ramps.push({ x: c, z: zz, a: Math.PI, L: 7, W: 15, H: 2.3 });
    else if (k === 2) { for (let i = 0; i < 4; i++) t.gifts.push({ x: c - 6 + i * 4, z: zz }); }
    else if (k === 3) { t.ramps.push({ x: c - 5.5, z: zz, a: Math.PI, L: 6, W: 5, H: 2.4 }); t.ramps.push({ x: c + 5.5, z: zz, a: Math.PI, L: 6, W: 5, H: 2.4 }); t.trees.push({ x: c, z: zz - 4, r: 1.2, k: SH.solid[1] }); }
    else if (k === 4) { for (let i = 0; i < 4; i++) t.trees.push({ x: c + (i % 2 ? 4.5 : -4.5) + rnd() * 3 - 1.5, z: zz + 8 - i * 6, r: i % 2 ? 1.1 : .8, k: SH.solid[i % 2] }); }
    else if (k === 6) { t.ice.push({ x: c, z: zz, r: 6.5 }); for (let i = 0; i < 3; i++) t.trees.push({ x: c + (i - 1) * 5.4 + rnd() * 1.6 - .8, z: zz - (i % 2 ? 7 : -3), r: .85, k: 3 }); }
    else { t.boosts.push({ x: c + lane(Math.floor(rnd() * 3)), z: zz }); t.boosts.push({ x: c + lane(Math.floor(rnd() * 3)), z: zz - 11 }); }
  }
  if (SH.leap) { t.ramps.push({ x: cx(-J + 13), z: -J + 13, a: Math.PI, L: 26, W: 24, H: 7, giant: 1 }); for (const q of [-5.5, 0, 5.5]) t.boosts.push({ x: cx(-J + 38) + q, z: -J + 38 }); }
  return t;
}

/* ---------- making a match ----------
   o: mode 'smash' | 'race' | 'boss', map 0-2, level 0-2, teams bool, slope 0-3, riders [{char, hat, slot, bot, team, help, name, col}] */
function make(o) {
  const S = { o, mode: o.mode, t: 0, pt: 0, phase: 'count', ev: [], ents: [], id: 1, level: o.level | 0, teams: !!o.teams && o.mode !== 'boss',
    gone: Array(SECT).fill(0), map: MAPS[o.mode === 'boss' ? 3 : o.map | 0], giftT: 4, crumbT: 32, cue: o.cue || CUE[o.mode], clk: null, surge: 0, hits: 0, order: [], seed: o.seed || (Math.random() * 1e9) | 0 };
  S.rnd = () => { let a = S.seed = (S.seed + 0x6D2B79F5) | 0; a = Math.imul(a ^ a >>> 15, a | 1); a ^= a + Math.imul(a ^ a >>> 7, a | 61); return ((a ^ a >>> 14) >>> 0) / 4294967296; };
  const Q = S.cue; S.full = S.left = o.mode === 'smash' ? Q.drops[0] - LEAD - Q.go : 0; S.crumbT = S.full * .28;
  S.track = o.mode === 'boss' ? null : makeTrack(Math.round(o.mode === 'race' ? (Q.drops[0] - Q.go) * V0 * 1.09 + 24 * (V0 + SURGE) * 1.09 : DASH * (V0 + SURGE)), S.rnd, o.slope);
  S.R = o.riders.map((q, i) => ({ i, char: q.char, hat: q.hat, slot: q.slot, bot: q.bot ? { t: 0, g: null, side: 0 } : null, help: !!q.help, team: S.teams ? q.team : o.mode === 'boss' ? 0 : i,
    c: RIDERS[q.char], x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, gnd: true, sv: 0, dmg: 0, sp: 0, ch: 0, over: 0, dash: 0, dashP: 0, cd: 0, hitl: {}, stun: 0, bail: 0, dance: 0, ice: 0, inv: 0, bub: 0, big: 0, mag: 0,
    item: null, ammo: 0, out: 0, para: false, trick: null, combo: 0, pend: 0, air: 0, aj: false, grab: false, pow: null, last: null, lastT: 0, stars: 0, kos: 0, falls: 0, tricks: 0, boost: 0, done: 0, zmin: 0, name: q.name, col: q.col, key: q.key, perf: 0, top: 0, dealt: 0, leap: 0,
    in: { x: 0, z: 0, jump: 0, bash: 0, item: 0, spec: 0 }, pin: { jump: 0, bash: 0, item: 0, spec: 0 } }));
  if (o.mode === 'boss') {
    const n = S.R.length;
    S.boss = { hp: 1, max: (270 + 290 * n) * [.72, 1, 1.2][S.level], t: 0, atk: null, wait: 2.5, stage: 0, last: '', hurt: 0, face: 0,
      hand: [{ x: -11, y: 7, z: -21, stuck: 0 }, { x: 11, y: 7, z: -21, stuck: 0 }], head: { y: 9, z: -25, low: 0 }, won: 0 };
    S.boss.hp = S.boss.max; S.hearts = S.heartsMax = [12, 9, 7][S.level];
  }
  if (o.mode === 'race') { lineUp(S); S.pt = -1.6; } else S.R.forEach((r, i) => { const a = Math.PI * .25 + i * TAU / S.R.length; r.x = Math.cos(a) * 9; r.z = Math.sin(a) * 9; if (S.boss) { r.x = (i - (S.R.length - 1) / 2) * 5; r.z = 7; } r.y = ground(S, r.x, r.z); r.yaw = S.boss ? Math.PI : Math.atan2(-r.x, -r.z); });
  return S;
}
function lineUp(S) {
  S.racing = true; S.ents = []; S.av = 32; S.avv = 0; S.surge = S.mode === 'smash' ? 1 : 0; S.order = [];
  S.track.gifts.forEach(g => S.ents.push({ id: S.id++, k: 'gift', x: g.x, z: g.z, y: rground(S, g.x, g.z), t: 0, land: 1 }));
  S.R.forEach((r, i) => { Object.assign(r, { x: (i - (S.R.length - 1) / 2) * 4.2, z: 0, vx: 0, vy: 0, vz: 0, yaw: Math.PI, gnd: true, sv: 0, out: 0, para: false, stun: 0, dance: 0, ice: 0, pow: null, dash: 0, ch: 0, over: 0, trick: null, big: 0, mag: 0, bub: 0, inv: 0, boost: 0, done: 0, item: r.item === 'yeti' || r.item === 'magnet' ? null : r.item }); r.y = ground(S, r.x, r.z); });
}
const emit = (S, k, o) => S.ev.push(Object.assign({ k }, o));

function rground(S, x, z) {
  const d = Math.abs(x - cx(z)) - SH.half; let h = base(z) + (d > 0 ? d * d * SH.bank : 0), rp = 0;
  for (const p of S.track.ramps) if (Math.abs(p.z - z) < p.L / 2 + 1) rp = Math.max(rp, rampH(p, x, z));
  return h + rp;
}
function ground(S, x, z) {
  if (S.racing) return rground(S, x, z);
  const R = hyp(x, z);
  if (R > IN - .01) { const a = Math.atan2(z, x); if (R > edge(a) || S.gone[sector(a)] >= 3) return -9999; }
  let h = S.map.base(x, z), rp = 0;
  for (const p of S.map.ramps) rp = Math.max(rp, rampH(p, x, z));
  return h + rp;
}
const foes = (S, r) => S.R.filter(q => q !== r && q.team !== r.team && q.out <= 0 && !q.done);
const helpless = r => r.stun > 0 || r.bail > 0 || r.dance > 0 || r.ice > 0;

/* ---------- getting hit ---------- */
function hit(S, r, by, dx, dz, pow, dmg, up) {
  if (r.out > 0 || r.inv > 0 || r.done) return false;
  if (r.bub > 0) { r.bub = Math.min(r.bub, .25); emit(S, 'pop', { x: r.x, y: r.y, z: r.z }); return false; }
  if (r.pow && r.pow.k === 'moose') return false;
  const L = hyp(dx, dz) || 1; dx /= L; dz /= L;
  if (r.help) { dmg *= .5; pow *= .75; }
  if (by && by.bot) { const m = r.bot ? 1 : [.62, .84, 1][S.level]; pow *= m; dmg *= m; }
  r.dmg = Math.min(199, r.dmg + dmg);
  let k = (pow + r.dmg * .15) / r.c.w / (r.big > 0 ? 1.7 : 1); if (r.ice > 0) k *= 1.2;
  if (S.racing) k = Math.min(k, 17); if (S.boss) k = Math.min(k, 27);
  r.vx = dx * k; r.vz = S.racing ? r.vz * .55 + dz * k * .3 : dz * k; r.vy = (up == null ? 3.5 + k * .2 : up); r.gnd = false; r.air = 0;
  r.stun = Math.min(1.25, .3 + k * .022); r.ice = 0; r.dance = 0; r.trick = null; r.pend = 0; r.combo = 0; r.ch = 0; r.over = 0; r.dash = 0; r.mag = 0; if (r.pow && r.pow.k !== 'fox') r.pow = null;
  r.sp = Math.min(1, r.sp + dmg * .004);
  if (by) { by.dealt += dmg; by.top = Math.max(by.top, k); r.last = by; r.lastT = 6; by.sp = Math.min(1, by.sp + dmg * .007); }
  emit(S, 'hit', { r: r.i, by: by ? by.i : -1, x: r.x, y: r.y + 1, z: r.z, pow: k, dx, dz });
  return true;
}
function bossHit(S, n, x, y, z, by) {
  const B = S.boss; if (B.hp <= 0) return; if (!S.hits && B.hp < B.max * .22) n *= .3;   /* he holds on until the song's breakdown */
  B.hp = Math.max(0, B.hp - n); B.hurt = .25;
  if (by) by.stars += Math.round(n);
  emit(S, 'bosshit', { n, x, y, z });
  const st = B.hp <= 0 ? 3 : B.hp < B.max * .34 ? 2 : B.hp < B.max * .67 ? 1 : 0;
  if (B.hp <= 0) { B.won = .01; B.atk = null; B.hand.forEach(h => h.stuck = 0); S.ents = S.ents.filter(e => e.k === 'gift'); S.phase = 'end'; S.pt = 0; emit(S, 'bosswin', {}); }
  else if (st > B.stage) { B.stage = st; B.atk = { k: 'dizzy', t: 0 }; B.hand.forEach(h => h.stuck = 0); emit(S, 'dizzy', {}); }
}
/* the places on the boss you can bash right now */
function weak(S) {
  const B = S.boss, w = []; if (!B || B.hp <= 0) return w;
  B.hand.forEach((h, i) => { if (h.stuck > 0) w.push({ x: h.x, z: h.z, r: 2.5, hand: i, m: 1 }); });
  if (B.head.low > .8) w.push({ x: 0, z: B.head.z, r: 4, m: 1.35 });
  return w;
}
function blast(S, r, x, z, rad, fn, dmg) {
  foes(S, r).forEach(q => { const d = hyp(q.x - x, q.z - z); if (d < rad && Math.abs(q.y - r.y) < 5) fn(q, d); });
  if (S.boss) { let any = false; for (const w of weak(S)) if (hyp(w.x - x, w.z - z) < rad + w.r) { bossHit(S, dmg * w.m, w.x, 2.5, w.z, r); any = true; break; } if (!any) bossHit(S, dmg * .35, 0, 9, -21, r); }
}
function special(S, r) {
  r.sp = 0; r.ch = 0; r.over = 0; r.trick = null; r.pow = { k: r.char, t: 0, n: 0 }; r.hitl = {};
  emit(S, 'special', { r: r.i, x: r.x, y: r.y, z: r.z });
  if (r.char === 'moose') { r.vy = 13; r.gnd = false; r.vx *= .5; if (!S.racing) r.vz *= .5; }
  if (r.char === 'fox') { for (const s of [-1, 1]) S.ents.push({ id: S.id++, k: 'twister', x: r.x + Math.cos(r.yaw) * s * 2, z: r.z - Math.sin(r.yaw) * s * 2, y: r.y, t: 0, by: r, a: r.yaw + s * .7, hitl: {} }); r.pow = null; }
  if (r.char === 'dragon') r.inv = Math.max(r.inv, .3);
}
function powTick(S, r, dt) {
  const p = r.pow; p.t += dt;
  if (p.k === 'moose') {
    if (p.t > .5) { r.vy = Math.min(r.vy, -34); p.n = 1; }
    if (p.t > 4) r.pow = null;
  } else if (p.k === 'bunny') {
    if (p.t > 2.4) { r.pow = null; return; }
    foes(S, r).forEach(q => { if (hyp(q.x - r.x, q.z - r.z) < 2.1 && Math.abs(q.y - r.y) < 2 && !(r.hitl[q.i] > S.t)) { r.hitl[q.i] = S.t + .6; hit(S, q, r, q.x - r.x + r.vx * .1, q.z - r.z + r.vz * .1, 15, 12); } });
    if (S.boss) for (const w of weak(S)) if (hyp(w.x - r.x, w.z - r.z) < w.r + 1.6 && !(r.hitl.b > S.t)) { r.hitl.b = S.t + .4; bossHit(S, 8 * w.m, r.x, r.y + 1, r.z, r); }
  } else if (p.k === 'robot') {
    if (!p.n && p.t > .45) { p.n = 1; blast(S, r, r.x, r.z, 11, q => { if (q.inv > 0 || q.bub > 0) return; q.dance = 2.4; q.dmg += 5; q.vx *= .2; if (!S.racing) q.vz *= .2; q.ch = 0; q.dash = 0; q.last = r; q.lastT = 6; emit(S, 'dance', { r: q.i }); }, 24); emit(S, 'disco', { x: r.x, y: r.y, z: r.z }); }
    if (p.t > 1.2) r.pow = null;
  } else if (p.k === 'penguin') {
    if (!p.n && p.t > .3) { p.n = 1; blast(S, r, r.x, r.z, 11, q => { if (q.inv > 0 || q.bub > 0) return; q.ice = 2.2; q.dmg += 6; q.ch = 0; q.dash = 0; q.trick = null; q.last = r; q.lastT = 6; emit(S, 'ice', { r: q.i }); }, 24); emit(S, 'freeze', { x: r.x, y: r.y, z: r.z }); }
    if (p.t > .7) r.pow = null;
  } else if (p.k === 'dragon') {
    if (p.t > 1.8) { r.pow = null; return; }
    const s = Math.sin(r.yaw), c = Math.cos(r.yaw);
    foes(S, r).forEach(q => { const dx = q.x - r.x, dz = q.z - r.z, d = hyp(dx, dz); if (d < 13 && (dx * s + dz * c) / (d || 1) > .72 && q.inv <= 0 && q.bub <= 0) { q.vx += s * 62 * dt; q.vz += c * 62 * dt; q.dmg = Math.min(199, q.dmg + 13 * dt); q.stun = Math.max(q.stun, .12); q.last = r; q.lastT = 6; if (q.gnd) { q.vy = 2; q.gnd = false; } } });
    if (S.boss && p.t > p.n) { p.n = p.t + .3; for (const w of weak(S)) { const dx = w.x - r.x, dz = w.z - r.z, d = hyp(dx, dz); if (d < 14 && (dx * s + dz * c) / d > .6) { bossHit(S, 5 * w.m, w.x, 2.5, w.z, r); break; } } }
  }
}

/* ---------- gifts ---------- */
function useItem(S, r) {
  const k = r.item, s = Math.sin(r.yaw), c = Math.cos(r.yaw);
  emit(S, 'use', { r: r.i, item: k, x: r.x, y: r.y, z: r.z });
  if (k === 'snow') {
    let a = r.yaw, best = .45; aimAt(S, r, 22).forEach(o => { const d = wrap(Math.atan2(o.x - r.x, o.z - r.z) - r.yaw); if (Math.abs(d) < Math.abs(best)) { best = d; a = r.yaw + d * .85; } });
    S.ents.push({ id: S.id++, k: 'ball', x: r.x + s * 1.4, y: r.y + 1.2, z: r.z + c * 1.4, vx: Math.sin(a) * 25 + (S.racing ? 0 : r.vx * .2), vz: Math.cos(a) * 25 + (S.racing ? r.vz : 0), vy: S.racing ? r.sv : 1.5, t: 0, by: r });
    if (--r.ammo > 0) return;
  }
  if (k === 'glove') { r.glove = .45; aimAt(S, r, 7.5).forEach(o => { const dx = o.x - r.x, dz = o.z - r.z, f = dx * s + dz * c, l = Math.abs(dx * c - dz * s); if (f > -.5 && f < 7.5 && l < 2.1 + (o.w ? 1.5 : 0)) { if (o.w) bossHit(S, 16 * o.m, o.x, 2.5, o.z, r); else if (Math.abs(o.y - r.y) < 2.5) hit(S, o, r, s, c, 23, 15); } }); }
  if (k === 'magnet') r.mag = 1.7;
  if (k === 'yeti') S.ents.push({ id: S.id++, k: 'yeti', x: -Math.sign(r.x || 1) * 16, z: 0, y: 0, vx: 0, vz: 0, t: 0, by: r, hitl: {} });
  if (k === 'bubble') r.bub = 5;
  if (k === 'giant') r.big = 6.5;
  r.item = null;
}
function aimAt(S, r, d) { const l = foes(S, r).filter(q => hyp(q.x - r.x, q.z - r.z) < d); weak(S).forEach(w => { if (hyp(w.x - r.x, w.z - r.z) < d + w.r) l.push(Object.assign({ w: 1, y: 0 }, w)); }); return l; }
function ents(S, dt) {
  if (!S.racing && S.phase === 'play' && (S.giftT -= dt) <= 0) {
    S.giftT = (S.boss ? 7 : 5.5) - S.R.length * .4;
    if (S.ents.filter(e => e.k === 'gift').length < 3) for (let i = 0; i < 9; i++) { const a = S.rnd() * TAU, R = 3 + S.rnd() * 11, x = Math.cos(a) * R, z = Math.sin(a) * R; if (S.boss && z < -6) continue; if (ground(S, x, z) > -5000) { S.ents.push({ id: S.id++, k: 'gift', x, z, y: 15, t: 0, land: 0 }); emit(S, 'giftdrop', { x, z }); break; } }
  }
  for (const e of S.ents) {
    e.t += dt; const g = ground(S, e.x, e.z);
    if (e.k === 'gift') {
      if (!e.land) { e.y -= 6 * dt; if (e.y <= g) { e.y = g; e.land = 1; } }
      else if (!S.racing && g < -5000) { e.y -= 14 * dt; if (e.y < -15) e.dead = 1; }
      if (e.t > 24 && !S.racing) e.dead = 1;
      if (S.racing && e.z > S.av) e.dead = 1;
      for (const r of S.R) {
        if (r.mag > 0 && hyp(r.x - e.x, r.z - e.z) < 12) { e.x += (r.x - e.x) * 3 * dt; e.z += (r.z - e.z) * 3 * dt; }
        if (!e.dead && !r.item && r.out <= 0 && !helpless(r) && e.y - r.y < 2.2 && e.y - r.y > -3 && hyp(r.x - e.x, r.z - e.z) < 1.9) {
          let l = S.racing ? ['snow', 'glove', 'bubble', 'giant'] : S.boss ? ['snow', 'snow', 'glove', 'glove', 'bubble', 'giant'] : ITEMS;
          r.item = l[Math.floor(S.rnd() * l.length)]; r.ammo = 3; e.dead = 1; emit(S, 'gift', { r: r.i, item: r.item, x: e.x, y: e.y, z: e.z });
        }
      }
    } else if (e.k === 'ball') {
      e.x += e.vx * dt; e.z += e.vz * dt; e.vy -= 9 * dt; e.y += e.vy * dt;
      if (e.y < g + .4 && g > -5000) { if (e.y < g - .6) e.dead = 1; e.y = g + .4; e.vy = Math.max(e.vy, S.racing ? -6 : 0); }
      if (e.t > 1.6) e.dead = 1;
      for (const q of foes(S, e.by)) if (!e.dead && hyp(q.x - e.x, q.z - e.z) < 1.35 * (q.big > 0 ? 1.7 : 1) && Math.abs(q.y + .9 - e.y) < 1.6) { e.dead = 1; hit(S, q, e.by, e.vx, e.vz, 10.5, 8); }
      for (const w of weak(S)) if (!e.dead && hyp(w.x - e.x, w.z - e.z) < w.r + .5) { e.dead = 1; bossHit(S, 5 * w.m, e.x, e.y, e.z, e.by); }
      if (e.dead) emit(S, 'splat', { x: e.x, y: e.y, z: e.z });
    } else if (e.k === 'yeti') {
      let b = null, bd = 99; foes(S, e.by).forEach(q => { const d = hyp(q.x - e.x, q.z - e.z); if (d < bd && !(e.hitl[q.i] > S.t)) { bd = d; b = q; } });
      const tx = b && e.t < 6.5 ? b.x : e.x * 9, tz = b && e.t < 6.5 ? b.z : e.z * 9, d = hyp(tx - e.x, tz - e.z) || 1;
      e.vx += ((tx - e.x) / d * 9.5 - e.vx) * 2.6 * dt; e.vz += ((tz - e.z) / d * 9.5 - e.vz) * 2.6 * dt;
      if (e.t < 6.5 && ground(S, e.x + e.vx * .35, e.z + e.vz * .35) < -5000) { e.vx *= .8; e.vz *= .8; }
      e.x += e.vx * dt; e.z += e.vz * dt; if (g > -5000 && e.y > -2) e.y += (g - e.y) * 12 * dt; else { e.vy = (e.vy || 0) - 20 * dt; e.y += e.vy * dt; }
      if (e.y < -14 || e.t > 10) e.dead = 1;
      if (b && bd < 2.6 && Math.abs(b.y - e.y) < 2.6) { e.hitl[b.i] = S.t + 1.6; hit(S, b, e.by, b.x - e.x, b.z - e.z, 16, 13); }
    } else if (e.k === 'twister') {
      let b = null, bd = 99; foes(S, e.by).forEach(q => { const d = hyp(q.x - e.x, q.z - e.z); if (d < bd) { bd = d; b = q; } });
      const w = weak(S)[0]; if (S.boss && w) { b = w; bd = hyp(w.x - e.x, w.z - e.z); }
      if (b) e.a += clamp(wrap(Math.atan2(b.x - e.x, b.z - e.z) - e.a), -2.2 * dt, 2.2 * dt);
      const v = 8.5; e.x += Math.sin(e.a) * v * dt; e.z += (S.racing ? -27 : Math.cos(e.a) * v) * dt; if (g > -5000) e.y = g; else if (!S.racing) e.a += Math.PI * 2.5 * dt;
      if (e.t > 5.5) e.dead = 1;
      if (b && b.r && bd < b.r + 1.4 && !(e.hitl.b > S.t)) { e.hitl.b = S.t + .5; bossHit(S, 4 * b.m, e.x, 2, e.z, e.by); }
      else if (b && !b.r && bd < 2.1 && Math.abs(b.y - e.y) < 3.5 && !(e.hitl[b.i] > S.t)) { e.hitl[b.i] = S.t + 1.4; hit(S, b, e.by, b.x - e.x, b.z - e.z, 12, 12, 13); }
    }
  }
  S.ents = S.ents.filter(e => !e.dead);
}

/* ---------- one rider, one step ---------- */
const TRICK = .48;
function rider(S, r, dt) {
  const I = r.in, P = r.pin, live = S.phase === 'play', pr = k => live && I[k] && !P[k], rl = k => P[k] && !I[k];
  for (const k of ['cd', 'stun', 'bail', 'dance', 'ice', 'inv', 'bub', 'big', 'mag', 'boost', 'lastT', 'glove']) if (r[k] > 0) r[k] = Math.max(0, r[k] - dt);
  if (r.out > 0) { if ((r.out -= dt) <= 0) comeBack(S, r); return keep(r); }
  const lock = helpless(r) || !live;
  let sx = lock ? 0 : I.x, sz = lock ? 0 : I.z, sl = hyp(sx, sz); if (sl > 1) { sx /= sl; sz /= sl; sl = 1; } if (sl < .18) { sx = sz = sl = 0; }
  const zoom = r.pow && r.pow.k === 'bunny', huff = r.pow && r.pow.k === 'dragon';
  let top = 11.5 * r.c.v * (r.big > 0 ? .85 : 1) * (r.ch > 0 ? .5 : 1) * (huff ? .3 : 1); if (zoom) top = 22;

  /* bash: hold to charge, let go on the gold flash */
  if (!lock && !zoom && !huff) {
    if (r.ch > 0) {
      r.ch += dt;
      if (r.ch >= .62 && !r.over) { r.over = 1; emit(S, 'gold', { r: r.i }); }
      if (rl('bash') || r.ch > 1.7) {
        const c = clamp(r.ch / .62, .12, 1), per = r.ch >= .56 && r.ch <= (r.help ? 1.3 : .84), tired = r.ch > 1.7;
        r.ch = 0; r.over = 0; dash(S, r, tired ? .3 : c, per, sx, sz, sl);
      }
    } else if (pr('bash') && r.cd <= 0 && r.dash <= 0) { if (r.gnd || S.racing) { r.ch = .001; r.over = 0; } else if (!r.aj) { r.aj = true; dash(S, r, .35, false, sx, sz, sl); r.vy = Math.max(r.vy, 3.5); } }
  } else if (r.ch && helpless(r)) { r.ch = 0; r.over = 0; }
  if (r.dash > 0) { r.dash -= dt; dashHits(S, r); 
    /* little-kid help, and Easy: a bash doesn't carry you off the summit by accident */
    if (!S.racing && r.gnd && !r.bot && (r.help || S.level === 0) && r.dash > 0 && ground(S, r.x + r.vx * .09, r.z + r.vz * .09) < -5000) { r.dash = 0; r.vx *= .3; r.vz *= .3; }
    if (r.dash <= 0) { r.dash = 0; r.vx *= .42; if (!S.racing) r.vz *= .42; } }

  /* jump, and tricks in the air */
  if (!lock && pr('jump')) {
    if (r.gnd) { r.vy = 8.8 + (S.racing ? Math.max(r.sv, -5) : Math.max(0, r.sv) * .5); r.gnd = false; r.air = 0; r.ch = 0; r.over = 0; emit(S, 'jump', { r: r.i }); }
    else if (!r.trick && r.air > .08 && !r.para && !r.pow) { const k = sl < .4 ? 'spin' : Math.abs(sx) > Math.abs(sz) ? (sx > 0 ? 'rollR' : 'rollL') : sz < 0 ? 'front' : 'back'; r.trick = { k, t: 0 }; }
  }
  if (r.trick && (r.trick.t += dt) >= TRICK) { r.combo++; r.tricks++; r.pend += .13 + .05 * r.combo; emit(S, 'trick', { r: r.i, t: r.trick.k, n: r.combo }); r.trick = null; }
  if (!lock && pr('item') && r.item) useItem(S, r);
  if (!lock && pr('spec') && r.sp >= 1 && !r.pow) special(S, r);
  if (r.pow) powTick(S, r, dt);

  /* riding */
  const icy = !S.racing && S.map.ice && hyp(r.x - S.map.ice.x, r.z - S.map.ice.z) < S.map.ice.r;
  if (S.racing) {
    let lead = 0; for (const q of S.R) lead = Math.min(lead, q.z);
    const back = clamp((r.z - lead) / 24, 0, 1.25);
    let v = V0 * (1 + (r.c.v - 1) * .4) + (S.surge ? SURGE : 0) + back * 7 - (r.z === lead ? 1.2 : 0) + (r.boost > 0 ? 10 : 0) + (zoom ? 13 : 0) - (sz > .3 ? 7 * sz : 0) + (sz < -.3 ? 1.2 : 0) - (r.ch > 0 ? 2 : 0) + (r.bot ? SKILL[S.level].race : 0) + (r.help ? 1 : 0);
    if (S.phase === 'count') v = 0; if (r.done) v = Math.max(0, 18 - (S.t - r.done) * 8); if (r.stun > 0 || r.bail > 0) v *= .55; if (r.ice > 0 || r.dance > 0) v *= .75;
    r.vz += (-v - r.vz) * (1 - Math.exp(-(r.gnd ? 2 : 1) * dt));
    const slick = r.gnd && S.track.ice.some(p => hyp(p.x - r.x, p.z - r.z) < p.r);
    if (r.stun <= 0) r.vx += ((lock ? 0 : sx * 14) + (cx(r.z - 4) - cx(r.z)) / 4 * -r.vz * .9 - r.vx) * (1 - Math.exp(-(slick ? 1.3 : r.gnd ? 4.5 : 2.6) * dt));
    const d = r.x - cx(r.z), HW = SH.half, EX = HW + 4; if (Math.abs(d) > HW) r.vx -= sgn(d) * (Math.abs(d) - HW) * 106 * SH.bank * dt; if (Math.abs(d) > EX) { r.x = cx(r.z) + sgn(d) * EX; r.vx = -sgn(d) * 3; }
    r.yaw += wrap(Math.PI - clamp(r.vx * .045, -.8, .8) - r.yaw) * Math.min(1, 9 * dt);
  } else {
    if (r.dash <= 0) {
      const k = r.stun > 0 || r.ice > 0 ? .55 : r.bail > 0 ? 2.4 : !r.gnd ? 1.7 : icy ? 1.1 : zoom ? 5 : sl ? 3.9 : r.help ? 3.4 : 2.1;
      const e = 1 - Math.exp(-k * dt); r.vx += (sx * top - r.vx) * e; r.vz += (sz * top - r.vz) * e;
    }
    if (sl > .2 && r.dash <= 0) r.yaw += wrap(Math.atan2(sx, sz) - r.yaw) * Math.min(1, (huff ? 3 : 12) * dt);
    if (S.wind && !r.pow) r.vz += S.wind * dt * (r.help ? .55 : 1);
  }
  if (r.mag > 0) foes(S, r).forEach(q => { const dx = r.x - q.x, dz = r.z - q.z, d = hyp(dx, dz); if (d < 14 && d > 2.2 && q.bub <= 0 && q.inv <= 0) { q.vx += dx / d * 34 * dt; q.vz += dz / d * 34 * dt; } });

  move(S, r, dt);
  keep(r);
}
function keep(r) { for (const k in r.pin) r.pin[k] = r.in[k]; }
function dash(S, r, c, per, sx, sz, sl) {
  let a = S.racing ? (Math.abs(sx) > .4 ? (sx > 0 ? Math.PI / 2 : -Math.PI / 2) : Math.PI) : sl ? Math.atan2(sx, sz) : r.yaw, best = r.help ? .7 : r.bot ? 0 : .32;
  if (!S.racing) aimAt(S, r, 8.5).forEach(o => { const d = wrap(Math.atan2(o.x - r.x, o.z - r.z) - a); if (Math.abs(d) < Math.abs(best)) best = d; });
  if (!S.racing && Math.abs(best) < (r.help ? .7 : .32)) a += best * .7;
  const v = 14 + 8.5 * c + (per ? 2.5 : 0); r.dash = .2 + .14 * c; r.dashP = c; r.per = per; r.hitl = {}; r.cd = .38; if (!S.racing) r.yaw = a;
  if (S.racing) { r.vx += Math.sin(a) * v * .8; if (a === Math.PI) { r.boost = Math.max(r.boost, .25 + .35 * c); } } else { r.vx = Math.sin(a) * v; r.vz = Math.cos(a) * v; }
  emit(S, 'dash', { r: r.i, c, per });
}
function dashHits(S, r) {
  const reach = 1.95 * (r.big > 0 ? 1.7 : 1), c = r.dashP;
  for (const q of S.R) if (q !== r && !r.hitl[q.i] && q.out <= 0 && !q.done && hyp(q.x - r.x, q.z - r.z) < reach * (q.big > 0 ? 1.35 : 1) && Math.abs(q.y - r.y) < 1.5) {
    r.hitl[q.i] = 1; if (q.team === r.team) continue;
    if (q.dash > 0 && q.dashP >= c - .15 && !r.per && !S.racing) { const dx = r.x - q.x, dz = r.z - q.z, L = hyp(dx, dz) || 1; for (const [m, s] of [[r, 1], [q, -1]]) { m.vx = s * dx / L * 13; m.vz = s * dz / L * 13; m.dash = 0; m.cd = .3; } emit(S, 'clash', { x: (r.x + q.x) / 2, y: r.y + 1, z: (r.z + q.z) / 2 }); return; }
    const p = r.per ? 1.32 : 1;
    if (hit(S, q, r, q.x - r.x + r.vx * .12, q.z - r.z + r.vz * .12, (6.5 + 7.5 * c + (r.big > 0 ? 5 : 0)) * p, (5 + 9 * c) * p)) { if (r.per) r.perf++; if (r.per) emit(S, 'perfect', { r: r.i, x: q.x, y: q.y + 1, z: q.z }); r.vx *= .25; if (!S.racing) r.vz *= .25; r.dash = Math.min(r.dash, .05); }
  }
  for (const w of weak(S)) if (!r.hitl['w' + (w.hand == null ? 9 : w.hand)] && hyp(w.x - r.x, w.z - r.z) < w.r + 1.3) {
    r.hitl['w' + (w.hand == null ? 9 : w.hand)] = 1; bossHit(S, (4 + 5 * c) * (r.per ? 1.5 : 1) * w.m * (r.big > 0 ? 1.5 : 1), r.x, r.y + 1.2, r.z, r); r.sp = Math.min(1, r.sp + .09); if (r.per) emit(S, 'perfect', { r: r.i, x: r.x, y: r.y + 1, z: r.z });
    const L = hyp(r.x - w.x, r.z - w.z) || 1; r.vx = (r.x - w.x) / L * 9; r.vz = (r.z - w.z) / L * 9; r.dash = 0; r.vy = 4; r.gnd = false; r.air = 0;
  }
}
function move(S, r, dt) {
  let nx = r.x + r.vx * dt, nz = r.z + r.vz * dt, g1 = ground(S, nx, nz); const g0 = ground(S, r.x, r.z), top = S.racing ? .9 : .75;
  if (S.racing && r.z > -J && nz <= -J && !r.done) {   /* off the giant ramp: everybody flies */
    r.gnd = false; r.air = 0; r.vy = 20.5; r.vz = Math.min(r.vz, -34); r.x = nx; r.z = nz; r.y = Math.max(r.y, DROP * -J + 5); r.stun = r.bail = r.ice = r.dance = 0; r.trick = null; r.leap = 1; r.dash = 0; r.ch = 0; r.over = 0; emit(S, 'leap', { r: r.i }); return;
  }
  if (S.racing && r.z < -J && r.z > -J - GAP && r.y < DROP * r.z - STEP - 9) { r.out = .8; r.leap = 0; r.far = 1; r.falls++; emit(S, 'swallow', { r: r.i, x: r.x, y: r.y, z: r.z }); return; }
  if (r.gnd) {
    if (g1 > r.y + top) { r.vx *= -.45; r.vz *= S.racing ? .6 : -.45; nx = r.x; nz = r.z; g1 = g0; if (S.racing) { nz = r.z - 8.5 * dt; nx = r.x; g1 = ground(S, nx, nz); r.y = Math.max(r.y, g1 - .1); } }
    const sv = (g1 - r.y) / dt;
    if (g1 < r.y - .4 || (r.sv > 2.5 && sv < r.sv - 3.5)) {   /* rolled off something: fly */
      r.gnd = false; r.air = 0; r.vy = clamp(r.sv, -9, 13); if (r.sv > 1.5 && g1 > -5000) { r.vy += 4.2; emit(S, 'ramp', { r: r.i }); } r.y += r.vy * dt; r.x = nx; r.z = nz; return;
    }
    r.sv = r.sv * .5 + sv * .5; r.y = g1; r.x = nx; r.z = nz;
    for (const p of S.racing ? S.track.boosts : []) if (Math.abs(p.z - r.z) < 1.6 && Math.abs(p.x - r.x) < 1.9 && r.boost < .8) { r.boost = 1.1; emit(S, 'boost', { r: r.i }); }
    if (!S.racing) for (const p of S.map.pads) if (hyp(p.x - r.x, p.z - r.z) < 1.7 && !(r.bail > 0)) { r.vy = 14.5; r.gnd = false; r.air = 0; r.dash = 0; r.ch = 0; r.over = 0; emit(S, 'pad', { r: r.i, x: p.x, z: p.z }); }
  } else {
    r.air += dt; r.vy -= (r.pow && r.pow.k === 'moose' ? 26 : G) * dt; if (r.para) r.vy = Math.max(r.vy, -8);
    const ny = r.y + r.vy * dt;
    if (g1 > -5000 && ny <= g1) {
      if (r.y < g1 - 1.1 && !S.racing && g0 < g1 - 1) {   /* flew into the side of something */
        if (r.y > g1 - 3.8 && !r.grab && r.stun <= 0 && !helpless(r)) { r.grab = true; r.vy = 9.8; r.y = ny; emit(S, 'grab', { r: r.i }); return; }
        r.vx *= -.4; r.vz *= -.4; r.y = ny; return;
      }
      r.x = nx; r.z = nz; r.y = g1; r.sv = S.racing ? -DROP * -r.vz : 0; land(S, r);
    } else { r.x = nx; r.z = nz; r.y = ny; }
    if (r.y < -13 && !S.racing) fall(S, r);
  }
  if (S.racing) for (const t of S.track.trees) if (Math.abs(t.z - r.z) < 2.2 && r.y < ground(S, t.x, t.z) + 2.6) { const dx = r.x - t.x, dz = r.z - t.z, d = hyp(dx, dz); if (d < t.r + .7 && !(r.inv > 0)) { if (r.big > 0 || r.bub > 0 || (r.pow && r.pow.k === 'bunny')) { r.inv = .3; emit(S, 'bonk', { r: r.i, x: t.x, y: r.y, z: t.z }); } else { r.vx = (dx >= 0 ? 1 : -1) * 9; r.vz *= .35; r.stun = r.help ? .2 : .45; r.inv = .9; r.trick = null; emit(S, 'bonk', { r: r.i, x: t.x, y: r.y, z: t.z }); } } }
}
function land(S, r) {
  if (r.leap) { r.leap = 0; emit(S, 'touch', { r: r.i, n: r.combo }); }
  const hard = r.vy < -11; r.gnd = true; r.vy = 0; r.aj = false; r.grab = false; if (r.para) { r.para = false; r.inv = Math.min(r.inv, 1.1); }
  if (r.pow && r.pow.k === 'moose' && r.pow.n) { r.pow = null; blast(S, r, r.x, r.z, 9.5, (q, d) => hit(S, q, r, q.x - r.x, q.z - r.z, 19 - d * .7, 17, 9), 26); emit(S, 'stomp', { x: r.x, y: r.y, z: r.z }); }
  if (r.trick) {
    if (!r.help && r.trick.t < TRICK * .74 && !S.boss) { r.bail = .75; r.pend = 0; r.vx *= .6; emit(S, 'bail', { r: r.i }); }
    else { r.combo++; r.tricks++; r.pend += .13 + .05 * r.combo; emit(S, 'trick', { r: r.i, t: r.trick.k, n: r.combo }); }
    r.trick = null;
  }
  if (r.pend > 0) { const was = r.sp; r.sp = Math.min(1, r.sp + r.pend); if (S.racing) r.boost = Math.max(r.boost, .5 + r.combo * .45); emit(S, 'combo', { r: r.i, n: r.combo, full: was < 1 && r.sp >= 1 }); }
  else emit(S, 'land', { r: r.i, hard });
  r.pend = 0; r.combo = 0;
}
function fall(S, r) {
  const by = r.lastT > 0 ? r.last : null; r.falls++;
  if (by && by !== r && !S.boss) { by.stars++; by.kos++; by.sp = Math.min(1, by.sp + .12); }
  if (S.boss) { S.hearts = Math.max(0, S.hearts - 1); if (S.phase === 'play' && !S.hearts) { S.phase = 'end'; S.pt = 0; S.lost = true; emit(S, 'bosslose', {}); } }
  emit(S, 'ko', { r: r.i, by: by ? by.i : -1, x: r.x, y: r.y, z: r.z });
  r.out = 1.3; r.item = null; r.pow = null; r.trick = null; r.ch = 0;
}
function comeBack(S, r) {
  r.out = 0; Object.assign(r, { vx: 0, vy: 0, vz: 0, stun: 0, bail: 0, dance: 0, ice: 0, big: 0, bub: 0, mag: 0, dash: 0, gnd: false, air: 0, aj: false, grab: false, last: null, lastT: 0, ch: 0, over: 0, combo: 0, pend: 0, pow: null, trick: null });
  if (S.racing) { r.z = r.far ? -J - GAP - 6 : S.av - 16; if (r.z < -J && r.z > -J - GAP) r.z = -J - GAP - 6; r.far = 0; r.leap = 0; r.x = cx(r.z) + (r.i - 1.5) * 3; r.y = ground(S, r.x, r.z) + 5; r.vz = -25; r.vy = 2; r.inv = 1.2; }
  else {
    let best = -1; for (let i = 0; i < 12; i++) { const a = S.rnd() * TAU, R = S.rnd() * 9, x = Math.cos(a) * R, z = Math.sin(a) * R; if (S.boss && z < 0) continue; let d = 99; S.R.forEach(q => { if (q !== r && q.out <= 0) d = Math.min(d, hyp(q.x - x, q.z - z)); }); if (d > best) { best = d; r.x = x; r.z = z; } }
    r.dmg = 0; r.y = 13; r.para = true; r.inv = 4;
  }
  emit(S, 'back', { r: r.i });
}

/* ---------- the mountain giant ---------- */
function bossTick(S, dt) {
  const B = S.boss, live = S.phase === 'play', near = () => { const l = S.R.filter(r => r.out <= 0); return l.length ? l[Math.floor(S.rnd() * l.length)] : null; };
  B.t += dt; if (B.hurt > 0) B.hurt -= dt; S.wind = 0;
  if (B.won) { B.won += dt; B.head.y += (-14 - B.head.y) * .7 * dt; B.hand.forEach(h => { h.y += (-14 - h.y) * .7 * dt; }); return; }
  if (B.wild > 0) B.wild -= dt;
  const A = B.atk, hot = [1, 1.18, 1.4][B.stage] * [.82, 1, 1.18][S.level] * (B.wild > 0 ? 1.25 : 1);
  B.head.low += ((A && A.k === 'dizzy' && A.t < 6.5 ? 1 : 0) - B.head.low) * 3 * dt;
  B.head.y = 7 - 4.3 * B.head.low + Math.sin(B.t * 1.4) * .4 * (1 - B.head.low); B.head.z = -25 + 11.5 * B.head.low;
  B.hand.forEach((h, i) => { if (!h.busy) { const s = i ? 1 : -1, k = 3 * dt; h.x += (s * 12 - h.x) * k; h.z += (-20 - h.z) * k; h.y += (6 + Math.sin(B.t * 1.7 + i * 2) * .8 - h.y) * k; } });
  if (!live) return;
  if (!A) {
    if ((B.wait -= dt) <= 0) {
      const l = ['slam', 'slam', 'sweep', 'rain', 'blow'].filter(k => k !== B.last || k === 'slam'); let k = B.last === '' ? 'slam' : l[Math.floor(S.rnd() * l.length)]; if (B.last !== 'slam' && B.last !== '' && S.rnd() < .5) k = 'slam';
      B.last = k; B.atk = { k, t: 0 }; const a = B.atk;
      if (k === 'slam') { const n = B.stage > 0 || B.wild > 0 ? 2 : 1, f = Math.floor(S.rnd() * 2); a.h = []; for (let i = 0; i < n; i++) { const q = near(); const hi = n > 1 ? i : f; a.h.push({ i: hi, q, x: q ? q.x : 0, z: q ? q.z : 0, at: 1.5 + i * .55 }); } }
      if (k === 'sweep') { const q = near(); a.dir = S.rnd() < .5 ? 1 : -1; a.z = clamp(q ? q.z : 0, -9, 10); a.hi = a.dir > 0 ? 0 : 1; a.hit = {}; }
      if (k === 'rain') { a.b = []; for (let i = 0; i < 5 + B.stage * 2; i++) { const q = i < 3 ? near() : null, an = S.rnd() * TAU, R = S.rnd() * 15; a.b.push({ x: q ? q.x + S.rnd() * 3 - 1.5 : Math.cos(an) * R, z: q ? q.z + S.rnd() * 3 - 1.5 : Math.sin(an) * R, at: 1.35 + i * .2 }); } }
      emit(S, 'atk', { a: k });
    }
    return;
  }
  A.t += dt * (A.k === 'dizzy' ? 1 : hot); const free = w => { B.atk = null; B.wait = w / hot; };
  if (A.k === 'slam') {
    let done = true;
    for (const s of A.h) {
      const h = B.hand[s.i]; h.busy = 1;
      if (A.t < s.at - .5) { if (s.q && s.q.out <= 0) { const d = hyp(s.q.x - s.x, s.q.z - s.z) || 1, v = Math.min(d, 8.5 * dt); s.x += (s.q.x - s.x) / d * v; s.z += (s.q.z - s.z) / d * v; } const R = hyp(s.x, s.z); if (R > 15) { s.x *= 15 / R; s.z *= 15 / R; } h.x += (s.x - h.x) * 6 * dt; h.z += (s.z - h.z) * 6 * dt; h.y += (10 - h.y) * 5 * dt; done = false; }
      else if (A.t < s.at) { h.x = s.x; h.z = s.z; const u = (A.t - s.at + .5) / .5; h.y = u < .6 ? 10 + u * 3 : 11.8 * (1 - (u - .6) / .4) + 1; done = false; }
      else if (!s.hit) { s.hit = 1; h.y = 1; h.stuck = [4.2, 3.5, 2.9][S.level]; S.R.forEach(r => { const d = hyp(r.x - s.x, r.z - s.z); if (d < 3.6 && r.y < 3) hit(S, r, null, r.x - s.x || .1, r.z - s.z || .1, 14, 14); }); emit(S, 'slam', { x: s.x, z: s.z }); done = false; }
      else if (h.stuck > 0) { h.stuck -= dt; done = false; if (h.stuck <= 0) { h.stuck = 0; h.busy = 0; } }
    }
    if (done) { B.hand.forEach(h => h.busy = 0); free(1.1); }
  } else if (A.k === 'sweep') {
    const h = B.hand[A.hi]; h.busy = 1;
    if (A.t < 1.5) { h.x += (-A.dir * 23 - h.x) * 5 * dt; h.z += (A.z - h.z) * 5 * dt; h.y += (1.3 - h.y) * 5 * dt; }
    else if (A.t < 3.1) { h.x = -A.dir * 23 + A.dir * 46 * (A.t - 1.5) / 1.6; h.y = 1.3; h.z = A.z; S.R.forEach(r => { if (!A.hit[r.i] && Math.abs(r.x - h.x) < 2.6 && Math.abs(r.z - h.z) < 3.4 && r.y < 1.7) { A.hit[r.i] = 1; hit(S, r, null, A.dir, .15, 16, 12); } }); if (!A.sw) { A.sw = 1; emit(S, 'sweep', {}); } }
    else { h.busy = 0; free(1); }
  } else if (A.k === 'rain') {
    let l = 0; for (const b of A.b) { if (!b.hit) { l++; if (A.t >= b.at) { b.hit = 1; S.R.forEach(r => { if (hyp(r.x - b.x, r.z - b.z) < 2.3 && r.y < 2.6) hit(S, r, null, r.x - b.x || .1, r.z - b.z || .1, 9, 8); }); emit(S, 'splat', { x: b.x, y: .6, z: b.z, big: 1 }); } } } if (!l) free(1);
  } else if (A.k === 'blow') {
    if (A.t > 1.1 && A.t < 3.6) { S.wind = 21 * (S.level * .12 + .85); if (!A.sw) { A.sw = 1; emit(S, 'blow', {}); } } if (A.t > 3.8) free(.8);
  } else if (A.k === 'dizzy') { B.hand.forEach(h => { h.busy = 0; h.stuck = 0; }); if (A.t > 7.2) free(1); }
}

/* ---------- computer riders ---------- */
function think(S, r, dt) {
  const b = r.bot, K = SKILL[S.level], I = r.in; b.t -= dt; I.jump = 0; I.item = 0; I.spec = 0;
  const go = (x, z, f) => { const d = hyp(x, z) || 1; I.x = x / d * (f || 1); I.z = z / d * (f || 1); };
  if (r.out > 0 || S.phase !== 'play') { I.x = I.z = 0; I.bash = 0; return; }
  if (S.racing) {
    if (b.t <= 0) {
      b.t = K.react * .6; let best = -1e9; const look = 32;
      for (let i = -3; i <= 3; i++) { let s = -Math.abs(i * 2.9 - (r.x - cx(r.z))) * .12; for (const t of S.track.trees) { const d = r.z - t.z; if (d > 0 && d < look && Math.abs(cx(t.z) + i * 2.9 - t.x) < t.r + 1.5) s -= 9 - d * .2; } for (const p of S.track.boosts) { const d = r.z - p.z; if (d > 0 && d < 30 && Math.abs(cx(p.z) + i * 2.9 - p.x) < 1.9) s += 3 * K.hit; } if (!r.item) for (const e of S.ents) if (e.k === 'gift') { const d = r.z - e.z; if (d > 0 && d < 30 && Math.abs(cx(e.z) + i * 2.9 - e.x) < 1.6) s += 2; } s += S.rnd() * K.aim * 5; if (s > best) { best = s; b.side = i * 2.9; } }
    }
    const d = cx(r.z - 8) + b.side - (r.x + (cx(r.z - 8) - cx(r.z))); I.x = clamp(d * .5, -1, 1); I.z = -1;
    if (!r.gnd && !r.trick && r.air > .15 && r.y - ground(S, r.x, r.z) > 3.4 && S.rnd() < K.dodge * .2) I.jump = 1;
    const q = foes(S, r).find(q => Math.abs(q.z - r.z) < 2 && Math.abs(q.x - r.x) < 5); I.bash = 0; if (r.ch > 0) I.bash = r.ch < .6 ? 1 : 0; else if (q && r.cd <= 0 && S.rnd() < K.greed * .05) I.bash = 1; if (q && r.ch > 0) I.x = sgn(q.x - r.x);
    if (r.item && S.rnd() < .015 && (r.item !== 'snow' || foes(S, r).some(q => q.z < r.z - 3 && q.z > r.z - 20))) I.item = 1;
    if (r.sp >= 1 && S.rnd() < .02) I.spec = 1; return;
  }
  const R = hyp(r.x, r.z), an = Math.atan2(r.z, r.x), g = ground(S, r.x, r.z), sec = S.gone[sector(an)], lim = edge(an) - K.edge;
  const B = S.boss, ws = weak(S);
  if (g < -5000 || (!r.gnd && r.y < 0)) { go(-r.x, -r.z); I.bash = 0; if (!r.aj && r.y < 2.5 && r.vy < 0 && r.stun <= 0 && S.rnd() < .06 + K.dodge * .3) I.bash = 1; return; }
  if (r.gnd && ((R > IN - 1 && sec > 0) || R > lim)) { go(-r.x, -r.z); if (r.ch > 0) I.bash = r.ch < .3 ? 1 : 0; return; }
  if (B) {   /* get out from under things, bash whatever is stuck */
    const A = B.atk; let ax = 0, az = 0;
    if (A && A.k === 'slam') for (const s of A.h) if (!s.hit && A.t > .5 + K.react) { const dx = r.x - s.x, dz = r.z - s.z, d = hyp(dx, dz); if (d < 4.6) { ax += dx / (d + .1) || 1; az += dz / (d + .1); } }
    if (A && A.k === 'rain') for (const s of A.b) if (!s.hit && A.t > K.react) { const dx = r.x - s.x, dz = r.z - s.z, d = hyp(dx, dz); if (d < 3.2) { ax += dx / (d + .1) || 1; az += dz / (d + .1); } }
    if (A && A.k === 'sweep' && A.t > 1.5) { const h = B.hand[A.hi]; if (Math.abs(r.z - A.z) < 4 && Math.abs(r.x - h.x) < 7 && (h.x - r.x) * A.dir < 0 && r.gnd && S.rnd() < .08 + K.dodge * .25) I.jump = 1; }
    if (S.wind) { go((0 - r.x) * .02, -1); I.bash = 0; return; }
    if (ax || az) { if (R > 13) { ax -= r.x / R * 1.5; az -= r.z / R * 1.5; } go(ax, az); I.bash = 0; return; }
    if (!ws.length) { if (b.t <= 0) { b.t = 1.2; const gf = S.ents.find(e => e.k === 'gift'); b.g = gf && !r.item ? gf : { x: S.rnd() * 16 - 8, z: S.rnd() * 10 - 2 }; } if (b.g) { const d = hyp(b.g.x - r.x, b.g.z - r.z); d > 1 ? go(b.g.x - r.x, b.g.z - r.z, .8) : (I.x = I.z = 0); } I.bash = 0; return; }
  }
  if (b.t <= 0 || (b.g && (b.g.dead || b.g.out > 0))) {
    b.t = K.react + S.rnd() * .5; const fs = B ? ws : foes(S, r), gf = S.ents.filter(e => e.k === 'gift' && ground(S, e.x, e.z) > -5000); b.g = null; let bs = 1e9;
    fs.forEach(q => { let d = hyp(q.x - r.x, q.z - r.z); if (!B) { d -= q.dmg * .05; if (q.inv > .5) d += 12; if (b.g0 === q) d -= 2.5; if (!q.bot) d += [7, 2, 0][S.level]; } if (d < bs) { bs = d; b.g = q; } });
    if (!r.item && !B) gf.forEach(e => { const d = hyp(e.x - r.x, e.z - r.z) / (K.greed * 1.8); if (d < bs) { bs = d; b.g = e; } });
    b.g0 = b.g; b.err = (S.rnd() - .5) * 2 * K.aim; b.want = S.rnd() < K.perfect ? .7 : S.rnd() < .5 ? .3 + S.rnd() * .2 : .9 + S.rnd() * .3; b.play = S.rnd() < K.play && !B;
    if (b.play && S.map.pads.length) { const p = S.map.pads[Math.floor(S.rnd() * S.map.pads.length)]; if (ground(S, p.x, p.z) > -5000) b.g = { x: p.x, z: p.z, pad: 1 }; }
  }
  const q = b.g; if (!q) { I.x = I.z = 0; I.bash = 0; return; }
  let dx = q.x - r.x, dz = q.z - r.z; const d = hyp(dx, dz), foe = q.in || q.m; if (q.in) { dx += q.vx * .22 * K.hit; dz += q.vz * .22 * K.hit; }
  const a = Math.atan2(dx, dz) + (foe ? b.err || 0 : 0); go(Math.sin(a), Math.cos(a));
  if (foe) {
    const away = d - (q.r || 0);
    if (r.ch > 0) I.bash = r.ch >= b.want && (away < 6 || r.ch > 1.25) ? 0 : 1;
    else I.bash = r.gnd && r.cd <= 0 && away < 9.5 && S.rnd() < .1 * K.hit ? 1 : 0;
    if (r.item && away < (r.item === 'glove' ? 5 : 12) && S.rnd() < .03 * K.hit) I.item = 1;
    if (r.sp >= 1 && away < (r.char === 'dragon' || r.char === 'bunny' ? 9 : 8) && S.rnd() < .05 * K.hit) I.spec = 1;
  } else I.bash = 0;
  const th = foes(S, r).find(f => f.dash > 0 && hyp(f.x - r.x, f.z - r.z) < 5.5); if (th && r.gnd && S.rnd() < K.dodge * .14) I.jump = 1;
  if (!r.gnd && !r.trick && r.air > .1 && r.vy > 1 && r.y - g > 1.6 && S.rnd() < .04 + K.dodge * .1) { I.jump = 1; }
}

/* ---------- the match ---------- */
function bump(S) {   /* riders and solid boss hands push each other apart */
  const L = S.R; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (a.out > 0 || b.out > 0 || a.dash > 0 || b.dash > 0) continue; const dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz) || .01, m = .85 * ((a.big > 0 ? 1.7 : 1) + (b.big > 0 ? 1.7 : 1)); if (d < m && Math.abs(a.y - b.y) < 1.5) { const p = (m - d) * 4, wa = a.big > 0 ? .2 : 1, wb = b.big > 0 ? .2 : 1; a.vx -= dx / d * p * wa; b.vx += dx / d * p * wb; if (!S.racing) { a.vz -= dz / d * p * wa; b.vz += dz / d * p * wb; } if (a.bub > 0 && a.team !== b.team && b.inv <= 0) hit(S, b, a, dx, dz, 12, 4); if (b.bub > 0 && a.team !== b.team && a.inv <= 0) hit(S, a, b, -dx, -dz, 12, 4); } }
  for (const w of weak(S)) for (const r of L) { if (r.dash > 0) continue; const dx = r.x - w.x, dz = r.z - w.z, d = hyp(dx, dz) || .1; if (d < w.r + .6 && r.y < 3) { r.x = w.x + dx / d * (w.r + .6); r.z = w.z + dz / d * (w.r + .6); } }
}
function step(S, dt) {
  S.t += dt; S.pt += dt;
  if (S.phase === 'count') { const n = Math.ceil(3 - S.pt); if (n !== S.cn && n > 0 && n < 4) { S.cn = n; emit(S, 'count', { n }); } if (S.pt >= 3) { S.phase = 'play'; S.pt = 0; emit(S, 'go', { race: !!S.racing }); } }
  for (const r of S.R) if (r.bot) think(S, r, dt);
  for (const r of S.R) rider(S, r, dt);
  bump(S); ents(S, dt); if (S.boss) bossTick(S, dt);
  if (S.phase === 'play' && !S.boss && !S.racing) {
    const was = S.left; S.left = S.clk != null ? S.cue.drops[0] - LEAD - S.clk : S.left - dt;
    if (was > 6 && S.left <= 6) emit(S, 'siren', {});
    if ((S.crumbT -= dt) <= 0 && S.gone.filter(g => g > 0).length < 5) { S.crumbT = S.full * .125; const l = S.gone.map((g, i) => i).filter(i => !S.gone[i]); const i = l[Math.floor(S.rnd() * l.length)]; S.gone[i] = .001; emit(S, 'crack', { s: i }); }
    for (let i = 0; i < SECT; i++) if (S.gone[i] > 0 && S.gone[i] < 3) { S.gone[i] += dt; if (S.gone[i] >= 3) { S.gone[i] = 3; emit(S, 'crumble', { s: i }); } }
    if (S.left <= 0) { S.left = 0; S.phase = 'cut'; S.pt = 0; emit(S, 'cut', {}); }
  }
  if (S.phase === 'count' && S.clk != null) S.pt = 3 - ((S.mode === 'smash' && S.racing ? S.cue.drops[0] : S.cue.go) - S.clk);
  if (S.phase === 'play' && S.mode !== 'smash') {
    S.pl = (S.pl || 0) + dt; const at = S.clk != null ? S.clk : S.cue.go + S.pl;
    if (S.hits < S.cue.drops.length && at >= S.cue.drops[S.hits]) {
      S.hits++; S.R.forEach(r => { r.sp = Math.min(1, r.sp + .5); });
      if (S.racing) { S.surge = 1; S.R.forEach(r => { if (!r.done) r.boost = Math.max(r.boost, 1.6); }); } else { S.boss.wild = 14; if (S.boss.atk && S.boss.atk.k !== 'dizzy' && S.boss.atk.k !== 'slam') { S.boss.hand.forEach(h => h.busy = 0); S.boss.atk = null; } S.boss.wait = Math.min(S.boss.wait, .3); S.boss.last = 'blow'; }
      emit(S, 'drop', { n: S.hits });
    }
  }
  if (S.phase === 'cut' && S.pt > 1.6) { lineUp(S); S.phase = 'count'; S.pt = -1.6; S.cn = 0; emit(S, 'slope', {}); }
  if (S.racing && S.phase === 'play') {
    let lead = 0; for (const r of S.R) if (r.out <= 0) lead = Math.min(lead, r.z);
    const allIn = S.order.length > 0; 
    /* the avalanche hunts whoever is last, but it can't brake: crash and it gains on you */
    let last = -1e9, lv = V0; for (const r of S.R) if (r.out <= 0 && !r.done && r.z > last) { last = r.z; lv = -r.vz; } if (last < -1e8) last = lead;
    S.avv += (clamp(lv, 12, 40) + clamp((S.av - (last + (S.surge ? 14 : 21))) * .8, -14, 16) - S.avv) * Math.min(1, 1.1 * dt); S.av -= Math.max(4, S.avv) * dt * (allIn ? .9 : 1);
    for (const r of S.R) {
      if (!r.done && !r.leap && r.out <= 0 && r.z > S.av - 2) { r.out = .8; r.stun = 0; r.falls++; emit(S, 'swallow', { r: r.i, x: r.x, y: r.y, z: r.z }); }
      if (!r.done && r.out <= 0 && r.z <= -S.track.len) { r.done = S.t; S.order.push(r.i); const p = RACE_PTS[S.order.length - 1]; r.rp = p; r.stars += S.mode === 'smash' ? p : 0; r.place = S.order.length; emit(S, 'finish', { r: r.i, n: S.order.length }); if (S.order.length === 1) S.f1 = S.t; }
    }
    if (S.order.length === S.R.length || (S.f1 && S.t - S.f1 > 9)) { S.R.filter(r => !r.done).sort((a, b) => a.z - b.z).forEach(r => { S.order.push(r.i); r.place = S.order.length; r.rp = RACE_PTS[r.place - 1]; if (S.mode === 'smash') r.stars += r.rp; }); S.phase = 'end'; S.pt = 0; emit(S, 'end', {}); }
  }
  if (S.phase === 'end' && S.pt > (S.boss ? 3.6 : 2)) S.phase = 'over';
}
/* who won: list of {team, pts, riders} best first */
function result(S) {
  const by = {}; S.R.forEach(r => { const t = by[r.team] || (by[r.team] = { team: r.team, pts: 0, best: 9, riders: [] }); t.pts += S.mode === 'race' ? r.rp || 0 : r.stars; t.best = Math.min(t.best, r.place || 9); t.riders.push(r); });
  return Object.values(by).sort((a, b) => b.pts - a.pts || a.best - b.best);
}
/* the best fighter among the people playing: most knockouts, then the most damage dealt */
const fighter = S => S.R.filter(r => !r.bot).sort((a, b) => b.kos - a.kos || b.dealt - a.dealt || a.falls - b.falls)[0] || null;
const api = { fighter, SLOPES, GAP, base, make, step, result, ground, weak, RIDERS, KEYS, ITEMS, MAPS, SKILL, CUE, LEAD, V0, IN, SECT, edge, sector, cx, DROP, HALF: HALFW, TRICK, rampH, helpless, wrap, clamp };
if (typeof module !== 'undefined') module.exports = api; else root.SIM = api;
})(this);
