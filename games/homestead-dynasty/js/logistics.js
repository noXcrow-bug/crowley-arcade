// Homestead Dynasty · logistics.js
// Physical goods: combine tanks, grain carts, skidders, trucks on haul routes, lowboy moves,
// the town's buyers, and what the player can load and unload by hand.
'use strict';

const LOAD_RATE = 30; // units per game second at a bin or landing
const DUMP_RATE = 80; // units per game second out of a tank or cart
const XFER_RATE = 70; // combine → cart, on the go

const buyerById = id => BUYERS.find(b => b.id === id);
const routeName = r => (typeof r.to === 'string' ? buyerById(r.to)?.name : G.hs[r.to]?.name) || '?';
const cargoFor = g => (GOODS[g].crop ? 'grain' : g === 'logs' || g === 'lumber' ? 'logs' : null);
const cartCap = v => {
  const m = implOf(v);
  return m && IMPL[m.type].job === 'cart' ? IMPL[m.type].cap : 0;
};
const holdCap = v => tankCap(v) || cartCap(v);
const loaderAt = h =>
  G.vehicles.some(v => VEH[v.type].cls === 'loader' && !v.transit && v.driver === null && hsAtYard(v.x, v.y) === h);
function loadDoor(h, g, from) {
  if (GOODS[g].crop) return binDoor(h, from) || yardCenter(h);
  if (g === 'lumber') return nearestDoor(h, d => d === BTYPES.sawmill, from) || landingDoor(h, from);
  return landingDoor(h, from);
}
function routeDest(r) {
  if (typeof r.to === 'string') {
    const b = buyerById(r.to);
    return b ? { x: b.dock.x, y: b.dock.y, buyer: b } : null;
  }
  const h = G.hs[r.to];
  return h && h.owned ? { ...loadDoor(h, r.good), hs: h } : null;
}
// a route is ready when there's enough to carry and the price is right
function routeReady(r) {
  if (!r.on) return false;
  const h = G.hs[r.from];
  if (!h || !h.owned || !routeDest(r)) return false;
  const avail = stock(h, r.good) - (r.keep || 0);
  if (avail < 20) return false;
  if (typeof r.to === 'string' && G.market && (r.minPct || 0) > 0) {
    const g = GOODS[r.good],
      mult = g.crop
        ? G.market[g.crop ? CROPS[g.crop].key : r.good]
        : r.good === 'logs'
          ? G.market.timber
          : G.market.lumber || 1;
    if (mult * 100 < r.minPct) return false;
  }
  if (typeof r.to === 'number' && stockFree(G.hs[r.to], r.good) < 20) return false;
  return !hsCrews().some(c => c.job === 'haul' && c.route === r.id && c.state === 'sp');
}
const hsCrews = () => G.hs.flatMap(h => h.crew || []);

function specialCounts(h) {
  const harvesting = (h.crew || []).filter(
    c =>
      (c.job === 'hgrain' || c.job === 'hcorn') && c.vid && ['work', 'toWork', 'waitCart', 'unload'].includes(c.state),
  ).length;
  const playerCombines = activePl().filter(p => {
    const v = p.veh && vehById(p.veh);
    return v && tankCap(v) && belongs(v, h);
  }).length;
  return {
    cart: (harvesting + playerCombines) * 40,
    haul: (G.routes || []).filter(r => r.from === h.id && routeReady(r)).length * 40,
    lowboy: (G.shipQ || []).filter(q => q.by === h.id && !q.taken).length * 40,
  };
}
function comboSpecial(h, job, c) {
  const free = v => v.driver === null && !v.transit && orderAllows(v, h, job) && (c.vid === v.id || (!v.ai && belongs(v, h)));
  if (job === 'skid') {
    const v = G.vehicles
      .filter(v => free(v) && VEH[v.type].cls === 'skidder')
      .sort((a, b) => VEH[b.type].cap - VEH[a.type].cap)[0];
    return v ? { v, m: null, swap: false } : null;
  }
  if (job === 'haul') {
    for (const r of (G.routes || []).filter(r => r.from === h.id && routeReady(r))) {
      const v = G.vehicles
        .filter(v => free(v) && VEH[v.type].cargo === cargoFor(r.good))
        .sort((a, b) => VEH[b.type].cap - VEH[a.type].cap)[0];
      if (v) return { v, m: null, swap: false, route: r.id };
    }
    return null;
  }
  if (job === 'lowboy') {
    const q = (G.shipQ || []).find(q => q.by === h.id && !q.taken);
    const v = q && G.vehicles.find(v => free(v) && VEH[v.type].cargo === 'machine');
    return v ? { v, m: null, swap: false, ship: q.id } : null;
  }
  return null;
}

// ---- combines: what to do when the tank is full ----
function combineFull(h, c, v) {
  const cartComing = (h.crew || []).some(
    o => o.job === 'cart' && o.vid && o.sp && (o.sp.target === v.id || o.sp.phase === 'seek'),
  );
  c.state = cartComing ? 'waitCart' : 'unload';
  c.waitT = 0;
  c.path = null;
}
function combineUnload(h, c, v, gdt) {
  const cap = tankCap(v);
  if (c.state === 'waitCart') {
    c.waitT += gdt;
    v.raised = true;
    if (tankLoad(v) < cap * 0.5) {
      c.state = 'toWork';
      c.tgt = null;
    } else if (c.waitT > 20) c.state = 'unload';
    return;
  }
  const d = binDoor(h, v) || yardCenter(h);
  const r = travel(c, v, d.x, d.y, VEH[v.type].speed * 0.85 * gdt, true);
  if (r === true || r === 'fail') {
    dumpInto(h, v, gdt);
    if (tankLoad(v) <= 0.01) {
      c.state = 'toWork';
      c.tgt = null;
      c.path = null;
    }
  }
}
function dumpInto(h, v, dt) {
  if (!v.load || v.load.n <= 0) return 0;
  const k = Math.min(v.load.n, DUMP_RATE * dt);
  putStock(h, CROPS[v.load.c].key, k);
  v.load.n -= k;
  if (v.load.n <= 0.01) v.load = null;
  return k;
}
function xfer(from, to, dt) {
  if (!from.load || from.load.n <= 0) return 0;
  if (to.load && to.load.n > 0.01 && to.load.c !== from.load.c) return 0;
  const room = holdCap(to) - tankLoad(to),
    k = Math.min(room, from.load.n, XFER_RATE * dt);
  if (k <= 0) return 0;
  to.load = { c: from.load.c, n: tankLoad(to) + k, src: from.load.src };
  from.load.n -= k;
  if (from.load.n <= 0.01) from.load = null;
  return k;
}

// ---- special crew jobs ----
function updateSpecial(h, c, v, gdt) {
  c.sp = c.sp || { phase: 'start' };
  const S = c.sp,
    tr = VEH[v.type].speed * 0.85 * gdt * brandOf(v).speed;
  v.raised = true;
  const done = () => {
    c.sp = null;
    c.route = null;
    c.ship = null;
    goHome(h, c);
    h._plan = 0;
  };
  // a leftover special job on the wrong machine (after a stray pickup or a swap): drop it
  const fits = {
    cart: cartCap(v) > 0,
    skid: VEH[v.type].cls === 'skidder',
    haul: !!VEH[v.type].cargo && VEH[v.type].cargo !== 'machine',
    lowboy: VEH[v.type].cargo === 'machine',
  };
  if (!fits[c.job]) return done();
  if (c.job === 'cart') {
    const cap = cartCap(v);
    if (!cap) return done();
    if (S.phase === 'start') S.phase = 'seek';
    if (S.phase === 'seek') {
      S.busy = tankLoad(v) > 0;
      const targeted = new Set(
        hsCrews()
          .filter(o => o !== c && o.sp && o.sp.target)
          .map(o => o.sp.target),
      );
      const comb = G.vehicles
        .filter(
          o => tankCap(o) && !o.transit && belongs(o, h) && !targeted.has(o.id) && tankLoad(o) >= tankCap(o) * 0.35,
        )
        .filter(o => !v.load || !o.load || o.load.c === v.load.c)
        .sort((a, b) => tankLoad(b) / tankCap(b) - tankLoad(a) / tankCap(a))[0];
      if (comb && tankLoad(v) < cap * 0.9) {
        S.target = comb.id;
        S.phase = 'go';
        S.t = 0;
        c.path = null;
      } else if (tankLoad(v) > cap * 0.6 || (tankLoad(v) > 0 && !specialCounts(h).cart)) {
        S.phase = 'dump';
        c.path = null;
      } else if (!specialCounts(h).cart) return done();
      else {
        // nothing full yet: tag along a few tiles behind the busiest combine, ready to catch it
        const near = G.vehicles
          .filter(o => tankCap(o) && !o.transit && belongs(o, h))
          .sort((a, b) => tankLoad(b) - tankLoad(a))[0];
        if (near) {
          const bx = near.x - Math.cos(near.a) * 4 + Math.cos(near.a - Math.PI / 2) * 2,
            by = near.y - Math.sin(near.a) * 4 + Math.sin(near.a - Math.PI / 2) * 2;
          S.t = (S.t || 0) - gdt;
          if (S.t <= 0 || S.tx == null) ((S.tx = bx), (S.ty = by), (S.t = 2), (c.path = null));
          if (Math.hypot(v.x - S.tx, v.y - S.ty) > 1.5 && !isSolid(S.tx, S.ty)) travel(c, v, S.tx, S.ty, tr, true);
        }
      }
      return;
    }
    if (S.phase === 'go') {
      S.busy = true;
      const o = vehById(S.target);
      if (!o || o.transit || tankLoad(o) <= 0.01) {
        S.target = null;
        S.phase = 'seek';
        return;
      }
      // ride alongside the combine's unloading auger (left side)
      const sx = o.x + Math.cos(o.a - Math.PI / 2) * 1.7,
        sy = o.y + Math.sin(o.a - Math.PI / 2) * 1.7;
      const dist = Math.hypot(v.x - o.x, v.y - o.y);
      if (dist > 4) {
        S.t -= gdt;
        if (S.t <= 0 || !S.tx) ((S.tx = sx), (S.ty = sy), (S.t = 1.5), (c.path = null));
        travel(c, v, S.tx, S.ty, tr, true);
      } else driveVeh(v, sx, sy, Math.max(tr, 0.01), 1);
      if (dist < 2.6) xfer(o, v, gdt);
      if (tankLoad(v) >= cap - 0.5 || tankLoad(o) <= 0.01) {
        S.target = null;
        S.phase = tankLoad(v) >= cap * 0.85 ? 'dump' : 'seek';
        c.path = null;
      }
      return;
    }
    if (S.phase === 'dump') {
      S.busy = true;
      const d = binDoor(h, v) || yardCenter(h);
      const r = travel(c, v, d.x, d.y, tr, true);
      if (r === true || r === 'fail') {
        dumpInto(h, v, gdt);
        if (tankLoad(v) <= 0.01) ((S.phase = 'seek'), (c.path = null));
      }
      return;
    }
  }
  if (c.job === 'skid') {
    const cap = VEH[v.type].cap;
    v.logs = v.logs || 0;
    if (S.phase === 'start') S.phase = 'seek';
    if (S.phase === 'seek') {
      if (v.logs >= cap) {
        S.phase = 'drop';
        c.path = null;
        return;
      }
      if (!S.tile || !(G.fx[S.tile] & FX.LOGS)) {
        let best = -1,
          bd = 1e9;
        const claimed = new Set(
          hsCrews()
            .filter(o => o !== c && o.sp && o.sp.tile)
            .map(o => o.sp.tile),
        );
        for (let y = h.y0; y <= h.y1; y++)
          for (let x = h.x0; x <= h.x1; x++) {
            const i = x + y * MW;
            if (G.parcel[i] !== h.id || !(G.fx[i] & FX.LOGS) || claimed.has(i) || (c.skip && c.skip.has(i))) continue;
            const d = Math.abs(x + 0.5 - v.x) + Math.abs(y + 0.5 - v.y);
            if (d < bd) ((bd = d), (best = i));
          }
        if (best < 0) {
          if (v.logs > 0) ((S.phase = 'drop'), (c.path = null));
          else done();
          return;
        }
        S.tile = best;
        c.path = null;
      }
      S.busy = true;
      const tx = (S.tile % MW) + 0.5,
        ty = ((S.tile / MW) | 0) + 0.5;
      const r = travel(c, v, tx, ty, tr * 0.8, true);
      if (r === 'fail') {
        c.skip = c.skip || new Set();
        c.skip.add(S.tile);
        S.tile = null;
        return;
      }
      if (r === true || Math.hypot(v.x - tx, v.y - ty) < 0.6) {
        // grapple every log within reach
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const X = Math.floor(tx) + dx,
              Y = Math.floor(ty) + dy;
            if (!inB(X, Y) || v.logs >= cap) continue;
            const i = X + Y * MW;
            if (G.parcel[i] === h.id && G.fx[i] & FX.LOGS) {
              G.fx[i] &= ~FX.LOGS;
              v.logs++;
            }
          }
        S.tile = null;
        v.cond = Math.max(5, v.cond - 0.05 * brandOf(v).wear);
      }
      return;
    }
    if (S.phase === 'drop') {
      const d = landingDoor(h, v);
      const r = travel(c, v, d.x, d.y, tr, true);
      if (r === true || r === 'fail') {
        putStock(h, 'logs', v.logs);
        v.logs = 0;
        S.phase = 'seek';
        c.path = null;
        const f = VEH[v.type].hp * 0.05 * fuelMult(h) * fuelWear(v);
        v.lastUsed = G.day;
        G.money -= f;
        spendLog(h, 'fuel', f);
      }
      return;
    }
  }
  if (c.job === 'haul') {
    const r = (G.routes || []).find(q => q.id === c.route);
    if (!r && S.phase !== 'toDest' && S.phase !== 'unload') return done();
    const cap = VEH[v.type].cap;
    if (S.phase === 'start') ((S.phase = 'toLoad'), (S.good = r.good), (c.path = null));
    S.busy = true;
    const g = S.good;
    if (S.phase === 'toLoad') {
      const d = loadDoor(h, g, v);
      const res = travel(c, v, d.x, d.y, tr, true);
      if (res === true || res === 'fail') S.phase = 'load';
      return;
    }
    if (S.phase === 'load') {
      const want = cap - (v.cargoN || 0),
        avail = stock(h, g) - ((r && r.keep) || 0),
        k = Math.min(want, avail, LOAD_RATE * gdt * (loaderAt(h) ? 2 : 1));
      if (k > 0) {
        takeStock(h, g, k);
        v.cargoN = (v.cargoN || 0) + k;
        v.cargo = g;
        v.cargoSrc = h.id;
      }
      if (v.cargoN >= cap - 0.5 || avail - k <= 0.5) {
        if (!v.cargoN) return done();
        S.phase = 'toDest';
        S.dest = routeDest(r);
        c.path = null;
      }
      return;
    }
    if (S.phase === 'toDest') {
      const d = S.dest;
      if (!d) return done();
      const res = travel(c, v, d.x, d.y, tr * 1.1, true);
      if (res === true || res === 'fail') S.phase = 'unload';
      return;
    }
    if (S.phase === 'unload') {
      const d = S.dest,
        k = Math.min(v.cargoN || 0, DUMP_RATE * gdt);
      if (k > 0) {
        if (d.buyer) sellGood(G.hs[v.cargoSrc ?? h.id], g, k, 1);
        else putStock(d.hs, g, k, true);
        v.cargoN -= k;
      }
      if (!v.cargoN || v.cargoN <= 0.01) {
        v.cargoN = 0;
        v.cargo = null;
        const f = VEH[v.type].hp * 0.08 * fuelMult(h) * fuelWear(v);
        v.lastUsed = G.day;
        v.cond = Math.max(5, v.cond - 0.4 * brandOf(v).wear);
        G.money -= f;
        spendLog(h, 'fuel', f);
        if (d.buyer) toast(`${vName(v)} delivered ${GOODS[g].name.toLowerCase()} to ${d.buyer.name}.`);
        return done();
      }
      return;
    }
  }
  if (c.job === 'lowboy') {
    const q = (G.shipQ || []).find(x => x.id === c.ship);
    if (!q) return done();
    const m = vehById(q.vid);
    if (!m) {
      G.shipQ = G.shipQ.filter(x => x !== q);
      return done();
    }
    q.taken = true;
    S.busy = true;
    if (S.phase === 'start') ((S.phase = 'toMachine'), (c.path = null));
    if (S.phase === 'toMachine') {
      if (m.driver !== null || (m.ai && m.ai.key !== 'lowboy:' + c.key)) {
        if (m.ai && m.ai.key !== 'lowboy:' + c.key) return; // wait for it to finish its job
        q.taken = false;
        return done();
      }
      m.ai = { h: h.id, key: 'lowboy:' + c.key };
      const res = travel(c, v, m.x, m.y + 0.01, tr, true);
      if (res === true || res === 'fail' || Math.hypot(v.x - m.x, v.y - m.y) < 2.6) {
        m.transit = { carried: v.id };
        S.phase = 'toDest';
        c.path = null;
      }
      return;
    }
    if (S.phase === 'toDest') {
      const dh = G.hs[q.to],
        d = yardCenter(dh);
      const res = travel(c, v, d.x, d.y, tr, true);
      if (res === true || res === 'fail') {
        delete m.transit;
        const s = parkSpot(dh, m);
        m.x = s.x;
        m.y = s.y;
        m.a = -Math.PI / 2;
        m.ai = null;
        m.ship = false;
        m.left = G.day;
        m.home = dh.id;
        G.shipQ = G.shipQ.filter(x => x !== q);
        toast(`${vName(m)} delivered to ${dh.name} on your own lowboy.`);
        return done();
      }
      return;
    }
  }
}

// ---- shipping by your own lowboy ----
function lowboysAt(h) {
  return G.vehicles.filter(v => VEH[v.type].cargo === 'machine' && !v.transit && belongs(v, h));
}
function queueLowboy(m, to) {
  const owner = G.hs.find(h => h.owned && lowboysAt(h).length) || null;
  if (!owner) return toast('Buy a Lowboy Semi to move machines yourself.');
  G.shipQ = G.shipQ || [];
  if (G.shipQ.some(q => q.vid === m.id)) return toast('That machine is already waiting for the lowboy.');
  G.shipQ.push({ id: G.nextId++, vid: m.id, to, by: owner.id });
  m.ship = true; // workers finish up and park it for pickup
  owner._plan = 0;
  toast(`${vName(m)} is booked on your lowboy to ${G.hs[to].name}. A worker from ${owner.name} will drive it.`);
}

// ---- the player hauling by hand ----
// Space with a truck, cart, combine or lowboy does the obvious thing where you are.
function playerAction(p, v) {
  const d = VEH[v.type],
    h = hsAtYard(v.x, v.y),
    own = h && h.owned;
  if (d.cargo === 'machine') {
    const carried = G.vehicles.find(m => m.transit && m.transit.carried === v.id);
    if (carried) {
      const bx = v.x - Math.cos(v.a) * 3,
        by = v.y - Math.sin(v.a) * 3;
      if (isSolid(bx, by)) return (toast('No room behind the trailer to unload.'), true);
      delete carried.transit;
      carried.x = bx;
      carried.y = by;
      carried.a = v.a;
      carried.left = G.day;
      if (own) carried.home = h.id;
      toast(`Unloaded the ${vName(carried)}.`);
      return true;
    }
    const m = G.vehicles.filter(
      o =>
        o !== v &&
        !o.transit &&
        o.driver === null &&
        !o.ai &&
        VEH[o.type].cargo !== 'machine' &&
        Math.hypot(o.x - v.x, o.y - v.y) < 3.2,
    )[0];
    if (m) {
      m.transit = { carried: v.id };
      toast(`Loaded the ${vName(m)}. Press again where you want it unloaded.`);
    } else toast('Back up to a parked machine to load it.');
    return true;
  }
  if (d.cargo) {
    const buyer = BUYERS.find(b => Math.hypot(b.dock.x - v.x, b.dock.y - v.y) < 3.5);
    if (buyer && v.cargoN > 0) {
      if (!buyer.buys.includes(v.cargo))
        return (toast(`${buyer.name} doesn't buy ${GOODS[v.cargo].name.toLowerCase()}.`), true);
      const val = sellGood(G.hs[v.cargoSrc ?? 0], v.cargo, v.cargoN, 1);
      toast(
        `Sold ${Math.round(v.cargoN)} ${GOODS[v.cargo].unit} of ${GOODS[v.cargo].name.toLowerCase()} for ${fmt(val)}.`,
      );
      v.cargoN = 0;
      v.cargo = null;
      return true;
    }
    if (own) {
      if (v.cargoN > 0 && v.cargoSrc !== h.id) {
        const k = putStock(h, v.cargo, v.cargoN);
        toast(`Unloaded ${Math.round(k)} ${GOODS[v.cargo].unit} into ${h.name}.`);
        v.cargoN = 0;
        v.cargo = null;
        return true;
      }
      const goods = Object.keys(GOODS).filter(
        g => cargoFor(g) === d.cargo && (!v.cargo || v.cargo === g) && stock(h, g) >= 1,
      );
      goods.sort((a, b) => stock(h, b) * goodPrice(b) - stock(h, a) * goodPrice(a));
      const g = goods[0];
      if (!g) return (toast(`Nothing here for a ${d.name} to load.`), true);
      const k = takeStock(h, g, d.cap - (v.cargoN || 0));
      v.cargo = g;
      v.cargoN = (v.cargoN || 0) + k;
      v.cargoSrc = h.id;
      toast(
        `Loaded ${Math.round(k)} ${GOODS[g].unit} of ${GOODS[g].name.toLowerCase()}. Drive to ${BUYERS.filter(b =>
          b.buys.includes(g),
        )
          .map(b => b.name)
          .join(' or ')} in town (east) and press again.`,
      );
      return true;
    }
    toast(
      v.cargoN
        ? 'Drive to a buyer in town (east edge) and press again to sell.'
        : 'Drive into one of your yards and press again to load.',
    );
    return true;
  }
  return false;
}
// automatic: combines and carts unload when near bins or each other
function playerAuto(p, v, dt) {
  const h = hsAtYard(v.x, v.y);
  if (holdCap(v) && v.load && h && h.owned && grainCap(h)) {
    const near = binDoor(h, v);
    if (near && Math.hypot(near.x - v.x, near.y - v.y) < 3) dumpInto(h, v, dt);
  }
  if (tankCap(v) && v.load) {
    const cart = G.vehicles.find(o => o !== v && cartCap(o) && Math.hypot(o.x - v.x, o.y - v.y) < 2.8);
    if (cart) xfer(v, cart, dt);
  }
  if (cartCap(v)) {
    const comb = G.vehicles.find(o => o !== v && tankCap(o) && o.load && Math.hypot(o.x - v.x, o.y - v.y) < 2.8);
    if (comb) xfer(comb, v, dt);
  }
  if (VEH[v.type].cls === 'skidder') {
    const cap = VEH[v.type].cap;
    v.logs = v.logs || 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const X = Math.floor(v.x) + dx,
          Y = Math.floor(v.y) + dy;
        if (!inB(X, Y) || v.logs >= cap) continue;
        const i = X + Y * MW,
          hh = G.parcel[i] >= 0 ? G.hs[G.parcel[i]] : null;
        if (hh && hh.owned && G.fx[i] & FX.LOGS) ((G.fx[i] &= ~FX.LOGS), v.logs++);
      }
    if (v.logs && h && h.owned) {
      const d = landingDoor(h, v);
      if (Math.hypot(d.x - v.x, d.y - v.y) < 3.2) {
        putStock(h, 'logs', v.logs);
        toast(`Dropped ${v.logs} logs at ${h.name}.`);
        v.logs = 0;
      }
    }
  }
  if (tankCap(v) && tankLoad(v) >= tankCap(v) - 1 && !p._fullMsg) {
    p._fullMsg = true;
    toast('Tank full. Unload beside a grain cart or at your grain bins.');
  }
  if (!v.load) p._fullMsg = false;
}

// ---- daily: logs, sawmills, hay ----
// A truck with nothing to do shouldn't let a full bin sit there. When a homestead has stock and
// a truck that can carry it, but no route for that good, add a default route to the town buyer.
// The player can edit or delete it in Logistics; a deleted one isn't re-added (G.noAuto).
function autoRoutes() {
  G.routes = G.routes || [];
  G.noAuto = G.noAuto || [];
  G.hs.forEach(h => {
    if (!h.owned) return;
    ['wheat', 'canola', 'corn', 'logs', 'lumber'].forEach(g => {
      if (stock(h, g) < 20) return;
      if (G.routes.some(r => r.from === h.id && r.good === g)) return;
      if (G.noAuto.includes(h.id + ':' + g)) return;
      const hasTruck = G.vehicles.some(v => VEH[v.type].cargo === cargoFor(g) && !v.ai && belongs(v, h));
      if (!hasTruck) return;
      G.routes.push({ id: G.nextId++, from: h.id, good: g, to: cargoFor(g) === 'grain' ? 'elev' : 'mill', keep: 0, minPct: 0, on: true, auto: true });
      toast(`${h.name}: your truck will now haul ${GOODS[g].name.toLowerCase()} to ${routeName(G.routes[G.routes.length - 1])}. Change it in Ledger → Logistics.`, '#9fe0a8');
    });
  });
}
function logisticsDay(sn) {
  autoRoutes();
  G.hs.forEach(h => {
    if (!h.owned) return;
    const skidders = G.vehicles.some(v => VEH[v.type].cls === 'skidder' && belongs(v, h));
    // a log contractor picks up from the landing pile at the base (only what's been hauled in),
    // unless a truck route already handles logs from here
    const routed = (G.routes || []).some(r => r.from === h.id && r.good === 'logs' && r.on);
    if (h.autoLogs !== false && !routed && !hasSawmill(h) && (h.logs || 0) >= 1) {
      const n = Math.floor(h.logs);
      h.logs -= n;
      sellGood(h, 'logs', n, ECON.contractLogs);
    }
    if (hasSawmill(h) && h.logs > 0) {
      const k = Math.min(25, h.logs);
      h.logs -= k;
      h.lumber = (h.lumber || 0) + k;
    }
  });
}

// ---- where things are backing up ----
function bottlenecks() {
  const out = [];
  G.hs.forEach(h => {
    if (!h.owned) return;
    const cap = grainCap(h),
      used = grainUsed(h);
    if (cap && used / cap > 0.9)
      out.push([h, `Grain bins ${Math.round((used / cap) * 100)}% full. Haul some out or add bins.`]);
    if (!cap && (h.crew || []).some(c => c.job === 'hgrain' || c.job === 'hcorn'))
      out.push([h, 'No grain bins: every load sells at the 85% harvest-glut price.']);
    const waiting = (h.crew || []).filter(c => c.state === 'waitCart' || c.state === 'unload').length;
    if (waiting)
      out.push([h, `${waiting} combine${waiting > 1 ? 's' : ''} stopped to unload. A grain cart keeps them cutting.`]);
    if ((h.logs || 0) > logCap(h) * 0.9)
      out.push([h, 'Log landing nearly full. Haul logs to the sawmill or build a Sawmill.']);
    if (h._hayShort) out.push([h, 'Ran out of hay: buying feed for the herd. Mow and bale more in summer.']);
    if (h._grainShort) out.push([h, 'Pigs and hens ran out of grain in the bins: buying feed. Keep some corn or wheat in storage.']);
    const ready = (G.routes || []).filter(r => r.from === h.id && routeReady(r));
    if (ready.length && !G.vehicles.some(v => VEH[v.type].cargo && VEH[v.type].cargo !== 'machine' && belongs(v, h)))
      out.push([h, 'A haul route is ready but no matching truck is parked here.']);
    const fieldLogs = (() => {
      let n = 0;
      for (let y = h.y0; y <= h.y1; y++)
        for (let x = h.x0; x <= h.x1; x++) if (G.fx[x + y * MW] & FX.LOGS && G.parcel[x + y * MW] === h.id) n++;
      return n;
    })();
    if (fieldLogs > 30) out.push([h, `${fieldLogs} felled logs waiting in the bush for a skidder.`]);
    if (h.hired > hiredCap(h))
      out.push([h, `Too many hired hands for the housing (${hiredCap(h)} max). Build a Bunkhouse.`]);
  });
  return out;
}
