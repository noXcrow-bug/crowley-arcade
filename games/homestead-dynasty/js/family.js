// Homestead Dynasty · family.js
// People, workers, marriages, births, deaths, succession, founding homesteads.
'use strict';
function workers(h) {
  const list = G.people
    .filter(p => p.alive && !p.retired && p.hs === h.id && !p.riding && ageOf(p) >= 10 && !controlled(p.id))
    .map(p => ({ p, key: 'p' + p.id }));
  for (let k = 0; k < h.hired; k++) list.push({ p: null, key: 'h' + k });
  return list;
}
function eff(w, cat) {
  if (!w.p) return 0.75;
  const a = ageOf(w.p);
  let base = a < 16 ? 0.4 : a >= 65 ? 0.55 : 1;
  return base * (0.6 + (w.p.skills[cat] / 100) * 0.8);
}
function mentorBonus(h) {
  return G.people.some(p => p.alive && p.retired && p.hs === h.id) ? 1.1 : 1;
}
function familyAt(h) {
  return G.people.filter(p => p.alive && p.hs === h.id);
}
function setHeadAfterLoss(h) {
  const fam = familyAt(h)
    .filter(p => !p.retired && ageOf(p) >= 18)
    .sort((a, b) => ageOf(b) - ageOf(a));
  h.head = fam[0] ? fam[0].id : null;
}
function makeHeir(pid) {
  const old = person(G.dynasty),
    heir = person(pid);
  if (!heir) return;
  const prevHs = G.hs.find(h => h.head === heir.id && h.id !== 0);
  if (old && old.alive) {
    old.retired = true;
    old.hs = 0;
  }
  G.dynasty = heir.id;
  G.hs[0].head = heir.id;
  if (prevHs) {
    const sp = heir.spouse && person(heir.spouse);
    const kids = G.people.filter(p => p.alive && p.parents.includes(heir.id) && p.hs === prevHs.id && ageOf(p) < 18);
    heir.hs = 0;
    if (sp && sp.alive) sp.hs = 0;
    kids.forEach(k => (k.hs = 0));
    setHeadAfterLoss(prevHs);
  } else heir.hs = 0;
  G.generation = Math.max(G.generation, heir.gen);
  G.retirePrompted = false;
  G.pl[0].pid = heir.id;
  toast(`${fullName(heir)} takes over the family. Generation ${heir.gen} begins.`, '#ffd27a');
}
function foundHomestead(pid, hid) {
  const p = person(pid),
    h = G.hs[hid];
  if (!p || !h || !h.owned || h.head) return;
  if (!hasB(h, d => d === BTYPES.house)) {
    if (G.money < BTYPES.house.price) {
      toast('Not enough money for the farmhouse');
      return;
    }
    const err = autoPlace(h, 'house');
    if (err) {
      toast(err);
      return;
    }
  }
  h.head = p.id;
  p.hs = h.id;
  const sp = p.spouse && person(p.spouse);
  if (sp) sp.hs = h.id;
  G.people.filter(k => k.alive && k.parents.includes(p.id) && ageOf(k) < 18).forEach(k => (k.hs = h.id));
  toast(`${p.name} founds a homestead at ${h.name}.`, '#ffd27a');
}
function yearTick() {
  const y = year();
  G.lastFlow = G.flow || { in: {}, out: {} };
  G.flow = { in: {}, out: {} };
  branchYear();
  // specialization
  G.hs.forEach(h => {
    if (!h.owned) return;
    const tot = Object.values(h.rev).reduce((a, b) => a + b, 0);
    let best = null,
      bv = 0;
    for (const k in h.rev)
      if (h.rev[k] > bv) {
        bv = h.rev[k];
        best = k;
      }
    const share = tot > 0 ? bv / tot : 0;
    let tier = 0;
    if (tot >= 15000) {
      if (share >= 0.85) tier = 3;
      else if (share >= 0.7) tier = 2;
      else if (share >= 0.5) tier = 1;
    }
    if (tier && (tier !== h.tier || best !== h.spec))
      toast(`${h.name} earns ${SPEC_NAME[best]} Specialist ${'I'.repeat(tier)}`, '#ffd27a');
    h.spec = tier ? best : null;
    h.tier = tier;
    h.lastRev = { ...h.rev };
    h.lastCost = { ...(h.cost || {}) };
    h.cost = {};
    h.rev = { grain: 0, corn: 0, forestry: 0, livestock: 0 };
  });
  // deaths
  G.people.forEach(p => {
    if (!p.alive) return;
    const a = ageOf(p);
    if (a >= 72 && Math.random() < (a - 70) * 0.06) {
      p.alive = false;
      toast(`${fullName(p)} has passed away at ${a}.`, '#bbb');
      G.hs.forEach(h => {
        if (h.head === p.id) setHeadAfterLoss(h);
      });
      if (G.dynasty === p.id) {
        const kids = G.people
          .filter(k => k.alive && k.parents.includes(p.id) && ageOf(k) >= 18)
          .sort((a, b) => ageOf(b) - ageOf(a));
        if (kids[0]) makeHeir(kids[0].id);
        else {
          const sp = p.spouse && person(p.spouse);
          if (sp && sp.alive) {
            G.dynasty = sp.id;
            G.hs[0].head = sp.id;
          }
        }
      }
    }
  });
  // marriages
  G.people.forEach(p => {
    if (!p.alive || p.spouse) return;
    const a = ageOf(p);
    if (a >= 20 && a <= 32 && Math.random() < 0.2) {
      const s = p.sex === 'm' ? 'f' : 'm';
      const sp = mkPerson({
        name: newName(s),
        sex: s,
        born: p.born + Math.round(Math.random() * 6 - 3),
        hs: p.hs,
        gen: p.gen,
        skills: null,
      });
      sp.inlaw = true;
      marry(p, sp);
      toast(`${p.name} married ${sp.name}. ${sp.name} joins the family.`, '#9fe0a8');
    }
  });
  // births (only where there's a free bed)
  const full = new Set();
  G.people.forEach(p => {
    if (!p.alive || p.sex !== 'f' || !p.spouse) return;
    const sp = person(p.spouse);
    if (!sp || !sp.alive) return;
    const a = ageOf(p);
    const kids = G.people.filter(k => k.parents.includes(p.id)).length;
    const home = G.hs[p.hs];
    if (home && familyAt(home).length >= bedsAt(home)) {
      full.add(home.id);
      return;
    }
    if (a >= 20 && a <= 42 && kids < 4 && Math.random() < 0.35) {
      const s = Math.random() < 0.5 ? 'm' : 'f';
      const k = mkPerson({
        name: newName(s),
        sex: s,
        born: y,
        parents: [p.id, sp.id],
        hs: p.hs,
        gen: (p.inlaw ? sp.gen : p.gen) + 1,
        skills: { forestry: 0, tillage: 0, planting: 0, harvest: 0, livestock: 0 },
      });
      toast(`A baby! ${k.name} is born to ${p.name} and ${sp.name}.`, '#9fe0a8');
    }
  });
  if (full.size)
    toast(`No room for more children at ${[...full].map(i => G.hs[i].name).join(', ')}. Build a Family Cottage to grow.`, '#ffd27a');
  leaveHome();
  // succession
  const d = person(G.dynasty);
  if (d && d.alive) {
    const a = ageOf(d);
    if (a >= 68) {
      const kids = G.people
        .filter(k => k.alive && k.parents.includes(d.id) && ageOf(k) >= 18 && !k.inlaw)
        .sort((x, z) => ageOf(z) - ageOf(x));
      if (kids[0]) {
        toast(`${d.name} can't run the farm any longer.`);
        makeHeir(kids[0].id);
      }
    } else if (a >= 58) toast(`${d.name} is ${a}. Choose an heir in the Ledger → Family when ready.`, '#ffd27a');
  }
  fixPlayers();
  toast(`Year ${y} begins.`);
}
function fixPlayers() {
  activePl().forEach((pl, i) => {
    const p = person(pl.pid);
    if (p && p.alive && !p.retired) return;
    const cand = G.people.filter(
      x => x.alive && !x.retired && ageOf(x) >= 16 && !activePl().some(o => o !== pl && o.pid === x.id),
    );
    const pref = i === 0 ? person(G.dynasty) : null;
    const np = pref && pref.alive && !activePl().some(o => o !== pl && o.pid === pref.id) ? pref : cand[0];
    if (np) {
      pl.pid = np.id;
      toast(`Player ${i + 1} now plays ${np.name}.`);
    }
  });
}

// ---- branch families ----
// A household can pack up and start its own homestead network far away. It costs land money up
// front; every year after, the branch sends a little back to the Dynasty President.
const BRANCH_BASE = 20000,
  BRANCH_PER = 6000;
const BRANCH_PLACES = [
  'Peace River', 'Red Deer', 'Brandon', 'Thunder Bay', 'Swift Current', 'Dauphin', 'Grande Prairie', 'Lloydminster',
  'Yorkton', 'Kenora', 'Medicine Hat', 'Prince Albert', 'Fort St. John', 'Portage la Prairie', 'Moose Jaw', 'Timmins',
];
// who leaves with this person: their spouse and their unmarried children who don't run a homestead
function branchGroup(p) {
  const blocked = q =>
    !q ||
    !q.alive ||
    q.id === G.dynasty ||
    (person(G.dynasty) && person(G.dynasty).spouse === q.id) ||
    controlled(q.id) ||
    G.hs.some(h => h.head === q.id) ||
    q.riding;
  if (blocked(p) || ageOf(p) < 18) return null;
  const sp = p.spouse && person(p.spouse);
  const g = [p];
  if (sp && !blocked(sp)) g.push(sp);
  const kidsOf = q => G.people.filter(k => k.alive && k.parents.includes(q.id) && !k.spouse && !blocked(k));
  kidsOf(p).forEach(k => !g.includes(k) && g.push(k));
  return g;
}
const branchCost = g => BRANCH_BASE + BRANCH_PER * g.length;
// what a branch sends home each year: grows a little as it settles in
const branchPay = b => Math.round((1000 + 400 * b.members) * Math.pow(1.04, Math.max(0, year() - b.year - 1)));
function sendBranch(id) {
  const p = person(id),
    g = p && branchGroup(p);
  if (!g) return toast("They can't leave right now.");
  const cost = branchCost(g);
  if (G.money < cost) return toast(`Not enough money: buying their land costs ${fmt(cost)}.`);
  G.money -= cost;
  spendLog(null, 'branch land', cost);
  G.branches = G.branches || [];
  const used = new Set(G.branches.map(b => b.place));
  const place = BRANCH_PLACES.find(n => !used.has(n)) || BRANCH_PLACES[G.branches.length % BRANCH_PLACES.length];
  G.branches.push({ id: G.nextId++, founder: p.name, place, members: g.length, year: year(), sent: 0 });
  g.forEach(q => {
    q.alive = false;
    q.gone = place;
  });
  G.hs.forEach(h => (h._plan = 0));
  toast(`${g.map(q => q.name).join(', ')} packed up for ${place}. A new branch of the ${G.family} family begins.`, '#9fe0a8');
}
function branchYear() {
  let tot = 0;
  (G.branches || []).forEach(b => {
    if (year() <= b.year) return;
    const a = branchPay(b);
    b.sent += a;
    tot += a;
  });
  if (tot) {
    G.money += tot;
    flowLog('in', 'branch remittances', tot);
    toast(`The branch families sent ${fmt(tot)} home this year.`, '#9fe0a8');
  }
  const town = (G.townKin || 0) * TOWN_PAY;
  if (town) {
    G.money += town;
    flowLog('in', 'family in town', town);
  }
}

// ---- grown kids moving out ----
// Nobody is forced out of a homestead that needs them. Young adults with nothing to do here, or
// a crowded house, may move to town; crowded married couples may move out with their kids.
// Anyone marked "Keep at home" stays, and so do the heads, their spouses and the heir apparent
// (the family head's eldest child) with their spouse.
function heirApparent() {
  return G.people
    .filter(k => k.alive && k.parents.includes(G.dynasty))
    .sort((a, b) => ageOf(b) - ageOf(a))[0];
}
function stayPut(q) {
  if (!q || !q.alive || q.keep || q.riding || controlled(q.id)) return true;
  const core = [G.dynasty, heirApparent()?.id, ...G.hs.filter(h => h.owned).map(h => h.head)].filter(x => x != null);
  return core.includes(q.id) || core.some(id => person(id)?.spouse === q.id);
}
const spareHands = h => workers(h).length - crewNeed(h) - treeRoom(h);
const crowding = h => familyAt(h).length - bedsAt(h);
function toTown(group) {
  group.forEach(q => {
    q.alive = false;
    q.gone = 'town';
  });
  G.townKin = (G.townKin || 0) + group.filter(q => ageOf(q) >= 18).length;
}
function leaveHome() {
  const left = [];
  G.hs.forEach(h => {
    if (!h.owned) return;
    let spare = spareHands(h),
      crowd = crowding(h);
    // a full house counts as crowded: someone has to make room for the next generation
    if (spare <= 0 && crowd < 0) return;
    if (crowd === 0) crowd = 1;
    // single young adults
    familyAt(h)
      .filter(q => !q.spouse && ageOf(q) >= 18 && ageOf(q) <= 25 && !stayPut(q))
      .forEach(q => {
        if (spare <= 0 && crowd <= 0) return;
        if (Math.random() < (crowd > 0 ? 0.5 : 0.3)) {
          toTown([q]);
          left.push(q.name);
          spare--;
          crowd--;
        }
      });
    // crowded couples who don't run anything, with their unmarried kids
    if (crowd > 0 && crowding(h) >= 0)
      familyAt(h)
        .filter(q => q.spouse && !q.inlaw && ageOf(q) < 45 && !stayPut(q))
        .forEach(q => {
          if (crowd <= 0 || !q.alive) return;
          const sp = person(q.spouse);
          if (sp && stayPut(sp)) return;
          if (ageOf(q) < 20) return;
          const g = [q, ...(sp && sp.alive ? [sp] : []), ...G.people.filter(k => k.alive && k.parents.includes(q.id) && !k.spouse && !stayPut(k))];
          if (Math.random() < 0.25) {
            toTown(g);
            left.push(`${q.name}'s family (${g.length})`);
            crowd -= g.length;
          }
        });
  });
  if (left.length) toast(`Moved to town: ${left.join(', ')}. They'll send a little money home.`, '#bbb');
}
const TOWN_PAY = 120;
