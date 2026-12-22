/* What-If Lab: Tidal Wave physics. No drawing in here, so it can be tested on its own.
   Units: metres, seconds, tonnes, kilonewtons.
   - Water: shallow-water equations on a 1 m grid (real wave speed, real pile-up).
   - Solids: Rapier 3D. A building is a group of blocks held by bonds. Bonds snap when pushed too hard. */

export const NX = 84, NZ = 44, X0 = -44, Z0 = -22, TOWN = 1;
export const X1 = X0 + NX, Z1 = Z0 + NZ;
export const MATS = {
  wood:  { name: 'Wood',  rho: 0.40, push: 95,  base: 105, hit: 420,  energy: 160,  load: 11 },
  brick: { name: 'Brick', rho: 1.60, push: 165, base: 190, hit: 1500, energy: 620,  load: 15 },
  steel: { name: 'Steel', rho: 1.15, push: 720, base: 800, hit: 5200, energy: 2600, load: 34 }
};
export const WORLDS = { earth: 9.81, moon: 1.62, jupiter: 24.8 };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const ground = x => x <= -24 ? -6 : x >= 2 ? TOWN : -6 + 7 * (x + 24) / 26;

/* ------------------------------------------------ water */
export class Water {
  constructor() {
    const n = NX * NZ;
    this.h = new Float32Array(n); this.b = new Float32Array(n); this.cover = new Float32Array(n);
    this.u = new Float32Array((NX + 1) * NZ); this.w = new Float32Array(NX * (NZ + 1));
    this.u2 = new Float32Array(this.u.length); this.w2 = new Float32Array(this.w.length);
    this.fu = new Float32Array(this.u.length); this.fw = new Float32Array(this.w.length);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) this.b[i + j * NX] = ground(X0 + i + .5);
    this.reset();
  }
  reset() {
    for (let k = 0; k < this.h.length; k++) this.h[k] = Math.max(0, -this.b[k]);
    this.u.fill(0); this.w.fill(0); this.wave = null; this.pull = 0;
  }
  launch(power, g = 9.81) { this.wave = { t: 0, A: .8 + 9.4 * power, T: (2.4 + 1.6 * power) * Math.sqrt(9.81 / g) }; this.pull = 0; }
  inflow(dt) {
    let e = -this.pull;
    if (this.wave) {
      const w = this.wave; w.t += dt;
      if (w.t >= w.T) this.wave = null; else e = w.A * Math.sin(Math.PI * w.t / w.T) ** 2;
    }
    return e;
  }
  step(dt, g) {
    /* wave speed is sqrt(g × depth); split the step so nothing crosses a cell at once */
    const sub = Math.max(1, Math.ceil(dt * (Math.sqrt(g * 13) + 14) / .55));
    for (let s = 0; s < sub; s++) this.sub(dt / sub, g);
  }
  sub(dt, g) {
    const { h, b, u, w, u2, w2, fu, fw, cover } = this, NU = NX + 1, eps = .02, vmax = .45 / dt;
    const eta = this.inflow(dt);
    /* carry the flow along with itself */
    const su = (x, z) => { x = clamp(x, 0, NX); z = clamp(z, 0, NZ - 1); const i = Math.min(x | 0, NX - 1), j = Math.min(z | 0, NZ - 2), a = x - i, c = z - j, k = i + j * NU;
      return (u[k] * (1 - a) + u[k + 1] * a) * (1 - c) + (u[k + NU] * (1 - a) + u[k + NU + 1] * a) * c; };
    const sw = (x, z) => { x = clamp(x, 0, NX - 1); z = clamp(z, 0, NZ); const i = Math.min(x | 0, NX - 2), j = Math.min(z | 0, NZ - 1), a = x - i, c = z - j, k = i + j * NX;
      return (w[k] * (1 - a) + w[k + 1] * a) * (1 - c) + (w[k + NX] * (1 - a) + w[k + NX + 1] * a) * c; };
    for (let j = 0; j < NZ; j++) for (let i = 1; i < NX; i++) {
      const k = i + j * NU, l = i - 1 + j * NX, r = l + 1, hl = h[l], hr = h[r];
      if (hl < eps && hr < eps) { u2[k] = 0; continue; }
      const sl = b[l] + hl, sr = b[r] + hr;
      if ((hl < eps && b[l] > sr) || (hr < eps && b[r] > sl)) { u2[k] = 0; continue; }
      const vz = (w[l] + w[r] + w[l + NX] + w[r + NX]) * .25;
      let v = su(i - u[k] * dt, j - vz * dt) - g * dt * (sr - sl);
      const c = Math.max(cover[l], cover[r]);
      v /= 1 + dt * (.012 * Math.abs(v) / Math.max(.15, (hl + hr) * .5) + 45 * c);
      u2[k] = clamp(v, -vmax, vmax);
    }
    for (let j = 1; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const k = i + j * NX, l = k - NX, hl = h[l], hr = h[k];
      if (hl < eps && hr < eps) { w2[k] = 0; continue; }
      const sl = b[l] + hl, sr = b[k] + hr;
      if ((hl < eps && b[l] > sr) || (hr < eps && b[k] > sl)) { w2[k] = 0; continue; }
      const vx = (u[i + (j - 1) * NU] + u[i + 1 + (j - 1) * NU] + u[i + j * NU] + u[i + 1 + j * NU]) * .25;
      let v = sw(i - vx * dt, j - w[k] * dt) - g * dt * (sr - sl);
      const c = Math.max(cover[l], cover[k]);
      v /= 1 + dt * (.012 * Math.abs(v) / Math.max(.15, (hl + hr) * .5) + 45 * c);
      w2[k] = clamp(v, -vmax, vmax);
    }
    /* open sea on the left lets waves in and out; the back edge of the tank spills over */
    for (let j = 0; j < NZ; j++) {
      const c = j * NX, H = Math.max(.5, h[c]);
      u2[j * NU] = clamp(Math.sqrt(g / H) * (2 * eta - (h[c] + b[c])), -vmax, vmax);
      const e = NX - 1 + j * NX;
      u2[NX + j * NU] = h[e] > eps ? Math.min(vmax, Math.max(u2[NX - 1 + j * NU], .6 * Math.sqrt(g * h[e]))) : 0;
    }
    u.set(u2); w.set(w2);
    /* move the water */
    for (let j = 0; j < NZ; j++) for (let i = 0; i <= NX; i++) {
      const k = i + j * NU, l = i - 1 + j * NX, r = l + 1, v = u[k]; let d;
      if (i === 0) d = h[r]; else if (i === NX) d = h[l];
      else { const m = Math.max(b[l], b[r]); d = v > 0 ? Math.min(h[l], b[l] + h[l] - m) : Math.min(h[r], b[r] + h[r] - m); }
      fu[k] = v * Math.max(0, d) * dt;
    }
    for (let j = 1; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = i + j * NX; fw[k] = w[k] * (w[k] > 0 ? h[k - NX] : h[k]) * dt; }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const c = i + j * NX, a = i + j * NU;
      const out = Math.max(0, -fu[a]) + Math.max(0, fu[a + 1]) + Math.max(0, -fw[c]) + Math.max(0, fw[c + NX]);
      if (out > h[c] && out > 0) { const q = h[c] / out;
        if (fu[a] < 0) fu[a] *= q; if (fu[a + 1] > 0) fu[a + 1] *= q; if (fw[c] < 0) fw[c] *= q; if (fw[c + NX] > 0) fw[c + NX] *= q; }
    }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const c = i + j * NX, a = i + j * NU;
      h[c] = Math.max(0, h[c] + fu[a] - fu[a + 1] + fw[c] - fw[c + NX]);
      if (b[c] > 0 && h[c] > 0) h[c] = Math.max(0, h[c] - .05 * dt);
    }
  }
  cell(x, z) { const i = Math.floor(x - X0), j = Math.floor(z - Z0); return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : i + j * NX; }
  /* depth, surface height and flow at a spot */
  at(x, z, o) {
    const i = Math.floor(x - X0), j = Math.floor(z - Z0);
    if (i < 0 || j < 0 || i >= NX || j >= NZ) { o.d = 0; o.s = -99; o.u = o.w = 0; return o; }
    const c = i + j * NX, a = i + j * (NX + 1);
    o.d = this.h[c]; o.s = this.b[c] + o.d; o.u = (this.u[a] + this.u[a + 1]) * .5; o.w = (this.w[c] + this.w[c + NX]) * .5; return o;
  }
}

/* ------------------------------------------------ building plans: [x, y, z, half sizes, colour slot, window?] */
const box = (nx, ny, nz, o = {}) => { const a = [];
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
    if (nx > 2 && nz > 2 && x > 0 && x < nx - 1 && z > 0 && z < nz - 1 && y < ny - 1 && y > 0) continue;
    a.push({ p: [(x - (nx - 1) / 2) * 2, y * 2 + 1, (z - (nz - 1) / 2) * 2], s: [1, 1, 1], c: y === ny - 1 && o.cap ? 1 : 0, win: !(o.blind || y === ny - 1 && o.cap) });
  } return a; };
export const PLANS = {
  house: () => { const a = box(3, 2, 3); for (let z = -1; z <= 1; z++) { a.push({ p: [-1.5, 4.5, z * 2], s: [1.5, .5, 1], c: 2 }, { p: [1.5, 4.5, z * 2], s: [1.5, .5, 1], c: 2 }, { p: [0, 5.5, z * 2], s: [1.5, .5, 1], c: 2 }); } return a; },
  tower: () => box(3, 6, 3, { cap: 1 }),
  needle: () => box(2, 9, 2, { cap: 1 }),
  wide: () => box(5, 3, 3, { cap: 1 }),
  wall: () => box(1, 2, 6, { blind: 1 }),
  sky: () => box(3, 11, 3, { cap: 1 }),
  shop: () => box(4, 5, 3, { cap: 1 }).filter(b => b.p[1] > 1.5 || Math.abs(b.p[0]) > 2 && Math.abs(b.p[2]) > 1),
  arch: () => { const a = [];
    for (const z of [-4, 4]) for (let y = 0; y < 4; y++) for (const x of [-1, 1]) a.push({ p: [x, y * 2 + 1, z], s: [1, 1, 1], c: 0, win: false });
    for (let z = -4; z <= 4; z += 2) for (const x of [-1, 1]) a.push({ p: [x, 9, z], s: [1, 1, 1], c: 1, win: false }); return a; }
};
export const THINGS = {
  duck:    { r: 2.1, m: 5,   bounce: .45 },
  boulder: { r: 1.7, m: 48,  bounce: .05 },
  beach:   { r: 1.8, m: .9,  bounce: .85 },
  ball:    { r: 1.15, m: 42, bounce: .15 },
  car:     { s: [1.1, .75, 2.1], m: 7, bounce: .1 },
  piano:   { s: [1.4, .9, 1.1], m: 6, bounce: .05 }
};

/* ------------------------------------------------ the tank */
export class Tank {
  /* flat: a dry, open floor with no sea or glass, used by the cannon range */
  constructor(R, flat = false) {
    this.flat = flat; this.R = R; this.water = new Water(); this.g = 9.81; this.time = 0;
    this.blocks = new Set(); this.groups = new Set(); this.things = new Set(); this.byCol = new Map();
    this.on = {}; this.peak = 0; this.push = 0; this._o = {}; this._f = {};
    const w = this.world = new R.World({ x: 0, y: -9.81, z: 0 }); this.q = new R.EventQueue(true);
    const fixed = this.ground = w.createRigidBody(R.RigidBodyDesc.fixed());
    const slab = (xa, ya, xb, yb) => { const p = []; for (const z of [Z0, Z1]) p.push(xa, ya, z, xb, yb, z, xa, -10, z, xb, -10, z);
      w.createCollider(R.ColliderDesc.convexHull(new Float32Array(p)).setFriction(.9).setCollisionGroups(0x0001ffff), fixed); };
    if (flat) { slab(X0, 1, X1, 1); return; }
    slab(X0, -6, -24, -6); slab(-24, -6, 2, 1); slab(2, 1, X1, 1);
    /* glass sides stop everything except cannonballs, which are fired in from outside */
    for (const z of [Z0 - .5, Z1 + .5]) w.createCollider(R.ColliderDesc.cuboid(NX / 2, 9, .5).setTranslation(X0 + NX / 2, 3, z).setFriction(.1).setCollisionGroups(0x0002fffb), fixed);
    w.createCollider(R.ColliderDesc.cuboid(.5, 9, NZ / 2).setTranslation(X0 - .5, 3, 0).setCollisionGroups(0x0002fffb), fixed);
  }
  setGravity(g) { this.g = g; this.world.gravity = { x: 0, y: -g, z: 0 }; for (const c of this.groups) if (!c.fixed) c.body.wakeUp(); for (const t of this.things) t.body.wakeUp(); }

  /* ---- buildings */
  build(plan, mat, x, z, turn = 0, hue = 0) {
    const R = this.R, parts = PLANS[plan](), q = turn ? { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 } : { x: 0, y: 0, z: 0, w: 1 };
    const body = this.world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, TOWN, z).setRotation(q));
    const site = { plan, mat, x, z, turn, hue, n: parts.length, lost: 0, fell: false };
    const G = { body, blocks: [], fixed: true, mat, site, load: 0 };
    for (const p of parts) {
      const b = { p: p.p, s: p.s, c: p.c, win: p.win, mat, hue, bonds: new Set(), foot: p.p[1] - p.s[1] < .01, G, stress: 0, v: p.s[0] * p.s[1] * p.s[2] * 8, tint: .92 + Math.random() * .12, site };
      G.blocks.push(b); this.blocks.add(b); this.attach(b, body);
    }
    const B = G.blocks;
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
      const a = B[i], c = B[j]; let touch = 0, over = 0;
      for (let k = 0; k < 3; k++) { const d = Math.abs(a.p[k] - c.p[k]) - a.s[k] - c.s[k]; if (d > .02) over = -9; else if (d > -.02) touch++; else over++; }
      if (touch === 1 && over === 2) { a.bonds.add(c); c.bonds.add(a); }
    }
    this.groups.add(G); return G;
  }
  attach(b, body) {
    const R = this.R, M = MATS[b.mat], k = .985;
    const d = R.ColliderDesc.cuboid(b.s[0] * k, b.s[1] * k, b.s[2] * k).setTranslation(b.p[0], b.p[1], b.p[2]).setDensity(M.rho).setFriction(.65).setRestitution(.05)
      .setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(M.hit).setCollisionGroups(0x0001ffff);
    b.col = this.world.createCollider(d, body); this.byCol.set(b.col.handle, b);
  }
  drop(b) { if (b.col) { this.byCol.delete(b.col.handle); this.world.removeCollider(b.col, true); b.col = null; } }
  /* world position of a block */
  where(b, o) { const t = b.G.body.translation(), r = b.G.body.rotation(), [x, y, z] = b.p;
    const ix = r.w * x + r.y * z - r.z * y, iy = r.w * y + r.z * x - r.x * z, iz = r.w * z + r.x * y - r.y * x, iw = -r.x * x - r.y * y - r.z * z;
    o.x = t.x + ix * r.w - iw * r.x - iy * r.z + iz * r.y; o.y = t.y + iy * r.w - iw * r.y - iz * r.x + ix * r.z; o.z = t.z + iz * r.w - iw * r.z - ix * r.y + iy * r.x; return o; }

  /* snap these blocks out of their group, then let whatever lost its support go too */
  snap(G, list, vel, how) {
    if (!this.groups.has(G) || !list.length) return;
    const set = new Set(list);
    for (const b of set) { b.foot = false; for (const n of [...b.bonds]) { if (set.has(n) && Math.random() < .4) continue; b.bonds.delete(n); n.bonds.delete(b); } }
    const seen = new Set(), comps = [];
    for (const b of G.blocks) { if (seen.has(b)) continue; const c = [], st = [b]; seen.add(b);
      while (st.length) { const e = st.pop(); c.push(e); for (const n of e.bonds) if (!seen.has(n)) { seen.add(n); st.push(n); } } comps.push(c); }
    if (comps.length > 1 || G.fixed) this.split(G, comps, set, vel);
    if (this.on.snap) { const p = this.where(list[0], {}); this.on.snap(p, list.length, how, list[0].mat); }
  }
  split(G, comps, hit, vel) {
    const R = this.R, old = G.body, t = old.translation(), r = old.rotation(), lv = old.linvel(), av = old.angvel(), oc = old.worldCom(), wasFixed = G.fixed;
    comps.sort((a, b) => (b.some(e => e.foot) - a.some(e => e.foot)) || b.length - a.length);
    comps.forEach((c, i) => {
      const fixed = wasFixed && c.some(e => e.foot); let N = G;
      if (i > 0) {
        const d = (fixed ? R.RigidBodyDesc.fixed() : R.RigidBodyDesc.dynamic()).setTranslation(t.x, t.y, t.z).setRotation(r).setLinearDamping(.02).setAngularDamping(.12);
        N = { body: this.world.createRigidBody(d), blocks: c, fixed, mat: G.mat, site: G.site, load: 0 };
        for (const b of c) { this.drop(b); b.G = N; this.attach(b, N.body); }
        this.groups.add(N);
      } else { G.blocks = c; if (wasFixed && !fixed) this.loosen(G); }
      if (!fixed) {
        N.body.recomputeMassPropertiesFromColliders();
        if (i > 0) { const m = N.body.worldCom(), dx = m.x - oc.x, dy = m.y - oc.y, dz = m.z - oc.z;
          const v = wasFixed ? { x: 0, y: 0, z: 0 } : { x: lv.x + av.y * dz - av.z * dy, y: lv.y + av.z * dx - av.x * dz, z: lv.z + av.x * dy - av.y * dx };
          if (vel && c.length < 5 && c.some(e => hit.has(e))) { const k = .55 + Math.random() * .5; v.x = vel.x * k + (Math.random() - .5) * 3; v.y = Math.max(vel.y * k, 0) + Math.random() * 3; v.z = vel.z * k + (Math.random() - .5) * 3;
            N.body.setAngvel({ x: (Math.random() - .5) * 5, y: (Math.random() - .5) * 5, z: (Math.random() - .5) * 5 }, true); }
          else if (!wasFixed) N.body.setAngvel(av, true);
          N.body.setLinvel(v, true); }
      }
    });
    for (const c of comps) { const N = c[0].G; if (N.fixed) this.check(N); }
  }
  loosen(G) { G.fixed = false; for (const b of G.blocks) b.foot = false; G.body.setBodyType(this.R.RigidBodyType.Dynamic, true); G.body.setLinearDamping(.02); G.body.setAngularDamping(.12); G.body.recomputeMassPropertiesFromColliders(); }
  /* can each floor still hold what is above it? */
  check(G) {
    const lim = MATS[G.mat].load, ys = [...new Set(G.blocks.map(b => b.p[1]))].sort((a, b) => a - b);
    for (const y of ys) {
      const at = G.blocks.filter(b => Math.abs(b.p[1] - y) < .3 && (y > 1.2 || b.foot)), up = G.blocks.filter(b => b.p[1] > y + .3); if (!up.length) break;
      let mx = 0, mz = 0, xa = 99, xb = -99, za = 99, zb = -99;
      for (const b of up) { mx += b.p[0]; mz += b.p[2]; } mx /= up.length; mz /= up.length;
      for (const b of at) { xa = Math.min(xa, b.p[0] - b.s[0]); xb = Math.max(xb, b.p[0] + b.s[0]); za = Math.min(za, b.p[2] - b.s[2]); zb = Math.max(zb, b.p[2] + b.s[2]); }
      if (!at.length || up.length / at.length > lim || mx < xa + .15 || mx > xb - .15 || mz < za + .15 || mz > zb - .15) {
        if (y < 1.2) { this.loosen(G); if (this.on.topple) this.on.topple(G); }
        else { for (const b of at) for (const n of [...b.bonds]) if (n.p[1] > b.p[1] + .3) { b.bonds.delete(n); n.bonds.delete(b); }
          const seen = new Set(), comps = []; for (const b of G.blocks) { if (seen.has(b)) continue; const c = [], st = [b]; seen.add(b); while (st.length) { const e = st.pop(); c.push(e); for (const n of e.bonds) if (!seen.has(n)) { seen.add(n); st.push(n); } } comps.push(c); }
          if (comps.length > 1) this.split(G, comps, new Set(), null); if (this.on.topple) this.on.topple(G); }
        return;
      }
    }
  }

  /* ---- loose toys */
  add(kind, x, y, z, vel) {
    const R = this.R, T = THINGS[kind], D = R.RigidBodyDesc.dynamic().setTranslation(x, y, z).setLinearDamping(.01).setAngularDamping(kind === 'ball' ? .1 : .3).setCcdEnabled(kind === 'ball');
    if (vel) D.setLinvel(vel.x, vel.y, vel.z);
    const body = this.world.createRigidBody(D), vol = T.r ? 4.19 * T.r ** 3 : 8 * T.s[0] * T.s[1] * T.s[2];
    const col = this.world.createCollider((T.r ? R.ColliderDesc.ball(T.r) : R.ColliderDesc.cuboid(...T.s)).setMass(T.m).setRestitution(T.bounce).setFriction(.7).setCollisionGroups(kind === 'ball' ? 0x0004fffd : 0x0001ffff), body);
    const t = { kind, body, col, r: T.r || Math.max(...T.s) * .8, m: T.m, vol, hy: T.r || T.s[1], born: this.time, wreck: kind === 'ball' || kind === 'boulder', x0: x };
    this.byCol.set(col.handle, t); this.things.add(t); return t;
  }
  addTruck(x, z) {
    const R = this.R, body = this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, TOWN + 2.6, z).setRotation({ x: 0, y: -Math.SQRT1_2, z: 0, w: Math.SQRT1_2 }).setAngularDamping(.8).setCanSleep(false));
    const col = this.world.createCollider(R.ColliderDesc.cuboid(1.5, .8, 2.7).setMass(8).setFriction(.3).setCollisionGroups(0x0001ffff), body);
    this.world.createCollider(R.ColliderDesc.cuboid(1.2, .2, 2.2).setTranslation(0, -1, 0).setMass(26).setFriction(.3).setCollisionGroups(0x0001ffff), body);
    const v = this.world.createVehicleController(body); v.indexUpAxis = 1; v.setIndexForwardAxis = 2;
    for (const [wx, wz] of [[-1.75, 1.8], [1.75, 1.8], [-1.75, -1.8], [1.75, -1.8]]) v.addWheel({ x: wx, y: -.4, z: wz }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, .8, 1.15);
    for (let i = 0; i < 4; i++) { v.setWheelSuspensionStiffness(i, 26); v.setWheelSuspensionCompression(i, 3.2); v.setWheelSuspensionRelaxation(i, 4.2); v.setWheelMaxSuspensionTravel(i, .7); v.setWheelFrictionSlip(i, 2.6); v.setWheelSideFrictionStiffness(i, 1); v.setWheelMaxSuspensionForce(i, 4000); }
    const t = this.truck = { kind: 'truck', body, col, car: v, r: 1.9, m: 34, vol: 40, hy: 1.1, wreck: true, born: this.time, gas: 0, turn: 0, boost: 0, steer: 0, spin: 0, swept: 0, x0: x };
    this.byCol.set(col.handle, t); this.things.add(t); return t;
  }
  drive(dt) {
    const t = this.truck; if (!t) return; const v = t.car, lv = t.body.linvel(), r = t.body.rotation();
    const fx = 2 * (r.x * r.z + r.w * r.y), fy = 2 * (r.y * r.z - r.w * r.x), fz = 1 - 2 * (r.x * r.x + r.y * r.y), sp = lv.x * fx + lv.y * fy + lv.z * fz; t.sp = sp; t.f = { x: fx, y: fy, z: fz };
    t.up = 1 - 2 * (r.x * r.x + r.z * r.z);
    t.steer += (t.turn * .55 / (1 + Math.abs(sp) * .035) - t.steer) * Math.min(1, dt * 9);
    v.setWheelSteering(0, t.steer); v.setWheelSteering(1, t.steer);
    const top = t.boost ? 34 : 23, F = Math.abs(sp) > top && sp * t.gas > 0 ? 0 : t.gas * (t.boost ? 170 : 115) * (sp * t.gas < 0 ? 1.8 : 1), idle = !t.gas;
    let on = 0;
    for (let i = 0; i < 4; i++) { v.setWheelEngineForce(i, F); v.setWheelBrake(i, idle ? .9 : 0); }
    v.updateVehicle(dt, this.R.QueryFilterFlags.EXCLUDE_KINEMATIC, undefined, c => c.parent()?.handle !== t.body.handle);
    for (let i = 0; i < 4; i++) if (v.wheelIsInContact(i)) on++;
    t.on = on; t.spin += sp * dt / 1.15;
    if (t.boost && t.gas > 0) t.body.applyImpulse({ x: fx * 420 * dt, y: 0, z: fz * 420 * dt }, true);
  }
  flip() { const t = this.truck; if (!t) return; const p = t.body.translation(), f = t.f || { x: 1, z: 0 }, a = Math.atan2(f.x, f.z) / 2;
    const inside = p.y > -8 && p.x < X1 && p.x > X0; t.body.setTranslation({ x: inside ? p.x : 30, y: Math.max(TOWN, p.y) + 3, z: inside ? clamp(p.z, Z0 + 4, Z1 - 4) : 0 }, true);
    t.body.setRotation({ x: 0, y: Math.sin(a), z: 0, w: Math.cos(a) }, true); t.body.setLinvel({ x: 0, y: 0, z: 0 }, true); t.body.setAngvel({ x: 0, y: 0, z: 0 }, true); }
  remove(t) {
    if (t.blocks) { for (const b of t.blocks) { this.byCol.delete(b.col.handle); this.blocks.delete(b); } this.groups.delete(t); }
    else { this.byCol.delete(t.col.handle); this.things.delete(t); if (t.car) { this.world.removeVehicleController(t.car); this.truck = null; } }
    this.world.removeRigidBody(t.body);
  }
  clear() { for (const g of [...this.groups]) this.remove(g); for (const t of [...this.things]) this.remove(t); this.water.reset(); this.peak = 0; this.push = 0; }

  /* ---- one tick */
  step(dt) {
    this.time += dt; this.drive(dt); if (!this.flat) { this.cover(); this.water.step(dt, this.g); this.soak(dt); } this.plough(dt);
    /* a boosting truck bulldozes loose rubble out of its way */
    const tk = this.truck; if (tk && tk.boost && tk.gas > 0 && tk.f) { const p = tk.body.translation(), f = tk.f, o = {};
      for (const G of this.groups) if (!G.fixed && G.blocks.length < 9) { const c = G.body.worldCom(), dx = c.x - p.x, dy = c.y - p.y, dz = c.z - p.z, a = dx * f.x + dz * f.z, b = dx * f.z - dz * f.x; if (a > -3 && a < 5.5 && Math.abs(b) < 3.2 && dy > -3 && dy < 4) { const v = G.body.linvel(), w = Math.max(12, Math.abs(tk.sp) * 1.15), q = Math.min(1, dt * 14), sd = (b < 0 ? -1 : 1) * 7; G.body.setLinvel({ x: v.x + (f.x * w + f.z * sd - v.x) * q, y: v.y + (4 - v.y) * q * .5, z: v.z + (f.z * w - f.x * sd - v.z) * q }, true); } } }
    this.world.timestep = dt; this.world.step(this.q);
    const jobs = new Map();
    this.q.drainContactForceEvents(e => { const F = e.totalForceMagnitude();
      for (const [h, o] of [[e.collider1(), e.collider2()], [e.collider2(), e.collider1()]]) { const b = this.byCol.get(h); if (!b || !b.bonds) continue;
        if (F > MATS[b.mat].hit && b.G.blocks.length > 1 && this.byCol.get(o)?.G !== b.G) { let j = jobs.get(b.G); if (!j) jobs.set(b.G, j = new Set()); j.add(b); }
        if (this.on.thud) this.on.thud(b, F); } });
    for (const [G, s] of jobs) this.snap(G, [...s], null, 'crash');
    for (const c of [...this.groups]) { const p = c.body.translation(); if (!c.fixed && this.where(c.blocks[0], this._o).y < -26) this.remove(c); }
    for (const t of [...this.things]) if (t.body.translation().y < -26) { if (t.car) this.flip(); else this.remove(t); }
  }
  /* blocks in the way slow the water, so it piles up and squeezes round */
  cover() {
    const W = this.water, C = W.cover, o = this._o; C.fill(0);
    for (const b of this.blocks) {
      this.where(b, o); const c = W.cell(o.x, o.z); if (c < 0 || W.h[c] < .02 && !b.G.fixed) continue;
      if (o.y - b.s[1] > W.b[c] + Math.max(.6, W.h[c] * .6)) continue;
      const k = b.G.fixed ? 1 : b.G.blocks.length > 5 ? .5 : .12, i0 = Math.floor(o.x - b.s[0] * .9 - X0), i1 = Math.floor(o.x + b.s[0] * .9 - X0), j0 = Math.floor(o.z - b.s[2] * .9 - Z0), j1 = Math.floor(o.z + b.s[2] * .9 - Z0);
      for (let j = Math.max(0, j0); j <= Math.min(NZ - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(NX - 1, i1); i++) { const n = i + j * NX; if (C[n] < k) C[n] = k; }
    }
  }
  /* water pushing on things: buoyancy, drag, and the weight of water piled on one side */
  soak(dt) {
    const W = this.water, g = this.g, o = {}, f = {}, k = {}; let worst = 0;
    for (const G of [...this.groups]) {
      if (G.fixed) {
        const M = MATS[G.mat]; let FX = 0, FZ = 0, MX = 0, MZ = 0, feet = 0, xa = 99, xb = -99, za = 99, zb = -99, wt = 0; const pop = [], yaw = G.site.turn;
        for (const b of G.blocks) {
          this.where(b, o); wt += b.v * M.rho * g; const hx = yaw ? b.s[2] : b.s[0], hz = yaw ? b.s[0] : b.s[2];
          if (b.foot) { feet++; xa = Math.min(xa, o.x - hx); xb = Math.max(xb, o.x + hx); za = Math.min(za, o.z - hz); zb = Math.max(zb, o.z + hz); }
          let bx = 0, bz = 0;
          for (const ax of [0, 1]) {
            const e = ax ? hz : hx, A = 4 * (ax ? hx : hz) * b.s[1];
            W.at(o.x - (ax ? 0 : e + 1.2), o.z - (ax ? e + 1.2 : 0), f); W.at(o.x + (ax ? 0 : e + 1.2), o.z + (ax ? e + 1.2 : 0), k);
            const lo = o.y - b.s[1], wa = clamp((f.s - lo) / (2 * b.s[1]), 0, 1) * (f.d > .05), wb = clamp((k.s - lo) / (2 * b.s[1]), 0, 1) * (k.d > .05); if (!wa && !wb) continue;
            const va = Math.max(0, ax ? f.w : f.u), vb = Math.max(0, ax ? -k.w : -k.u);
            const pa = wa * (.75 * va * va + g * Math.max(0, f.s - lo) * .5), pb = wb * (.75 * vb * vb + g * Math.max(0, k.s - lo) * .5);
            const F = (pa - pb) * A; if (ax) bz = F; else bx = F;
          }
          /* only the outside face feels it */
          let sx = false, sz = false; for (const n of b.bonds) { const dx = n.p[0] - b.p[0], dz = n.p[2] - b.p[2], wx = yaw ? dz : dx, wz = yaw ? -dx : dz; if (Math.abs(wx) > 1 && wx * bx < 0) sx = true; if (Math.abs(wz) > 1 && wz * bz < 0) sz = true; }
          if (sx) bx = 0; if (sz) bz = 0; const F = Math.hypot(bx, bz); if (!F) { b.stress *= .9; continue; }
          FX += bx; FZ += bz; MX += bx * (o.y - TOWN); MZ += bz * (o.y - TOWN);
          b.stress += (F / (M.push * b.s[1]) - b.stress) * Math.min(1, dt * 14); if (b.stress > .85 + .3 * b.tint) pop.push(b);
        }
        const F = Math.hypot(FX, FZ); worst = Math.max(worst, F); G.load = F;
        /* slide or tip over? a wide base has more leverage, which is the whole trick to surviving */
        const lx = (xb - xa) / 2, lz = (zb - za) / 2, tip = Math.abs(MX) / ((wt + M.base * feet) * lx + 1) + Math.abs(MZ) / ((wt + M.base * feet) * lz + 1), slide = F / (M.base * feet + wt * .4 + 1);
        G.strain = Math.max(tip, slide, 0);
        if (feet && (tip > 1 || slide > 1)) { this.loosen(G);
          /* start it turning about its downstream edge, the way the water was levering it */
          const hy = Math.max(1, G.body.worldCom().y - TOWN), sp = tip > slide ? .4 : .15; G.body.setAngvel({ x: FZ / F * sp, y: 0, z: -FX / F * sp }, true); G.body.setLinvel({ x: FX / F * sp * hy, y: 0, z: FZ / F * sp * hy }, true); if (this.on.topple) this.on.topple(G, tip > slide); }
        else if (pop.length) { const c = pop[0]; W.at(this.where(c, o).x - 1.5, o.z, f); this.snap(G, pop.slice(0, 4), { x: f.u * .6 || 2, y: 1, z: f.w * .6 }, 'water'); }
        continue;
      }
      const rho = MATS[G.mat].rho, B = G.body; let live = false; const lv = B.linvel(), av = B.angvel(), cm = B.worldCom();
      for (const b of G.blocks) { this.where(b, o); W.at(o.x, o.z, f); if (f.d < .05 || o.y - b.s[1] > f.s) continue;
        if (!live) { live = true; B.resetForces(false); B.resetTorques(false); }
        this.wet(B, b.v, b.v * rho, b.s[1], o, f, lv, av, cm, dt); }
      if (live) G.wet = true; else if (G.wet) { B.resetForces(false); B.resetTorques(false); G.wet = false; }
    }
    for (const t of this.things) {
      const B = t.body, p = B.translation(); W.at(p.x, p.z, f); const wet = f.d > .05 && p.y - t.hy < f.s;
      if (wet || t.wet) { B.resetForces(false); B.resetTorques(false); } t.wet = wet; if (!wet) continue;
      const lv = B.linvel(), av = B.angvel();
      if (t.car) { const r = B.rotation(); for (const [a, c] of [[-1.2, -2], [1.2, -2], [-1.2, 2], [1.2, 2]]) {
          const ux = 2 * (r.x * r.z + r.w * r.y), uz = 1 - 2 * (r.x * r.x + r.y * r.y), rx = 1 - 2 * (r.y * r.y + r.z * r.z), rz = 2 * (r.x * r.z - r.w * r.y), ry = 2 * (r.x * r.y + r.w * r.z), uy = 2 * (r.y * r.z - r.w * r.x);
          o.x = p.x + rx * a + ux * c; o.y = p.y + ry * a + uy * c; o.z = p.z + rz * a + uz * c; W.at(o.x, o.z, f); if (f.d > .05 && o.y - 1.1 < f.s) this.wet(B, t.vol / 4, t.m / 4, 1.1, o, f, lv, av, p, dt); } }
      else { o.x = p.x; o.y = p.y; o.z = p.z; this.wet(B, t.vol, t.m, t.hy, o, f, lv, av, p, dt); }
    }
    this.push = worst; if (worst > this.peak) this.peak = worst;
  }
  wet(B, vol, m, hy, o, f, lv, av, cm, dt) {
    const s = clamp((f.s - o.y + hy) / (2 * hy), 0, 1), A = Math.pow(vol, .667) * s, dx = o.x - cm.x, dy = o.y - cm.y, dz = o.z - cm.z;
    const rx = f.u - (lv.x + av.y * dz - av.z * dy), ry = -(lv.y + av.z * dx - av.x * dz), rz = f.w - (lv.z + av.x * dy - av.y * dx), sp = Math.hypot(rx, ry, rz);
    const k = Math.min(.6 * A * sp + .4 * A, .3 * (m + vol * s * .5) / dt);
    /* a sloping surface means more pressure on the high side */
    const W = this.water, a = this._a || (this._a = {}), c = this._c || (this._c = {}), e = 2.2, sl = (p, q) => p.d > .05 || q.d > .05 ? clamp((p.d > .05 ? p.s : TOWN) - (q.d > .05 ? q.s : TOWN), -4, 4) / (2 * e) : 0;
    W.at(o.x - e, o.z, a); W.at(o.x + e, o.z, c); const gx = sl(a, c); W.at(o.x, o.z - e, a); W.at(o.x, o.z + e, c); const gz = sl(a, c), P = vol * s * this.g;
    B.addForceAtPoint({ x: rx * k + P * gx, y: ry * k + P, z: rz * k + P * gz }, o, true);
  }
  /* fast heavy things punch through: they trade momentum with each block instead of stopping dead */
  plough(dt) {
    const o = {};
    for (const t of this.things) {
      if (!t.wreck) continue; let v = t.body.linvel(), sp = Math.hypot(v.x, v.y, v.z); const shove = t.boost && t.gas > 0 && t.f;
      if (shove && sp < 7) { sp = 7; v = { x: t.f.x * 7, y: 0, z: t.f.z * 7 }; } if (sp < 4) continue;
      const q = t.body.translation(), nose = t.car && t.f ? (t.sp > 0 ? 1.7 : -1.7) : 0, p = nose ? { x: q.x + t.f.x * nose, y: q.y - .3, z: q.z + t.f.z * nose } : q, n = Math.max(1, Math.ceil(sp * dt / 1.2)), hits = new Map(); let M = t.m, E = .5 * M * sp * sp + (shove ? 2700 : 0), cnt = 0; /* boosting adds the engine's own shove */
      for (let s = 1; s <= n + 1; s++) { const x = p.x + v.x * dt * s / n, y = p.y + v.y * dt * s / n, z = p.z + v.z * dt * s / n;
        for (const G of this.groups) { if (G.blocks.length < 2) continue;
          for (const b of G.blocks) { this.where(b, o); const R = (t.reach || t.r) + .95, dx = o.x - x, dy = o.y - y, dz = o.z - z; if (dx * dx + dy * dy + dz * dz > R * R * 1.25 || Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) > R) continue;
            if (t.car && (dy > 3 || dx * v.x + dz * v.z < 0)) continue; if (hits.get(G)?.has(b)) continue;
            const e = MATS[b.mat].energy * b.v / 8; if (E < e) continue; E -= e; M += b.v * MATS[b.mat].rho * .28; cnt++; let h = hits.get(G); if (!h) hits.set(G, h = new Set()); h.add(b); } } }
      if (!cnt) continue; const k = Math.min(1, t.m / M) * Math.sqrt(clamp(E / (.5 * t.m * sp * sp), .2, 1));
      for (const [G, s] of hits) this.snap(G, [...s], { x: v.x * .75, y: v.y * .4, z: v.z * .75 }, t.kind);
      t.body.setLinvel({ x: v.x * k, y: v.y * k, z: v.z * k }, true); if (this.on.hit) this.on.hit(t, sp, cnt);
    }
  }
  /* a building counts as up while most of it is still upright where it was built */
  sites() {
    const m = new Map(), ok = new Map();
    for (const G of this.groups) { if (G.fixed) { ok.set(G, true); continue; } const r = G.body.rotation(), t = G.body.translation(); ok.set(G, G.blocks.length > 3 && 1 - 2 * (r.x * r.x + r.z * r.z) > .97 && Math.hypot(t.x - G.site.x, t.y - TOWN, t.z - G.site.z) < 1.2); }
    for (const b of this.blocks) { let s = m.get(b.site); if (!s) m.set(b.site, s = { site: b.site, up: 0 }); if (ok.get(b.G)) s.up++; } for (const s of m.values()) s.frac = s.up / s.site.n; return [...m.values()];
  }
}
