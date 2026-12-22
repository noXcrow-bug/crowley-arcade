// Homestead Dynasty · world.js
// Map generation and starting a new game (people, machines, homesteads).
'use strict';
function genMap() {
  const S = Math.floor(Math.random() * 9999);
  G.seed = S;
  for (let y = 0; y < MH; y++)
    for (let x = 0; x < MW; x++) {
      const i = x + y * MW;
      G.tiles[i] = fbm(x, y, S) > 0.62 ? T.FOREST : T.GRASS;
    }
  PARCELS.forEach((P, pi) => {
    for (let y = P.y0; y <= P.y1; y++)
      for (let x = P.x0; x <= P.x1; x++) {
        const i = x + y * MW,
          f = fbm(x, y, S + pi * 31);
        G.parcel[i] = pi;
        let t = T.GRASS;
        if (pi === 0) {
          if (x < 22) t = f > 0.42 ? T.FOREST : f < 0.28 ? T.ROUGH : T.GRASS;
          else t = f > 0.66 ? T.FOREST : T.GRASS;
          if (x >= 24 && x <= 44 && y >= 5 && y <= 20) {
            t = T.PLANTED;
            G.crop[i] = 1;
            G.growth[i] = 5;
          } else if (x >= 24 && x <= 44 && y >= 23 && y <= 34) t = T.STUBBLE;
          if (Math.hypot(x - 12, y - 30) < 3.3) t = T.WATER;
        } else if (pi === 1) {
          t = f > 0.3 ? T.FOREST : T.GRASS;
          if (Math.hypot(x - 95, y - 20) < 2.8) t = T.WATER;
        } else if (pi === 2) {
          t = f < 0.58 ? T.ROUGH : f > 0.72 ? T.FOREST : T.GRASS;
        } else if (pi === 3) {
          t = f > 0.68 ? T.FOREST : T.GRASS;
          if (x >= 63 && x <= 80 && y >= 60 && y <= 92) t = T.STUBBLE;
          if (Math.abs(x - (88 + 5 * Math.sin(y / 7))) < 1.4) t = y === 73 || y === 74 ? T.ROAD : T.WATER;
        } else {
          t = f > 0.66 ? T.FOREST : f < 0.2 ? T.ROUGH : T.GRASS;
          if (x >= 121 && x <= 152 && y >= 8 && y <= 34) t = T.STUBBLE;
          if (x >= 121 && x <= 152 && y >= 58 && y <= 88 && f < 0.62) t = T.STUBBLE;
        }
        G.tiles[i] = t;
      }
    for (let y = P.yy; y < P.yy + YH; y++)
      for (let x = P.yx; x < P.yx + YW; x++) {
        G.tiles[x + y * MW] = T.YARD;
        G.crop[x + y * MW] = 0;
      }
  });
  for (let x = 0; x < MW; x++)
    for (const y of [48, 49]) {
      G.tiles[x + y * MW] = T.ROAD;
      G.parcel[x + y * MW] = -1;
    }
  for (let y = 0; y < MH; y++)
    for (const x of [57, 58, 113, 114, 159, 160]) {
      G.tiles[x + y * MW] = T.ROAD;
      G.parcel[x + y * MW] = -1;
    }
}

// The town on the east edge: buyers sit on paved lots that join the main road.
function genTown() {
  for (let y = 0; y < MH; y++)
    for (let x = TOWN.x0; x < MW; x++) {
      const i = x + y * MW;
      if (G.tiles[i] !== T.ROAD) G.tiles[i] = fbm(x, y, G.seed + 77) > 0.6 ? T.FOREST : T.GRASS;
      G.parcel[i] = -1;
    }
  for (const b of BUYERS) {
    for (let y = b.y - 2; y <= b.y + b.h + 2; y++)
      for (let x = b.x - 2; x <= b.x + b.w + 1; x++)
        if (inB(x, y) && G.tiles[x + y * MW] !== T.ROAD) G.tiles[x + y * MW] = T.TOWN;
    // a lane from the lot to the main road
    const lx = Math.floor(b.dock.x);
    const [ya, yb] = b.y > 49 ? [50, b.y] : [b.y + b.h, 47];
    for (let y = Math.min(ya, yb); y <= Math.max(ya, yb); y++)
      for (const x of [lx - 1, lx, lx + 1]) if (G.tiles[x + y * MW] !== T.ROAD) G.tiles[x + y * MW] = T.TOWN;
    G.blds.push({ id: G.nextId++, t: 'buyer', buyer: b.id, hs: -1, x: b.x, y: b.y, w: b.w, h: b.h });
  }
}
function mkPerson(o) {
  const sk = {};
  SKILLS.forEach(k => (sk[k] = o.skills?.[k] ?? Math.round(5 + Math.random() * 30)));
  const p = {
    id: G.nextId++,
    name: o.name,
    sex: o.sex,
    born: o.born,
    parents: o.parents || [],
    spouse: null,
    hs: o.hs ?? 0,
    skills: sk,
    alive: true,
    retired: false,
    gen: o.gen || 1,
  };
  G.people.push(p);
  return p;
}
function marry(a, b) {
  a.spouse = b.id;
  b.spouse = a.id;
}
function mkVeh(type, x, y, impl) {
  const v = { id: G.nextId++, type, x, y, a: -Math.PI / 2, impl: null, cond: 100, driver: null };
  G.vehicles.push(v);
  if (impl) {
    const m = mkImpl(impl, null);
    m.veh = v.id;
    v.impl = m.id;
  }
  return v;
}
function mkImpl(type, yard) {
  const m = { id: G.nextId++, type, yard, veh: null };
  G.impls.push(m);
  return m;
}
function newGame(family, players) {
  G = {
    v: 1,
    family,
    players,
    day: 0,
    speed: 1,
    money: 40000,
    tiles: new Uint8Array(N),
    crop: new Uint8Array(N),
    growth: new Float32Array(N),
    fx: new Uint8Array(N),
    blds: [],
    routes: [],
    shipQ: [],
    used: [],
    saveVersion: SAVE_VERSION,
    parcel: new Int8Array(N).fill(-1),
    hs: [],
    people: [],
    vehicles: [],
    impls: [],
    nextId: 1,
    market: { wheat: 1, canola: 1, corn: 1, timber: 1, lumber: 1 },
    dynasty: null,
    generation: 1,
    retirePrompted: false,
  };
  PARCELS.forEach((P, i) =>
    G.hs.push({
      id: i,
      name: P.name,
      x0: P.x0,
      y0: P.y0,
      x1: P.x1,
      y1: P.y1,
      yx: P.yx,
      yy: P.yy,
      price: P.price,
      owned: i === 0,
      head: null,
      plan: 'wheat',
      clear: i === 0,
      hired: 0,
      store: { 1: 0, 2: 0, 3: 0 },
      cows: 0,
      herd: {},
      rev: { grain: 0, corn: 0, forestry: 0, livestock: 0 },
      spec: null,
      tier: 0,
    }),
  );
  genMap();
  genTown();
  rebuildOcc();
  seedBuildings(G.hs[0], ['house', 'shedS']);
  const male = Math.random() < 0.5;
  const head = mkPerson({
    name: pick(male ? MALE : FEMALE),
    sex: male ? 'm' : 'f',
    born: 1 - 34,
    skills: { forestry: 30, tillage: 35, planting: 30, harvest: 30, livestock: 20 },
  });
  const sp = mkPerson({ name: newName(male ? 'f' : 'm'), sex: male ? 'f' : 'm', born: 1 - 32 });
  marry(head, sp);
  [11, 8, 3].forEach(a => {
    const s = Math.random() < 0.5 ? 'm' : 'f';
    mkPerson({ name: newName(s), sex: s, born: 1 - a, parents: [head.id, sp.id], gen: 2 });
  });
  G.dynasty = head.id;
  G.hs[0].head = head.id;
  const h = G.hs[0];
  for (const [t, im] of [
    ['compact', 'disc6'],
    ['oldcombine', 'head15'],
  ]) {
    const s = parkSpot(h, null);
    mkVeh(t, s.x, s.y, im).home = 0;
  }
  mkImpl('seed6', 0);
  G.pl = [
    {
      idx: 0,
      pid: head.id,
      x: houseDoor(h).x,
      y: houseDoor(h).y + 0.6,
      a: 0,
      veh: null,
      work: false,
      seed: 1,
      chain: 0,
    },
    {
      idx: 1,
      pid: sp.id,
      x: houseDoor(h).x + 0.8,
      y: houseDoor(h).y + 0.6,
      a: 0,
      veh: null,
      work: false,
      seed: 1,
      chain: 0,
    },
  ];
  refreshUsed();
  toast('Spring, Year 1. The wheat on the home field ripens in a few days. Get the combine out.');
  toast('Family labour is free; hired hands cost wages. Open the Ledger to run the family.');
}
