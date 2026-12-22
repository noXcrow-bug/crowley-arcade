// Homestead Dynasty · machines.js
// Machine hover cards, the machine panel (click a machine), and the orders you can give it:
// put it on a job, send it to a spot, hold it where it is, park it, or hand it back to the crew.
'use strict';

// ---------- orders (saved on the vehicle as v.order) ----------
// { kind: 'job', job, h }   work this job at homestead h, ahead of everything else
// { kind: 'goto', x, y, h, done } drive to a spot, then wait there
// { kind: 'hold' }          stay put, the crew leaves it alone
// { kind: 'park', h }       bring it into the yard and keep it there
const orderAllows = (v, h, job) => !v.order || (v.order.kind === 'job' && v.order.job === job && v.order.h === h.id);
const orderedFor = (v, h, job) => !!(v.order && v.order.kind === 'job' && v.order.job === job && v.order.h === h.id);

// called from aiPlan: drop job orders that have run out of work, return the ordered jobs for this homestead
function ordersPrep(h, cnt) {
  const jobs = [];
  G.vehicles.forEach(v => {
    const o = v.order;
    if (!o || o.kind !== 'job' || o.h !== h.id) return;
    const why = jobBlock(h, o.job, cnt);
    if (why) {
      toast(`${vName(v)}: ${JOBS[o.job].name.toLowerCase()} at ${h.name} is done (${why.toLowerCase()}). Back to the crew's plan.`, '#9fe0a8');
      delete v.order;
      return;
    }
    if (!jobs.includes(o.job)) jobs.push(o.job);
  });
  return jobs;
}
// why a job can't be ordered right now at h (null if it can)
function jobBlock(h, job, cnt) {
  const sb = seasonBlock(job);
  if (sb) return sb;
  if (!(cnt[job] > 0)) return 'Nothing left to do';
  if (job === 'seed') {
    if (G.money < CROPS[aiCrop(h)].seed) return 'Not enough money for seed';
    if ((h._seedLeft ?? farmBudget(h).seedLeft) <= 0) return "Already planted what the combines can harvest";
  }
  if (job === 'till' && (h._tillLeft ?? farmBudget(h).tillLeft) <= 0) return 'Enough ground is tilled already';
  return null;
}
// called from aiPlan before the normal job loop: find a driver for every machine you've sent somewhere
function ordersAssignDrivers(h) {
  for (const v of G.vehicles) {
    const o = v.order;
    if (!o || o.kind !== 'goto' || o.done || o.h !== h.id || v.driver !== null || v.transit || v.ai) continue;
    let c = h.crew.find(q => !q.keep && !q.vid && !q.fetch);
    if (!c) {
      // everyone's busy: your order wins, take whoever has the least important job
      const ord = jobOrder(h);
      c = h.crew
        .filter(q => q.keep && (q.state === 'work' || q.state === 'toWork' || q.state === 'chop') && !q.carry)
        .sort((a, b) => ord.indexOf(b.job) - ord.indexOf(a.job))[0];
      if (!c) continue;
      if (c.vid) {
        const ov = vehById(c.vid);
        if (ov) releaseInPlace(c, ov);
      }
    }
    unreserve(c);
    c.vid = v.id;
    c.job = null;
    c.tgt = null;
    c.path = null;
    c.band = null;
    c.keep = true;
    c.state = 'order';
    v.ai = { h: h.id, key: c.key };
  }
}
// the driver steps out right where the machine is and walks home
function releaseInPlace(c, v) {
  v.ai = null;
  v.left = G.day;
  v.raised = true;
  c.x = v.x;
  c.y = v.y + 0.6;
  c.vid = null;
  c.job = null;
  c.tgt = null;
  c.path = null;
  c.collecting = false;
  c.state = 'walkHome';
  unreserve(c);
}
function updateOrderDrive(h, c, v, tr) {
  const o = v.order;
  if (!o || o.kind !== 'goto' || o.done) {
    releaseInPlace(c, v);
    return;
  }
  v.raised = true;
  const r = travel(c, v, o.x, o.y, tr, true);
  if (r === true) {
    o.done = true;
    toast(`${vName(v)} is where you sent it. It'll wait there.`, '#9fe0a8');
    releaseInPlace(c, v);
  } else if (r === 'fail') {
    o.done = true;
    o.fail = true;
    toast(`${vName(v)} can't find a way there. It stopped and is waiting.`, '#e0a59f');
    releaseInPlace(c, v);
  }
}
// the crew member (if any) driving v right now
function crewOf(v) {
  if (!v.ai || v.ai.h == null || v.ai.h < 0) return null;
  const h = G.hs[v.ai.h];
  const c = h && (h.crew || []).find(q => q.key === v.ai.key);
  return c ? { h, c } : null;
}
function setOrder(v, o) {
  if (v.driver !== null) return toast('A player is driving that one. Get out first.');
  if (v.transit || v.ship) return toast("It's being shipped right now.");
  if (v.ai && (v.ai.key === 'mech' || v.ai.key === 'butler' || String(v.ai.key).startsWith('lowboy')))
    return toast(v.ai.key === 'mech' ? 'The mechanic has it right now.' : 'It’s busy on a run right now. Try again in a bit.');
  const cr = crewOf(v);
  if (o) v.order = o;
  else delete v.order;
  if (cr) {
    const { h, c } = cr;
    if (o && o.kind === 'goto') {
      // the same driver takes it there
      if (c.fetch === v.id) c.fetch = null;
      unreserve(c);
      c.vid = v.id;
      c.job = null;
      c.tgt = null;
      c.path = null;
      c.band = null;
      c.state = 'order';
      v.ai = { h: h.id, key: c.key };
      o.h = h.id;
    } else if (o && o.kind === 'hold') {
      if (c.state === 'fetch') {
        c.fetch = null;
        c.state = 'walkHome';
        v.ai = null;
      } else releaseInPlace(c, v);
    } else if (o && o.kind === 'park') {
      if (c.state !== 'fetch') goHome(h, c);
    } else if (o && o.kind === 'job') {
      // let go now unless it's already doing exactly this; the planner hands it out again right away
      if (!(c.job === o.job && h.id === o.h)) {
        if (c.state === 'fetch') {
          c.fetch = null;
          c.state = 'walkHome';
          v.ai = null;
        } else releaseInPlace(c, v);
      }
    }
  } else if (o && o.kind === 'goto') o.h = (hsAt(v.x, v.y)?.owned ? hsAt(v.x, v.y) : homeYardFor(v))?.id ?? 0;
  G.hs.forEach(h => (h._plan = 0));
  MP.sig = '';
  refreshPanel();
}

// ---------- what a machine is up to ----------
function machineStatus(v) {
  if (v.transit) return 'On a lowboy, being moved';
  if (v.ship) return 'Waiting to be shipped to another homestead';
  if (v.downT > 0) return 'Broken down, waiting on parts';
  if (v.driver !== null) {
    const pl = G.pl[v.driver],
      who = pl && person(pl.pid);
    const m = implOf(v);
    return `Driven by Player ${v.driver + 1}${who ? ' (' + who.name + ')' : ''}${m ? (pl && pl.work ? ' · implement down, working' : ' · implement raised') : ''}`;
  }
  if (v.ai) {
    if (v.ai.key === 'mech') return 'The Head Mechanic has it in for service';
    if (v.ai.key === 'butler') return 'The Butler is using it to chauffeur people';
    if (String(v.ai.key).startsWith('lowboy')) return 'Being loaded onto a lowboy';
    const cr = crewOf(v);
    if (cr) {
      if (cr.c.fetch === v.id) return `${workerName(cr.c)} is walking out to get it`;
      return crewLabel(cr.c);
    }
    return 'Busy';
  }
  const o = v.order,
    yd = hsAtYard(v.x, v.y);
  if (o) {
    if (o.kind === 'goto') return o.done ? (o.fail ? "Couldn't reach your spot. Waiting here" : 'Waiting where you sent it') : 'Waiting for a driver to take it to your spot';
    if (o.kind === 'hold') return 'Holding here, on your orders';
    if (o.kind === 'park') return yd ? `Parked in the ${yd.name} yard, on your orders` : 'Waiting for someone to bring it into the yard';
    if (o.kind === 'job') return `Waiting for a free hand to start ${JOBS[o.job].name.toLowerCase()}`;
  }
  if (yd) return `Parked in the ${yd.name} yard. Free for the crew`;
  return G.day - (v.left ?? -9) > 2 ? 'Sitting out in the open. Someone will bring it in' : 'Sitting out in the open';
}
const workerName = c => (c.w && c.w.p ? c.w.p.name : 'A hired hand');
function driverText(v) {
  if (v.driver !== null) {
    const pl = G.pl[v.driver],
      who = pl && person(pl.pid);
    return `Player ${v.driver + 1}${who ? ' · ' + who.name : ''}`;
  }
  if (v.ai) {
    if (v.ai.key === 'mech') return 'Head Mechanic';
    if (v.ai.key === 'butler') return 'Butler';
    const cr = crewOf(v);
    if (cr) return cr.c.fetch === v.id ? `${workerName(cr.c)} (on the way)` : `${workerName(cr.c)} · ${cr.h.name}`;
  }
  return 'Nobody';
}
function orderText(v) {
  const o = v.order;
  if (!o) return 'Auto: the crew decides';
  if (o.kind === 'job') return `${JOBS[o.job].name} at ${G.hs[o.h]?.name || '?'}`;
  if (o.kind === 'goto') return o.done ? 'Wait at your spot' : 'Drive to your spot';
  if (o.kind === 'hold') return 'Hold here';
  if (o.kind === 'park') return 'Park in the yard and stay';
  return '';
}
function loadText(v) {
  const d = VEH[v.type];
  if (d.cargo === 'machine') {
    const m2 = G.vehicles.find(o => o.transit && o.transit.carried === v.id);
    return m2 ? `Carrying ${vName(m2)}` : 'Empty trailer';
  }
  if (d.cargo) return v.cargoN > 0 ? `${Math.round(v.cargoN)}/${d.cap} ${GOODS[v.cargo].name.toLowerCase()}` : `Empty · carries ${d.cargo}`;
  if (d.cls === 'skidder') return `${v.logs || 0}/${d.cap} logs`;
  if (holdCap(v)) return `${tankCap(v) ? 'Tank' : 'Cart'} ${Math.round(tankLoad(v))}/${holdCap(v)}${v.load ? ' ' + CROPS[v.load.c].name.toLowerCase() : ''}`;
  return '';
}
function implText(v) {
  const m = implOf(v);
  if (!m) return VEH[v.type].cargo || VEH[v.type].cls === 'skidder' ? '' : 'No implement';
  const I = IMPL[m.type];
  if (!implOK(v, m)) return `${I.name} · too heavy for it`;
  const down = v.driver !== null ? G.pl[v.driver]?.work : v.ai && !v.raised;
  return `${I.name} · ${down ? 'down, working' : 'raised'}`;
}
function placeText(v) {
  const h = hsAt(v.x, v.y),
    i = idx(v.x, v.y);
  return `${h ? h.name + (h.owned ? '' : ' (not yours)') : 'Public land'} · ${TNAME[G.tiles[i]]}`;
}

// ---------- picking a machine under the mouse ----------
const MP = { hover: null, sel: null, pick: null, sig: '', tick: 0, mx: 0, my: 0, hsSel: null };
function vehAt(wx, wy) {
  let best = null,
    bd = 1e9;
  for (const v of G.vehicles) {
    if (v.transit) continue;
    const d = VEH[v.type],
      dx = wx - v.x,
      dy = wy - v.y,
      ca = Math.cos(-v.a),
      sa = Math.sin(-v.a),
      lx = dx * ca - dy * sa,
      ly = dx * sa + dy * ca;
    if (Math.abs(lx) < d.len / 2 + 0.35 && Math.abs(ly) < d.wid / 2 + 0.35) {
      const dd = Math.hypot(dx, dy);
      if (dd < bd) {
        bd = dd;
        best = v;
      }
    }
  }
  return best;
}
const tipEl = document.createElement('div');
tipEl.id = 'mtip';
tipEl.className = 'metal hidden';
document.body.appendChild(tipEl);
const panelEl = document.createElement('div');
panelEl.id = 'mpanel';
panelEl.className = 'metal hidden';
panelEl.innerHTML = `<header><h2 id="mpTitle">Machine</h2><button data-m="close" class="x" aria-label="Close">✕</button></header>
  <div id="mpStat"></div><div id="mpOrders"></div>`;
document.body.appendChild(panelEl);
const pickEl = document.createElement('div');
pickEl.id = 'mpick';
pickEl.className = 'metal hidden';
document.body.appendChild(pickEl);

function machineHover(e, w) {
  if (!G || !running || BM.on) {
    MP.hover = null;
    tipEl.classList.add('hidden');
    return false;
  }
  MP.mx = e.clientX;
  MP.my = e.clientY;
  if (e.pointerType === 'touch') return false;
  const v = w && vehAt(w.x, w.y);
  MP.hover = v ? v.id : null;
  if (!v || MP.pick) {
    tipEl.classList.add('hidden');
    return !!v;
  }
  updateTip();
  tipEl.classList.remove('hidden');
  return true;
}
function updateTip() {
  const v = MP.hover && vehById(MP.hover);
  if (!v || v.transit) {
    tipEl.classList.add('hidden');
    return;
  }
  const d = VEH[v.type],
    imp = implText(v),
    ld = loadText(v);
  tipEl.innerHTML = `<b>${esc(vName(v))}</b><span class="mt-sub">${esc(brandOf(v).name)} · ${d.hp} hp · ${Math.round(v.cond)}%</span>
    <div class="mt-do">${esc(machineStatus(v))}</div>
    <div class="mt-sub">Driver: ${esc(driverText(v))}${imp ? ' · ' + esc(imp) : ''}${ld ? ' · ' + esc(ld) : ''}</div>
    ${v.order ? `<div class="mt-ord">Orders: ${esc(orderText(v))}</div>` : ''}
    <div class="mt-hint">Click for details and orders</div>`;
  const W = tipEl.offsetWidth || 260,
    H = tipEl.offsetHeight || 100;
  let x = MP.mx + 16,
    y = MP.my + 16;
  if (x + W > innerWidth - 8) x = MP.mx - W - 12;
  if (y + H > innerHeight - 8) y = MP.my - H - 12;
  tipEl.style.left = Math.max(4, x) + 'px';
  tipEl.style.top = Math.max(4, y) + 'px';
}
// returns true if the click was used here
function machineClick(w) {
  if (MP.pick) {
    const v = vehById(MP.pick);
    MP.pick = null;
    pickEl.classList.add('hidden');
    if (!v) return true;
    let tx = clamp(w.x, 0.5, MW - 0.5),
      ty = clamp(w.y, 0.5, MH - 0.5);
    if (isSolid(tx, ty)) {
      const i = nearestDry(tx, ty);
      if (i < 0) return toast("Can't drive there."), true;
      tx = (i % MW) + 0.5;
      ty = Math.floor(i / MW) + 0.5;
    }
    setOrder(v, { kind: 'goto', x: tx, y: ty, done: false });
    if (v.order && v.order.kind === 'goto') toast(`Sending the ${vName(v)} there.`, '#ffd23c');
    return true;
  }
  const v = vehAt(w.x, w.y);
  if (!v) return false;
  openMachine(v);
  return true;
}
function openMachine(v) {
  MP.sel = v.id;
  MP.sig = '';
  const h = hsAt(v.x, v.y);
  MP.hsSel = h && h.owned ? h.id : (crewOf(v)?.h.id ?? homeYardFor(v)?.id ?? null);
  panelEl.classList.remove('hidden');
  tipEl.classList.add('hidden');
  refreshPanel();
}
function closeMachine() {
  MP.sel = null;
  MP.pick = null;
  panelEl.classList.add('hidden');
  pickEl.classList.add('hidden');
}
function startPick(v) {
  MP.pick = v.id;
  pickEl.innerHTML = `Click on the map where the <b>${esc(vName(v))}</b> should go · <button data-m="cancelpick">Cancel (Esc)</button>`;
  pickEl.classList.remove('hidden');
}
pickEl.addEventListener('click', e => {
  if (e.target.closest('[data-m="cancelpick"]')) {
    MP.pick = null;
    pickEl.classList.add('hidden');
  }
});
addEventListener('keydown', e => {
  if (e.code !== 'Escape') return;
  if (MP.pick) {
    MP.pick = null;
    pickEl.classList.add('hidden');
  } else if (MP.sel && !ledgerOpen && !shopH && !DL.open && !BM.on) closeMachine();
});

// jobs this machine can be put on at homestead h: with the tool it has, or by swapping at h's workshop
function machineJobs(v, h) {
  const out = new Map(),
    cur = implOf(v);
  if (cur && implOK(v, cur) && !SPECIAL.has(IMPL[cur.type].job)) out.set(IMPL[cur.type].job, { swap: null });
  G.impls.forEach(m => {
    if (m.yard !== h.id || m.reserved || !implOK(v, m)) return;
    const j = IMPL[m.type].job;
    if (SPECIAL.has(j)) return;
    const prev = out.get(j),
      size = q => IMPL[q.type].w * IMPL[q.type].ws;
    if (prev && !prev.swap) return; // it already has a tool for this job hitched
    if (!prev || size(m) > size(prev.swap)) out.set(j, { swap: m });
  });
  return out;
}
function refreshPanel() {
  const v = MP.sel && vehById(MP.sel);
  if (!v || !G || !running || BM.on) {
    if (MP.sel) closeMachine();
    return;
  }
  const d = VEH[v.type],
    br = brandOf(v),
    cond = Math.round(v.cond);
  $('mpTitle').textContent = vName(v);
  const imp = implText(v),
    ld = loadText(v);
  $('mpStat').innerHTML = `<div class="mp-sub">${esc(br.name)} · ${esc(d.name)} · ${d.hp} hp</div>
    <div class="mp-now"><span class="mp-lbl">Doing now</span>${esc(machineStatus(v))}</div>
    <table class="mp-tab">
      <tr><th>Driver</th><td>${esc(driverText(v))}</td></tr>
      ${imp ? `<tr><th>Implement</th><td>${esc(imp)}</td></tr>` : ''}
      ${ld ? `<tr><th>Load</th><td>${esc(ld)}</td></tr>` : ''}
      <tr><th>Where</th><td>${esc(placeText(v))}</td></tr>
      <tr><th>Condition</th><td><div class="mp-bar"><i style="width:${cond}%;background:${cond > 60 ? '#2e9e4f' : cond > 45 ? '#d79a1c' : '#c0392b'}"></i></div>${cond}%</td></tr>
      <tr><th>Orders</th><td><b>${esc(orderText(v))}</b></td></tr>
    </table>`;
  // the orders block is only rebuilt when something in it changes, so buttons don't flicker under the mouse
  const owned = G.hs.filter(h => h.owned);
  if (MP.hsSel == null || !G.hs[MP.hsSel]?.owned) MP.hsSel = owned[0]?.id ?? null;
  const h = MP.hsSel != null ? G.hs[MP.hsSel] : null;
  let jobsHtml = '';
  const locked = v.driver !== null || v.transit || v.ship || (v.ai && (v.ai.key === 'mech' || v.ai.key === 'butler' || String(v.ai.key).startsWith('lowboy')));
  let sigJobs = '';
  if (h && !locked) {
    jobOrder(h); // refreshes the seed/till budgets
    const cnt = countJobs(h),
      js = machineJobs(v, h);
    const rows = [...js].map(([j, info]) => {
      const why = jobBlock(h, j, cnt),
        on = v.order && v.order.kind === 'job' && v.order.job === j && v.order.h === h.id;
      sigJobs += j + (why || '') + (info.swap ? info.swap.id : '') + on + '|';
      return `<button data-m="job:${j}" class="${on ? 'on' : ''}" ${why && !on ? 'disabled' : ''} title="${esc(why || '')}">${esc(JOBS[j].name)}${cnt[j] > 0 ? ` <small>${cnt[j]} tiles</small>` : ''}${info.swap ? `<small> · swaps to ${esc(IMPL[info.swap.type].name)}</small>` : ''}${why ? `<small class="why">${esc(why)}</small>` : ''}</button>`;
    });
    jobsHtml = rows.length
      ? `<div class="mp-jobs">${rows.join('')}</div>`
      : `<p class="muted">${d.cargo || d.cls === 'skidder' ? 'Trucks, skidders and lowboys get their work from routes and the crew. You can still move it or hold it.' : `No tool for it at the ${esc(h.name)} workshop. Buy or ship one in, then come back.`}</p>`;
  }
  const sig = [v.id, locked, JSON.stringify(v.order || null), MP.hsSel, owned.length, sigJobs, v.ai ? 1 : 0].join('/');
  if (sig === MP.sig) return;
  MP.sig = sig;
  if (locked) {
    $('mpOrders').innerHTML = `<h3>Orders</h3><p class="muted">${v.driver !== null ? 'A player is driving it. Get out to hand it back to the crew.' : 'It’s busy with the mechanic, the butler or a shipment. Orders open up when it’s free.'}</p>
      <div class="mp-row"><button data-m="find">Show me</button></div>`;
    return;
  }
  $('mpOrders').innerHTML = `<h3>Orders</h3>
    <div class="mp-row">
      <button data-m="goto" class="go">Drive to…</button>
      <button data-m="hold" class="${v.order?.kind === 'hold' ? 'on' : ''}">Hold here</button>
      <button data-m="park" class="${v.order?.kind === 'park' ? 'on' : ''}">Park in yard</button>
      <button data-m="auto" class="${!v.order ? 'on' : ''}">Auto</button>
      <button data-m="find">Show me</button>
    </div>
    <h3>Put it to work</h3>
    ${owned.length > 1 ? `<label class="mp-at">At <select id="mpHs">${owned.map(q => `<option value="${q.id}" ${q.id === MP.hsSel ? 'selected' : ''}>${esc(q.name)}</option>`).join('')}</select></label>` : ''}
    ${jobsHtml}
    <p class="muted mp-help">Auto lets the crew pick its work. A job order puts this machine on that job first and goes back to Auto when it's done. Hold, Park and Drive-to keep the crew off it until you pick Auto.</p>`;
}
panelEl.addEventListener('click', e => {
  const b = e.target.closest('[data-m]');
  if (!b) return;
  const a = b.dataset.m,
    v = MP.sel && vehById(MP.sel);
  if (a === 'close') return closeMachine();
  if (!v) return;
  if (a === 'find') {
    G.ping = { id: v.id, until: performance.now() + 4000 };
    return;
  }
  if (a === 'goto') return startPick(v);
  if (a === 'hold') return setOrder(v, { kind: 'hold' });
  if (a === 'park') {
    const h = homeOf(v);
    if (!h) return toast('You need a homestead yard to park it in.');
    return setOrder(v, { kind: 'park', h: h.id });
  }
  if (a === 'auto') return setOrder(v, null);
  if (a.startsWith('job:')) {
    const j = a.slice(4);
    if (v.order && v.order.kind === 'job' && v.order.job === j && v.order.h === MP.hsSel) return setOrder(v, null);
    setOrder(v, { kind: 'job', job: j, h: MP.hsSel });
    if (v.order) toast(`${vName(v)}: ${JOBS[j].name.toLowerCase()} at ${G.hs[MP.hsSel].name}, first thing.`, '#ffd23c');
  }
});
panelEl.addEventListener('change', e => {
  if (e.target.id === 'mpHs') {
    MP.hsSel = +e.target.value;
    MP.sig = '';
    refreshPanel();
  }
});
// keep the card and panel live
setInterval(() => {
  if (!G || !running) {
    tipEl.classList.add('hidden');
    return;
  }
  if (MP.hover && !MP.pick) updateTip();
  if (MP.sel) refreshPanel();
}, 250);

// ---------- drawn on the map (inside the world transform) ----------
function drawMachineMarks(Z) {
  const ring = (v, col, wd, pad) => {
    const d = VEH[v.type];
    ctx.save();
    ctx.translate(v.x * TS, v.y * TS);
    ctx.rotate(v.a);
    ctx.strokeStyle = col;
    ctx.lineWidth = wd / Z;
    const L = d.len * TS + pad * 2,
      W = d.wid * TS + pad * 2;
    ctx.strokeRect(-L / 2, -W / 2, L, W);
    ctx.restore();
  };
  const hv = MP.hover && MP.hover !== MP.sel && vehById(MP.hover);
  if (hv && !hv.transit) ring(hv, 'rgba(255,255,255,.85)', 2, 5);
  const v = MP.sel && vehById(MP.sel);
  if (!v || v.transit) return;
  const k = (performance.now() / 700) % 1;
  ring(v, `rgba(255,210,60,${0.6 + 0.4 * Math.sin(k * Math.PI * 2)})`, 3, 7);
  // where it's heading: the crew's route, or the spot you sent it to
  const cr = crewOf(v);
  const path = cr && cr.c.path;
  ctx.setLineDash([6 / Z, 5 / Z]);
  ctx.lineWidth = 2.5 / Z;
  if (path && path.length) {
    ctx.strokeStyle = 'rgba(255,210,60,.85)';
    ctx.beginPath();
    ctx.moveTo(v.x * TS, v.y * TS);
    path.forEach(p => ctx.lineTo(p.x * TS, p.y * TS));
    ctx.stroke();
  } else if (cr && cr.c.tgt && cr.c.tgt.x != null) {
    ctx.strokeStyle = 'rgba(255,255,255,.6)';
    ctx.beginPath();
    ctx.moveTo(v.x * TS, v.y * TS);
    ctx.lineTo(cr.c.tgt.x * TS, cr.c.tgt.y * TS);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  const o = v.order;
  if (o && o.kind === 'goto') {
    // a little survey flag at the spot
    const fx = o.x * TS,
      fy = o.y * TS;
    ctx.fillStyle = 'rgba(0,0,0,.3)';
    ctx.beginPath();
    ctx.ellipse(fx + 2, fy + 2, 6, 3, 0, 0, 7);
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx, fy - 22);
    ctx.stroke();
    ctx.fillStyle = '#ff8a1f';
    ctx.beginPath();
    ctx.moveTo(fx, fy - 22);
    ctx.lineTo(fx + 14, fy - 17);
    ctx.lineTo(fx, fy - 12);
    ctx.closePath();
    ctx.fill();
  }
}
