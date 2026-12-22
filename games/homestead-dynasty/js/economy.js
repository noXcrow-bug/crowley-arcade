// Homestead Dynasty · economy.js
// Money, prices, storage, specialist bonuses, and applyJob: what each job does to a tile.
'use strict';
function specMult(h, cat) {
  if (!h || !h.tier) return 1;
  return h.spec === cat ? 1 + TIER_BONUS[h.tier] : 1;
}
function workSpecMult(h, job) {
  if (!h || !h.tier) return 1;
  const c = JOBS[job].cat;
  if (h.spec === 'forestry' && c === 'forestry') return 1 + h.tier * 0.1;
  if ((h.spec === 'grain' || h.spec === 'corn') && (c === 'tillage' || c === 'planting' || c === 'harvest'))
    return 1 + h.tier * 0.1;
  return 1;
}
function flowLog(dir, cat, amt) {
  if (!amt) return;
  G.flow = G.flow || { in: {}, out: {} };
  G.flow[dir][cat] = (G.flow[dir][cat] || 0) + amt;
  loanFlow(dir, cat, amt);
}
function earn(h, cat, amt) {
  amt *= specMult(h, cat);
  G.money += amt;
  flowLog('in', cat, amt);
  if (h) h.rev[cat] += amt;
  return amt;
}
function cropPrice(c) {
  return CROPS[c].value * G.market[CROPS[c].key];
}
// price of one unit of any good at the buyer, before bonuses
function goodPrice(g) {
  const G0 = GOODS[g];
  if (G0.crop) return cropPrice(G0.crop);
  if (g === 'logs') return G0.base * G.market.timber;
  if (g === 'lumber') return G0.base * (G.market.lumber || 1);
  return G0.base;
}
const goodCat = g => (GOODS[g].crop ? CROPS[GOODS[g].crop].cat : g === 'hay' ? 'livestock' : 'forestry');
// how much of a good a homestead has in storage
function stock(h, g) {
  if (GOODS[g].crop) return h.store[GOODS[g].crop];
  return h[g] || 0;
}
function takeStock(h, g, n) {
  n = Math.min(n, stock(h, g));
  if (GOODS[g].crop) h.store[GOODS[g].crop] -= n;
  else h[g] -= n;
  return n;
}
const stockCap = (h, g) => (GOODS[g].crop ? grainCap(h) : g === 'logs' ? logCap(h) : g === 'hay' ? hayCap(h) : 1e9);
const stockFree = (h, g) => (GOODS[g].crop ? grainCap(h) - grainUsed(h) : stockCap(h, g) - stock(h, g));
// put goods into a homestead's storage; what doesn't fit is sold off at the glut price
let glutMsgDay = -1;
function putStock(h, g, n, quiet) {
  const room = Math.max(0, stockFree(h, g)),
    k = Math.min(room, n);
  if (GOODS[g].crop) h.store[GOODS[g].crop] += k;
  else h[g] = (h[g] || 0) + k;
  const over = n - k;
  if (over > 0) {
    const rate = g === 'logs' ? ECON.roadsideLogs : ECON.contractGrain;
    earn(h, goodCat(g), over * goodPrice(g) * rate);
    if (!quiet && Math.floor(G.day) !== glutMsgDay) {
      glutMsgDay = Math.floor(G.day);
      toast(`${h.name}: no room for ${GOODS[g].name.toLowerCase()}. The overflow sold at ${Math.round(rate * 100)}%.`);
    }
  }
  return k;
}
// selling to a buyer (trucks) or a contract hauler (Market tab)
function sellGood(h, g, n, rate) {
  const bonus = GOODS[g].crop ? dryerBonus(h) : 1;
  return earn(h, goodCat(g), n * goodPrice(g) * bonus * rate);
}
function contractSell(g) {
  let n = 0,
    v = 0;
  G.hs.forEach(h => {
    if (!h.owned) return;
    const k = takeStock(h, g, stock(h, g));
    if (k > 0) ((n += k), (v += sellGood(h, g, k, contractRate(g))));
  });
  if (n)
    toast(
      `A contract hauler took ${Math.round(n)} ${GOODS[g].unit} of ${GOODS[g].name.toLowerCase()} for ${fmt(v)} (${Math.round(contractRate(g) * 100)}%).`,
    );
}
const contractRate = g =>
  g === 'logs' ? ECON.roadsideLogs : g === 'lumber' ? 0.8 : g === 'hay' ? 0.8 : ECON.contractGrain;
function seasonBlock(job) {
  if (season() === 3 && (job === 'till' || job === 'seed' || job === 'rock' || job === 'fert' || job === 'mow'))
    return 'Ground is frozen until spring';
  if (job === 'seed' && !plantingOpen()) return 'Too late to plant this year: till now, seed next spring';
  return null;
}
// ---- machine wear ----
// 100% = fresh from the shop. A worn machine burns more fuel, a worn combine throws grain out
// the back, and below 45% things start breaking in the field.
const wornK = v => (100 - v.cond) / 100;
const fuelWear = v => 1 + 0.6 * wornK(v);
const lossWear = v => 1 - 0.2 * wornK(v);
const BREAK_AT = 45;
// repairs: cheap to top up, expensive once a machine has been let go
const repairRate = v => VEH[v.type].price * 0.0005 * (1 + (100 - v.cond) / 40);
function repairCost(v) {
  const P = 100 - v.cond;
  return Math.round(P * VEH[v.type].price * 0.0005 * (1 + P / 80));
}
function maybeBreak(v, h, k = 1) {
  if (v.cond >= BREAK_AT || v.downT > 0) return;
  if (Math.random() > ((BREAK_AT - v.cond) / BREAK_AT) * 0.006 * k) return;
  const c = Math.round(400 + VEH[v.type].price * 0.004);
  G.money -= c;
  spendLog(h, 'breakdowns', c);
  v.downT = 25; // about a day and a half waiting on parts
  v.breaks = (v.breaks || 0) + 1;
  toast(`${vName(v)} broke down in the field (${Math.round(v.cond)}%). Call-out ${fmt(c)} and a day and a half lost.`, '#ffb3a0');
}
function harvestYield(i, who) {
  const fx = G.fx[i];
  return (
    (1 + (who ? who.skills.harvest / 400 : 0)) *
    (fx & FX.FERT ? ECON.yieldFert : 1) *
    (fx & FX.WEEDS ? ECON.yieldWeeds : 1)
  );
}
const tankCap = v => VEH[v.type].cap || 0;
const tankLoad = v => (v.load ? v.load.n : 0);

// apply a job to one tile; ctx {h, who(person), veh, crop, player}. Returns true if the tile changed.
function applyJob(job, i, ctx) {
  const p = G.parcel[i];
  if (p < 0 || !G.hs[p].owned) return false;
  const h = G.hs[p];
  const t = G.tiles[i];
  if (seasonBlock(job)) return false;
  let cost = 0;
  switch (job) {
    case 'fell':
      if (t !== T.FOREST) return false;
      G.tiles[i] = T.STUMPS;
      G.growth[i] = 0;
      G.fx[i] |= FX.LOGS;
      break;
    case 'mulch':
      if (t !== T.FOREST && t !== T.STUMPS) return false;
      G.tiles[i] = T.ROUGH;
      G.fx[i] = 0;
      break;
    case 'grind':
      if (t !== T.STUMPS) return false;
      G.tiles[i] = T.ROUGH;
      G.fx[i] = 0;
      break;
    case 'rock':
      if (t !== T.ROUGH) return false;
      G.tiles[i] = T.SOIL;
      break;
    case 'till':
      if (!(
        t === T.SOIL ||
        t === T.GRASS ||
        t === T.STUBBLE ||
        ((t === T.PASTURE || t === T.GRAZED || t === T.MOWN) && ctx.player)
      ))
        return false;
      G.tiles[i] = T.TILLED;
      G.crop[i] = 0;
      G.fx[i] = 0;
      break;
    case 'fert':
      if (!((t === T.TILLED || (t === T.PLANTED && G.growth[i] < 4)) && !(G.fx[i] & FX.FERT))) return false;
      if (G.money < ECON.fertCost) return false;
      cost += ECON.fertCost;
      G.fx[i] |= FX.FERT;
      break;
    case 'spray':
      if (!(t === T.PLANTED && G.fx[i] & FX.WEEDS)) return false;
      if (G.money < ECON.sprayCost) return false;
      cost += ECON.sprayCost;
      G.fx[i] = (G.fx[i] & ~FX.WEEDS) | FX.SPRAYED;
      break;
    case 'seed': {
      if (t !== T.TILLED) return false;
      const c = ctx.crop || 1,
        sc = CROPS[c].seed;
      // broke: the neighbour pays (if you took his seed loan), or comes knocking with an offer
      if (!loanSeed(sc)) {
        if (G.money < sc) {
          loanOffer();
          return false;
        }
        cost += sc;
      }
      G.tiles[i] = T.PLANTED;
      G.crop[i] = c;
      G.growth[i] = 0;
      G.fx[i] &= FX.FERT;
      break;
    }
    case 'swath':
      if (t !== T.RIPE || G.crop[i] !== 2) return false;
      G.tiles[i] = T.SWATHED;
      break;
    case 'hgrain':
    case 'hcorn': {
      const c = G.crop[i];
      const ok = job === 'hgrain' ? (t === T.RIPE && c === 1) || (t === T.SWATHED && c === 2) : t === T.RIPE && c === 3;
      if (!ok) return false;
      const v = ctx.veh;
      const y = harvestYield(i, ctx.who) * (v ? lossWear(v) : 1);
      if (v && tankCap(v)) {
        if (v.load && v.load.n > 0.01 && v.load.c !== c) return false;
        if (tankLoad(v) + y > tankCap(v)) return false;
        v.load = { c, n: tankLoad(v) + y, src: h.id };
      } else putStock(h, CROPS[c].key, y);
      G.tiles[i] = T.STUBBLE;
      G.crop[i] = 0;
      G.fx[i] = 0;
      break;
    }
    case 'mow':
      if (t !== T.PASTURE) return false;
      G.tiles[i] = T.MOWN;
      break;
    case 'bale':
      if (t !== T.MOWN) return false;
      G.tiles[i] = T.GRAZED;
      G.growth[i] = 0;
      if ((h.hay || 0) < hayCap(h)) h.hay = (h.hay || 0) + 1;
      break;
    default:
      return false;
  }
  if (cost) {
    G.money -= cost;
    spendLog(h, 'inputs', cost);
  }
  if (ctx.veh) {
    // costs are per tile, but a wide implement covers several rows in one stride, so a big rig
    // burns less fuel and wears less per tile than a one-row tool
    const m = implOf(ctx.veh),
      w = Math.max(1, m ? IMPL[m.type].w : 1),
      k = 2 / (1 + w); // 1 for a one-row tool, a third for a five-row tool
    const f = VEH[ctx.veh.type].hp * 0.006 * k * fuelMult(h) * fuelWear(ctx.veh);
    G.money -= f;
    spendLog(h, 'fuel', f);
    ctx.veh.cond = Math.max(5, ctx.veh.cond - 0.03 * k * brandOf(ctx.veh).wear);
    ctx.veh.lastUsed = G.day;
    maybeBreak(ctx.veh, h, k);
    ctx.veh.hours = (ctx.veh.hours || 0) + 0.02 * k;
  }
  if (ctx.who) {
    const k = JOBS[job].cat,
      a = ageOf(ctx.who);
    ctx.who.skills[k] = Math.min(100, ctx.who.skills[k] + 0.06 * (1 - ctx.who.skills[k] / 100) * (a < 16 ? 2 : 1));
  }
  return true;
}
