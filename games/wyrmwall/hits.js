/* Wyrmwall hits: a shot is tested against the dragon as it is drawn, in the dragon's own space.
   Body, neck, tail, head, legs and wing bones are rounded tubes of their real thickness; wing skin is its real triangles. */
const HT = { a: V3(), b: V3(), d: V3(), u: V3(), w: V3(), c: V3(), e1: V3(), e2: V3(), p: V3(), q: V3(), g: V3(), im: new T.Matrix4() };
/* where along a-b (0 to 1) the shot first comes within r of the tube p-q, or -1 */
function segTube(a, d, p, q, r) {
  const u = d, v = HT.u.subVectors(q, p), w = HT.w.subVectors(a, p), A = u.dot(u), B = u.dot(v), C = v.dot(v), D = u.dot(w), E = v.dot(w), den = A * C - B * B; let s = den > 1e-9 ? clamp((B * E - C * D) / den, 0, 1) : clamp(-D / A, 0, 1), t = C > 1e-9 ? (B * s + E) / C : 0;
  if (t < 0) { t = 0; s = clamp(-D / A, 0, 1); } else if (t > 1) { t = 1; s = clamp((B - D) / A, 0, 1); } const x = w.x + u.x * s - v.x * t, y = w.y + u.y * s - v.y * t, z = w.z + u.z * s - v.z * t, m = x * x + y * y + z * z; if (m > r * r) return -1; return Math.max(0, s - Math.sqrt((r * r - m) / A));
}
function segTri(a, d, P, i, j, k) {
  const e1 = HT.e1.set(P[j] - P[i], P[j + 1] - P[i + 1], P[j + 2] - P[i + 2]), e2 = HT.e2.set(P[k] - P[i], P[k + 1] - P[i + 1], P[k + 2] - P[i + 2]), p = HT.p.crossVectors(d, e2), det = e1.dot(p); if (Math.abs(det) < 1e-10) return -1; const f = 1 / det, s = HT.w.set(a.x - P[i], a.y - P[i + 1], a.z - P[i + 2]), u = s.dot(p) * f; if (u < 0 || u > 1) return -1; const q = HT.q.crossVectors(s, e1), v = d.dot(q) * f; if (v < 0 || u + v > 1) return -1; const t = e2.dot(q) * f; return t >= 0 && t <= 1 ? t : -1;
}
/* a to b is this step of the shot. The start is taken in the dragon's place one step ago, so a fast dragon cannot slip between steps */
function hitDragon(D, a, b, pad) {
  const B = D.b, S = B.S, M = D.g.matrixWorld, z = D.g.scale.x, r0 = pad / z; HT.im.copy(M).invert(); const la = HT.a.copy(a).applyMatrix4(D.inv0 || HT.im), lb = HT.b.copy(b).applyMatrix4(HT.im), d = HT.d.subVectors(lb, la); if (segTube(la, d, V0, V0, 12.5) < 0) return null; let best = 2, part = null; const put = (s, n) => { if (s >= 0 && s < best) { best = s; part = n; } };
  for (let i = 0; i < DR - 1; i += 1) put(segTube(la, d, S[i].p, S[i + 1].p, (S[i].R + S[i + 1].R) * (B.d.plates && i > 6 && i < 33 ? .53 : .47) + r0), i < 13 ? 'neck' : i < 28 ? 'body' : 'tail');
  if (B.cage && B.cage.visible) { const c = B.cage.position; put(segTube(la, d, HT.c.set(c.x, c.y, c.z - .55), HT.g.set(c.x, c.y, c.z + .55), 1.12 + r0), 'tail'); }
  const h = S[0], h0 = HT.c.copy(h.p).addScaledVector(h.t, .15).addScaledVector(h.u, .14).clone(), h1 = h0.clone().addScaledVector(h.t, .55), h2 = h0.clone().addScaledVector(h.t, 1.45).addScaledVector(h.u, -.12), s1 = segTube(la, d, h0, h1, .36 * (D.b.hs || 1) + r0), s2 = segTube(la, d, h1, h2, .22 * (D.b.hs || 1) + r0), hs = s1 < 0 ? s2 : s2 < 0 ? s1 : Math.min(s1, s2); if (hs >= 0 && hs <= best + .6 / (d.length() + .01)) { best = hs; part = 'head'; }
  for (const W of B.w) { put(segTube(la, d, W[0], W[1], .2 + r0), 'wing'); put(segTube(la, d, W[1], W[2], .14 + r0), 'wing'); for (let f = 3; f < 7; f++) put(segTube(la, d, W[2], W[f], .05 + r0), 'wing'); }
  for (const L of B.legs) { put(segTube(la, d, L[0], L[1], .3 + r0), 'tail'); put(segTube(la, d, L[1], L[2], .17 + r0), 'tail'); put(segTube(la, d, L[2], L[3], .13 + r0), 'tail'); }
  const I = B.wg.index.array, P = B.WP; for (let i = 0; i < I.length; i += 3) put(segTri(la, d, P, I[i] * 3, I[i + 1] * 3, I[i + 2] * 3), 'wing'); return part ? { s: best, part } : null;
}
const V0 = V3();
/* your own castle stops your own shots: the wall and walkway, the weapon deck, the gatehouse towers, turrets, corner towers and keep */
function stoneAt(x, y, z) {
  const ax = Math.abs(x); if (y < 0 || z < 0 || ax > 44) return false; if (z < 5.1 && ax < 36) { if (Math.abs(ax - 12) < 1.5 && z < 1.5) return y < 8.4; if (y > 6) return false; const w = WL.find(w => x >= w.x0 && x < w.x1); return !(w && w.down && Math.abs(x - w.cx) < 4.3); }
  if (ax < 8 && z >= 5 && z < 12.1) return y < 9.9; if (z > 30 && ax < 12 && z < 46) return y < 20; if (Math.hypot(ax - 39, z - 2) < 4.4) return y < 13; for (const t of [-21, 21, 30]) if (Math.hypot(x - t, z - 8.4) < 2.1) return y < 9.3; return false;
}
/* how far along a shot's step the first stone is, or -1 */
function stoneHit(a, D, L) { if (a.z + D.z * L < 0 && a.z < 0) return -1; for (let s = 0; s <= L; s += .35) if (stoneAt(a.x + D.x * s, a.y + D.y * s, a.z + D.z * s)) return s; return -1; }
/* the sight finds its own range, so a shot goes where the crosshair sits at the distance of the dragon nearest to it */
function zeroed(o, tgt, speed, g) { const d = tgt.clone().sub(o), t = d.length() / speed; d.y += .5 * g * t * t; return d.normalize(); }
