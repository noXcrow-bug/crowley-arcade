/* What-If Lab: Moon Smasher physics. No drawing in here.
   A world is a pile of rock held together by nothing but its own gravity, which is true of real planets and big moons.
   - Every piece pulls on every other (Barnes-Hut tree, so far-off groups are treated as one).
   - Pieces push back when squeezed, rub, and turn the lost energy into heat.
   Nothing is scripted: craters, rings and new moons come out of those two rules. */
export const CAP = 1500, GP = .72, RAD = .5, FAR = 130;
const rnd = (a, b) => a + Math.random() * (b - a);
/* n pieces, m weight of each, core: how far out the heavy hot middle reaches */
export const WORLDS = { earth: { name: 'Blue planet', n: 620 }, lava: { name: 'Lava world', n: 620 }, ringed: { name: 'Ringed planet', n: 520, ring: 170 }, twins: { name: 'Twin worlds', n: 330 }, moon: { name: 'Little moon', n: 230 }, cloud: { name: 'Dust cloud', n: 640, cloud: .5 } };
export const ROCKS = { asteroid: { name: 'Asteroid', n: 24, m: 1 }, moon: { name: 'Moon', n: 110, m: 1 }, planet: { name: 'Planet', n: 330, m: 1 }, iron: { name: 'Iron ball', n: 45, m: 3 }, comet: { name: 'Ice comet', n: 60, m: .45 }, duck: { name: 'Giant duck', n: 130, m: .8 } };

function pile(n) { /* closest-packed pieces, nearest the middle first */
  const s = RAD * 2 * .98, a = s / Math.SQRT2, L = [], R = Math.ceil(Math.cbrt(n) * .95) + 3, o = [rnd(0, .5), rnd(0, .5), rnd(0, .5)];
  for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) for (let k = -R; k <= R; k++) if (!((i + j + k) & 1)) { const x = i * a + o[0], y = j * a + o[1], z = k * a + o[2]; L.push([x, y, z, Math.hypot(x, y, z)]); }
  return L.sort((p, q) => p[3] - q[3]).slice(0, n);
}
function duck(n) { const s = RAD * 2 * .98, a = s / Math.SQRT2, L = []; for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) for (let k = -9; k <= 9; k++) { if ((i + j + k) & 1) continue; const x = i * a, y = j * a, z = k * a, body = (x / 2.1) ** 2 + (y / 1.75) ** 2 + (z / 2.9) ** 2 < 1, head = (x / 1.5) ** 2 + ((y - 2.6) / 1.5) ** 2 + ((z - 1.6) / 1.5) ** 2 < 1, beak = Math.abs(x) < .8 && Math.abs(y - 2.4) < .45 && z > 2.9 && z < 4; if (body || head || beak) L.push([x, y, z, beak ? 2 : 1]); } return L; }

export class Sky {
  constructor() { const F = () => new Float64Array(CAP); for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'ax', 'ay', 'az', 'm', 'T', 'ox', 'oy', 'oz']) this[k] = F(); this.kind = new Uint8Array(CAP); this.src = new Int32Array(CAP); this.cl = new Int32Array(CAP); this.seed = new Float32Array(CAP); this.on = {};
    const Q = CAP * 6; this.tm = new Float64Array(Q); this.tx = new Float64Array(Q); this.ty = new Float64Array(Q); this.tz = new Float64Array(Q); this.ts = new Float64Array(Q); this.ch = new Int32Array(Q * 8); this.next = new Int32Array(CAP); this.clear(); }
  clear() { this.n = 0; this.t = 0; this.bodies = []; this.clumps = []; this.id = 0; this.c = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }; }
  /* kinds: 0 surface, 1 middle, 2 iron, 3 ice, 4 duck, 5 beak, 6 ring, 7 rock */
  ball(n, m, x, y, z, vx, vy, vz, skin, spin = 0) {
    const P = skin === 'duck' ? duck(n) : pile(n), id = ++this.id, R = Math.cbrt(P.length) * .56, need = this.n + P.length - CAP; if (need > 0) this.cull(need);
    let gx = 0, gy = 0, gz = 0; for (const p of P) { gx += p[0]; gy += p[1]; gz += p[2]; } gx /= P.length; gy /= P.length; gz /= P.length;
    for (const p of P) { if (this.n >= CAP) break; const i = this.n++, a = p[0] - gx, b = p[1] - gy, c = p[2] - gz; this.x[i] = x + a; this.y[i] = y + b; this.z[i] = z + c; this.vx[i] = vx + c * spin; this.vy[i] = vy; this.vz[i] = vz - a * spin; this.m[i] = m; this.ox[i] = a / R; this.oy[i] = b / R; this.oz[i] = c / R; const d = Math.hypot(a, b, c) / R; this.src[i] = id; this.seed[i] = Math.random(); this.kind[i] = skin === 'duck' ? (p[3] === 2 ? 5 : 4) : skin === 'iron' ? 2 : skin === 'comet' ? 3 : skin === 'rock' ? 7 : d < .72 ? 1 : 0; this.T[i] = this.kind[i] === 1 ? .42 * (1 - d * .6) : 0; }
    const B = { id, n: P.length, m: P.length * m, R, skin }; this.bodies.push(B); return B;
  }
  world(k) {
    this.clear(); const W = WORLDS[k]; if (W.cloud) return this.cloud(W.n, W.cloud); if (k === 'twins') { const d = 9.5, M = W.n * GP, v = Math.sqrt(M / (4 * d)); this.ball(W.n, 1, -d, 0, 0, 0, 0, v, 'earth'); this.ball(W.n, 1, d, 0, 0, 0, 0, -v, 'lava'); } else this.ball(W.n, 1, 0, 0, 0, 0, 0, 0, k === 'ringed' ? 'gas' : k, k === 'moon' ? .1 : .35);
    this.settle(k === 'twins'); if (W.ring) { const M = W.n * GP, id = ++this.id; for (const r of [8.8, 10.1, 11.4, 12.7]) for (let q = 0, c = Math.floor(6.283 * r / 1.55); q < c; q++) { const a = q / c * 6.283 + r, v = Math.sqrt(M / r), i = this.n++; this.x[i] = Math.cos(a) * r; this.z[i] = Math.sin(a) * r; this.y[i] = rnd(-.02, .02); this.vx[i] = Math.sin(a) * v; this.vz[i] = -Math.cos(a) * v; this.vy[i] = 0; this.m[i] = .12; this.T[i] = 0; this.kind[i] = 6; this.src[i] = id; this.seed[i] = Math.random(); } }
    this.start = 0; for (let i = 0; i < this.n; i++) this.start += this.m[i]; this.group(); this.big0 = this.clumps[0].m; this.t = 0;
  }
  /* loose rock, slowly turning. Gravity does the rest */
  cloud(n, w) { const R = 13, id = ++this.id, s = 1.9, a = s / Math.SQRT2, L = []; for (let i = -14; i <= 14; i++) for (let j = -14; j <= 14; j++) for (let k = -14; k <= 14; k++) { if ((i + j + k) & 1) continue; const x = i * a, y = j * a, z = k * a; if (x * x + z * z + (y * 1.7) ** 2 < R * R) L.push([x, y, z]); } L.sort(() => Math.random() - .5); for (const p of L.slice(0, n)) { const i = this.n++; this.x[i] = p[0] + rnd(-.4, .4); this.y[i] = p[1] + rnd(-.4, .4); this.z[i] = p[2] + rnd(-.4, .4); this.vx[i] = p[2] * w + rnd(-.8, .8); this.vz[i] = -p[0] * w + rnd(-.8, .8); this.vy[i] = rnd(-.5, .5); this.m[i] = 1; this.T[i] = 0; this.kind[i] = 7; this.src[i] = id; this.seed[i] = Math.random(); this.ox[i] = p[0] / R; this.oy[i] = p[1] / R; this.oz[i] = p[2] / R; } this.start = this.n; this.group(); this.big0 = this.start; this.t = 0; }
  /* let a new world squash itself into shape before anyone sees it */
  settle(two) { const s = {}; for (const B of this.bodies) s[B.id] = B; const T = this.T.slice(0, this.n); for (let k = 0; k < 90; k++) { this.sub(1 / 120); const c = {}; for (let i = 0; i < this.n; i++) { const q = c[this.src[i]] || (c[this.src[i]] = [0, 0, 0, 0, 0, 0, 0]); q[0]++; q[1] += this.vx[i]; q[2] += this.vy[i]; q[3] += this.vz[i]; q[4] += this.x[i]; q[5] += this.y[i]; q[6] += this.z[i]; } for (let i = 0; i < this.n; i++) { const q = c[this.src[i]], w = two ? 0 : this.bodies[0].skin === 'moon' ? .1 : .35, rx = this.x[i] - q[4] / q[0], rz = this.z[i] - q[6] / q[0], gx = q[1] / q[0] + rz * w, gy = q[2] / q[0], gz = q[3] / q[0] - rx * w; this.vx[i] += (gx - this.vx[i]) * .12; this.vy[i] += (gy - this.vy[i]) * .12; this.vz[i] += (gz - this.vz[i]) * .12; } } this.T.set(T); }
  throwIt(k, x, y, z, vx, vy, vz) { const R = ROCKS[k]; return this.ball(R.n, R.m, x, y, z, vx, vy, vz, k === 'asteroid' || k === 'moon' ? 'rock' : k === 'planet' ? 'lava2' : k, 0); }
  escape() { const c = this.clumps[0]; return c ? Math.sqrt(2 * GP * c.m / Math.max(1, c.R)) : 10; }
  drop(i) { const j = --this.n; if (i !== j) for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'ax', 'ay', 'az', 'm', 'T', 'ox', 'oy', 'oz', 'kind', 'src', 'cl', 'seed']) this[k][i] = this[k][j]; }
  cull(k) { const b = this.clumps[0]; const L = Array.from({ length: this.n }, (_, i) => i).filter(i => !b || this.cl[i] !== b.id).sort((p, q) => Math.hypot(this.x[q], this.y[q], this.z[q]) - Math.hypot(this.x[p], this.y[p], this.z[p])).slice(0, k).sort((a, b) => b - a); for (const i of L) this.drop(i); }

  tree() {
    const { x, y, z, m, n, tm, tx, ty, tz, ts, ch, next } = this; let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { lo = Math.min(lo, x[i], y[i], z[i]); hi = Math.max(hi, x[i], y[i], z[i]); }
    const S = (hi - lo) * .5 + .01, mid = (hi + lo) * .5; let c = 1; const Q = ts.length; ch.fill(0, 0, 8); tm[0] = tx[0] = ty[0] = tz[0] = 0; ts[0] = S * 2;
    /* child: 0 empty, >0 node, <0 piece -(i+1) */
    for (let i = 0; i < n; i++) { let q = 0, cx = mid, cy = mid, cz = mid, h = S, d = 0; next[i] = -1;
      for (;;) { tm[q] += m[i]; tx[q] += x[i] * m[i]; ty[q] += y[i] * m[i]; tz[q] += z[i] * m[i]; const o = (x[i] > cx) | (y[i] > cy) << 1 | (z[i] > cz) << 2, k = q * 8 + o, e = ch[k]; if (!e) { ch[k] = -(i + 1); break; }
        const nh = h * .5, nx = cx + (o & 1 ? nh : -nh), ny = cy + (o & 2 ? nh : -nh), nz = cz + (o & 4 ? nh : -nh); if (e > 0) { q = e; cx = nx; cy = ny; cz = nz; h = nh; d++; continue; }
        const j = -e - 1; if (d > 24 || c >= Q - 1) { next[i] = next[j]; next[j] = i; break; } const w = c++; ch.fill(0, w * 8, w * 8 + 8); tm[w] = m[j]; tx[w] = x[j] * m[j]; ty[w] = y[j] * m[j]; tz[w] = z[j] * m[j]; let l = next[j]; while (l >= 0) { tm[w] += m[l]; tx[w] += x[l] * m[l]; ty[w] += y[l] * m[l]; tz[w] += z[l] * m[l]; l = next[l]; } ts[w] = h; ch[w * 8 + ((x[j] > nx) | (y[j] > ny) << 1 | (z[j] > nz) << 2)] = e; ch[k] = w; q = w; cx = nx; cy = ny; cz = nz; h = nh; d++; } }
    for (let q = 0; q < c; q++) { const k = 1 / tm[q]; tx[q] *= k; ty[q] *= k; tz[q] *= k; }
  }
  gravity() {
    this.tree(); const { x, y, z, m, ax, ay, az, n, tm, tx, ty, tz, ts, ch, next } = this, st = Sky.st || (Sky.st = new Int32Array(512)), th = .62, e2 = .3;
    for (let i = 0; i < n; i++) { let sp = 0, gx = 0, gy = 0, gz = 0; st[sp++] = 0; const X = x[i], Y = y[i], Z = z[i];
      while (sp) { const q = st[--sp]; const dx = tx[q] - X, dy = ty[q] - Y, dz = tz[q] - Z, r2 = dx * dx + dy * dy + dz * dz; if (ts[q] * ts[q] < th * r2) { const r = r2 + e2, f = GP * tm[q] / (r * Math.sqrt(r)); gx += dx * f; gy += dy * f; gz += dz * f; continue; }
        for (let o = q * 8, e = o + 8; o < e; o++) { const c = ch[o]; if (!c) continue; if (c > 0) st[sp++] = c; else for (let j = -c - 1; j >= 0; j = next[j]) if (j !== i) { const ex = x[j] - X, ey = y[j] - Y, ez = z[j] - Z, r = ex * ex + ey * ey + ez * ez + e2, f = GP * m[j] / (r * Math.sqrt(r)); gx += ex * f; gy += ey * f; gz += ez * f; } } }
      ax[i] = gx; ay[i] = gy; az[i] = gz; }
  }
  grid(cell) { const G = this.G || (this.G = new Int32Array(8192)), N = this.gn || (this.gn = new Int32Array(CAP)); G.fill(-1); for (let i = 0; i < this.n; i++) { const h = this.key(Math.floor(this.x[i] / cell), Math.floor(this.y[i] / cell), Math.floor(this.z[i] / cell)); N[i] = G[h]; G[h] = i; } }
  key(a, b, c) { return ((a * 73856093) ^ (b * 19349663) ^ (c * 83492791)) & 8191; }
  touch(dt) {
    const { x, y, z, vx, vy, vz, m, T, n } = this, D = RAD * 2, D2 = D * D; this.grid(D); const G = this.G, N = this.gn, seen = new Int32Array(27); let bang = 0;
    for (let i = 0; i < n; i++) { const a = Math.floor(x[i] / D), b = Math.floor(y[i] / D), c = Math.floor(z[i] / D); let ns = 0;
      for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) for (let s = -1; s < 2; s++) { const h = this.key(a + p, b + q, c + s); let dup = 0; for (let u = 0; u < ns; u++) if (seen[u] === h) { dup = 1; break; } if (dup) continue; seen[ns++] = h;
        for (let j = G[h]; j >= 0; j = N[j]) { if (j <= i) continue; const dx = x[j] - x[i], dy = y[j] - y[i], dz = z[j] - z[i], d2 = dx * dx + dy * dy + dz * dz; if (d2 >= D2 || d2 < 1e-10) continue; const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d, o = D - d, rx = vx[j] - vx[i], ry = vy[j] - vy[i], rz = vz[j] - vz[i], vn = rx * nx + ry * ny + rz * nz, mu = m[i] * m[j] / (m[i] + m[j]);
          const push = (2600 * o + 5200 * o * o) * dt, soft = vn < 0 ? .16 : .05, kill = -vn * soft, J = (push * .5 + kill) * mu * 1; /* only along the line between them, so spin is never lost */ const jx = nx * J, jy = ny * J, jz = nz * J, ia = 1 / m[i], ib = 1 / m[j]; vx[i] -= jx * ia; vy[i] -= jy * ia; vz[i] -= jz * ia; vx[j] += jx * ib; vy[j] += jy * ib; vz[j] += jz * ib;
          /* energy lost to squashing and rubbing comes back as heat */
          const lost = mu * vn * vn * soft * (1 - soft * .5), q0 = lost / 105; if (lost > .02) { T[i] += q0 * .5 * ia; T[j] += q0 * .5 * ib; } if (vn < -7 && this.src[i] !== this.src[j]) { bang += -vn * mu; this.bx = x[i]; this.by = y[i]; this.bz = z[i]; }
          if (T[i] !== T[j]) { const w = (T[i] - T[j]) * .012; T[i] -= w; T[j] += w; } } } }
    this.bang = (this.bang || 0) + bang;
  }
  sub(dt, g = true) { if (g) this.gravity(); const { x, y, z, vx, vy, vz, ax, ay, az, T, n } = this; for (let i = 0; i < n; i++) { vx[i] += ax[i] * dt; vy[i] += ay[i] * dt; vz[i] += az[i] * dt; } this.touch(dt); for (let i = 0; i < n; i++) { x[i] += vx[i] * dt; y[i] += vy[i] * dt; z[i] += vz[i] * dt; const t = Math.min(2.2, T[i]); T[i] = t - dt * (.03 * t + .05 * t * t * t); if (this.kind[i] === 1 && T[i] < .16) T[i] = .16; } }
  step(dt) { this.bang = 0; this.sub(dt / 2); this.sub(dt / 2, false); this.t += dt; if (this.bang && this.on.bang) this.on.bang(this.bang, this.bx, this.by, this.bz); for (let i = this.n - 1; i >= 0; i--) if (Math.hypot(this.x[i] - this.c.x, this.y[i] - this.c.y, this.z[i] - this.c.z) > FAR) this.drop(i); if ((this.gt = (this.gt || 0) + dt) > .25) { this.gt = 0; this.group(); } }
  /* who is touching whom: finds the main world, moons and loose bits */
  group() {
    const n = this.n, p = this.cl, D = RAD * 2 * 1.18; for (let i = 0; i < n; i++) p[i] = i; const f = i => { while (p[i] !== i) { p[i] = p[p[i]]; i = p[i]; } return i; }; this.grid(D);
    for (let i = 0; i < n; i++) { const a = Math.floor(this.x[i] / D), b = Math.floor(this.y[i] / D), c = Math.floor(this.z[i] / D); for (let q = -1; q < 2; q++) for (let r = -1; r < 2; r++) for (let s = -1; s < 2; s++) for (let j = this.G[this.key(a + q, b + r, c + s)]; j >= 0; j = this.gn[j]) if (j > i && (this.x[j] - this.x[i]) ** 2 + (this.y[j] - this.y[i]) ** 2 + (this.z[j] - this.z[i]) ** 2 < D * D) { const u = f(i), v = f(j); if (u !== v) p[Math.max(u, v)] = Math.min(u, v); } }
    const M = new Map(); for (let i = 0; i < n; i++) { const r = p[i] = f(i); let c = M.get(r); if (!c) M.set(r, c = { id: r, n: 0, m: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }); const w = this.m[i]; c.n++; c.m += w; c.x += this.x[i] * w; c.y += this.y[i] * w; c.z += this.z[i] * w; c.vx += this.vx[i] * w; c.vy += this.vy[i] * w; c.vz += this.vz[i] * w; }
    const L = [...M.values()]; for (const c of L) { for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz']) c[k] /= c.m; c.R = Math.cbrt(c.n) * .56; } L.sort((a, b) => b.m - a.m); this.clumps = L; const B = L[0]; if (!B) return; this.c = B;
    /* which of the others are truly in orbit: bound, and their closest approach clears the surface */
    this.moons = []; this.ringN = 0; this.lostM = 0; for (const c of L.slice(1)) { const dx = c.x - B.x, dy = c.y - B.y, dz = c.z - B.z, wx = c.vx - B.vx, wy = c.vy - B.vy, wz = c.vz - B.vz, r = Math.hypot(dx, dy, dz), mu = GP * (B.m + c.m), E = (wx * wx + wy * wy + wz * wz) / 2 - mu / r, hx = dy * wz - dz * wy, hy = dz * wx - dx * wz, hz = dx * wy - dy * wx, h2 = hx * hx + hy * hy + hz * hz, e = Math.sqrt(Math.max(0, 1 + 2 * E * h2 / (mu * mu))), peri = h2 / mu / (1 + e); c.orbit = E < 0 && peri > B.R + c.R * .8; c.gone = E >= 0; if (c.gone) this.lostM += c.m; if (c.orbit) { if (c.n >= 8) this.moons.push(c); else this.ringN += c.n; } }
  }
  spin(w) { const B = this.clumps[0]; if (!B) return; for (let i = 0; i < this.n; i++) if (this.cl[i] === B.id) { const dx = this.x[i] - B.x, dz = this.z[i] - B.z; this.vx[i] += dz * w; this.vz[i] -= dx * w; } }
  turnRate() { const B = this.clumps[0]; let L = 0, I = 1e-9; for (let i = 0; i < this.n; i++) if (this.cl[i] === B.id) { const dx = this.x[i] - B.x, dz = this.z[i] - B.z, w = this.m[i]; L += w * (dz * (this.vx[i] - B.vx) - dx * (this.vz[i] - B.vz)); I += w * (dx * dx + dz * dz); } return L / I; }
}
