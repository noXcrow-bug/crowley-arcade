// Homestead Dynasty · livestock.js
// Every farm animal: what it needs (barn space, grazing, feed, hands), what it earns, how it
// breeds, and how it is drawn on the map. Cattle keep their old field (h.cows) so saves from
// before other animals still load; the rest live in h.herd.
'use strict';

// au: share of one worker's tending (a worker tends 40 au). graze: pasture tiles per head.
// hay: bales per head per winter day. grain: loads of grain per head per day (pigs, hens).
// pay: $/day per producing head. buy/sell: $ per head; lot: how many a click buys or sells.
// born: young per producing head when they arrive (season 0 = spring; 'all' = every season).
const ANIMALS = {
  cattle: {
    name: 'Cattle',
    one: 'cow',
    bkey: 'cows',
    barn: 'Cattle Barn',
    au: 1,
    graze: 2,
    hay: 0.08,
    grain: 0,
    pay: 9,
    makes: 'beef',
    buy: 1500,
    sell: 1100,
    lot: 5,
    born: { season: 0, rate: 0.3, word: 'calves' },
    feedCost: 4,
    col: '#f2f2f2',
  },
  sheep: {
    name: 'Sheep',
    one: 'ewe',
    bkey: 'sheep',
    barn: 'Sheep Shed',
    au: 0.25,
    graze: 0.5,
    hay: 0.025,
    grain: 0,
    pay: 2.4,
    makes: 'lamb, plus a wool cheque each summer',
    wool: 14,
    buy: 260,
    sell: 190,
    lot: 10,
    born: { season: 0, rate: 0.7, word: 'lambs' },
    feedCost: 1.2,
    col: '#efe9dc',
  },
  goats: {
    name: 'Goats',
    one: 'goat',
    bkey: 'goats',
    barn: 'Goat Barn',
    au: 0.35,
    graze: 0.5,
    browse: true,
    hay: 0.03,
    grain: 0,
    pay: 3.2,
    makes: 'milk and cheese',
    buy: 320,
    sell: 230,
    lot: 10,
    born: { season: 0, rate: 0.55, word: 'kids' },
    feedCost: 1.4,
    col: '#c9a57a',
  },
  pigs: {
    name: 'Pigs',
    one: 'pig',
    bkey: 'pigs',
    barn: 'Hog Barn',
    au: 0.3,
    graze: 0,
    hay: 0,
    grain: 0.04,
    pay: 4.8,
    makes: 'pork',
    buy: 300,
    sell: 260,
    lot: 10,
    born: { season: 'all', rate: 0.35, word: 'piglets' },
    feedCost: 2.6,
    col: '#f2a7a0',
  },
  hens: {
    name: 'Laying hens',
    one: 'hen',
    bkey: 'hens',
    barn: 'Hen House',
    au: 0.04,
    graze: 0,
    hay: 0,
    grain: 0.004,
    pay: 0.75,
    makes: 'eggs',
    buy: 15,
    sell: 6,
    lot: 50,
    feedCost: 0.3,
    col: '#f6f1e6',
  },
};
const ANIMAL_KEYS = Object.keys(ANIMALS);
const GRAZERS = ANIMAL_KEYS.filter(k => ANIMALS[k].graze > 0);
const TEND_AU = 40;

const herdN = (h, k) => (k === 'cattle' ? h.cows || 0 : (h.herd && h.herd[k]) || 0);
function addHerd(h, k, n) {
  if (k === 'cattle') h.cows = Math.max(0, (h.cows || 0) + n);
  else {
    h.herd = h.herd || {};
    h.herd[k] = Math.max(0, (h.herd[k] || 0) + n);
  }
}
const herdCap = (h, k) => sumB(h, ANIMALS[k].bkey);
const anyAnimals = h => ANIMAL_KEYS.some(k => herdN(h, k) > 0);
const anyBarn = h => ANIMAL_KEYS.some(k => herdCap(h, k) > 0);
const grazerBarn = h => GRAZERS.some(k => herdCap(h, k) > 0);

// rough land goats can browse: grass, stumps and rocky ground on the homestead
function browseList(h) {
  if (!h._br) {
    h._br = [];
    for (let y = h.y0; y <= h.y1; y++)
      for (let x = h.x0; x <= h.x1; x++) {
        const i = x + y * MW,
          t = G.tiles[i];
        if ((t === T.GRASS || t === T.STUMPS || t === T.ROUGH) && G.parcel[i] === h.id && !bocc[i]) h._br.push(i);
      }
  }
  return h._br;
}
// grain the pigs and hens eat: corn first, then wheat, then canola
const FEED_ORDER = [3, 1, 2];
const grainFeed = h => FEED_ORDER.reduce((s, c) => s + (h.store[c] || 0), 0);

// Who has room, grass, feed and hands. Cattle get first pick of pasture, then sheep, then goats
// (which also browse rough land). Hands are shared: if the herd needs more tending than the
// workers can give, every species produces in the same proportion.
function livestockStats(h) {
  const out = {},
    past = pastureList(h).length;
  let grass = past;
  const tend = Math.floor(workers(h).reduce((s, w) => s + eff(w, 'livestock'), 0) * TEND_AU);
  const winterShort = season() === 3 && h._hayShort,
    grainShort = h._grainShort;
  let needAU = 0;
  ANIMAL_KEYS.forEach(k => {
    const A = ANIMALS[k],
      n = herdN(h, k),
      space = herdCap(h, k);
    let room = Math.min(n, space);
    let feedFor = room;
    let browse = 0;
    if (A.graze) {
      const byGrass = Math.floor(grass / A.graze);
      if (A.browse) browse = browseList(h).length;
      feedFor = Math.min(room, byGrass + browse);
      const fromGrass = Math.max(0, Math.min(feedFor - browse, byGrass));
      grass -= fromGrass * A.graze;
    }
    out[k] = { n, space, room, feedFor, grazeFor: A.graze ? feedFor : null, browse };
    needAU += feedFor * A.au;
  });
  const share = needAU > tend ? tend / needAU : 1;
  let perDay = 0,
    fedAll = 0,
    idle = 0;
  ANIMAL_KEYS.forEach(k => {
    const A = ANIMALS[k],
      s = out[k];
    let fed = Math.floor(s.feedFor * share);
    if (A.hay && winterShort) fed = Math.floor(fed * 0.6);
    if (A.grain && grainShort) fed = Math.floor(fed * 0.8);
    s.fed = fed;
    s.perDay = fed * A.pay * specMult(h, 'livestock');
    s.hungry = s.n - fed;
    s.why =
      s.hungry <= 0
        ? ''
        : s.space < s.n
          ? `build more ${A.barn} space`
          : s.feedFor < s.room
            ? A.browse
              ? 'seed Pasture grass or leave rough land to browse'
              : 'seed more Pasture grass'
            : share < 1
              ? 'need more workers'
              : A.hay && winterShort
                ? 'out of hay'
                : 'short of grain';
    perDay += s.perDay;
    fedAll += fed;
    idle += Math.max(0, s.hungry);
  });
  return { by: out, past, tend, needAU, share, perDay, fed: fedAll, idle };
}
// old callers: cattle only, same fields as before
function cattleStats(h) {
  const L = livestockStats(h),
    c = L.by.cattle;
  return { past: L.past, cap: Math.min(c.feedFor, c.space), tend: L.tend, fed: c.fed, perDay: c.perDay, hungry: c.hungry };
}
// hay the grazing animals will eat over winter, and how much more to cut
function hayNeed(h) {
  let per = 0;
  GRAZERS.forEach(k => {
    if (herdCap(h, k) > 0) per += herdN(h, k) * ANIMALS[k].hay;
  });
  if (!per) return 0;
  return Math.min(hayCap(h), Math.ceil(per * SEASON_DAYS * 1.3) + 10);
}
function herdLine(h, k) {
  const A = ANIMALS[k],
    s = livestockStats(h).by[k];
  if (!s.n) return `None yet · room for ${s.space}`;
  return `${s.n} head · ${s.fed} producing · ${fmt(s.perDay)}/day${s.hungry > 0 ? ` · ⚠ ${s.hungry} idle: ${s.why}` : ''}`;
}
function cattleLine(h) {
  return herdLine(h, 'cattle');
}
function animalNeeds(k) {
  const A = ANIMALS[k],
    bits = [];
  if (A.graze) bits.push(`${A.graze} pasture tile${A.graze === 1 ? '' : 's'} each${A.browse ? ', or 1 tile of rough land to browse' : ''}`);
  if (A.hay) bits.push('hay in winter');
  if (A.grain) bits.push(`grain from your bins (${Math.round(A.grain * 1000)} loads a day per 1,000 head)`);
  bits.push(`${Math.round(TEND_AU / A.au)} per worker`);
  return bits.join(' · ');
}

// ---- daily: income, feed, births ----
function livestockDay(h, sn, d) {
  if (!anyAnimals(h)) return;
  // winter: grazing animals eat hay first, so today's output knows if it ran short
  if (sn === 3) hayDay(h);
  // grain for pigs and hens, taken from the bins; anything missing is bought in
  let gNeed = 0;
  ANIMAL_KEYS.forEach(k => {
    if (ANIMALS[k].grain) gNeed += Math.min(herdN(h, k), herdCap(h, k)) * ANIMALS[k].grain;
  });
  h._grainShort = false;
  if (gNeed > 0) {
    let left = gNeed;
    for (const c of FEED_ORDER) {
      const t = Math.min(left, h.store[c] || 0);
      h.store[c] -= t;
      left -= t;
      if (left <= 0) break;
    }
    if (left > 1e-6) {
      // buy feed for the share the bins couldn't cover
      let cost = 0;
      ANIMAL_KEYS.forEach(k => {
        const A = ANIMALS[k];
        if (A.grain) cost += Math.min(herdN(h, k), herdCap(h, k)) * A.feedCost * (left / gNeed);
      });
      G.money -= cost;
      spendLog(h, 'feed', cost);
      h._grainShort = true;
    }
  }
  const L = livestockStats(h);
  if (L.perDay > 0) earn(h, 'livestock', L.perDay);
  // wool cheque at the start of summer
  if (d === SEASON_DAYS && L.by.sheep.fed > 0) {
    const w = earn(h, 'livestock', L.by.sheep.fed * ANIMALS.sheep.wool);
    toast(`${h.name}: sheared ${L.by.sheep.fed} sheep, wool cheque ${fmt(w)}.`, '#9fe0a8');
  }
  // births
  ANIMAL_KEYS.forEach(k => {
    const A = ANIMALS[k],
      s = L.by[k];
    if (!A.born || !s.n) return;
    const due = A.born.season === 'all' ? d % SEASON_DAYS === 0 : d === A.born.season * SEASON_DAYS;
    if (!due) return;
    const young = Math.min(Math.floor(s.fed * A.born.rate), Math.max(0, s.space - s.n));
    if (young > 0) {
      addHerd(h, k, young);
      toast(`${young} ${A.born.word} born at ${h.name}.`, '#9fe0a8');
    }
  });
  workers(h).forEach(w => {
    if (w.p) w.p.skills.livestock = Math.min(100, w.p.skills.livestock + 0.05);
  });
}
// winter hay for every grazing animal
function hayDay(h) {
  let need = 0,
    feed = 0;
  GRAZERS.forEach(k => {
    const n = Math.min(herdN(h, k), herdCap(h, k));
    need += n * ANIMALS[k].hay;
    feed += n * ANIMALS[k].feedCost;
  });
  if (need <= 0) return;
  if ((h.hay || 0) >= need) h.hay -= need;
  else {
    const short = need - (h.hay || 0);
    h.hay = 0;
    const c = feed * (short / need);
    G.money -= c;
    spendLog(h, 'feed', c);
    h._hayShort = true;
  }
}

// ---- buying and selling ----
function buyHerd(h, k) {
  const A = ANIMALS[k],
    cost = A.buy * A.lot;
  if (G.money < cost) return toast(`${A.name}: ${fmt(cost)} for ${A.lot}. Not enough money.`);
  if (herdN(h, k) + A.lot > herdCap(h, k))
    return toast(
      herdCap(h, k)
        ? `No room: the ${A.barn} here holds ${herdCap(h, k)}. Build another.`
        : `${h.name} needs a ${A.barn} first (Build & layout → Livestock).`,
    );
  G.money -= cost;
  spendLog(h, 'livestock', cost);
  addHerd(h, k, A.lot);
  const s = livestockStats(h).by[k];
  toast(
    s.fed < s.n
      ? `${A.name} at ${h.name}: ${s.why}.`
      : `${s.n} ${A.name.toLowerCase()} at ${h.name}: ${fmt(s.perDay)}/day.`,
  );
}
function sellHerd(h, k) {
  const A = ANIMALS[k],
    n = Math.min(A.lot, herdN(h, k));
  if (!n) return;
  addHerd(h, k, -n);
  G.money += n * A.sell;
  flowLog('in', 'livestock sales', n * A.sell);
  toast(`Sold ${n} ${A.name.toLowerCase()} for ${fmt(n * A.sell)}.`);
}
// legacy name used by the yard menu
function buyCows(h) {
  buyHerd(h, 'cattle');
}

// ---- panels (ledger homestead card, workshop) ----
// attr: data-a (ledger) or data-s (workshop); the ledger prefixes the homestead id.
function livestockPanel(h, attr) {
  const L = livestockStats(h);
  const id = attr === 'data-a' ? h.id + ':' : '';
  const rows = ANIMAL_KEYS.filter(k => herdCap(h, k) > 0 || herdN(h, k) > 0).map(k => {
    const A = ANIMALS[k],
      s = L.by[k],
      cost = A.buy * A.lot;
    return `<div class="ls-row"><span class="ls-ico">${animalIcon(k)}</span><div class="ls-txt"><b>${A.name}</b> <span class="muted">${s.n}/${s.space} · ${A.makes}</span><div class="ls-sub${s.hungry > 0 ? ' warnc' : ''}">${s.n ? `${s.fed} producing · ${fmt(s.perDay)}/day${s.hungry > 0 ? ` · ${s.hungry} idle: ${s.why}` : ''}` : 'Empty'}</div></div><div class="ls-act"><button ${attr}="herd:${id}${k}:1" ${G.money < cost || s.n + A.lot > s.space ? 'disabled' : ''} title="${A.lot} for ${fmt(cost)}">+${A.lot} <small>${fmt(cost)}</small></button><button ${attr}="herd:${id}${k}:-1" ${s.n < 1 ? 'disabled' : ''} title="Sell ${A.lot} at ${fmt(A.sell)} each">−${A.lot}</button></div></div>`;
  });
  const missing = ANIMAL_KEYS.filter(k => !herdCap(h, k) && !herdN(h, k)).map(k => ANIMALS[k].barn);
  const hayN = hayNeed(h);
  return (
    `<div class="ls">${rows.join('') || '<p class="muted">No animals here yet.</p>'}</div>` +
    `<p class="muted ls-foot">Hands: ${Math.round(Math.min(L.needAU, L.tend))}/${L.tend} tending${hayN ? ` · winter hay ${Math.floor(h.hay || 0)}/${hayN}` : ''}${ANIMAL_KEYS.some(k => ANIMALS[k].grain && herdN(h, k)) ? ` · feed grain in bins ${Math.round(grainFeed(h))}` : ''}${missing.length ? ` · build a ${missing.join(', ')} to keep more kinds` : ''}</p>`
  );
}
// handle herd:… actions from either panel
function herdAction(h, k, dir) {
  if (!ANIMALS[k]) return;
  if (+dir > 0) buyHerd(h, k);
  else sellHerd(h, k);
}
// keyboard yard menu items
function livestockMenu(h) {
  const it = [];
  ANIMAL_KEYS.forEach(k => {
    const A = ANIMALS[k];
    if (!herdCap(h, k) && !herdN(h, k)) return;
    const cost = A.buy * A.lot;
    it.push({
      l: `Buy ${A.lot} ${A.name.toLowerCase()}`,
      s: `${fmt(cost)} · ${herdLine(h, k)}`,
      dis: G.money < cost || herdN(h, k) + A.lot > herdCap(h, k),
      f: () => buyHerd(h, k),
    });
    if (herdN(h, k))
      it.push({ l: `Sell ${Math.min(A.lot, herdN(h, k))} ${A.name.toLowerCase()}`, s: `${fmt(A.sell)} each`, f: () => sellHerd(h, k) });
  });
  if (!it.length) it.push({ l: 'No barns yet', s: 'Build a barn, shed or hen house in Build & layout → Livestock', dis: true });
  return it;
}

// ---- drawing ----
// small inline SVG icon for panels
function animalIcon(k) {
  const A = ANIMALS[k];
  const body = {
    cattle: `<ellipse cx="15" cy="16" rx="9" ry="6" fill="#f2f2f2" stroke="#333"/><circle cx="12" cy="15" r="2.4" fill="#222"/><circle cx="18" cy="18" r="1.8" fill="#222"/><ellipse cx="25" cy="14" rx="4" ry="3.2" fill="#f2f2f2" stroke="#333"/><path d="M24 11l-1-3M27 11l1-3" stroke="#555"/>`,
    sheep: `<circle cx="11" cy="15" r="5" fill="#efe9dc" stroke="#8a8170"/><circle cx="16" cy="13" r="5.5" fill="#efe9dc" stroke="#8a8170"/><circle cx="18" cy="18" r="5" fill="#efe9dc" stroke="#8a8170"/><ellipse cx="25" cy="15" rx="3.6" ry="3" fill="#3b332b"/>`,
    goats: `<ellipse cx="15" cy="16" rx="8" ry="5" fill="#c9a57a" stroke="#5b4226"/><ellipse cx="24" cy="13" rx="3.6" ry="2.8" fill="#c9a57a" stroke="#5b4226"/><path d="M23 10q-2-4 1-6M26 10q0-4 3-5" stroke="#4a3a28" fill="none" stroke-width="1.4"/><path d="M25 16v3" stroke="#5b4226"/>`,
    pigs: `<ellipse cx="15" cy="16" rx="9" ry="6.5" fill="#f2a7a0" stroke="#a5625b"/><ellipse cx="25" cy="16" rx="3.4" ry="3" fill="#ee9a93" stroke="#a5625b"/><circle cx="24.5" cy="16" r=".7" fill="#7a3d37"/><circle cx="26" cy="16" r=".7" fill="#7a3d37"/><path d="M6 14q-3 0-2 3" stroke="#a5625b" fill="none"/>`,
    hens: `<ellipse cx="14" cy="17" rx="7" ry="5.5" fill="#f6f1e6" stroke="#8a7f68"/><circle cx="21" cy="12" r="3.4" fill="#f6f1e6" stroke="#8a7f68"/><path d="M20 8.5l1-2 1 2 1-2 .6 2.4" fill="#d6372b"/><path d="M24 12l2.6 .8-2.6 .8z" fill="#e8a33d"/>`,
  }[k];
  return `<svg viewBox="0 0 30 26" width="30" height="26" aria-hidden="true">${body}</svg>`;
}
// where an animal stands: grazers on pasture (goats also on rough land), the rest in a pen by their barn
function drawAnimals(h) {
  if (!h.owned || !anyAnimals(h)) return;
  const t = performance.now() / 4000;
  const past = pastureList(h);
  ANIMAL_KEYS.forEach((k, ki) => {
    const n = herdN(h, k);
    if (!n) return;
    const A = ANIMALS[k],
      show = Math.min(n, k === 'hens' ? 30 : k === 'cattle' ? 40 : 32);
    let spots = null;
    if (A.graze) spots = A.browse ? past.concat(browseList(h).slice(0, 400)) : past;
    const pen = !spots || !spots.length ? penOf(h, k) : null;
    for (let j = 0; j < show; j++) {
      let x, y, a;
      if (pen) {
        x = pen.x + hash2(j, ki, 21) * pen.w + 0.25 * Math.sin(t * 1.6 + j);
        y = pen.y + hash2(j, ki, 22) * pen.h + 0.1 * Math.cos(t * 1.3 + j * 2);
        a = Math.sin(t + j) > 0 ? 0 : Math.PI;
      } else {
        const i = spots[Math.floor(hash2(j, h.id * 7 + ki, 9) * spots.length)];
        x = (i % MW) + 0.25 + 0.3 * Math.sin(t + j + ki);
        y = Math.floor(i / MW) + 0.35 + 0.2 * Math.cos(t * 0.7 + j);
        a = Math.cos(t + j + ki) > 0 ? 0 : Math.PI;
      }
      drawCritter(k, x * TS, y * TS, a);
    }
  });
}
// a pen on the yard next to the animals' barn (its door side), else the yard centre
function penOf(h, k) {
  const b = bldsOf(h).find(q => BTYPES[q.t][ANIMALS[k].bkey]);
  if (b) {
    // in front of the door if that's yard, else behind the barn; never out on the road
    const yardRow = y => {
      for (let x = b.x; x < b.x + b.w; x++) if (!inB(x, y) || G.tiles[idx(x, y)] !== T.YARD || bocc[idx(x, y)]) return false;
      return true;
    };
    if (yardRow(b.y + b.h)) return { x: b.x + 0.2, y: b.y + b.h + 0.15, w: Math.max(1, b.w - 0.6), h: 0.8 };
    if (yardRow(b.y - 1)) return { x: b.x + 0.2, y: b.y - 0.95, w: Math.max(1, b.w - 0.6), h: 0.8 };
  }
  const c = yardCenter(h);
  return { x: c.x - 1.5, y: c.y + 0.8, w: 3, h: 1.5 };
}
function drawCritter(k, x, y, a) {
  ctx.save();
  ctx.translate(x, y);
  if (a) ctx.scale(-1, 1);
  const sh = (w, h2) => {
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    ctx.beginPath();
    ctx.ellipse(1.5, 2.5, w, h2, 0, 0, 7);
    ctx.fill();
  };
  const ell = (cx, cy, rx, ry, c) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, 7);
    ctx.fill();
  };
  if (k === 'cattle') {
    sh(8, 4.5);
    ell(0, 0, 7.5, 4.2, '#f2f2f2');
    ell(-2.5, -1, 2.3, 1.8, '#222');
    ell(2.2, 1.6, 1.8, 1.3, '#222');
    ell(8, -0.5, 2.6, 2.1, '#e9e9e9');
    ctx.fillStyle = '#555';
    ctx.fillRect(7.4, -3.4, 1, 1.4);
    ctx.fillRect(9, -3.4, 1, 1.4);
    ell(9.6, -0.2, 1, 0.9, '#d9a19a');
  } else if (k === 'sheep') {
    sh(5.5, 3.5);
    ctx.fillStyle = '#efe9dc';
    for (const [cx, cy] of [
      [-3, -1],
      [0, -2],
      [2.5, 0],
      [-1, 1.8],
      [-3.4, 1.4],
      [1.5, 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 2.4, 0, 7);
      ctx.fill();
    }
    ell(5, 0, 1.9, 1.5, '#3b332b');
  } else if (k === 'goats') {
    sh(5.5, 3);
    ell(0, 0, 5, 2.8, '#c9a57a');
    ell(-1, -0.5, 2, 1.4, '#f1e6d6');
    ell(5.6, -0.6, 1.9, 1.5, '#a8845a');
    ctx.strokeStyle = '#3d2f20';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(5.2, -1.6);
    ctx.quadraticCurveTo(3.8, -3.6, 4.6, -4.4);
    ctx.moveTo(6.2, -1.6);
    ctx.quadraticCurveTo(5.8, -3.8, 6.8, -4.4);
    ctx.stroke();
  } else if (k === 'pigs') {
    sh(6, 4);
    ell(0, 0, 6, 3.8, '#f2a7a0');
    ell(0, -1.2, 4.2, 1.6, '#f7bfb9');
    ell(6.4, 0, 1.6, 1.8, '#e98e86');
    ctx.fillStyle = '#7a3d37';
    ctx.fillRect(6.8, -0.8, 0.6, 0.6);
    ctx.fillRect(6.8, 0.4, 0.6, 0.6);
  } else {
    sh(3, 2);
    ell(0, 0, 2.8, 2, '#f6f1e6');
    ell(2.6, -1, 1.2, 1.1, '#f6f1e6');
    ctx.fillStyle = '#d6372b';
    ctx.fillRect(2.2, -2.6, 1, 0.9);
    ctx.fillStyle = '#e8a33d';
    ctx.fillRect(3.7, -1.2, 0.9, 0.6);
  }
  ctx.restore();
}
