// Homestead Dynasty · ai.js
// Worker crews: job planning, rows, route finding, traffic, implement swaps, parking, stray pickup.
'use strict';
// Tile jobs: work that happens to tiles in rows. Special jobs (cart, skid, haul, lowboy) live in logistics.js.
const SPECIAL = new Set(['cart', 'skid', 'haul', 'lowboy']);
function matches(job, i) {
  const t = G.tiles[i],
    c = G.crop[i],
    f = G.fx[i];
  switch (job) {
    case 'fell':
      return t === T.FOREST;
    case 'mulch':
      return t === T.FOREST || t === T.STUMPS;
    case 'grind':
      return t === T.STUMPS && !(f & FX.LOGS);
    case 'rock':
      return t === T.ROUGH;
    case 'till':
      return t === T.SOIL || t === T.GRASS || t === T.STUBBLE;
    case 'seed':
      return t === T.TILLED;
    case 'fert':
      return (t === T.TILLED || (t === T.PLANTED && G.growth[i] < 4)) && !(f & FX.FERT);
    case 'spray':
      return t === T.PLANTED && (f & FX.WEEDS) > 0;
    case 'swath':
      return t === T.RIPE && c === 2;
    case 'hgrain':
      return (t === T.RIPE && c === 1) || t === T.SWATHED;
    case 'hcorn':
      return t === T.RIPE && c === 3;
    case 'mow':
      return t === T.PASTURE;
    case 'bale':
      return t === T.MOWN;
    case 'skid':
      return t === T.STUMPS && (f & FX.LOGS) > 0;
  }
  return false;
}
function countJobs(h) {
  const c = {};
  for (const k in JOBS) c[k] = 0;
  for (let y = h.y0; y <= h.y1; y++)
    for (let x = h.x0; x <= h.x1; x++) {
      const i = x + y * MW;
      if (G.parcel[i] !== h.id) continue;
      for (const k in c) if (matches(k, i)) c[k]++;
    }
  return c;
}
// how many tiles this homestead's own combines can bring in before frost
function harvestCap(h) {
  const c = PLANS[planOf(h)].crop;
  if (c === 4) return 1e9;
  if (!c) return 0;
  const job = c === 3 ? 'hcorn' : 'hgrain';
  let tot = 0;
  const vs = G.vehicles.filter(v => !v.transit && VEH[v.type].cls === 'combine' && belongs(v, h)),
    pool = G.impls.filter(m => IMPL[m.type].job === job && (m.yard === h.id || vs.some(v => v.impl === m.id)));
  const used = new Set();
  vs.forEach(v => {
    let b = 0,
      bm = null;
    pool.forEach(m => {
      if (used.has(m.id) || VEH[v.type].hp < IMPL[m.type].minHp) return;
      const r = IMPL[m.type].w * IMPL[m.type].ws;
      if (r > b) {
        b = r;
        bm = m;
      }
    });
    if (bm) {
      used.add(bm.id);
      tot += b;
    }
  });
  return Math.round(tot * (c === 2 ? 95 : 126));
}
function farmBudget(h) {
  let grow = 0,
    tilled = 0;
  for (let y = h.y0; y <= h.y1; y++)
    for (let x = h.x0; x <= h.x1; x++) {
      const i = x + y * MW;
      if (G.parcel[i] !== h.id) continue;
      const t = G.tiles[i];
      if (t === T.PLANTED || t === T.RIPE || t === T.SWATHED) grow++;
      else if (t === T.TILLED) tilled++;
    }
  const cap = harvestCap(h);
  return { cap, grow, tilled, seedLeft: Math.max(0, cap - grow), tillLeft: Math.max(0, cap - grow - tilled) };
}
function jobOrder(h) {
  const f = planOf(h),
    farm = PLANS[f].crop > 0 && PLANS[f].crop !== 4,
    sn = season(),
    o = ['hgrain', 'hcorn', 'swath', 'cart', 'lowboy'];
  const fb = farmBudget(h);
  h._seedLeft = fb.seedLeft;
  h._tillLeft = fb.tillLeft;
  h._fb = fb;
  if (h.spray !== false) o.push('spray');
  if (farm && h.fert !== false && !seasonBlock('fert')) o.push('fert');
  if (PLANS[f].crop > 0) {
    if (!seasonBlock('seed') && fb.seedLeft > 0) o.push('seed');
    if (!seasonBlock('till') && fb.tillLeft > 0) o.push('till');
  }
  // hay: cut in summer and fall until the barn's winter supply is covered
  let mowTiles = 0;
  for (let y = h.y0; y <= h.y1; y++)
    for (let x = h.x0; x <= h.x1; x++) if (G.tiles[x + y * MW] === T.MOWN && G.parcel[x + y * MW] === h.id) mowTiles++;
  h._mowLeft = Math.max(0, hayNeed(h) - (h.hay || 0) - mowTiles);
  if ((sn === 1 || sn === 2) && h._mowLeft > 0) o.push('mow');
  if (sn !== 3) o.push('bale');
  o.push('skid', 'haul');
  if (h.clear && f !== 'forestry' && !h.timber) {
    if (!seasonBlock('rock')) o.push('rock');
    o.push('grind', 'mulch');
  }
  if (f === 'forestry' || h.clear || h.timber) o.push('fell');
  return o;
}
function aiCrop(h) {
  return PLANS[planOf(h)].crop || 1;
}
// equipment check for a homestead's plan: tools stored in its yard or hitched to machines on its land
function planGaps(h) {
  const f = planOf(h),
    c = PLANS[f].crop;
  if (!c && f !== 'forestry') return [];
  const vs = G.vehicles.filter(v => !v.transit && belongs(v, h)),
    jobs = new Set();
  const add = m => {
    const I = IMPL[m.type];
    if (vs.some(v => VEH[v.type].cls === I.cls && VEH[v.type].hp >= I.minHp)) jobs.add(I.job);
  };
  G.impls.filter(m => m.yard === h.id).forEach(add);
  vs.forEach(v => {
    const m = implOf(v);
    if (m) add(m);
  });
  const need = f === 'forestry' ? [] : ['till', 'seed'];
  if (c === 1 || c === 2) need.push('hgrain');
  if (c === 2) need.push('swath');
  if (c === 3) need.push('hcorn');
  const miss = need
    .filter(j => !jobs.has(j))
    .map(
      j =>
        ({
          till: 'a tillage tool',
          seed: 'a seeder',
          hgrain: 'a combine with a grain header',
          swath: 'a swather',
          hcorn: 'a combine with a corn head',
        })[j],
    );
  if (c === 4 && !grazerBarn(h)) miss.push('a Cattle Barn, Sheep Shed or Goat Barn');
  if ((c === 1 || c === 2 || c === 3) && !grainCap(h)) miss.push('grain bins (or the overflow sells at 85%)');
  return miss;
}
function planButtons(h, attr) {
  return PLAN_KEYS.map(
    k =>
      `<button ${attr}="plan:${h.id}:${k}" class="${planOf(h) === k ? 'on' : ''}" title="${PLANS[k].desc}">${PLANS[k].name}</button>`,
  ).join('');
}
function planWarn(h) {
  const g = planGaps(h);
  const cap = harvestCap(h),
    c = PLANS[planOf(h)].crop;
  const capLine =
    c && c !== 4
      ? `<div class="muted">Workers plant up to ${cap.toLocaleString()} acres: what this homestead's combines can harvest before frost. More or bigger combines and headers here raise it.</div>`
      : '';
  return (
    (g.length
      ? `<div class="warn">⚠ ${PLANS[planOf(h)].name} here needs ${g.join(', ')}. Buy it here or ship it in from another workshop.</div>`
      : `<div class="muted">${PLANS[planOf(h)].desc}.</div>`) + capLine
  );
}
function setPlan(h, k) {
  h.plan = k;
  h._plan = 0;
  toast(`${h.name} will now farm: ${PLANS[k].name}. Fields already growing finish first.`);
}
function implOff(v) {
  const d = VEH[v.type];
  return d.cls === 'tractor' ? -(d.len / 2 + 0.6) : d.len / 2 + 0.45;
}
function driveTo(e, tx, ty, step, veh) {
  const dx = tx - e.x,
    dy = ty - e.y,
    d = Math.hypot(dx, dy);
  if (d < 1e-3) return true;
  if (veh === 2) e.a = Math.atan2(dy, dx);
  else if (veh === 1) {
    const ta = Math.atan2(dy, dx);
    let da = ((ta - e.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    e.a += clamp(da, -Math.max(0.15, step * 1.6), Math.max(0.15, step * 1.6));
  }
  if (d <= step) {
    e.x = tx;
    e.y = ty;
    return true;
  }
  e.x += (dx / d) * step;
  e.y += (dy / d) * step;
  return false;
}
// 'water' here means anything a machine can't drive through: water or buildings
const isWater = isSolid;
// ---- route finding (A*) so machines and people go around water ----
function nearestDry(x, y) {
  const cx = Math.floor(x),
    cy = Math.floor(y);
  for (let r = 0; r < 10; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const X = cx + dx,
          Y = cy + dy;
        if (inB(X, Y) && !solidIdx(X + Y * MW)) return X + Y * MW;
      }
  return -1;
}
// tiles covered by machines standing still (parked, waiting): routes for machines go around them.
// Built for each route search, without the machine that's searching.
let PARKED = null;
function buildParked(self) {
  const g = new Uint8Array(N);
  for (const o of G.vehicles) {
    if (o === self || o.transit || (o.driver !== null && o.driver < G.players) || movingRecently(o)) continue;
    const r = vehRad(o) + 0.35,
      x0 = Math.floor(o.x - r),
      x1 = Math.floor(o.x + r),
      y0 = Math.floor(o.y - r),
      y1 = Math.floor(o.y + r);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inB(x, y)) g[x + y * MW] = 1;
  }
  return g;
}
function losClear(x0, y0, x1, y1) {
  const d = Math.hypot(x1 - x0, y1 - y0),
    n = Math.ceil(d / 0.25),
    px = (-(y1 - y0) / (d || 1)) * 0.35,
    py = ((x1 - x0) / (d || 1)) * 0.35;
  for (let k = 0; k <= n; k++) {
    const x = x0 + ((x1 - x0) * k) / n,
      y = y0 + ((y1 - y0) * k) / n;
    if (isWater(x, y) || isWater(x + px, y + py) || isWater(x - px, y - py)) return false;
    // the last stretch may end beside a parked machine; anywhere else, don't cut through one
    if (PARKED && k > 1 && k < n - 2 && PARKED[idx(x, y)]) return false;
  }
  return true;
}
function findPath(sx, sy, tx, ty, slowForest, self) {
  PARKED = self ? buildParked(self) : null;
  try {
    return findPath0(sx, sy, tx, ty, slowForest);
  } finally {
    PARKED = null;
  }
}
function findPath0(sx, sy, tx, ty, slowForest) {
  if (losClear(sx, sy, tx, ty) && !isWater(tx, ty)) return [{ x: tx, y: ty }];
  let s = idx(clamp(sx, 0, MW - 1), clamp(sy, 0, MH - 1)),
    g = idx(clamp(tx, 0, MW - 1), clamp(ty, 0, MH - 1)),
    exact = true;
  if (solidIdx(g)) {
    g = nearestDry(tx, ty);
    exact = false;
    if (g < 0) return null;
  }
  if (solidIdx(s)) {
    s = nearestDry(sx, sy);
    if (s < 0) return null;
  }
  const gs = new Float32Array(N).fill(1e9),
    from = new Int32Array(N).fill(-1),
    closed = new Uint8Array(N),
    heap = [];
  const gx = g % MW,
    gy = (g / MW) | 0,
    H = i => {
      const dx = Math.abs((i % MW) - gx),
        dy = Math.abs(((i / MW) | 0) - gy);
      return Math.max(dx, dy) + 0.414 * Math.min(dx, dy);
    };
  const push = (i, f) => {
    heap.push([f, i]);
    let k = heap.length - 1;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (heap[p][0] <= heap[k][0]) break;
      [heap[p], heap[k]] = [heap[k], heap[p]];
      k = p;
    }
  };
  const pop = () => {
    const top = heap[0],
      last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let k = 0;
      for (;;) {
        const l = 2 * k + 1,
          r = l + 1;
        let m = k;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === k) break;
        [heap[m], heap[k]] = [heap[k], heap[m]];
        k = m;
      }
    }
    return top;
  };
  gs[s] = 0;
  push(s, H(s));
  let it = 0;
  while (heap.length && it++ < 250000) {
    const [, i] = pop();
    if (closed[i]) continue;
    closed[i] = 1;
    if (i === g) break;
    const x = i % MW,
      y = (i / MW) | 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const X = x + dx,
          Y = y + dy;
        if (!inB(X, Y)) continue;
        const j = X + Y * MW,
          t = G.tiles[j];
        if (solidIdx(j) || closed[j]) continue;
        if (dx && dy && (solidIdx(x + dx + y * MW) || solidIdx(x + (y + dy) * MW))) continue;
        const cost =
          (dx && dy ? 1.414 : 1) * (t === T.ROAD ? 0.75 : t === T.FOREST && slowForest ? 3 : 1) +
          (PARKED && PARKED[j] && j !== g ? 6 : 0);
        const ng = gs[i] + cost;
        if (ng < gs[j]) {
          gs[j] = ng;
          from[j] = i;
          push(j, ng + H(j) * 1.15);
        }
      }
  }
  if (from[g] < 0 && g !== s) return null;
  const pts = [];
  for (let i = g; i !== s && i >= 0; i = from[i]) pts.push({ x: (i % MW) + 0.5, y: ((i / MW) | 0) + 0.5 });
  pts.reverse();
  if (exact) pts[pts.length - 1] = { x: tx, y: ty };
  else if (!pts.length) pts.push({ x: (g % MW) + 0.5, y: ((g / MW) | 0) + 0.5 });
  // smooth: skip waypoints while the straight line stays dry
  const out = [];
  let cx = sx,
    cy = sy,
    k = 0;
  while (k < pts.length) {
    let j = pts.length - 1;
    while (j > k && !losClear(cx, cy, pts[j].x, pts[j].y)) j--;
    out.push(pts[j]);
    cx = pts[j].x;
    cy = pts[j].y;
    k = j + 1;
  }
  return out;
}
// ---- traffic: give way to other machines, steer around them, never into water ----
const movingRecently = o => o._mvT != null && G.day - o._mvT < 0.02;
function vehRad(v) {
  return VEH[v.type].wid * 0.5 + 0.05;
}
function driveVeh(v, tx, ty, step, mode) {
  const dx = tx - v.x,
    dy = ty - v.y,
    d = Math.hypot(dx, dy);
  if (d < 1e-3) return true;
  // any machine that gets driven counts as in use, so the mechanic looks after it
  // (trucks, carts and pickups included, not just field machines)
  if (!v.ai || v.ai.key !== 'mech') v.lastUsed = G.day;
  const near = G.vehicles.filter(
    o =>
      o !== v &&
      !o.transit &&
      Math.abs(o.x - v.x) < 4 &&
      Math.abs(o.y - v.y) < 4 &&
      !(o.driver === null && o.ai && movingRecently(o) && o.id > v.id),
  );
  const clr = (x, y) => {
    let m = 1e9;
    for (const o of near) {
      const r = vehRad(v) + vehRad(o) + 0.1;
      const dd = Math.hypot(o.x - x, o.y - y) - r;
      if (dd < m) m = dd;
    }
    return m;
  };
  const st = Math.min(step, d),
    base = Math.atan2(dy, dx),
    c0 = clr(v.x, v.y);
  if ((v._wait || 0) > 8) {
    v._wait = 0;
    v._ghost = 1.2;
  }
  // no real progress for a while (circling in a jam): squeeze through
  if (!v._prog || Math.abs(v._prog.tx - tx) + Math.abs(v._prog.ty - ty) > 0.5 || d < v._prog.d - 0.6)
    v._prog = { d, t: 0, tx, ty };
  else if ((v._prog.t += step / Math.max(0.5, VEH[v.type].speed)) > 3) {
    v._prog = null;
    v._ghost = 1.5;
  }
  // the straight step must stay dry, even when squeezing past or ghosting through a jam
  const sx = v.x + (dx / d) * st,
    sy = v.y + (dy / d) * st,
    dry = !isWater(sx, sy);
  if (d < 0.6 && mode !== 2 && dry) {
    v._mvT = G.day;
    return driveTo(v, tx, ty, step, mode);
  }
  if (v._ghost > 0 && dry) {
    v._ghost -= step;
    v._mvT = G.day;
    return driveTo(v, tx, ty, step, mode);
  }
  const offs = mode === 2 ? [0] : [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4];
  for (const o of offs) {
    const a = base + o,
      nx = v.x + Math.cos(a) * st,
      ny = v.y + Math.sin(a) * st;
    if (isWater(nx, ny)) continue;
    const c1 = clr(nx, ny);
    if (c1 > 0 || c1 > c0 + 1e-4) {
      v._wait = 0;
      v._rp = false;
      v._mvT = G.day;
      if (o === 0) return driveTo(v, tx, ty, step, mode);
      v.x = nx;
      v.y = ny;
      driveTo(v, v.x + Math.cos(a), v.y + Math.sin(a), 0, 1);
      return false;
    }
  }
  v._wait = (v._wait || 0) + step / Math.max(0.5, VEH[v.type].speed);
  return false;
}
// follow a computed route; returns true on arrival, 'fail' if there is no way there
function travel(c, e, tx, ty, step, veh) {
  // blocked for a while (pushed off the route by traffic): plan a fresh route from here
  if (veh && e._wait > 2.5 && !e._rp) {
    e._rp = true;
    c.path = null;
  }
  if (!c.path || Math.abs(c.pgx - tx) > 0.01 || Math.abs(c.pgy - ty) > 0.01) {
    c.path = findPath(e.x, e.y, tx, ty, veh && VEH[e.type].cls !== 'forestry', veh ? e : null);
    c.pgx = tx;
    c.pgy = ty;
    if (!c.path) {
      c.path = null;
      return 'fail';
    }
  }
  if (!c.path.length) return true;
  const p = c.path[0];
  // last leg, nearly there, but someone is in the way: that's close enough
  if (veh && c.path.length === 1 && e._wait > 0.8 && Math.hypot(p.x - e.x, p.y - e.y) < 1.4) {
    c.path = null;
    e._wait = 0;
    return true;
  }
  const ok = veh ? driveVeh(e, p.x, p.y, step, 1) : driveTo(e, p.x, p.y, step);
  if (ok) {
    c.path.shift();
    if (!c.path.length) {
      c.path = null;
      return true;
    }
  }
  return false;
}
// ---- serpentine rows, kept on dry ground ----
function dryRow(x0, x1, yc) {
  const a = Math.min(x0, x1),
    b = Math.max(x0, x1);
  for (let x = a; x <= b; x++) if (isWater(x + 0.5, yc - 0.3) || isWater(x + 0.5, yc + 0.3)) return false;
  return true;
}
function canWork(x, band, w, d, off) {
  const vx = x + 0.5 - d * off;
  return dryRow(Math.min(x, Math.floor(vx)), Math.max(x, Math.floor(vx)), band + w / 2);
}
// tiles a machine already failed on twice are left alone for 12 days (no circling)
const badTile = i => {
  const b = G.bad && G.bad[i];
  return b && b.n >= 2 && G.day < b.until;
};
const okTile = (c, i) => matches(c.job, i) && !(c.skip && c.skip.has(i)) && !badTile(i);
function markSkip(c, i) {
  c.skip = c.skip || new Set();
  if (c.skip.has(i)) return;
  c.skip.add(i);
  G.bad = G.bad || {};
  const b = (G.bad[i] = G.bad[i] && G.day < G.bad[i].until ? G.bad[i] : { n: 0 });
  b.n++;
  b.until = G.day + 12;
}
function firstWork(c, h, ix, w) {
  for (let x = Math.floor(ix); x >= h.x0 && x <= h.x1; x += c.dir)
    for (let y = c.band; y < c.band + w; y++) {
      if (y < h.y0 || y > h.y1) continue;
      const i = x + y * MW;
      if (G.parcel[i] === h.id && okTile(c, i)) return x;
    }
  return null;
}
function bandAhead(c, h, v, w, off) {
  if (c.band == null) return null;
  const ix = v.x + c.dir * off,
    yc = c.band + w / 2;
  // only a machine that's actually sitting on this pass can carry on along it; one coming back from
  // the bins (or anywhere else) has to drive to the start of a pass first, not crab across in work mode
  if (Math.abs(v.y - yc) > 0.75) return null;
  let far = -1;
  // the machine itself must not reach water: find the first wet column ahead of it
  let wcol = null;
  for (let x = Math.floor(v.x); x >= 0 && x < MW; x += c.dir) {
    if (isWater(x + 0.5, yc - 0.3) || isWater(x + 0.5, yc + 0.3)) {
      wcol = x;
      break;
    }
    if (Math.abs(x - v.x) > 70) break;
  }
  for (let x = Math.floor(ix); x >= h.x0 && x <= h.x1; x += c.dir) {
    const vx = x + 0.5 - c.dir * off;
    if (wcol !== null && (c.dir > 0 ? vx > wcol - 0.5 : vx < wcol + 1.5)) break;
    for (let y = c.band; y < c.band + w; y++) {
      if (y < h.y0 || y > h.y1) continue;
      const i = x + y * MW;
      if (G.parcel[i] === h.id && okTile(c, i)) {
        far = x;
        break;
      }
    }
  }
  return far >= 0 ? { x: far + 0.5 - c.dir * off, y: yc, work: true } : null;
}
function nextTarget(c, h, v, w, off) {
  const a = bandAhead(c, h, v, w, off);
  if (a) return a;
  for (let attempt = 0; attempt < 6; attempt++) {
    const cy = c.band != null ? c.band : v.y;
    // passes other machines are on: the same job's are off limits; another job's are avoided when
    // there's a choice (two machines on the same rows end up meeting head-on)
    const others = h.crew.filter(
      o => o !== c && o.vid && o.band != null && (o.state === 'work' || o.state === 'toWork'),
    );
    const on = (o, y) => y >= o.band && y < o.band + (o.bw || 1);
    const taken = y => others.some(o => o.job === c.job && on(o, y));
    const crowded = y => others.some(o => o.job !== c.job && on(o, y));
    const rowCount = new Int16Array(h.y1 - h.y0 + 1),
      rowMin = new Int16Array(h.y1 - h.y0 + 1),
      rowMax = new Int16Array(h.y1 - h.y0 + 1);
    let any = false;
    for (let y = h.y0; y <= h.y1; y++) {
      if (taken(y)) continue;
      let n = 0,
        lo = 9999,
        hi = -1;
      for (let x = h.x0; x <= h.x1; x++) {
        const i = x + y * MW;
        if (G.parcel[i] === h.id && okTile(c, i)) {
          n++;
          if (x < lo) lo = x;
          hi = x;
        }
      }
      rowCount[y - h.y0] = n;
      rowMin[y - h.y0] = lo;
      rowMax[y - h.y0] = hi;
      if (n) any = true;
    }
    if (!any) {
      c.band = null;
      return null;
    }
    let bt = -1,
      bs = -1e9;
    for (let t = h.y0 - w + 1; t <= h.y1; t++) {
      let n = 0,
        lo = 9999,
        hi = -1,
        busy = 0,
        blocked = false;
      for (let y = t; y < t + w; y++) {
        if (y < h.y0 || y > h.y1) continue;
        if (taken(y)) {
          blocked = true;
          break;
        }
        const k = y - h.y0;
        if (crowded(y)) busy++;
        n += rowCount[k];
        if (rowCount[k]) {
          lo = Math.min(lo, rowMin[k]);
          hi = Math.max(hi, rowMax[k]);
        }
      }
      if (blocked || !n) continue;
      // use the whole implement: how much of the strip it sweeps is actually work (0..1).
      // A band half over finished ground wastes half the pass. Then nearest first.
      const fill = n / (w * (hi - lo + 1));
      const sc =
        fill * 80 + Math.min(n, w * 10) * 0.3 - Math.abs(t + w / 2 - cy - 0.5) * 3 - ((t - h.y0) % w ? 1 : 0) - busy * 25;
      if (sc > bs) {
        bs = sc;
        bt = t;
      }
    }
    if (bs === -1e9) {
      c.band = null;
      return null;
    }
    // in this band, the work that can be reached without the machine entering water
    let mn = 1e9,
      mx = -1;
    const all = [];
    for (let y = bt; y < bt + w; y++) {
      if (y < h.y0 || y > h.y1) continue;
      for (let x = h.x0; x <= h.x1; x++) {
        const i = x + y * MW;
        if (G.parcel[i] !== h.id || !okTile(c, i)) continue;
        all.push(i);
        if (canWork(x, bt, w, 1, off) && x < mn) mn = x;
        if (canWork(x, bt, w, -1, off) && x > mx) mx = x;
      }
    }
    if (mn === 1e9 && mx === -1) {
      all.forEach(i => markSkip(c, i));
      continue;
    }
    c.band = bt;
    c.bw = w;
    const dp = mn < 1e9 ? Math.abs(v.x - (mn + 0.5 - off)) : 1e9,
      dm = mx >= 0 ? Math.abs(v.x - (mx + 0.5 + off)) : 1e9;
    c.dir = dp <= dm ? 1 : -1;
    const sx = c.dir > 0 ? mn : mx;
    return { x: sx + 0.5 - c.dir * off, y: bt + w / 2, work: false };
  }
  c.band = null;
  return null;
}
// how fast a machine works a job with a tool: the same factors as the work speed in the field
function comboRate(v, m) {
  if (!m) return 0;
  const I = IMPL[m.type];
  return I.w * I.ws * brandOf(v).speed * (0.5 + (v.cond == null ? 100 : v.cond) / 200);
}
function findCombo(h, job, c) {
  if (SPECIAL.has(job) && job !== 'cart') return comboSpecial(h, job, c);
  let best = null;
  const cands = G.vehicles.filter(
    v =>
      v.driver === null &&
      !v.transit &&
      !v.ship &&
      orderAllows(v, h, job) &&
      (c.vid === v.id || (!v.ai && (belongs(v, h) || orderedFor(v, h, job)) && !mechWants(v))),
  );
  for (const v of cands) {
    // a machine you've ordered onto this job always gets it first. Otherwise the fastest rig wins:
    // tool width × tool speed × the machine's brand speed and condition. A crew's own machine and a
    // tool that's already hitched only get a small edge (no shed trip, no walk), so new, better
    // gear is picked up as soon as it's in the yard instead of the crew sticking with old iron.
    const mine = v.id === c.vid,
      own = orderedFor(v, h, job) ? 1000 : 0,
      m = implOf(v);
    // for the same tool, the smallest machine that can pull it, so the big tractor stays free for the big tools
    const fit = mm => -(VEH[v.type].hp - IMPL[mm.type].minHp) / 2000;
    const score = (mm, hitched) => comboRate(v, mm) * (mine ? 1.12 : 1) * (hitched ? 1.08 : 1) + own + fit(mm);
    if (m && IMPL[m.type].job === job && implOK(v, m)) {
      const sc = score(m, true);
      if (!best || sc > best.sc) best = { v, m, swap: false, sc };
    }
    for (const ym of G.impls) {
      if (ym.yard !== h.id || (ym.reserved && ym.reserved !== c.key) || IMPL[ym.type].job !== job || !implOK(v, ym)) continue;
      const sc = score(ym, false);
      if (!best || sc > best.sc) best = { v, m: ym, swap: true, sc };
    }
  }
  return best;
}
// how much of a job one crew takes off the pile: a band's worth for its tool's width
const SHARE = 40;
function shareOf(job, m) {
  if (SPECIAL.has(job) || !m) return SHARE;
  return SHARE * Math.max(1, IMPL[m.type].w);
}
function unreserve(c) {
  if (c.swapImpl) {
    const m = implById(c.swapImpl);
    if (m) delete m.reserved;
    c.swapImpl = null;
  }
}
function releaseCrew(c) {
  if (c.vid) {
    const v = vehById(c.vid);
    if (v && v.ai && v.ai.key === c.key) {
      v.ai = null;
      v.left = G.day;
    }
  }
  if (c.fetch) {
    const v = vehById(c.fetch);
    if (v && v.ai && v.ai.key === c.key) v.ai = null;
    c.fetch = null;
  }
  unreserve(c);
}
function goHome(h, c) {
  unreserve(c);
  c.sp = null;
  c.job = null;
  c.tgt = null;
  c.path = null;
  if (c.vid) {
    if (c.state !== 'toYard' && c.state !== 'park') c.state = 'toYard';
  } else if (c.state !== 'parked' && c.state !== 'fetch') c.state = 'walkHome';
}
function assignCrew(h, c, ch) {
  unreserve(c);
  c.path = null;
  if (c.fetch) {
    const fv = vehById(c.fetch);
    if (fv && fv.ai && fv.ai.key === c.key) fv.ai = null;
    c.fetch = null;
  }
  if (ch.foot) {
    if (c.vid) {
      goHome(h, c);
      return;
    }
    if (c.job !== 'fell') c.tgt = null;
    c.job = 'fell';
    c.state = 'chop';
    return;
  }
  if (c.vid && c.vid !== ch.v.id) {
    goHome(h, c);
    return;
  }
  if (c.vid !== ch.v.id) c.since = G.day;
  c.vid = ch.v.id;
  ch.v.ai = { h: h.id, key: c.key };
  if (c.job !== ch.job || c.vid !== ch.v.id) c.since = G.day;
  if (c.job !== ch.job) {
    c.band = null;
    c.skip = null;
  }
  c.job = ch.job;
  c.tgt = null;
  c.route = ch.route;
  c.ship = ch.ship;
  if (!c.sp || !c.sp.busy) c.sp = null;
  if (ch.swap) {
    ch.m.reserved = c.key;
    c.swapImpl = ch.m.id;
    c.state = 'toYard';
  } else c.state = SPECIAL.has(ch.job) ? 'sp' : 'toWork';
}
const busyCrew = c =>
  c.state === 'toWork' ||
  c.state === 'work' ||
  c.state === 'chop' ||
  c.state === 'sp' ||
  c.state === 'waitCart' ||
  c.state === 'unload' ||
  (c.state === 'toYard' && !!c.swapImpl);
// machines left out in the open (not in any yard, untouched for 2 days) belong to the nearest homestead's crew to bring in
// every machine belongs to one homestead (v.home): set when it's bought or shipped there. For
// machines from older saves it's worked out once from where they're standing.
function homeOf(v) {
  if (v.home == null || !G.hs[v.home] || !G.hs[v.home].owned) {
    const h = hsAtYard(v.x, v.y) || G.hs.find(q => q.owned && inParcel(v, q)) || homeYardFor(v) || G.hs.find(q => q.owned);
    v.home = h ? h.id : 0;
  }
  return G.hs[v.home];
}
const belongs = (v, h) => homeOf(v) === h;
function homeYardFor(v) {
  let best = null,
    bd = 1e9;
  G.hs.forEach(h => {
    if (!h.owned) return;
    const yc = yardCenter(h),
      d = Math.hypot(yc.x - v.x, yc.y - v.y);
    if (d < bd) {
      bd = d;
      best = h;
    }
  });
  return best;
}
function strays(h) {
  return G.vehicles.filter(
    v =>
      v.driver === null &&
      !v.ai &&
      !v.transit &&
      (v.order ? v.order.kind === 'park' : G.day - (v.left ?? -9) > 2) &&
      // a machine's own crew brings it back to its own yard from anywhere (a park order names the yard)
      (v.order && v.order.kind === 'park' ? v.order.h === h.id && hsAtYard(v.x, v.y) !== h : homeOf(v) === h && hsAtYard(v.x, v.y) !== h),
  );
}
function aiPlan(h) {
  if (h._skipDay !== Math.floor(G.day)) {
    h._skipDay = Math.floor(G.day);
    (h.crew || []).forEach(c => (c.skip = null));
  }
  if (!h.crew) h.crew = [];
  const ws = workers(h),
    wm = new Map(ws.map(w => [w.key, w]));
  h.crew = h.crew.filter(c => {
    if (wm.has(c.key)) return true;
    releaseCrew(c);
    return false;
  });
  ws.forEach(w => {
    if (!h.crew.some(c => c.key === w.key)) {
      const p = houseDoor(h);
      h.crew.push({ key: w.key, state: 'parked', vid: null, job: null, x: p.x, y: p.y, acc: 0 });
    }
  });
  h.crew.forEach(c => (c.w = wm.get(c.key)));
  let order = jobOrder(h);
  const cnt = countJobs(h);
  Object.assign(cnt, specialCounts(h));
  // jobs you've ordered machines onto go to the front of the queue
  const ordered = ordersPrep(h, cnt);
  if (!ordered.includes('mow')) cnt.mow = Math.min(cnt.mow, h._mowLeft || 0);
  order = [...ordered, ...order.filter(j => !ordered.includes(j))];
  h.crew.forEach(c => {
    c.keep =
      !!(c.job && busyCrew(c) && cnt[c.job] > 0 && order.includes(c.job)) ||
      c.state === 'fetch' ||
      c.state === 'order' ||
      (c.state === 'toYard' && !c.swapImpl && c.collecting) ||
      (c.state === 'sp' && c.sp && c.sp.busy) ||
      c.state === 'waitCart' ||
      c.state === 'unload';
    // a machine working with a small tool while a much bigger one for the same job sits in the
    // shed goes and swaps (it's still this crew's job, just with the better tool)
    if (c.keep && c.vid && !SPECIAL.has(c.job) && (c.state === 'work' || c.state === 'toWork')) {
      const v = vehById(c.vid),
        m = v && implOf(v);
      if (m && IMPL[m.type].job === c.job) {
        // only for a clearly faster rig (this tool on a better machine, a better tool, or both), with
        // plenty of the job left, and not straight after starting. The crew parks what it's in and
        // climbs into the better rig.
        const b = cnt[c.job] > SHARE * 3 && G.day - (c.since || 0) > 0.3 && findCombo(h, c.job, c);
        if (b && b.m && (b.v.id !== c.vid || b.m.id !== m.id) && comboRate(b.v, b.m) > comboRate(v, m) * 1.35) c.keep = false;
      }
    }
    // a worker felling by hand with a chainsaw drops it as soon as a felling machine is free
    if (c.keep && c.state === 'chop' && cnt.fell > SHARE && !c.vid && findCombo(h, 'fell', { key: c.key, vid: null })) {
      c.keep = false;
    }
    if (c.keep && c.job) {
      const v = c.vid && vehById(c.vid);
      cnt[c.job] -= shareOf(c.job, v && implOf(v));
    }
  });
  // a higher-priority job nobody is on takes a free hand first; only when every hand is busy does
  // someone on a lower-priority job get pulled off it
  let freeHands = h.crew.filter(c => !c.keep && c.state !== 'fetch').length;
  order.forEach((job, ji) => {
    if (cnt[job] <= 0 || h.crew.some(c => c.keep && c.job === job)) return;
    if (freeHands > 0) {
      if (job === 'fell' || findCombo(h, job, { key: '', vid: null })) freeHands--;
      return;
    }
    const cand = h.crew
      .filter(
        // a truck that's mid-trip finishes its run before its driver is pulled onto other work
        c => c.keep && c.job && c.state !== 'sp' && order.indexOf(c.job) > ji && (findCombo(h, job, { ...c, vid: null }) || job === 'fell'),
      )
      .sort((a, b) => order.indexOf(b.job) - order.indexOf(a.job))[0];
    if (cand) {
      cand.keep = false;
      const v = cand.vid && vehById(cand.vid);
      cnt[cand.job] += shareOf(cand.job, v && implOf(v));
    }
  });
  ordersAssignDrivers(h);
  const crew = [...h.crew].sort((a, b) => eff(b.w, 'harvest') - eff(a.w, 'harvest'));
  for (const c of crew) {
    if (c.keep) continue;
    let ch = null;
    for (const job of order) {
      if (cnt[job] <= 0 || failed(c, job)) continue;
      const k = findCombo(h, job, c);
      if (k) {
        ch = { job, ...k };
        break;
      }
      if (job === 'fell') {
        ch = { job, foot: true };
        break;
      }
    }
    if (ch) {
      cnt[ch.job] -= shareOf(ch.job, ch.m);
      assignCrew(h, c, ch);
    } else goHome(h, c);
  }
  // free hands go and fetch machines left lying around
  for (const v of strays(h)) {
    const free = h.crew
      .filter(
        c => !c.vid && !c.fetch && (c.state === 'chop' || (!c.job && (c.state === 'parked' || c.state === 'walkHome'))),
      )
      .sort((a, b) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y))[0];
    if (!free) break;
    free.job = null;
    free.tgt = null;
    free.fetch = v.id;
    free.state = 'fetch';
    free.path = null;
    v.ai = { h: h.id, key: free.key, fetch: true };
  }
}
const FAIL = (c, h) => {
  c.state = 'done';
  failJob(c, c.job, 0.5);
  h._plan = 0;
};
function failJob(c, job, days) {
  c.fails = c.fails || {};
  c.fails[job] = G.day + days;
}
const failed = (c, job) => c.fails && c.fails[job] > G.day;
function updateCrew(h, c, gdt) {
  const w = c.w;
  if (!w) return;
  if (c.vid) {
    const v = vehById(c.vid);
    if (!v || v.driver !== null || !v.ai || v.ai.key !== c.key) {
      if (v) {
        c.x = v.x;
        c.y = v.y;
      }
      c.vid = null;
      c.job = null;
      c.tgt = null;
      c.path = null;
      c.collecting = false;
      c.state = 'walkHome';
      unreserve(c);
      return;
    }
    const tr = VEH[v.type].speed * 0.85 * gdt * brandOf(v).speed;
    if (c.state !== 'work') v.raised = true;
    if (v.ship && c.state !== 'toYard' && c.state !== 'park') {
      goHome(h, c);
      return;
    }
    if (SPECIAL.has(c.job) && (c.state === 'toWork' || c.state === 'sp')) {
      c.state = 'sp';
      updateSpecial(h, c, v, gdt);
      return;
    }
    if (c.state === 'waitCart' || c.state === 'unload') {
      combineUnload(h, c, v, gdt);
      return;
    }
    if (c.state === 'order') {
      updateOrderDrive(h, c, v, tr);
      return;
    }
    if (c.state === 'toYard') {
      if (!c.drop) {
        const door = shedDoor(h, v);
        c.drop = door;
        let found = false;
        for (const dy of [0.3, 1.9])
          for (const k of [0, 1, -1, 2, -2, 3, -3]) {
            if (found) break;
            const q = { x: door.x + k * 1.5, y: door.y + dy };
            if (isSolid(q.x, q.y) || isSolid(q.x, q.y + 0.6)) continue;
            if (
              !G.vehicles.some(o => o !== v && !o.transit && Math.hypot(o.x - q.x, o.y - q.y) < 1.5) &&
              !h.crew.some(o => o !== c && o.drop && Math.hypot(o.drop.x - q.x, o.drop.y - q.y) < 1.2)
            ) {
              c.drop = q;
              found = true;
            }
          }
      }
      const p = c.drop;
      const r = travel(c, v, p.x, p.y, tr, true);
      if (r === 'fail') {
        c.state = 'park';
        c.park = { x: v.x, y: v.y };
        return;
      }
      if (r === true) {
        c.drop = null;
        const cur = implOf(v);
        if (cur) {
          cur.veh = null;
          cur.yard = h.id;
          v.impl = null;
        }
        c.collecting = false;
        if (c.swapImpl) {
          const m = implById(c.swapImpl);
          if (m && m.yard === h.id) {
            m.yard = null;
            m.veh = v.id;
            v.impl = m.id;
          }
          unreserve(c);
          c.state = 'toWork';
          c.tgt = null;
          c.band = null;
        } else {
          c.state = 'park';
          c.park = parkSpot(h, v);
        }
      }
    } else if (c.state === 'park') {
      const r = travel(c, v, c.park.x, c.park.y, tr, true);
      if (r === true || r === 'fail') {
        v.a = -Math.PI / 2;
        v.ai = null;
        v.left = G.day;
        c.vid = null;
        c.state = 'parked';
        const d = houseDoor(h);
        c.x = d.x;
        c.y = d.y;
      }
    } else if (c.state === 'toWork' || c.state === 'work') {
      const m = implOf(v);
      if (!m || IMPL[m.type].job !== c.job || !implOK(v, m)) {
        c.state = 'done';
        h._plan = 0;
        return;
      }
      const I = IMPL[m.type],
        off = implOff(v);
      if (!c.tgt) {
        c.tgt = nextTarget(c, h, v, I.w, off);
        if (!c.tgt) {
          FAIL(c, h);
          return;
        }
        c.state = c.tgt.work ? 'work' : 'toWork';
      }
      if (c.state === 'toWork') {
        if (c.lastX != null && Math.abs(c.lastX - v.x) + Math.abs(c.lastY - v.y) < 0.02) c.stall = (c.stall || 0) + gdt;
        else c.stall = 0;
        c.lastX = v.x;
        c.lastY = v.y;
        if (c.stall > 4) {
          c.stall = 0;
          c.path = null;
          v._ghost = 1.5;
        }
        const r = travel(c, v, c.tgt.x, c.tgt.y, tr, true);
        if (r === 'fail') {
          for (let y = c.band; y < c.band + I.w; y++)
            for (let x = h.x0; x <= h.x1; x++) if (inB(x, y)) markSkip(c, x + y * MW);
          c.tgt = null;
          c.band = null;
          return;
        }
        if (r === true) {
          c.tgt = nextTarget(c, h, v, I.w, off);
          if (!c.tgt) FAIL(c, h);
          else c.state = 'work';
        }
        return;
      }
      const workHere = () =>
        !seasonBlock(c.job) &&
        footprint(v, m, (x, y) => {
          if (!inB(x, y)) return;
          const i = idx(x, y);
          if (G.parcel[i] !== h.id || !matches(c.job, i)) return;
          const crop = c.job === 'seed' ? aiCrop(h) : 0;
          if (c.job === 'seed' && (G.money < CROPS[crop].seed || h._seedLeft <= 0)) return;
          if (c.job === 'till' && h._tillLeft <= 0) return;
          if (applyJob(c.job, i, { h, who: w.p, veh: v, crop })) {
            if (c.job === 'seed') h._seedLeft--;
            if (c.job === 'till') h._tillLeft--;
          }
        });
      // watchdog: a field machine that hasn't moved for 3s gives up on the next bit of this pass.
      // Waiting behind another machine doesn't count: traffic sorts itself out.
      const moved = c.lastX == null || Math.abs(c.lastX - v.x) + Math.abs(c.lastY - v.y) >= 0.02;
      if (!moved && !((v._wait || 0) > 0.05)) c.stall = (c.stall || 0) + gdt;
      else if (moved) c.stall = 0;
      c.lastX = v.x;
      c.lastY = v.y;
      // stuck behind or nose to nose with another machine on this pass: the newer arrival gives way
      // and takes another pass instead of both waiting for one to drive through the other
      if ((v._wait || 0) > 2 && !v._yield) {
        v._yield = 1;
        v._wait = 0;
        c.band = null;
        c.tgt = nextTarget(c, h, v, I.w, off);
        if (!c.tgt) FAIL(c, h);
        else c.state = c.tgt.work ? 'work' : 'toWork';
        return;
      }
      if ((v._wait || 0) < 0.05) v._yield = 0;
      if (c.stall > 3) {
        c.stall = 0;
        // skip only the few tiles just ahead, not the whole row across the field
        const fx = Math.floor(v.x + c.dir * off);
        for (let y = c.band; y < c.band + I.w; y++)
          for (let k = 0; k < 3; k++) {
            const x = fx + k * c.dir;
            if (inB(x, y) && matches(c.job, x + y * MW)) markSkip(c, x + y * MW);
          }
        c.band = null;
        c.tgt = nextTarget(c, h, v, I.w, off);
        if (!c.tgt) FAIL(c, h);
        else c.state = c.tgt.work ? 'work' : 'toWork';
        return;
      }
      // rows run east-west: face along the row so the implement lines up with the tiles
      v.a = c.dir > 0 ? 0 : Math.PI;
      let ah = bandAhead(c, h, v, I.w, off);
      if (!ah) {
        // finish whatever is under the implement right here before moving on
        workHere();
        // getting worn and the mechanic is on: bring it in at the end of this pass instead of
        // running it until it breaks down in the field
        if (mechWants(v)) {
          toast(`${vName(v)} is wearing out (${Math.round(v.cond)}%). Bringing it in for the mechanic.`, '#bbb');
          goHome(h, c);
          c.keep = false;
          return;
        }
        c.tgt = nextTarget(c, h, v, I.w, off);
        if (c.tgt && Math.hypot(c.tgt.x - v.x, c.tgt.y - v.y) < 0.05) {
          for (let y = c.band; y < c.band + I.w; y++)
            for (let x = h.x0; x <= h.x1; x++) if (inB(x, y) && matches(c.job, x + y * MW)) markSkip(c, x + y * MW);
          c.band = null;
          c.tgt = nextTarget(c, h, v, I.w, off);
        }
        if (!c.tgt) FAIL(c, h);
        else c.state = c.tgt.work ? 'work' : 'toWork';
        return;
      }
      c.tgt = ah;
      if (v.downT > 0) {
        v.downT -= gdt;
        return;
      }
      let sp =
        I.ws *
        eff(w, JOBS[c.job].cat) *
        (0.5 + v.cond / 200) *
        workSpecMult(h, c.job) *
        mentorBonus(h) *
        0.8 *
        gdt *
        brandOf(v).speed;
      // look ahead along the pass: across a gap with nothing to work, lift the implement and run at road speed, drop it just before the next workable patch
      const ix = v.x + c.dir * off,
        nx = firstWork(c, h, ix, I.w);
      let tx = c.tgt.x;
      v.raised = false;
      if (nx != null) {
        const edge = c.dir > 0 ? nx - 0.6 : nx + 1.6,
          gap = c.dir > 0 ? edge - ix : ix - edge;
        if (gap > 1.2) {
          v.raised = true;
          sp = Math.max(sp, tr);
          const stopX = edge - c.dir * off;
          tx = c.dir > 0 ? Math.min(tx, stopX) : Math.max(tx, stopX);
        }
      }
      const bx = v.x,
        by = v.y;
      const reached = driveVeh(v, tx, c.tgt.y, sp, 2),
        arr = reached && tx === c.tgt.x;
      if (!v.raised && !seasonBlock(c.job) && (v.x !== bx || v.y !== by || arr))
        footprint(v, m, (x, y) => {
          if (!inB(x, y)) return;
          const i = idx(x, y);
          if (G.parcel[i] !== h.id || !matches(c.job, i)) return;
          const crop = c.job === 'seed' ? aiCrop(h) : 0;
          if (c.job === 'seed' && (G.money < CROPS[crop].seed || h._seedLeft <= 0)) return;
          if (c.job === 'till' && h._tillLeft <= 0) return;
          if (applyJob(c.job, i, { h, who: w.p, veh: v, crop })) {
            if (c.job === 'seed') h._seedLeft--;
            if (c.job === 'till') h._tillLeft--;
          }
        });
      if (tankCap(v) && tankLoad(v) >= tankCap(v) - 1.2) {
        combineFull(h, c, v);
        return;
      }
      if ((c.job === 'seed' && h._seedLeft <= 0) || (c.job === 'till' && h._tillLeft <= 0)) {
        c.state = 'done';
        failJob(c, c.job, 1);
        h._plan = 0;
        return;
      }
      if (arr) {
        c.tgt = nextTarget(c, h, v, I.w, off);
        // the next target is right here: whatever is under the implement can't be worked now
        // (no money for seed, budget used up…), so leave those tiles for later instead of stalling
        if (c.tgt && Math.hypot(c.tgt.x - v.x, c.tgt.y - v.y) < 0.05) {
          footprint(v, m, (x, y) => inB(x, y) && markSkip(c, idx(x, y)));
          c.tgt = nextTarget(c, h, v, I.w, off);
        }
        if (!c.tgt) FAIL(c, h);
        else c.state = c.tgt.work ? 'work' : 'toWork';
      }
    }
    return;
  }
  if (c.state === 'fetch') {
    const v = vehById(c.fetch);
    if (!v || v.driver !== null || !v.ai || v.ai.key !== c.key) {
      c.fetch = null;
      c.state = 'walkHome';
      c.path = null;
      return;
    }
    const r = travel(c, c, v.x, v.y + 0.01, 3 * gdt, false);
    if (r === true || Math.hypot(v.x - c.x, v.y - c.y) < 0.8 || r === 'fail') {
      c.vid = v.id;
      c.fetch = null;
      c.collecting = true;
      c.state = v.order && v.order.kind === 'goto' && !v.order.done ? 'order' : 'toYard';
      c.path = null;
      v.ai = { h: h.id, key: c.key };
    }
    return;
  }
  if (c.state === 'parked' || c.state === 'done') return;
  if (c.state === 'walkHome') {
    const p = houseDoor(h);
    const r = travel(c, c, p.x, p.y, 3 * gdt, false);
    if (r === true || r === 'fail') c.state = 'parked';
    return;
  }
  if (c.state !== 'chop') {
    c.state = 'walkHome';
    return;
  }
  // no skidder here: whoever fells a tree carries the log back to the landing (or the yard) by hand
  const handHaul = !G.vehicles.some(v => VEH[v.type].cls === 'skidder' && belongs(v, h));
  if (c.carry) {
    const d = landingDoor(h, c);
    const r = travel(c, c, d.x, d.y, 2.2 * gdt, false);
    if (r === true || r === 'fail') {
      putStock(h, 'logs', 1, true);
      c.carry = 0;
    }
    return;
  }
  const logsAt = i => handHaul && G.fx[i] & FX.LOGS && G.tiles[i] !== T.FOREST;
  if (c.tgt && G.tiles[c.tgt.i] !== T.FOREST && !logsAt(c.tgt.i)) c.tgt = null;
  if (!c.tgt) {
    let best = -1,
      bs = 1e9;
    for (let y = h.y0; y <= h.y1; y++)
      for (let x = h.x0; x <= h.x1; x++) {
        const i = x + y * MW;
        if (G.parcel[i] !== h.id || (G.tiles[i] !== T.FOREST && !logsAt(i))) continue;
        if ((c.skip && c.skip.has(i)) || h.crew.some(o => o !== c && o.tgt && o.tgt.i === i)) continue;
        let sc = Math.abs(y + 0.5 - c.y) * 2 + Math.abs(x + 0.5 - c.x);
        for (const o of h.crew)
          if (o !== c && o.state === 'chop' && Math.abs(o.x - x) + Math.abs(o.y - y) < 5) sc += 25;
        if (sc < bs) {
          bs = sc;
          best = i;
        }
      }
    if (best < 0) {
      c.state = 'done';
      h._plan = 0;
      return;
    }
    const tx = (best % MW) + 0.5,
      ty = Math.floor(best / MW) + 0.5;
    let dx = Math.sign(c.x - tx) || 1;
    if (isWater(tx + dx * 0.8, ty)) dx = -dx;
    c.tgt = { i: best, x: tx + dx * 0.8, y: ty };
    c.acc = 0;
    c.path = null;
  }
  const r = travel(c, c, c.tgt.x, c.tgt.y, 3 * gdt, false);
  if (r === 'fail') {
    markSkip(c, c.tgt.i);
    c.tgt = null;
    return;
  }
  if (r === true) {
    c.a = Math.atan2(0, (c.tgt.i % MW) + 0.5 - c.x);
    if (logsAt(c.tgt.i)) {
      // pick up a log that's already on the ground
      G.fx[c.tgt.i] &= ~FX.LOGS;
      c.carry = 1;
      c.tgt = null;
      return;
    }
    c.acc += gdt * CHAINSAW.ws * eff(w, 'forestry') * mentorBonus(h) * workSpecMult(h, 'fell');
    if (c.acc >= 1) {
      c.acc = 0;
      applyJob('fell', c.tgt.i, { h, who: w.p });
      if (handHaul) {
        G.fx[c.tgt.i] &= ~FX.LOGS;
        c.carry = 1;
      }
      c.tgt = null;
    }
  }
}
function crewLabel(c) {
  const v = c.vid && vehById(c.vid),
    m = v && implOf(v);
  const J = c.job ? JOBS[c.job].name : '';
  if (c.state === 'waitCart') return 'Combine full, waiting for the grain cart';
  if (c.state === 'unload') return 'Combine full, driving to the bins to unload';
  if (c.carry && !c.vid) return 'Carrying a log back to the landing';
  if (v && v.downT > 0) return 'Broken down, waiting on parts';
  if (c.state === 'sp' && c.sp) {
    const P = c.sp.phase;
    if (c.job === 'cart')
      return P === 'go'
        ? 'Grain cart: catching a combine'
        : P === 'dump'
          ? 'Grain cart: unloading at the bins'
          : 'Grain cart: waiting for a full combine';
    if (c.job === 'skid')
      return P === 'drop' ? `Skidding ${v.logs || 0} logs to the landing` : 'Skidding: picking up felled logs';
    if (c.job === 'haul') {
      const r = (G.routes || []).find(q => q.id === c.route);
      const g = c.sp.good ? GOODS[c.sp.good].name.toLowerCase() : 'goods';
      return (
        {
          toLoad: `Driving to load ${g}`,
          load: `Loading ${g}`,
          toDest: `Hauling ${g}${r ? ' to ' + routeName(r) : ''}`,
          unload: `Unloading ${g}`,
        }[P] || 'Hauling'
      );
    }
    if (c.job === 'lowboy')
      return P === 'toDest' ? 'Lowboy: delivering a machine' : 'Lowboy: driving out to pick up a machine';
  }
  switch (c.state) {
    case 'toYard':
      if (c.collecting) return `Bringing the ${VEH[v.type].name} back to the yard`;
      return c.swapImpl
        ? `Driving to the workshop to swap to the ${IMPL[implById(c.swapImpl)?.type]?.name || 'tool'}`
        : 'Returning the implement to the workshop, then parking';
    case 'park':
      return 'Parking';
    case 'order':
      return v && v.order && v.order.kind === 'goto' ? 'Driving to the spot you picked' : 'Following your orders';
    case 'toWork':
      return `Heading out: ${J}`;
    case 'work':
      return `${J} (${VEH[v.type].name}${m ? ' + ' + IMPL[m.type].name : ''})`;
    case 'chop':
      return 'Felling timber (chainsaw)';
    case 'fetch':
      return `Walking out to bring in the ${VEH[vehById(c.fetch)?.type]?.name || 'machine'}`;
    case 'walkHome':
      return 'Walking home';
    default:
      return 'Parked, waiting for work';
  }
}
function updateAI(gdt) {
  G.hs.forEach(h => {
    if (!h.owned) return;
    h._plan = (h._plan ?? 0) - gdt;
    if (h._plan <= 0 || !h.crew) {
      aiPlan(h);
      h._plan = DAY_SEC * 0.3;
    }
    const n = Math.max(1, Math.ceil(gdt / 0.12));
    for (let k = 0; k < n; k++) h.crew.forEach(c => updateCrew(h, c, gdt / n));
  });
}
