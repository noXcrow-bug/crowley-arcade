/* What-If Lab: Light Bender physics. No drawing in here.
   Rays are traced exactly: Snell's law at every surface, the Fresnel equations for how much bounces off,
   and one ray per colour, because glass bends each colour by a different amount. */
export const HX = 28, HZ = 18, SPREAD = 4;
/* seven colours that add up to white: nm, rgb */
export const WAVES = [[650, [1, .05, .02]], [600, [.62, .3, 0]], [575, [.4, .42, 0]], [535, [.04, .9, .1]], [490, [0, .4, .45]], [455, [.05, .12, .95]], [415, [.36, 0, .72]]];
export const SUM = WAVES.reduce((a, w) => a.map((v, i) => v + w[1][i]), [0, 0, 0]);
export const ROOMS = { air: { name: 'Air', n: 1 }, water: { name: 'Water', n: 1.333 }, oil: { name: 'Oil', n: 1.517, B: .0042 } };
const poly = p => { const e = []; let area = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; area += a[0] * b[1] - b[0] * a[1]; }); if (area < 0) p = [...p].reverse(); p.forEach((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); e.push({ a, b, n: [(b[1] - a[1]) / l, -(b[0] - a[0]) / l] }); }); return { edges: e, outline: p }; };
const arcPts = (c, r, a0, a1, k = 20) => Array.from({ length: k + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / k; return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]; });
const lens = (h, R) => { const d = Math.sqrt(R * R - h * h), a = Math.asin(h / R); return { edges: [{ c: [-d, 0], r: R, out: 1, x: 1 }, { c: [d, 0], r: R, out: 1, x: -1 }], h, outline: [...arcPts([-d, 0], R, -a, a), ...arcPts([d, 0], R, Math.PI - a, Math.PI + a)] }; };
const spreader = (h, R, w) => { const d = Math.sqrt(R * R - h * h), a = Math.asin(h / R), e = w + R; return { edges: [{ c: [e, 0], r: R, out: -1, x: -1, lim: h }, { c: [-e, 0], r: R, out: -1, x: 1, lim: h }, ...[-1, 1].map(s => ({ a: [-(e - d), s * h], b: [e - d, s * h], n: [0, s] }))], outline: [...arcPts([e, 0], R, Math.PI + a, Math.PI - a), ...arcPts([-e, 0], R, a, -a)] }; };
export const GLASS = {
  prism:   { name: 'Prism',       n: 1.517, B: .0042, shape: poly([[0, 4.2], [-3.64, -2.1], [3.64, -2.1]]), r: 4 },
  lens:    { name: 'Magnifier',   n: 1.517, B: .0042, shape: lens(5, 9), r: 5 },
  spread:  { name: 'Spreader',    n: 1.517, B: .0042, shape: spreader(4.4, 9, .7), r: 4.4 },
  block:   { name: 'Glass block', n: 1.517, B: .0042, shape: poly([[-5, -2], [5, -2], [5, 2], [-5, 2]]), r: 5 },
  drop:    { name: 'Water ball',  n: 1.333, B: .0031, shape: { edges: [{ c: [0, 0], r: 3.2, out: 1 }], outline: arcPts([0, 0], 3.2, 0, Math.PI * 2, 44).slice(0, -1) }, r: 3.2 },
  diamond: { name: 'Diamond',     n: 2.417, B: .013, shape: poly([[-2, 2.2], [2, 2.2], [3.7, .7], [0, -3.2], [-3.7, .7]]), r: 3.4 },
  mirror:  { name: 'Mirror',      mirror: 1, shape: poly([[-4, -.3], [4, -.3], [4, .3], [-4, .3]]), r: 4 },
  wall:    { name: 'Wood wall',   wall: 1, shape: poly([[-5, -.7], [5, -.7], [5, .7], [-5, .7]]), r: 5 }
};
/* what each balloon lets through: it is that colour because it soaks up all the others */
export const PASS = { red: w => w[0] >= 598, green: w => w[0] > 505 && w[0] < 580, blue: w => w[0] < 500, black: () => false };
export const index = (k, nm) => { const G = GLASS[k]; return G.n + SPREAD * G.B * (1e6 / (nm * nm) - 1e6 / (550 * 550)); };

export class Bench {
  constructor() { this.items = []; this.room = 'air'; }
  add(kind, x, z, a = 0, o = {}) { const t = { kind, x, z, a, heat: 0, got: 0, ...o }; this.items.push(t); return t; }
  remove(t) { this.items = this.items.filter(q => q !== t); }
  /* nearest surface along a ray */
  hit(x, z, dx, dz) {
    let best = null, bt = 1e9; const eps = 1e-5;
    for (const t of this.items) {
      const G = GLASS[t.kind], px = x - t.x, pz = z - t.z;
      if (!G) { if (t.kind === 'laser' || t.gone) continue; const r = t.r, b = px * dx + pz * dz, c = px * px + pz * pz - r * r, D = b * b - c; if (D < 0) continue; const s = -b - Math.sqrt(D); if (s > eps && s < bt) { bt = s; best = { t, s, target: 1 }; } continue; }
      if (px * px + pz * pz > (G.r + 80) ** 2) continue; const co = Math.cos(t.a), si = Math.sin(t.a), lx = px * co + pz * si, lz = -px * si + pz * co, ux = dx * co + dz * si, uz = -dx * si + dz * co;
      for (const e of G.shape.edges) {
        if (e.r) { const qx = lx - e.c[0], qz = lz - e.c[1], b = qx * ux + qz * uz, c = qx * qx + qz * qz - e.r * e.r, D = b * b - c; if (D < 0) continue; const q = Math.sqrt(D);
          for (const s of [-b - q, -b + q]) { if (s < eps || s >= bt) continue; const hx = lx + ux * s, hz = lz + uz * s; if (e.x && (hx - e.c[0]) * e.x < 0) continue; if (e.x && !e.lim && hx * e.x < -1e-9) continue; if (e.lim && Math.abs(hz) > e.lim) continue; const nx = (hx - e.c[0]) / e.r * e.out, nz = (hz - e.c[1]) / e.r * e.out; bt = s; best = { t, s, nx: nx * co - nz * si, nz: nx * si + nz * co }; } }
        else { const den = ux * e.n[0] + uz * e.n[1]; if (Math.abs(den) < 1e-9) continue; const s = ((e.a[0] - lx) * e.n[0] + (e.a[1] - lz) * e.n[1]) / den; if (s < eps || s >= bt) continue; const hx = lx + ux * s, hz = lz + uz * s, ex = e.b[0] - e.a[0], ez = e.b[1] - e.a[1], k = ((hx - e.a[0]) * ex + (hz - e.a[1]) * ez) / (ex * ex + ez * ez); if (k < 0 || k > 1) continue; bt = s; best = { t, s, nx: e.n[0] * co - e.n[1] * si, nz: e.n[0] * si + e.n[1] * co }; }
      }
    }
    /* the edge of the table */
    const ex = dx > 0 ? (HX - x) / dx : dx < 0 ? (-HX - x) / dx : 1e9, ez = dz > 0 ? (HZ - z) / dz : dz < 0 ? (-HZ - z) / dz : 1e9, s = Math.min(ex, ez); if (s < bt) return { s: Math.max(0, s), edge: 1 }; return best;
  }
  /* follow every ray; segs: x1 z1 x2 z2 wave weight optical-start index */
  trace(max = 5200) {
    const segs = [], RM = ROOMS[this.room]; let traps = 0, rainbow = 0; const fan = new Map(); for (const t of this.items) { t.got = 0; t.from = null; t.rays = new Set(); }
    for (const L of this.items) { if (L.kind !== 'laser' || L.off) continue; const co = Math.cos(L.a), si = Math.sin(L.a), W = WAVES.map((w, i) => i).filter(i => L.colour === 'white' || L.colour === 'wide' || ({ red: 0, green: 3, blue: 5 })[L.colour] === i), wide = L.colour === 'wide' ? 7 : 1;
      for (let k = 0; k < wide; k++) { const off = (k - (wide - 1) / 2) * 1.05; for (const wi of W) { const n0 = RM.n + (RM.B || 0) * SPREAD * (1e6 / WAVES[wi][0] ** 2 - 1e6 / 302500);
        const st = [{ x: L.x + co * 2.3 - si * off, z: L.z + si * 2.3 + co * off, dx: co, dz: si, p: 1 / wide * (L.colour === 'wide' ? 2.2 : 1), o: 0, d: 0, inn: null, b: 0, bent: 0, thru: null }];
        while (st.length && segs.length < max) { const r = st.pop(), h = this.hit(r.x, r.z, r.dx, r.dz); if (!h) continue; const n = r.inn ? index(r.inn.kind, WAVES[wi][0]) : n0, x = r.x + r.dx * h.s, z = r.z + r.dz * h.s; segs.push([r.x, r.z, x, z, wi, r.p, r.o, n]); const o = r.o + h.s * n;
          if (h.edge) { if (r.bent && r.p > .25 && L.colour === 'white') { let f = fan.get(L); if (!f) fan.set(L, f = {}); f[wi] = [r.dx, r.dz, x, z]; } continue; } const t = h.t, pw = WAVES[wi][1][0] + WAVES[wi][1][1] + WAVES[wi][1][2];
          if (h.target) { const pass = PASS[t.colour] && PASS[t.colour](WAVES[wi]); t.got += r.p * (pass ? .02 : 1) * (W.length > 1 ? 1 / 7 : 1); if (!pass && r.p > .02) { t.rays.add(k); if (r.thru) t.from = r.thru; } if (pass) { const b = 2 * Math.sqrt(Math.max(0, t.r * t.r - ((x - t.x) * r.dz - (z - t.z) * r.dx) ** 2)); st.push({ ...r, thru: t, x: x + r.dx * (b + 1e-3), z: z + r.dz * (b + 1e-3), p: r.p * .9, o: o + b, d: r.d + 1 }); segs.push([x, z, x + r.dx * b, z + r.dz * b, wi, r.p * .6, o, n]); } continue; }
          const G = GLASS[t.kind]; if (G.wall) continue; let nx = h.nx, nz = h.nz, c = -(r.dx * nx + r.dz * nz); const entering = c > 0; if (!entering) { nx = -nx; nz = -nz; c = -c; } const rx = r.dx + 2 * c * nx, rz = r.dz + 2 * c * nz; if (r.d > 34) continue;
          if (G.mirror) { if (entering) st.push({ ...r, x, z, dx: rx, dz: rz, p: r.p * .96, o, d: r.d + 1 }); continue; }
          const n1 = n, n2 = entering ? index(t.kind, WAVES[wi][0]) : n0, q = n1 / n2, s2 = q * q * (1 - c * c);
          if (s2 >= 1) { traps = Math.max(traps, r.b + 1); st.push({ ...r, x, z, dx: rx, dz: rz, p: r.p * .985, o, d: r.d + 1, b: r.b + 1 }); continue; }
          const c2 = Math.sqrt(1 - s2), rs = (n1 * c - n2 * c2) / (n1 * c + n2 * c2), rp = (n1 * c2 - n2 * c) / (n1 * c2 + n2 * c), F = (rs * rs + rp * rp) / 2;
          if (r.p * F > .006) st.push({ ...r, x, z, dx: rx, dz: rz, p: r.p * F, o, d: r.d + 1, b: entering ? 0 : r.b }); st.push({ x, z, dx: q * r.dx + (q * c - c2) * nx, dz: q * r.dz + (q * c - c2) * nz, p: r.p * (1 - F), o, d: r.d + 1, inn: entering ? t : null, b: 0, bent: 1, thru: r.thru });
        } } } }
    for (const f of fan.values()) if (Object.keys(f).length === 7 && Math.hypot(f[0][2] - f[6][2], f[0][3] - f[6][3]) > 3.2) rainbow = 1;
    this.segs = segs; this.traps = traps; this.rainbow = rainbow; return segs;
  }
}
