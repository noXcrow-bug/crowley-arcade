/* What-If Lab: Shoot Through Stuff physics. No drawing in here.
   Three things slow a shot down inside a material:
     push it aside   1/2 x density x Cd x area x speed^2   (matters most when fast)
     stickiness      6 pi x viscosity x radius x speed     (matters most when slow)
     tear it         strength x area                       (jelly, snow and sand have to be ripped open)
   Densities are real, in tonnes per cubic metre. Units match sim.js. */
import { Tank, TOWN } from './sim.js';
export const STUFF = {
  none:    { name: 'Nothing',  rho: 0,    mu: 0,   tear: 0 },
  water:   { name: 'Water',    rho: 1,    mu: .001, tear: 0, wet: 1 },
  honey:   { name: 'Honey',    rho: 1.42, mu: 1.5, tear: 0, wet: 1 },
  jelly:   { name: 'Jelly',    rho: 1.03, mu: .3,  tear: 520 },
  snow:    { name: 'Snow',     rho: .3,   mu: .1,  tear: 210 },
  sand:    { name: 'Sand',     rho: 1.6,  mu: .5,  tear: 2900 },
  oobleck: { name: 'Oobleck',  rho: 1.35, mu: 6,   tear: 0, wet: 1, hard: 9500 }
};
export const AMMO = {
  ball:    { name: 'Cannonball',  r: .8,  rho: 7.87, cd: .47, kick: 1 },
  bullet:  { name: 'Lead bullet', r: .32, rho: 11.3, cd: .3,  kick: 1.45 },
  melon:   { name: 'Watermelon',  r: 1,   rho: .95,  cd: .47, kick: 1 },
  duck:    { name: 'Rubber duck', r: 1,   rho: .16,  cd: .6,  kick: 1 },
  piano:   { name: 'Piano',       r: 1.2, rho: .55,  cd: 1.05, kick: .85 },
  feather: { name: 'Feather',     r: .7,  rho: .0025, cd: 1.1, kick: 1 }
};
export const PLACES = { earth: { name: 'Earth', g: 9.81, rho: .0012 }, moon: { name: 'Moon', g: 1.62, rho: 0 }, sea: { name: 'Underwater', g: 9.81, rho: 1 } };
export const SLOTS = [-25, -11, 3], LEN = 10, TALL = 12, HALF = 7, GUN = { x: -40.5, y: TOWN + 2.6 }, TX = 26;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export class Range extends Tank {
  constructor(R) { super(R, true); this.slabs = ['water', 'none', 'none']; this.place = 'earth'; }
  go(place) { this.place = place; this.setGravity(PLACES[place].g); this.floaty(); }
  setSlab(i, k) { this.slabs[i] = k; for (const t of this.things) if (t.stuck && t.slab === i) { t.stuck = false; t.body.setBodyType(this.R.RigidBodyType.Dynamic, true); } }
  inside(x, y, z) { if (Math.abs(z) > HALF || y > TOWN + TALL || y < TOWN - .2) return -1; for (let i = 0; i < 3; i++) if (Math.abs(x - SLOTS[i]) < LEN / 2 && this.slabs[i] !== 'none') return i; return -1; }
  muzzle(pitch, yaw) { const c = Math.cos(pitch), d = { x: c * Math.cos(yaw), y: Math.sin(pitch), z: c * Math.sin(yaw) }; return { d, x: GUN.x + d.x * 5, y: GUN.y + d.y * 5, z: d.z * 5 }; }
  fire(kind, pitch, yaw, speed) {
    const R = this.R, A = AMMO[kind], m = this.muzzle(pitch, yaw), v = speed * A.kick, vol = 4.19 * A.r ** 3, mass = vol * A.rho;
    const D = R.RigidBodyDesc.dynamic().setTranslation(m.x, m.y, m.z).setLinvel(m.d.x * v, m.d.y * v, m.d.z * v).setCcdEnabled(true).setAngularDamping(.4);
    const body = this.world.createRigidBody(D), col = this.world.createCollider(R.ColliderDesc.ball(A.r).setMass(Math.max(.002, mass)).setRestitution(kind === 'duck' ? .5 : .12).setFriction(.7).setCollisionGroups(0x0004fff9), body);
    const t = { kind, body, col, r: A.r, m: mass, vol, hy: A.r, born: this.time, reach: A.r + .55, wreck: kind !== 'feather' && kind !== 'duck', x0: m.x, v0: v, slab: -1, passed: new Set(), log: [], path: [], deep: 0, far: m.x };
    this.byCol.set(col.handle, t); this.things.add(t); return t;
  }
  /* slow one shot down over dt, given what it is in; returns the new speed */
  slow(t, v, M, dt) {
    const A = AMMO[t.kind], area = Math.PI * t.r * t.r, k = .5 * M.rho * A.cd * area / t.m, s = 6 * Math.PI * M.mu * t.r / t.m;
    v = v / (1 + dt * (k * v + s)); let tear = M.tear; if (M.hard) tear = M.hard * clamp((v - 5) / 9, 0, 1);
    return Math.max(0, v - tear * area / t.m * dt);
  }
  step(dt) {
    const air = { rho: PLACES[this.place].rho, mu: 0, tear: 0 };
    for (const t of this.things) {
      if (t.stuck || t.tnt) continue; const p = t.body.translation(), v = t.body.linvel(); let sp = Math.hypot(v.x, v.y, v.z); if (sp < 1e-4) sp = 1e-4; const s0 = sp, N = 5, h = dt / N, ux = v.x / sp, uy = v.y / sp, uz = v.z / sp; let x = p.x, y = p.y, z = p.z, cur = -1, f = 1;
      for (let i = 0; i < N; i++) { cur = this.inside(x, y, z); /* a floater stays in until its underside clears the surface */ if (cur < 0 && t.slab >= 0 && STUFF[this.slabs[t.slab]].wet && y - t.r < TOWN + TALL && Math.abs(x - SLOTS[t.slab]) < LEN / 2 && Math.abs(z) < HALF) cur = t.slab;
        f = cur >= 0 && STUFF[this.slabs[cur]].wet ? clamp((TOWN + TALL - y + t.r) / (2 * t.r), 0, 1) : 1; const M = cur < 0 ? air : STUFF[this.slabs[cur]];
        if (cur !== t.slab) { if (cur >= 0) { t.entry = { x, y, z, v: sp }; t.passed.add(cur); if (this.on.enter && sp > 4) this.on.enter(t, cur, x, y, z, sp); } else if (this.on.exit && sp > 4) this.on.exit(t, t.slab, x, y, z, sp); t.slab = cur; }
        sp = f < 1 ? this.slow(t, sp, { ...M, rho: M.rho * f, mu: M.mu * f }, h) * Math.exp(-2.5 * h) : this.slow(t, sp, M, h); if (cur >= 0) { t.deep += sp * h; } x += ux * sp * h; y += uy * sp * h; z += uz * sp * h; }
      const M = cur < 0 ? air : STUFF[this.slabs[cur]], k = sp / s0; let bounce = 1;
      if (M.hard && t.entry && t.entry.v > 14 && sp < 8 && !t.bounced) { t.bounced = true; if (this.on.thunk) this.on.thunk(t, cur); bounce = -.35; }
      if (k < .9999 || bounce < 0) t.body.setLinvel({ x: v.x * k * bounce, y: v.y * k, z: v.z * k }, true);
      if (M.tear && sp < 1.6) { t.stuck = true; t.body.setBodyType(this.R.RigidBodyType.Fixed, true); if (this.on.stuck) this.on.stuck(t, cur); continue; }
      t.body.setGravityScale(M.tear ? 0 : clamp(1 - M.rho * f * t.vol / t.m, -6, 1), true); t.sp = sp; t.far = Math.max(t.far, x);
      if (this.time - t.born < 9) { t.log.push([x, sp]); if (t.log.length > 900) t.log.shift(); }
    }
    super.step(dt); this.tnts(dt);
    /* underwater, light things rise out of sight: let them go */
    if (this.place === 'sea') { for (const t of [...this.things]) if (!t.tnt && t.body.translation().y > 42) { this.remove(t); if (this.on.lost) this.on.lost(t); } for (const G of [...this.groups]) if (!G.fixed && G.body.worldCom().y > 42) this.remove(G); } if (this.place === 'sea') this.floaty();
    for (const t of this.things) if (!t.hitT && !t.tnt) { const p = t.body.translation(), o = {}; if (p.x > TX - 9) for (const b of this.blocks) { if (b.site.target !== true) continue; this.where(b, o); if (Math.max(Math.abs(o.x - p.x), Math.abs(o.y - p.y), Math.abs(o.z - p.z)) < t.r + 1.35) { t.hitT = true; if (this.on.target) this.on.target(t); break; } } }
  }
  floaty() { const w = PLACES[this.place].rho; for (const G of this.groups) if (!G.fixed) { G.body.setGravityScale(w > .5 ? clamp(1 - w / ({ wood: .4, brick: 1.6, steel: 1.15 })[G.mat], -1, 1) : 1, false); G.body.setLinearDamping(w > .5 ? .9 : .02); } }
  addTnt(x, z) { const R = this.R, body = this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, TOWN + 1.1, z)), col = this.world.createCollider(R.ColliderDesc.cuboid(1.1, 1.1, 1.1).setMass(4).setFriction(.9).setCollisionGroups(0x0001ffff), body); const t = { kind: 'tnt', body, col, r: 1.1, m: 4, vol: 10, hy: 1.1, born: this.time, tnt: true }; this.byCol.set(col.handle, t); this.things.add(t); return t; }
  /* blast: breaks what is close and shoves the rest, weaker with distance */
  boom(x, y, z, R = 6.5) {
    const o = {};
    for (const G of [...this.groups]) { if (!this.groups.has(G)) continue; const near = G.blocks.filter(b => { this.where(b, o); return Math.hypot(o.x - x, o.y - y, o.z - z) < R * ({ wood: 1, brick: .85, steel: .62 })[b.mat] * (.85 + Math.random() * .3); }); if (near.length && G.blocks.length > 1) this.snap(G, near, null, 'boom'); }
    for (const G of this.groups) { if (G.fixed) continue; const c = G.body.worldCom(), dx = c.x - x, dy = c.y - y + 1.5, dz = c.z - z, d = Math.hypot(dx, dy, dz) || 1; if (d > R * 1.8) continue; const p = 34 * (1 - d / (R * 1.8)) / Math.cbrt(G.blocks.length), v = G.body.linvel(); G.body.setLinvel({ x: v.x + dx / d * p, y: v.y + dy / d * p, z: v.z + dz / d * p }, true); G.body.setAngvel({ x: Math.random() * 8 - 4, y: Math.random() * 8 - 4, z: Math.random() * 8 - 4 }, true); }
    for (const t of this.things) { if (t.stuck) continue; const p = t.body.translation(), dx = p.x - x, dy = p.y - y + 1, dz = p.z - z, d = Math.hypot(dx, dy, dz) || 1; if (d > R * 1.8) continue; if (t.tnt) { t.fuse = Math.min(t.fuse ?? 9, .12); continue; } const v = t.body.linvel(), k = 26 * (1 - d / (R * 1.8)); t.body.setLinvel({ x: v.x + dx / d * k, y: v.y + dy / d * k, z: v.z + dz / d * k }, true); }
    if (this.on.boom) this.on.boom(x, y, z);
  }
  /* TNT goes off when something fast touches it */
  tnts(dt) { const o = {}; for (const t of [...this.things]) { if (!t.tnt) continue; const p = t.body.translation(); if (t.fuse == null) { for (const q of this.things) if (!q.tnt && (q.sp || 0) > 7) { const a = q.body.translation(); if (Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z) < q.r + 2.1) { t.fuse = 0; if (this.on.target && !q.hitT) { q.hitT = true; this.on.target(q); } } } const v = t.body.linvel(); if (Math.hypot(v.x, v.y, v.z) > 9) t.fuse = .05; } else if ((t.fuse -= dt) <= 0) { this.gone = t; this.remove(t); if (this.on.lost) this.on.lost(t); this.boom(p.x, p.y, p.z); } } }
  /* the dotted line: how it would fly with nothing in the way but air */
  guide(kind, pitch, yaw, speed) { const m = this.muzzle(pitch, yaw), P = PLACES[this.place], A = AMMO[kind], t = { kind, r: A.r, vol: 4.19 * A.r ** 3 }; t.m = t.vol * A.rho; let v = speed * A.kick, x = m.x, y = m.y, z = m.z, vx = m.d.x * v, vy = m.d.y * v, vz = m.d.z * v; const out = [], h = 1 / 60, g = P.g * clamp(1 - P.rho * t.vol / t.m, -6, 1); for (let i = 0; i < 150 && x < 40 && y > TOWN; i++) { const s = Math.hypot(vx, vy, vz) || 1e-4, k = this.slow(t, s, { rho: P.rho, mu: 0, tear: 0 }, h) / s; vx *= k; vy = vy * k - g * h; vz *= k; x += vx * h; y += vy * h; z += vz * h; if (i % 3 === 2) out.push([x, y, z]); } return out; }
}
