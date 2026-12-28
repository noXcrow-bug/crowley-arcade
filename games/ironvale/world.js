'use strict';
/* Ironvale — world: generation, biomes, structures, light, meshing, physics */
const W = 256, H = 96, D = 256, CS = 16, NC = W / CS, OFF = 24, SEA = 12 + OFF, CX = 128, CZ = 128;
const N3 = W * H * D;
const world = new Uint8Array(N3), sky = new Uint8Array(N3), blk = new Uint8Array(N3);
const idx = (x, y, z) => (y * D + z) * W + x;
function get(x, y, z) { if (y < 0) return 15; if (y >= H || x < 0 || z < 0 || x >= W || z >= D) return 0; return world[(y * D + z) * W + x]; }
const OPQ = new Uint8Array(256), NSL = new Uint8Array(256), EMI = new Uint8Array(256), PLN = new Uint8Array(256), WAT = new Uint8Array(256), CUT = new Uint8Array(256), DOOR = new Uint8Array(256), GLW = new Uint8Array(256), LAVA = new Uint8Array(256);
for (let i = 1; i < NBL; i++) { const b = BL[i]; if (!b) continue; PLN[i] = b.pl ? 1 : 0; WAT[i] = b.wt ? 1 : 0; CUT[i] = (b.tr && !b.wt) ? 1 : 0; OPQ[i] = (b.tr || b.pl) ? 0 : 1; NSL[i] = b.ns ? 1 : 0; EMI[i] = b.lt || 0; DOOR[i] = b.door ? 1 : 0; GLW[i] = b.gl ? 1 : 0; LAVA[i] = b.lava ? 1 : 0; }
function isSolid(x, y, z, mob) { if (x < 0 || z < 0 || x >= W || z >= D || y < 0) return true; if (y >= H) return false; const id = world[(y * D + z) * W + x]; if (!id) return false; if (NSL[id]) return !!(mob && DOOR[id]); return true; }

/* ---------- generation ---------- */
// The surface is the same as the 64-high world, lifted by OFF blocks, so old saves keep their land; the new depth below holds caves.
const BT = [48, 80, 108, 138];
const biomeMap = new Uint8Array(W * D), heightMap = new Int16Array(W * D), prot = new Uint8Array(W * D);
const biomeVal = (x, z, sd) => Math.hypot(x - CX, z - CZ) + (noise2(x * .025, z * .025, sd + 77) - .5) * 34;
const biomeOf = v => v < BT[0] ? 0 : v < BT[1] ? 1 : v < BT[2] ? 2 : v < BT[3] ? 3 : 4;
function biomeAt(x, z) { x = clamp(Math.floor(x), 0, W - 1); z = clamp(Math.floor(z), 0, D - 1); return biomeMap[z * W + x]; }
function hFor(b, x, z, sd) { const f = fbm(x * .02, z * .02, sd);
  if (b === 0) return OFF + 13 + f * 9; if (b === 1) return OFF + 14 + f * 13; if (b === 2) return OFF + 10 + f * 6.5;
  if (b === 3) return OFF + 17 + Math.pow(fbm(x * .013, z * .013, sd + 5), 1.5) * 62; return OFF + 13 + f * 10; }
let H0 = 16 + OFF, lairs = [], runestones = [], barrows = [], gmeta = {}, treasures = [], genChests = {}, caverns = [];
const STONY = new Uint8Array(256); for (const i of [3, 98, 70, 68, 2, 60, 64, 69, 8]) STONY[i] = 1;
function canCarve(x, y, z) {
  if (x < 1 || z < 1 || x >= W - 1 || z >= D - 1 || y <= 2 || y >= H - 1) return false;
  const i = (y * D + z) * W + x, b = world[i]; if (!b || !STONY[b] && b !== 1 && b !== 57 && b !== 9 && b !== 10 && b !== 11 && b !== 83 && b !== 61 && b !== 66 && b !== 71) return false;
  const up = world[i + W * D]; if (WAT[up] || LAVA[up] || (y + 2 < H && WAT[world[i + 2 * W * D]])) return false;
  if (WAT[world[i + 1]] || WAT[world[i - 1]] || WAT[world[i + W]] || WAT[world[i - W]]) return false;
  if (prot[z * W + x] && y > heightMap[z * W + x] - 12) return false;
  return true;
}
function carveBall(cx, cy, cz, r, ry) {
  const x0 = Math.floor(cx - r), x1 = Math.floor(cx + r), y0 = Math.floor(cy - ry), y1 = Math.floor(cy + ry), z0 = Math.floor(cz - r), z1 = Math.floor(cz + r);
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const a = (x + .5 - cx) / r, b = (y + .5 - cy) / ry, c = (z + .5 - cz) / r; if (a * a + b * b + c * c < 1 && canCarve(x, y, z)) world[idx(x, y, z)] = 0; }
}
function worm(R, x, y, z, len, rb, opts) {
  let yaw = R() * 6.283, pitch = opts.down ? -.55 : (R() - .5) * .5;
  for (let s = 0; s < len; s++) {
    const t = s / len, r = rb * (.75 + .5 * Math.sin(t * Math.PI)) * (.85 + R() * .3);
    carveBall(x, y, z, r, r * .8);
    x += Math.cos(yaw) * Math.cos(pitch); z += Math.sin(yaw) * Math.cos(pitch); y += Math.sin(pitch);
    if (x < 4 || z < 4 || x > W - 5 || z > D - 5) break;
    yaw += (R() - .5) * .45; const hh = heightMap[Math.floor(z) * W + Math.floor(x)];
    pitch = opts.down && s < 14 ? -.5 : pitch * .86 + (R() - .5) * .22;
    if (y < 5) pitch = Math.abs(pitch) + .08; if (y > hh - 4 && !(opts.down && s < 14)) pitch = -Math.abs(pitch) - .08;
    if (opts.branch && s === (len >> 1) && R() < .45) worm(R, x, y, z, Math.floor(len * .6), rb * .85, {});
  }
}
function veins(R, id, count, y0, y1, size, okB) {
  for (let i = 0; i < count; i++) { let x = Math.floor(R() * W), z = Math.floor(R() * D), y = Math.floor(y0 + R() * (y1 - y0)); if (okB && !okB(biomeMap[z * W + x])) continue;
    const n = Math.round(size * .5 + R() * size);
    for (let k = 0; k < n; k++) { if (x >= 0 && z >= 0 && x < W && z < D && y > 1 && y < H) { const j = idx(x, y, z), b = world[j]; if (b === 3 || b === 98 || b === 70 || b === 68) world[j] = id; }
      const d = Math.floor(R() * 6); if (d === 0) x++; else if (d === 1) x--; else if (d === 2) y++; else if (d === 3) y--; else if (d === 4) z++; else z--; } }
}
function lootChest(R, x, y, z, kind) {
  world[idx(x, y, z)] = 33; const k = x + ',' + y + ',' + z, L = {}, a = (id, lo, hi) => { const n = lo + Math.floor(R() * (hi - lo + 1)); if (n > 0) L[id] = (L[id] || 0) + n; };
  if (kind === 'shaft') { a(100, 3, 8); a(51, 3, 8); a(150, 1, 3); if (R() < .6) a(101, 1, 3); if (R() < .3) a(103, 1, 2); if (R() < .18) a(192, 1, 1); if (R() < .3) a(195, 1, 1); if (R() < .4) a(6, 4, 10); }
  else if (kind === 'ruin') { a(103, 2, 4); a(192, 1, 3); a(101, 2, 5); a(191, 2, 4); a(195, 1, 1); if (R() < .4) a(102, 1, 3); a(154, 1, 2); if (R() < .5) a(90, 1, 1); }
  else { a(103, 2, 5); a(192, 2, 4); a(191, 1, 4); if (R() < .5) a(97, 1, 2); if (R() < .5) a(91, 2, 4); if (R() < .3) a(197, 1, 1); }
  genChests[k] = L; treasures.push({ k, x, y, z, kind, found: false, shown: false });
}
function genWorld(sd, protList) {
  world.fill(0); prot.fill(0); treasures = []; genChests = {}; caverns = [];
  const SX = CX, SZ = CZ; H0 = 16 + OFF;
  for (const p of (protList || []).concat([{ x: SX, z: SZ, r: 24 }])) for (let z = Math.max(0, p.z - p.r); z <= Math.min(D - 1, p.z + p.r); z++) for (let x = Math.max(0, p.x - p.r); x <= Math.min(W - 1, p.x + p.r); x++) if (p.sq || Math.hypot(x - p.x, z - p.z) <= p.r) prot[z * W + x] = 1;
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const v = biomeVal(x, z, sd); let b = biomeOf(v), h = hFor(b, x, z, sd);
    for (let k = 0; k < 4; k++) { const dv = v - BT[k]; if (Math.abs(dv) < 9) { h = lerp(hFor(k, x, z, sd), hFor(k + 1, x, z, sd), sm((dv + 9) / 18)); break; } }
    if (b <= 1) { const rv = Math.abs(noise2(x * .009, z * .009, sd + 11) - .5); if (rv < .035) h = Math.min(h, lerp(8 + OFF, h, rv / .035)); }
    const d = Math.hypot(x - SX, z - SZ); if (d < 13) h = H0; else if (d < 24) h = lerp(H0, h, sm((d - 13) / 11));
    h = clamp(Math.round(h), 4 + OFF, 58 + OFF); heightMap[z * W + x] = h; biomeMap[z * W + x] = b;
  }
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const h = heightMap[z * W + x], b = biomeMap[z * W + x], deep = 12 + Math.floor(noise2(x * .08, z * .08, sd + 21) * 5);
    for (let y = 0; y <= h; y++) {
      let id;
      if (y === 0 || (y === 1 && hash3(x, y, z, sd) < .55) || (y === 2 && hash3(x, y, z, sd) < .2)) id = 15;
      else if (y < h - 3) { id = y < deep ? 98 : (b === 4 && y >= OFF) ? 70 : 3; if (b === 3 && y >= OFF && noise3(x * .1, y * .1, z * .1, sd + 8) > .72) id = 68; }
      else if (y < h) id = b === 2 ? 60 : b === 4 ? 70 : b === 3 ? 3 : 2;
      else { id = b === 0 ? (h <= SEA + 1 ? 8 : 1) : b === 1 ? (h <= SEA + 1 ? 8 : 57) : b === 2 ? 60 : b === 3 ? 64 : 69; }
      if (id === 3 && b === 3 && y > 26 + OFF && hash3(x, y, z, sd + 5) < .06) id = 66;
      if (id === 70 && hash3(x, y, z, sd + 5) < .05) id = 71;
      if (id === 60 && hash3(x, y, z, sd + 6) < .07) id = 61;
      world[idx(x, y, z)] = id;
    }
    if (h < SEA) for (let y = h + 1; y <= SEA; y++) world[idx(x, y, z)] = b === 4 ? 72 : (b === 3 && y === SEA) ? 65 : 25;
  }
  // ore veins, layered by depth
  const RO = rng(sd + 909);
  veins(RO, 9, 5200, 14, 62, 8);
  veins(RO, 10, 2000, 6, OFF + 22, 6); veins(RO, 10, 700, OFF, OFF + 30, 6, b => b >= 1);
  veins(RO, 11, 900, 3, 24, 5);
  veins(RO, 83, 520, 3, 14, 4);
  // caves: blobs, winding tunnels, entrances, great caverns, ravines
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { if (Math.hypot(x - SX, z - SZ) <= 16) continue; const h = heightMap[z * W + x], top = h <= SEA + 2 ? h - 4 : h - 2;
    for (let y = 3; y < top; y++) if (noise3(x * .09, y * .14, z * .09, sd + 3) > .76 && canCarve(x, y, z)) world[idx(x, y, z)] = 0; }
  const RC_ = rng(sd + 1717);
  for (let i = 0; i < 80; i++) { const x = 8 + RC_() * (W - 16), z = 8 + RC_() * (D - 16), hh = heightMap[Math.floor(z) * W + Math.floor(x)]; worm(RC_, x, 6 + RC_() * (hh - 12), z, 70 + RC_() * 110, 1.5 + RC_() * 1.3, { branch: 1 }); }
  for (let i = 0, n = 0; i < 80 && n < 22; i++) { const x = Math.floor(8 + RC_() * (W - 16)), z = Math.floor(8 + RC_() * (D - 16)), hh = heightMap[z * W + x]; if (prot[z * W + x] || hh <= SEA + 1 || biomeMap[z * W + x] === 3 && hh > 50) continue; n++; worm(RC_, x + .5, hh + 1, z + .5, 60 + RC_() * 70, 1.6 + RC_() * .8, { down: 1, branch: 1 }); }
  for (let i = 0; i < 40 && caverns.length < 12; i++) {
    const cx = 20 + RC_() * (W - 40), cz = 20 + RC_() * (D - 40); if (Math.hypot(cx - SX, cz - SZ) < 34) continue; const hh = heightMap[Math.floor(cz) * W + Math.floor(cx)];
    const rx = 8 + RC_() * 6, ry = 5 + RC_() * 3, rz = 8 + RC_() * 6, cy = 9 + ry * .5 + RC_() * Math.max(1, hh - 26 - ry);
    if (caverns.some(c => Math.hypot(c.x - cx, c.z - cz) < c.rx + rx + 6)) continue;
    const fl = Math.round(cy - ry * .55);
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let z = Math.floor(cz - rz); z <= cz + rz; z++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { if (y < fl) continue;
      const v = ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 + ((z + .5 - cz) / rz) ** 2, n = noise3(x * .16, y * .16, z * .16, sd + 50) - .5;
      if (v < 1 + n * .7 && canCarve(x, y, z)) world[idx(x, y, z)] = 0; }
    const type = fl < 13 ? (RC_() < .55 ? 'lava' : 'grotto') : (RC_() < .45 ? 'lake' : 'grotto');
    const c = { x: cx, y: cy, z: cz, rx, ry, rz, fl, type }; caverns.push(c);
    for (let k = 0; k < 2; k++) worm(RC_, cx, cy, cz, 50 + RC_() * 50, 1.8, {});
  }
  for (let i = 0, n = 0; i < 30 && n < 6; i++) {
    let x = 20 + RC_() * (W - 40), z = 20 + RC_() * (D - 40); const b0 = biomeMap[Math.floor(z) * W + Math.floor(x)];
    if (prot[Math.floor(z) * W + Math.floor(x)] || b0 === 3 || heightMap[Math.floor(z) * W + Math.floor(x)] <= SEA + 1) continue; n++;
    let yaw = RC_() * 6.283; const len = 34 + RC_() * 36, bot = 7 + Math.floor(RC_() * 10);
    for (let s = 0; s < len; s++) { const t = s / len, w = 1 + Math.sin(t * Math.PI) * (2 + RC_() * .8); x += Math.cos(yaw); z += Math.sin(yaw); yaw += (RC_() - .5) * .16;
      if (x < 5 || z < 5 || x > W - 6 || z > D - 6) break; const hh = heightMap[Math.floor(z) * W + Math.floor(x)]; if (prot[Math.floor(z) * W + Math.floor(x)]) break;
      for (let y = bot; y <= hh + 2; y++) { const ww = w * (.3 + .7 * (y - bot) / Math.max(1, hh - bot)); for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (dx * dx + dz * dz <= ww * ww && canCarve(Math.floor(x) + dx, y, Math.floor(z) + dz)) world[idx(Math.floor(x) + dx, y, Math.floor(z) + dz)] = 0; } }
  }
  // cavern pools: lakes and lava
  for (const c of caverns) { if (c.type === 'grotto') continue;
    for (let y = c.fl; y <= c.fl + (c.type === 'lake' ? 2 : 0); y++) for (let z = Math.floor(c.z - c.rz); z <= c.z + c.rz; z++) for (let x = Math.floor(c.x - c.rx); x <= c.x + c.rx; x++) {
      if (x < 1 || z < 1 || x >= W - 1 || z >= D - 1 || world[idx(x, y, z)]) continue; let closed = true;
      for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let k = 1; while (k < 30 && !world[idx(x + ax * k, y, z + az * k)]) k++; if (k >= 30) closed = false; }
      if (closed && world[idx(x, y - 1, z)]) world[idx(x, y, z)] = c.type === 'lake' ? 25 : 72; } }
  // deep lava: the lowest cave floors glow
  for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) for (let y = 3; y <= 5; y++) { const i = idx(x, y, z); if (!world[i] && world[i - W * D] && world[i - W * D] !== 72 && hash3(x, y, z, sd + 61) < .92) world[i] = 72; }
  // mineshafts
  const RM = rng(sd + 2323);
  for (let i = 0, n = 0; i < 40 && n < 6; i++) { const x = 20 + Math.floor(RM() * (W - 40)), z = 20 + Math.floor(RM() * (D - 40)), hh = heightMap[z * W + x], y = 12 + Math.floor(RM() * Math.max(1, Math.min(OFF + 6, hh - 10) - 12)); if (Math.hypot(x - SX, z - SZ) < 30) continue; n++; mineshaft(RM, x, y, z); }
  // lost halls
  const RH = rng(sd + 3131);
  for (let i = 0, n = 0; i < 60 && n < 4; i++) { const x = 16 + Math.floor(RH() * (W - 32)), z = 16 + Math.floor(RH() * (D - 32)); if (Math.hypot(x - SX, z - SZ) < 40) continue; if (treasures.some(t => t.kind === 'ruin' && Math.hypot(t.x - x, t.z - z) < 50)) continue; if (lostHall(RH, x, 6 + Math.floor(RH() * 7), z)) n++; }
  // vegetation
  for (let z = 3; z < D - 3; z++) for (let x = 3; x < W - 3; x++) {
    const h = heightMap[z * W + x], b = biomeMap[z * W + x], top = world[idx(x, h, z)], r = hash2(x, z, sd + 9);
    if (h + 1 >= 54 + OFF || world[idx(x, h + 1, z)] !== 0) continue;
    if (Math.hypot(x - SX, z - SZ) < 15) { if (top === 1 && hash2(x, z, sd + 19) < .1) world[idx(x, h + 1, z)] = 80; continue; }
    if (b === 0 && top === 1) { if (r < .012) tree(x, h, z, sd, 5, 7); else if (r < .04) world[idx(x, h + 1, z)] = 52; else if (hash2(x, z, sd + 19) < .22) world[idx(x, h + 1, z)] = 80; }
    else if (b === 1 && top === 57) { if (r < .07) pine(x, h, z, sd); else if (hash2(x, z, sd + 19) < .14) world[idx(x, h + 1, z)] = 80; }
    else if (b === 2 && top === 60) { const wet = get(x + 1, h, z) === 25 || get(x - 1, h, z) === 25 || get(x, h, z + 1) === 25 || get(x, h, z - 1) === 25;
      if (wet && r < .05) world[idx(x, h + 1, z)] = 63; else if (r < .1) world[idx(x, h + 1, z)] = 62; else if (r < .108) deadTree(x, h, z, 58, sd); }
    else if (b === 3 && top === 64) { if (h > 26 + OFF && r < .008) world[idx(x, h + 1, z)] = 67; else if (h < 26 + OFF && r < .012) pine(x, h, z, sd); }
    else if (b === 4 && top === 69) { if (r < .008) deadTree(x, h, z, 79, sd); }
  }
  // cave life: glowcaps and crystals on dark floors, thick in grottos
  const grot = caverns.filter(c => c.type === 'grotto');
  for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) { const h = heightMap[z * W + x];
    for (let y = 3; y < h - 6; y++) { const i = idx(x, y, z); if (world[i]) continue; const below = world[i - W * D]; if (!below || !OPQ[below] || below === 15 || below === 33 || LAVA[below] || WAT[below]) continue;
      const g = grot.some(c => ((x - c.x) / (c.rx + 3)) ** 2 + ((y - c.y) / (c.ry + 3)) ** 2 + ((z - c.z) / (c.rz + 3)) ** 2 < 1), r = hash3(x, y, z, sd + 31);
      if (r < (g ? .1 : .016)) world[i] = 81; else if (r < (g ? .17 : .02) && y < OFF + 2) world[i] = 82; } }
  buildTower(SX, SZ, sd);
  runestones = [{ x: SX + 4, y: H0 + 1, z: SZ + 1, lair: 0 }];
  world[idx(SX + 4, H0 + 1, SZ + 1)] = 78;
  const R = rng(sd + 404), a0 = R() * 6.283;
  lairs = [];
  const dists = [34, 64, 94, 0, 158];
  for (let k = 0; k < 5; k++) {
    let a = a0 + k * 1.37, x, z;
    if (k === 3) { let best = null; for (let i = 0; i < 400; i++) { const aa = R() * 6.283, dd = 112 + R() * 22, px = Math.round(CX + Math.cos(aa) * dd), pz = Math.round(CZ + Math.sin(aa) * dd); if (px < 6 || pz < 6 || px > W - 7 || pz > D - 7) continue; if (biomeMap[pz * W + px] !== 3) continue; const hh = heightMap[pz * W + px]; if (!best || hh > best[2]) best = [px, pz, hh]; } x = best ? best[0] : CX + 120; z = best ? best[1] : CZ; }
    else if (k === 4) { const ca = Math.PI / 4 + Math.floor(R() * 4) * Math.PI / 2; x = Math.round(CX + Math.cos(ca) * 150); z = Math.round(CZ + Math.sin(ca) * 150); }
    else { x = Math.round(CX + Math.cos(a) * dists[k]); z = Math.round(CZ + Math.sin(a) * dists[k]); }
    x = clamp(x, 8, W - 9); z = clamp(z, 8, D - 9);
    const y = buildLair(k, x, z, sd);
    lairs.push({ k, x, y, z, found: false, beaten: false });
  }
  barrows = [];
  for (let i = 0; i < 60 && barrows.length < 6; i++) { const aa = R() * 6.283, dd = 52 + R() * 24, x = Math.round(CX + Math.cos(aa) * dd), z = Math.round(CZ + Math.sin(aa) * dd);
    if (biomeMap[z * W + x] !== 1 || barrows.some(b => Math.hypot(b.x - x, b.z - z) < 20)) continue;
    const h = heightMap[z * W + x]; if (h <= SEA + 1) continue;
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const r = Math.max(Math.abs(dx), Math.abs(dz)); for (let y = h + 1; y <= h + 3 - r; y++) world[idx(x + dx, y, z + dz)] = r === 2 ? 54 : 2; for (let y = h + 4 - r; y < h + 8; y++) world[idx(x + dx, y, z + dz)] = 0; }
    world[idx(x, h + 4, z)] = 53; barrows.push({ x, y: h + 4, z, cleared: false }); }
  // buried treasure
  const RT = rng(sd + 5151);
  for (let i = 0, n = 0; i < 200 && n < 10; i++) { const x = 10 + Math.floor(RT() * (W - 20)), z = 10 + Math.floor(RT() * (D - 20)), h = heightMap[z * W + x], top = world[idx(x, h, z)];
    if (prot[z * W + x] || h <= SEA + 1 || ![1, 57, 60, 64, 69, 8].includes(top) || treasures.some(t => Math.hypot(t.x - x, t.z - z) < 24)) continue; n++; lootChest(RT, x, h - 3, z, 'buried'); }
  gmeta = { SX, SZ, H0 };
  return gmeta;
}
function mineshaft(R, x0, y, z0) {
  // a ladder shaft down from a timber headframe on the surface
  const hh0 = heightMap[z0 * W + x0];
  if (!prot[z0 * W + x0] && hh0 > SEA + 1) { for (let yy = y; yy <= hh0 + 1; yy++) { for (const [ax, az] of [[0, 0], [1, 0]]) { const b = get(x0 + ax, yy, z0 + az); if (!WAT[b] && !LAVA[b] && b !== 15) world[idx(x0 + ax, yy, z0 + az)] = ax ? 0 : 56; } }
    for (const [ax, az] of [[-1, -1], [2, -1], [-1, 1], [2, 1]]) for (let dy = 1; dy <= 3; dy++) world[idx(x0 + ax, hh0 + dy, z0 + az)] = 5;
    for (let ax = -1; ax <= 2; ax++) for (let az = -1; az <= 1; az++) world[idx(x0 + ax, hh0 + 4, z0 + az)] = 6;
    world[idx(x0 + 2, hh0 + 1, z0)] = 51; }
  const stack = [[x0, z0, Math.floor(R() * 4)]]; let segs = 0;
  const air = (x, yy, z) => { if (x < 2 || z < 2 || x >= W - 2 || z >= D - 2 || yy < 3) return; const i = idx(x, yy, z), b = world[i]; if (b === 15 || WAT[b] || LAVA[b]) return; if (prot[z * W + x] && yy > heightMap[z * W + x] - 8) return; world[i] = 0; };
  const put = (x, yy, z, id) => { if (x < 2 || z < 2 || x >= W - 2 || z >= D - 2) return; const i = idx(x, yy, z); if (WAT[world[i]] || LAVA[world[i]] || world[i] === 15) return; world[i] = id; };
  while (stack.length && segs < 16) {
    const [sx, sz, dir] = stack.shift(); segs++;
    const len = 8 + Math.floor(R() * 12), dx = [1, 0, -1, 0][dir], dz = [0, 1, 0, -1][dir]; let cx = sx, cz = sz, ok = true;
    for (let s = 1; s <= len; s++) { cx += dx; cz += dz; if (cx < 4 || cz < 4 || cx > W - 5 || cz > D - 5 || y > heightMap[cz * W + cx] - 6) { ok = false; break; }
      for (let w = -1; w <= 1; w++) for (let hh = 0; hh <= 2; hh++) air(cx + (dz ? w : 0), y + hh, cz + (dx ? w : 0));
      if (s % 4 === 0) { for (const w of [-1, 1]) { put(cx + (dz ? w : 0), y, cz + (dx ? w : 0), 5); put(cx + (dz ? w : 0), y + 1, cz + (dx ? w : 0), 5); } for (let w = -1; w <= 1; w++) put(cx + (dz ? w : 0), y + 2, cz + (dx ? w : 0), 6); }
      else if (!world[idx(cx, y - 1, cz)]) put(cx, y - 1, cz, 6);
      if (s % 4 === 2 && R() < .3) { const w = R() < .5 ? -1 : 1; put(cx + (dz ? w : 0), y, cz + (dx ? w : 0), 51); }
      if (R() < .07) { const w = R() < .5 ? -1 : 1; put(cx + (dz ? w : 0), y + 2, cz + (dx ? w : 0), 84); } }
    if (!ok) continue;
    if (R() < .2) { const ex = cx + dx, ez = cz + dz; if (world[idx(ex, y - 1, ez)]) { air(ex, y + 1, ez); lootChest(R, ex, y, ez, 'shaft'); } }
    stack.push([cx, cz, (dir + (R() < .5 ? 1 : 3)) % 4]); if (R() < .55) stack.push([cx, cz, (dir + 2 + (R() < .5 ? 1 : 3)) % 4]);
  }
}
function lostHall(R, x, y, z) {
  for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) for (let dy = -1; dy <= 7; dy++) { const b = get(x + dx, y + dy, z + dz); if (WAT[b] || LAVA[b]) return false; }
  for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) for (let dy = -1; dy <= 7; dy++) { const e = Math.abs(dx) === 6 || Math.abs(dz) === 6 || dy === -1 || dy === 7;
    world[idx(x + dx, y + dy, z + dz)] = e ? (dy === -1 ? 4 : hash3(x + dx, y + dy, z + dz, 7) < .5 ? 54 : 12) : 0; }
  for (const [px, pz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) for (let dy = 0; dy < 7; dy++) world[idx(x + px, y + dy, z + pz)] = dy === 4 ? 14 : 12;
  for (const [px, pz] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) world[idx(x + px, y + 5, z + pz)] = 84;
  world[idx(x - 5, y, z + 5)] = 81; world[idx(x + 5, y, z - 5)] = 82;
  // a stair tunnel climbs from the doorway toward the surface, in the direction with the most room
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].sort((a, b) => { const room = d => { const ex = x + d[0] * 60, ez = z + d[1] * 60; return Math.min(ex, ez, W - 1 - ex, D - 1 - ez); }; return room(b) - room(a); });
  const [ux, uz] = dirs[0], sx = -uz, sz = ux;
  for (let dy = 0; dy < 3; dy++) for (const w of [0, 1]) world[idx(x + ux * 6 + sx * w, y + dy, z + uz * 6 + sz * w)] = 0;
  let top = null;
  for (let s = 1; s < 90; s++) { const px = x + ux * (6 + s), pz = z + uz * (6 + s), py = y + s; if (px < 3 || pz < 3 || px > W - 4 || pz > D - 4) break;
    const hh = heightMap[pz * W + px]; if (prot[pz * W + px] && py > hh - 10) break;
    let wet = false; for (const w of [0, 1]) for (let dy = 0; dy < 4; dy++) { const b = get(px + sx * w, py + dy, pz + sz * w); if (WAT[b] || LAVA[b]) wet = true; } if (wet) break;
    for (const w of [0, 1]) { for (let dy = 0; dy < 4; dy++) world[idx(px + sx * w, py + dy, pz + sz * w)] = 0; if (!world[idx(px + sx * w, py - 1, pz + sz * w)]) world[idx(px + sx * w, py - 1, pz + sz * w)] = 4; }
    if (s % 7 === 0) world[idx(px + sx * 2, py + 1, pz + sz * 2)] = OPQ[world[idx(px + sx * 2, py + 1, pz + sz * 2)]] ? 14 : world[idx(px + sx * 2, py + 1, pz + sz * 2)];
    if (py >= hh) { top = [px, py, pz]; break; } }
  if (top) { const [px, py, pz] = top; for (const w of [-1, 2]) for (let dy = 0; dy < 3; dy++) world[idx(px + sx * w, py + dy, pz + sz * w)] = 54; for (let w = -1; w <= 2; w++) world[idx(px + sx * w, py + 3, pz + sz * w)] = 54; }
  lootChest(R, x - ux * 4, y, z - uz * 4, 'ruin');
  const t = treasures[treasures.length - 1]; t.hall = { x, y, z };
  return true;
}
function tree(x, h, z, sd, a, bb) { const th = 4 + Math.floor(hash2(z, x, sd) * 2), top = h + th; if (top + 2 >= H) return;
  for (let y = h + 1; y <= top; y++) world[idx(x, y, z)] = 5;
  for (let dy = -2; dy <= 1; dy++) { const r = dy <= -1 ? 2 : 1; for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { if (r === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2 && hash3(x + dx, top + dy, z + dz, sd) < .6) continue; if (get(x + dx, top + dy, z + dz) === 0) world[idx(x + dx, top + dy, z + dz)] = 7; } }
  world[idx(x, top + 2, z)] = 7; }
function pine(x, h, z, sd) { const th = 6 + Math.floor(hash2(z, x, sd + 1) * 3), top = h + th; if (top + 2 >= H) return;
  for (let y = h + 1; y <= top; y++) world[idx(x, y, z)] = 58;
  for (let y = h + 3; y <= top + 1; y++) { const r = Math.max(0, Math.round((top + 1 - y) / 2.2)); for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { if (Math.abs(dx) + Math.abs(dz) > r + 1) continue; if (get(x + dx, y, z + dz) === 0) world[idx(x + dx, y, z + dz)] = 59; } }
  world[idx(x, top + 2, z)] = 59; }
function deadTree(x, h, z, log, sd) { const th = 3 + Math.floor(hash2(z, x, sd + 2) * 3); if (h + th + 2 >= H) return; for (let y = h + 1; y <= h + th; y++) world[idx(x, y, z)] = log; if (get(x + 1, h + th - 1, z) === 0) world[idx(x + 1, h + th - 1, z)] = log; }
function buildTower(SX, SZ, sd) {
  const x0 = SX + 1, x1 = SX + 7, z0 = SZ - 10, z1 = SZ - 4, b = H0;
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    for (let y = b + 1; y < b + 12; y++) world[idx(x, y, z)] = 0;
    const edge = x === x0 || x === x1 || z === z0 || z === z1; if (!edge) continue;
    for (let y = b + 1; y <= b + 9; y++) { if (y > b + 6 && hash3(x, y, z, sd + 2) < .3) continue; world[idx(x, y, z)] = 12; }
    if ((x + z) % 2 === 0 && hash3(x, b, z, sd + 4) > .35) world[idx(x, b + 10, z)] = 12;
  }
  const mx = x0 + 3; world[idx(mx, b + 1, z1)] = 0; world[idx(mx, b + 2, z1)] = 0;
  world[idx(mx, b + 5, z0)] = 0; world[idx(x0, b + 5, z0 + 3)] = 0; world[idx(x1, b + 5, z0 + 3)] = 0;
  world[idx(x0 + 1, b + 1, z0 + 1)] = 13; world[idx(x1 - 1, b + 1, z0 + 1)] = 14; world[idx(x0 + 1, b + 1, z1 - 1)] = 14;
}
function colTop(x, z) { for (let y = H - 1; y > 0; y--) { const id = world[idx(x, y, z)]; if (id && !PLN[id] && !BL[id].leaf) return y; } return 1; }
function buildLair(k, x, z, sd) {
  let h = colTop(x, z);
  if (k === 0) { // standing stones in the meadow
    for (let dz = -5; dz <= 5; dz++) for (let dx = -5; dx <= 5; dx++) { if (dx * dx + dz * dz > 26) continue; for (let y = h + 1; y < h + 8; y++) world[idx(x + dx, y, z + dz)] = 0; world[idx(x + dx, h, z + dz)] = 1; for (let y = h - 1; y > h - 4; y--) if (!world[idx(x + dx, y, z + dz)] || WAT[world[idx(x + dx, y, z + dz)]]) world[idx(x + dx, y, z + dz)] = 2; }
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, px = x + Math.round(Math.cos(a) * 4), pz = z + Math.round(Math.sin(a) * 4), ph = 2 + (i % 3 === 0 ? 1 : 0); for (let y = h + 1; y <= h + ph; y++) world[idx(px, y, pz)] = 54; }
  } else if (k === 1) { // great barrow mound
    for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) { const r = Math.max(Math.abs(dx), Math.abs(dz)); for (let y = h + 1; y < h + 12; y++) world[idx(x + dx, y, z + dz)] = 0; for (let y = h - 2; y <= h + 5 - Math.ceil(r * .8); y++) world[idx(x + dx, y, z + dz)] = r >= 5 ? 54 : 2; if (r < 5) world[idx(x + dx, h + 5 - Math.ceil(r * .8), z + dz)] = 57; }
    h = h + 5;
    for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { world[idx(x + dx, h, z + dz)] = 54; world[idx(x + dx, h + 1, z + dz)] = 51; }
  } else if (k === 2) { // sunken shrine
    h = Math.max(h, SEA);
    for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) { for (let y = SEA - 3; y <= h; y++) world[idx(x + dx, y, z + dz)] = (Math.abs(dx) === 4 || Math.abs(dz) === 4) ? 54 : 4; for (let y = h + 1; y < h + 8; y++) world[idx(x + dx, y, z + dz)] = 0; }
    for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) for (let y = h + 1; y <= h + 4; y++) world[idx(x + dx, y, z + dz)] = 54;
    for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) world[idx(x + dx, h + 5, z + dz)] = 51;
  } else if (k === 3) { // summit platform
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) { for (let y = h - 3; y <= h; y++) world[idx(x + dx, y, z + dz)] = 68; for (let y = h + 1; y < Math.min(H, h + 8); y++) world[idx(x + dx, y, z + dz)] = 0; }
    for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) world[idx(x + dx, h + 1, z + dz)] = 67;
  } else { // ember citadel
    for (let dz = -7; dz <= 7; dz++) for (let dx = -7; dx <= 7; dx++) { for (let y = h - 2; y <= h; y++) world[idx(x + dx, y, z + dz)] = 70; for (let y = h + 1; y < h + 9; y++) world[idx(x + dx, y, z + dz)] = 0;
      const edge = Math.abs(dx) === 7 || Math.abs(dz) === 7; if (edge && !(dz === 7 && Math.abs(dx) <= 1)) for (let y = h + 1; y <= h + 5; y++) world[idx(x + dx, y, z + dz)] = (y === h + 5 && (dx + dz) % 2) ? 0 : 70;
      if (!edge && (Math.abs(dx) + Math.abs(dz)) % 6 === 0) world[idx(x + dx, h, z + dz)] = 73; }
    for (const [dx, dz] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) world[idx(x + dx, h + 1, z + dz)] = 14;
  }
  world[idx(x, h + 1, z)] = 77;
  return h + 1;
}

/* ---------- light ---------- */
const LQ = new Int32Array(1 << 22), LMASK = (1 << 22) - 1;
function propagate(L, n, bx0, bx1, bz0, bz1) {
  let h = 0, t = n;
  while (h < t) {
    const i = LQ[h++ & LMASK], v = L[i]; if (v <= 1) continue;
    const x = i % W, z = ((i / W) | 0) % D, y = (i / (W * D)) | 0;
    for (let k = 0; k < 6; k++) {
      const nx = k === 0 ? x + 1 : k === 1 ? x - 1 : x, ny = k === 2 ? y + 1 : k === 3 ? y - 1 : y, nz = k === 4 ? z + 1 : k === 5 ? z - 1 : z;
      if (nx < bx0 || nx > bx1 || nz < bz0 || nz > bz1 || ny < 0 || ny >= H) continue;
      const j = (ny * D + nz) * W + nx, b = world[j]; if (b && OPQ[b]) continue;
      const nv = v - (b && (WAT[b] || BL[b].leaf) ? 2 : 1);
      if (L[j] < nv) { L[j] = nv; LQ[t++ & LMASK] = j; }
    }
  }
}
function skyCol(x, z) { for (let y = H - 1; y >= 0; y--) { const i = (y * D + z) * W + x, b = world[i]; if (b && OPQ[b]) break; if (b && WAT[b]) { sky[i] = 12; break; } sky[i] = 15; } }
function computeAllLight() {
  sky.fill(0); blk.fill(0);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) skyCol(x, z);
  let n = 0;
  for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = (y * D + z) * W + x; if (sky[i] !== 15) continue;
    if ((x > 0 && sky[i - 1] < 14 && !OPQ[world[i - 1]]) || (x < W - 1 && sky[i + 1] < 14 && !OPQ[world[i + 1]]) || (z > 0 && sky[i - W] < 14 && !OPQ[world[i - W]]) || (z < D - 1 && sky[i + W] < 14 && !OPQ[world[i + W]]) || (y > 0 && sky[i - W * D] < 14 && !OPQ[world[i - W * D]])) LQ[n++ & LMASK] = i;
  }
  propagate(sky, n, 0, W - 1, 0, D - 1);
  n = 0; for (let i = 0; i < N3; i++) { const e = EMI[world[i]]; if (e) { blk[i] = e; LQ[n++ & LMASK] = i; } }
  propagate(blk, n, 0, W - 1, 0, D - 1);
}
const RL = 15, oldS = new Uint8Array((2 * RL + 1) * (2 * RL + 1) * H), oldB = new Uint8Array(oldS.length);
function relight(x, y, z) {
  const x0 = Math.max(0, x - RL), x1 = Math.min(W - 1, x + RL), z0 = Math.max(0, z - RL), z1 = Math.min(D - 1, z + RL);
  let k = 0;
  for (let yy = 0; yy < H; yy++) for (let zz = z0; zz <= z1; zz++) for (let xx = x0; xx <= x1; xx++) { const i = (yy * D + zz) * W + xx; oldS[k] = sky[i]; oldB[k] = blk[i]; sky[i] = 0; blk[i] = 0; k++; }
  for (let zz = z0; zz <= z1; zz++) for (let xx = x0; xx <= x1; xx++) skyCol(xx, zz);
  let n = 0;
  for (let yy = 0; yy < H; yy++) for (let zz = z0; zz <= z1; zz++) for (let xx = x0; xx <= x1; xx++) { const i = (yy * D + zz) * W + xx; if (sky[i] > 0) LQ[n++ & LMASK] = i; }
  const border = (L) => { for (let yy = 0; yy < H; yy++) { for (let zz = z0 - 1; zz <= z1 + 1; zz++) for (const xx of [x0 - 1, x1 + 1]) { if (xx < 0 || xx >= W || zz < 0 || zz >= D) continue; const i = (yy * D + zz) * W + xx; if (L[i] > 1) LQ[n++ & LMASK] = i; }
    for (let xx = x0; xx <= x1; xx++) for (const zz of [z0 - 1, z1 + 1]) { if (zz < 0 || zz >= D) continue; const i = (yy * D + zz) * W + xx; if (L[i] > 1) LQ[n++ & LMASK] = i; } } };
  border(sky); propagate(sky, n, x0, x1, z0, z1);
  n = 0;
  for (let yy = 0; yy < H; yy++) for (let zz = z0; zz <= z1; zz++) for (let xx = x0; xx <= x1; xx++) { const i = (yy * D + zz) * W + xx, e = EMI[world[i]]; if (e) { blk[i] = e; LQ[n++ & LMASK] = i; } }
  border(blk); propagate(blk, n, x0, x1, z0, z1);
  k = 0;
  for (let yy = 0; yy < H; yy++) for (let zz = z0; zz <= z1; zz++) for (let xx = x0; xx <= x1; xx++) { const i = (yy * D + zz) * W + xx; if (oldS[k] !== sky[i] || oldB[k] !== blk[i]) markDirty(xx >> 4, zz >> 4); k++; }
}
function lightAt(x, y, z) { x = Math.floor(x); y = Math.floor(y); z = Math.floor(z); if (y >= H) return [15, 0]; if (y < 0 || x < 0 || z < 0 || x >= W || z >= D) return [0, 0]; const i = idx(x, y, z); return [sky[i], blk[i]]; }

/* ---------- three.js scene ---------- */
const cv = $('cv');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.setPixelRatio(1); renderer.autoClear = false;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x6fa8e8);
const fog = new THREE.Fog(0x6fa8e8, 30, 80); scene.fog = fog;
let camera = new THREE.PerspectiveCamera(72, 1, .08, 300); camera.rotation.order = 'YXZ'; const camera0 = camera;
const amb = new THREE.AmbientLight(0xffffff, .6), sunL = new THREE.DirectionalLight(0xffffff, .6); scene.add(amb, sunL);
sunL.castShadow = true; sunL.shadow.mapSize.set(2048, 2048); sunL.shadow.bias = -.0007; sunL.shadow.normalBias = .035; { const c = sunL.shadow.camera; c.left = c.bottom = -42; c.right = c.top = 42; c.near = 1; c.far = 190; } scene.add(sunL.target);
const tileTex = paintTiles(), leafTex = paintLeaves(); matTile.uniforms.map.value = tileTex; matLeaf.uniforms.map.value = leafTex;
const timeU = U.uTime;
let selBox = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.012, 1.012, 1.012)), new THREE.LineBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: .42 })); scene.add(selBox); const selBox0 = selBox;
const moon = new THREE.Mesh(new THREE.CircleGeometry(7, 28), new THREE.MeshBasicMaterial({ color: 0xf2efdc, fog: false })); moon.renderOrder = -7; scene.add(moon);
const stars = (function () { const g = new THREE.BufferGeometry(), p = [], r = rng(99); for (let i = 0; i < 700; i++) { const a = r() * 6.283, e = Math.asin(r()), R = 200; p.push(Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R, Math.sin(a) * Math.cos(e) * R); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const s = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xfff6e0, size: 1.7, sizeAttenuation: false, fog: false, transparent: true, opacity: 0, depthWrite: false })); s.renderOrder = -8; scene.add(s); return s; })();
// the sky: a soft painted dome with a glowing sun
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, glow: { value: 1 } };
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(240, 32, 16), new THREE.ShaderMaterial({ uniforms: skyU, side: THREE.BackSide, depthWrite: false, depthTest: false,
  vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; uniform float glow; varying vec3 vD; void main(){ vec3 d = normalize(vD); float h = max(d.y, 0.0); vec3 c = mix(hor, top, 1.0 - pow(1.0 - h, 2.6)); float s = max(dot(d, normalize(sunDir)), 0.0); c = mix(c, sunCol, clamp(pow(s, 5.0) * 0.24 * glow + pow(s, 40.0) * 0.42, 0.0, 1.0) * step(0.01, sunCol.r)); c += sunCol * (smoothstep(0.9990, 0.9995, s) * 1.4); gl_FragColor = vec4(c, 1.0); }' }));
skyDome.renderOrder = -10; skyDome.frustumCulled = false; scene.add(skyDome);
// drifting clouds, thick below and bright above
const cloudU = { map: { value: null }, off: { value: new THREE.Vector2() }, col: { value: new THREE.Color(1, 1, 1) }, shade: { value: new THREE.Color(.7, .75, .85) }, cam: { value: new THREE.Vector3() }, op: { value: .9 } };
cloudU.map.value = U.uNoise.value;
const clouds = new THREE.Mesh(new THREE.PlaneGeometry(760, 760), new THREE.ShaderMaterial({ uniforms: cloudU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: 'uniform sampler2D map; uniform vec2 off; uniform vec3 col; uniform vec3 shade; uniform vec3 cam; uniform float op; varying vec3 vW; float cl(vec2 p){ return texture2D(map, p * 0.0021 + off).r * 0.62 + texture2D(map, p * 0.0075 + off * 1.7).r * 0.28 + texture2D(map, p * 0.02 - off).g * 0.1; } void main(){ float n = cl(vW.xz), a = smoothstep(0.5, 0.63, n), up = cl(vW.xz + vec2(9.0, 9.0)); float d = length(vW.xz - cam.xz); a *= op * smoothstep(360.0, 150.0, d); gl_FragColor = vec4(mix(shade, col, clamp(0.55 + (n - up) * 7.0 + (0.66 - n) * 1.6, 0.0, 1.0)), a); }' }));
clouds.rotation.x = -Math.PI / 2; clouds.renderOrder = -5; clouds.frustumCulled = false; scene.add(clouds);

/* ---------- chunk meshing ---------- */
const FACES = [
  { d: [1, 0, 0], c: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], s: .86, t: 1 },
  { d: [-1, 0, 0], c: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], s: .7, t: 1 },
  { d: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], s: 1, t: 0 },
  { d: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], s: .5, t: 2 },
  { d: [0, 0, 1], c: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]], s: .78, t: 1 },
  { d: [0, 0, -1], c: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], s: .62, t: 1 }
];
FACES.forEach(F => F.ax = [0, 1, 2].filter(a => !F.d[a]));
const UVS = [[0, 0], [0, 1], [1, 1], [1, 0]];
const chunks = [], dirty = new Set();
function markDirty(cx, cz) { if (cx >= 0 && cz >= 0 && cx < NC && cz < NC) dirty.add(cz * NC + cx); }
function markAround(x, z) { const M = 4, a0 = Math.max(0, x - M) >> 4, a1 = Math.min(W - 1, x + M) >> 4, b0 = Math.max(0, z - M) >> 4, b1 = Math.min(D - 1, z + M) >> 4; for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) markDirty(a, b); } // smooth land listens a few blocks around
function lsamp(x, y, z) { if (y >= H) return 15 * 16; if (y < 0 || x < 0 || z < 0 || x >= W || z >= D) return -1; const i = (y * D + z) * W + x, b = world[i]; if (b && OPQ[b]) return -1; return sky[i] * 16 + blk[i]; }
// which box axis drives each face's u and v, so part-faces get the matching part of the texture
FACES.forEach(F => { for (const [w, key] of [[0, 'ua'], [1, 'va']]) for (const a of F.ax) { if (F.c.every((c, k) => c[a] === UVS[k][w])) F[key] = [a, 0]; else if (F.c.every((c, k) => c[a] === 1 - UVS[k][w])) F[key] = [a, 1]; } });
/* ---------- the land and everything on it, turned into shapes ---------- */
// Nature is smooth: corners of natural blocks slide toward each other so hills roll. What people build keeps its crisp blocks.
const GP = { 1: [0x6f9a3e, 0x7f5f40], 2: [0x7f5f40, 0x7f5f40], 3: [0x8f8b84, 0x8a867f], 8: [0xdcc48e, 0xc8ab74], 57: [0x4d7644, 0x5e4a36], 60: [0x655638, 0x50432e], 64: [0xf0f5fb, 0xb9c8dc], 69: [0x6e645f, 0x57504e], 70: [0x4e4854, 0x46414c], 98: [0x565b6d, 0x4f5466], 68: [0xc6d6e4, 0xb4c6d6], 15: [0x35333c, 0x2c2b33], 65: [0xb9dcf0, 0x98c4e0],
  9: [0x85817b, 0x807c76], 10: [0x8a847c, 0x857e76], 11: [0x85817b, 0x807c76], 61: [0x5a4c33, 0x50432e], 66: [0x8f9098, 0x8a8b94], 71: [0x4e4854, 0x46414c], 83: [0x565b6d, 0x4f5466], 16: [0x5f4229, 0x5f4229] };
const ORE = { 9: [0x26262c, 0x3c3c46, 0], 10: [0xc98a5c, 0xa8683e, 0], 11: [0xffcf4a, 0xd89a20, .15], 61: [0xb06a34, 0x8a4a22, 0], 66: [0xbfe8ff, 0x8ac8f0, .5], 71: [0xffb040, 0xff7a20, .9], 83: [0x4ae8a0, 0x28b878, .5] };
const isGround = new Uint8Array(256); for (const k in GP) isGround[k] = 1;
const PALB = []; for (const k in GP) PALB[k] = [...hexC(GP[k][0]), ...hexC(GP[k][1])].map(v => v * 255);
const ROOF = new Uint8Array(256); ROOF[27] = ROOF[30] = ROOF[211] = 1;
const PROP = new Uint8Array(256), LEAFB = new Uint8Array(256), LOGB = new Uint8Array(256); LEAFB[7] = LEAFB[59] = 1; LOGB[5] = LOGB[58] = LOGB[79] = 1;
const soft = new Uint8Array(N3); // 1 smooth land, 2 tree trunk, 3 leaves, 0 built
const CW = W + 1, CD = D + 1, dX = new Int8Array(CW * CD * (H + 1)), dY = new Int8Array(dX.length), dZ = new Int8Array(dX.length);
const cIdx = (x, y, z) => (y * CD + z) * CW + x;
function trunkAt(x, y, z) { const id = get(x, y, z); if (!LOGB[id]) return false; const i = idx(x, y, z); if (mods.get(i) !== id) return true; if (shape.has(i)) return false; let t = y; while (t < y + 12 && LOGB[get(x, t + 1, z)]) t++; if (!LEAFB[get(x, t + 1, z)]) return false; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (LEAFB[get(x + a, t, z + b)]) return true; return false; }
function setSoft(x, y, z) { const i = idx(x, y, z), id = world[i]; soft[i] = !id || shape.has(i) ? 0 : LEAFB[id] ? 3 : LOGB[id] ? (trunkAt(x, y, z) ? 2 : 0) : isGround[id] && id !== 16 && mods.get(i) !== id ? 1 : 0; }
function softAll() { for (let i = 0; i < N3; i++) { const id = world[i]; soft[i] = LEAFB[id] ? 3 : LOGB[id] ? 2 : isGround[id] ? 1 : 0; } for (const [i] of mods) setSoft(i % W, (i / (W * D)) | 0, ((i / W) | 0) % D); }
function softEdit(x, y, z, old, id) { setSoft(x, y, z); if (LOGB[old] || LOGB[id] || LEAFB[old] || LEAFB[id]) for (let dy = -10; dy <= 2; dy++) for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (y + dy > 0 && y + dy < H && LOGB[get(x + a, y + dy, z + b)]) setSoft(x + a, y + dy, z + b); }

/* an "isolated" mode so icons, the hand and build previews use the very same shapes as the world */
let ISO = 0, ISOS = 0;
const vget = (x, y, z) => ISO ? (x === 0 && y === 0 && z === 0 ? ISO : 0) : get(x, y, z);
const vsoft = (x, y, z) => ISO ? 0 : (y < 0 || y >= H || x < 0 || z < 0 || x >= W || z >= D) ? (y < 0 ? 1 : 0) : soft[(y * D + z) * W + x];
const vshape = (x, y, z) => ISO ? (x === 0 && y === 0 && z === 0 && ISOS) : shapedAt(x, y, z);
function hides(x, y, z) { const id = vget(x, y, z); return !!(id && OPQ[id] && !PROP[id] && !ROOF[id] && !LAVA[id] && vsoft(x, y, z) < 2 && !vshape(x, y, z)); }
function sampL(x, y, z) { return ISO ? 240 : lsamp(x, y, z); }
const lOut = [0, 0, 0];
function cornerLight(cx, cy, cz) { let s = 0, b = 0, n = 0, o = 0; for (let k = 0; k < 8; k++) { const v = sampL(cx - (k & 1), cy - (k >> 2 & 1), cz - (k >> 1 & 1)); if (v < 0) { o++; continue; } s += v >> 4; b += v & 15; n++; } n = n || 1; lOut[0] = s / n * 17; lOut[1] = b / n * 17; lOut[2] = Math.max(70, Math.min(255, 255 - Math.max(0, o - 4) * 48 + (o < 4 ? 0 : 0))); return lOut; }
function cellLight(x, y, z) { let L = 0; if (ISO) L = 240; else { const i = y >= 0 && y < H && x >= 0 && z >= 0 && x < W && z < D ? (y * D + z) * W + x : -1; if (i >= 0 && !OPQ[world[i]]) L = sky[i] * 16 + blk[i]; else { let s = 0, b = 0; for (const F of FACES) { const v = lsamp(x + F.d[0], y + F.d[1], z + F.d[2]); if (v > 0) { s = Math.max(s, v >> 4); b = Math.max(b, v & 15); } } L = s * 16 + b; } } return [(L >> 4) * 17, (L & 15) * 17]; }

/* which way furniture faces: its back to a wall */
const FDIR = [[0, 1], [1, 0], [0, -1], [-1, 0]];
function facing(x, y, z) { if (ISO) return 0; let best = 0, bs = -9; for (let k = 0; k < 4; k++) { const [a, b] = FDIR[k], back = hides(x - a, y, z - b) || ROOF[get(x - a, y, z - b)] ? 3 : 0, front = !get(x + a, y, z + b) || PLN[get(x + a, y, z + b)] ? 2 : -2, s = back + front + (3 - k) * .1; if (s > bs) { bs = s; best = k; } } return best; }

const newP = () => ({ p: [], n: [], a: [], b: [], l: [], i: [] }), newT = () => ({ p: [], n: [], u: [], a: [], l: [], i: [] });
/* stamp a kit model into the chunk */
function stamp(T, g, x, y, z, k, L, o) {
  o = o || {}; const c = [1, 0, -1, 0][k], s = [0, 1, 0, -1][k], f = T.p.length / 3, sc = o.s || 1, sy = o.sy || sc, tn = o.t || 1;
  for (let i = 0; i < g.p.length / 3; i++) { const px = g.p[i * 3] * sc, pz = g.p[i * 3 + 2] * sc, nx = g.n[i * 3], nz = g.n[i * 3 + 2]; let X = px * c + pz * s, Z = -px * s + pz * c, NX = nx * c + nz * s, NZ = -nx * s + nz * c; if (o.a) { const q = Math.cos(o.a), w = Math.sin(o.a), X2 = X * q + Z * w; Z = -X * w + Z * q; X = X2; const N2 = NX * q + NZ * w; NZ = -NX * w + NZ * q; NX = N2; }
    T.p.push(x + X, y + g.p[i * 3 + 1] * sy, z + Z); T.n.push(NX * 127, g.n[i * 3 + 1] * 127, NZ * 127, 0); const e = g.a[i * 4 + 3]; let r = g.a[i * 4], q = g.a[i * 4 + 1], b = g.a[i * 4 + 2]; if (o.tint && Math.abs(r - 1) < .02 && b > .98) { r = o.tint[0]; q = o.tint[1]; b = o.tint[2]; } T.a.push(Math.min(255, r * 255 * tn), Math.min(255, q * 255 * tn), Math.min(255, b * 255 * tn), e * 255); T.b.push(0, 0, 0, g.sw[i] * 255); T.l.push(L[0], L[1], 255, 0); }
  for (const i of g.i) T.i.push(i + f);
}
const TPL = new Map(); const tpl = (k, fn) => { let g = TPL.get(k); if (!g) { g = new Geo(); fn(g); TPL.set(k, g); } return g; };

/* ---------- plants ---------- */
function blades(g, n, h, spread, cols, seed, w) { const r = rng(seed); g.sway = (x, y) => Math.max(0, y) * .9; for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * spread, x = Math.cos(a) * d, z = Math.sin(a) * d, H1 = h * (.55 + r() * .55), l = .1 + r() * .26, b = r() * 6.283, ww = (w || .045) * (.8 + r() * .5), c = Math.cos(b), s = Math.sin(b), col = cols[Math.floor(r() * cols.length)], dk = shadeC(col, .62), lt = shadeC(col, 1.18), f = g.p.length / 3;
    const pt = (t, side, cc) => { const k = ww * (1 - t * .92) * side, lx = x + Math.cos(a) * l * t * t, lz = z + Math.sin(a) * l * t * t; return g.v(lx + c * k, H1 * t - .04, lz + s * k, Math.cos(a) * .25, .95, Math.sin(a) * .25, hexC(cc)); };
    pt(0, -1, dk); pt(0, 1, dk); pt(.55, -1, col); pt(.55, 1, col); pt(1, 0, lt); g.i.push(f, f + 1, f + 2, f + 1, f + 3, f + 2, f + 2, f + 3, f + 4); } g.sway = 0; }
const FLOW = [[0xd84a3a, 0xf2c23c], [0xf4e9d0, 0xf0b830], [0x5a7ad8, 0xf6e08a], [0xe89ac0, 0xf6e08a], [0xf0b83a, 0x8a4a1c]];
function flower(g, x, z, h, c, seed) { g.sway = (a, y) => Math.max(0, y) * .7; g.cyl(x, -.03, z, x + .03, h, z, .013, .01, 0x4f7a34, { seg: 4, cap: false }); g.at(x + .03, h, z, [.35, seed, 0], 1, q => { for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; const C = Math.cos(a), Z = Math.sin(a); q.quad([C * .015, .0, Z * .015], [C * .075 - Z * .04, .022, Z * .075 + C * .04], [C * .125, .03, Z * .125], [C * .075 + Z * .04, .022, Z * .075 - C * .04], i % 2 ? c[0] : shadeC(c[0], .88)); } q.ell(0, .02, 0, .036, .026, .036, c[1], { seg: 5, rows: 2 }); }); g.tri([x, h * .3, z], [x - .1, h * .5, z + .03], [x - .03, h * .45, z - .02], 0x5f8a3c); g.sway = 0; }
const crop = { 17: g => blades(g, 14, .3, .36, [0x86b04a, 0x9cc25a], 1), 18: g => blades(g, 22, .62, .38, [0xa0b450, 0xb8b85a], 2), 19: g => wheat(g), 20: g => blades(g, 14, .28, .34, [0x5f9a3c, 0x74ae4a], 3), 21: g => { blades(g, 24, .4, .34, [0x5f9a3c, 0x74ae4a], 4); for (const [x, z] of [[-.2, -.18], [.2, -.14], [0, .2]]) g.ell(x, .03, z, .075, .09, .075, 0xe87a2a, { seg: 7 }); }, 22: g => blades(g, 18, .5, .36, [0x74a45a, 0x8ab86a], 5, .025), 23: g => { blades(g, 22, .7, .36, [0x74a45a, 0x8ab86a], 6, .025); const r = rng(9); for (let i = 0; i < 12; i++) g.ell((r() - .5) * .7, .55 + r() * .28, (r() - .5) * .7, .05, .03, .05, 0x6a8cf0, { seg: 6, rows: 3 }); } };
function wheat(g) { const r = rng(31); for (let i = 0; i < 15; i++) { const x = (r() - .5) * .8, z = (r() - .5) * .8, h = .72 + r() * .22, l = (r() - .5) * .14; g.sway = (a, y) => Math.max(0, y) * .8; g.cyl(x, -.03, z, x + l, h, z, .012, .01, 0xc9a24a, { seg: 3, cap: false }); g.ell(x + l * 1.2, h + .06, z, .034, .11, .034, 0xeac060, { seg: 5, rows: 4, r: [0, 0, -l * 2] }); } g.sway = 0; }
const PLANT = {
  80: v => g => blades(g, 13, .5 + v * .09, .46, [0x7da846, 0x6b983c, 0x93b851], 20 + v), 52: v => g => { blades(g, 7, .28, .4, [0x7da846, 0x6b983c], 50 + v); const r = rng(60 + v); for (let i = 0; i < 4; i++) flower(g, (r() - .5) * .66, (r() - .5) * .66, .3 + r() * .2, FLOW[v % 5], r() * 6); },
  62: v => g => { blades(g, 9, 1.05, .34, [0x7a8a44, 0x8c9a50], 70 + v, .04); const r = rng(71 + v); for (let i = 0; i < 3; i++) { const x = (r() - .5) * .5, z = (r() - .5) * .5; g.sway = (a, y) => Math.max(0, y) * .5; g.cyl(x, 0, z, x, 1, z, .012, .012, 0x7a8a44, { seg: 3, cap: false }); g.cyl(x, .84, z, x, 1.1, z, .045, .035, 0x6a4326, { seg: 5 }); } g.sway = 0; },
  63: () => g => { for (const [x, z, s] of [[-.2, .1, .2], [.18, -.16, .17], [.12, .22, .14]]) g.cyl(x, .02, z, x, .035, z, s, s, 0x4e7c3e, { seg: 9 }); g.at(.02, .05, 0, [0, 0, 0], 1, q => { for (let j = 0; j < 2; j++) for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + j * .4; q.ell(Math.cos(a) * (.13 - j * .05), .06 + j * .05, Math.sin(a) * (.13 - j * .05), .1, .028, .05, j ? 0xffffff : 0xf2dcec, { seg: 6, rows: 3, r: [0, -a, .6 + j * .4] }); } q.ell(0, .12, 0, .05, .05, .05, 0xf6cc4a, { seg: 6 }); }); },
  24: () => g => { g.cyl(0, 0, 0, .02, .42, 0, .025, .015, 0x6a4a2c, { seg: 5 }); const r = rng(5); g.sway = .15; for (let i = 0; i < 9; i++) { const a = r() * 6.283; g.ell(Math.cos(a) * .12, .34 + r() * .24, Math.sin(a) * .12, .1, .03, .055, r() < .5 ? 0x6fa23e : 0x86b84c, { seg: 6, rows: 3, r: [0, -a, .4] }); } g.sway = 0; },
  81: v => g => { const r = rng(90 + v); for (let i = 0; i < 3; i++) { const x = (r() - .5) * .6, z = (r() - .5) * .6, s = .7 + r() * .8; g.cyl(x, 0, z, x + .02, .2 * s, z, .035 * s, .025 * s, 0xd9e6d4, { seg: 5, e: .15, cap: false }); g.ell(x + .02, .19 * s, z, .15 * s, .13 * s, .15 * s, 0x48d6c8, { seg: 7, rows: 3, to: .55, e: .75 }); g.cyl(x + .02, .175 * s, z, x + .02, .185 * s, z, .14 * s, .14 * s, 0xc8fff4, { seg: 7, e: .8 }); } },
  82: v => g => { const r = rng(110 + v); for (let i = 0; i < 7; i++) { const a = r() * 6.283, d = i ? .1 + r() * .2 : 0, h = i ? .24 + r() * .34 : .8; shard(g, Math.cos(a) * d, 0, Math.sin(a) * d, Math.cos(a) * d * 1.4, h, .07 + h * .06, [0xb27aff, 0x9058e8, 0xd6a8ff][i % 3], .55); } },
  67: v => g => { const r = rng(120 + v); for (let i = 0; i < 6; i++) { const a = r() * 6.283, d = i ? .1 + r() * .16 : 0, h = i ? .24 + r() * .3 : .72; shard(g, Math.cos(a) * d, 0, Math.sin(a) * d, Math.cos(a) * d * 1.3, h, .06 + h * .05, [0xc6ecff, 0x92ccf4, 0xe8f8ff][i % 3], .5); } },
  51: () => g => { g.cyl(0, -.04, 0, 0, .5, 0, .035, .045, WOOD, { seg: 7 }); g.cyl(0, .44, 0, 0, .54, 0, .062, .07, 0x3a3230, { seg: 7 }); flame(g, 0, .55, 0, 1); },
  85: () => g => { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; g.ell(Math.cos(a) * .38, .04, Math.sin(a) * .38, .11, .085, .1, [0x8f8b84, 0x7a766f, 0xa09b92][i % 3], { seg: 7 }); } for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; g.cyl(Math.cos(a) * .3, .03, Math.sin(a) * .3, -Math.cos(a) * .05, .27, -Math.sin(a) * .05, .055, .045, 0x5a3c24, { seg: 6 }); } g.ell(0, .05, 0, .24, .05, .24, 0xff6a20, { seg: 8, e: .9 }); flame(g, 0, .1, 0, 2.5); },
  91: () => g => { for (const [x, z, h] of [[-.16, .06, .3], [.04, -.1, .44], [.18, .12, .22]]) { g.cyl(x, 0, z, x, .02, z, .085, .085, 0x8a6a34, { seg: 9 }); g.cyl(x, .02, z, x, h, z, .048, .044, 0xf0e4c4, { seg: 8 }); flame(g, x, h, z, .42); } },
  92: () => g => { g.lathe([[.0, 0], [.13, 0], [.17, .2], [.2, .22], [.2, .27], [.165, .27], [.15, .24], [0, .24, 0x4a3222]], 0xb5653e, { seg: 12 }); g.at(0, .25, 0, null, 1, q => { blades(q, 8, .22, .1, [0x6f9f40], 7); flower(q, 0, 0, .3, FLOW[3], 1); flower(q, -.08, .05, .22, FLOW[3], 2.5); flower(q, .07, -.06, .24, FLOW[1], 4); }); }
};
function shard(g, x, y, z, tx, h, r, c, e) { const f = h < .3 ? 4 : 5; for (let i = 0; i < f; i++) { const a = i / f * 6.283, b = (i + 1) / f * 6.283, p = (t, k, hh) => [x + (tx - x) * hh / h + Math.cos(t) * r * k, y + hh, z + Math.sin(t) * r * k], cc = shadeC(c, .8 + (i % 3) * .2); g.quad(p(a, .8, 0), p(b, .8, 0), p(b, 1, h * .66), p(a, 1, h * .66), cc, e); g.tri(p(a, 1, h * .66), p(b, 1, h * .66), [tx, y + h, z], shadeC(c, 1 + (i % 2) * .2), e); } }
function flame(g, x, y, z, s) { g.sway = (a, yy) => Math.max(0, yy - y) * .5 / Math.max(.6, s); for (const [k, w, c, e] of [[1, 1, 0xff7a1e, .8], [.72, .7, 0xffb234, 1], [.42, .42, 0xfff0a8, 1]]) g.at(x, y, z, null, s, q => q.lathe([[.0, -.02], [.055 * w, .02], [.062 * w, .07 * k], [.03 * w, .15 * k], [0, .23 * k]], c, { seg: 7, e })); g.sway = 0; }

/* ---------- furniture and workplaces (each fits one block, faces +z) ---------- */
const legs4 = (g, w, d, h, t, c) => { for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * w, h / 2, z * d, t, h, t, c, { b: .012 }); };
const cask = (g, x, y, z, r, h, c) => g.at(x, y, z, null, 1, q => { q.lathe([[0, 0], [r * .8, 0], [r * .96, h * .22], [r, h * .5], [r * .96, h * .78], [r * .8, h], [r * .72, h], [r * .72, h - .03], [0, h - .03, shadeC(c, .8)]], c, { seg: 14 }); for (const t of [.14, .36, .64, .86]) { const w = r * (1 - Math.pow(Math.abs(t - .5) * 2, 2) * .19) + .008; q.cyl(0, h * t - .022, 0, 0, h * t + .022, 0, w, w, 0x55535a, { seg: 14, cap: false }); } });
const PM = {
  14: g => { g.cyl(0, 0, 0, 0, .06, 0, .2, .17, 0x3c3a40, { seg: 8 }); g.cyl(0, .06, 0, 0, .5, 0, .14, .14, 0xffd98a, { seg: 8, e: 1 }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; g.box(Math.cos(a) * .155, .28, Math.sin(a) * .155, .025, .46, .025, 0x3c3a40, { b: 0 }); } g.cyl(0, .5, 0, 0, .68, 0, .21, .05, 0x3c3a40, { seg: 8 }); g.at(0, .74, 0, [1.57, 0, 0], 1, q => { for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, b = a + .63; q.cyl(Math.cos(a) * .07, 0, Math.sin(a) * .07, Math.cos(b) * .07, 0, Math.sin(b) * .07, .014, .014, 0x55535a, { seg: 4 }); } }); },
  32: g => { legs4(g, .42, .44, .2, .1, WOODD); g.box(0, .24, 0, .92, .14, .96, WOOD); g.box(0, .52, -.46, .94, .7, .08, WOOD, { b: .03 }); g.box(0, .3, .46, .94, .34, .07, WOOD, { b: .03 }); g.box(0, .36, .01, .84, .14, .88, 0xf0e8d6, { b: .05 }); g.box(0, .4, .15, .9, .15, .62, 0x9c3a36, { b: .06 }); g.box(0, .485, -.13, .9, .03, .1, 0xe8c46a, { b: .01 }); g.ell(0, .47, -.31, .3, .08, .12, 0xfaf4e6, { seg: 10 }); },
  33: g => { g.box(0, .27, 0, .86, .46, .62, 0x9a6a3a, { b: .02 }); g.at(0, .5, 0, [0, 0, 1.5708], 1, q => q.cyl(0, -.43, 0, 0, .43, 0, .31, .31, 0x8a5c31, { seg: 14 })); for (const x of [-.32, .32]) { g.box(x, .28, 0, .08, .5, .66, 0x5a5860, { b: .01 }); g.at(x, .5, 0, [0, 0, 1.5708], 1, q => q.cyl(0, -.04, 0, 0, .04, 0, .33, .33, 0x5a5860, { seg: 14 })); } g.box(0, .5, .31, .9, .05, .05, 0x5a5860, { b: .01 }); g.box(0, .46, .335, .16, .19, .05, 0xe0ac40, { b: .02 }); g.box(0, .44, .365, .035, .07, .01, 0x2a2018, { b: 0 }); },
  34: g => { g.ell(0, .1, 0, .48, .78, .46, 0xb89a80, { seg: 14, to: .56 }); g.box(0, .06, 0, .96, .12, .94, 0x8f8b84); arch(g, 0, .12, .42, .2, .34, .1, 0x7a6658, 0x2a1610); g.ell(0, .2, .4, .15, .06, .06, 0xff8a2a, { seg: 8, e: 1 }); g.cyl(0, .8, -.16, 0, 1, -.16, .1, .085, 0x8a7058, { seg: 8 }); },
  35: g => { g.cyl(0, 0, 0, 0, .36, 0, .32, .28, 0x7a5432, { seg: 10, capC: 0xb98f5c }); g.box(0, .44, 0, .34, .14, .3, 0x4c4c56); g.box(0, .57, 0, .2, .16, .22, 0x4c4c56); g.box(.02, .72, 0, .54, .17, .28, 0x646672, { b: .025 }); g.cyl(-.24, .73, 0, -.47, .76, 0, .12, .015, 0x646672, { seg: 8 }); g.at(.12, .84, .02, [0, .6, 0], 1, q => { q.box(0, 0, 0, .34, .035, .04, WOOD, { b: .01 }); q.box(.17, 0, 0, .09, .09, .15, 0x8c8f9a); }); },
  36: g => { for (const [y, w] of [[.26, .94], [.74, .9]]) { g.box(0, y, 0, w, .48, .66, 0xdcb458, { b: .07 }); for (const x of [-.24, .24]) g.box(x, y, 0, .04, .5, .68, 0x8a5a2a, { b: .01 }); } const r = rng(4); for (let i = 0; i < 40; i++) { const x = (r() - .5) * .9, y = r() * .96, s = r() < .5 ? 1 : -1; g.box(x, y, s * .34, .015, .1 + r() * .1, .02, r() < .5 ? 0xf0d080 : 0xb88e3c, { b: 0, r: [0, 0, r() * 3] }); } },
  37: g => { g.cyl(0, 0, 0, 0, .5, 0, .4, .36, 0x75532f, { seg: 12, capC: 0xcfa268 }); g.cyl(0, .5, 0, 0, .503, 0, .22, .22, 0xb98b52, { seg: 12 }); g.at(.06, .52, 0, [0, .4, -.65], 1, q => { q.box(0, .26, 0, .045, .62, .05, WOODL, { b: .012 }); q.prism([[-.02, -.05], [-.02, .1], [.2, .15], [.23, .02], [.2, -.1]], -.02, .02, 0xb4bbc6, { bev: .01 }); }); g.cyl(-.38, .09, .26, -.1, .09, .42, .085, .085, 0x8a6236, { seg: 8, capC: 0xd4aa72 }); },
  38: g => { g.box(0, .5, -.1, .16, 1, .16, WOODD); g.box(0, .92, -.02, .7, .12, .12, WOOD); g.box(.18, .78, -.06, .08, .42, .08, WOOD, { r: [0, 0, -.8] }); g.at(-.28, .72, .02, null, .55, q => PM[14](q)); g.at(.05, .36, .06, [0, 0, 2.5], .62, q => pickModel(q, METAL.iron)); g.at(.3, .0, .22, null, 1, q => { q.ell(0, .1, 0, .16, .12, .14, 0x8f8b84, { seg: 7 }); q.ell(-.22, .08, .06, .11, .09, .1, 0x3a3a42, { seg: 6 }); }); },
  39: g => { bench(g); g.at(-.2, .66, .05, [0, .5, 1.57], .5, q => arrowModel(q)); g.at(-.1, .66, -.08, [0, .2, 1.57], .5, q => arrowModel(q)); g.cyl(.28, .62, -.12, .28, .86, -.12, .1, .12, LEATHER, { seg: 9, capC: 0x2a1a10 }); for (let i = 0; i < 4; i++) g.box(.24 + i * .03, .93, -.14 + (i % 2) * .05, .015, .18, .06, [0xd8d0c0, 0xb84a3a, 0xe8e0d0, 0x5a7ab0][i], { b: 0 }); g.box(.1, .65, .2, .2, .04, .1, 0xe8dcc4); },
  40: g => { legs4(g, .4, .2, .3, .08, WOODD); g.box(0, .3, 0, .96, .06, .48, WOOD); for (const z of [-.24, .24]) g.box(0, .42, z, .98, .24, .06, WOOD, { r: [z * .7, 0, 0] }); for (const x of [-.47, .47]) g.box(x, .42, 0, .06, .26, .5, WOOD); g.ell(0, .42, 0, .42, .13, .2, 0xe0bc5e, { seg: 10, lump: .06 }); },
  41: g => { bench(g); g.box(-.16, .72, 0, .36, .18, .28, 0xb2aca2, { b: .025 }); g.at(.24, .66, .08, [0, .8, 1.57], .75, q => { q.box(0, 0, 0, .05, .3, .05, WOODL, { b: .01 }); q.box(0, .18, 0, .1, .12, .18, 0x8c8f9a); }); g.box(.2, .64, -.14, .03, .03, .24, 0xb4bbc6, { b: 0 }); for (const [x, y] of [[-.26, .1], [.02, .1], [.28, .1], [-.12, .27], [.16, .27]]) g.box(x, y, -.05, .25, .16, .3, shadeC(0xb2aca2, .9 + x * .3), { b: .02 }); },
  42: g => { rack(g); g.at(-.24, .22, .06, [-.12, 0, 0], .72, q => swordModel(q, 111)); g.at(.04, .22, .06, [-.12, 0, 0], .72, q => swordModel(q, 112)); g.at(.29, .05, .07, [-.12, 0, 0], .9, q => spearModel(q)); },
  43: g => { rack(g); g.at(-.2, .52, .1, [0, 1.57, 0], .8, q => bowModel(q)); g.cyl(.18, .16, .06, .18, .56, .04, .1, .12, LEATHER, { seg: 9, capC: 0x1e120a }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; g.at(.18 + Math.cos(a) * .05, .3, .05 + Math.sin(a) * .05, [0, 0, 0], .62, q => arrowModel(q, true)); } },
  44: g => { for (const x of [-.45, .45]) for (const z of [-.4, .42]) g.box(x, z < 0 ? .52 : .46, z, .07, z < 0 ? 1.04 : .92, .07, WOODD); g.box(0, .42, .1, .98, .07, .66, WOOD); g.box(0, .2, .4, .92, .38, .04, 0x9a6a3a); for (let i = 0; i < 6; i++) g.box(-.42 + i * .168, 1, .04, .168, .035, 1.06, i % 2 ? 0xf0e6d0 : 0xa83a34, { r: [.14, 0, 0], b: 0 }); for (let i = 0; i < 6; i++) g.ell(-.42 + i * .168, .92, .56, .084, .07, .015, i % 2 ? 0xf0e6d0 : 0xa83a34, { seg: 8 }); for (let i = 0; i < 6; i++) g.ell(-.34 + (i % 3) * .1, .5 + (i > 2 ? .05 : 0), .1 + (i > 2 ? .1 : .22), .055, .055, .055, i % 2 ? 0xc84a34 : 0xd8b03a, { seg: 7 }); g.ell(.2, .52, .2, .15, .075, .09, 0xc58a48, { seg: 9 }); g.cyl(.32, .46, -.06, .32, .66, -.06, .07, .06, 0x5a8a9a, { seg: 8 }); },
  45: g => { legs4(g, .3, .2, .16, .09, WOODD); g.at(0, .5, -.38, [1.5708, 0, 0], 1, q => cask(q, 0, 0, 0, .38, .76, 0x94602f)); g.cyl(0, .3, .38, 0, .3, .46, .03, .03, 0xe0ac40, { seg: 6 }); g.box(0, .36, .45, .025, .1, .025, 0xe0ac40, { b: 0 }); g.cyl(.3, 0, .36, .3, .17, .36, .08, .07, 0x9aa2ae, { seg: 8, capC: 0xf6ead0 }); },
  46: g => { for (const [x, z] of [[-.26, .2], [.26, .2], [0, -.26]]) g.cyl(x, 0, z, 0, .5, 0, .03, .03, WOODD, { seg: 6 }); g.at(0, .56, .04, [-.25, 0, .16], 1, q => { q.ell(0, .02, 0, .2, .25, .09, 0xbf7a38, { seg: 12 }); q.cyl(0, .02, .083, 0, .02, .092, .055, .055, 0x2a1810, { seg: 9 }); q.box(0, .4, .03, .06, .42, .04, WOODD); q.box(0, .63, -.01, .1, .1, .03, WOODD, { r: [-.5, 0, 0] }); for (const s of [-.018, 0, .018]) q.box(s, .28, .095, .004, .6, .004, 0xf4ecd4, { b: 0 }); }); },
  47: g => { g.box(0, .06, 0, .98, .12, .84, 0xa59f94); g.box(0, .4, 0, .74, .58, .58, 0xc8c1b4, { b: .03 }); g.box(0, .74, 0, .94, .1, .8, 0xd8d2c6, { b: .03 }); g.box(0, .8, 0, .4, .02, .82, 0xf4ecd8, { b: 0 }); g.box(0, .6, .41, .4, .38, .015, 0xf4ecd8, { b: 0 }); g.box(0, .56, .422, .05, .22, .01, 0xe0ac40, { b: 0 }); g.box(0, .6, .422, .15, .05, .01, 0xe0ac40, { b: 0 }); for (const x of [-.32, .32]) { g.cyl(x, .79, 0, x, .96, 0, .045, .04, 0xf6ecd0, { seg: 8 }); flame(g, x, .96, 0, .45); } g.lathe([[0, .8], [.09, .8], [.03, .84], [.03, .9], [.1, .94], [.1, 1.02], [.08, 1.02], [.07, .95], [0, .95]], 0xf0bc48, { seg: 10 }); },
  48: g => { g.box(0, .05, 0, .56, .1, .5, WOODD); g.box(0, .42, 0, .16, .7, .16, WOOD); g.at(0, .86, .02, [.5, 0, 0], 1, q => { q.box(0, 0, 0, .74, .05, .5, WOOD, { b: .015 }); q.box(0, -.0, .24, .74, .08, .03, WOODD, { b: .01 }); q.box(-.16, .05, 0, .31, .045, .38, 0xf4ead0, { r: [0, 0, .08], b: .01 }); q.box(.16, .05, 0, .31, .045, .38, 0xf4ead0, { r: [0, 0, -.08], b: .01 }); for (let i = 0; i < 5; i++) for (const x of [-.16, .16]) q.box(x, .078, -.12 + i * .06, .2, .004, .012, 0x6a5238, { b: 0 }); q.box(0, .06, .2, .03, .01, .16, 0xa83a34, { b: 0 }); }); },
  49: g => { g.cyl(0, 0, 0, 0, .1, 0, .22, .16, 0x8f8b84, { seg: 9 }); g.cyl(0, 0, 0, 0, 1.94, 0, .042, .034, WOODD, { seg: 7 }); g.ell(0, 1.99, 0, .06, .08, .06, 0xf0bc48, { seg: 8 }); g.cyl(-.4, 1.8, 0, .4, 1.8, 0, .025, .025, WOOD, { seg: 6 }); g.sway = (x, y) => Math.max(0, 1.75 - y) * .28; const c = 0x2f56a8; for (let j = 0; j < 7; j++) { const y1 = 1.78 - j * .16, y0 = y1 - .16; for (let i = 0; i < 4; i++) { const x0 = -.34 + i * .17, x1 = x0 + .17, z = t => .03 + Math.sin(t * 9 + j * .5) * .02, tail = j === 6 ? [0, .1, .1, 0] : [0, 0, 0, 0]; const yb0 = j === 6 ? y0 + (i === 2 ? .16 : i === 1 ? 0 : i === 3 ? 0 : 0) : y0; void tail; if (j === 6 && (i === 1 || i === 2)) { g.tri([x0, y1, z(x0)], [x1, y1, z(x1)], [i === 1 ? x0 : x1, y0, z(i === 1 ? x0 : x1)], c); continue; } g.quad([x0, yb0, z(x0)], [x1, y0, z(x1)], [x1, y1, z(x1)], [x0, y1, z(x0)], c); } }
    for (const s of [-1, 1]) g.box(s * .32, 1.3, .058, .025, .92, .008, 0xf0bc48, { b: 0 }); for (let i = 0; i < 4; i++) { g.box(-.24 + i * .08, 1.22 + i * .07, .062, .11, .05, .008, 0xf0bc48, { b: 0, r: [0, 0, .72] }); g.box(.24 - i * .08, 1.22 + i * .07, .062, .11, .05, .008, 0xf0bc48, { b: 0, r: [0, 0, -.72] }); } g.ell(0, 1.2, .062, .06, .08, .01, 0xf0bc48, { seg: 8 }); g.sway = 0; },
  53: g => { for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; g.ell(Math.cos(a) * .3, .14, Math.sin(a) * .3, .2, .2, .18, 0x6d7466, { seg: 7 }); } g.ell(0, .3, 0, .32, .24, .32, 0x5c6356, { seg: 8 }); g.ell(0, .62, 0, .17, .2, .17, 0x8affb0, { seg: 9, e: .9 }); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; g.cyl(Math.cos(a) * .24, .4, Math.sin(a) * .24, Math.cos(a) * .14, .88, Math.sin(a) * .14, .035, .012, 0xd8ccb0, { seg: 5 }); } },
  74: g => { g.box(0, .24, .04, .86, .46, .76, 0xc9983a, { b: .03 }); g.box(0, .5, .08, .68, .1, .6, 0x9c3036, { b: .04 }); g.box(0, .92, -.38, .86, 1.0, .12, 0xc9983a, { b: .03 }); g.box(0, .94, -.3, .62, .72, .06, 0x9c3036, { b: .03 }); for (const x of [-.4, .4]) { g.box(x, .62, .06, .1, .12, .66, 0xe0b04a, { b: .03 }); g.ell(x, 1.46, -.38, .08, .1, .08, 0xf6cc62, { seg: 8 }); g.ell(x, .7, .38, .07, .07, .07, 0xf6cc62, { seg: 8 }); } g.ell(0, 1.42, -.34, .1, .12, .05, 0xc03a4a, { seg: 8, e: .25 }); },
  77: g => { g.box(0, .08, 0, .98, .16, .98, 0x4c4a58, { b: .03 }); g.cyl(0, .16, 0, 0, .82, 0, .3, .24, 0x5a5868, { seg: 8 }); g.cyl(0, .82, 0, 0, .94, 0, .42, .44, 0x4c4a58, { seg: 8 }); g.cyl(0, .94, 0, 0, .95, 0, .3, .3, 0xb47aff, { seg: 10, e: .85 }); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .39; g.box(Math.cos(a) * .275, .5, Math.sin(a) * .275, .03, .28, .03, 0xb47aff, { b: 0, e: .9 }); } },
  78: g => { g.box(0, .05, 0, .8, .1, .6, 0x6c7470, { b: .03 }); g.at(0, 0, 0, [-.03, 0, .04], 1, q => { q.box(0, .66, 0, .66, 1.2, .3, 0x7c8488, { b: .08, taper: .78 }); const R = (x, y, r) => q.box(x, y, .152 - y * .008, .035, .17, .02, 0x7cc8ff, { b: 0, r: [0, 0, r], e: .95 }); for (const [x, y] of [[-.14, .95], [.1, .95], [-.02, .66], [-.14, .4], [.12, .4]]) { R(x, y, 0); R(x + .045, y + .04, .8); R(x + .045, y - .04, -.8 + x); } }); },
  86: g => { legs4(g, .38, .38, .8, .1, WOODD); g.box(0, .86, 0, .98, .1, .98, 0xa87542, { b: .025 }); g.box(0, .7, .4, .7, .08, .05, WOODD); g.box(0, .7, -.4, .7, .08, .05, WOODD); g.lathe([[0, .91], [.09, .91], [.14, .95], [.12, .95], [.08, .93], [0, .93]], 0xc8b48a, { seg: 10 }); },
  87: g => { legs4(g, .24, .24, .46, .075, WOODD); g.box(0, .48, 0, .58, .07, .58, 0xa87542, { b: .02 }); for (const x of [-.24, .24]) g.box(x, .78, -.25, .07, .6, .07, WOODD); for (const y of [.72, .92, 1.03]) g.box(0, y, -.25, .46, .08, .045, 0xa87542, { b: .015 }); g.box(0, .53, .01, .46, .045, .44, 0x9c3a36, { b: .02 }); },
  88: g => { g.box(0, .5, -.42, .98, 1, .06, WOODD); for (const x of [-.47, .47]) g.box(x, .5, -.12, .06, 1, .6, WOOD); for (const y of [.03, .5, .97]) g.box(0, y, -.12, .94, .06, .6, WOOD); const bc = [0x9a3a34, 0x33588e, 0x5a7a3a, 0xc0903a, 0x6a4470, 0x8a5a3a], r = rng(12); for (const y of [.06, .53]) { let x = -.42; while (x < .36) { const w = .05 + r() * .05, h = .26 + r() * .12; g.box(x + w / 2, y + h / 2, -.06, w * .92, h, .36, bc[Math.floor(r() * 6)], { b: .01, r: [0, 0, r() < .12 ? -.16 : 0] }); g.box(x + w / 2, y + h * .75, .125, w * .8, .02, .005, 0xe8c46a, { b: 0 }); x += w + .006; } } },
  89: g => { g.box(0, .48, 0, .86, .88, .86, 0xb98a52, { b: .01 }); for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * .43, .48, z * .43, .11, .96, .11, WOOD); for (const y of [.06, .9]) for (const s of [-1, 1]) { g.box(0, y, s * .45, .84, .12, .06, WOOD); g.box(s * .45, y, 0, .06, .12, .84, WOOD); } for (const s of [-1, 1]) { g.box(0, .48, s * .44, .1, 1.05, .05, WOOD, { r: [0, 0, .78] }); g.box(s * .44, .48, 0, .05, 1.05, .1, WOOD, { r: [.78, 0, 0] }); } },
  90: g => { g.box(0, .5, -.45, .86, .72, .05, 0x7ab0d8, { b: 0 }); g.box(0, .34, -.42, .82, .28, .02, 0x6a9a48, { b: 0 }); g.ell(-.16, .44, -.415, .3, .14, .02, 0x4f7f3c, { seg: 10 }); g.ell(.22, .4, -.41, .26, .12, .02, 0x86b050, { seg: 10 }); g.ell(.2, .7, -.415, .07, .07, .01, 0xffe9a0, { seg: 9, e: .2 }); g.box(-.18, .56, -.4, .08, .16, .02, 0xb8b0a4, { b: 0 }); g.box(-.18, .67, -.4, .1, .06, .02, 0xa84a38, { b: 0, taper: .1 }); for (const y of [.12, .88]) g.box(0, y, -.42, .96, .08, .09, 0xe0ac40, { b: .025 }); for (const x of [-.45, .45]) g.box(x, .5, -.42, .08, .84, .09, 0xe0ac40, { b: .025 }); },
  97: g => { g.box(0, .05, 0, .4, .1, .4, 0x4a3c5c, { b: .03 }); shard(g, 0, .1, 0, 0, .74, .17, 0xd8a8ff, 1); for (let i = 0; i < 4; i++) { const a = i * 1.57 + .78; g.cyl(Math.cos(a) * .22, .08, Math.sin(a) * .22, Math.cos(a) * .2, .5, Math.sin(a) * .2, .022, .012, 0xe0ac40, { seg: 5 }); } },
  99: g => { for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) { const a = (i + (j % 2) * .5) / 9 * 6.283; g.box(Math.cos(a) * .4, .1 + j * .19, Math.sin(a) * .4, .15, .18, .27, shadeC(0xa09a8f, .88 + ((i * 7 + j * 3) % 5) * .05), { r: [0, -a, 0], b: .025 }); } g.cyl(0, .38, 0, 0, .4, 0, .34, .34, 0x3f86b0, { seg: 12, e: .08 }); for (const x of [-.42, .42]) g.box(x, .95, 0, .08, .8, .08, WOODD); g.cyl(-.42, 1.12, 0, .42, 1.12, 0, .05, .05, WOOD, { seg: 7 }); for (const s of [-1, 1]) g.box(0, 1.4, s * .2, 1.04, .05, .5, 0xa84f38, { r: [s * .7, 0, 0], b: .01 }); g.cyl(0, .8, 0, 0, 1.1, 0, .012, .012, 0xcdb98a, { seg: 4 }); g.cyl(0, .62, 0, 0, .8, 0, .09, .11, WOOD, { seg: 8, capC: 0x3f86b0 }); },
  214: g => { g.box(0, .07, 0, .9, .14, .9, 0xb2aca2, { b: .025 }); g.cyl(0, .14, 0, 0, .86, 0, .33, .31, 0xc0bab0, { seg: 14, cap: false }); g.box(0, .93, 0, .9, .14, .9, 0xb2aca2, { b: .025 }); for (const y of [.17, .83]) g.cyl(0, y - .025, 0, 0, y + .025, 0, .38, .38, 0xaaa499, { seg: 14 }); },
  218: g => { g.box(0, .16, 0, .96, .26, .4, WOOD, { b: .02 }); g.box(0, .29, 0, .88, .02, .32, 0x4a3222, { b: 0 }); g.at(0, .28, 0, null, 1, q => { q.at(0, 0, 0, null, [2, 1, .8], w => blades(w, 26, .22, .2, [0x6f9f40, 0x86b04a], 41)); for (let i = 0; i < 7; i++) flower(q, -.38 + i * .125, (i % 2 ? .06 : -.05), .2 + (i % 3) * .05, FLOW[[0, 3, 1, 2, 0, 4, 3][i]], i); }); },
  219: g => { g.box(0, .97, 0, .3, .06, .3, WOODD); g.cyl(0, .72, 0, 0, .95, 0, .015, .015, 0x3c3a40, { seg: 5 }); g.at(0, .08, 0, null, .9, q => PM[14](q)); }
};
function bench(g) { legs4(g, .4, .26, .56, .1, WOODD); g.box(0, .6, 0, .98, .09, .68, 0xa87542, { b: .02 }); g.box(0, .2, 0, .8, .05, .5, WOOD); }
function rack(g) { for (const x of [-.44, .44]) { g.box(x, .5, -.04, .08, 1, .1, WOODD); g.box(x, .04, .06, .1, .08, .5, WOODD); } g.box(0, .8, -.02, .9, .08, .08, WOOD); g.box(0, .24, -.02, .9, .08, .08, WOOD); }
function arch(g, x, y, z, w, h, d, c, inner) { g.box(x, y + h * .4, z - .02, w * 2 - .06, h * .8, d, inner, { b: 0 }); for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI; g.box(x + Math.cos(a) * w, y + h * .6 + Math.sin(a) * w * .8, z + .02, .1, .11, d + .06, c, { r: [0, 0, a], b: .015 }); } for (const s of [-1, 1]) g.box(x + s * w, y + h * .25, z + .02, .1, h * .5, d + .06, c, { b: .015 }); }
const forge = (c, glow, trim) => g => { g.box(0, .06, 0, .98, .12, .98, shadeC(c, .8)); g.box(0, .42, -.02, .9, .62, .88, c, { b: .04 }); arch(g, 0, .14, .42, .24, .38, .1, shadeC(c, .7), 0x1c0e0a); g.ell(0, .24, .42, .19, .1, .07, glow, { seg: 9, e: 1 }); g.box(0, .76, 0, .98, .1, .96, shadeC(c, 1.12), { b: .03 }); g.cyl(0, .81, .08, 0, .83, .08, .24, .24, glow, { seg: 10, e: 1 }); g.box(0, 1.08, -.3, .4, .56, .3, c, { b: .04, taper: .7 }); if (trim) for (const x of [-.44, .44]) { g.box(x, .42, .4, .07, .66, .07, trim, { b: .015 }); g.box(0, .7, .44, .94, .06, .04, trim, { b: .01 }); } };
PM[13] = forge(0x857a70, 0xff8a2a); PM[75] = forge(0x6a6672, 0xffa838, 0x8c909c); PM[76] = forge(0x4a3c48, 0xff5a3a, 0xe0ac40);
for (const k in PM) PROP[k] = 1; for (const k of [31, 50, 56, 16, 216, 220, 221]) PROP[k] = 1;
/* fences reach for their neighbours; doors swing; ladders lean on walls */
const JOIN = id => id === 50 || id === 31 || (OPQ[id] && !PROP[id]) || ROOF[id];
const fenceT = m => tpl('f' + m, g => { g.box(0, .34, 0, .17, 1.42, .17, WOOD, { b: .025 }); g.box(0, 1.06, 0, .2, .06, .2, WOODD, { b: .02 }); for (let k = 0; k < 4; k++) if (m >> k & 1) { const [a, b] = FDIR[k]; for (const y of [.36, .78]) g.box(a * .29, y, b * .29, a ? .44 : .07, .13, b ? .44 : .07, 0x94652f, { b: .018 }); } });
const doorG = () => tpl('door', g => { for (let i = 0; i < 5; i++) g.box(.1 + i * .2, 1, 0, .192, 1.98, .09, i % 2 ? 0x8f5f33 : 0x9c6a3a, { b: .014 }); for (const y of [.36, 1.62]) { g.box(.44, y, .05, .84, .09, .02, 0x3c3a40, { b: .006 }); g.box(.44, y, -.05, .84, .09, .02, 0x3c3a40, { b: .006 }); } for (const z of [.07, -.07]) g.ell(.86, .96, z, .05, .05, .035, 0xe0ac40, { seg: 8 }); });
const ladderT = () => tpl('lad', g => { for (const x of [-.3, .3]) g.box(x, .5, -.42, .08, 1, .07, WOOD, { b: .015 }); for (let i = 0; i < 4; i++) g.box(0, .125 + i * .25, -.41, .56, .06, .06, WOODL, { b: .015 }); });

/* ---------- roofs: every roof block leans toward the nearest open edge, so eaves, ridges, hips and corners find each other ---------- */
const rsolid = (x, y, z) => { const id = vget(x, y, z); return !!id && (ROOF[id] || hides(x, y, z)); };
function roofH(cx, y, cz) { let n = 0; for (let k = 0; k < 4; k++) { const x = cx - (k & 1), z = cz - (k >> 1); if (vget(x, y + 1, z) && (ROOF[vget(x, y + 1, z)] || hides(x, y + 1, z))) return 1; if (rsolid(x, y, z)) n++; } return n === 4 ? 1 : .1; }
function roofPts(x, y, z) { // 3 x 3 heights over the block
  const c = [roofH(x, y, z), roofH(x + 1, y, z), roofH(x, y, z + 1), roofH(x + 1, y, z + 1)], h = new Array(9); h[0] = c[0]; h[2] = c[1]; h[6] = c[2]; h[8] = c[3];
  const E = [[1, 0, -1, 0, 1], [3, -1, 0, 0, 2], [5, 1, 0, 1, 3], [7, 0, 1, 2, 3]], cov = rsolid(x, y + 1, z); let nb = 0; for (const [i, a, b, p, q] of E) { const s = rsolid(x + a, y, z + b); if (s) nb++; h[i] = s ? Math.max((c[p] + c[q]) / 2, cov ? 1 : .55) : (c[p] + c[q]) / 2; if (!s && c[p] === 1 && c[q] === 1) h[i] = 1; }
  h[4] = cov ? 1 : Math.max((c[0] + c[1] + c[2] + c[3]) / 4, .55); if (c[0] + c[1] + c[2] + c[3] === 4) h[4] = 1; return h; }
function tileQuad(T, pts, n, uvs, tn, a, L, e) { const f = T.p.length / 3; for (let k = 0; k < 4; k++) { T.p.push(pts[k][0], pts[k][1], pts[k][2]); T.n.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); const uv = tileUV(tn, uvs[k][0], uvs[k][1]); T.u.push(uv[0], uv[1]); T.a.push(a, a, a, e || 0); const l = L[k] || L[0]; T.l.push(l[0], l[1], l[2], 0); } const u = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]], w = [pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2]], cr = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2]; if (cr >= 0) T.i.push(f, f + 1, f + 2, f, f + 2, f + 3); else T.i.push(f, f + 2, f + 1, f, f + 3, f + 2); }
function emitRoof(S, x, y, z, id) {
  const T = S.T, h = roofPts(x, y, z), tn = BL[id].t[0], tint = 118 + hash3(x, y, z, 3) * 20, cl = ISO ? [255, 0] : (() => { const v = lsamp(x, y + 1, z); return v < 0 ? cellLight(x, y, z) : [(v >> 4) * 17, (v & 15) * 17]; })(), L = [[cl[0], cl[1], 255]];
  const op = [!rsolid(x - 1, y, z), !rsolid(x + 1, y, z), !rsolid(x, y, z - 1), !rsolid(x, y, z + 1)], ov = .16, cov = rsolid(x, y + 1, z);
  const X = i => x + i / 2 + (cov ? 0 : i === 0 && op[0] ? -ov : i === 2 && op[1] ? ov : 0), Z = j => z + j / 2 + (cov ? 0 : j === 0 && op[2] ? -ov : j === 2 && op[3] ? ov : 0), Y = (i, j) => y + h[j * 3 + i];
  // the slope decides which way the straw or slates run
  const gx = (h[2] + h[5] + h[8]) - (h[0] + h[3] + h[6]), gz = (h[6] + h[7] + h[8]) - (h[0] + h[1] + h[2]);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const P = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [X(a), Y(a, b), Z(b)]), sx = (P[1][1] - P[0][1] + P[2][1] - P[3][1]), sz = (P[3][1] - P[0][1] + P[2][1] - P[1][1]), l = Math.hypot(sx, 1, sz), along = Math.abs(sx) > Math.abs(sz) ? 0 : Math.abs(sz) > .01 ? 1 : Math.abs(gx) > Math.abs(gz) ? 0 : 1, dir = along ? (sz || gz) : (sx || gx);
    const uv = P.map(p => { const fx = Math.min(1, Math.max(0, (p[0] - x))), fz = Math.min(1, Math.max(0, p[2] - z)); return along ? [fx, dir > 0 ? fz : 1 - fz] : [fz, dir > 0 ? fx : 1 - fx]; }); if (!cov) { const d1 = (P[0][1] + P[2][1]) / 2, d2 = (P[1][1] + P[3][1]) / 2; void d1; void d2; tileQuad(T, P, [-sx / l, 1 / l, -sz / l], uv, tn, tint, L); } }
  const side = [[0, [0, 6, 3], [-1, 0, 0]], [1, [2, 8, 5], [1, 0, 0]], [2, [0, 2, 1], [0, 0, -1]], [3, [6, 8, 7], [0, 0, 1]]];
  for (const [k, ids, n] of side) { if (!op[k]) continue; const q = ids.map(t => [X(t % 3), y + h[t], Z(Math.floor(t / 3))]); for (const [a, b] of [[0, 2], [2, 1]]) { const A = q[a], B = q[b], ua = a === 0 ? 0 : .5, ub = b === 1 ? 1 : .5; tileQuad(T, [[A[0], y, A[2]], [B[0], y, B[2]], B, A], n, [[ua, 0], [ub, 0], [ub, B[1] - y], [ua, A[1] - y]], tn, tint * .9, L); } }
  if (!hides(x, y - 1, z)) { const v = ISO ? 240 : Math.max(0, lsamp(x, y - 1, z)); tileQuad(T, [[X(0), y, Z(0)], [X(2), y, Z(0)], [X(2), y, Z(2)], [X(0), y, Z(2)]], [0, -1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], 7, 96, [[(v >> 4) * 17, (v & 15) * 17, 190]]); }
}
/* dark oak beams over plaster: a frame only where the wall ends, so whole walls read as one timber house */
function emitBeams(S, x, y, z, id) {
  const X = id === 213, same = (a, b, c) => { const q = vget(a, b, c); return q === 28 || q === 213; }, c = 0x5b3f28;
  for (let f = 0; f < 6; f++) { const F = FACES[f]; if (F.d[1]) continue; const nx = x + F.d[0], nz = z + F.d[2]; if (hides(nx, y, nz)) continue; const v = sampL(nx, y, nz), L = v < 0 ? cellLight(x, y, z) : [(v >> 4) * 17, (v & 15) * 17], ax = F.d[0] ? [0, 1] : [1, 0]; // ax: in-plane direction
    const l = same(x - ax[0], y, z - ax[1]), r = same(x + ax[0], y, z + ax[1]), u = same(x, y + 1, z), d = same(x, y - 1, z), alt = ((x * ax[0] + z * ax[1]) & 1) === 0, key = 'bm' + [X ? 1 : 0, l, r, u, d, alt].map(Number).join('');
    const g = tpl(key, g => { const t = .05, w = .15; if (!l || (alt && !X)) g.box(-.5 + w / 2, .5, t / 2, w, 1, t, c, { b: .012 }); if (!r) g.box(.5 - w / 2, .5, t / 2, w, 1, t, c, { b: .012 }); if (!u) g.box(0, 1 - w / 2, t / 2 + .004, 1, w, t, shadeC(c, 1.08), { b: .012 }); if (!d) g.box(0, w / 2, t / 2 + .004, 1, w, t, shadeC(c, .95), { b: .012 }); if (X) for (const s of [-1, 1]) g.box(0, .5, t / 2 - .006, .12, 1.32, t * .8, shadeC(c, 1.1), { r: [0, 0, s * .785], b: .01 }); });
    const k = F.d[2] > 0 ? 0 : F.d[0] > 0 ? 1 : F.d[2] < 0 ? 2 : 3, mir = k === 1 || k === 2; if (mir && l !== r) { const g2 = tpl(key + 'm', q => q.at(0, 0, 0, [0, 0, 0], [-1, 1, 1], w => w.add(g))); stamp(S.P, g2, x + .5 + F.d[0] * .5, y, z + .5 + F.d[2] * .5, k, L); } else stamp(S.P, g, x + .5 + F.d[0] * .5, y, z + .5 + F.d[2] * .5, k, L); }
}

/* ---------- smooth land ---------- */
const P0 = new Int8Array(256 * 3), N0 = new Int8Array(256 * 3);
(function () { for (let m = 1; m < 255; m++) { let n = 0; const s = [0, 0, 0], g = [0, 0, 0]; const pos = k => [(k & 1) - .5, (k >> 2 & 1) - .5, (k >> 1 & 1) - .5]; for (let k = 0; k < 8; k++) { const p = pos(k); for (let a = 0; a < 3; a++) g[a] += (m >> k & 1) ? -p[a] : p[a]; for (const b of [1, 2, 4]) { const q = k ^ b; if (q < k || (m >> k & 1) === (m >> q & 1)) continue; const r = pos(q); for (let a = 0; a < 3; a++) s[a] += (p[a] + r[a]) / 2; n++; } } for (let a = 0; a < 3; a++) { P0[m * 3 + a] = Math.round(s[a] / n * 200); N0[m * 3 + a] = Math.round(g[a] * 30); } } })();
const RS = 21, RY = H + 1, mk = new Uint8Array(RS * RS * RY), sn = new Uint8Array(RS * RS * RY), q0 = [0, 1, 2].map(() => new Float32Array(RS * RS * RY)), q1 = [0, 1, 2].map(() => new Float32Array(RS * RS * RY)), nq = [0, 1, 2].map(() => new Float32Array(RS * RS * RY)), vox = new Uint8Array((RS + 1) * (RS + 1) * (H + 1));
const VS = RS + 1; let rx0 = 0, rz0 = 0; const rI = (x, y, z) => (y * RS + (z - rz0)) * RS + (x - rx0);
function relax(cx, cz) { // corners from x0-2 to x0+18
  rx0 = cx * CS - 2; rz0 = cz * CS - 2; vox.fill(0);
  for (let y = 0; y < H; y++) for (let z = 0; z < VS; z++) { const wz = clamp(rz0 - 1 + z, 0, D - 1), row = (y * D + wz) * W, o = (y * VS + z) * VS; for (let x = 0; x < VS; x++) { const wx = clamp(rx0 - 1 + x, 0, W - 1), i = row + wx, id = world[i]; if (!id) continue; const s = soft[i]; vox[o + x] = s === 1 ? 1 : s ? 0 : OPQ[id] && !LAVA[id] ? 2 : 0; } }
  mk.fill(0); sn.fill(0); for (const a of [q0, q1, nq]) for (const b of a) b.fill(0);
  const VV = VS * VS; let any = 0;
  for (let y = 1; y < H; y++) for (let z = 0; z < RS; z++) for (let x = 0; x < RS; x++) { const b = (y - 1) * VV + z * VS + x, t = b + VV, a0 = vox[b], a1 = vox[b + 1], a2 = vox[b + VS], a3 = vox[b + VS + 1], a4 = vox[t], a5 = vox[t + 1], a6 = vox[t + VS], a7 = vox[t + VS + 1];
    const m = (a0 ? 1 : 0) | (a1 ? 2 : 0) | (a2 ? 4 : 0) | (a3 ? 8 : 0) | (a4 ? 16 : 0) | (a5 ? 32 : 0) | (a6 ? 64 : 0) | (a7 ? 128 : 0); if (!m || m === 255) continue; const s2 = (a0 | a1 | a2 | a3 | a4 | a5 | a6 | a7) & 2, i = (y * RS + z) * RS + x; mk[i] = m; sn[i] = s2 ? 1 : 0; any++;
    for (let a = 0; a < 3; a++) { nq[a][i] = N0[m * 3 + a]; if (!s2) q0[a][i] = P0[m * 3 + a] / 200; } }
  // corners listen to the neighbours they share an edge of the surface with
  const step = [1, RS * RS, RS];
  let src = q0, dst = q1; const list = []; for (let y = 1; y < H - 1; y++) for (let z = 1; z < RS - 1; z++) for (let x = 1; x < RS - 1; x++) { const i = (y * RS + z) * RS + x; if (mk[i]) { let e = 0; for (let a = 0; a < 3; a++) { if (mixedT[a][mk[i]]) e |= 1 << a; if (mixedN[a][mk[i]]) e |= 8 << a; } list.push(i, e); } }
  for (let it = 0; it < 2; it++) { for (let q = 0; q < list.length; q += 2) { const i = list[q], e = list[q + 1]; if (sn[i]) continue; let n = 0, X = 0, Y = 0, Z = 0; for (let a = 0; a < 3; a++) { if (e >> a & 1) { const j = i + step[a]; X += src[0][j] + (a === 0 ? 1 : 0); Y += src[1][j] + (a === 1 ? 1 : 0); Z += src[2][j] + (a === 2 ? 1 : 0); n++; } if (e >> (a + 3) & 1) { const j = i - step[a]; X += src[0][j] - (a === 0 ? 1 : 0); Y += src[1][j] - (a === 1 ? 1 : 0); Z += src[2][j] - (a === 2 ? 1 : 0); n++; } }
      if (!n) continue; dst[0][i] = clamp(src[0][i] * .4 + X / n * .6, -.45, .45); dst[1][i] = clamp(src[1][i] * .4 + Y / n * .6, -.45, .45); dst[2][i] = clamp(src[2][i] * .4 + Z / n * .6, -.45, .45); } [src, dst] = [dst, src]; }
  const nA = nq, x1 = Math.min(W, cx * CS + CS), z1 = Math.min(D, cz * CS + CS);
  for (let y = 0; y <= H; y++) for (let z = cz * CS; z <= z1; z++) for (let x = cx * CS; x <= x1; x++) { const i = rI(x, y, z), g = cIdx(x, y, z); if (y < H && mk[i]) { dX[g] = Math.round(src[0][i] * 127); dY[g] = Math.round(src[1][i] * 127); dZ[g] = Math.round(src[2][i] * 127); } else dX[g] = dY[g] = dZ[g] = 0; }
  return nA;
}
const mixedT = [0, 1, 2].map(a => { const pr = [[1, 3, 5, 7], [4, 5, 6, 7], [2, 3, 6, 7]][a], t = new Uint8Array(256); for (let m = 0; m < 256; m++) { let q = 0; for (const k of pr) if (m >> k & 1) q++; t[m] = q > 0 && q < 4 ? 1 : 0; } return t; });
const mixedN = [0, 1, 2].map(a => { const pr = [[0, 2, 4, 6], [0, 1, 2, 3], [0, 1, 4, 5]][a], t = new Uint8Array(256); for (let m = 0; m < 256; m++) { let q = 0; for (const k of pr) if (m >> k & 1) q++; t[m] = q > 0 && q < 4 ? 1 : 0; } return t; });
/* how far the drawn ground sits from the block it belongs to, for feet and plants */
function groundOff(px, py, pz) { const x = Math.floor(px), z = Math.floor(pz), y = Math.round(py); if (x < 0 || z < 0 || x >= W || z >= D || y < 1 || y >= H) return 0; const s = soft[idx(x, y - 1, z)], id = world[idx(x, y - 1, z)], fx = px - x, fz = pz - z; if (ROOF[id] && !shapedAt(x, y - 1, z)) { const h = roofPts(x, y - 1, z), i = fx < .5 ? 0 : 1, j = fz < .5 ? 0 : 1, u = fx * 2 - i, v = fz * 2 - j; return lerp(lerp(h[j * 3 + i], h[j * 3 + i + 1], u), lerp(h[j * 3 + 3 + i], h[j * 3 + 4 + i], u), v) - 1; } if (s !== 1) return 0; const c = (a, b) => dY[cIdx(x + a, y, z + b)] / 127; return lerp(lerp(c(0, 0), c(1, 0), fx), lerp(c(0, 1), c(1, 1), fx), fz); }

const cMap = new Int32Array(CW * CD * (H + 1)), cStamp = new Int32Array(cMap.length); let stampN = 0;
const alb8 = [0, 0, 0, 0, 0, 0];
function cornerAlb(cx, cy, cz) { let t = 0; alb8.fill(0); for (let k = 0; k < 8; k++) { const x = cx - (k & 1), y = cy - (k >> 2 & 1), z = cz - (k >> 1 & 1); if (x < 0 || z < 0 || y < 0 || x >= W || z >= D || y >= H) continue; const i = (y * D + z) * W + x; if (soft[i] !== 1) continue; const up = y + 1 < H ? world[i + W * D] : 0, w = (!up || !OPQ[up] || soft[i + W * D] > 1) ? 1 : .12, c = PALB[world[i]]; for (let a = 0; a < 6; a++) alb8[a] += c[a] * w; t += w; } if (t) for (let a = 0; a < 6; a++) alb8[a] /= t; return alb8; }
function emitGround(T, x, y, z, id, nA) {
  for (let f = 0; f < 6; f++) { const F = FACES[f], nx = x + F.d[0], ny = y + F.d[1], nz = z + F.d[2]; if (y === 0 && f === 3) continue; if (nx < 0 || nz < 0 || nx >= W || nz >= D) continue; if (hides(nx, ny, nz)) continue;
    const v = [0, 0, 0, 0]; for (let k = 0; k < 4; k++) { const c = F.c[k], gx = x + c[0], gy = y + c[1], gz = z + c[2], g = cIdx(gx, gy, gz); if (cStamp[g] === stampN && cMap[g] >= T.base) { v[k] = cMap[g]; continue; }
      const i = rI(gx, gy, gz); let a = nA[0][i], b = nA[1][i], q = nA[2][i]; for (const s of [1, RS, RS * RS]) for (const o of [s, -s]) { const j = i + o; if (j >= 0 && j < mk.length && mk[j]) { a += nA[0][j] * .6; b += nA[1][j] * .6; q += nA[2][j] * .6; } } const l = Math.hypot(a, b, q) || 1;
      v[k] = T.p.length / 3; cStamp[g] = stampN; cMap[g] = v[k]; T.p.push(gx + dX[g] / 127, gy + dY[g] / 127, gz + dZ[g] / 127); T.n.push(a / l * 127, b / l * 127, q / l * 127, 0); const A = cornerAlb(gx, gy, gz); T.a.push(A[0], A[1], A[2], 0); T.b.push(A[3], A[4], A[5], 0); const L = cornerLight(gx, gy, gz); T.l.push(L[0], L[1], L[2], 255); }
    const d = (a, b) => { const A = v[a] * 3, B = v[b] * 3; return Math.hypot(T.p[A] - T.p[B], T.p[A + 1] - T.p[B + 1], T.p[A + 2] - T.p[B + 2]); };
    if (d(0, 2) <= d(1, 3)) T.i.push(v[0], v[1], v[2], v[0], v[2], v[3]); else T.i.push(v[0], v[1], v[3], v[1], v[2], v[3]);
    if (ORE[id]) { const o = ORE[id], vr = Math.floor(hash3(x, y, z, f + 40) * 3), c = [0, 0, 0]; for (let k = 0; k < 4; k++) for (let a = 0; a < 3; a++) c[a] += T.p[v[k] * 3 + a] / 4; oreStamp(T, id, vr, f, c, cellLightAt(nx, ny, nz)); } }
}
const cellLightAt = (x, y, z) => { const v = sampL(x, y, z); return v < 0 ? [0, 0] : [(v >> 4) * 17, (v & 15) * 17]; };
function oreStamp(T, id, vr, f, c, L) { const o = ORE[id], F = FACES[f], g = tpl('ore' + id + '_' + vr + '_' + f, q => { const rot = f === 2 ? [0, 0, 0] : f === 3 ? [Math.PI, 0, 0] : F.d[0] ? [0, 0, -F.d[0] * 1.5708] : [F.d[2] * 1.5708, 0, 0]; q.at(0, 0, 0, rot, 1, w => { const r = rng(id * 7 + vr * 31); for (let i = 0; i < 4; i++) { const a = i * 1.57 + r(), d = .1 + r() * .24, s = .065 + r() * .06, X = Math.cos(a) * d, Z = Math.sin(a) * d; if (id === 83 || id === 66 || id === 71) shard(w, X, -.05, Z, X * 1.15, .1 + s * 1.7, s * .85, i % 2 ? o[0] : o[1], o[2]); else w.ell(X, .0, Z, s * 1.35, s * .85, s, i % 2 ? o[0] : o[1], { seg: 4, rows: 2, r: [0, r() * 3, .3], e: o[2] }); } }); }); stamp(T, g, c[0], c[1], c[2], 0, L); }

/* ---------- trees ---------- */
const birchy = (x, z) => biomeAt(x, z) === 0 && noise2(x * .035, z * .035, seed + 71) > .66;
function emitTrunk(S, x, y, z, id) { const T = S.P, b = birchy(x, z) && id === 5, col = b ? 0xdcd6c8 : id === 5 ? 0x7a5836 : id === 58 ? 0x55402f : 0x3a3432, below = get(x, y - 1, z), above = get(x, y + 1, z), side = !LOGB[below] && !OPQ[below]; const L = cellLight(x, y, z);
  if (side) { let k = -1; for (let q = 0; q < 4; q++) if (LOGB[get(x - FDIR[q][0], y, z - FDIR[q][1])]) k = q; const g = tpl('br' + id, g => { g.limb(0, .3, -.7, 0, .62, .15, .13, .08, col, { seg: 6 }); g.limb(0, .5, -.15, .22, .95, .2, .06, .025, col, { seg: 5 }); g.limb(0, .62, .12, -.12, 1.05, .42, .06, .02, col, { seg: 5 }); }); stamp(T, g, x + .5, y, z + .5, Math.max(0, k), L); return; }
  if (id === 58) { let t = 0; while (t < 4 && LOGB[get(x, y + t, z)]) t++; if (t < 4 && LEAFB[get(x, y + t, z)] && !LEAFB[get(x + 1, y, z)] && !LEAFB[get(x, y, z + 1)]) { const k = noise2(x * .13, z * .13, 8); pineRing(S, x, y, z, .5 + t * .08, biomeAt(x, z) === 3 ? [190, 206, 220] : [54 + k * 26, 92 + k * 22, 56], [Math.max(L[0], 200), L[1], 255]); } }
  const base = !LOGB[below], top = !LOGB[above], dead = !LEAFB[above] && top, vr = Math.floor(hash2(x, z, 5) * 3), g = tpl(['tk', id, b, base, top && dead, vr].join(), g => { const r0 = id === 5 ? .23 : .25, w = .02 * (vr - 1); g.cyl(0, base ? -.5 : 0, 0, 0, 1, 0, base ? r0 * 1.12 : r0, r0, col, { seg: 7, cap: !!(top && dead) }); if (base) for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + vr; g.cyl(Math.cos(a) * .08, .5, Math.sin(a) * .08, Math.cos(a) * .47, -.2, Math.sin(a) * .47, .15, .05, shadeC(col, .92), { seg: 5, cap: false }); } if (top && dead) { g.limb(0, .7, 0, .3, 1.5, .1, .12, .03, col, { seg: 5 }); g.limb(0, .8, 0, -.26, 1.35, -.2, .1, .025, col, { seg: 5 }); } if (b) { const r = rng(vr + 3); for (let i = 0; i < 5; i++) { const a = r() * 6.283; g.box(Math.cos(a) * .225, r(), Math.sin(a) * .225, .02, .035, .16, 0x3c3834, { r: [0, -a, 0], b: 0 }); } } else for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + w + .4, c = Math.cos(a), q = Math.sin(a), R_ = r0 * .985, t = .1; g.quad([Math.cos(a - t) * R_, 0, Math.sin(a - t) * R_], [Math.cos(a + t) * R_, 0, Math.sin(a + t) * R_], [Math.cos(a + t * .4) * R_, 1, Math.sin(a + t * .4) * R_], [Math.cos(a - t * .4) * R_, 1, Math.sin(a - t * .4) * R_], shadeC(col, .66)); void c; void q; } }); stamp(T, g, x + .5, y, z + .5, 0, L); }
function leafQuad(T, c, u, v, n, uv0, col, L, sw) { const f = T.p.length / 3; for (let k = 0; k < 4; k++) { const a = k === 1 || k === 2 ? 1 : -1, b = k < 2 ? -1 : 1; T.p.push(c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, c[2] + u[2] * a + v[2] * b); T.n.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); T.u.push(uv0[0] + (a > 0 ? .49 : .01), uv0[1] + (b > 0 ? .01 : .49)); T.a.push(col[0], col[1], col[2], 0); T.l.push(L[0], L[1], L[2], sw == null ? 255 : sw); } T.i.push(f, f + 1, f + 2, f, f + 2, f + 3); }
function pineRing(S, x, y, z, w, c, L) { for (let q = 0; q < 5; q++) { const a = q / 5 * 6.283 + y * .7; leafQuad(S.L, [x + .5 + Math.cos(a) * w * .62, y + .42, z + .5 + Math.sin(a) * w * .62], [-Math.sin(a) * w * 1.05, 0, Math.cos(a) * w * 1.05], [-Math.cos(a) * w * .62, .62, -Math.sin(a) * w * .62], [Math.cos(a) * .62, .72, Math.sin(a) * .62], [.5, 0], c, L, 130); } }
function emitLeaf(S, x, y, z, id) {
  let ox = 0, oy = 0, oz = 0, open = 0, sk = 0, bl = 0; for (const F of FACES) { const n = get(x + F.d[0], y + F.d[1], z + F.d[2]); if (!LEAFB[n]) { ox += F.d[0]; oy += F.d[1]; oz += F.d[2]; if (!OPQ[n]) open++; } const v = lsamp(x + F.d[0], y + F.d[1], z + F.d[2]); if (v > 0) { sk = Math.max(sk, v >> 4); bl = Math.max(bl, v & 15); } } if (!open) return;
  const r = i => hash3(x, y, z, 60 + i), L = [sk * 17, bl * 17, 255], C = [x + .5, y + .5, z + .5], bio = biomeAt(x, z);
  if (id === 7) { let n = [ox * .8 + (r(1) - .5) * .5, oy * .7 + .45, oz * .8 + (r(2) - .5) * .5]; const l = Math.hypot(...n) || 1; n = n.map(q => q / l); const bi = birchy(x, z), t = noise2(x * .11, z * .11, 9), dk = LEAFB[get(x, y + 1, z)] ? .84 : 1.05, c = (bi ? [186 + t * 30, 172 - t * 22, 62] : [98 + t * 46, 140 + t * 14, 52]).map(q => q * dk * (.92 + r(3) * .16));
    stamp(S.P, tpl('core' + bi, g => g.ell(0, 0, 0, .5, .46, .5, bi ? 0xa08c34 : 0x567a30, { seg: 5, rows: 3 })), C[0], C[1], C[2], 0, [L[0] * .8, L[1]]);
    for (let q = 0; q < 4; q++) { const a = q < 2 ? Math.atan2(-n[0], n[2]) + (r(10 + q) - .5) * .9 : r(10 + q) * 6.283, tl = (q < 2 ? n[1] * (Math.cos(a) * n[2] - Math.sin(a) * n[0] > 0 ? -.9 : .9) : 0) + (r(20 + q) - .5) * .7, s = .84 + r(30 + q) * .2, u = [Math.cos(a) * s, 0, Math.sin(a) * s], v = [-Math.sin(a) * Math.sin(tl) * s, Math.cos(tl) * s, Math.cos(a) * Math.sin(tl) * s]; leafQuad(S.L, [C[0] + n[0] * (q < 2 ? .46 : .22) + (r(40 + q) - .5) * .3, C[1] + n[1] * (q < 2 ? .42 : .16) + (r(43 + q) - .5) * .3, C[2] + n[2] * (q < 2 ? .46 : .22) + (r(46 + q) - .5) * .3], u, v, n, [0, 0], c, L); } return; }
  // pine: drooping boughs in tiers, pointing away from the trunk
  let ux = 0, uz = 0, bd = 9; for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) { const d = Math.hypot(dx, dz); if (d < bd && (LOGB[get(x + dx, y, z + dz)] || LOGB[get(x + dx, y - 1, z + dz)] || LOGB[get(x + dx, y - 2, z + dz)])) { bd = d; ux = -dx; uz = -dz; } }
  const t = noise2(x * .13, z * .13, 8), snow = bio === 3 && !get(x, y + 1, z), c = (snow ? [214, 226, 238] : [54 + t * 26, 92 + t * 22, 56]).map(q => q * (.9 + r(3) * .2));
  if (bd < .5 || (!ux && !uz)) { const tip = !LEAFB[get(x, y + 1, z)]; pineRing(S, x, y, z, tip ? .3 : .46, c, L); if (tip) for (let q = 0; q < 4; q++) { const a = q * 1.57 + r(2), s = .3; leafQuad(S.L, [C[0] + Math.cos(a) * .1, C[1] + .1, C[2] + Math.sin(a) * .1], [-Math.sin(a) * s, 0, Math.cos(a) * s], [-Math.cos(a) * .12, .7, -Math.sin(a) * .12], [Math.cos(a) * .6, .7, Math.sin(a) * .6], [.5, 0], c, L, 160); } return; }
  const l = Math.hypot(ux, uz); ux /= l; uz /= l; const n = [ux * .62, .72, uz * .62], w = .92;
  stamp(S.P, tpl('pcore', g => g.ell(0, 0, 0, .52, .36, .52, 0x27402a, { seg: 4, rows: 2 })), C[0] - ux * .2, C[1], C[2] - uz * .2, 0, [L[0] * .8, L[1]]);
  leafQuad(S.L, [C[0] + ux * .3, C[1] + .06, C[2] + uz * .3], [-uz * w, 0, ux * w], [-ux * .62, .52, -uz * .62], n, [.5, 0], c, L, 150);
  leafQuad(S.L, [C[0] - ux * .1, C[1] + .3, C[2] - uz * .1], [-uz * .8, 0, ux * .8], [-ux * .5, .5, -uz * .5], n, [.5, 0], c.map(q => q * .86), L, 110);
}

/* ---------- one block of anything ---------- */
function emitCube(S, x, y, z, id, boxes) { // painted cube, or the boxes of a chiselled one
  const T = S.T, B_ = BL[id], glass = id === 26 || id === 217, tint = glass || id === 28 || id === 29 || id === 213 ? 128 : 119 + hash3(x, y, z, 3) * 18, GR = isGround[id];
  for (const q of boxes || [null]) for (let f = 0; f < 6; f++) { const F = FACES[f], nx = x + F.d[0], ny = y + F.d[1], nz = z + F.d[2], a = F.d[0] ? 0 : F.d[1] ? 1 : 2, pos = F.d[a] > 0, lo = q ? q.slice(0, 3) : [0, 0, 0], hi = q ? q.slice(3) : [1, 1, 1], at = (pos ? hi[a] : lo[a]) === (pos ? 1 : 0);
    if (at && (hides(nx, ny, nz) || (glass && vget(nx, ny, nz) === id))) continue;
    const pts = [], L = [], uvs = []; const cl = q ? cellLight(x, y, z) : null, own = glass && !ISO ? blk[idx(x, y, z)] * 17 : 0;
    for (let k = 0; k < 4; k++) { const c = F.c[k], p = [0, 1, 2].map(w => c[w] ? hi[w] : lo[w]); pts.push([x + p[0], y + p[1], z + p[2]]); uvs.push([F.ua[1] ? 1 - p[F.ua[0]] : p[F.ua[0]], F.va[1] ? 1 - p[F.va[0]] : p[F.va[0]]]);
      if (q) L.push([cl[0], cl[1], 235]); else { let s = 0, b = 0, n = 0, o = 0; const a1 = F.ax[0], a2 = F.ax[1]; for (let m = 0; m < 4; m++) { const w = [nx, ny, nz]; if (m & 1) w[a1] += c[a1] ? 1 : -1; if (m & 2) w[a2] += c[a2] ? 1 : -1; const v = sampL(w[0], w[1], w[2]); if (v < 0) { o++; continue; } s += v >> 4; b += v & 15; n++; } if (!n) { const e = cellLight(x, y, z); L.push([e[0] * .5, e[1] * .5, 120]); } else L.push([s / n * 17, Math.max(b / n * 17, own), 255 - Math.min(3, o) * 44]); } }
    if (GR) { const P = S.P, f0 = P.p.length / 3, c = PALB[id]; for (let k = 0; k < 4; k++) { P.p.push(...pts[k]); P.n.push(F.d[0] * 127, F.d[1] * 127, F.d[2] * 127, 0); P.a.push(c[0], c[1], c[2], 0); P.b.push(c[3], c[4], c[5], 0); P.l.push(L[k][0], L[k][1], L[k][2], 255); } P.i.push(f0, f0 + 1, f0 + 2, f0, f0 + 2, f0 + 3); if (ORE[id]) oreStamp(P, id, 0, f, [x + .5 + F.d[0] * .5, y + .5 + F.d[1] * .5, z + .5 + F.d[2] * .5], [L[0][0], L[0][1]]); }
    else tileQuad(T, pts, F.d, uvs, B_.t[F.t], tint, L, glass ? 255 : 0); }
}
const doorSpots = [];
function emitBlock(S, x, y, z, id, nA) {
  const cx = x + .5, cz = z + .5, sh = vshape(x, y, z);
  if (sh) { emitCube(S, x, y, z, id, SHAPES[ISO ? ISOS : shape.get(idx(x, y, z))]); return; }
  const s = vsoft(x, y, z); if (s === 1) { emitGround(S.P, x, y, z, id, nA); return; } if (s === 2) { emitTrunk(S, x, y, z, id); return; } if (s === 3) { emitLeaf(S, x, y, z, id); return; }
  if (LEAFB[id]) { emitCubeLeaf(S, id); return; }
  if (PLN[id] && id !== 220) { const L = cellLight(x, y, z), v = Math.floor(hash2(x, z, 7) * 5), oy = ISO ? 0 : groundOff(cx, y, cz);
    if (id === 84) { for (const a of [.78, 2.36]) leafQuad(S.L, [cx, y + .5, cz], [Math.cos(a) * .6, 0, Math.sin(a) * .6], [0, .5, 0], [0, 1, 0], [0, .5], [235, 238, 245], [L[0], L[1], 255], 0); return; }
    const fn = crop[id] || (PLANT[id] && PLANT[id](v)); if (!fn) return; const key = crop[id] ? 'c' + id : 'p' + id + '_' + v; let t = 1, dg = id === 80 && !ISO && biomeAt(x, z) === 1; if (dg) t = .72; stamp(S.P, tpl(key, fn), cx, y + oy, cz, crop[id] ? (x + z) & 3 : 0, L, { a: PLANT[id] && id !== 51 ? hash2(x, z, 8) * 6.283 : 0, t }); return; }
  if (WAT[id] || LAVA[id]) { emitLiquid(S, x, y, z, id); return; }
  if (ROOF[id]) { emitRoof(S, x, y, z, id); return; }
  if (PROP[id]) { const L = cellLight(x, y, z); if (GLW[id] && L[1] < 200 && !ISO) L[1] = Math.max(L[1], 150);
    if (id === 50) { let m = ISO ? 10 : 0; if (!ISO) for (let k = 0; k < 4; k++) if (JOIN(get(x + FDIR[k][0], y, z + FDIR[k][1]))) m |= 1 << k; stamp(S.P, fenceT(m), cx, y, cz, 0, L); return; }
    if (id === 31) { if (ISO) { stamp(S.P, doorG(), 0, 0, .5, 0, L); return; } if (get(x, y - 1, z) === 31) return; const ew = (hides(x - 1, y, z) || get(x - 1, y, z) === 31 ? 1 : 0) + (hides(x + 1, y, z) || get(x + 1, y, z) === 31 ? 1 : 0), ns = (hides(x, y, z - 1) ? 1 : 0) + (hides(x, y, z + 1) ? 1 : 0); S.doors.push({ x, y, z, ns: ns > ew, half: get(x, y + 1, z) !== 31, L }); return; }
    if (id === 16) { emitCube(S, x, y, z, 16); if (!hides(x, y + 1, z)) stamp(S.P, tpl('fur', g => { for (let i = 0; i < 4; i++) g.at(-.375 + i * .25, 0, 0, [1.5708, 0, 0], [1, 1, .7], q => q.cyl(0, -.5, 0, 0, .5, 0, .1, .1, i % 2 ? 0x6a4a2e : 0x5c3f27, { seg: 6, cap: false })); }), cx, y + .97, cz, 0, cellLightAt(x, y + 1, z)); return; }
    if (id === 216) { emitWindow(S, x, y, z, L); return; }
    if (id === 220) { const l = cellLight(x, y, z); tileQuad(S.T, [[x + .01, y + .035, z + .99], [x + .99, y + .035, z + .99], [x + .99, y + .035, z + .01], [x + .01, y + .035, z + .01]], [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], 129, 128, [[l[0], l[1], 255]]); return; }
    const k = id === 49 || id === 14 || id === 97 || id === 77 || id === 53 || id === 214 || id === 219 || id === 86 || id === 89 ? 0 : facing(x, y, z);
    if (id === 56) { let q = k; if (!ISO) for (let w = 0; w < 4; w++) if (hides(x - FDIR[w][0], y, z - FDIR[w][1])) { q = w; break; } stamp(S.P, ladderT(), cx, y, cz, q, L); return; }
    if (id === 221) { let ax = ISO ? 0 : (hides(x, y, z - 1) || get(x, y, z - 1) === 221 || hides(x, y, z + 1) || get(x, y, z + 1) === 221) && !(hides(x - 1, y, z) || get(x - 1, y, z) === 221) ? 1 : 0; stamp(S.P, tpl('bunt', g => { g.sway = .1; const cs = [0xb84036, 0xe8b840, 0x3a62a8, 0x5a9048]; for (let i = 0; i < 8; i++) { const a = -.5 + i / 8, b = a + .125, y0 = .8 + a * a * .5, y1 = .8 + b * b * .5; g.cyl(a, y0, 0, b, y1, 0, .008, .008, 0xe8dcc0, { seg: 3, cap: false }); if (i % 2 === 0) { g.tri([a + .02, y0, 0], [a + .23, y1, 0], [a + .125, y0 - .24, .02], cs[i / 2]); } } g.sway = 0; }), cx, y, cz, ax, L); return; }
    const m = PM[id]; if (m) { stamp(S.P, tpl('m' + id, m), cx, y, cz, k, L, id === 78 || id === 77 ? {} : {}); return; } }
  emitCube(S, x, y, z, id); if (id === 28 || id === 213) emitBeams(S, x, y, z, id);
}
function emitCubeLeaf(S, id) { const c = id === 7 ? [112, 148, 58] : [62, 100, 62]; stamp(S.P, tpl('hed' + id, g => g.ell(0, .5, 0, .46, .42, .46, id === 7 ? 0x4a6a2c : 0x2c4830, { seg: 8 })), .5, 0, .5, 0, [255, 0]); const r = rng(id); for (let q = 0; q < 9; q++) { const a = r() * 6.283, b = r() * 1.4 - .3, n = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)], t = r() * 3; leafQuad(S.L, [.5 + n[0] * .2, .5 + n[1] * .2, .5 + n[2] * .2], [Math.cos(t) * .55, 0, Math.sin(t) * .55], [0, .55, 0], n, [id === 7 ? 0 : .5, 0], c, [255, 0, 255], 0); } }
function emitWindow(S, x, y, z, L) { let ax = 0; if (!ISO) ax = (hides(x, y, z - 1) || hides(x, y, z + 1)) && !(hides(x - 1, y, z) && hides(x + 1, y, z)) ? 1 : 0; const own = ISO ? 0 : blk[idx(x, y, z)] * 17, l = [[L[0], Math.max(L[1], own), 255]]; for (const s of [.02, -.02]) { const n = ax ? [Math.sign(s), 0, 0] : [0, 0, Math.sign(s)], p = (u, v) => ax ? [x + .5 + s, y + v, z + u] : [x + u, y + v, z + .5 + s]; tileQuad(S.T, [p(0, 0), p(1, 0), p(1, 1), p(0, 1)], n, [[0, 0], [1, 0], [1, 1], [0, 1]], 30, 128, l, 255); }
  stamp(S.P, tpl('shut', g => { for (const [a, b, w, h] of [[0, .05, 1, .1], [0, .95, 1, .1], [-.45, .5, .1, 1], [.45, .5, .1, 1], [0, .5, .05, .9]]) g.box(a, b, 0, w, h, .16, 0x5b3f28, { b: .015 }); g.box(0, .02, 0, 1.1, .06, .34, 0x6a4a30, { b: .015 }); for (const s of [-1, 1]) for (const d of [-1, 1]) { g.box(s * .66, .5, d * .5, .36, .92, .05, 0x3f7068, { b: .012 }); for (const q of [.26, .74]) g.box(s * .66, q, d * .53, .32, .07, .03, 0x33584f, { b: .008 }); } }), x + .5, y, z + .5, ax, L); }
function emitLiquid(S, x, y, z, id) { const T = S.W, lv = LAVA[id], sm_ = q => WAT[q] || LAVA[q]; for (let f = 0; f < 6; f++) { const F = FACES[f], nx = x + F.d[0], ny = y + F.d[1], nz = z + F.d[2], nb = get(nx, ny, nz); if (sm_(nb) || (nb && hides(nx, ny, nz) && f !== 2 && soft[idx(clamp(nx, 0, W - 1), clamp(ny, 0, H - 1), clamp(nz, 0, D - 1))] !== 1)) continue; if (nx < 0 || nz < 0 || nx >= W || nz >= D || ny < 0) continue; if (f !== 2 && nb && soft[idx(nx, ny, nz)] === 1) continue; if (f === 2 && nb && hides(nx, ny, nz)) continue;
    const top = !sm_(get(x, y + 1, z)), b = T.p.length / 3; for (let k = 0; k < 4; k++) { const c = F.c[k]; T.p.push(x + c[0], y + c[1] - (c[1] && top ? .14 : 0), z + c[2]); T.n.push(F.d[0] * 127, F.d[1] * 127, F.d[2] * 127, 0); const L = cornerLight(x + c[0], y + 1, z + c[2]); let sh = 0; if (f === 2) for (const [a, q] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) { const w = get(x + c[0] + a, y, z + c[2] + q); if (w && !sm_(w) && OPQ[w]) sh = 200; } T.l.push(L[0], L[1], sh, lv ? 255 : 0); } T.i.push(b, b + 1, b + 2, b, b + 2, b + 3); } }

/* ---------- chunks: a deep half and a surface half, so what cannot be seen is not drawn ---------- */
const DEEP = 30;
function geomOf(T, kind) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(T.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(T.n), 4, true)); if (T.a) g.setAttribute('alb', new THREE.BufferAttribute(Uint8Array.from(T.a), 4, true)); if (T.b) g.setAttribute('alb2', new THREE.BufferAttribute(Uint8Array.from(T.b), 4, true)); if (T.u) g.setAttribute('uv', new THREE.Float32BufferAttribute(T.u, 2)); g.setAttribute('lit', new THREE.BufferAttribute(Uint8Array.from(T.l), 4, true)); g.setIndex(T.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(T.i, 1) : new THREE.Uint16BufferAttribute(T.i, 1)); g.computeBoundingSphere(); return g; }
const doorGeo = () => cached('doorgeo', g => g.add(doorG()));
const newS = () => ({ P: Object.assign(newP(), { base: 0 }), T: newT(), L: newT(), W: { p: [], n: [], l: [], i: [] }, doors: [] });
const leafDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: .42, side: THREE.DoubleSide });
function meshesOf(S, deep) { const out = []; for (const [T, mat, cast] of [[S.P, matPaint, 1], [S.T, matTile, 1], [S.L, matLeaf, 1], [S.W, matWater, 0]]) { if (!T.i.length) continue; const m = new THREE.Mesh(geomOf(T), mat); m.castShadow = !!cast && !deep; m.receiveShadow = !deep; m.matrixAutoUpdate = false; if (mat === matWater) m.renderOrder = 2; if (mat === matLeaf) m.customDepthMaterial = leafDepth; out.push(m); } return out; }
function buildChunk(cx, cz) {
  const nA = relax(cx, cz), key = cz * NC + cx, old = chunks[key], arr = [];
  if (old) { for (const m of old) { scene.remove(m); if (!m.userData.door) m.geometry.dispose(); } }
  for (const deep of [1, 0]) { stampN++; const S = newS();
    for (let y = deep ? 0 : DEEP; y < (deep ? DEEP : H); y++) for (let z = cz * CS; z < cz * CS + CS; z++) for (let x = cx * CS; x < cx * CS + CS; x++) { const id = world[(y * D + z) * W + x]; if (id) emitBlock(S, x, y, z, id, nA); }
    for (const m of meshesOf(S, deep)) { m.userData.deep = deep; scene.add(m); arr.push(m); }
    for (const d of S.doors) { const m = new THREE.Mesh(doorGeo(), cMat(false)); m.material.lit.set(d.L[0] / 255, d.L[1] / 255); if (d.ns) { m.position.set(d.x + .5, d.y, d.z + 1); m.userData.base = Math.PI / 2; } else { m.position.set(d.x, d.y, d.z + .5); m.userData.base = 0; } if (d.half) m.scale.y = .5; m.rotation.y = m.userData.base; m.castShadow = m.receiveShadow = true; m.userData.door = d; m.userData.deep = deep; m.userData.open = 0; scene.add(m); arr.push(m); } }
  arr.cx = cx * CS + 8; arr.cz = cz * CS + 8; chunks[key] = arr;
}
function updateDoors(dt) { for (const a of chunks) if (a) for (const m of a) { const d = m.userData.door; if (!d) continue; let near = false; const X = d.x + .5, Z = d.z + .5; for (const pl of players) if (Math.abs(pl.P.pos.x - X) < 1.5 && Math.abs(pl.P.pos.z - Z) < 1.5 && Math.abs(pl.P.pos.y - d.y) < 2) near = true; if (!near) for (const v of villagers) if (!v.inside && Math.abs(v.pos.x - X) < 1.1 && Math.abs(v.pos.z - Z) < 1.1 && Math.abs(v.pos.y - d.y) < 2) { near = true; break; } const o = m.userData.open + ((near ? 1 : 0) - m.userData.open) * Math.min(1, dt * 9); if (Math.abs(o - m.userData.open) > .001) { m.userData.open = o; m.rotation.y = m.userData.base - o * 1.75; } } }
/* the same block on its own: for icons, the hand and the ghost that shows where it will go */
const isoCache = new Map();
function isoMeshes(id, s) { const k = id + '_' + (s || 0); let r = isoCache.get(k); if (!r) { const S = newS(); S.P.base = 0; ISO = id; ISOS = s || 0; try { emitBlock(S, 0, 0, 0, id, null); } finally { ISO = 0; ISOS = 0; } r = []; for (const [T, mat] of [[S.P, 0], [S.T, 1], [S.L, 2]]) if (T.i.length) { const g = geomOf(T); if (id === 31) g.translate(0, 0, 0); r.push([g, mat]); } isoCache.set(k, r); } return r; }
const isoLit = { value: new THREE.Vector2(1, 0) };
const isoMats = [matPaint, matTile, matLeaf].map(m => { const c = m.clone(); c.uniforms = Object.assign({}, m.uniforms, THREE.UniformsUtils.clone(THREE.UniformsLib.lights), { uK: isoLit }); c.vertexShader = m.vertexShader.replace('vL = lit;', 'vL = vec4(lit.r * uK.x, max(lit.g, uK.y), lit.ba);').replace('void main(){', 'uniform vec2 uK; void main(){'); c.fragmentShader = m.fragmentShader.replace('#define SDIR uSunDir', '#define SDIR normalize(vec3(-0.45, 0.8, 0.55))').replace(/gl_FragColor\.rgb = mist\(gl_FragColor\.rgb, vW\);/, ''); return c; });
function blockModel(id, s) { const g = new THREE.Group(); if (WAT[id] || LAVA[id]) return g; for (const [q, m] of isoMeshes(id, s)) { const me = new THREE.Mesh(q, isoMats[m]); me.position.set(-.5, -.5, -.5); g.add(me); } return g; }

/* map and dust colours, taken from what is actually drawn */
(function () { const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d', { willReadFrequently: true }), m = tileTex.mipmaps.find(q => q.width === 16) || tileTex.mipmaps[tileTex.mipmaps.length - 1]; g.drawImage(m, 0, 0); const d = g.getImageData(0, 0, 16, 16).data;
  for (let i = 1; i < NBL; i++) { const b = BL[i]; if (!b) continue; for (const t of b.t) { const p = t * 4; if (d[p + 3] > 200) avgCol[t] = (d[p] << 16) | (d[p + 1] << 8) | d[p + 2]; } }
  for (const k in GP) { const t = BL[k].t; avgCol[t[1]] = GP[k][1]; avgCol[t[0]] = GP[k][0]; } avgCol[8] = 0x668c3a; avgCol[77] = 0x3f6440; avgCol[102] = 0x7da846; avgCol[67] = 0xd84a3a; avgCol[29] = 0x3f86a0; for (const k in ORE) avgCol[BL[k].t[1]] = ORE[k][0]; for (const k in PM) for (const t of BL[k].t) if (avgCol[t] === 0x9a8a72) avgCol[t] = 0x8a6238; })();

function processDirty(budgetMs, px, pz) {
  if (!dirty.size) return 0; const t0 = performance.now(); let n = 0;
  const keys = Array.from(dirty).sort((a, b) => { const ax = (a % NC) * 16 + 8 - px, az = Math.floor(a / NC) * 16 + 8 - pz, bx = (b % NC) * 16 + 8 - px, bz = Math.floor(b / NC) * 16 + 8 - pz; return ax * ax + az * az - bx * bx - bz * bz; });
  for (const k of keys) { dirty.delete(k); buildChunk(k % NC, Math.floor(k / NC)); n++; if (performance.now() - t0 > budgetMs) break; }
  return n;
}
function markAllDirty() { for (let k = 0; k < NC * NC; k++) dirty.add(k); }

/* ---------- edits ---------- */
let mods = new Map();
// shaped blocks: any solid block can be chiselled into a slab, an upper slab or stairs; the shape lives beside the block id
const shape = new Map();
const SHAPES = { 1: [[0, 0, 0, 1, .5, 1]], 2: [[0, .5, 0, 1, 1, 1]],
  3: [[0, 0, 0, 1, .5, 1], [0, .5, .5, 1, 1, 1]], 4: [[0, 0, 0, 1, .5, 1], [.5, .5, 0, 1, 1, 1]], 5: [[0, 0, 0, 1, .5, 1], [0, .5, 0, 1, 1, .5]], 6: [[0, 0, 0, 1, .5, 1], [0, .5, 0, .5, 1, 1]] };
const shapedAt = (x, y, z) => shape.size > 0 && x >= 0 && z >= 0 && x < W && z < D && y >= 0 && y < H && shape.has((y * D + z) * W + x);
function setShape(x, y, z, s) { const i = idx(x, y, z); if (s) shape.set(i, s); else shape.delete(i); softEdit(x, y, z, world[i], world[i]); markAround(x, z); }
const crops = new Set(), saps = new Set();
function track(i, id) { if (id === 17 || id === 18 || id === 20 || id === 22) crops.add(i); else crops.delete(i); if (id === 24) saps.add(i); else saps.delete(i); }
function scanTracked() { crops.clear(); saps.clear(); for (let i = 0; i < N3; i++) { const id = world[i]; if (id >= 17 && id <= 24) track(i, id); } }
function setBlock(x, y, z, id) {
  if (x < 0 || z < 0 || x >= W || z >= D || y < 1 || y >= H) return false;
  const i = idx(x, y, z), old = world[i]; if (old === id) return false;
  world[i] = id; mods.set(i, id); track(i, id); if (shape.size) shape.delete(i); softEdit(x, y, z, old, id);
  if (OPQ[old] !== OPQ[id] || EMI[old] !== EMI[id] || WAT[old] !== WAT[id] || BL[old || 1].leaf !== BL[id || 1].leaf) relight(x, y, z);
  markAround(x, z);
  if (typeof onBlockChanged === 'function') onBlockChanged(x, y, z, old, id);
  return true;
}

/* ---------- physics ---------- */
// every solid box a body overlaps (whole cells, or the parts of a chiselled block)
function overlapBoxes(b, cb) { const hw = b.w / 2, ax0 = b.pos.x - hw, ax1 = b.pos.x + hw, ay0 = b.pos.y, ay1 = b.pos.y + b.h, az0 = b.pos.z - hw, az1 = b.pos.z + hw;
  const x0 = Math.floor(ax0), x1 = Math.floor(ax1 - 1e-6), y0 = Math.floor(ay0), y1 = Math.floor(ay1 - 1e-6), z0 = Math.floor(az0), z1 = Math.floor(az1 - 1e-6); let hit = false;
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { if (!isSolid(x, y, z, b.mob)) continue;
    const s = shapedAt(x, y, z) ? shape.get((y * D + z) * W + x) : 0;
    if (!s) { hit = true; if (cb) cb(x, y, z, x + 1, y + 1, z + 1); else return true; continue; }
    for (const q of SHAPES[s]) { const bx0 = x + q[0], by0 = y + q[1], bz0 = z + q[2], bx1 = x + q[3], by1 = y + q[4], bz1 = z + q[5];
      if (bx0 < ax1 && bx1 > ax0 && by0 < ay1 && by1 > ay0 && bz0 < az1 && bz1 > az0) { hit = true; if (cb) cb(bx0, by0, bz0, bx1, by1, bz1); else return true; } } }
  return hit; }
function collides(b) { return overlapBoxes(b, null); }
function moveBody(b, dt) {
  const was = b.onGround; b.onGround = false; b.hitWall = false;
  const sp = Math.max(Math.abs(b.vel.x), Math.abs(b.vel.y), Math.abs(b.vel.z)) * dt, n = Math.max(1, Math.ceil(sp / .3)), s = dt / n, hw = b.w / 2;
  for (let k = 0; k < n; k++) for (const a of ['x', 'y', 'z']) { const v = b.vel[a]; if (!v) continue; const old = b.pos[a]; b.pos[a] += v * s;
    let lo = -Infinity, hi = Infinity, top = -Infinity, hill = true; const ai = a === 'x' ? 0 : a === 'y' ? 1 : 2;
    if (!overlapBoxes(b, (x0, y0, z0, x1, y1, z1) => { const m0 = [x0, y0, z0][ai], m1 = [x1, y1, z1][ai]; if (m1 > lo) lo = m1; if (m0 < hi) hi = m0; if (y1 > top) top = y1; if (hill && (x0 < 0 || z0 < 0 || x0 >= W || z0 >= D || soft[(Math.floor(y0) * D + Math.floor(z0)) * W + Math.floor(x0)] !== 1)) hill = false; })) continue;
    if (a === 'y') { if (v < 0) { b.pos.y = lo; b.onGround = true; } else b.pos.y = hi - b.h - .001; }
    else {
      if ((was || b.onGround) && top > b.pos.y && top - b.pos.y <= (hill ? 1.05 : .55)) { const oy = b.pos.y; b.pos.y = top + .001; if (!collides(b)) { b.onGround = true; continue; } b.pos.y = oy; } // step up slabs, stairs and rolling land
      b.hitWall = true; if (v > 0) b.pos[a] = hi - hw - .001; else b.pos[a] = lo + hw + .001; }
    if (collides(b)) b.pos[a] = old; b.vel[a] = 0; }
}
function inLiquid(b) { const id = get(Math.floor(b.pos.x), Math.floor(b.pos.y + .4), Math.floor(b.pos.z)); return WAT[id] ? 'water' : LAVA[id] ? 'lava' : null; }
function raycast(o, d, max) {
  let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z); const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z);
  const dx = Math.abs(1 / d.x), dy = Math.abs(1 / d.y), dz = Math.abs(1 / d.z);
  let tx = sx ? (sx > 0 ? (x + 1 - o.x) : (o.x - x)) * dx : Infinity, ty = sy ? (sy > 0 ? (y + 1 - o.y) : (o.y - y)) * dy : Infinity, tz = sz ? (sz > 0 ? (z + 1 - o.z) : (o.z - z)) * dz : Infinity;
  let t = 0, n = null;
  for (let i = 0; i < 90; i++) {
    const id = get(x, y, z); if (id && !WAT[id] && !LAVA[id] && x >= 0 && z >= 0 && x < W && z < D) return { x, y, z, id, n, t };
    if (tx < ty && tx < tz) { if (tx > max) break; x += sx; t = tx; tx += dx; n = [-sx, 0, 0]; }
    else if (ty < tz) { if (ty > max) break; y += sy; t = ty; ty += dy; n = [0, -sy, 0]; }
    else { if (tz > max) break; z += sz; t = tz; tz += dz; n = [0, 0, -sz]; }
  }
  return null;
}
function topY(x, z) { x = Math.floor(x); z = Math.floor(z); for (let y = H - 1; y > 0; y--) { const id = get(x, y, z); if (!id || PLN[id]) continue; if (BL[id].leaf) return -1; if (WAT[id] || LAVA[id]) return -1; return y + 1; } return -1; }
