/* What-If Lab: Black Hole physics. No drawing in here.
   - Gravity near a hole uses the Paczynski-Wiita formula, GM/(r - rs)^2. It gives the real point of no return
     (rs) and the real closest safe circle (3 rs), which plain Newton does not.
   - Planets are piles of rock held by bonds. Tides (more pull on the near side) snap them.
   - Moves with a leapfrog step, so an orbit left alone stays the same orbit. */
export const GM = 2200, RS = 2, C = Math.sqrt(2 * GM / RS), FAR = 105, MAXP = 1100;
const rnd = (a, b) => a + Math.random() * (b - a), hyp = Math.hypot;
export const ITEMS = { planet: { m: .16 }, rock: { r: .8, m: .012 }, duck: { r: 1.3, m: .015 }, truck: { r: 1.3, m: .015 }, piano: { r: 1.1, m: .015 }, moon: { r: 1.6, m: .03 } };

export class Space {
  constructor() { this.on = {}; this.clear(); }
  clear() { this.parts = []; this.bodies = new Set(); this.holes = [{ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, M: 1, rs: RS, fed: 0 }]; this.ship = null; this.t = 0; this.fast = 0; this.ripple = 0; }
  centre() { let x = 0, z = 0, m = 0; for (const h of this.holes) { x += h.x * h.M; z += h.z * h.M; m += h.M; } return { x: x / m, z: z / m, M: m, rs: RS * m }; }
  /* the sideways speed that makes a perfect circle at distance r */
  circle(r, M = this.centre().M) { const d = Math.max(.3, r - RS * M); return Math.sqrt(GM * M * r) / d; }
  escape(r, M = this.centre().M) { return Math.sqrt(2 * GM * M / Math.max(.2, r - RS * M)); }

  add(kind, x, z, vx, vz, hue = 0) {
    const B = { kind, parts: [], bonds: [], hue, born: this.t, ang: 0, last: null, laps: 0, lost: 0, near: 999, x, z, single: kind !== 'planet', x0: x, z0: z };
    if (kind === 'planet') {
      const s = 1, R = 2.75, k = s / Math.SQRT2;
      for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) for (let l = -6; l <= 6; l++) { if ((i + j + l) & 1) continue; const a = i * k, b = j * k, c = l * k, d = hyp(a, b, c); if (d > R) continue;
        const p = { x: x + a, y: b, z: z + c, vx, vy: 0, vz, r: .52, m: 0, B, kind: 'chunk', deep: d / R, bond: 0, ox: a, oy: b, oz: c, seed: Math.random() }; B.parts.push(p); }
      const n = B.parts.length; for (const p of B.parts) p.m = ITEMS.planet.m / n;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const p = B.parts[i], q = B.parts[j], d = hyp(p.x - q.x, p.y - q.y, p.z - q.z); if (d < s * 1.05) { B.bonds.push({ p, q, d }); p.bond++; q.bond++; } }
      B.n0 = B.bonds.length; B.mass = ITEMS.planet.m;
      /* a slow spin, so it looks alive */
      for (const p of B.parts) { p.vx += p.oz * .5; p.vz -= p.ox * .5; }
    } else { const I = ITEMS[kind] || ITEMS.rock; B.parts.push({ x, y: 0, z, vx, vy: 0, vz, r: I.r, m: I.m, B, kind, bond: 0, seed: Math.random() }); B.mass = 0; }
    this.bodies.add(B); this.parts.push(...B.parts);
    if (this.parts.length > MAXP) { const cut = this.parts.length - MAXP, gone = new Set(this.parts.filter(p => p.kind === 'chunk' && !p.bond).slice(0, cut)); this.drop(gone); }
    return B;
  }
  dust(p, n, sp) { for (let i = 0; i < n && this.parts.length < MAXP; i++) this.parts.push({ x: p.x + rnd(-.4, .4), y: p.y + rnd(-.4, .4), z: p.z + rnd(-.4, .4), vx: p.vx + rnd(-sp, sp), vy: p.vy + rnd(-sp, sp) * .5, vz: p.vz + rnd(-sp, sp), r: rnd(.2, .36), m: p.m / n, B: null, kind: 'chunk', deep: rnd(.3, 1), bond: 0, seed: Math.random(), hue: 9 }); }
  drop(set) { if (!set.size) return; this.parts = this.parts.filter(p => !set.has(p)); for (const p of set) if (p.B) p.B.lost++; for (const B of this.bodies) { if (![...B.parts].some(p => set.has(p))) continue; B.parts = B.parts.filter(p => !set.has(p)); B.bonds = B.bonds.filter(b => { if (!set.has(b.p) && !set.has(b.q)) return true; b.p.bond--; b.q.bond--; return false; }); if (!B.parts.length) { this.bodies.delete(B); if (this.on.gone) this.on.gone(B); } } }
  addHole(x, z, M = .6) {
    if (this.holes.length >= 3) return null; const c = this.centre(), dx = x - c.x, dz = z - c.z, r = Math.max(hyp(dx, dz), 5), v = this.circle(r, c.M + M) * .93;
    const h = { x, y: 0, z, vx: dz / r * v * c.M / (c.M + M), vy: 0, vz: -dx / r * v * c.M / (c.M + M), M, rs: RS * M, fed: 0 };
    for (const o of this.holes) { o.vx -= dz / r * v * M / (c.M + M); o.vz += dx / r * v * M / (c.M + M); } this.holes.push(h); return h;
  }
  addShip(x = 26, z = 0) { const v = this.circle(26); this.ship = { x, y: 0, z, vx: 0, vy: 0, vz: -v, r: 1, m: .01, kind: 'ship', bond: 0, B: null, head: Math.PI, gas: 0, turn: 0, boost: 0, near: 999, dead: 0 }; return this.ship; }

  pull(p, o) {
    let ax = 0, ay = 0, az = 0, close = 999;
    for (const h of this.holes) { const dx = h.x - p.x, dy = h.y - p.y, dz = h.z - p.z, r = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6, d = Math.max(r - h.rs, .22 * h.rs), a = GM * h.M / (d * d) / r; ax += dx * a; ay += dy * a; az += dz * a; if (r / h.rs < close) { close = r / h.rs; o.h = h; } }
    for (const B of this.bodies) if (B.mass && B !== p.B && B.solid) { const dx = B.x - p.x, dy = -p.y, dz = B.z - p.z, r2 = dx * dx + dy * dy + dz * dz; if (r2 > 900) continue; const r = Math.sqrt(r2 + 6), a = GM * B.mass * .35 / (r * r * r); ax += dx * a; ay += dy * a; az += dz * a; }
    o.x = ax; o.y = ay; o.z = az; o.c = close; return o;
  }
  step(dt, sub = 4) { for (let i = 0; i < sub; i++) this.sub(dt / sub); this.hits(); this.track(dt); }
  sub(dt) {
    this.t += dt; const o = {}, eaten = new Set(), H = this.holes; let top = 0;
    /* holes pull on each other and slowly spiral together, losing energy as ripples in space */
    if (H.length > 1) {
      for (const a of H) for (const b of H) { if (a === b) continue; const dx = b.x - a.x, dz = b.z - a.z, r = hyp(dx, dz) + 1e-6, d = Math.max(r - (a.rs + b.rs) * .5, (a.rs + b.rs) * .35), k = GM * b.M / (d * d) / r; a.vx += dx * k * dt; a.vz += dz * k * dt; const q = .16 * dt * Math.min(3, 14 / r); a.vx -= (a.vx - this.cv.x) * q; a.vz -= (a.vz - this.cv.z) * q; }
      out: for (const a of H) for (const b of H) if (a !== b && hyp(a.x - b.x, a.z - b.z) < (a.rs + b.rs) * .8) { const m = a.M + b.M; a.x = (a.x * a.M + b.x * b.M) / m; a.z = (a.z * a.M + b.z * b.M) / m; a.vx = (a.vx * a.M + b.vx * b.M) / m; a.vz = (a.vz * a.M + b.vz * b.M) / m; a.M = m * .95; a.rs = RS * a.M; H.splice(H.indexOf(b), 1); this.ripple = 1; if (this.on.merge) this.on.merge(a); break out; }
    } else { const h = H[0]; h.vx *= 1 - .5 * dt; h.vz *= 1 - .5 * dt; }
    let sx = 0, sz = 0, m = 0; for (const h of H) { h.x += h.vx * dt; h.z += h.vz * dt; sx += h.vx * h.M; sz += h.vz * h.M; m += h.M; } this.cv = { x: sx / m, z: sz / m };
    /* bonds pull chunks back together until they snap */
    const w2 = 5200, damp = 26, snap = 36;
    for (const B of this.bodies) { if (!B.bonds.length) continue; let broke = 0;
      for (const b of B.bonds) { const p = b.p, q = b.q, dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9, e = d - b.d, f = e * w2 * .22; if (f > snap || e < -.42) { b.off = true; broke++; p.bond--; q.bond--; continue; }
        const rv = ((q.vx - p.vx) * dx + (q.vy - p.vy) * dy + (q.vz - p.vz) * dz) / d, k = (f + rv * damp * .22) * dt / d; p.vx += dx * k; p.vy += dy * k; p.vz += dz * k; q.vx -= dx * k; q.vy -= dy * k; q.vz -= dz * k; }
      if (broke) { B.bonds = B.bonds.filter(b => !b.off); if (this.on.snap) this.on.snap(B, broke); } }
    const all = this.ship && !this.ship.dead ? [...this.parts, this.ship] : this.parts;
    for (const p of all) {
      if (p.kind === 'ship') { p.head += p.turn * 3.6 * dt; const f = p.gas * (p.boost ? 95 : 42); p.vx += Math.sin(p.head) * f * dt; p.vz += Math.cos(p.head) * f * dt; }
      this.pull(p, o); p.vx += o.x * dt; p.vy += o.y * dt; p.vz += o.z * dt; const h = o.h; p.c = o.c;
      if (p.kind === 'chunk' && !p.bond && o.c < 8) { /* loose rubble rubs together and settles into a glowing ring */
        const dx = p.x - h.x, dz = p.z - h.z, r = hyp(dx, dz) + 1e-6, L = Math.sign(dz * (p.vx - h.vx) - dx * (p.vz - h.vz)) || 1, v = this.circle(r, h.M), q = Math.min(1, .55 * dt); if (o.c > 2.6) { p.vx += (h.vx + dz / r * v * L * .985 - p.vx) * q; p.vz += (h.vz - dx / r * v * L * .985 - p.vz) * q; } p.vy -= (p.vy + p.y * 3) * q; }
      const s = hyp(p.vx, p.vy, p.vz); if (s > C) { const k = C / s; p.vx *= k; p.vy *= k; p.vz *= k; } if (s > top) top = s;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const r = hyp(p.x - h.x, p.y - h.y, p.z - h.z);
      if (r < h.rs * 1.06) { h.M = Math.min(3.2, h.M + p.m); h.rs = RS * h.M; h.fed += p.m; if (p.kind === 'ship') { p.dead = 1.6; if (this.on.shipLost) this.on.shipLost(); } else { eaten.add(p); if (p.B?.single) p.B.eaten = true; else if (p.B) p.B.ate = (p.B.ate || 0) + 1; } if (this.on.gulp) this.on.gulp(p, h); }
      else if (p.kind !== 'ship' && hyp(p.x, p.z) > FAR) { eaten.add(p); if (p.B?.single) p.B.escaped = true; }
    }
    this.drop(eaten); this.fast = Math.max(this.fast * .995, Math.min(1, top / C));
  }
  /* things bumping into things */
  hits() {
    const G = new Map(), cell = 2.4, key = (x, y, z) => (x + 64) * 16384 + (y + 64) * 128 + z + 64, L = this.ship && !this.ship.dead ? [...this.parts, this.ship] : this.parts, dead = new Set(), burst = [];
    for (const p of L) { const k = key(Math.floor(p.x / cell), Math.floor(p.y / cell), Math.floor(p.z / cell)); const a = G.get(k); a ? a.push(p) : G.set(k, [p]); }
    for (const p of L) { if (p.kind === 'chunk' && !p.bond) continue; const i = Math.floor(p.x / cell), j = Math.floor(p.y / cell), l = Math.floor(p.z / cell);
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const A = G.get(key(i + a, j + b, l + c)); if (!A) continue;
        for (const q of A) { if (q === p || q.B && q.B === p.B) continue; const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, R = p.r + q.r, d2 = dx * dx + dy * dy + dz * dz; if (d2 > R * R || d2 < 1e-9) continue;
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d, vn = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny + (q.vz - p.vz) * nz; if (vn >= 0) continue; const w = q.m / (p.m + q.m), J = -vn * 1.25;
          p.vx -= nx * J * w; p.vy -= ny * J * w; p.vz -= nz * J * w; q.vx += nx * J * (1 - w); q.vy += ny * J * (1 - w); q.vz += nz * J * (1 - w);
          if (vn < -6 && this.on.bang) this.on.bang(p, q, -vn);
          for (const e of [p, q]) if (e.kind === 'rock' && vn < -13 && !dead.has(e)) { dead.add(e); burst.push(e); } } } }
    if (burst.length) { this.drop(dead); for (const e of burst) this.dust(e, 7, 5); }
  }
  /* laps, closest approach, and whether a planet still counts as one */
  track(dt) {
    const c = this.centre();
    for (const B of this.bodies) {
      let x = 0, z = 0, n = 0; for (const p of B.parts) if (B.single || p.bond > 2) { x += p.x; z += p.z; n++; } B.solid = !B.single && B.bonds.length > B.n0 * .55; if (!n) continue; B.x = x / n; B.z = z / n;
      const dx = B.x - c.x, dz = B.z - c.z, a = Math.atan2(dz, dx), r = hyp(dx, dz); B.r = r; B.near = Math.min(B.near, r / c.rs); B.max = Math.max(B.max || 0, r);
      if (B.last != null) { let d = a - B.last; d = Math.atan2(Math.sin(d), Math.cos(d)); B.ang += d; } B.last = a; B.laps = Math.abs(B.ang) / (2 * Math.PI);
      if (!B.single && !B.torn && B.bonds.length < B.n0 * .4) { B.torn = true; if (this.on.torn) this.on.torn(B); }
    }
    const s = this.ship; if (s) { if (s.dead) { s.dead -= dt; if (s.dead <= 0) { const t = s.turn, g = s.gas; this.addShip(); this.ship.gas = g; this.ship.turn = t; } } else { const r = hyp(s.x - c.x, s.z - c.z); s.near = Math.min(s.near, r / c.rs); s.rr = r / c.rs; if (r > 62) { const k = (r - 62) * .9 * dt / r; s.vx -= (s.x - c.x) * k * 3; s.vz -= (s.z - c.z) * k * 3; } } }
    this.ripple *= Math.exp(-dt * .45);
  }
  /* where a throw would go, for the dotted line */
  guide(x, z, vx, vz, T = 1.1) { const p = { x, y: 0, z, vx, vy: 0, vz, B: null }, o = {}, out = []; for (let i = 0; i < T * 120; i++) { this.pull(p, o); p.vx += o.x / 120; p.vz += o.z / 120; p.x += p.vx / 120; p.z += p.vz / 120; if (o.c < 1.1) break; if (i % 6 === 5) out.push([p.x, p.z]); } return out; }
}
