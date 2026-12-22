// Homestead Dynasty · touch.js
// Phone mode: an on-screen joystick and action buttons for player 1, map zoom, and
// finger-friendly build mode. Turns on by itself on touch screens; Help tab can toggle it.
'use strict';
const TOUCH = { on: false, mx: 0, my: 0, act: false, work: false, cyc: false, stickId: null };
let ZOOM = 1;
function phonePref() {
  try {
    const v = localStorage.getItem('hn-phone');
    if (v != null) return v === '1';
  } catch (e) {}
  return matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
}
function setPhone(on) {
  TOUCH.on = on;
  document.body.classList.toggle('phone', on);
  ZOOM = on ? (innerWidth < 600 ? 0.72 : 0.85) : 1;
  try {
    localStorage.setItem('hn-phone', on ? '1' : '0');
  } catch (e) {}
}
function setZoom(z) {
  ZOOM = clamp(Math.round(z * 100) / 100, 0.5, 1.6);
}
// joystick
(() => {
  const base = $('tStick'),
    knob = $('tKnob');
  const move = e => {
    const r = base.getBoundingClientRect(),
      cx = r.left + r.width / 2,
      cy = r.top + r.height / 2,
      R = r.width / 2;
    let dx = e.clientX - cx,
      dy = e.clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > R) ((dx *= R / d), (dy *= R / d));
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    const m = Math.hypot(dx, dy) / R;
    TOUCH.mx = m > 0.15 ? dx / R : 0;
    TOUCH.my = m > 0.15 ? dy / R : 0;
  };
  const end = e => {
    if (e.pointerId !== TOUCH.stickId) return;
    TOUCH.stickId = null;
    TOUCH.mx = TOUCH.my = 0;
    knob.style.transform = '';
  };
  base.addEventListener('pointerdown', e => {
    TOUCH.stickId = e.pointerId;
    base.setPointerCapture(e.pointerId);
    move(e);
    e.preventDefault();
  });
  base.addEventListener('pointermove', e => {
    if (e.pointerId === TOUCH.stickId) move(e);
  });
  base.addEventListener('pointerup', end);
  base.addEventListener('pointercancel', end);
  for (const [id, k] of [
    ['tUse', 'act'],
    ['tWork', 'work'],
    ['tSeed', 'cyc'],
  ])
    $(id).addEventListener('pointerdown', e => {
      TOUCH[k] = true;
      e.preventDefault();
    });
  $('tZoomIn').addEventListener('click', () => setZoom(ZOOM + 0.15));
  $('tZoomOut').addEventListener('click', () => setZoom(ZOOM - 0.15));
})();
function touchInput(inp) {
  if (!TOUCH.on) return inp;
  inp.mx += TOUCH.mx;
  inp.my += TOUCH.my;
  inp.act ||= TOUCH.act;
  inp.work ||= TOUCH.work;
  inp.cyc ||= TOUCH.cyc;
  TOUCH.act = TOUCH.work = TOUCH.cyc = false;
  return inp;
}
// button labels follow what pressing them would do right now
function updateTouchUI() {
  const show = TOUCH.on && running && !ledgerOpen && !shopH && !DL.open && !BM.on && !menus[0];
  $('touch').classList.toggle('hidden', !show);
  if (!show || !G) return;
  const p = G.pl[0],
    v = p.veh ? vehById(p.veh) : null,
    m = implOf(v),
    yd = hsAtYard(p.x, p.y);
  let use = 'Use',
    work = 'Action';
  if (!v) {
    use = nearVeh(p) ? 'Drive' : yd && yd.owned ? 'Yard' : 'Use';
    work = p.work ? 'Stop saw' : 'Chainsaw';
  } else {
    use = yd && yd.owned ? 'Yard' : 'Get out';
    const d = VEH[v.type];
    if (d.cargo === 'machine') work = G.vehicles.some(o => o.transit && o.transit.carried === v.id) ? 'Unload' : 'Load';
    else if (d.cargo)
      work =
        BUYERS.some(b => Math.hypot(b.dock.x - v.x, b.dock.y - v.y) < 3.5) && v.cargoN
          ? 'Sell'
          : yd && yd.owned
            ? 'Load'
            : 'Load/Sell';
    else if (m) work = p.work ? 'Raise' : 'Lower';
    else work = '—';
  }
  $('tUse').textContent = use;
  $('tWork').textContent = work;
  $('tSeed').textContent = CROPS[p.seed].name.split(' ')[0];
}
setPhone(phonePref());
