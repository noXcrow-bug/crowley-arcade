// Homestead Dynasty · menus.js
// In-game yard menu (keyboard/controller) and the workshop panel (mouse).
'use strict';
function openYardMenu(p, h) {
  menus[p.idx] = { stack: [{ title: h.name + ' yard', items: () => yardItems(p, h) }], sel: 0 };
  renderMenu(p.idx);
}
function closeMenu(i) {
  menus[i] = null;
  $('menu' + i).classList.add('hidden');
}
function pushMenu(p, title, items) {
  menus[p.idx].stack.push({ title, items });
  menus[p.idx].sel = 0;
  renderMenu(p.idx);
}
function yardItems(p, h) {
  const it = [],
    v = p.veh ? vehById(p.veh) : null;
  if (v) {
    const d = VEH[v.type],
      m = implOf(v);
    it.push({
      l: 'Exit ' + d.name,
      s: 'Park it here',
      f: () => {
        exitVeh(p);
        closeMenu(p.idx);
      },
    });
    if (m)
      it.push({
        l: 'Unhitch ' + IMPL[m.type].name,
        s: 'Leaves it in this workshop',
        f: () => {
          m.veh = null;
          m.yard = h.id;
          v.impl = null;
        },
      });
    G.impls
      .filter(x => x.yard === h.id && IMPL[x.type].cls === d.cls)
      .forEach(x => {
        const I = IMPL[x.type],
          ok = d.hp >= I.minHp;
        it.push({
          l: 'Hitch ' + I.full,
          s: ok ? `${I.w} wide · ${JOBS[I.job].name}` : `Needs ${I.minHp} hp (this has ${d.hp})`,
          dis: !ok,
          f: () => {
            if (m) {
              m.veh = null;
              m.yard = h.id;
            }
            x.yard = null;
            x.veh = v.id;
            v.impl = x.id;
            toast('Hitched ' + I.name);
          },
        });
      });
    const rs = repairSpeed(h);
    if (rs && v.cond < 99) {
      const c = repairCost(v);
      it.push({
        l: `Repair ${d.name}`,
        s: `${Math.round(v.cond)}% → 100% · ${fmt(c)}`,
        dis: G.money < c,
        f: () => {
          G.money -= c;
          spendLog(h, 'repairs', c);
          v.cond = 100;
          v.downT = 0;
          toast('Repaired');
        },
      });
    } else if (!rs && v.cond < 90) it.push({ l: 'Repair', s: 'Build a Repair Shop in this yard first', dis: true });
  }
  it.push({ l: 'Dealership ›', s: 'Browse, compare and buy', f: () => (closeMenu(p.idx), openDealer(h)) });
  it.push({
    l: 'Quick buy machine ›',
    s: 'Simple list of every model',
    f: () =>
      pushMenu(p, 'Buy machine', () =>
        Object.entries(VEH).map(([k, d]) => ({
          l: d.full,
          s: `${CLASSES[d.cls].name} · ${d.hp} hp · ${fmt(d.price)}`,
          dis: G.money < d.price,
          f: () => buyNew('veh', k, h),
        })),
      ),
  });
  it.push({
    l: 'Quick buy implement ›',
    s: 'Bigger tools need more horsepower',
    f: () =>
      pushMenu(p, 'Buy implement', () =>
        Object.entries(IMPL).map(([k, I]) => ({
          l: I.full,
          s: `${JOBS[I.job].name} · ${I.w} wide · ${I.minHp}+ hp ${I.cls} · ${fmt(I.price)}`,
          dis: G.money < I.price,
          f: () => buyNew('impl', k, h),
        })),
      ),
  });
  it.push({ l: 'Build mode ›', s: 'Lay out this yard: place, pave, move', f: () => (closeMenu(p.idx), openBuild(h)) });
  it.push({
    l: 'Quick build ›',
    s: 'Places it in the first free spot',
    f: () =>
      pushMenu(p, 'Build at ' + h.name, () =>
        Object.entries(BTYPES).map(([k, b]) => ({
          l: `${b.name} (${b.w}×${b.h})`,
          s: `${b.desc} · ${fmt(b.price)}`,
          dis: G.money < b.price,
          f: () => {
            const err = autoPlace(h, k);
            toast(err ? err : `${b.name} built at ${h.name}.`);
          },
        })),
      ),
  });
  it.push({
    l: `Farming plan: ${PLANS[planOf(h)].name} ›`,
    s: planGaps(h).length ? '⚠ needs ' + planGaps(h).join(', ') : PLANS[planOf(h)].desc,
    f: () =>
      pushMenu(p, 'What ' + h.name + ' farms', () =>
        PLAN_KEYS.map(k => ({
          l: PLANS[k].name + (planOf(h) === k ? ' ✓' : ''),
          s: PLANS[k].desc,
          f: () => {
            setPlan(h, k);
            menus[p.idx].stack.pop();
          },
        })),
      ),
  });
  it.push({
    l: 'Workshop: tools, selling, shipping ›',
    s: 'Sell tools or send them to other homesteads',
    f: () => pushMenu(p, h.name + ' workshop', () => workshopItems(h)),
  });
  if (anyBarn(h) || anyAnimals(h))
    it.push({
      l: 'Livestock ›',
      s: ANIMAL_KEYS.filter(k => herdN(h, k)).map(k => `${ANIMALS[k].name} ${herdN(h, k)}`).join(' · ') || 'Buy animals for your barns',
      f: () => pushMenu(p, h.name + ' livestock', () => livestockMenu(h)),
    });
  it.push({ l: 'Close', f: () => closeMenu(p.idx) });
  return it;
}
const implVal = m => Math.round(IMPL[m.type].price * BRANDS[IMPL[m.type].brand].resale),
  vehVal = v => Math.round(VEH[v.type].price * brandOf(v).resale * (0.5 + v.cond / 200));
function sellImpl(m) {
  if (m.yard === null || m.reserved) return;
  const v = implVal(m);
  G.money += v;
  flowLog('in', 'machine sales', v);
  G.impls = G.impls.filter(x => x !== m);
  toast(`Sold ${iName(m)} for ${fmt(v)}`);
}
function sellVeh(v) {
  if (v.driver !== null || v.ai || v.transit) return;
  const m = implOf(v),
    h = hsAtYard(v.x, v.y) || hsAt(v.x, v.y) || G.hs[0];
  if (m) {
    m.veh = null;
    m.yard = h.id;
  }
  const val = vehVal(v);
  G.money += val;
  flowLog('in', 'machine sales', val);
  G.vehicles = G.vehicles.filter(x => x !== v);
  G.shipQ = (G.shipQ || []).filter(q => q.vid !== v.id);
  toast(`Sold ${vName(v)} for ${fmt(val)}${m ? ' (its implement stays in the workshop)' : ''}`);
}
function unhitchVeh(v) {
  const m = implOf(v),
    h = hsAtYard(v.x, v.y);
  if (!m || !h || v.driver !== null || v.ai) return;
  m.veh = null;
  m.yard = h.id;
  v.impl = null;
}
function yardVehs(h) {
  return G.vehicles.filter(v => !v.transit && hsAtYard(v.x, v.y) === h);
}
const hasLowboy = () => G.vehicles.some(v => VEH[v.type].cargo === 'machine');
function workshopItems(h) {
  const it = [],
    dest = G.hs.filter(o => o.owned && o !== h);
  G.impls
    .filter(m => m.yard === h.id)
    .forEach(m => {
      it.push({
        l: 'Sell ' + iName(m),
        s: m.reserved
          ? 'A worker is about to use it'
          : `${fmt(implVal(m))} · ${JOBS[IMPL[m.type].job].name} · ${IMPL[m.type].w} wide`,
        dis: !!m.reserved,
        f: () => sellImpl(m),
      });
      dest.forEach(o =>
        it.push({
          l: `Send ${IMPL[m.type].name} → ${o.name}`,
          s: `Flatbed ${fmt(HAUL_IMPL)} · arrives tomorrow`,
          dis: !!m.reserved || G.money < HAUL_IMPL,
          f: () => shipImpl(m, o.id),
        }),
      );
    });
  yardVehs(h).forEach(v => {
    const busy = v.driver !== null || !!v.ai;
    it.push({
      l: 'Sell ' + vName(v),
      s: busy ? 'In use' : `${fmt(vehVal(v))} · ${Math.round(v.cond)}%`,
      dis: busy,
      f: () => sellVeh(v),
    });
    dest.forEach(o => {
      it.push({
        l: `Send ${VEH[v.type].name} → ${o.name}`,
        s: `Contract lowboy ${fmt(HAUL_VEH)} · arrives tomorrow`,
        dis: busy || G.money < HAUL_VEH,
        f: () => shipVeh(v, o.id),
      });
      if (hasLowboy() && VEH[v.type].cargo !== 'machine')
        it.push({
          l: `Send ${VEH[v.type].name} → ${o.name} (own lowboy)`,
          s: 'Free: a worker drives your lowboy',
          dis: busy,
          f: () => queueLowboy(v, o.id),
        });
    });
  });
  if (!it.length) it.push({ l: 'Nothing stored here', dis: true });
  it.push({
    l: 'Open workshop panel (mouse)',
    f: () => {
      closeMenu(activePl().find(q => menus[q.idx])?.idx ?? 0);
      openShop(h);
    },
  });
  return it;
}
// ---------- workshop panel ----------
let shopH = null;
function openShop(h) {
  shopH = h;
  renderShop();
}
function closeShop() {
  shopH = null;
  $('shop').classList.add('hidden');
}
function storageLine(h) {
  const parts = [];
  if (grainCap(h))
    parts.push(
      `Grain ${Math.round(grainUsed(h))}/${grainCap(h)} (wheat ${Math.round(h.store[1])}, canola ${Math.round(h.store[2])}, corn ${Math.round(h.store[3])})`,
    );
  else parts.push('No grain bins');
  parts.push(`Logs ${Math.round(h.logs || 0)}/${logCap(h)}`);
  if (h.lumber) parts.push(`Lumber ${Math.round(h.lumber)}`);
  if (h.hay || grazerBarn(h)) parts.push(`Hay ${Math.round(h.hay || 0)}/${hayCap(h)}`);
  return parts.join(' · ');
}
function renderShop() {
  const h = shopH;
  if (!h) return;
  const el = $('shop');
  el.classList.remove('hidden');
  $('shopTitle').textContent = h.name + ' workshop';
  const dest = G.hs.filter(o => o.owned && o !== h);
  const sendBtns = (kind, id, cost, dis) =>
    dest.length
      ? dest
          .map(
            o =>
              `<button data-s="send${kind}:${id}:${o.id}" ${dis || G.money < cost ? 'disabled' : ''}>→ ${esc(o.name)}</button>`,
          )
          .join('') +
        (kind === 'veh' && hasLowboy()
          ? dest
              .map(
                o =>
                  `<button data-s="lowboy:${id}:${o.id}" ${dis ? 'disabled' : ''}>Own lowboy → ${esc(o.name)}</button>`,
              )
              .join('')
          : '')
      : '<span class="muted">Buy more land to ship here</span>';
  const imps = G.impls.filter(m => m.yard === h.id),
    vs = yardVehs(h),
    out = G.vehicles.filter(v => v.ai && v.ai.h === h.id && !vs.includes(v));
  const inbound = [
    ...G.impls.filter(m => m.transit && m.transit.to === h.id).map(m => IMPL[m.type].name),
    ...G.vehicles.filter(v => v.transit && v.transit.to === h.id).map(v => VEH[v.type].name),
  ];
  const thumb = html => `<span class="thumb">${html}</span>`;
  $('sbody').innerHTML =
    `<div class="shop-actions"><button class="go" data-s="dealer">Dealership</button><button class="go" data-s="build">Build &amp; layout</button><span class="muted">${storageLine(h)}</span></div>` +
    `<div class="plan"><h3>What ${esc(h.name)} farms</h3><div class="seg">${planButtons(h, 'data-s')}</div>${planWarn(h)}</div><h3>Tools in the shed (${imps.length})</h3>` +
    (imps.length
      ? `<table class="stack"><thead><tr><th>Tool</th><th>Does</th><th>Needs</th><th>Sell</th><th>Send (flatbed ${fmt(HAUL_IMPL)})</th></tr></thead><tbody>` +
        imps
          .map(m => {
            const I = IMPL[m.type];
            return `<tr><td>${thumb(ART.impl(m.type))}<b>${I.full}</b>${m.reserved ? '<div class="muted">A worker is coming for it</div>' : ''}</td><td>${JOBS[I.job].name}, ${I.w} wide</td><td>${I.minHp}+ hp ${I.cls}</td><td><button data-s="sellimp:${m.id}" ${m.reserved ? 'disabled' : ''}>${fmt(implVal(m))}</button></td><td>${sendBtns('imp', m.id, HAUL_IMPL, m.reserved)}</td></tr>`;
          })
          .join('') +
        '</tbody></table>'
      : '<p class="muted">No tools stored here. Tools hitched to machines show below.</p>') +
    `<h3 style="margin-top:12px">Machines in the yard (${vs.length})</h3>` +
    (vs.length
      ? `<table class="stack"><thead><tr><th>Machine</th><th>Hitched</th><th>Condition</th><th>Actions</th><th>Send (contract lowboy ${fmt(HAUL_VEH)})</th></tr></thead><tbody>` +
        vs
          .map(v => {
            const m = implOf(v),
              busy = v.driver !== null || !!v.ai;
            return `<tr><td>${thumb(ART.veh(v.type))}<b>${vName(v)}</b> <span class="muted">${VEH[v.type].hp} hp</span></td><td>${m ? IMPL[m.type].name : '-'}</td><td class="n">${Math.round(v.cond)}%</td><td>${busy ? '<span class="muted">In use</span>' : `<button data-s="sellveh:${v.id}">Sell ${fmt(vehVal(v))}</button>${m ? `<button data-s="unhitch:${v.id}">Unhitch</button>` : ''}`}</td><td>${sendBtns('veh', v.id, HAUL_VEH, busy)}</td></tr>`;
          })
          .join('') +
        '</tbody></table>'
      : '<p class="muted">No machines parked here.</p>') +
    (out.length
      ? `<h3 style="margin-top:12px">Out working</h3><p>${out
          .map(v => {
            const c = (h.crew || []).find(q => q.key === v.ai.key);
            return `${vName(v)}: ${c && c.w ? (c.w.p ? esc(c.w.p.name) : 'Hired hand') + ', ' + crewLabel(c) : ''}`;
          })
          .join('<br>')}</p>`
      : '') +
    (inbound.length ? `<p><b>On the way here:</b> ${inbound.map(esc).join(', ')}</p>` : '') +
    (anyBarn(h) || anyAnimals(h) ? `<h3 style="margin-top:12px">Livestock</h3>${livestockPanel(h, 'data-s')}` : '');
}
function menuInput(p, inp) {
  const M = menus[p.idx];
  if (!(inp.up || inp.down || inp.act || inp.back || inp.work)) {
    // refresh now and then so money and greyed-out items stay current, without rebuilding under a click
    M._t = (M._t || 0) + 1;
    if (!TOUCH.on && M._t % 45 === 0 && !document.querySelector('#menu' + p.idx + ':hover')) renderMenu(p.idx);
    return;
  }
  const items = M.stack[M.stack.length - 1].items();
  if (inp.up) M.sel = (M.sel - 1 + items.length) % items.length;
  if (inp.down) M.sel = (M.sel + 1) % items.length;
  if (inp.act) {
    const it = items[M.sel];
    if (it && !it.dis && it.f) it.f();
  }
  if (inp.back || inp.work) {
    if (M.stack.length > 1) {
      M.stack.pop();
      M.sel = 0;
    } else {
      closeMenu(p.idx);
      return;
    }
  }
  if (menus[p.idx]) renderMenu(p.idx);
}
function renderMenu(i) {
  const M = menus[i];
  const el = $('menu' + i);
  if (!M) {
    el.classList.add('hidden');
    return;
  }
  const top = M.stack[M.stack.length - 1],
    items = top.items();
  M.sel = clamp(M.sel, 0, items.length - 1);
  el.innerHTML =
    `<div class="mh"><h3>${esc(top.title)}</h3><button class="mback" data-back="1">${M.stack.length > 1 ? '‹ Back' : '✕'}</button></div>` +
    items
      .map(
        (it, k) =>
          `<button class="it${k === M.sel ? ' sel' : ''}${it.dis ? ' dis' : ''}" data-k="${k}">${esc(it.l)}${it.s ? `<small>${esc(it.s)}</small>` : ''}</button>`,
      )
      .join('') +
    (TOUCH.on
      ? ''
      : `<div class="hint">${i === 0 || G.players === 1 ? 'W/S choose · E select · Space back' : '↑/↓ choose · Enter select · R-Shift back'}</div>`);
  el.classList.remove('hidden');
  const W = innerWidth;
  el.style.left = (G.players === 2 ? (i === 0 ? 12 : W / 2 + 12) : 12) + 'px';
  el.onclick = e => {
    if (e.target.closest('[data-back]')) {
      if (M.stack.length > 1) {
        M.stack.pop();
        M.sel = 0;
        renderMenu(i);
      } else closeMenu(i);
      return;
    }
    const b = e.target.closest('[data-k]');
    if (!b) return;
    const it = items[+b.dataset.k];
    M.sel = +b.dataset.k;
    if (it && !it.dis && it.f) it.f();
    if (menus[i]) renderMenu(i);
  };
}
