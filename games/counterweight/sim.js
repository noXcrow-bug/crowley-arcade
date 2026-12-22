/* Counterweight: the physics. No drawing in here, so it can be tested on its own.
   Units: metres and seconds. Everything happens on one flat plane (x along the field, y up). */

export const DT = 1 / 60, EARTH = 9.81, WORLDS = { Earth: 9.81, Moon: 1.62, Jupiter: 24.8 };
const rad = d => d * Math.PI / 180, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/* rho: weight per square metre; hold: the shove it ignores; hp: how much shove breaks it; keep: speed a stone keeps after smashing it; burns: seconds it lasts alight */
export const MATS = {
  stone:  { rho: .7,  fr: .8, hold: 12, hp: 40, keep: .5 },
  drum:   { rho: .8,  fr: .8, hold: 15, hp: 52, keep: .45 },
  wood:   { rho: .28, fr: .7, hold: 8,  hp: 20, keep: .75, burns: 5 },
  hay:    { rho: .12, fr: .9, hold: 4,  hp: 9,  keep: .85, burns: 2.6 },
  roof:   { rho: .12, fr: .7, hold: 4,  hp: 5,  keep: .8,  burns: 3.5 },
  powder: { rho: .3,  fr: .7, hold: 7,  hp: 8,  keep: .8,  burns: .7 }
};

/* ---- engines. Each turns its power setting into launch speed its own way.
   Falling weights, pulled ropes and powder store energy in step with the setting, so speed grows with its square root.
   Twisted rope and bent bows are springs, so speed grows with the setting itself. */
export const ENGINES = {
  rope:      { name: 'Rope-pull trebuchet', power: 'Rope pullers', unit: '',        p: [4, 20, 1],  a: [15, 75], start: [45, 9],  speed: p => 5.6 * Math.sqrt(p), size: .72, r: .42, m: .8 },
  ballista:  { name: 'Ballista',            power: 'Crank turns',  unit: '',        p: [3, 10, .5], a: [-5, 45], start: [10, 6],  speed: p => 4.6 * p, r: .3, m: .75, bolts: true },
  mangonel:  { name: 'Mangonel',            power: 'Rope twists',  unit: '',        p: [3, 10, .5], a: [25, 65], start: [40, 6],  speed: p => 3.3 * p, r: .5, m: 1 },
  treb:      { name: 'Counterweight trebuchet', power: 'Counterweight', unit: ' t', p: [1, 8, .1],  a: [15, 75], start: [45, 2],  speed: p => 12.37 * Math.sqrt(p), size: 1, r: .6, m: 1.2 },
  couillard: { name: 'Couillard',           power: 'Two weights',  unit: ' t each', p: [.5, 4, .1], a: [15, 75], start: [45, 1.5], speed: p => 17 * Math.sqrt(p), size: .88, r: .48, m: .9, twice: true },
  bombard:   { name: 'Bombard',             power: 'Powder',       unit: ' bags',   p: [1, 8, .5],  a: [0, 45],  start: [20, 3],  speed: p => 15.5 * Math.sqrt(p), r: .5, m: 2.1, gun: true },
  wolf:      { name: 'War Wolf',            power: 'Counterweight', unit: ' t',     p: [2, 20, .5], a: [20, 70], start: [45, 8],  speed: p => 7.9 * Math.sqrt(p), size: 1.45, r: .95, m: 3.6 }
};
/* heavy: launch weight next to a round stone. Heavier leaves slower. */
export const AMMO = {
  stone:   { name: 'Round stone', does: 'A dependable heavy hit', heavy: 1 },
  bolt:    { name: 'Iron bolt', does: 'Flies flat and punches through', heavy: 1 },
  gravel:  { name: 'Gravel sack', does: 'Bursts into a spray that clears wall tops', heavy: 1.1 },
  fire:    { name: 'Fire pot', does: 'Sets wood and hay alight, fizzles on stone', heavy: .8 },
  tar:     { name: 'Tar barrel', does: 'Sticks to anything, then burns wildly if fire follows', heavy: 1 },
  chain:   { name: 'Chain shot', does: 'Two balls that wrap and pull down thin towers', heavy: 1.3 },
  bees:    { name: 'Beehive', does: 'Defenders near the landing spot run for it, walls or not', heavy: .7 },
  cheese:  { name: 'Cheese wheel', does: 'Lands, then keeps rolling along the ground', heavy: 1.2 },
  pumpkin: { name: 'Pumpkin', does: 'Pure splatter. Barely scratches the paint', heavy: .8 },
  crate:   { name: 'Mystery crate', does: 'Could be an anvil. Could be a rubber chicken', heavy: 1 }
};
export const allowed = (eng, ammo) => eng === 'ballista' ? ammo === 'bolt' || ammo === 'fire' : eng === 'bombard' ? ['stone', 'gravel', 'chain', 'pumpkin'].includes(ammo) : ammo !== 'bolt';
export const plain = eng => ENGINES[eng].bolts ? 'bolt' : 'stone';

export const TREB = { axle: 5, long: 6.5, short: 2.1, sling: 3.4, rest: 220, let: 100 };
export function release(eng, angle) {
  const E = ENGINES[eng], a = rad(angle), b = a + Math.PI / 2;
  if (E.bolts) return { x: 1.8 * Math.cos(a), y: 2.5 + 1.8 * Math.sin(a) };
  if (E.gun) return { x: 3 * Math.cos(a), y: 1.7 + 3 * Math.sin(a) };
  if (!E.size) return { x: 4.7 * Math.cos(b), y: 1.4 + 4.7 * Math.sin(b) };
  const l = rad(TREB.let); return { x: E.size * (TREB.long * Math.cos(l) + TREB.sling * Math.cos(b)), y: E.size * (TREB.axle + TREB.long * Math.sin(l) + TREB.sling * Math.sin(b)) };
}
export const speed = (eng, p, ammo = 'stone') => ENGINES[eng].speed(p) / Math.sqrt(AMMO[ammo].heavy);
/* where a shot goes if nothing is in the way */
export function arc(eng, angle, power, ammo = 'stone', wind = 0, g = EARTH) {
  const p = release(eng, angle), v = speed(eng, power, ammo), out = [{ x: p.x, y: p.y }], r = ENGINES[eng].r;
  let vx = v * Math.cos(rad(angle)), vy = v * Math.sin(rad(angle)), { x, y } = p;
  for (let i = 0; i < 2400 && y > r && x < 400; i++) { vx += wind * DT; vy -= g * DT; x += vx * DT; y += vy * DT; out.push({ x, y }); }
  return out;
}

export const MAN = { w: .9, h: 2.1 };
/* tough: how hard they are to knock out */
export const FOES = {
  guard: { name: 'Guard', tough: 1 }, archer: { name: 'Archer', tough: .9 }, shield: { name: 'Shield bearer', tough: 1.7 }, mason: { name: 'Mason', tough: 1 },
  warden: { name: 'Fire warden', tough: 1 }, rival: { name: 'Rival engineer', tough: 1.1 }, baron: { name: 'The Baron', tough: 2.2 }
};
const FLOOR = 0x0001ffff, SOLID = 0x0001ffff;

export class Siege {
  /* castle: { at, parts: [material, x, y bottom, width, height], guards: [x, y, kind] } */
  constructor(R, castle, opt = {}) {
    this.R = R; this.castle = castle; this.on = opt.on || {}; this.tough = opt.tough || 1; this.g = opt.g || EARTH; this.wind = 0; this.rand = opt.rand || Math.random;
    const w = this.world = new R.World({ x: 0, y: -EARTH }); w.timestep = DT; w.numSolverIterations = 10; this.q = new R.EventQueue(true);
    this.items = new Set(); this.by = new Map(); this.ball = null; this.balls = []; this.queue = []; this.calm = 0; this.live = false; this.shot = 0; this.t = 0; this.rubble = 0; this.rivalAim = 0;
    w.createCollider(R.ColliderDesc.cuboid(500, 5).setTranslation(0, -5).setFriction(.9).setCollisionGroups(FLOOR), w.createRigidBody(R.RigidBodyDesc.fixed()));
    this.plan = castle.parts.map(([m, x, y, bw, bh]) => { const s = { m, x: castle.at + x, y: y + bh / 2, w: bw, h: bh }; s.t = this.block(m, s.x, s.y, bw, bh); return s; });
    this.guards = castle.guards.map(([x, y, kind]) => this.guard(castle.at + x, y, kind || 'guard'));
    for (let i = 0; i < 150; i++) this.step();
    for (const t of this.items) { t.body.sleep(); this.mark(t); this.mark(t); }
    for (const g of this.guards) { const p = g.body.translation(); g.home = p.y; g.homeX = p.x; g.homeR = g.body.rotation(); }
    w.gravity = { x: 0, y: -this.g }; this.live = true;
  }
  put(t, desc, col) {
    t.body = this.world.createRigidBody(desc);
    t.col = this.world.createCollider(col.setActiveEvents(this.R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(60).setCollisionGroups(SOLID), t.body);
    this.by.set(t.col.handle, t); this.items.add(t); this.mark(t); this.mark(t); return t;
  }
  /* remember this step and the last one, so drawing can glide between them */
  mark(t) { const p = t.body.translation(); t.x0 = t.x ?? p.x; t.y0 = t.y ?? p.y; t.r0 = t.r ?? t.body.rotation(); t.x = p.x; t.y = p.y; t.r = t.body.rotation(); }
  block(mat, x, y, w, h, o = {}) {
    const R = this.R, M = MATS[mat], c = mat === 'roof' && !o.bit
      ? R.ColliderDesc.convexHull(new Float32Array([-w / 2, -h / 2, w / 2, -h / 2, 0, h / 2])) : R.ColliderDesc.cuboid(w / 2, h / 2);
    const d = R.RigidBodyDesc.dynamic().setTranslation(x, y).setRotation(o.r || 0).setAngularDamping(.4);
    return this.put({ kind: 'block', mat, w, h, hp: M.hp * clamp(Math.min(w, h), .6, 1.5), bit: !!o.bit, burn: 0, tar: !!o.tar }, d, c.setDensity(M.rho).setFriction(M.fr).setRestitution(.05));
  }
  guard(x, y, who) {
    const R = this.R, k = who === 'baron' ? 1.25 : 1;
    return this.put({ kind: 'guard', who, w: MAN.w * k, h: MAN.h * k, k, ko: false, tilt: 0, heat: 0, home: y }, R.RigidBodyDesc.dynamic().setTranslation(x, y + MAN.h * k / 2).setAngularDamping(.6),
      R.ColliderDesc.cuboid(MAN.w * k / 2, MAN.h * k / 2).setDensity(.28).setFriction(.8).setRestitution(.1));
  }
  /* ---- shooting */
  fire(eng, angle, power, ammo = 'stone') {
    const E = ENGINES[eng]; this.shot++; this.balls = []; this.queue = []; this.calm = 0; this.t = 0;
    if (ammo === 'crate') { ammo = ['anvil', 'chicken', 'cheese', 'bees', 'fire', 'gravel'][this.rand() * 6 | 0]; this.surprise = ammo; } else this.surprise = null;
    const v = speed(eng, power, AMMO[ammo] ? ammo : 'stone'); this.launch(eng, angle, v, ammo, E.twice ? .8 : 1);
    if (E.twice) this.queue.push({ t: .85, go: () => this.launch(eng, angle, v, ammo, .8) });
    return this.ball = this.balls[0];
  }
  launch(eng, angle, v, ammo, share) {
    const R = this.R, E = ENGINES[eng], p = release(eng, angle), a = rad(angle), vx = v * Math.cos(a), vy = v * Math.sin(a);
    const shot = (o, dx = 0, dy = 0, kx = 0, ky = 0, spin = -3) => { const d = R.RigidBodyDesc.dynamic().setTranslation(p.x + dx, p.y + dy).setLinvel(vx + kx, vy + ky).setAngvel(spin).setCcdEnabled(true); if (o.long) d.setRotation(a);
      const c = o.long ? R.ColliderDesc.cuboid(o.long / 2, .12) : o.box ? R.ColliderDesc.cuboid(o.r, o.r * .8) : R.ColliderDesc.ball(o.r);
      const t = this.put({ kind: 'ball', ammo, look: ammo, size: o.r, w: o.r * 2, h: o.r * 2, landed: false, vx: vx + kx, vy: vy + ky, born: this.t, ...o.more }, d, c.setMass(o.m).setFriction(o.fr ?? .7).setRestitution(o.b ?? .15)); t.col.setContactForceEventThreshold(0); this.balls.push(t); return t; };
    if (ammo === 'gravel') for (let i = 0; i < 9; i++) shot({ r: .2 + this.rand() * .1, m: .2 }, (this.rand() - .5) * .8, (this.rand() - .5) * .8, (this.rand() - .5) * v * .12, (this.rand() - .5) * v * .12);
    else if (ammo === 'bolt') shot({ long: 2, r: .3, m: E.m }, 0, 0, 0, 0, 0);
    else if (ammo === 'chain') { const A = shot({ r: .42, m: E.m * .62 }, 0, .9, 0, 2.2), B = shot({ r: .42, m: E.m * .62, more: { mate: A } }, 0, -.9, 0, -2.2); this.world.createImpulseJoint(R.JointData.rope(3, { x: 0, y: 0 }, { x: 0, y: 0 }), A.body, B.body, true); }
    else if (ammo === 'cheese') shot({ r: .8, m: E.m * 1.3, fr: 1, b: .05, more: { roll: 3.5 } }, 0, 0, 0, 0, -8);
    else if (ammo === 'anvil') shot({ r: .6, box: true, m: 5 });
    else if (ammo === 'chicken') shot({ r: .5, m: .7, b: .92 });
    else if (['fire', 'tar', 'bees', 'pumpkin'].includes(ammo)) shot({ r: .5, m: .6, more: { pops: true } });
    else shot({ r: E.r * (share < 1 ? .95 : 1), m: E.m * (share < 1 ? .9 : 1) });
  }
  drop(t) { if (t.gone) return; this.by.delete(t.col.handle); this.items.delete(t); this.world.removeRigidBody(t.body); t.gone = true; if (this.on.gone) this.on.gone(t); }
  near(x, y, r, fn) { for (const t of [...this.items]) { const dx = Math.max(0, Math.abs(t.x - x) - t.w / 2), dy = Math.max(0, Math.abs(t.y - y) - t.h / 2), d = Math.hypot(dx, dy); if (d < r) fn(t, d); } }
  light(t) { if (t.kind === 'block' && MATS[t.mat].burns && !t.burn) t.burn = MATS[t.mat].burns * (t.tar ? .5 : 1) * (t.bit ? .6 : 1) * (.85 + this.rand() * .3); }
  burst(b) {
    const { x, y } = b, k = b.ammo; this.drop(b); if (this.on.burst) this.on.burst(k, x, y);
    if (k === 'fire') this.near(x, y, 1.5, t => this.light(t));
    if (k === 'tar') this.near(x, y, 2.6, t => { if (t.kind === 'block') { t.tar = true; if (this.on.tar) this.on.tar(t); } });
    if (k === 'pumpkin') this.near(x, y, .8, t => { if (t.kind === 'guard' && t.who !== 'baron') this.knock(t, 'pumpkin'); });
    if (k === 'bees') { const l = []; this.near(x, y, 4.5, (t, d) => { if (t.kind === 'guard' && !t.ko && t.who !== 'baron') l.push([d, t]); }); l.sort((p, q) => p[0] - q[0]).slice(0, 2).forEach(e => this.knock(e[1], 'bees')); }
  }
  boom(x, y) {
    if (this.on.burst) this.on.burst('boom', x, y);
    this.near(x, y, 6, (t, d) => { const f = 1 - d / 6, dx = t.x - x, dy = t.y - y + .6, l = Math.hypot(dx, dy) || 1, m = t.body.mass(); t.body.applyImpulse({ x: dx / l * f * 15 * Math.min(m, 2.5), y: dy / l * f * 15 * Math.min(m, 2.5) }, true);
      if (t.kind === 'guard' && d < 3) this.knock(t, 'blast'); if (t.kind === 'block') { t.hp -= 45 * f; if (d < 2.5) this.light(t); if (t.hp <= 0) this.later.push(t); } });
  }
  smash(b, push) {
    if (b.gone) return; const p = b.body.translation(), r = b.body.rotation(), v = b.body.linvel(), c = Math.cos(r), s = Math.sin(r), ash = b.burn < 0;
    this.rubble++; if (this.on.smash) this.on.smash(b, p);
    const bits = [];
    if (b.mat !== 'powder' && !ash && b.w * b.h >= .55) {
      const long = b.w > b.h, L = long ? b.w : b.h, S = long ? b.h : b.w, n = clamp(Math.round(L / Math.max(.8, S)), 2, 5), m = S > 1.2 ? 2 : 1, q = b.mat === 'roof' ? .55 : .94;
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const l = ((i + .5) / n - .5) * L, k = ((j + .5) / m - .5) * S * (b.mat === 'roof' ? .5 : 1), w = L / n * q, h = S / m * q; bits.push(long ? [l, k, w, h] : [k, l, h, w]); }
    }
    this.drop(b);
    for (const [x, y, w, h] of bits) {
      const t = this.block(b.mat, p.x + x * c - y * s, p.y + x * s + y * c, w, h, { r, bit: true, tar: b.tar }); if (b.burn) t.burn = b.burn * .8;
      t.body.setLinvel({ x: v.x + push.x * (.15 + this.rand() * .2), y: v.y + push.y * .15 + this.rand() * 2 }, true); t.body.setAngvel((this.rand() - .5) * 6, true);
    }
    if (b.mat === 'powder') this.boom(p.x, p.y);
    const loose = [...this.items].filter(t => t.bit); for (let i = 0; i < loose.length - 80; i++) this.drop(loose[i]);
  }
  fallen(g) { return Math.abs(Math.sin((g.r - g.homeR) / 2)) > .13 || Math.hypot(g.x - g.homeX, g.y - g.home) > .4; }
  knock(g, how) { if (g.ko || !this.live) return; g.ko = true; if (this.on.ko) this.on.ko(g, how); }
  /* ---- fire: eats wood, jumps to wood nearby, and makes guards hop off */
  flames() {
    const hot = []; for (const t of this.items) if (t.burn > 0) hot.push(t); this.hot = hot.length; if (!hot.length) return;
    const buckets = this.guards.filter(g => g.who === 'warden' && !g.ko);
    for (const t of hot) {
      t.burn -= DT; const out = buckets.find(g => Math.hypot(g.x - t.x, g.y - t.y) < 6); if (out && this.rand() < DT * .9) { t.burn = 0; t.wet = 2; if (this.on.douse) this.on.douse(out, t); continue; }
      if (this.rand() < DT * (t.tar ? 4 : 1.1)) { const l = []; this.near(t.x, t.y, Math.max(t.w, t.h) / 2 + .35, n => { if (n !== t && n.kind === 'block' && !n.burn) l.push(n); }); if (l.length) this.light(l[this.rand() * l.length | 0]); }
      if (t.burn <= 0) { t.burn = -1; this.later.push(t); }
    }
    for (const g of this.guards) if (!g.ko) { const by = hot.some(t => Math.abs(t.x - g.x) < t.w / 2 + .7 && Math.abs(t.y - g.y) < t.h / 2 + g.h / 2 + .4); g.heat = by ? g.heat + DT : Math.max(0, g.heat - DT); if (g.heat > (g.who === 'baron' ? 4 : 1.6) * this.tough) this.knock(g, 'hot feet'); }
  }
  step() {
    this.later = []; this.t += DT;
    for (const q of [...this.queue]) if (this.t >= q.t) { this.queue.splice(this.queue.indexOf(q), 1); q.go(); }
    for (const B of this.balls) if (!B.gone) { const v = B.body.linvel(); if (!B.landed && this.wind) { v.x += this.wind * DT; B.body.setLinvel(v, true); }
      if (B.ammo === 'bolt' && !B.landed) { B.body.setRotation(Math.atan2(v.y, v.x), true); B.body.setAngvel(0, true); }
      if (B.roll > 0 && B.landed && B.y < B.size + .3) { B.roll -= DT; if (v.x < 9) B.body.setLinvel({ x: v.x + 14 * DT, y: v.y }, true); }
      B.vx = v.x; B.vy = v.y; }
    this.world.step(this.q);
    const broke = new Map(), pops = new Set(); let hard = 0;
    this.q.drainContactForceEvents(e => {
      const a = this.by.get(e.collider1()), b = this.by.get(e.collider2()), J = e.totalForceMagnitude() * DT;
      for (const [B, o] of [[a, b], [b, a]]) if (B?.kind === 'ball' && !B.landed && !(o?.kind === 'ball')) { B.landed = true; if (!B.mate && this.on.land && (B.ammo !== 'gravel' || !this.balls.some(q => q !== B && q.landed))) this.on.land(B.x, B.y, o, B); if (B.pops) pops.add(B); }
      if (!this.live) return; hard = Math.max(hard, J);
      for (const [t, o] of [[a, b], [b, a]]) {
        if (!t) continue; const shot = o?.kind === 'ball' && !o.pops;
        if (t.kind === 'guard') { const F = FOES[t.who], quick = shot && Math.hypot(o.vx, o.vy) > 8;
          /* a shield stops anything flying in flat from the front, as long as its owner keeps his feet */
          if (t.who === 'shield' && shot && o.vx > 0 && Math.abs(o.vy) < o.vx * 1.05 && Math.abs(t.r) < .2) { t.body.setLinvel({ x: 0, y: 0 }, true); t.body.setAngvel(0, true); if (this.on.clang) this.on.clang(t); continue; }
          /* any knock counts: a shot, flying rubble, or a wall leaning on them. Only the floor shaking under their feet is forgiven. */
          const floor = !o || o.kind === 'block' && !o.bit && o.y < t.y - t.h * .4, loose = o?.kind === 'ball' || o?.bit;
          if (J > (floor ? 9 * this.tough * F.tough : loose ? .4 : 1.5) || quick) this.knock(t, shot ? 'shot' : 'rubble'); }
        else if (t.kind === 'block') { const M = MATS[t.mat]; if (J > M.hold) { t.hp -= (J - M.hold) * (shot ? 1.35 : 1); if (t.hp <= 0) broke.set(t, o); } }
      }
    });
    if (hard > 4 && this.on.thud) this.on.thud(hard);
    for (const [t, o] of broke) { const hit = o && o.kind === 'ball' && !o.gone; this.smash(t, hit ? { x: o.vx, y: o.vy } : { x: 0, y: 0 }); if (hit) { const k = o.ammo === 'bolt' && t.mat !== 'stone' && t.mat !== 'drum' ? .9 : MATS[t.mat].keep; o.body.setLinvel({ x: o.vx * k, y: o.vy * k }, true); } }
    for (const B of pops) if (!B.gone) this.burst(B);
    if (this.live) this.flames(); for (const t of this.later) this.smash(t, { x: 0, y: 0 });
    let moving = 0;
    for (const t of this.items) {
      this.mark(t);
      /* standing means upright and where they were posted. Anything else is out, even if they have come to rest. */
      if (t.kind === 'guard' && !t.ko && this.live) { t.tilt = this.fallen(t) ? t.tilt + DT : 0; if (t.tilt > .1) this.knock(t, 'fell'); }
      if (t.body.isSleeping()) continue;
      const v = t.body.linvel(), s = Math.hypot(v.x, v.y); if (s > .25 && Math.abs(t.x) < 300) moving++;
    }
    this.calm = moving || this.hot || this.queue.length ? 0 : this.calm + DT;
  }
  /* ---- the defenders' turn. Returns who shoots back and whether they hit; a mason puts one block back. */
  answer(kind = 1) {
    const out = []; this.rivalAim = Math.min(.65, this.rivalAim + .15 * kind); for (const g of this.guards) { if (g.ko) continue;
      if (g.who === 'archer') out.push({ g, what: 'arrow', hit: this.rand() < .3 * kind, hurt: 1 });
      if (g.who === 'rival') { out.push({ g, what: 'rock', hit: this.rand() < this.rivalAim, hurt: 3 }); }
      if (g.who === 'mason') { const s = this.plan.find(s => s.t.gone && s.m !== 'powder' && ![...this.items].some(t => Math.abs(t.x - s.x) < (t.w + s.w) / 2 - .06 && Math.abs(t.y - s.y) < (t.h + s.h) / 2 - .06)
          && (s.y - s.h / 2 < .05 || [...this.items].some(t => Math.abs(t.y + t.h / 2 - (s.y - s.h / 2)) < .15 && Math.abs(t.x - s.x) < t.w / 2 && Math.abs(Math.sin(t.r)) < .1)));
        if (s) { s.t = this.block(s.m, s.x, s.y + .02, s.w, s.h); out.push({ g, what: 'mend', t: s.t }); } } }
    return out;
  }
  get left() { return this.guards.filter(g => !g.ko).length; }
  get done() { return this.balls.length && !this.queue.length && this.balls.every(b => b.landed || b.gone || Math.abs(b.x) > 320) && (this.calm > .5 || this.t > (this.hot ? 24 : 13)); }
}
