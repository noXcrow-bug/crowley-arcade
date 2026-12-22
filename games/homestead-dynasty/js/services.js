// Homestead Dynasty · services.js
// Head Mechanic, shipping between homesteads, pasture lists (livestock lives in livestock.js).
'use strict';
const MECH_WAGE = 120,
  MECH_AT = 75;
// winter is the off-season: bring everything that worked this year back to 100% for spring
// a crew hands a machine over instead of working it once it's this worn (only with a mechanic and a shop)
const MECH_PULL = 55;
const mechWants = v => !!(G.mech && G.mech.on && v.cond < MECH_PULL && mechShops().length);
const mechAt = () => (season() === 3 ? 99.5 : MECH_AT);
function mechShops() {
  return G.hs.filter(h => h.owned && repairSpeed(h) > 0);
}
function mechAbort(M) {
  const v = M.vid && vehById(M.vid);
  if (v && v.ai && v.ai.key === 'mech') v.ai = null;
  M.vid = null;
  M.state = 'idle';
  M.path = null;
}
function updateMech(gdt) {
  const M = G.mech;
  if (!M || !M.on) return;
  const shops = mechShops();
  if (!shops.length) {
    if (!M.warned) {
      toast('Your Head Mechanic needs a Repair Shop in one of your yards.');
      M.warned = true;
    }
    if (M.vid) mechAbort(M);
    return;
  }
  M.warned = false;
  if (M.x == null) {
    const h = shops[0];
    const d = shopDoor(h);
    M.x = d.x;
    M.y = d.y;
    M.state = 'idle';
  }
  const n = Math.max(1, Math.ceil(gdt / 0.12));
  for (let k = 0; k < n; k++) mechStep(M, gdt / n, shops);
}
function mechStep(M, dt, shops) {
  const v = M.vid ? vehById(M.vid) : null;
  if (
    M.state !== 'idle' &&
    M.state !== 'back' &&
    (!v || v.driver !== null || v.transit || !v.ai || v.ai.key !== 'mech')
  ) {
    if (v && v.driver === null && v.ai && v.ai.key === 'mech') v.ai = null;
    M.vid = null;
    M.state = 'idle';
    M.path = null;
    return;
  }
  if (M.state === 'idle') {
    M._look = (M._look || 0) - dt;
    if (M._look > 0) return;
    M._look = 1.5;
    const due = G.vehicles
      // only machines that are actually being used; no point servicing one that sits all year
      .filter(o => o.driver === null && !o.ai && !o.order && !o.transit && o.cond < mechAt() && G.day - (o.lastUsed ?? -1e9) < YEAR_DAYS)
      .sort((a, b) => a.cond - b.cond)[0];
    if (due) {
      M.vid = due.id;
      due.ai = { h: -1, key: 'mech' };
      const oy = hsAtYard(due.x, due.y);
      M.origin = { x: due.x, y: due.y, a: due.a, hs: oy ? oy.id : null };
      M.state = 'walk';
      M.path = null;
      M.shop = shops.sort((a, b) => {
        const da = shopDoor(a),
          db = shopDoor(b);
        return Math.hypot(da.x - due.x, da.y - due.y) - Math.hypot(db.x - due.x, db.y - due.y);
      })[0].id;
    }
    return;
  }
  const sh = G.hs[M.shop];
  if (M.state === 'walk') {
    const r = travel(M, M, v.x, v.y + 0.01, 3.5 * dt, false);
    if (r === true || r === 'fail' || Math.hypot(v.x - M.x, v.y - M.y) < 0.8) {
      M.state = 'drive';
      M.path = null;
    }
    return;
  }
  if (M.state === 'drive') {
    const sd = shopDoor(sh) || yardCenter(sh);
    const r = travel(M, v, sd.x, sd.y + 0.4, VEH[v.type].speed * 0.85 * dt, true);
    M.x = v.x;
    M.y = v.y;
    if (r === true || r === 'fail') {
      M.state = 'fix';
    }
    return;
  }
  if (M.state === 'fix') {
    const add = Math.min(100 - v.cond, dt * 8 * Math.max(1, repairSpeed(sh)));
    v.cond += add;
    const cost = add * repairRate(v);
    G.money -= cost;
    spendLog(hsAtYard(v.x, v.y) || null, 'repairs', cost);
    if (v.cond >= 99.99) {
      v.cond = 100;
      v.downT = 0;
      M.state = 'park';
      M.path = null;
      const o = M.origin || { x: v.x, y: v.y };
      // put it back where it came from; if that spot got taken, the nearest free bay in the same yard
      const home = homeOf(v);
      // its old spot only counts if that spot was in its own yard
      const free =
        o.hs === home.id && !G.vehicles.some(q => q !== v && !q.transit && Math.hypot(q.x - o.x, q.y - o.y) < 1.3);
      M.park = free ? { x: o.x, y: o.y, a: o.a } : parkSpot(home, v);
    }
    return;
  }
  if (M.state === 'park') {
    const r = travel(M, v, M.park.x, M.park.y, VEH[v.type].speed * 0.85 * dt, true);
    M.x = v.x;
    M.y = v.y;
    if (r === true || r === 'fail') {
      v.a = M.park.a ?? -Math.PI / 2;
      v.ai = null;
      v.left = G.day;
      M.vid = null;
      M.origin = null;
      M.state = 'back';
      M.path = null;
      M.x = v.x + 1;
      M.y = v.y;
    }
    return;
  }
  if (M.state === 'back') {
    const sd = shopDoor(sh) || yardCenter(sh);
    const r = travel(M, M, sd.x, sd.y, 3.5 * dt, false);
    if (r === true || r === 'fail') {
      M.state = 'idle';
      M.path = null;
    }
  }
}
function mechStatus() {
  const M = G.mech;
  if (!M || !M.on) return 'Not hired. Machines only get fixed when you drive them to a Repair Shop yourself.';
  if (!mechShops().length) return '⚠ Hired, but there is no Repair Shop in any of your yards.';
  const v = M.vid && vehById(M.vid);
  if (M.state === 'back') return 'Walking back to the shop';
  return v
    ? { walk: 'Walking out to the', drive: 'Bringing in the', fix: 'Servicing the', park: 'Parking the' }[M.state] +
        ` ${VEH[v.type].name} (${Math.round(v.cond)}%)`
    : `Waiting in the shop. ${season() === 3 ? 'Winter overhaul: bringing every machine used this year up to 100%.' : `Brings in anything in use that drops under ${MECH_AT}%. In winter he overhauls everything to 100%.`}`;
}
// ---------- transport ----------
const HAUL_IMPL = 600,
  HAUL_VEH = 1500;
function shipImpl(m, to) {
  if (m.yard === null || m.reserved || G.money < HAUL_IMPL) return;
  G.money -= HAUL_IMPL;
  spendLog(null, 'shipping', HAUL_IMPL);
  m.transit = { to, arrive: G.day + 1 };
  m.yard = null;
  toast(`${IMPL[m.type].name} loaded on the flatbed to ${G.hs[to].name}. Arrives tomorrow.`);
}
function shipVeh(v, to) {
  if (v.driver !== null || v.ai || v.transit || G.money < HAUL_VEH) return;
  G.money -= HAUL_VEH;
  spendLog(null, 'shipping', HAUL_VEH);
  v.transit = { to, arrive: G.day + 1 };
  const m = implOf(v);
  toast(
    `${VEH[v.type].name}${m ? ' + ' + IMPL[m.type].name : ''} loaded on the lowboy to ${G.hs[to].name}. Arrives tomorrow.`,
  );
}
function updateTransit() {
  G.impls.forEach(m => {
    if (m.transit && G.day >= m.transit.arrive) {
      m.yard = m.transit.to;
      toast(`${IMPL[m.type].name} delivered to ${G.hs[m.yard].name}.`);
      delete m.transit;
    }
  });
  G.vehicles.forEach(v => {
    if (v.transit && v.transit.arrive != null && G.day >= v.transit.arrive) {
      const h = G.hs[v.transit.to];
      delete v.transit;
      v.home = h.id;
      const s = parkSpot(h, v);
      v.x = s.x;
      v.y = s.y;
      v.a = -Math.PI / 2;
      toast(`${VEH[v.type].name} delivered to ${h.name}.`);
    }
  });
}
// ---------- pasture (for grazing animals) ----------
function pastureList(h) {
  if (!h._pl) {
    h._pl = [];
    for (let y = h.y0; y <= h.y1; y++)
      for (let x = h.x0; x <= h.x1; x++)
        if ((G.tiles[x + y * MW] === T.PASTURE || G.tiles[x + y * MW] === T.GRAZED) && G.parcel[x + y * MW] === h.id)
          h._pl.push(x + y * MW);
  }
  return h._pl;
}
// tow a stuck machine back to its parking spot at the homestead it belongs to
const TOW_FEE = 300;
function towHome(v) {
  if (v.driver !== null || v.transit) return;
  if (G.money < TOW_FEE) return toast('Not enough money for the tow truck.');
  if (v.ai && v.ai.key === 'mech') return toast('The mechanic has it right now.');
  const h = homeOf(v);
  // let go of whatever job it was on
  G.hs.forEach(o =>
    (o.crew || []).forEach(c => {
      if (c.vid === v.id) {
        c.vid = null;
        c.sp = null;
        c.path = null;
        c.state = 'walkHome';
        c.job = null;
      }
    }),
  );
  v.ai = null;
  const s = parkSpot(h, v);
  v.x = s.x;
  v.y = s.y;
  v.a = s.a ?? 0;
  v._wait = v._ghost = v._prog = 0;
  G.money -= TOW_FEE;
  spendLog(h, 'tows', TOW_FEE);
  G.ping = { id: v.id, until: performance.now() + 8000 };
  toast(`${vName(v)} was towed home to ${h.name}.`);
}
// ---- Butler ----
// Needs a pickup. Every so often he looks for a homestead with more workers than machines to run
// and one that's short-handed, then drives over and chauffeurs people from one to the other:
// hired hands, older kids, single adults, and whole families (a worker brings their spouse and
// children along, as long as the new place has the beds). He also takes idle hands to tree work
// and spare single adults to the train for the branch families.
const BUTLER_WAGE = 70,
  BUTLER_SEATS = 5;
const BUTLER_WORK_CLS = ['tractor', 'combine', 'skidder', 'forestry', 'loader'];
const butlerPickup = () => G.vehicles.find(v => VEH[v.type].shape === 'pickup' && !v.transit && v.driver === null);
function crewNeed(h) {
  // one worker per machine on this land, plus one on foot for the chainsaw
  return (
    G.vehicles.filter(
      v => belongs(v, h) && !v.transit && (BUTLER_WORK_CLS.includes(VEH[v.type].cls) || VEH[v.type].cargo === 'grain' || VEH[v.type].cargo === 'logs'),
    ).length + 1
  );
}
const butlerHomes = () => G.hs.filter(h => h.owned && hasB(h, d => d === BTYPES.house));
const isHead = p => G.hs.some(o => o.owned && o.head === p.id);
// someone the butler may move: not a homestead head, not the dynasty's core, not kept home, not
// being played, and not moved in the last season
const movable = p =>
  p &&
  p.alive &&
  !p.riding &&
  !p.retired &&
  !controlled(p.id) &&
  !isHead(p) &&
  !stayPut(p) &&
  G.day - (p.movedDay ?? -1e9) > SEASON_DAYS;
const working = p => ageOf(p) >= 10;
// the group that travels with p: a single adult goes alone; a married worker brings their spouse and
// the children who live with them; a teen goes alone only if their parents are staying regardless
function unitOf(p, h) {
  if (ageOf(p) < 18 && !p.spouse) return [p];
  const sp = p.spouse != null ? person(p.spouse) : null;
  const grown = [p];
  if (sp && sp.alive && sp.hs === h.id) {
    if (!movable(sp)) return null; // the spouse has to stay, so p stays too
    grown.push(sp);
  }
  const kids = G.people.filter(
    k => k.alive && k.hs === h.id && ageOf(k) < 18 && !k.spouse && grown.some(g => k.parents.includes(g.id)) && !controlled(k.id),
  );
  if (kids.some(k => !movable(k) && !(ageOf(k) < 10))) return null;
  return grown.concat(kids);
}
// kids under 10 never travel without their parents
const movableKids = h =>
  G.people.filter(p => p.alive && p.hs === h.id && ageOf(p) >= 10 && ageOf(p) < 18 && movable(p));
// pick who rides from `from` to `to`: up to `want` workers, every group fitting the seats and the beds
function riders(from, to, want, surplus = want, deficit = want) {
  let seats = BUTLER_SEATS,
    moved = 0;
  const out = { people: [], hired: 0 };
  // hired hands first: no family, and the new place just needs bunk room
  const hroom = Math.max(0, hiredCap(to) - to.hired);
  out.hired = Math.min(want, from.hired, hroom, seats);
  seats -= out.hired;
  moved += out.hired;
  let beds = bedsAt(to) - familyAt(to).length;
  const seen = new Set(),
    taken = new Set();
  const units = [];
  familyAt(from)
    .filter(p => working(p) && movable(p))
    .forEach(p => {
      if (seen.has(p.id)) return;
      const u = unitOf(p, from);
      if (!u) return;
      // a married couple is one unit; their teens can still go on their own
      u.filter(q => ageOf(q) >= 18).forEach(q => seen.add(q.id));
      const w = u.filter(working).length;
      // a teen whose parents could move travels with them, never on their own; a teen whose parents
      // are tied to this place (the family head, say) may go alone, as before
      if (u.length === 1 && ageOf(p) < 18 && p.parents.some(id => person(id)?.alive && person(id).hs === from.id && movable(person(id)))) return;
      units.push({ u, w, skill: u.reduce((s, q) => s + (working(q) ? ageOf(q) : 0), 0) });
    });
  // smallest groups first (singles and teens), then the strongest workers
  units.sort((a, b) => a.u.length - b.u.length || b.skill - a.skill);
  for (const U of units) {
    if (moved >= want || seats <= 0) break;
    // a family comes as a whole, so it may be one worker more than wanted, or leave the old place one
    // short, but only while the new place is still at least as short (so nobody gets driven back)
    const srcAfter = surplus - moved - U.w,
      dstAfter = moved + U.w - deficit;
    if (U.w > want - moved + 1 || srcAfter < -1 || (srcAfter < 0 && srcAfter < dstAfter) || U.u.length > seats || U.u.length > beds || U.u.some(q => taken.has(q.id))) continue;
    U.u.forEach(q => taken.add(q.id));
    out.people.push(...U.u.map(q => q.id));
    seats -= U.u.length;
    beds -= U.u.length;
    moved += U.w;
  }
  out.workers = moved;
  return out;
}
// kids sitting at home with nothing to do (checked every few seconds; idle for a while counts)
function idleKids(h) {
  return idleHands(h).filter(p => ageOf(p) < 18);
}
function idleHands(h) {
  return familyAt(h).filter(p => {
    if (!working(p) || !movable(p) || (p.spouse && ageOf(p) >= 18)) return false;
    const c = (h.crew || []).find(q => q.key === 'p' + p.id);
    return c && (c.idleN || 0) >= 3;
  });
}
function trackIdle() {
  G.hs.forEach(h =>
    (h.crew || []).forEach(c => {
      c.idleN = !c.job && (c.state === 'parked' || c.state === 'done' || c.state === 'walkHome') ? (c.idleN || 0) + 1 : 0;
    }),
  );
}
// trees that the family is allowed to cut here, and how many more people that work can take
function treeRoom(h) {
  if (planOf(h) !== 'forestry' && !h.clear && !h.timber) return 0;
  let n = 0;
  for (let y = h.y0; y <= h.y1; y++)
    for (let x = h.x0; x <= h.x1; x++) {
      const i = x + y * MW;
      if (G.parcel[i] === h.id && G.tiles[i] === T.FOREST) n++;
    }
  const cutting = (h.crew || []).filter(c => c.job === 'fell').length;
  // a few people on chainsaws per homestead is plenty
  return Math.max(0, Math.min(4, Math.floor(n / 40)) - cutting);
}
function butlerPlan() {
  const homes = butlerHomes();
  if (!homes.length) return null;
  // short-handed places first: bring workers from wherever there are more hands than machines
  const bal = homes.map(h => ({ h, d: workers(h).length - crewNeed(h) }));
  const short = bal.filter(b => b.d < 0).sort((a, b) => a.d - b.d);
  const spare = bal.filter(b => b.d > 0).sort((a, b) => b.d - a.d);
  for (const to of short)
    for (const from of spare) {
      if (from.h === to.h) continue;
      const r = riders(from.h, to.h, Math.min(from.d, -to.d), from.d, -to.d);
      if (r.workers > 0) return { from: from.h.id, to: to.h.id, people: r.people, hired: r.hired, why: 'balance' };
    }
  // spare grown-ups (single, 18+, nothing for them here) go to the branch families: each one makes a
  // branch bigger, and a bigger branch sends more money home
  if ((G.branches || []).length)
    for (const h of homes) {
      const sp = spareHands(h);
      if (sp <= 0) continue;
      const ad = familyAt(h)
        .filter(q => !q.spouse && ageOf(q) >= 18 && !stayPut(q))
        .sort((a, b) => ageOf(a) - ageOf(b))
        .slice(0, Math.min(BUTLER_SEATS, sp));
      if (ad.length) return { from: h.id, to: 'branch', people: ad.map(q => q.id), hired: 0, why: 'branch' };
    }
  // nobody short of drivers: take hands who are sitting around to where there are trees to cut
  for (const h of homes) {
    // only from a place that has more hands than machines: never strip a homestead to fill another's bush
    const surplus = workers(h).length - crewNeed(h);
    if (surplus <= 0) continue;
    const idle = idleHands(h).slice(0, surplus);
    if (!idle.length) continue;
    const dest = homes
      .filter(o => o !== h && treeRoom(o) > 0 && bedsAt(o) > familyAt(o).length)
      .sort((a, b) => treeRoom(b) - treeRoom(a))[0];
    if (!dest) continue;
    const n = Math.min(BUTLER_SEATS, treeRoom(dest), bedsAt(dest) - familyAt(dest).length);
    const ppl = idle.sort((a, b) => ageOf(b) - ageOf(a)).slice(0, n);
    return { from: h.id, to: dest.id, people: ppl.map(p => p.id), hired: 0, why: 'trees' };
  }
  return null;
}
function butlerAbort(N) {
  (N.kids || []).forEach(id => {
    const p = person(id);
    if (p) delete p.riding;
  });
  N.kids = [];
  N.hiredN = 0;
  const v = N.vid && vehById(N.vid);
  if (v && v.ai && v.ai.key === 'butler') v.ai = null;
  N.vid = null;
  N.state = 'idle';
  N.path = null;
}
function updateButler(gdt) {
  const N = G.butler;
  if (!N || !N.on) return;
  const n = Math.max(1, Math.ceil(gdt / 0.12));
  for (let k = 0; k < n; k++) butlerStep(N, gdt / n);
}
function butlerStep(N, dt) {
  N.kids = N.kids || [];
  if (N.x == null) {
    const h = butlerHomes()[0] || G.hs.find(o => o.owned);
    const d = houseDoor(h);
    N.x = d.x;
    N.y = d.y;
    N.state = 'idle';
  }
  const v = N.vid ? vehById(N.vid) : null;
  if (N.state !== 'idle' && N.state !== 'walkBack' && (!v || v.driver !== null || v.transit || !v.ai || v.ai.key !== 'butler')) {
    butlerAbort(N);
    return;
  }
  const H = id => G.hs[id];
  if (N.state === 'idle') {
    N._look = (N._look || 0) - dt;
    if (N._look > 0) return;
    N._look = 4;
    trackIdle();
    const pk = butlerPickup();
    if (!pk || pk.ai) return;
    const plan = butlerPlan();
    if (!plan) return;
    Object.assign(N, plan, { vid: pk.id, state: 'walk', path: null, kids: [], hiredN: 0 });
    N.want = plan.people;
    N.wantHired = plan.hired || 0;
    pk.ai = { h: -1, key: 'butler' };
    const oy = hsAtYard(pk.x, pk.y);
    N.origin = { x: pk.x, y: pk.y, a: pk.a, hs: oy ? oy.id : null };
    return;
  }
  const drive = (x, y) => {
    const r = travel(N, v, x, y, VEH[v.type].speed * 0.85 * dt, true);
    N.x = v.x;
    N.y = v.y;
    return r === true || r === 'fail';
  };
  if (N.state === 'walk') {
    const r = travel(N, N, v.x, v.y + 0.01, 3.5 * dt, false);
    if (r === true || r === 'fail' || Math.hypot(v.x - N.x, v.y - N.y) < 0.8) ((N.state = 'toPick'), (N.path = null));
    return;
  }
  if (N.state === 'toPick') {
    const d = houseDoor(H(N.from));
    if (drive(d.x, d.y + 0.6)) {
      // whoever is still there and still free to go climbs in (families together)
      N.kids = (N.want || []).filter(id => {
        const p = person(id);
        return p && p.alive && p.hs === N.from && !controlled(p.id) && !isHead(p) && (N.why === 'branch' ? !stayPut(p) : !p.riding);
      });
      N.kids.forEach(id => (person(id).riding = true));
      N.hiredN = Math.min(N.wantHired || 0, H(N.from).hired);
      if (!N.kids.length && !N.hiredN) ((N.state = 'park'), (N.path = null));
      else ((N.state = 'toDrop'), (N.path = null));
    }
    return;
  }
  if (N.state === 'toDrop' && N.to === 'branch') {
    // the train station in town, by the elevator
    const st = BUYERS[0].dock;
    if (drive(st.x, st.y)) {
      const bs = G.branches || [];
      const b = bs.slice().sort((a, c) => a.members - c.members)[0];
      const ppl = N.kids.map(id => person(id)).filter(Boolean);
      if (b && ppl.length) {
        ppl.forEach(q => {
          q.alive = false;
          q.gone = b.place;
          delete q.riding;
        });
        b.members += ppl.length;
        toast(`The butler put ${ppl.map(q => q.name).join(', ')} on the train to the branch at ${b.place}.`, '#9fe0a8');
      } else ppl.forEach(q => delete q.riding);
      N.kids = [];
      H(N.from)._plan = 0;
      N.state = 'park';
      N.path = null;
    }
    return;
  }
  if (N.state === 'toDrop') {
    const to = H(N.to);
    if (!to || !to.owned) {
      butlerAbort(N);
      return;
    }
    const d = houseDoor(to);
    if (drive(d.x, d.y + 0.6)) {
      const names = N.kids.map(id => person(id)).filter(Boolean);
      names.forEach(p => {
        p.hs = to.id;
        p.movedDay = G.day;
        delete p.riding;
      });
      // hired hands change bunkhouses, as far as there's room
      const hn = Math.max(0, Math.min(N.hiredN || 0, H(N.from).hired, hiredCap(to) - to.hired));
      H(N.from).hired -= hn;
      to.hired += hn;
      const who = names.map(p => p.name);
      if (hn) who.push(`${hn} hired hand${hn > 1 ? 's' : ''}`);
      if (who.length)
        toast(`The butler drove ${who.join(', ')} from ${H(N.from).name} to ${to.name}${N.why === 'trees' ? ' to cut trees' : ''}.`, '#9fe0a8');
      N.kids = [];
      N.hiredN = 0;
      H(N.from)._plan = 0;
      to._plan = 0;
      N.state = 'park';
      N.path = null;
    }
    return;
  }
  if (N.state === 'park') {
    const o = N.origin;
    const home = homeOf(v);
    if (!N.park) {
      const free = o && o.hs === home.id && !G.vehicles.some(q => q !== v && !q.transit && Math.hypot(q.x - o.x, q.y - o.y) < 1.3);
      N.park = free ? { x: o.x, y: o.y, a: o.a } : parkSpot(home, v);
    }
    if (drive(N.park.x, N.park.y)) {
      v.cond = Math.max(5, v.cond - 0.5 * brandOf(v).wear);
      v.a = N.park.a ?? -Math.PI / 2;
      v.ai = null;
      N.vid = null;
      N.park = null;
      N.state = 'walkBack';
      N.path = null;
      N.x = v.x + 1;
      N.y = v.y;
      N.home = home.id;
    }
    return;
  }
  if (N.state === 'walkBack') {
    const d = houseDoor(G.hs[N.home] || G.hs[0]);
    const r = travel(N, N, d.x, d.y, 3.5 * dt, false);
    if (r === true || r === 'fail') ((N.state = 'idle'), (N.path = null));
  }
}
function butlerStatus() {
  const N = G.butler;
  if (!butlerPickup() && !(N && N.vid)) return 'Needs a pickup truck (Dealership → Hauling).';
  if (!N || !N.on) return 'Not hired. People stay where they live unless you move them yourself.';
  if (butlerHomes().length < 2 && !(G.branches || []).length)
    return 'Hired, but you only have one homestead with a house and no branch families to send people to.';
  const riding = () => {
    const who = (N.kids || []).map(id => person(id)?.name).filter(Boolean);
    if (N.hiredN) who.push(`${N.hiredN} hired hand${N.hiredN > 1 ? 's' : ''}`);
    return who.join(', ');
  };
  if (N.state === 'toPick') return `Driving to ${G.hs[N.from].name} to pick people up.`;
  if (N.state === 'toDrop')
    return `Driving ${riding()} to ${N.to === 'branch' ? 'the train station, bound for a branch family' : G.hs[N.to].name}.`;
  if (N.state === 'walk') return 'Walking to the pickup.';
  if (N.state === 'park' || N.state === 'walkBack') return 'Parking the pickup.';
  const lines = butlerHomes().map(h => {
    const d = workers(h).length - crewNeed(h);
    return `${h.name} ${d > 0 ? '+' + d : d}`;
  });
  const idle = butlerHomes().reduce((s, h) => s + idleHands(h).length, 0);
  return `Watching the balance (workers minus machines): ${lines.join(' · ')}${idle ? ` · ${idle} sitting idle` : ''}`;
}
