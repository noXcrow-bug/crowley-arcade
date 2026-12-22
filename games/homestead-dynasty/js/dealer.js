// Homestead Dynasty · dealer.js
// The dealership: browse every model by category and brand, compare up to three,
// buy new or from the used lot (restocked each season), delivered to the yard you pick.
'use strict';

const DL = { open: false, tab: 'new', cat: 'tractor', brand: null, sort: 'price', compare: [], to: 0 };
const MAXS = { hp: 620, w: 5, ws: 4.6, speed: 8, cap: 500 };

function catalogItems() {
  return [
    ...Object.values(VEH).map(d => ({ kind: 'veh', key: d.key, d })),
    ...Object.values(IMPL).map(d => ({ kind: 'impl', key: d.key, d })),
  ];
}
function statRows(it) {
  const d = it.d,
    B = BRANDS[d.brand],
    rows = [];
  if (it.kind === 'veh') {
    rows.push(['Horsepower', d.hp, MAXS.hp, d.hp + ' hp']);
    rows.push(['Road speed', d.speed, MAXS.speed, d.speed.toFixed(1)]);
    if (d.cap)
      rows.push([
        d.cls === 'combine' ? 'Grain tank' : d.cls === 'skidder' ? 'Log load' : 'Payload',
        d.cap,
        d.cls === 'skidder' ? 30 : d.cls === 'combine' ? 220 : 420,
        d.cap + (d.cls === 'skidder' ? ' logs' : ' loads'),
      ]);
  } else {
    if (d.job !== 'cart') rows.push(['Work width', d.w, MAXS.w, d.w + ' rows']);
    rows.push(['Work speed', d.ws, MAXS.ws, d.ws.toFixed(1)]);
    if (d.cap) rows.push(['Capacity', d.cap, MAXS.cap, d.cap + ' loads']);
    rows.push(['Needs', d.minHp, MAXS.hp, `${d.minHp}+ hp ${d.cls}`]);
  }
  rows.push(['Wear', 2 - B.wear, 1.3, B.wear < 0.9 ? 'Low' : B.wear > 1.2 ? 'High' : 'Average']);
  return rows;
}
function bars(rows) {
  return rows
    .map(
      ([l, v, mx, txt]) =>
        `<div class="st"><span>${l}</span><i><b style="width:${clamp((v / mx) * 100, 4, 100)}%"></b></i><em>${txt}</em></div>`,
    )
    .join('');
}
function itemArt(it) {
  return it.kind === 'veh' ? ART.veh(it.key) : ART.impl(it.key);
}
function jobLine(it) {
  const d = it.d;
  if (it.kind === 'impl') return `${JOBS[d.job].name} · fits ${CLASSES[d.cls].name.toLowerCase()}`;
  return CLASSES[d.cls].name.replace(/s$/, '') + (d.desc ? ' · ' + d.desc : '');
}
function owned(it) {
  return it.kind === 'veh'
    ? G.vehicles.filter(v => v.type === it.key).length
    : G.impls.filter(m => m.type === it.key).length;
}
function buyNew(kind, key, h) {
  const d = kind === 'veh' ? VEH[key] : IMPL[key];
  if (G.money < d.price) return toast('Not enough money.');
  G.money -= d.price;
  spendLog(h, 'machines', d.price);
  if (kind === 'veh') {
    const s = parkSpot(h, null);
    const v = mkVeh(key, s.x, s.y);
    v.home = h.id;
  } else mkImpl(key, h.id);
  h._plan = 0;
  toast(`${d.full} delivered to ${h.name}.`, BRANDS[d.brand].c1);
}
// used lot: a handful of worn machines at a discount, new stock each season
function refreshUsed(keep) {
  if (keep && G.used && G.used.length) return;
  const items = catalogItems().filter(it => it.d.price > 9000);
  G.used = [];
  for (let k = 0; k < 7; k++) {
    const it = pick(items),
      cond = Math.round(35 + Math.random() * 50),
      hours = Math.round((100 - cond) * 40 + Math.random() * 400);
    const price = Math.round((it.d.price * (0.3 + cond / 200) * (0.9 + Math.random() * 0.15)) / 100) * 100;
    G.used.push({ id: G.nextId++, kind: it.kind, key: it.key, cond, hours, price });
  }
}
function buyUsed(u, h) {
  if (G.money < u.price) return toast('Not enough money.');
  G.money -= u.price;
  spendLog(h, 'machines', u.price);
  if (u.kind === 'veh') {
    const s = parkSpot(h, null);
    const v = mkVeh(u.key, s.x, s.y);
    v.cond = u.cond;
    v.hours = u.hours;
    v.home = h.id;
  } else mkImpl(u.key, h.id);
  G.used = G.used.filter(x => x !== u);
  toast(`Used ${(u.kind === 'veh' ? VEH : IMPL)[u.key].full} delivered to ${h.name}.`);
}

function openDealer(h) {
  DL.open = true;
  if (h) DL.to = h.id;
  if (!G.hs[DL.to] || !G.hs[DL.to].owned) DL.to = G.hs.find(x => x.owned).id;
  $('dealer').classList.remove('hidden');
  renderDealer();
}
function closeDealer() {
  DL.open = false;
  $('dealer').classList.add('hidden');
}
function renderDealer() {
  if (!DL.open) return;
  const all = catalogItems(),
    homes = G.hs.filter(h => h.owned);
  $('dlMoney').textContent = fmt(G.money);
  $('dlTo').innerHTML = homes
    .map(h => `<option value="${h.id}" ${h.id === DL.to ? 'selected' : ''}>${esc(h.name)}</option>`)
    .join('');
  $('dlTabs').innerHTML = [
    ['new', 'New'],
    ['used', `Used lot (${G.used.length})`],
    ['compare', `Compare (${DL.compare.length})`],
  ]
    .map(([k, l]) => `<button data-d="tab:${k}" class="${DL.tab === k ? 'on' : ''}">${l}</button>`)
    .join('');
  const body = $('dlBody');
  if (DL.tab === 'used') {
    body.innerHTML =
      `<p class="dl-note">Worn machines at a discount. The lot restocks every season.</p><div class="dl-grid">` +
      (G.used.length
        ? G.used
            .map(u => {
              const it = { kind: u.kind, key: u.key, d: (u.kind === 'veh' ? VEH : IMPL)[u.key] },
                B = BRANDS[it.d.brand];
              return `<article class="dl-card" style="--bc:${B.c1};--bc2:${B.c2}"><div class="dl-art">${itemArt(it)}</div><div class="dl-badge">${B.name}</div>
              <h3>${esc(it.d.name)}</h3><p class="dl-job">${jobLine(it)}</p>
              <div class="dl-stats">${bars([
                ['Condition', u.cond, 100, u.cond + '%'],
                ['Hours', u.hours, 4000, u.hours.toLocaleString()],
              ])}${bars(statRows(it).slice(0, 2))}</div>
              <div class="dl-buy"><div><s>${fmt(it.d.price)}</s> <strong>${fmt(u.price)}</strong></div><button class="go" data-d="used:${u.id}" ${G.money < u.price ? 'disabled' : ''}>Buy used</button></div></article>`;
            })
            .join('')
        : '<p class="dl-note">The lot is empty until next season.</p>') +
      '</div>';
    return;
  }
  if (DL.tab === 'compare') {
    const its = DL.compare.map(k => all.find(x => x.kind + ':' + x.key === k)).filter(Boolean);
    if (!its.length) {
      body.innerHTML = '<p class="dl-note">Tick “Compare” on up to three cards to see them side by side.</p>';
      return;
    }
    const rows = [...new Set(its.flatMap(it => statRows(it).map(r => r[0])))];
    body.innerHTML =
      `<div class="dl-cmp" style="grid-template-columns:140px repeat(${its.length},minmax(0,1fr))"><div></div>` +
      its
        .map(
          it =>
            `<div class="dl-cmp-h" style="--bc:${BRANDS[it.d.brand].c1}"><div class="dl-art">${itemArt(it)}</div><b>${esc(it.d.full)}</b><span>${fmt(it.d.price)}</span><button data-d="cmp:${it.kind}:${it.key}">Remove</button></div>`,
        )
        .join('') +
      rows
        .map(r => {
          const vals = its.map(it => statRows(it).find(x => x[0] === r));
          const best = Math.max(...vals.map(v => (v ? v[1] : -1)));
          return (
            `<div class="dl-cmp-l">${r}</div>` +
            vals
              .map(
                v =>
                  `<div class="dl-cmp-c ${v && v[1] === best && its.length > 1 ? 'best' : ''}">${v ? v[3] : '—'}</div>`,
              )
              .join('')
          );
        })
        .join('') +
      `<div class="dl-cmp-l">Price per hp / row</div>` +
      its
        .map(
          it => `<div class="dl-cmp-c">${fmt(it.d.price / (it.kind === 'veh' ? it.d.hp : Math.max(1, it.d.w)))}</div>`,
        )
        .join('') +
      `<div></div>` +
      its
        .map(
          it =>
            `<div class="dl-cmp-c"><button class="go" data-d="buy:${it.kind}:${it.key}" ${G.money < it.d.price ? 'disabled' : ''}>Buy</button></div>`,
        )
        .join('') +
      '</div>';
    return;
  }
  const cat = DEALER_CATS.find(c => c[0] === DL.cat) || DEALER_CATS[0];
  let list = all.filter(cat[2]);
  const brands = [...new Set(list.map(it => it.d.brand))];
  if (DL.brand && brands.includes(DL.brand)) list = list.filter(it => it.d.brand === DL.brand);
  const sorters = {
    price: (a, b) => a.d.price - b.d.price,
    power: (a, b) => (b.d.hp || b.d.w * 100) - (a.d.hp || a.d.w * 100),
    value: (a, b) => a.d.price / (a.d.hp || a.d.w * 60) - b.d.price / (b.d.hp || b.d.w * 60),
  };
  list.sort(sorters[DL.sort]);
  $('dlRail').innerHTML = DEALER_CATS.map(
    c =>
      `<button data-d="cat:${c[0]}" class="${c[0] === DL.cat ? 'on' : ''}">${c[1]}<small>${all.filter(c[2]).length}</small></button>`,
  ).join('');
  body.innerHTML =
    `<div class="dl-filters"><div class="seg">${[null, ...brands].map(b => `<button data-d="brand:${b || ''}" class="${DL.brand === b || (!b && !DL.brand) ? 'on' : ''}" ${b ? `style="--bc:${BRANDS[b].c1}"` : ''}>${b ? BRANDS[b].name : 'All brands'}</button>`).join('')}</div>
    <label>Sort <select id="dlSort"><option value="price">Price</option><option value="power">Biggest first</option><option value="value">Best value</option></select></label></div>` +
    (DL.brand ? `<p class="dl-note">${BRANDS[DL.brand].name}: ${BRANDS[DL.brand].tag}.</p>` : '') +
    `<div class="dl-grid">` +
    list
      .map(it => {
        const B = BRANDS[it.d.brand],
          own = owned(it),
          ck = DL.compare.includes(it.kind + ':' + it.key);
        return `<article class="dl-card" style="--bc:${B.c1};--bc2:${B.c2}"><div class="dl-art">${itemArt(it)}</div><div class="dl-badge">${B.name}</div>
        <h3>${esc(it.d.name)}</h3><p class="dl-job">${jobLine(it)}</p><div class="dl-stats">${bars(statRows(it))}</div>
        <div class="dl-buy"><div><strong>${fmt(it.d.price)}</strong>${own ? `<small>You own ${own}</small>` : ''}</div>
        <label class="dl-ck"><input type="checkbox" data-d="cmp:${it.kind}:${it.key}" ${ck ? 'checked' : ''}> Compare</label>
        <button class="go" data-d="buy:${it.kind}:${it.key}" ${G.money < it.d.price ? 'disabled' : ''}>Buy</button></div></article>`;
      })
      .join('') +
    '</div>';
  $('dlSort').value = DL.sort;
  $('dlSort').onchange = e => {
    DL.sort = e.target.value;
    renderDealer();
  };
}
function dealerClick(e) {
  const t = e.target.closest('[data-d]');
  if (!t) return;
  const [a, x, y] = t.dataset.d.split(':');
  const h = G.hs[DL.to];
  if (a === 'close') return closeDealer();
  if (a === 'tab') DL.tab = x;
  else if (a === 'cat') ((DL.cat = x), (DL.brand = null), (DL.tab = 'new'));
  else if (a === 'brand') DL.brand = x || null;
  else if (a === 'buy') buyNew(x, y, h);
  else if (a === 'used') {
    const u = G.used.find(q => q.id === +x);
    if (u) buyUsed(u, h);
  } else if (a === 'cmp') {
    const k = x + ':' + y;
    if (DL.compare.includes(k)) DL.compare = DL.compare.filter(q => q !== k);
    else if (DL.compare.length < 3) DL.compare.push(k);
    else toast('Compare holds three at a time.');
  }
  renderDealer();
}
