/* Smash Stars: the rules. No screen, no sound: it only fills S.ev with what happened. Runs in Node for testing.
   Forward for a knight is (sin yaw, cos yaw); right is (-cos yaw, sin yaw). */
(function (G) {
'use strict';
const SS = G.SS, { W, L, H, B, HP, solid, MAPS, PADS, SPAWN } = SS;
/* every weapon works the same way: hold to ready it, let go to shoot */
const WEP = {
  /* hold: shield up, and the swing winds up; let go: swing */
  sword:  { name: 'Sword and shield', dmg: [24, 52], speed: [1, 1], g: 0, cd: .45, draw: .42, range: 2.3, melee: 1, sweet: 1 },
  bow:    { name: 'Bow',         dmg: [7, 40], speed: [19, 42], g: 9,  cd: .28, draw: .6,  range: 24, sweet: 1 },
  cross:  { name: 'Crossbow',    dmg: [78, 78], speed: [64, 64], g: 3,  cd: 1.25, draw: .12, range: 40 },
  cannon: { name: 'Hand cannon', dmg: [60, 60], speed: [25, 25], g: 13, cd: 1.3, draw: .12, range: 15, boom: 2.8, wall: 110 },
  staff:  { name: 'Rune staff',  dmg: [17, 17], speed: [15, 15], g: 0,  cd: .95, draw: .12, range: 20, home: 8, n: 3 }
};
/* SWEET: how long after full draw a bow shot counts as perfect. PERFECT and BONK (a hit on the helmet) multiply damage. */
const SWEET = .24, PERFECT = 1.3, BONK = 1.5;
const SPEED = 5.3, GRAV = 22, HOP = 7, R = .36, TALL = 1.5, ROUND = 180, MINE = 1.5, ORE_BACK = 9, RESPAWN = 3;
/* a shield stops GUARD damage from the front before it's knocked aside for BROKEN seconds */
const GUARD = 110, BROKEN = 2.2;
const SKILL = {
  easy:   { react: .95, err: .1,   turn: 3.2, dmg: .5, rest: 1.5, slam: .15, guard: .2 },
  normal: { react: .5,  err: .05,  turn: 5,   dmg: .7, rest: .8,  slam: .5, guard: .5 },
  hard:   { react: .32, err: .032, turn: 7,   dmg: .85,  rest: .2,  slam: 1, guard: .8 }
};
const NAMES = ['Biscuit', 'Clank', 'Pip', 'Thistle', 'Boulder', 'Mabel', 'Rusty', 'Fern', 'Noodle', 'Gus', 'Tansy', 'Bramble'];
const HATS = ['pot', 'horns', 'wizard', 'crown', 'pumpkin', 'bear', 'frog', 'bucket'];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
const wrap = a => { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI; };

/* o: map (index), humans [{team, name, hat}], diff, time */
function Sim(o) {
  const map = MAPS[o.map], M = map.build(), g = M.g, at = M.at;
  const S = { map, M, t: 0, left: o.time || ROUND, over: false, extra: false, score: [0, 0], ev: [], ks: [], shots: [], ore: [], drops: [], pads: [], hp: new Float32Array(g.length), loose: 0, o };
  for (let i = 0; i < g.length; i++) S.hp[i] = HP[g[i]] || 0;
  const sol = (x, y, z) => solid(M.get(Math.floor(x), Math.floor(y), Math.floor(z)));
  S.sol = sol;
  map.ore.forEach(p => S.ore.push({ x: p[0], z: p[1], y: 0, on: true, back: 0 }));
  for (const t of [0, 1]) for (const p of PADS) S.pads.push({ team: t, x: t ? W - p[0] : p[0], z: t ? L - p[1] : p[1], wep: p[2], y: 2 });
  const names = NAMES.slice().sort(() => Math.random() - .5), JOB = ['miner', 'hunter', 'guard', 'wild'];
  /* each team starts with two knights, a ranger, and one of either, dealt at random */
  const mixUp = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0, x = a[i]; a[i] = a[j]; a[j] = x; } return a; }, deal = [0, 1].map(() => mixUp(['sword', 'sword', 'bow', pick(['sword', 'bow'])]));
  for (let i = 0; i < 8; i++) {
    const team = i < 4 ? 0 : 1, seat = i % 4;
    S.ks.push({ i, team, seat, human: -1, name: names[i], hat: HATS[(i * 3 + (o.map || 0)) % HATS.length], job: JOB[seat], base: deal[team][seat], rng: 'bow', guard: 1, broke: 0, swT: 0, x: 0, y: 2, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, hp: 100, dead: false, wait: 0, safe: 0, ore: 0, wep: 'bow',
      ch: 0, draw: false, cd: 0, want: 0, star: 0, leap: 0, lz: 0, lx: 0, mine: 0, ground: true, hurt: 9, k: 0, d: 0, mined: 0, forged: {}, best: 0, run: 0, sh: 1, walk: 0, by: -1, flash: 0,
      in: { mx: 0, mz: 0, draw: false, fire: false, quick: false, jump: false, slam: false, swap: false }, ai: { t: Math.random() * .4, see: 0, tgt: -1, path: null, pi: 0, goal: null, err: [0, 0], rest: 0, side: 1, sideT: 0, stuck: 0, lx: 0, lz: 0, last: null, fav: pick(['cross', 'cannon', 'staff']) } });
  }
  (o.humans || []).forEach((h, n) => { const k = S.ks.find(k => k.team === h.team && k.human < 0 && k.seat !== 0); k.human = n; k.name = h.name; k.hat = h.hat || 'pot'; k.cape = h.cape; });
  /* both sides play at the chosen difficulty, except that on Hard your own team stays at Normal */
  const sides = new Set((o.humans || []).map(h => h.team));
  S.ks.forEach(k => { k.sk = k.human >= 0 ? null : SKILL[sides.size === 1 && sides.has(k.team) && o.diff === 'hard' ? 'normal' : (o.diff || 'normal')]; spawn(k, true); });

  function spawn(k, first) {
    const p = SPAWN[(k.seat + (first ? 0 : Math.random() * 4 | 0)) % 4];
    k.x = k.team ? W - p[0] : p[0]; k.z = k.team ? L - p[1] : p[1]; k.y = 2; k.vx = k.vy = k.vz = 0; k.yaw = k.team ? Math.PI : 0; k.pitch = 0;
    k.hp = 100; k.dead = false; k.safe = first ? 0 : 2; k.ore = 0; k.wep = k.base; k.rng = 'bow'; k.guard = 1; k.broke = 0; k.swT = 0; k.ch = 0; k.draw = false; k.cd = 0; k.leap = 0; k.run = 0; k.hurt = 9; k.mine = 0;
    Object.assign(k.ai, { path: null, goal: null, tgt: -1, last: null, t: 0 });
    if (!first) S.ev.push({ t: 'spawn', k: k.i });
  }
  /* straight line through the blocks: distance to the first solid one, or far */
  function ray(x, y, z, dx, dy, dz, far) {
    let ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), t = 0;
    const sx = Math.sign(dx), sy = Math.sign(dy), sz = Math.sign(dz), ex = Math.abs(1 / dx), ey = Math.abs(1 / dy), ez = Math.abs(1 / dz);
    let tx = dx ? (sx > 0 ? ix + 1 - x : x - ix) * ex : 1e9, ty = dy ? (sy > 0 ? iy + 1 - y : y - iy) * ey : 1e9, tz = dz ? (sz > 0 ? iz + 1 - z : z - iz) * ez : 1e9;
    for (let n = 0; n < 160; n++) {
      if (solid(M.get(ix, iy, iz))) return t;
      if (tx < ty && tx < tz) { t = tx; tx += ex; ix += sx; } else if (ty < tz) { t = ty; ty += ey; iy += sy; } else { t = tz; tz += ez; iz += sz; }
      if (t > far) return far;
    }
    return far;
  }
  S.ray = ray;
  function sees(a, b) {
    const x = a.x, y = a.y + 1.25, z = a.z, dx = b.x - x, dy = b.y + 1.05 - y, dz = b.z - z, d = Math.hypot(dx, dy, dz) || 1;
    return ray(x, y, z, dx / d, dy / d, dz / d, d) >= d - .05;
  }
  S.sees = sees;
  const free = (x, y, z) => { for (let cy = Math.floor(y + .02); cy <= Math.floor(y + TALL - .05); cy++) for (const ox of [-R, R]) for (const oz of [-R, R]) if (solid(M.get(Math.floor(x + ox), cy, Math.floor(z + oz)))) return false; return true; };
  S.free = free;
  const foes = k => S.ks.filter(e => e.team !== k.team && !e.dead);

  /* where a player's crosshair points: the line runs just past their shoulder, and the camera sits on it further back */
  function look(k) {
    const cp = Math.cos(k.pitch), d = [Math.sin(k.yaw) * cp, Math.sin(k.pitch), Math.cos(k.yaw) * cp], rx = -Math.cos(k.yaw), rz = Math.sin(k.yaw);
    return { x: k.x + rx * .62 * k.sh, y: k.y + 1.6, z: k.z + rz * .62 * k.sh, d };
  }
  S.look = look;
  /* who the crosshair is on or nearly on: [knight, angle off, distance] */
  function under(k, cone, far) {
    const o = look(k); let best = null, ba = cone;
    for (const e of foes(k)) {
      const dx = e.x - o.x, dy = e.y + .85 - o.y, dz = e.z - o.z, d = Math.hypot(dx, dy, dz); if (d > far || d < .3) continue;
      const a = Math.max(0, Math.acos(clamp((dx * o.d[0] + dy * o.d[1] + dz * o.d[2]) / d, -1, 1)) - Math.atan(.42 / d));
      if (a < ba && sees(k, e)) { ba = a; best = [e, a, d]; }
    }
    return best;
  }
  S.under = under;

  /* shoot at a point; the arc is worked out so it lands where you aimed */
  function shoot(k, p, ch, foe, perfect) {
    const w = WEP[k.wep], q = clamp(ch, 0, 1), v = w.speed[0] + (w.speed[1] - w.speed[0]) * q, dmg = (w.dmg[0] + (w.dmg[1] - w.dmg[0]) * q) * (k.sk ? k.sk.dmg : 1) * (perfect ? PERFECT : 1);
    let ox = k.x - Math.cos(k.yaw) * .3 + Math.sin(k.yaw) * .45, oz = k.z + Math.sin(k.yaw) * .3 + Math.cos(k.yaw) * .45; const oy = k.y + 1.08;
    if (sol(ox, oy, oz)) { ox = k.x; oz = k.z; }
    const n = w.n || 1;
    for (let i = 0; i < n; i++) {
      let dx = p[0] - ox, dy = p[1] - oy, dz = p[2] - oz; const d = Math.max(.8, Math.hypot(dx, dy, dz)), t = d / v;
      dx /= t; dy = dy / t + w.g * t / 2; dz /= t;
      if (n > 1) { const a = (i - 1) * .42, c = Math.cos(a), s = Math.sin(a), x = dx * c - dz * s; dz = dx * s + dz * c; dx = x; dy += i === 1 ? 2.5 : .6; }
      S.shots.push({ w: k.wep, k: k.i, team: k.team, x: ox, y: oy, z: oz, vx: dx, vy: dy, vz: dz, dmg, g: w.g, life: w.home ? 2.2 : 3, foe: w.home && foe ? foe.i : -1, q, perfect });
    }
    S.ev.push({ t: 'shot', k: k.i, w: k.wep, q, perfect, x: ox, y: oy, z: oz });
    k.cd = w.cd; k.ch = 0; k.safe = 0; k.shotT = S.t;
  }
  /* A player's shot goes exactly where the crosshair points: nothing picks a target for them.
     k.assist is a small forgiveness (radians) that shrinks with difficulty; moving foes always need leading. */
  function playerShoot(k, quick) {
    if (WEP[k.wep].melee) return swing(k, quick ? 0 : k.ch / WEP[k.wep].draw, !quick && k.ch >= WEP[k.wep].draw && k.ch < WEP[k.wep].draw + SWEET);
    const w = WEP[k.wep], ch = quick ? 0 : k.ch / w.draw, perfect = w.sweet && k.ch >= w.draw && k.ch < w.draw + SWEET, o = look(k), wall = ray(o.x, o.y, o.z, ...o.d, 50);
    let d = wall; const near = under(k, .4, Math.min(45, wall + 1)); if (near) d = Math.min(wall, near[2]);
    let p = [o.x + o.d[0] * d, o.y + o.d[1] * d, o.z + o.d[2] * d];
    /* a shot already on the knight is left alone (so helmets are yours to hit); a near miss is moved only to their edge */
    if (!quick && k.assist && near && d === near[2]) { const e = near[0], rx = -Math.cos(k.yaw), rz = Math.sin(k.yaw), side = (p[0] - e.x) * rx + (p[2] - e.z) * rz, over = Math.abs(side) - .4, up = p[1] - e.y; if (over > 0 && over < k.assist * d && up > 0 && up < 1.5) { p[0] -= rx * Math.sign(side) * over; p[2] -= rz * Math.sign(side) * over; } }
    shoot(k, p, ch, w.home && !quick ? (under(k, .08, 24) || [null])[0] : null, perfect);
  }

  /* a sword swing lands a moment after it starts, on everyone in front and close */
  function swing(k, ch, perfect) {
    const w = WEP.sword, q = clamp(ch, 0, 1), f = 3.5 + q * 3.5; k.swD = (w.dmg[0] + (w.dmg[1] - w.dmg[0]) * q) * (k.sk ? k.sk.dmg : 1) * (perfect ? PERFECT : 1); k.swP = perfect; k.swT = .09; k.swAt = S.t; k.cd = w.cd + q * .1; k.ch = 0; k.safe = 0; k.shotT = S.t;
    k.vx += Math.sin(k.yaw) * f; k.vz += Math.cos(k.yaw) * f; S.ev.push({ t: 'swing', k: k.i, q, perfect });
  }
  function strike(k) {
    let n = 0; for (const e of foes(k)) { const d = Math.hypot(e.x - k.x, e.z - k.z), a = Math.abs(wrap(Math.atan2(e.x - k.x, e.z - k.z) - k.yaw)); if (d < WEP.sword.range + .15 && (a < .95 || d < .9) && Math.abs(e.y - k.y) < 1.5 && sees(k, e)) { hurt(e, k.swD, k.i, k.x, k.z, 'sword', false, k.swP); n++; } }
    if (!n) for (const r of [1, 1.7]) { const x = Math.floor(k.x + Math.sin(k.yaw) * r), z = Math.floor(k.z + Math.cos(k.yaw) * r), y = Math.floor(k.y + 1.1); if (y > 1 && solid(M.get(x, y, z))) { chip(x, y, z, k.swD * .6, k.i); S.ev.push({ t: 'tink', x: x + .5, y: y + .5, z: z + .5, b: M.get(x, y, z) }); break; } }
  }
  /* free any time: sword and shield, or whatever you shoot with */
  function swap(k) {
    if (k.dead || k.leaping || k.swT > 0) return; k.wep = k.wep === 'sword' ? k.rng : 'sword'; k.ch = 0; k.draw = false; k.cd = Math.max(k.cd, .28);
    if (k.human >= 0 && (k.wep === 'sword' || k.rng === 'bow')) k.base = k.wep; S.ev.push({ t: 'swap', k: k.i, w: k.wep });
  }
  S.swap = swap;
  function hurt(k, dmg, by, x, z, how, bonk, perfect) {
    if (k.dead || k.safe > 0 || S.over || k.leap > 0) return false;
    const a = by >= 0 ? S.ks[by] : null; 
    if (k.wep === 'sword' && k.draw && k.broke <= 0 && how !== 'slam' && Math.abs(wrap(Math.atan2(x - k.x, z - k.z) - k.yaw)) < 1.15) {
      k.guard -= dmg / GUARD; k.guardT = 0; k.star = Math.min(1, k.star + dmg / 520); if (k.guard <= 0) { k.guard = 0; k.broke = BROKEN; k.draw = false; k.ch = 0; } S.ev.push({ t: 'guard', k: k.i, by, x: k.x + Math.sin(k.yaw) * .5, y: k.y + .9, z: k.z + Math.cos(k.yaw) * .5, broke: k.broke > 0 });
      if (how !== 'cannon') return false; dmg *= .4; /* a blast still shakes you */
    }
    dmg = Math.min(dmg, k.hp + 30);
    k.hp -= dmg; k.hurt = 0; k.flash = .16; k.by = by; k.from = [x, z];
    const d = Math.hypot(k.x - x, k.z - z) || 1, f = Math.min(7, dmg * .09); k.vx += (k.x - x) / d * f; k.vz += (k.z - z) / d * f;
    if (a) a.star = Math.min(1, a.star + dmg / 260);
    S.ev.push({ t: 'hit', k: k.i, by, n: Math.round(dmg), bonk, perfect, x: k.x, y: k.y + 1, z: k.z, how });
    if (k.ai && a && !a.dead) k.ai.last = { i: by, t: S.t, x: a.x, z: a.z };
    if (k.hp <= 0) {
      k.dead = true; k.wait = RESPAWN; k.d++; k.run = 0; k.draw = false; k.mine = 0;
      for (let i = 0; i < k.ore; i++) S.drops.push({ t: 'ore', x: k.x, y: k.y + .8, z: k.z, vx: rnd(-3, 3), vy: rnd(4, 6), vz: rnd(-3, 3), life: 16 });
      S.drops.push({ t: 'star', x: k.x, y: k.y + 1, z: k.z, vx: 0, vy: 6, vz: 0, life: 12 });
      if (a) { a.k++; a.run++; a.best = Math.max(a.best, a.run); S.score[a.team]++; }
      S.ev.push({ t: 'smash', k: k.i, by, x: k.x, y: k.y, z: k.z, how, w: a ? a.wep : '' });
      if (S.extra) finish();
    }
    return true;
  }
  /* damage a block; crumbs fly when it goes */
  function chip(x, y, z, n, by) {
    const t = M.get(x, y, z); if (!HP[t] || x < 0 || z < 0 || x >= W || z >= L) return false;
    const i = at(x, y, z); S.hp[i] -= n;
    if (S.hp[i] > 0) return false;
    g[i] = 0; S.loose = S.loose || .09; S.ev.push({ t: 'block', x, y, z, b: t }); navDirty(x, z); return true;
  }
  /* anything no longer joined to the ground comes down */
  function collapse() {
    const seen = new Uint8Array(g.length), q = [];
    for (let i = 0; i < g.length; i++) if (solid(g[i]) && !HP[g[i]]) { seen[i] = 1; q.push(i); }
    const LAY = W * L;
    for (let h = 0; h < q.length; h++) {
      const i = q[h], x = i % W, z = (i / W | 0) % L;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, z > 0 ? i - W : -1, z < L - 1 ? i + W : -1, i - LAY, i + LAY]) if (j >= 0 && j < g.length && !seen[j] && solid(g[j])) { seen[j] = 1; q.push(j); }
    }
    let n = 0;
    for (let i = 0; i < g.length; i++) if (HP[g[i]] && !seen[i]) { const x = i % W, z = (i / W | 0) % L, y = i / LAY | 0; S.ev.push({ t: 'block', x, y, z, b: g[i], fall: 1 }); g[i] = 0; navDirty(x, z); n++; }
    if (n > 5) S.ev.push({ t: 'collapse', n });
  }
  function boom(x, y, z, r, dmg, wall, by, how) {
    const me = S.ks[by];
    for (const e of foes(me)) { const d = Math.hypot(e.x - x, (e.y + .7 - y) * .8, e.z - z); if (d < r) hurt(e, dmg * (1 - .55 * d / r), by, x, z, how); }
    const wr = r * .86, fy = Math.floor(y);
    for (let by2 = Math.floor(y - wr); by2 <= Math.ceil(y + wr); by2++) for (let bz = Math.floor(z - wr); bz <= Math.ceil(z + wr); bz++) for (let bx = Math.floor(x - wr); bx <= Math.ceil(x + wr); bx++) {
      const d = Math.hypot(bx + .5 - x, by2 + .5 - y, bz + .5 - z); if (d < wr) chip(bx, by2, bz, wall * (1.25 - d / wr), by);
    }
    S.ev.push({ t: 'boom', x, y, z, r, how });
  }

  /* ---------------- moving ---------------- */
  function move(k, dt) {
    const i = k.in, wet = M.get(Math.floor(k.x), Math.floor(k.y + .3), Math.floor(k.z)) === B.WATER; k.wet = wet;
    let mx = i.mx, mz = i.mz; const m = Math.hypot(mx, mz); if (m > 1) { mx /= m; mz /= m; }
    if (k.leap > 0) {
      k.leap -= dt; k.vx = k.lx; k.vz = k.lz;
    } else {
      const sp = SPEED * (k.draw ? .72 : 1) * (wet ? .62 : 1) * (k.sk ? .94 : 1), s = Math.sin(k.yaw), c = Math.cos(k.yaw), tx = (s * mz - c * mx) * sp, tz = (c * mz + s * mx) * sp, a = 1 - Math.exp(-dt * (k.ground ? 13 : 5));
      k.vx += (tx - k.vx) * a; k.vz += (tz - k.vz) * a;
      if (i.jump && k.ground) { k.vy = HOP; k.ground = false; S.ev.push({ t: 'jump', k: k.i }); }
    }
    i.jump = false; k.vy -= GRAV * dt;
    let hit = false; const px = k.x, pz = k.z;
    const nx = k.x + k.vx * dt; if (free(nx, k.y, k.z)) k.x = nx; else { hit = true; if (!k.leap) k.vx *= .2; }
    const nz = k.z + k.vz * dt; if (free(k.x, k.y, nz)) k.z = nz; else { hit = true; if (!k.leap) k.vz *= .2; }
    /* walk into a low block and you hop it, unless you're aiming (so low walls work as cover) */
    if (hit && k.ground && (!k.draw || k.wep === 'sword') && m > .4) { const l = Math.hypot(k.vx, k.vz), s = Math.sin(k.yaw), c = Math.cos(k.yaw), dx = s * mz - c * mx, dz = c * mz + s * mx; if (free(k.x + dx * .3, k.y + 1.02, k.z + dz * .3) && free(k.x, k.y + 1.02, k.z)) { k.vy = HOP; k.ground = false; } }
    const ny = k.y + k.vy * dt, was = k.ground;
    if (free(k.x, ny, k.z)) { k.y = ny; k.ground = false; } else {
      if (k.vy < 0) { k.y = Math.floor(k.y + .001) >= k.y - .0011 ? Math.floor(k.y + .001) : Math.floor(ny) + 1; if (!free(k.x, k.y, k.z)) k.y = Math.floor(ny) + 1; k.ground = true; if (!was && k.vy < -7) S.ev.push({ t: 'land', k: k.i }); }
      if (k.leaping && k.vy < 0) land(k);
      k.vy = 0;
    }
    if (k.y < .5) k.y = 2;
    if (!free(k.x, k.y, k.z)) { for (const u of [.2, .5, 1, 1.5, 2, 3, 4]) if (free(k.x, k.y + u, k.z)) { k.y += u; break; } }
    k.walk += Math.hypot(k.x - px, k.z - pz);
  }
  function land(k) { k.leaping = false; k.leap = 0; k.vx = k.vz = 0; boom(k.x, k.y + .9, k.z, 3.7, 105 * (k.sk ? Math.max(.6, k.sk.dmg) : 1), 130, k.i, 'slam'); }
  function slam(k) {
    if (k.star < 1 || k.leap > 0 || k.leaping) return;
    k.star = 0; k.draw = false; k.ch = 0; k.safe = 0; let d = 6; const u = under(k, .3, 11); let yaw = k.yaw;
    if (u) { d = clamp(u[2], 1.5, 8); yaw = Math.atan2(u[0].x - k.x, u[0].z - k.z); }
    k.leap = .72; k.leaping = true; k.vy = 8.2; k.ground = false; k.lx = Math.sin(yaw) * d / .74; k.lz = Math.cos(yaw) * d / .74;
    S.ev.push({ t: 'leap', k: k.i });
  }

  /* ---------------- finding the way: one standing height for each column ---------------- */
  const NAV = new Int8Array(W * L);
  function navCol(x, z) {
    const c = x + z * W; NAV[c] = -1; if (x < 2 || z < 2 || x > W - 3 || z > L - 3) return;
    for (let y = 1; y < 9; y++) if (solid(M.get(x, y - 1, z)) && !solid(M.get(x, y, z)) && !solid(M.get(x, y + 1, z))) { NAV[c] = y; return; }
  }
  function navDirty(x, z) { navCol(x, z); }
  for (let z = 0; z < L; z++) for (let x = 0; x < W; x++) navCol(x, z);
  S.nav = NAV;
  S.ore.forEach(o => { o.y = NAV[Math.floor(o.x) + Math.floor(o.z) * W]; });
  const cost = new Float32Array(W * L), DIR = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]];
  /* spread out from the goal; reads backwards, so stepping "a to b" is checked from the walker's side */
  function route(k, gx, gz) {
    gx = clamp(Math.floor(gx), 2, W - 3); gz = clamp(Math.floor(gz), 2, L - 3); const s = Math.floor(k.x) + Math.floor(k.z) * W, e = gx + gz * W;
    cost.fill(1e9); cost[e] = 0; const q = [e];
    const ok = (from, to) => NAV[to] >= 0 && NAV[from] >= 0 && NAV[to] - NAV[from] <= 1;
    for (let h = 0; h < q.length && h < 9000; h++) {
      const c = q[h], x = c % W, z = c / W | 0, b = cost[c];
      for (const d of DIR) {
        const nx = x + d[0], nz = z + d[1], n = nx + nz * W; if (nx < 0 || nz < 0 || nx >= W || nz >= L || !ok(n, c)) continue;
        if (d[2] > 1) { const a1 = NAV[x + nz * W], a2 = NAV[nx + z * W]; if (a1 < 0 || a2 < 0 || a1 > NAV[n] || a2 > NAV[n]) continue; }
        const v = b + d[2] + (NAV[n] === 1 ? .5 : 0) + (NAV[c] > NAV[n] ? .6 : 0); if (v < cost[n] - .01) { cost[n] = v; q.push(n); }
      }
    }
    if (cost[s] > 1e8) return null;
    const out = []; let c = s;
    for (let n = 0; n < 120 && c !== e; n++) {
      let bn = -1, bv = cost[c]; const x = c % W, z = c / W | 0;
      for (const d of DIR) { const nx = x + d[0], nz = z + d[1], n2 = nx + nz * W; if (nx < 0 || nz < 0 || nx >= W || nz >= L || !ok(c, n2)) continue; if (d[2] > 1) { const a1 = NAV[x + nz * W], a2 = NAV[nx + z * W]; if (a1 < 0 || a2 < 0 || a1 > NAV[c] || a2 > NAV[c]) continue; } if (cost[n2] < bv) { bv = cost[n2]; bn = n2; } }
      if (bn < 0) break; c = bn; out.push([c % W + .5, (c / W | 0) + .5]);
    }
    return out;
  }
  S.route = route;

  /* ---------------- bots ---------------- */
  function goal(k) {
    const a = k.ai, mine = z => k.team ? L - z : z;
    if (k.ore >= 3 && k.rng === 'bow') { const p = S.pads.find(p => p.team === k.team && p.wep === a.fav); return [p.x, p.z, 'pad']; }
    let best = null, bd = 9; for (const d of S.drops) { const q = Math.hypot(d.x - k.x, d.z - k.z); if (q < bd && (d.t === 'star' || k.ore < 3) && d.y < k.y + 1.5) { bd = q; best = d; } }
    if (best) return [best.x, best.z, 'drop'];
    if (k.hp < 38 && k.hurt < 4) return [k.team ? W - 15 : 15, mine(6), 'rest'];
    const digs = k.job === 'miner' || k.job === 'wild' && a.dig || k.ore > 0;
    if (digs && k.rng === 'bow' && k.ore < 3) {
      let bo = null, b = 1e9; for (const o of S.ore) { if (!o.on && o.back > 2.5) continue; const taken = S.ks.some(m => m !== k && m.team === k.team && !m.dead && m.ai.ore === o && m.human < 0), q = Math.hypot(o.x - k.x, o.z - k.z) + (taken ? 14 : 0) + Math.random() * 4; if (q < b) { b = q; bo = o; } }
      if (bo) { a.ore = bo; return [bo.x, bo.z, 'ore']; }
    }
    a.ore = null;
    if (k.job === 'guard') { if (!a.post || Math.random() < .3) a.post = [rnd(4, W - 4), mine(rnd(11, 21))]; return [...a.post, 'post']; }
    let e = null, b = 1e9; for (const f of foes(k)) { const q = Math.hypot(f.x - k.x, f.z - k.z) * rnd(.7, 1.3); if (q < b) { b = q; e = f; } }
    return e ? [e.x + rnd(-3, 3), e.z + rnd(-3, 3), 'hunt'] : [15, 26, 'mid'];
  }
  function think(k, dt) {
    const a = k.ai, s = k.sk, i = k.in, w = WEP[k.wep], blade = !!w.melee; a.t -= dt; a.sideT -= dt; a.rest -= dt;
    if (a.sideT < 0) { a.side = Math.random() < .5 ? -1 : 1; a.sideT = rnd(.5, 1.4); if (Math.random() < .06) a.dig = !a.dig; }
    let t = a.tgt >= 0 ? S.ks[a.tgt] : null; if (t && (t.dead || t.safe > 1)) { t = null; a.tgt = -1; }
    if (a.t <= 0) {
      a.t = rnd(.35, .6); let b = 1e9, n = -1;
      for (const e of foes(k)) { const d = Math.hypot(e.x - k.x, e.z - k.z), off = Math.abs(wrap(Math.atan2(e.x - k.x, e.z - k.z) - k.yaw)); if (d > 30 || e.safe > 1 || off > 1.35 && d > 5 && k.hurt > 1.5 || !sees(k, e)) continue; const c = d * (e.i === a.tgt ? .7 : 1) + e.hp * .05; if (c < b) { b = c; n = e.i; } }
      if (n !== a.tgt) { a.see = 0; aimOff(k); } a.tgt = n; t = n >= 0 ? S.ks[n] : null;
      /* bots draw a sword when it gets close, and put it away when it doesn't */
      const far = t ? Math.hypot(t.x - k.x, t.z - k.z) : 99, home = k.rng !== 'bow' ? k.rng : k.base; a.up = Math.random() < s.guard;
      if (t ? (k.wep !== 'sword' ? far < 3.2 && Math.random() < .5 : far > (k.base === 'sword' && k.rng === 'bow' ? 11 : 6) && Math.random() < .4) : k.wep !== home) i.swap = true;
      const gl = goal(k); a.goal = gl; a.path = route(k, gl[0], gl[1]); a.pi = 0; if (!a.path && gl[2] === 'post') a.post = null;
    }
    /* legs: along the route, with some sideways dancing in a fight */
    let wx = 0, wz = 0; const gl = a.goal;
    if (a.path && a.pi < a.path.length) { const p = a.path[a.pi]; wx = p[0] - k.x; wz = p[1] - k.z; const d = Math.hypot(wx, wz); if (d < .42) a.pi++; else { wx /= d; wz /= d; } }
    else if (gl) { wx = gl[0] - k.x; wz = gl[1] - k.z; const d = Math.hypot(wx, wz); if (d < (gl[2] === 'ore' ? .5 : .3) || d > 3) wx = wz = 0; else { wx /= d; wz /= d; } }
    let see = false, dist = 0;
    if (t) {
      const dx = t.x - k.x, dz = t.z - k.z; dist = Math.hypot(dx, dz) || 1; a.see += dt; see = true;
      const nx = dx / dist, nz = dz / dist, busy = !(blade && dist < 5) && gl && (gl[2] === 'pad' || gl[2] === 'rest' || gl[2] === 'ore' || gl[2] === 'drop'), keep = Math.min(w.range * .55, 11);
      if (!busy && blade) { const f = dist > 1.5 ? .95 : dist < 1 ? -.4 : 0; wx = wx * (dist > 6 ? .7 : .2) + nx * f - nz * a.side * .3; wz = wz * (dist > 6 ? .7 : .2) + nz * f + nx * a.side * .3; }
      else if (!busy) { const f = dist > keep + 2 ? .7 : dist < keep - 3 ? -.8 : 0; wx = wx * .25 + nx * f - nz * a.side; wz = wz * .25 + nz * f + nx * a.side; }
      else if (gl[2] !== 'ore') { wx += -nz * a.side * .5; wz += nx * a.side * .5; }
      /* don't back or strafe off into a wall for long */
      const l = Math.hypot(wx, wz); if (l > 1) { wx /= l; wz /= l; }
      if (!busy && !free(k.x + wx * .6, k.y, k.z + wz * .6)) { a.side = -a.side; }
    }
    /* eyes and hands */
    let yaw = k.yaw, pitch = 0;
    if (see) {
      const v = w.speed[1], tt = blade ? 0 : dist / v, px = t.x + t.vx * tt * .8, pz = t.z + t.vz * tt * .8; yaw = Math.atan2(px - k.x, pz - k.z) + a.err[0]; pitch = Math.atan2(t.y + .85 - k.y - 1.1, dist) + a.err[1];
      if (blade) { i.draw = k.broke <= 0 && a.see > s.react * .6 && (dist < 3.4 && a.rest <= 0 || a.up && dist < 16); if (dist < 2.1 && k.draw && k.cd <= 0 && a.rest <= 0 && k.ch > w.draw * .8 && Math.abs(wrap(yaw - k.yaw)) < .4) { swing(k, k.ch / w.draw, false); i.draw = false; k.draw = false; a.rest = s.rest * rnd(.4, 1); aimOff(k); } }
      else if (a.see > s.react && a.rest <= 0 && dist < w.range + 6 && k.cd <= 0) i.draw = true;
      const off = Math.abs(wrap(yaw - k.yaw));
      if (!blade && i.draw && k.ch >= w.draw * .95 && off < .09) {
        const d2 = dist, p = [k.x + Math.sin(yaw) * d2, t.y + .85 + Math.tan(a.err[1]) * d2, k.z + Math.cos(yaw) * d2]; shoot(k, p, k.ch / w.draw, t); i.draw = false; k.draw = false; a.rest = s.rest * rnd(.5, 1.5); aimOff(k);
      }
      if (k.star >= 1 && dist < 7 && Math.random() < s.slam * dt * 2.5) i.slam = true;
    } else {
      i.draw = false; if (k.draw) { k.draw = false; k.ch = 0; }
      if (a.last && S.t - a.last.t < 1.2) yaw = Math.atan2(a.last.x - k.x, a.last.z - k.z); else if (Math.hypot(wx, wz) > .1) yaw = Math.atan2(wx, wz);
    }
    k.yaw = wrap(k.yaw + clamp(wrap(yaw - k.yaw), -s.turn * dt, s.turn * dt)); k.pitch += clamp(pitch - k.pitch, -3 * dt, 3 * dt);
    /* near friends: spread out */
    for (const m of S.ks) if (m !== k && m.team === k.team && !m.dead) { const dx = k.x - m.x, dz = k.z - m.z, d = Math.hypot(dx, dz); if (d < 1.6 && d > .01) { wx += dx / d * .4; wz += dz / d * .4; } }
    const sn = Math.sin(k.yaw), c = Math.cos(k.yaw); i.mz = wx * sn + wz * c; i.mx = -wx * c + wz * sn;
    a.stuck += dt; if (a.stuck > .7) { if (Math.hypot(wx, wz) > .5 && Math.hypot(k.x - a.lx, k.z - a.lz) < .35 && !(gl && gl[2] === 'ore' && k.mine > 0)) { i.jump = true; a.side = -a.side; a.t = 0; } a.stuck = 0; a.lx = k.x; a.lz = k.z; }
    if (k.ground && a.path && a.pi < a.path.length && !k.draw) { const p = a.path[a.pi]; if (NAV[Math.floor(p[0]) + Math.floor(p[1]) * W] > k.y + .5 && Math.hypot(p[0] - k.x, p[1] - k.z) < 1.05) i.jump = true; }
  }
  function aimOff(k) { const e = k.sk.err * 1.4; k.ai.err = [rnd(-e, e), rnd(-e, e) * .6]; }

  function finish() { if (S.over) return; S.over = true; S.ev.push({ t: 'end', win: S.score[0] === S.score[1] ? -1 : S.score[0] > S.score[1] ? 0 : 1 }); }

  /* ---------------- one step ---------------- */
  S.step = function (dt) {
    S.t += dt; if (S.over) dt *= .35; else if (!S.extra) {
      const b = Math.ceil(S.left); S.left -= dt; if (S.left < 10.01 && Math.ceil(S.left) !== b && S.left > 0) S.ev.push({ t: 'tick' });
      if (S.left <= 0) { S.left = 0; if (S.score[0] === S.score[1]) { S.extra = true; S.ev.push({ t: 'extra' }); } else finish(); }
    }
    for (const k of S.ks) {
      k.flash = Math.max(0, k.flash - dt); k.hurt += dt;
      if (k.dead) { k.wait -= dt; if (k.wait <= 0 && !S.over) spawn(k); continue; }
      k.cd = Math.max(0, k.cd - dt); k.safe = Math.max(0, k.safe - dt);
      if (S.over) { k.in.mx = k.in.mz = 0; k.in.draw = k.in.fire = k.in.quick = k.in.slam = false; }
      else if (k.human < 0) think(k, dt);
      const i = k.in, w = WEP[k.wep];
      if (k.human >= 0) {
        if (i.quick) k.want = .3; k.want = Math.max(0, k.want - dt);
        if (i.fire) { if (k.cd <= 0) { playerShoot(k, false); } else if (k.cd < .3) k.want2 = .3; }
        k.want2 = Math.max(0, (k.want2 || 0) - dt);
        if (k.cd <= 0 && k.want > 0) { k.want = 0; playerShoot(k, true); } else if (k.cd <= 0 && k.want2 > 0) { k.want2 = 0; playerShoot(k, false); }
        /* slip the camera to the other shoulder when a wall is in the way */
        const rx = -Math.cos(k.yaw), rz = Math.sin(k.yaw), rgt = ray(k.x, k.y + 1.5, k.z, rx, 0, rz, 1), lft = ray(k.x, k.y + 1.5, k.z, -rx, 0, -rz, 1);
        k.shW = rgt < .85 && lft >= .95 ? -1 : lft < .85 || rgt >= .95 && k.shW !== -1 ? 1 : k.shT > 0 ? k.shW : 1; k.shT = k.shW < 0 ? .8 : (k.shT || 0) - dt; if (k.shW > 0 && k.shT > 0) k.shW = -1;
        k.sh += (k.shW - k.sh) * (1 - Math.exp(-dt * 7));
      }
      i.fire = i.quick = false;
      if (i.slam) { slam(k); i.slam = false; } if (i.swap) { swap(k); i.swap = false; }
      if (k.swT > 0) { k.swT -= dt; if (k.swT <= 0) { k.swT = 0; strike(k); } }
      k.broke = Math.max(0, k.broke - dt); k.guardT = (k.guardT || 0) + dt; if (k.guardT > 1.2 && k.broke <= 0) k.guard = Math.min(1, k.guard + dt * .45); else if (k.broke > 0 && k.broke <= dt) k.guard = .5;
      const was = k.draw; k.draw = i.draw && k.leap <= 0 && !k.leaping && !(k.wep === 'sword' && k.broke > 0); if (k.draw && k.cd <= 0) { if (!k.ch) S.ev.push({ t: 'draw', k: k.i }); { const was = k.ch; k.ch = Math.min(9, k.ch + dt); if (was < w.draw && k.ch >= w.draw) S.ev.push({ t: 'full', k: k.i }); } } else if (!k.draw && was) k.ch = 0;
      move(k, dt);
      if (k.hurt > 4 && k.hp < 100) k.hp = Math.min(100, k.hp + 22 * dt);
      /* ore: just stand beside it */
      let o = null; if (k.ore < 3) for (const q of S.ore) if (q.on && Math.hypot(q.x - k.x, q.z - k.z) < 1.35 && Math.abs(q.y - k.y) < 1.6) o = q;
      if (o && !S.over) { k.mine += dt; k.at = o; if ((k.mine % .5) < dt) S.ev.push({ t: 'pick', k: k.i, x: o.x, y: o.y + .5, z: o.z }); if (k.mine >= MINE) { k.mine = 0; k.ore++; k.mined++; o.on = false; o.back = ORE_BACK; S.ev.push({ t: 'ore', k: k.i, x: o.x, y: o.y, z: o.z }); } } else k.mine = 0;
      if (k.ore >= 3) for (const p of S.pads) if (p.team === k.team && p.wep !== k.rng && Math.hypot(p.x - k.x, p.z - k.z) < .95) { k.ore -= 3; k.wep = k.rng = p.wep; k.forged[p.wep] = 1; k.ch = 0; k.cd = .3; if (k.ai) k.ai.fav = pick(['cross', 'cannon', 'staff']); S.ev.push({ t: 'forge', k: k.i, w: p.wep, x: p.x, y: 2, z: p.z }); break; }
      for (const d of S.drops) if (!d.got && d.life < 15.4 && Math.hypot(d.x - k.x, d.z - k.z) < .95 && Math.abs(d.y - k.y - .5) < 1.4 && (d.t === 'star' || k.ore < 3)) { d.got = 1; if (d.t === 'ore') k.ore++; else k.star = Math.min(1, k.star + .34); S.ev.push({ t: 'got', k: k.i, what: d.t, x: d.x, y: d.y, z: d.z }); }
    }
    /* knights don't stand inside each other */
    for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) { const p = S.ks[a], q = S.ks[b]; if (p.dead || q.dead || Math.abs(p.y - q.y) > 1.3) continue; const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d < .78 && d > .001) { const m = (.78 - d) / 2, ux = dx / d * m, uz = dz / d * m; if (free(p.x - ux, p.y, p.z - uz)) { p.x -= ux; p.z -= uz; } if (free(q.x + ux, q.y, q.z + uz)) { q.x += ux; q.z += uz; } } }
    for (const o of S.ore) if (!o.on) { o.back -= dt; if (o.back <= 0) { o.on = true; S.ev.push({ t: 'orup', x: o.x, y: o.y, z: o.z }); } }
    for (const d of S.drops) { d.life -= dt; d.vy -= 16 * dt; const nx = d.x + d.vx * dt, nz = d.z + d.vz * dt; if (!sol(nx, d.y, nz)) { d.x = nx; d.z = nz; } else d.vx = d.vz = 0; const ny = d.y + d.vy * dt; if (sol(d.x, ny - .25, d.z) || ny < .3) { d.vy = d.vy < -3 ? -d.vy * .35 : 0; d.vx *= .6; d.vz *= .6; } else d.y = ny; }
    S.drops = S.drops.filter(d => !d.got && d.life > 0);
    for (const s of S.shots) fly(s, dt);
    S.shots = S.shots.filter(s => s.life > 0);
    if (S.loose > 0) { S.loose -= dt; if (S.loose <= 0) { S.loose = 0; collapse(); } }
  };
  function fly(s, dt) {
    s.life -= dt; if (s.life <= 0) { if (s.w === 'staff') S.ev.push({ t: 'fizz', x: s.x, y: s.y, z: s.z }); return; }
    s.vy -= s.g * dt;
    if (s.w === 'staff') { /* rune sparks bend round corners towards their target */
      let e = s.foe >= 0 ? S.ks[s.foe] : null; if (e && (e.dead || e.safe > 0)) e = null;
      if (e && s.life < 2.05) { const dx = e.x - s.x, dy = e.y + .9 - s.y, dz = e.z - s.z, d = Math.hypot(dx, dy, dz) || 1, v = Math.hypot(s.vx, s.vy, s.vz), a = Math.min(1, WEP.staff.home * dt); s.vx += (dx / d * v - s.vx) * a; s.vy += (dy / d * v - s.vy) * a; s.vz += (dz / d * v - s.vz) * a; const n = v / (Math.hypot(s.vx, s.vy, s.vz) || 1); s.vx *= n; s.vy *= n; s.vz *= n; }
    }
    const v = Math.hypot(s.vx, s.vy, s.vz), n = Math.max(1, Math.ceil(v * dt / .3)), h = dt / n;
    for (let i = 0; i < n; i++) {
      s.x += s.vx * h; s.y += s.vy * h; s.z += s.vz * h;
      for (const e of S.ks) if (e.team !== s.team && !e.dead && s.y > e.y - .05 && s.y < e.y + 1.62 && Math.hypot(e.x - s.x, e.z - s.z) < .52) {
        s.life = 0; if (s.w === 'cannon') boom(s.x, s.y, s.z, WEP.cannon.boom, s.dmg, WEP.cannon.wall, s.k, 'cannon'); else { const bonk = s.w !== 'staff' && S.ks[s.k].human >= 0 && s.y > e.y + 1.02; hurt(e, s.dmg * (bonk ? BONK : 1), s.k, s.x - s.vx * .1, s.z - s.vz * .1, s.w, bonk, s.perfect); } return;
      }
      if (sol(s.x, s.y, s.z)) {
        s.life = 0; const bx = Math.floor(s.x), by = Math.floor(s.y), bz = Math.floor(s.z), b = M.get(bx, by, bz);
        if (s.w === 'cannon') return boom(s.x - s.vx * h, s.y - s.vy * h, s.z - s.vz * h, WEP.cannon.boom, s.dmg, WEP.cannon.wall, s.k, 'cannon');
        if (by > 1) chip(bx, by, bz, s.dmg * .4, s.k);
        S.ev.push({ t: 'stick', x: s.x - s.vx * h * .5, y: s.y - s.vy * h * .5, z: s.z - s.vz * h * .5, vx: s.vx, vy: s.vy, vz: s.vz, w: s.w, b }); return;
      }
    }
  }
  S.hurt = hurt; S.boom = boom; S.chip = chip;
  return S;
}
Object.assign(SS, { Sim, SWEET, WEP, MINE, ROUND, HATS, wrap, clamp });
if (typeof module !== 'undefined') module.exports = SS;
})(typeof globalThis !== 'undefined' ? globalThis : window);
