// Homestead Dynasty · ledger.js
// The Ledger: family, properties (with P&L), fleet manager, logistics (haul routes and
// bottlenecks), market, help. Also the workshop panel's click handling.
'use strict';
function toggleLedger() {
  if (!G) return;
  ledgerOpen = !ledgerOpen;
  $('ledger').classList.toggle('hidden', !ledgerOpen);
  if (ledgerOpen) renderLedger();
}
function cycleSpeed() {
  G.speed = G.speed === 1 ? 3 : G.speed === 3 ? 8 : 1;
  $('tbSpeed').textContent = G.speed + '×';
}
// a folded "how this works" note
const tip = (title, html) => `<details class="tip"><summary>${title}</summary>${html}</details>`;
function skillBars(p) {
  return `<div class="sk">${SKILLS.map(
    k =>
      `<div title="${k} ${Math.round(p.skills[k])}"><span>${k.slice(0, 4)}</span><i><b style="width:${p.skills[k]}%"></b></i><em>${Math.round(p.skills[k])}</em></div>`,
  ).join('')}</div>`;
}
const FLEET = { hs: 'all', cls: 'all', sort: 'name' };
const sum = o => Object.values(o || {}).reduce((a, c) => a + c, 0);
// tiny map of a parcel for the property cards
function parcelThumb(h) {
  const cvs = document.createElement('canvas'),
    w = h.x1 - h.x0 + 1,
    hh = h.y1 - h.y0 + 1;
  cvs.width = w;
  cvs.height = hh;
  const c = cvs.getContext('2d'),
    img = c.createImageData(w, hh),
    COL = {
      0: [111, 154, 69],
      1: [45, 86, 40],
      2: [122, 106, 67],
      3: [138, 123, 92],
      4: [123, 90, 58],
      5: [94, 64, 38],
      6: [95, 160, 64],
      8: [214, 190, 60],
      9: [185, 164, 106],
      10: [69, 71, 73],
      11: [154, 149, 138],
      12: [58, 123, 191],
      13: [87, 176, 67],
      14: [201, 195, 106],
      15: [111, 159, 66],
      16: [163, 158, 147],
    };
  for (let y = 0; y < hh; y++)
    for (let x = 0; x < w; x++) {
      const i = h.x0 + x + (h.y0 + y) * MW,
        t = G.tiles[i];
      let col = t === T.RIPE ? [216, 178, 74] : COL[t] || [100, 100, 100];
      if (bocc[i]) col = [200, 70, 50];
      const k = (x + y * w) * 4;
      img.data.set([...col, 255], k);
    }
  c.putImageData(img, 0, 0);
  return cvs.toDataURL();
}
function routeEditor(r) {
  const homes = G.hs.filter(h => h.owned);
  const goods = Object.keys(GOODS).filter(g => cargoFor(g));
  const dests = [
    ...BUYERS.filter(b => b.buys.includes(r.good)).map(b => [b.id, b.name]),
    ...homes.filter(h => h.id !== r.from).map(h => [h.id, h.name]),
  ];
  const sel = (k, opts, v) =>
    `<select data-r="${r.id}:${k}">${opts.map(([val, lab]) => `<option value="${val}" ${String(val) === String(v) ? 'selected' : ''}>${esc(lab)}</option>`).join('')}</select>`;
  const busy = hsCrews().find(c => c.job === 'haul' && c.route === r.id && c.state === 'sp');
  return `<tr><td>${sel(
    'from',
    homes.map(h => [h.id, h.name]),
    r.from,
  )}</td><td>${sel(
    'good',
    goods.map(g => [g, GOODS[g].name]),
    r.good,
  )}</td><td>${sel('to', dests, r.to)}</td>
  <td><input type="number" min="0" step="10" value="${r.keep || 0}" data-r="${r.id}:keep" style="width:70px"></td>
  <td><input type="number" min="0" max="150" step="5" value="${r.minPct || 0}" data-r="${r.id}:minPct" style="width:60px">%</td>
  <td>${busy ? `<span class="badge">${esc(crewLabel(busy))}</span>` : routeReady(r) ? '<span class="muted">Ready, waiting for a truck</span>' : `<span class="muted">${Math.round(stock(G.hs[r.from], r.good))} in stock</span>`}</td>
  <td><button data-a="rtoggle:${r.id}">${r.on ? 'On' : 'Off'}</button><button data-a="rdel:${r.id}">Delete</button></td></tr>`;
}
function renderLedger() {
  const b = $('lbody');
  document
    .querySelectorAll('#ledger header [data-a^=tab]')
    .forEach(x => x.classList.toggle('on', x.dataset.a === 'tab:' + ledgerTab));
  if (ledgerTab === 'family') {
    const d = person(G.dynasty);
    const alive = G.people.filter(p => p.alive).sort((a, c) => a.gen - c.gen || a.born - c.born);
    const headless = G.hs.filter(h => h.owned && !h.head);
    b.innerHTML =
      `<div class="pl pl4"><div><span>Generation</span><b>${G.generation}</b><small>${alive.length} family alive</small></div><div><span>Head of the family</span><b>${d ? esc(d.name) : 'none'}</b><small>${d ? 'age ' + ageOf(d) : ''}</small></div><div><span>Legacy score</span><b>${legacy().toLocaleString()}</b><small>land, family, buildings, money</small></div><div><span>Beds</span><b>${G.hs.filter(h => h.owned).reduce((a, h) => a + familyAt(h).length, 0)}/${G.hs.filter(h => h.owned).reduce((a, h) => a + bedsAt(h), 0)}</b><small>${G.hs
    .filter(h => h.owned)
    .map(h => `${esc(h.name)} ${familyAt(h).length}/${bedsAt(h)}${familyAt(h).length >= bedsAt(h) ? ' full' : ''}`)
    .join(' · ')}</small></div></div>
  ${tip(
    'How the family works',
    `<p>Kids help from age 10 and work fully from 16. At 18 they can found their own homestead on land you own. Family work is free: only food (${fmt(ECON.foodAdult)}/day per adult, ${fmt(ECON.foodKid)} per child).</p><p>A full homestead has no new babies: build a Family Cottage (sleeps 6) to grow. Young adults with nothing to do, or a crowded house, may move to town on their own unless you mark them Keep home. The family head's own children always stay.</p>${(G.branches || []).length ? '' : `<p>Family too big to feed? Any adult who doesn't run a homestead can <b>Start a branch</b>: they leave with their spouse and unmarried kids, you pay for their land (${fmt(BRANCH_BASE)} + ${fmt(BRANCH_PER)} a person), and they send money home every year.</p>`}${G.townKin ? `<p>${G.townKin} grown kids live in town; you send them ${fmt(G.townKin * TOWN_PAY)} a year.</p>` : ''}`,
  )}
  <div class="crd" style="margin:0 0 12px"><label class="check"><input type="checkbox" data-a="butler" ${G.butler && G.butler.on ? 'checked' : ''} ${!butlerPickup() && !(G.butler && G.butler.on) ? 'disabled' : ''}> Butler · ${fmt(BUTLER_WAGE)}/day</label><p class="muted" style="margin:4px 0 0">${esc(butlerStatus())}</p>${tip('What the butler does', `<p>Chauffeurs people in the pickup, ${BUTLER_SEATS} seats a trip, from a homestead with more hands than machines to one that's short-handed: hired hands (if the new place has bunk room), older kids, single adults, and married workers with their spouse and children (if the new place has the beds). Hands sitting idle get driven to a homestead with trees to cut (Forestry, Harvest timber or Clear new land on). Once you have a branch family, spare single adults get put on the train to join it. Homestead heads, the family head's household and anyone marked Keep home always stay put.</p>`)}</div>
  ${(G.branches || []).length ? branchCard() : ''}
  <table class="stack"><thead><tr><th>Name</th><th>Age</th><th>Role</th><th>Lives at</th><th>Skills</th><th>Actions</th></tr></thead><tbody>` +
      alive
        .map(p => {
          const a = ageOf(p);
          const headOf = G.hs.find(h => h.head === p.id);
          const pl = activePl().find(x => x.pid === p.id);
          const role =
            (p.id === G.dynasty ? 'Family head · ' : '') +
            (headOf
              ? `Runs ${headOf.name}`
              : p.retired
                ? 'Retired mentor'
                : a < 10
                  ? 'Child'
                  : a < 16
                    ? 'Helper'
                    : p.inlaw
                      ? 'Married in'
                      : 'Worker') +
            (pl ? ` · <b style="color:${pl.idx ? '#1d6fb8' : '#b85a00'}">P${pl.idx + 1}</b>` : '');
          let act = '';
          if (a >= 16 && !p.retired)
            activePl().forEach(x => {
              if (x.pid !== p.id) act += `<button data-a="play:${x.idx}:${p.id}">P${x.idx + 1} plays</button>`;
            });
          if (d && ageOf(d) >= 50 && p.id !== G.dynasty && a >= 18 && !p.inlaw && p.parents.includes(G.dynasty))
            act += `<button data-a="heir:${p.id}">Make heir</button>`;
          if (a >= 18 && !headOf && !p.retired && p.id !== G.dynasty)
            headless.forEach(
              h =>
                (act += `<button data-a="found:${p.id}:${h.id}">Found ${esc(h.name)}${hasB(h, d => d === BTYPES.house) ? '' : ' (' + fmt(BTYPES.house.price) + ')'}</button>`),
            );
          if (a >= 10 && !headOf && p.id !== G.dynasty && !p.retired)
            act += `<button data-a="move:${p.id}">Move</button>`;
          if (a >= 14 && !headOf && p.id !== G.dynasty)
            act += `<button data-a="keep:${p.id}" title="Kept people never move to town, and the butler never moves them">${p.keep ? 'Kept home ✓' : 'Keep home'}</button>`;
          const bg = branchGroup(p);
          if (bg && (!p.inlaw || !bg.some(q => q.id === p.spouse)))
            act += `<button data-a="branchpick:${p.id}">Start a branch (${bg.length})</button>`;
          return `<tr><td><b>${esc(p.name)}</b><div class="muted">${p.sex === 'm' ? '♂' : '♀'} gen ${p.gen}</div></td><td class="n">${a}</td><td>${role}</td><td>${p.riding ? 'In the pickup with the butler' : esc(G.hs[p.hs].name)}</td><td>${skillBars(p)}</td><td>${act}</td></tr>${BRANCH_PICK === p.id ? `<tr id="branchRow"><td colspan="6">${branchConfirm()}</td></tr>` : ''}`;
        })
        .join('') +
      '</tbody></table>';
  } else if (ledgerTab === 'money') {
    const f = G.flow || { in: {}, out: {} },
      lf = G.lastFlow || { in: {}, out: {} };
    const cats = d => [...new Set([...Object.keys(f[d]), ...Object.keys(lf[d])])].sort((a, b) => (lf[d][b] || f[d][b] || 0) - (lf[d][a] || f[d][a] || 0));
    const max = Math.max(1, ...Object.values(f.in), ...Object.values(f.out), ...Object.values(lf.in), ...Object.values(lf.out));
    const row = (d, k) =>
      `<tr><td>${esc(k)}</td><td class="n">${fmt(f[d][k] || 0)}</td><td><span class="bar" style="width:140px"><i style="width:${((f[d][k] || 0) / max) * 100}%;background:${d === 'in' ? '#2e7d4f' : '#b03a2e'}"></i></span></td><td class="n muted">${fmt(lf[d][k] || 0)}</td></tr>`;
    const tot = o => Object.values(o).reduce((a, c) => a + c, 0);
    const food = G.people.filter(p => p.alive).reduce((s2, p) => s2 + (ageOf(p) < 16 ? ECON.foodKid : ECON.foodAdult), 0);
    const wages = G.hs.reduce((s2, h) => s2 + (h.owned ? h.hired * wageOf(h) : 0), 0);
    const up = G.hs.reduce((s2, h) => s2 + (h.owned ? upkeep(h) : 0), 0);
    const mech = (G.mech && G.mech.on ? MECH_WAGE : 0) + (G.butler && G.butler.on ? BUTLER_WAGE : 0);
    const daily = food + wages + up + mech;
    const kids = G.people.filter(p => p.alive && ageOf(p) < 16).length,
      adults = G.people.filter(p => p.alive && ageOf(p) >= 16).length;
    b.innerHTML =
      `<div class="pl" style="max-width:640px"><div><span>Income this year</span><b>${fmt(tot(f.in))}</b><small>last year ${fmt(tot(lf.in))}</small></div><div><span>Costs this year</span><b>${fmt(tot(f.out))}</b><small>last year ${fmt(tot(lf.out))}</small></div><div><span>Net</span><b class="${tot(f.in) - tot(f.out) < 0 ? 'neg' : ''}">${fmt(tot(f.in) - tot(f.out))}</b><small>last year ${fmt(tot(lf.in) - tot(lf.out))}</small></div></div>` +
      `<h3>Fixed costs: ${fmt(daily)}/day · about ${fmt(daily * YEAR_DAYS)}/year</h3><p class="muted">Family food ${fmt(food)}/day (${adults} adults, ${kids} children) · hired hands ${fmt(wages)}/day · building upkeep ${fmt(up)}/day${mech ? ` · mechanic and butler ${fmt(mech)}/day` : ''}</p>` +
      tip('What counts where', `<p>Fixed costs are paid every day, harvest or not. Everything else (fuel, seed, fertilizer, feed, repairs) is only spent when work gets done.</p><p>Income: grain, corn, forestry and livestock are sales (including what overflowed at the harvest-glut price). Costs: machines, build and land are purchases.</p>`) +
      `<table><thead><tr><th>Income</th><th>This year</th><th></th><th>Last year</th></tr></thead><tbody>${cats('in').map(k => row('in', k)).join('') || '<tr><td class="muted" colspan="4">Nothing sold yet this year.</td></tr>'}</tbody></table>` +
      `<table style="margin-top:10px"><thead><tr><th>Costs</th><th>This year</th><th></th><th>Last year</th></tr></thead><tbody>${cats('out').map(k => row('out', k)).join('')}</tbody></table>`;
  } else if (ledgerTab === 'homes') {
    b.innerHTML =
      tip('How homesteads run', '<p>Each homestead runs on standing orders. Workers there follow them, using machines parked on that land. A year with 50%+ of revenue in one area earns a Specialist tier. Profit and loss is for this year so far (last year in brackets).</p>') +
      '<div class="cards">' +
      G.hs
        .map(h => {
          if (!h.owned)
            return `<div class="crd"><img class="thumbmap" src="${parcelThumb(h)}" alt=""><h3>${esc(h.name)}</h3><p>${(h.x1 - h.x0 + 1) * (h.y1 - h.y0 + 1)} acres · For sale</p><button class="go" data-a="buyhs:${h.id}" ${G.money < h.price ? 'disabled' : ''}>Buy for ${fmt(h.price)}</button></div>`;
          const hd = h.head && person(h.head);
          const ws = workers(h);
          const rev = sum(h.rev),
            cost = sum(h.cost),
            lr = sum(h.lastRev),
            lc = sum(h.lastCost);
          const asg =
            (h.crew || [])
              .filter(c => c.w)
              .map(c => `${c.w.p ? esc(c.w.p.name) : 'Hired hand'}: ${crewLabel(c)}`)
              .join('<br>') || '<span class="muted">Idle: no work fits the orders, season or machines here</span>';
          const bl = bldsOf(h).map(x => BTYPES[x.t].name);
          const counts = {};
          bl.forEach(n => (counts[n] = (counts[n] || 0) + 1));
          return `<div class="crd"><img class="thumbmap" src="${parcelThumb(h)}" alt=""><h3>${esc(h.name)} ${h.tier ? `<span class="badge">${SPEC_NAME[h.spec]} Specialist ${'I'.repeat(h.tier)}</span>` : ''}</h3>
  <div class="pl"><div><span>Revenue</span><b>${fmt(rev)}</b><small>(${fmt(lr)})</small></div><div><span>Costs</span><b>${fmt(cost)}</b><small>(${fmt(lc)})</small></div><div><span>Profit</span><b class="${rev - cost < 0 ? 'neg' : ''}">${fmt(rev - cost)}</b><small>(${fmt(lr - lc)})</small></div></div>
  <p><button class="go" data-a="shop:${h.id}">Workshop</button><button data-a="bmode:${h.id}">Build &amp; layout</button><button data-a="dealer:${h.id}">Dealership</button></p>
  <h4>What to farm</h4><div class="seg">${planButtons(h, 'data-a')}</div>${planWarn(h)}
  <div class="toggles"><button class="tg ${h.timber || planOf(h) === 'forestry' ? 'yes' : ''}" data-a="timber:${h.id}" title="Machines fell the trees for logs but leave the stumps, so the bush grows back for the next cut. Always on for a Forestry homestead.">Harvest timber (stumps regrow)</button><button class="tg ${h.clear && !h.timber && planOf(h) !== 'forestry' ? 'yes' : ''}" data-a="clear:${h.id}" title="Fell, grind stumps, mulch and pick rocks to turn bush into farmland for good">Clear new land</button><button class="tg ${h.fert === false ? '' : 'yes'}" data-a="fert:${h.id}">Fertilize</button><button class="tg ${h.spray === false ? '' : 'yes'}" data-a="spray:${h.id}">Spray weeds</button><button class="tg ${h.autoLogs === false ? '' : 'yes'}" data-a="autologs:${h.id}" title="A contractor buys logs from the base pile">Sell logs to contractor</button></div>
  <h4>People</h4><p>Head <b>${hd ? esc(hd.name) : 'none'}</b> · ${ws.length} workers (${h.hired}/${hiredCap(h)} hired at ${fmt(wageOf(h))}/day) <button data-a="hire:${h.id}:1" ${h.hired >= hiredCap(h) ? 'disabled' : ''}>+ Hire</button><button data-a="hire:${h.id}:-1" ${h.hired ? '' : 'disabled'}>− Let go</button></p>
  <dl class="kv"><dt>Storage</dt><dd>${storageLine(h)}</dd><dt>Buildings</dt><dd>${
    Object.entries(counts)
      .map(([n, k]) => (k > 1 ? `${n} ×${k}` : n))
      .join(', ') || 'none'
  } · upkeep ${fmt(upkeep(h))}/day</dd><dt>Costs</dt><dd>${
    Object.entries(h.cost || {})
      .map(([k, v]) => `${k} ${fmt(v)}`)
      .join(' · ') || 'none yet'
  }</dd></dl>
  ${anyBarn(h) || anyAnimals(h) ? `<h4>Livestock</h4>${livestockPanel(h, 'data-a')}` : ''}
  <h4>Working now</h4><p style="font-size:13px;margin:0">${asg}</p></div>`;
        })
        .join('') +
      '</div>';
  } else if (ledgerTab === 'fleet') {
    const loc = o => {
      if (o.transit) return o.transit.carried ? 'On your lowboy' : 'On the lowboy to ' + G.hs[o.transit.to].name;
      const here = G.hs.find(h => inParcel(o, h)),
        home = homeOf(o);
      return home && here === home ? home.name : `${home ? home.name + ' machine, ' : ''}${here ? 'now at ' + here.name : 'on the road'}`;
    };
    let vs = G.vehicles.filter(
      v =>
        (FLEET.hs === 'all' || (homeOf(v) && String(homeOf(v).id) === FLEET.hs)) &&
        (FLEET.cls === 'all' || VEH[v.type].cls === FLEET.cls),
    );
    const sorts = {
      name: (a, c) => vName(a).localeCompare(vName(c)),
      cond: (a, c) => a.cond - c.cond,
      value: (a, c) => vehVal(c) - vehVal(a),
      hp: (a, c) => VEH[c.type].hp - VEH[a.type].hp,
    };
    vs.sort(sorts[FLEET.sort]);
    const total = G.vehicles.reduce((s, v) => s + vehVal(v), 0) + G.impls.reduce((s, m) => s + implVal(m), 0);
    const status = v =>
      v.driver !== null
        ? 'Driven by P' + (v.driver + 1)
        : v.ai
          ? v.ai.key === 'mech'
            ? 'With the mechanic'
            : v.ai.key === 'butler'
              ? 'Chauffeuring (butler)'
            : v.ai.key.startsWith('lowboy')
              ? 'Waiting for the lowboy'
              : 'Working'
          : v.transit
            ? 'In transit'
            : 'Parked';
    const opt = (k, list, cur) =>
      `<select data-f="${k}">${list.map(([v, l]) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    b.innerHTML =
      `<div class="crd" style="margin-bottom:12px"><label class="check"><input type="checkbox" data-a="mech" ${G.mech && G.mech.on ? 'checked' : ''}> Head Mechanic · ${fmt(MECH_WAGE)}/day</label><p class="muted" style="margin:4px 0 0">${esc(mechStatus())}</p><details class="tip" style="margin:8px 0 0"><summary>What the mechanic does</summary><p>Brings any machine used in the last year that drops under ${MECH_AT}% to the nearest Repair Shop, services it, and returns it. In winter he overhauls every machine used that year to 100%, ready for spring. Workers bring in machines that drop under ${MECH_PULL}% at the end of a pass and leave them for the mechanic. Worn machines burn up to 60% more fuel, worn combines lose up to 20% of the grain, and under ${BREAK_AT}% they break down in the field. Topping up early costs far less per point than rebuilding a wreck.</p></details></div>` +
      `<div class="fleet-bar"><b>${G.vehicles.length} machines · ${G.impls.length} implements · resale value ${fmt(total)}</b>
      ${opt('hs', [['all', 'All homesteads'], ...G.hs.filter(h => h.owned).map(h => [String(h.id), h.name])], FLEET.hs)}
      ${opt('cls', [['all', 'All types'], ...Object.entries(CLASSES).map(([k, c]) => [k, c.name])], FLEET.cls)}
      ${opt(
        'sort',
        [
          ['name', 'Sort: name'],
          ['cond', 'Sort: worst condition'],
          ['value', 'Sort: value'],
          ['hp', 'Sort: horsepower'],
        ],
        FLEET.sort,
      )}
      <button class="go" data-a="dealer:${G.hs.find(h => h.owned).id}">Dealership</button></div>` +
      `<div class="fleet">` +
      vs
        .map(v => {
          const m = implOf(v),
            B = brandOf(v),
            h = homeOf(v);
          const dest = G.hs.filter(o => o.owned && o !== h);
          return `<div class="fl-card" style="--bc:${B.c1}"><div class="fl-art">${ART.veh(v.type)}</div><div class="fl-info"><b>${vName(v)}</b><span>${loc(v)} · ${status(v)}</span>
          <div class="st"><span>Condition</span><i><b style="width:${v.cond}%;background:${v.cond < 35 ? '#c0392b' : v.cond < 60 ? '#e0a030' : '#2e7d4f'}"></b></i><em>${Math.round(v.cond)}%</em></div>${v.cond < 90 ? `<span class="muted" style="color:${v.cond < BREAK_AT ? '#9b1c0e' : ''}">Wear: +${Math.round(60 * wornK(v))}% fuel${tankCap(v) ? `, −${Math.round(20 * wornK(v))}% grain` : ''}${v.cond < BREAK_AT ? ', breaking down' : ''} · shop repair ${fmt(repairCost(v))}${v.breaks ? ` · ${v.breaks} breakdowns` : ''}</span>` : ''}
          <span class="muted">${VEH[v.type].hp} hp · ${Math.round(v.hours || 0)} h${m ? ' · ' + IMPL[m.type].name : ''}${v.load ? ` · ${Math.round(v.load.n)} ${CROPS[v.load.c].name.toLowerCase()}` : ''}${v.cargoN ? ` · ${Math.round(v.cargoN)} ${GOODS[v.cargo].name.toLowerCase()}` : ''}</span>
          <div class="fl-act">${!v.transit ? `<button data-a="ffind:${v.id}">Find</button>` : ''}${v.driver === null && !v.transit ? `<button data-a="ftow:${v.id}" title="A tow truck brings it back to its parking spot at home. Any load stays on board.">Tow home ${fmt(TOW_FEE)}</button>` : ''}${v.driver === null && !v.ai && !v.transit ? `<button data-a="fsell:${v.id}">Sell ${fmt(vehVal(v))}</button>${dest.map(o => `<button data-a="fship:${v.id}:${o.id}">Ship → ${esc(o.name)}</button>`).join('')}` : ''}</div></div></div>`;
        })
        .join('') +
      `</div><h3 style="margin-top:14px">Implements</h3><div class="fleet">` +
      G.impls
        .filter(
          m =>
            FLEET.hs === 'all' ||
            (m.yard !== null && String(m.yard) === FLEET.hs) ||
            (m.veh && homeOf(vehById(m.veh)) && String(homeOf(vehById(m.veh)).id) === FLEET.hs),
        )
        .map(m => {
          const where = m.transit
            ? 'In transit'
            : m.yard !== null
              ? G.hs[m.yard].name + ' workshop'
              : 'On ' + vName(vehById(m.veh) || { type: 'compact' });
          return `<div class="fl-card sm" style="--bc:${BRANDS[IMPL[m.type].brand].c1}"><div class="fl-art">${ART.impl(m.type)}</div><div class="fl-info"><b>${iName(m)}</b><span>${where}</span><span class="muted">${JOBS[IMPL[m.type].job].name} · ${IMPL[m.type].w} wide · needs ${IMPL[m.type].minHp} hp</span>${m.yard !== null && !m.reserved ? `<div class="fl-act"><button data-a="isell:${m.id}">Sell ${fmt(implVal(m))}</button></div>` : ''}</div></div>`;
        })
        .join('') +
      '</div>';
  } else if (ledgerTab === 'logi') {
    const bn = bottlenecks();
    b.innerHTML =
      `<h3>Bottlenecks</h3>` +
      (bn.length
        ? `<ul class="bn">${bn.map(([h, t]) => `<li><b>${esc(h.name)}:</b> ${esc(t)}</li>`).join('')}</ul>`
        : '<p class="muted">Nothing is backing up right now.</p>') +
      `<h3 style="margin-top:12px">Haul routes</h3>` +
      tip('How routes work', `<p>A route sends a worker with a matching truck whenever there's enough in stock. Grain trucks haul grain, log trucks haul logs and lumber. Selling at a buyer in town pays full price; the contract hauler on the Market tab pays less. "Keep" leaves that much in storage; "Min price" waits for the market to reach that % of normal.</p>`) +
      `<table><thead><tr><th>From</th><th>Cargo</th><th>To</th><th>Keep</th><th>Min price</th><th>Status</th><th></th></tr></thead><tbody>` +
      ((G.routes || []).map(routeEditor).join('') || '<tr><td colspan="7" class="muted">No routes yet.</td></tr>') +
      `</tbody></table><p><button class="go" data-a="rnew">+ New route</button></p>` +
      `<h3 style="margin-top:12px">Trucks</h3><p>${
        G.vehicles
          .filter(v => VEH[v.type].cls === 'truck')
          .map(
            v =>
              `${vName(v)} at ${esc((G.hs.find(h => inParcel(v, h)) || { name: 'the road' }).name)}${v.cargoN ? ` · carrying ${Math.round(v.cargoN)} ${GOODS[v.cargo].name.toLowerCase()}` : ''}`,
          )
          .join('<br>') ||
        '<span class="muted">No trucks yet. Grain trucks and log trucks are in the Dealership under Hauling.</span>'
      }</p>` +
      `<h3 style="margin-top:12px">Storage by homestead</h3><p>${G.hs
        .filter(h => h.owned)
        .map(h => `<b>${esc(h.name)}</b>: ${storageLine(h)}`)
        .join('<br>')}</p>`;
  } else if (ledgerTab === 'market') {
    const rows = Object.keys(GOODS).map(g => {
      const st = G.hs.reduce((s, h) => s + (h.owned ? stock(h, g) : 0), 0),
        mult = GOODS[g].crop
          ? G.market[CROPS[GOODS[g].crop].key]
          : g === 'logs'
            ? G.market.timber
            : g === 'lumber'
              ? G.market.lumber || 1
              : 1;
      const buyer = BUYERS.find(b => b.buys.includes(g));
      return `<tr><td>${GOODS[g].name}</td><td class="n">${fmt(goodPrice(g))}</td><td class="n">${Math.round(mult * 100)}%</td><td class="n">${Math.round(st)}</td><td>${buyer ? esc(buyer.name) : '—'}</td><td><button data-a="csell:${g}" ${st < 1 ? 'disabled' : ''}>Contract sell (${Math.round(contractRate(g) * 100)}%)</button></td></tr>`;
    });
    b.innerHTML = `<table><thead><tr><th>Good</th><th>Price / unit</th><th>vs normal</th><th>In storage</th><th>Buyer in town</th><th></th></tr></thead><tbody>${rows.join('')}</tbody></table>
  ${tip('Selling and inputs', `<p>Truck it to the buyer for full price (drive it yourself or set a haul route), or let a contract hauler take it from your yards for less. Without grain bins, harvests sell straight away at 85%. Grain from bins touching a Grain Dryer sells for up to 8% more. Felled logs left in the bush go to a contractor at 55% unless a skidder brings them in.</p>
  <p>Inputs: seed per tile wheat ${fmt(8)}, canola ${fmt(12)}, corn ${fmt(15)}, pasture ${fmt(5)} · fertilizer ${fmt(ECON.fertCost)} (+30% yield) · spray ${fmt(ECON.sprayCost)} (weeds cost 35% of yield). Canola must be swathed. Corn needs a corn head.</p><p>Livestock: pigs and hens eat grain from your bins (corn first); without it you buy feed.</p>`)}
  ${season() === 3 ? '<p><button class="go" data-a="skipwinter">Skip to spring</button></p>' : ''}`;
  } else {
    b.innerHTML = `<h3>How it works</h3><ul>
 <li><b>Land prep chain:</b> Forest → fell (chainsaw / feller; logs stay in the bush) or mulch → Stumps → grind → Rough → rock picker → Soil → till → Tilled → fertilize → seed → spray weeds → harvest → Stubble.</li>
 <li><b>Machines scale:</b> horsepower decides which implements a machine can run. Wider tools cover more ground. Brands differ: Brindle is cheap but wears fast, Fieldmark is the reliable workhorse, Redline is fast premium iron, Ironwood is heavy forestry and haul gear.</li>
 <li><b>Harvest logistics:</b> combines have tanks. When full they stop and wait for a grain cart, or drive to the bins themselves. Bins fill up; trucks haul grain to the Prairie Pool Elevator in town for full price.</li>
 <li><b>Logs:</b> felled logs lie in the bush. Skidders and forwarders bring them to a Log Landing; log trucks take them (or Sawmill lumber) to the Tall Pine Sawmill.</li>
 <li><b>Livestock:</b> each animal needs its own building (Build &amp; layout → Livestock) and hands to tend it. Cattle, sheep and goats graze Pasture (goats also browse grass, stumps and rocky ground) and eat hay all winter: mow and bale in summer or you buy feed. Pigs and hens need no grass but eat grain from your bins, so a farm with corn in the bins feeds them for free. Sheep pay a wool cheque each summer; pigs farrow every season.</li>
 <li><b>Base building:</b> Build mode lets you pave more yard and place sheds, bins, dryers, shops, barns, landings and more. The door is the bottom middle. Layout matters: the closer bins and sheds are to the fields and doors, the less driving. A shop touching a shed repairs faster; bins touching a dryer earn more.</li>
 <li><b>Seasons:</b> 12 days each. Plant in spring and early summer. Frost on day 36 kills anything left in the field.</li>
 <li><b>Labour:</b> family works free; hired hands cost wages and need housing (3 per homestead, +4 per Bunkhouse).</li>
 <li><b>Generations:</b> kids grow up, marry and have kids. From about 58 the head names an heir.</li>
 <li><b>Network:</b> buy land, have an adult child found a homestead, set its plan, haul between homesteads, ship machines by contract or your own lowboy.</li></ul>
 <h3>Controls</h3><p>P1: WASD · E interact · Space implement / load / sell · Q seed. P2: Arrows · Enter · Right Shift · /. Tab ledger · T speed · P pause. Click a yard for its workshop. Controllers: A interact · X implement · Y seed · Start ledger.</p>
 <p><b>Phone mode</b> (on-screen joystick and buttons): <button data-a="phone">${TOUCH.on ? 'On' : 'Off'}</button> · Zoom: <button data-a="zoom:-">−</button><button data-a="zoom:+">+</button> (also − and + keys)</p>
 <h3>This farm</h3><p class="muted">Every farm is its own save profile. It saves by itself every other day; the title screen lists your farms to continue, export or delete.</p>
 <p><button data-a="save">Save now</button> <button data-a="savecopy" title="Keep this point as a separate farm you can go back to">Save a copy</button> <button data-a="quit">Save &amp; switch farm</button> ${LEDGER_DEL ? `<button class="danger" data-a="delfarm">Delete ${esc(G.family)} for good</button> <button data-a="nodel">Keep it</button>` : `<button data-a="askdel">Delete this farm</button>`}</p>`;
  }
}
$('ledger').addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.f) {
    FLEET[t.dataset.f] = t.value;
    renderLedger();
    return;
  }
  if (t.dataset.r) {
    const [id, k] = t.dataset.r.split(':');
    const r = G.routes.find(q => q.id === +id);
    if (!r) return;
    if (k === 'from') r.from = +t.value;
    else if (k === 'good') {
      r.good = t.value;
      const okTo = BUYERS.find(b => b.buys.includes(r.good));
      if (typeof r.to === 'string' && !buyerById(r.to).buys.includes(r.good)) r.to = okTo ? okTo.id : r.from;
    } else if (k === 'to') r.to = /^\d+$/.test(t.value) ? +t.value : t.value;
    else r[k] = Math.max(0, +t.value || 0);
    G.hs.forEach(h => (h._plan = 0));
    renderLedger();
  }
});
$('ledger').addEventListener('click', e => {
  const t = e.target.closest('[data-a]');
  if (!t) return;
  const [a, x, y] = t.dataset.a.split(':');
  if (a === 'tab') ledgerTab = x;
  else if (a === 'close') {
    toggleLedger();
    return;
  } else if (a === 'buyhs') {
    const h = G.hs[+x];
    if (G.money >= h.price) {
      G.money -= h.price;
      spendLog(null, 'land', h.price);
      h.owned = true;
      h.clear = false;
      rebuildOcc();
      toast(`You bought ${h.name}. Found a homestead there or hire hands to work it.`, '#ffd27a');
    }
  } else if (a === 'hire') {
    const h = G.hs[+x];
    h.hired = clamp(h.hired + +y, 0, hiredCap(h));
    h._plan = 0;
  } else if (a === 'plan') setPlan(G.hs[+x], y);
  else if (a === 'butler') {
    G.butler = G.butler || { on: false };
    if (!G.butler.on && !butlerPickup()) return toast('Buy a pickup truck first.');
    G.butler.on = !G.butler.on;
    if (!G.butler.on) butlerAbort(G.butler);
    toast(G.butler.on ? 'Butler hired.' : 'Butler let go.');
  } else if (a === 'mech') {
    G.mech = G.mech || { on: false };
    G.mech.on = !G.mech.on;
    if (!G.mech.on) mechAbort(G.mech);
    toast(G.mech.on ? 'Head Mechanic hired.' : 'Head Mechanic let go.');
  } else if (a === 'timber') {
    const h = G.hs[+x];
    if (planOf(h) === 'forestry' && !h.timber) {
      toast('Forestry homesteads always leave the stumps to regrow.');
      return;
    }
    h.timber = !h.timber;
    if (h.timber) h.clear = false;
    h._plan = 0;
    toast(h.timber ? `${h.name}: crews fell timber and leave the stumps to grow back. No grinding or mulching.` : `${h.name}: timber harvest off.`);
  } else if (['clear', 'fert', 'spray', 'autologs'].includes(a)) {
    const h = G.hs[+x],
      k = a === 'autologs' ? 'autoLogs' : a;
    h[k] = a === 'clear' ? !h.clear : h[k] === false;
    if (a === 'clear' && h.clear) h.timber = false;
    h._plan = 0;
  } else if (a === 'shop' || a === 'bmode' || a === 'dealer') {
    toggleLedger();
    const h = G.hs[+x];
    if (a === 'shop') openShop(h);
    else if (a === 'bmode') openBuild(h);
    else openDealer(h);
    return;
  } else if (a === 'herd') {
    herdAction(G.hs[+x], y, t.dataset.a.split(':')[3]);
  } else if (a === 'csell') contractSell(x);
  else if (a === 'phone') setPhone(!TOUCH.on);
  else if (a === 'zoom') setZoom(ZOOM + (x === '+' ? 0.15 : -0.15));
  else if (a === 'ffind') {
    G.ping = { id: +x, until: performance.now() + 12000 };
    toggleLedger();
  } else if (a === 'ftow') {
    const v = vehById(+x);
    if (v) towHome(v);
  } else if (a === 'fsell') {
    const v = vehById(+x);
    if (v) sellVeh(v);
  } else if (a === 'isell') {
    const m = implById(+x);
    if (m) sellImpl(m);
  } else if (a === 'fship') {
    const v = vehById(+x);
    if (v) hasLowboy() && VEH[v.type].cargo !== 'machine' ? queueLowboy(v, +y) : shipVeh(v, +y);
  } else if (a === 'rnew') {
    const h = G.hs.find(q => q.owned);
    G.routes = G.routes || [];
    G.routes.push({ id: G.nextId++, from: h.id, good: 'wheat', to: 'elev', keep: 0, minPct: 0, on: true });
  } else if (a === 'rdel') {
    const r = G.routes.find(q => q.id === +x);
    if (r) (G.noAuto = G.noAuto || []).push(r.from + ':' + r.good);
    G.routes = G.routes.filter(r => r.id !== +x);
  }
  else if (a === 'rtoggle') {
    const r = G.routes.find(q => q.id === +x);
    if (r) r.on = !r.on;
  } else if (a === 'found') {
    foundHomestead(+x, +y);
    G.hs.forEach(h => (h._plan = 0));
  } else if (a === 'heir') makeHeir(+x);
  else if (a === 'play') {
    G.pl[+x].pid = +y;
  } else if (a === 'keep') {
    const p = person(+x);
    if (p) p.keep = !p.keep;
  } else if (a === 'branchpick') BRANCH_PICK = +x;
  else if (a === 'branchno') BRANCH_PICK = null;
  else if (a === 'branchgo') {
    sendBranch(+x);
    BRANCH_PICK = null;
  } else if (a === 'move') {
    const p = person(+x);
    const opts = G.hs.filter(h => h.owned && hasB(h, d => d === BTYPES.house));
    const i = opts.findIndex(h => h.id === p.hs);
    p.hs = opts[(i + 1) % opts.length].id;
    G.hs.forEach(h => (h._plan = 0));
  } else if (a === 'skipwinter') {
    while (season() === 3) {
      G.day = Math.floor(G.day) + 1;
      dayTick();
    }
    toast('Spring has come.');
  } else if (a === 'save') {
    if (save()) toast('Saved');
  } else if (a === 'quit') {
    save();
    toggleLedger();
    showTitle();
  } else if (a === 'savecopy') {
    const keep = G.profile;
    G.profile = null;
    const ok = save();
    const copy = G.profile;
    G.profile = keep;
    if (ok) {
      const list = profiles(),
        c = list.find(p => p.id === copy);
      if (c) {
        c.name = G.family + ' (copy, Year ' + year() + ')';
        writeProfiles(list);
      }
      toast('Saved a copy. Find it on the title screen.');
    }
  } else if (a === 'askdel') LEDGER_DEL = true;
  else if (a === 'nodel') LEDGER_DEL = false;
  else if (a === 'delfarm') {
    LEDGER_DEL = false;
    deleteProfile(G.profile);
    toggleLedger();
    G = null;
    showTitle();
    return;
  }
  renderLedger();
  if (a === 'branchpick') {
    const r = document.getElementById('branchRow');
    if (r) r.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
});
$('shop').addEventListener('click', e => {
  const t = e.target.closest('[data-s]');
  if (!t || !shopH) return;
  const [a, x, y] = t.dataset.s.split(':');
  const h = shopH;
  if (a === 'close') return closeShop();
  if (a === 'dealer') return (closeShop(), openDealer(h));
  if (a === 'build') return openBuild(h);
  if (a === 'plan') setPlan(G.hs[+x], y);
  else if (a === 'sellimp') {
    const m = implById(+x);
    if (m) sellImpl(m);
  } else if (a === 'sellveh') {
    const v = vehById(+x);
    if (v) sellVeh(v);
  } else if (a === 'unhitch') {
    const v = vehById(+x);
    if (v) unhitchVeh(v);
  } else if (a === 'sendimp') {
    const m = implById(+x);
    if (m) shipImpl(m, +y);
  } else if (a === 'sendveh') {
    const v = vehById(+x);
    if (v) shipVeh(v, +y);
  } else if (a === 'lowboy') {
    const v = vehById(+x);
    if (v) queueLowboy(v, +y);
  } else if (a === 'herd') herdAction(h, x, y);
  h._plan = 0;
  renderShop();
});
let views = [];
function worldAt(cx, cy) {
  for (const v of views)
    if (cx >= v.vx && cx < v.vx + v.vw && cy >= v.vy && cy < v.vy + v.vh)
      return { x: ((cx - v.vx) / v.z + v.cx) / TS, y: ((cy - v.vy) / v.z + v.cy) / TS };
  return null;
}
let BRANCH_PICK = null,
  LEDGER_DEL = false;
function branchConfirm() {
  const p = BRANCH_PICK != null && person(BRANCH_PICK),
    g = p && branchGroup(p);
  if (!g) return '';
  const cost = branchCost(g),
    pay = 1000 + 400 * g.length,
    food = g.reduce((s, q) => s + (ageOf(q) < 16 ? ECON.foodKid : ECON.foodAdult), 0);
  return `<div class="crd" style="margin:4px 0;border:2px solid #b8860b"><b>Start a new homestead network far away</b>
      <p>Leaving: ${g.map(q => `<b>${esc(q.name)}</b> (${ageOf(q)})`).join(', ')}</p>
      <p>Land for them costs <b>${fmt(cost)}</b> now. They stop eating at your table (saves ${fmt(food)}/day, about ${fmt(food * YEAR_DAYS)}/year) and stop working here. From next year they send home about <b>${fmt(pay)}/year</b>, growing 4% a year as they settle.</p>
      <button class="go" data-a="branchgo:${p.id}" ${G.money < cost ? 'disabled' : ''}>${G.money < cost ? `Need ${fmt(cost)}` : `Send them off · ${fmt(cost)}`}</button> <button data-a="branchno">Cancel</button></div>`;
}
function branchCard() {
  const bs = G.branches || [];
  if (bs.length)
    return `<div class="crd" style="margin:8px 0"><b>Branch families</b> · sending home ${fmt(bs.reduce((s, b) => s + (year() > b.year ? branchPay(b) : 0), 0))}/year<table style="margin-top:6px"><thead><tr><th>Branch</th><th>Founded</th><th>People</th><th>This year</th><th>Sent so far</th></tr></thead><tbody>${bs
      .map(b => `<tr><td>${esc(b.founder)}'s line at ${esc(b.place)}</td><td>Year ${b.year}</td><td class="n">${b.members}</td><td class="n">${fmt(branchPay(b))}</td><td class="n">${fmt(b.sent)}</td></tr>`)
      .join('')}</tbody></table></div>`;
  return `<p class="muted">Family too big to feed? Any adult who doesn't run a homestead can <b>Start a branch</b>: they leave with their spouse and unmarried kids, you pay for their land (${fmt(BRANCH_BASE)} + ${fmt(BRANCH_PER)} a person), and they send money home every year.</p>`;
}
function legacy() {
  let own = 0;
  G.hs.forEach(h => {
    if (h.owned) own += (h.x1 - h.x0 + 1) * (h.y1 - h.y0 + 1);
  });
  return Math.round(
    own / 4 +
      G.people.filter(p => p.alive).length * 50 +
      (G.branches || []).reduce((s, b) => s + b.members * 60, 0) +
      G.hs.reduce((s, h) => s + h.tier * 200, 0) +
      G.generation * 500 +
      G.blds.filter(b => b.hs >= 0).length * 40 +
      Math.max(0, G.money) / 1000,
  );
}
