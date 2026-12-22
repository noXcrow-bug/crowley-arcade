// Homestead Dynasty · days.js
// Daily and yearly ticks: growth, weeds, frost, regrowth, market, upkeep, livestock, logistics.
'use strict';
function dayTick() {
  const d = doy();
  if (d === 0 && G.day >= YEAR_DAYS - 0.0001) yearTick();
  const sn = Math.floor(d / SEASON_DAYS);
  if (d === 36) {
    let lost = 0;
    for (let i = 0; i < N; i++) {
      const t = G.tiles[i];
      if (t === T.PLANTED && G.crop[i] === 4) {
        G.tiles[i] = T.PASTURE;
        G.crop[i] = 0;
      } else if (t === T.PLANTED || t === T.RIPE || t === T.SWATHED) {
        G.tiles[i] = T.STUBBLE;
        G.crop[i] = 0;
        G.fx[i] &= FX.LOGS;
        lost++;
      } else if (t === T.MOWN) G.tiles[i] = T.GRAZED;
    }
    toast(
      lost
        ? `Winter. Frost took ${lost} unharvested tiles.`
        : 'Winter. Fields are frozen: time for bush work and machine repairs.',
    );
  }
  if (d === 0) toast('Spring. Planting season is open.');
  if (d === 12) toast('Summer. Cut hay for winter if you keep cattle, sheep or goats.');
  if (d === 24) toast('Fall. Get the crops in before winter (day 36).');
  for (let i = 0; i < N; i++) {
    const t = G.tiles[i];
    if (t === T.PLANTED && sn < 3) {
      G.growth[i] += 1;
      const c = CROPS[G.crop[i]];
      // weeds come up early in the season unless the field was sprayed
      if (G.growth[i] === 3 && G.crop[i] !== 4 && !(G.fx[i] & FX.SPRAYED) && hash2(i, year(), 11) < 0.35)
        G.fx[i] |= FX.WEEDS;
      if (G.growth[i] >= c.grow) {
        if (G.crop[i] === 4) {
          G.tiles[i] = T.PASTURE;
          G.crop[i] = 0;
        } else G.tiles[i] = T.RIPE;
      }
    } else if (t === T.STUMPS) {
      G.growth[i] += 1;
      const p = G.parcel[i];
      // the bush comes back everywhere: fast on forestry lots, slower elsewhere unless someone grinds the stumps
      const need = p >= 0 && (planOf(G.hs[p]) === 'forestry' || G.hs[p].timber) ? 40 : 70;
      if (G.growth[i] >= need && !(G.fx[i] & FX.LOGS) && !bocc[i]) G.tiles[i] = T.FOREST;
    } else if ((t === T.GRASS || t === T.ROUGH) && sn < 3 && !bocc[i]) {
      // on forestry lots the bush spreads out of the tree line into open grass
      const p = G.parcel[i];
      if (p < 0 || !G.hs[p] || !G.hs[p].owned || planOf(G.hs[p]) !== 'forestry') continue;
      const x = i % MW;
      const nearTrees =
        (x > 0 && G.tiles[i - 1] === T.FOREST) ||
        (x < MW - 1 && G.tiles[i + 1] === T.FOREST) ||
        (i >= MW && G.tiles[i - MW] === T.FOREST) ||
        (i < N - MW && G.tiles[i + MW] === T.FOREST);
      if (nearTrees && hash2(i, Math.floor(G.day), 23) < 0.004) {
        G.tiles[i] = T.STUMPS; // saplings: grow into bush unless ground out
        G.growth[i] = 30;
      }
    } else if (t === T.GRAZED && sn < 3) {
      G.growth[i] += 1;
      if (G.growth[i] >= 6) G.tiles[i] = T.PASTURE;
    }
  }
  // market
  for (const k in G.market) {
    const target =
      1 + 0.15 * Math.cos((2 * Math.PI * (d - 6)) / YEAR_DAYS) * (k === 'timber' || k === 'lumber' ? 0.3 : 1);
    G.market[k] = clamp(G.market[k] + (Math.random() - 0.5) * 0.05 + (target - G.market[k]) * 0.08, 0.6, 1.5);
  }
  // wages, upkeep, livestock, winter wear
  // groceries: children eat less than adults
  let food = 0;
  G.people.forEach(p => {
    if (p.alive) food += ageOf(p) < 16 ? ECON.foodKid : ECON.foodAdult;
  });
  let cost = food;
  spendLog(null, 'family food', food);
  if (G.mech && G.mech.on) {
    cost += MECH_WAGE;
    spendLog(null, 'mechanic', MECH_WAGE);
  }
  if (G.butler && G.butler.on) {
    cost += BUTLER_WAGE;
    spendLog(null, 'butler', BUTLER_WAGE);
  }
  G.hs.forEach(h => {
    h._pl = null;
    h._br = null;
    h._hayShort = false;
    if (!h.owned) return;
    const wages = h.hired * wageOf(h),
      up = upkeep(h);
    cost += wages + up;
    spendLog(h, 'wages', wages);
    spendLog(h, 'upkeep', up);
    livestockDay(h, sn, d);
  });
  G.money -= cost;
  logisticsDay(sn);
  G.hist = (G.hist || []).concat(Math.round(G.money)).slice(-8);
  if (sn === 3) {
    const safe = shelteredSet();
    G.vehicles.forEach(v => {
      if (!safe.has(v.id)) v.cond = Math.max(5, v.cond - 1.2 * brandOf(v).wear);
    });
  }
  if (d % 12 === 0) refreshUsed();
  if (G.bad) for (const k in G.bad) if (G.day >= G.bad[k].until) delete G.bad[k];
  loanDay();
  if (Math.floor(G.day) % 2 === 0) save();
}
