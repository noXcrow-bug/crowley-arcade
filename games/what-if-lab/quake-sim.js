/* What-If Lab: Earthquake Table physics. No drawing in here.
   Each standing building is what engineers call a shear building: every floor is a weight,
   joined to the floor below by a spring and a damper. That gives it a natural rhythm.
   Shake at that rhythm and each push adds to the last one. When a floor bends too far it snaps,
   and everything above it is handed to Rapier 3D to fall for real. */
import { Tank, PLANS, MATS, TOWN } from './sim.js';
export const HX = 28, HZ = 13;
/* s: stiffness (sets the rhythm), bend: how far one floor can lean in metres, z: how fast wobbles die out */
export const STIFF = { wood: { s: 37, bend: .52, z: .045 }, brick: { s: 50, bend: .24, z: .035 }, steel: { s: 43, bend: .78, z: .03 } };
export const FIX = { feet: 'Rubber feet', brace: 'Cross braces', ball: 'Giant pendulum' };
const TAU = Math.PI * 2;

export class Table extends Tank {
  constructor(R) {
    super(R, true); const g = this.ground; while (g.numColliders()) this.world.removeCollider(g.collider(0), false);
    this.world.createCollider(R.ColliderDesc.cuboid(HX, 1, HZ).setTranslation(0, TOWN - 1, 0).setFriction(.95).setCollisionGroups(0x0001ffff), g); g.setBodyType(R.RigidBodyType.KinematicPositionBased, true);
    this.X = this.V = 0; this.towers = new Set(); this.want = 0; this.mode = 'steady'; this.f = 1.5; this.size = .4; this.power = 0; this.on2 = false; this.ph = 0; this.qt = 0; this.hand = null; this.roll();
  }
  roll() { this.waves = Array.from({ length: 14 }, (_, i) => ({ f: .45 * Math.pow(11, i / 13) * (.93 + Math.random() * .14), p: Math.random() * TAU })); }
  put(plan, mat, x, z, hue = 0, fix = null) {
    const parts = PLANS[plan](), ys = [...new Set(parts.map(p => p.p[1]).filter(y => Math.abs(y % 2 - 1) < .01))].sort((a, b) => a - b), M = STIFF[mat], B = { plan, mat, x, z, hue, fix, floors: [], n0: ys.length, n: ys.length, up: true, bend: 0, peak: 0, parts: parts.length }, site = { plan, mat, x, z, turn: 0, hue, n: parts.length, B };
    let full = 0; const count = ys.map(() => 0); for (const p of parts) { const i = Math.min(ys.length - 1, Math.max(0, Math.round((p.p[1] - 1) / 2))); p.i = i; count[i] += p.s[0] * p.s[1] * p.s[2]; } full = Math.max(...count);
    const lift = fix === 'feet' ? .8 : 0; B.lift = lift; ys.forEach((y, i) => { const body = this.world.createRigidBody(this.R.RigidBodyDesc.kinematicPositionBased().setTranslation(x + this.X, TOWN + lift, z)), G = { body, blocks: [], fixed: true, mat, site, load: 0, B, i, shear: 0 };
      for (const p of parts) if (p.i === i) { const b = { p: p.p, s: p.s, c: p.c, win: p.win && fix !== 'brace', mat, hue, bonds: new Set(), foot: false, G, stress: 0, v: p.s[0] * p.s[1] * p.s[2] * 8, tint: .92 + Math.random() * .12, site }; G.blocks.push(b); this.blocks.add(b); this.attach(b, body); }
      this.groups.add(G); /* an open shop front has fewer walls, so that floor is softer */
      const soft = Math.min(1, .25 + .75 * count[i] / full); B.floors.push({ G, m: count[i] / full, k: M.s * M.s * soft * (fix === 'brace' ? 2.6 : 1), lim: M.bend * (fix === 'brace' ? .8 : 1) * (soft < .9 ? .85 : 1), u: this.X, v: 0 }); });
    const all = B.floors.flatMap(f => f.G.blocks); for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], c = all[j]; let t = 0, o = 0; for (let k = 0; k < 3; k++) { const d = Math.abs(a.p[k] - c.p[k]) - a.s[k] - c.s[k]; if (d > .02) o = -9; else if (d > -.02) t++; else o++; } if (t === 1 && o === 2) { a.bonds.add(c); c.bonds.add(a); } }
    this.tune(B); this.towers.add(B); return B;
  }
  /* natural rhythm of the first (biggest) sway, in wobbles a second, found by repeated squaring-off of the shape */
  tune(B) {
    const F = B.floors, n = F.length; if (!n) return; let x = F.map((_, i) => i + 1), w2 = 1; for (let it = 0; it < 60; it++) { const load = F.map((f, i) => f.m * x[i]); let shear = 0; const st = new Array(n); for (let i = n - 1; i >= 0; i--) { shear += load[i]; st[i] = shear / F[i].k; } let s = 0; const y = st.map(d => s += d); const top = y[n - 1]; w2 = x[n - 1] / top; x = y.map(v => v / top * n); }
    B.w = Math.sqrt(w2); B.shape = x.map(v => v / x[n - 1]); B.hz = B.w / TAU; const M = F.reduce((a, f) => a + f.m, 0); B.beta = 2 * STIFF[B.mat].z / B.w;
    if (B.fix === 'feet') { const w = TAU * .34; B.iso = { u: this.X, v: 0, m: 1, k: w * w * (M + 1), c: 2 * .22 * w * (M + 1), lim: 2.1 }; B.hz0 = B.hz; B.hz = .34; }
    if (B.fix === 'ball') { const eff = F.reduce((a, f, i) => a + f.m * B.shape[i] ** 2, 0), mu = .1, m = mu * eff, w = B.w / (1 + mu); B.pend = { u: F[n - 1].u, v: 0, m, k: m * w * w, c: 2 * Math.sqrt(3 * mu / (8 * (1 + mu) ** 3)) * m * w }; }
  }
  sway(B, dt) {
    const F = B.floors, n = F.length, N = 10, h = dt / N, x0 = this.X0t, v0 = this.V; if (!n) return; let worst = -1, over = 0; B.bend = 0;
    for (let s = 1; s <= N; s++) { const gx = x0 + (this.X - x0) * s / N; let bu = gx, bv = v0; const I = B.iso, P = B.pend; if (I) { const f = F[0], a = (I.k * (gx - I.u) + I.c * (v0 - I.v) - f.k * (I.u - f.u) - f.k * B.beta * (I.v - f.v)) / I.m; I.v += a * h; bu = I.u; bv = I.v; if (Math.abs(I.u - gx) > I.lim) { worst = 0; over = 9; } }
      for (let i = 0; i < n; i++) { const f = F[i], du = f.u - (i ? F[i - 1].u : bu), dv = f.v - (i ? F[i - 1].v : bv); f.q = f.k * (du + B.beta * dv); }
      for (let i = 0; i < n; i++) { const f = F[i]; let a = -f.q + (i < n - 1 ? F[i + 1].q : 0); if (P && i === n - 1) a += P.k * (P.u - f.u) + P.c * (P.v - f.v); f.v += a / f.m * h; }
      if (P) { const f = F[n - 1]; P.v += (P.k * (f.u - P.u) + P.c * (f.v - P.v)) / P.m * h; P.u += P.v * h; } if (I) I.u += I.v * h; for (const f of F) f.u += f.v * h;
      for (let i = 0; i < n; i++) { const r = Math.abs(F[i].u - (i ? F[i - 1].u : I ? I.u : gx)) / F[i].lim; if (r > B.bend) B.bend = r; if (r > 1 && r > over) { over = r; worst = i; } } if (worst >= 0) break; }
    B.peak = Math.max(B.peak, B.bend); if (worst >= 0) this.break(B, worst, 'shake'); this.pose(B);
  }
  pose(B) { const base = B.iso ? B.iso.u : this.X; B.floors.forEach((f, i) => { const lo = i ? B.floors[i - 1].u : base; f.G.shear = (f.u - lo) / 2; f.G.body.setNextKinematicTranslation({ x: B.x + (f.u + lo) / 2, y: TOWN + B.lift, z: B.z }); const st = Math.abs(f.u - lo) / f.lim; for (const b of f.G.blocks) b.stress = st > .55 ? st * .85 : 0; }); }
  /* floor i gives way: it and everything above fall together */
  break(B, i, how) {
    const F = B.floors, off = F.splice(i); if (!off.length) return; const lo = i ? F[i - 1] : { u: B.iso ? B.iso.u : this.X, v: B.iso ? B.iso.v : this.V }, x = (off[0].u + lo.u) / 2, v = off.reduce((a, f) => a + f.v, 0) / off.length, lean = Math.max(-.12, Math.min(.12, (off[off.length - 1].u - lo.u) / (2 * off.length + 1))), R = this.R;
    const blocks = off.flatMap(f => f.G.blocks); for (const f of off) { for (const b of f.G.blocks) this.drop(b); this.groups.delete(f.G); this.world.removeRigidBody(f.G.body); }
    const y = TOWN + B.lift, py = i * 2, a = -lean / 2, body = this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(B.x + x + py * Math.sin(a), y + py * (1 - Math.cos(a)), B.z).setRotation({ x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) }).setAngularDamping(.1)), G = { body, blocks, fixed: false, mat: B.mat, site: off[0].G.site, load: 0 };
    const set = new Set(blocks); for (const b of blocks) { b.G = G; b.stress = 0; for (const o of [...b.bonds]) if (!set.has(o)) { b.bonds.delete(o); o.bonds.delete(b); } this.attach(b, body); } this.groups.add(G); body.recomputeMassPropertiesFromColliders(); body.setLinvel({ x: v, y: 0, z: 0 }, true); body.setAngvel({ x: 0, y: 0, z: -(off[off.length - 1].v - off[0].v) / Math.max(4, off.length * 2) }, true);
    /* the floor that snapped crumbles */
    const crush = off[0].G.blocks.filter(() => Math.random() < .75); super.snap(G, crush, { x: v, y: 0, z: 0 }, how);
    B.pend = null; B.fix = B.fix === 'ball' ? null : B.fix; const was = B.up; B.n = F.length; if (F.length < B.n0 * .6) B.up = false; if (F.length) { const w = B.w; const iso = B.iso, fx = B.fix; B.fix = fx === 'feet' ? null : fx; this.tune(B); B.fix = fx; B.iso = iso; } else B.dead = true; if (this.on.fell && was && !B.up) this.on.fell(B, i, how);
  }
  /* rubble hitting a standing floor hard enough brings that floor down too */
  snap(G, list, vel, how) { if (G.B) { if (this.groups.has(G) && how === 'crash') this.break(G.B, G.i, 'hit'); return; } super.snap(G, list, vel, how); }
  flick(B, v = 3) { B.floors.forEach((f, i) => f.v += v * (B.shape?.[i] ?? 1)); }
  drive(dt) {
    super.drive(dt); this.X0t = this.X; const on = this.on2 ? 1 : 0; this.power += (on - this.power) * Math.min(1, dt * (on ? 1.6 : 5)); let to = 0;
    if (this.hand != null) { to = Math.max(-2.4, Math.min(2.4, this.hand)); const v = Math.max(-16, Math.min(16, (to - this.X) * 22)); this.V += (v - this.V) * Math.min(1, dt * 30); this.X += this.V * dt; }
    else { if (this.mode === 'quake') { this.qt += dt * (this.power > .01 ? 1 : 0); let a = 0; for (const w of this.waves) a += Math.sin(TAU * w.f * this.qt + w.p) / w.f; to = a * .21 * this.size * this.power; } else { this.ph += TAU * this.f * dt; to = Math.sin(this.ph) * this.amp() * this.power; if (this.power < .004 && !on) this.ph = 0; }
      const idle = !on && this.power < .02, v = idle ? -this.X * 5 : (to - this.X) / dt, lim = 24; this.V = Math.max(-lim, Math.min(lim, v)); this.X += this.V * dt; }
    this.ground.setNextKinematicTranslation({ x: this.X, y: 0, z: 0 }); for (const B of [...this.towers]) { if (B.dead) { this.towers.delete(B); continue; } this.sway(B, dt); }
  }
  /* how far the table moves: quick shakes are shorter, as in a real quake */
  amp() { return 1.15 * this.size * Math.min(1, 1.1 / this.f); }
  wipe() { for (const g of [...this.groups]) this.remove(g); for (const t of [...this.things]) this.remove(t); this.towers.clear(); this.X = this.V = 0; this.power = 0; this.on2 = false; this.hand = null; this.ph = 0; this.qt = 0; this.ground.setTranslation({ x: 0, y: 0, z: 0 }, true); }
}
