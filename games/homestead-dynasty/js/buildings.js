// Homestead Dynasty · buildings.js
// Base building: yards are real tiles you can pave outward, and every building is placed
// on them with a size, a door (bottom edge) and effects. Buildings block movement.
'use strict';

const BTYPES = {
  house: {
    name: 'Farmhouse',
    w: 3,
    h: 3,
    price: 30000,
    up: 10,
    cat: 'Home',
    max: 1,
    beds: 10,
    desc: 'The family home: sleeps 10. One per homestead.',
  },
  cottage: {
    name: 'Family Cottage',
    w: 2,
    h: 2,
    price: 16000,
    up: 5,
    cat: 'Home',
    beds: 6,
    desc: 'Sleeps 6 more family members. A full homestead has no new babies.',
  },
  bunk: {
    name: 'Bunkhouse',
    w: 3,
    h: 2,
    price: 28000,
    up: 8,
    cat: 'Home',
    desc: '+4 hired hands allowed here, and their wages drop 20%.',
  },
  shedS: {
    name: 'Machine Shed',
    w: 4,
    h: 3,
    price: 20000,
    up: 6,
    cat: 'Machines',
    shelter: 4,
    desc: 'Shelters 4 machines from winter wear. Workers drop tools at the nearest shed.',
  },
  shedM: {
    name: 'Big Machine Shed',
    w: 6,
    h: 4,
    price: 38000,
    up: 11,
    cat: 'Machines',
    shelter: 8,
    desc: 'Shelters 8 machines.',
  },
  shedL: {
    name: 'Equipment Hall',
    w: 8,
    h: 5,
    price: 65000,
    up: 18,
    cat: 'Machines',
    shelter: 14,
    desc: 'Shelters 14 machines.',
  },
  shopS: {
    name: 'Repair Shop',
    w: 3,
    h: 3,
    price: 35000,
    up: 9,
    cat: 'Machines',
    repair: 1,
    desc: 'Repairs machines. Touching a shed: 50% faster.',
  },
  shopL: {
    name: 'Service Centre',
    w: 5,
    h: 4,
    price: 70000,
    up: 16,
    cat: 'Machines',
    repair: 2,
    desc: 'Repairs twice as fast. Touching a shed: 50% faster again.',
  },
  fuel: {
    name: 'Fuel Depot',
    w: 2,
    h: 2,
    price: 25000,
    up: 5,
    cat: 'Machines',
    desc: 'Fuel costs 15% less for work on this homestead.',
  },
  binS: { name: 'Grain Bin', w: 2, h: 2, price: 18000, up: 3, cat: 'Grain', grain: 250, desc: 'Stores 250 loads.' },
  binM: { name: 'Grain Silo', w: 3, h: 3, price: 40000, up: 6, cat: 'Grain', grain: 700, desc: 'Stores 700 loads.' },
  binL: {
    name: 'Hopper Silo',
    w: 4,
    h: 4,
    price: 78000,
    up: 11,
    cat: 'Grain',
    grain: 1600,
    desc: 'Stores 1,600 loads.',
  },
  dryer: {
    name: 'Grain Dryer',
    w: 2,
    h: 3,
    price: 30000,
    up: 9,
    cat: 'Grain',
    desc: 'Grain from bins touching it sells for 8% more.',
  },
  barnS: {
    name: 'Cattle Barn',
    w: 4,
    h: 3,
    price: 40000,
    up: 10,
    cat: 'Livestock',
    cows: 40,
    desc: 'Houses 40 cattle. Cattle graze pasture and eat hay in winter.',
  },
  barnL: {
    name: 'Free-Stall Barn',
    w: 6,
    h: 4,
    price: 85000,
    up: 20,
    cat: 'Livestock',
    cows: 120,
    desc: 'Houses 120 cattle.',
  },
  sheepShed: {
    name: 'Sheep Shed',
    w: 4,
    h: 2,
    price: 18000,
    up: 4,
    cat: 'Livestock',
    sheep: 80,
    desc: 'Houses 80 sheep. Lambs in spring, a wool cheque each summer.',
  },
  goatBarn: {
    name: 'Goat Barn',
    w: 3,
    h: 2,
    price: 16000,
    up: 4,
    cat: 'Livestock',
    goats: 60,
    desc: 'Houses 60 dairy goats. Goats also browse grass, stumps and rocky ground.',
  },
  hogBarn: {
    name: 'Hog Barn',
    w: 5,
    h: 3,
    price: 45000,
    up: 12,
    cat: 'Livestock',
    pigs: 120,
    desc: 'Houses 120 pigs. No grazing: they eat grain from your bins.',
  },
  henHouse: {
    name: 'Hen House',
    w: 3,
    h: 2,
    price: 12000,
    up: 3,
    cat: 'Livestock',
    hens: 400,
    desc: 'Houses 400 laying hens. Eggs every day; hens eat a little grain.',
  },
  hay: {
    name: 'Hay Shed',
    w: 3,
    h: 3,
    price: 22000,
    up: 4,
    cat: 'Livestock',
    hay: 300,
    desc: 'Stores 300 bales. Without one, only 40 fit.',
  },
  landing: {
    name: 'Log Landing',
    w: 4,
    h: 4,
    price: 15000,
    up: 2,
    cat: 'Forestry',
    logs: 400,
    desc: 'Skidders drop logs here. Holds 400 logs (60 without).',
  },
  sawmill: {
    name: 'Sawmill',
    w: 6,
    h: 4,
    price: 120000,
    up: 28,
    cat: 'Forestry',
    desc: 'Turns 25 logs a day into lumber worth about 2.4× as much.',
  },
};
const BCATS = ['Home', 'Machines', 'Grain', 'Livestock', 'Forestry'];
const OLD_B = { house: 'house', shed: 'shedS', shop: 'shopS', barn: 'barnS' };

// ---- occupancy ----
let bocc = new Int32Array(N); // 0 = free, else index+1 into G.blds
function rebuildOcc() {
  bocc = new Int32Array(N);
  G.blds.forEach((b, k) => {
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) if (inB(x, y)) bocc[x + y * MW] = k + 1;
  });
  G.hs.forEach(h => (h._yc = null));
}
const bAt = (x, y) => (inB(x, y) ? G.blds[bocc[idx(x, y)] - 1] || null : null);
const solidIdx = i => G.tiles[i] === T.WATER || bocc[i] > 0;
const isSolid = (x, y) => !inB(x, y) || solidIdx(idx(x, y));

// ---- yards ----
function hsAtYard(x, y) {
  if (!inB(x, y)) return null;
  const i = idx(x, y);
  if (G.tiles[i] !== T.YARD) return null;
  const p = G.parcel[i];
  return p >= 0 ? G.hs[p] : null;
}
function yardTiles(h) {
  const out = [];
  for (let y = h.y0; y <= h.y1; y++)
    for (let x = h.x0; x <= h.x1; x++)
      if (G.tiles[x + y * MW] === T.YARD && G.parcel[x + y * MW] === h.id) out.push(x + y * MW);
  return out;
}
function yardCenter(h) {
  if (!h._yc) {
    const t = yardTiles(h);
    let sx = 0,
      sy = 0;
    t.forEach(i => ((sx += i % MW), (sy += (i / MW) | 0)));
    h._yc = t.length ? { x: sx / t.length + 0.5, y: sy / t.length + 0.5 } : { x: h.yx + 6, y: h.yy + 4 };
  }
  return h._yc;
}
const bldsOf = (h, pred) => G.blds.filter(b => b.hs === h.id && (!pred || pred(BTYPES[b.t] || {}, b)));
const hasB = (h, pred) => G.blds.some(b => b.hs === h.id && pred(BTYPES[b.t] || {}, b));
const doorOf = b => ({ x: b.x + Math.floor(b.w / 2) + 0.5, y: b.y + b.h + 0.55 });
function nearestDoor(h, pred, from) {
  const list = bldsOf(h, pred);
  if (!list.length) return null;
  from = from || yardCenter(h);
  let best = null,
    bd = 1e9;
  list.forEach(b => {
    const d = doorOf(b),
      dd = Math.hypot(d.x - from.x, d.y - from.y);
    if (dd < bd) ((bd = dd), (best = d));
  });
  return best;
}
const houseDoor = h => nearestDoor(h, d => d === BTYPES.house) || yardCenter(h);
const shedDoor = (h, from) =>
  nearestDoor(h, d => d.shelter, from) || nearestDoor(h, d => d === BTYPES.house, from) || yardCenter(h);
const shopDoor = (h, from) => nearestDoor(h, d => d.repair, from);
const binDoor = (h, from) => nearestDoor(h, d => d.grain, from);
const landingDoor = (h, from) => nearestDoor(h, d => d.logs, from) || yardCenter(h);
const yardDrop = h => shedDoor(h);

// ---- capacities and effects ----
const sumB = (h, key) => bldsOf(h).reduce((s, b) => s + (BTYPES[b.t][key] || 0), 0);
const grainCap = h => sumB(h, 'grain');
const grainUsed = h => h.store[1] + h.store[2] + h.store[3];
const shelterCap = h => sumB(h, 'shelter');
const cowCap = h => sumB(h, 'cows');
const hayCap = h => 40 + sumB(h, 'hay');
const logCap = h => 60 + sumB(h, 'logs');
// family beds: births stop at a full homestead
const bedsAt = h => bldsOf(h).reduce((s, b) => s + (BTYPES[b.t].beds || 0), 0);
const hiredCap = h => 3 + 4 * bldsOf(h, d => d === BTYPES.bunk).length;
const wageOf = h => ECON.wage * (hasB(h, d => d === BTYPES.bunk) ? 0.8 : 1);
const fuelMult = h => (h && hasB(h, d => d === BTYPES.fuel) ? 0.85 : 1);
const hasSawmill = h => hasB(h, d => d === BTYPES.sawmill);
function touching(a, b) {
  return a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h && a !== b;
}
// share of a homestead's bin capacity that touches a dryer → sale bonus
function dryerBonus(h) {
  const bins = bldsOf(h, d => d.grain),
    dryers = bldsOf(h, d => d === BTYPES.dryer);
  if (!bins.length || !dryers.length) return 1;
  let tot = 0,
    dry = 0;
  bins.forEach(b => {
    const c = BTYPES[b.t].grain;
    tot += c;
    if (dryers.some(d => touching(b, d))) dry += c;
  });
  return 1 + 0.08 * (dry / tot);
}
// repair speed at a homestead's best shop (0 = no shop)
function repairSpeed(h) {
  let best = 0;
  bldsOf(h, d => d.repair).forEach(b => {
    let s = BTYPES[b.t].repair;
    if (bldsOf(h, d => d.shelter).some(s2 => touching(b, s2))) s *= 1.5;
    best = Math.max(best, s);
  });
  return best;
}
const upkeep = h => bldsOf(h).reduce((s, b) => s + BTYPES[b.t].up, 0);

// ---- placement ----
function canPlace(h, t, x, y, ignore) {
  const d = BTYPES[t];
  if (!d) return 'Unknown building';
  if (d.max && bldsOf(h, (dd, b) => b.t === t && b !== ignore).length >= d.max) return `Only ${d.max} per homestead`;
  for (let yy = y; yy < y + d.h; yy++)
    for (let xx = x; xx < x + d.w; xx++) {
      if (!inB(xx, yy)) return 'Off the map';
      const i = xx + yy * MW;
      if (G.parcel[i] !== h.id || G.tiles[i] !== T.YARD) return 'Must sit on paved yard';
      const o = G.blds[bocc[i] - 1];
      if (o && o !== ignore) return 'Overlaps a building';
    }
  const dx = x + Math.floor(d.w / 2),
    dy = y + d.h;
  if (!inB(dx, dy) || G.tiles[dx + dy * MW] !== T.YARD || G.parcel[dx + dy * MW] !== h.id)
    return 'The door (bottom middle) needs yard in front';
  const o = G.blds[bocc[dx + dy * MW] - 1];
  if (o && o !== ignore) return 'Something blocks the door';
  // keep other buildings' doors clear
  for (const b of bldsOf(h)) {
    if (b === ignore) continue;
    const dd = { x: b.x + Math.floor(b.w / 2), y: b.y + b.h };
    if (dd.x >= x && dd.x < x + d.w && dd.y >= y && dd.y < y + d.h) return `Blocks the ${BTYPES[b.t].name} door`;
  }
  return null;
}
function placeBuilding(h, t, x, y, free) {
  const err = canPlace(h, t, x, y);
  if (err) return err;
  const d = BTYPES[t];
  if (!free) {
    if (G.money < d.price) return 'Not enough money';
    G.money -= d.price;
    spendLog(h, 'build', d.price);
  }
  const b = { id: G.nextId++, t, hs: h.id, x, y, w: d.w, h: d.h };
  G.blds.push(b);
  rebuildOcc();
  // nudge any machine that now sits inside it
  G.vehicles.forEach(v => {
    if (!v.transit && bAt(v.x, v.y) === b) {
      const s = parkSpot(h, v);
      v.x = s.x;
      v.y = s.y;
    }
  });
  G.hs.forEach(q => (q._plan = 0));
  return null;
}
// keyboard / automatic placement: nearest free spot to the yard centre, preferring
// spots that leave a lane around the building so machines can still get through
function laneClear(x, y, d) {
  for (let yy = y - 1; yy <= y + d.h; yy++)
    for (let xx = x - 1; xx <= x + d.w; xx++) {
      if (xx >= x && xx < x + d.w && yy >= y && yy < y + d.h) continue;
      if (inB(xx, yy) && bocc[xx + yy * MW]) return false;
    }
  return true;
}
function autoPlace(h, t) {
  const d = BTYPES[t],
    c = yardCenter(h);
  let best = null,
    bd = 1e9;
  for (let y = h.y0; y <= h.y1; y++)
    for (let x = h.x0; x <= h.x1; x++) {
      if (G.tiles[x + y * MW] !== T.YARD) continue;
      if (canPlace(h, t, x, y)) continue;
      const dd = Math.hypot(x + d.w / 2 - c.x, y + d.h / 2 - c.y) + (laneClear(x, y, d) ? 0 : 50);
      if (dd < bd) ((bd = dd), (best = { x, y }));
    }
  if (!best) return 'No room in the yard. Pave more yard in build mode.';
  return placeBuilding(h, t, best.x, best.y);
}
function demolish(b) {
  const d = BTYPES[b.t];
  if (b.t === 'house' && bldsOf(G.hs[b.hs], dd => dd === BTYPES.house).length <= 1 && G.hs[b.hs].head != null)
    return 'A family lives here';
  G.money += Math.round(d.price * 0.5);
  G.blds = G.blds.filter(x => x !== b);
  rebuildOcc();
  const h = G.hs[b.hs];
  // storage that no longer fits is sold off cheap
  const over = grainUsed(h) - grainCap(h);
  if (over > 0) {
    [3, 2, 1].forEach(c => {
      const k = Math.min(h.store[c], over);
      h.store[c] -= k;
      G.money += k * cropPrice(c) * 0.7;
    });
  }
  return null;
}
const PAVE_FROM = [T.GRASS, T.SOIL, T.STUBBLE, T.TILLED, T.ROUGH, T.PASTURE, T.GRAZED];
function canPave(h, x, y) {
  if (!inB(x, y)) return false;
  const i = x + y * MW;
  if (G.parcel[i] !== h.id || !PAVE_FROM.includes(G.tiles[i])) return false;
  return [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ].some(
    ([dx, dy]) =>
      inB(x + dx, y + dy) && G.tiles[x + dx + (y + dy) * MW] === T.YARD && G.parcel[x + dx + (y + dy) * MW] === h.id,
  );
}
function pave(h, x, y) {
  if (!canPave(h, x, y) || G.money < ECON.paveTile) return false;
  G.money -= ECON.paveTile;
  spendLog(h, 'build', ECON.paveTile);
  const i = x + y * MW;
  G.tiles[i] = T.YARD;
  G.crop[i] = 0;
  G.fx[i] = 0;
  h._yc = null;
  return true;
}

// Default layout for a 12×8 yard (also used to convert old saves).
const DEFAULT_SLOTS = { house: [0, 0], shedS: [3, 0], shopS: [7, 0], binS: [10, 0], barnS: [0, 4] };
function seedBuildings(h, types) {
  types.forEach(t => {
    const s = DEFAULT_SLOTS[t];
    if (s && !canPlace(h, t, h.yx + s[0], h.yy + s[1])) placeBuilding(h, t, h.yx + s[0], h.yy + s[1], true);
    else autoPlaceFree(h, t);
  });
}
function autoPlaceFree(h, t) {
  const m = G.money;
  G.money = 1e12;
  autoPlace(h, t);
  G.money = m;
}

// ---- parking ----
function parkSpot(h, v) {
  const claimed = G.hs.flatMap(q =>
    (q.crew || []).filter(c => c.state === 'park' && c.park && c.vid !== v?.id).map(c => c.park),
  );
  const doors = bldsOf(h).map(doorOf);
  const anchor = shedDoor(h);
  let best = null,
    bd = 1e9;
  for (const i of yardTiles(h)) {
    if (bocc[i]) continue;
    const x = (i % MW) + 0.5,
      y = ((i / MW) | 0) + 0.5;
    // leave an apron in front of every door free, so machines can get in and out to swap tools
    if (doors.some(d => Math.abs(d.x - x) < 2.2 && y > d.y - 1.2 && y < d.y + 2.6)) continue;
    // keep a clear ring so machines don't touch buildings
    if (isSolid(x - 1, y) || isSolid(x + 1, y) || isSolid(x, y - 1)) continue;
    if (G.vehicles.some(o => o !== v && !o.transit && Math.hypot(o.x - x, o.y - y) < 1.5)) continue;
    if (claimed.some(q => Math.hypot(q.x - x, q.y - y) < 1.2)) continue;
    const dd = Math.hypot(x - anchor.x, y - anchor.y);
    if (dd < bd) ((bd = dd), (best = { x, y }));
  }
  return best || yardCenter(h);
}
// machines sheltered at a homestead this winter: the ones parked closest to its sheds
function shelteredSet() {
  const safe = new Set();
  G.hs.forEach(h => {
    if (!h.owned) return;
    let cap = shelterCap(h);
    if (!cap) return;
    const a = shedDoor(h);
    G.vehicles
      .filter(v => !v.transit && hsAtYard(v.x, v.y) === h)
      .sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))
      .slice(0, cap)
      .forEach(v => safe.add(v.id));
  });
  return safe;
}

// ---- per-homestead money log (for the property P&L) ----
// every cost goes into the farm-wide cash flow (G.flow) as well as the homestead's own P&L
function spendLog(h, cat, amt) {
  flowLog('out', cat, amt);
  if (!h) return;
  h.cost = h.cost || {};
  h.cost[cat] = (h.cost[cat] || 0) + amt;
}
