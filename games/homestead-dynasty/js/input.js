// Homestead Network · input.js
// Keyboard and gamepad input, per player.
'use strict';
const keys = {},
  pressed = {};
const KEYMAP = [
  {
    up: ['KeyW'],
    down: ['KeyS'],
    left: ['KeyA'],
    right: ['KeyD'],
    act: ['KeyE'],
    work: ['Space'],
    cyc: ['KeyQ'],
    back: ['Escape'],
  },
  {
    up: ['ArrowUp'],
    down: ['ArrowDown'],
    left: ['ArrowLeft'],
    right: ['ArrowRight'],
    act: ['Enter', 'NumpadEnter'],
    work: ['ShiftRight', 'Numpad0'],
    cyc: ['Slash', 'Period'],
    back: ['Backspace'],
  },
];
const GAMEKEYS = new Set(KEYMAP.flatMap(k => Object.values(k).flat()).concat(['Tab', 'KeyT', 'KeyP']));
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;
  if (GAMEKEYS.has(e.code)) e.preventDefault();
  if (!keys[e.code]) pressed[e.code] = true;
  keys[e.code] = true;
  if (!G || !$('title').classList.contains('hidden')) return;
  if (e.code === 'Tab' && !BM.on && !DL.open) toggleLedger();
  if (e.code === 'KeyT') cycleSpeed();
  if (e.code === 'KeyL' && !BM.on && !DL.open) toggleTags();
  if (e.code === 'Equal' || e.code === 'NumpadAdd') setZoom(ZOOM + 0.15);
  if (e.code === 'Minus' || e.code === 'NumpadSubtract') setZoom(ZOOM - 0.15);
  if (e.code === 'KeyP') {
    paused = !paused;
    toast(paused ? 'Paused (P)' : 'Unpaused');
  }
  if (e.code === 'Escape') {
    if (BM.on) {
      if (BM.moving) cancelMove();
      else if (BM.tool) BM.tool = null;
      else closeBuild();
      if (BM.on) renderBuildBar();
    } else if (DL.open) closeDealer();
    else if (ledgerOpen) toggleLedger();
    else if (shopH) closeShop();
  }
});
addEventListener('keyup', e => {
  keys[e.code] = false;
});
addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
});
const padPrev = [[], []];
function readInput(pi) {
  const maps = G.players === 1 ? [KEYMAP[0], KEYMAP[1]] : [KEYMAP[pi]];
  const any = (f, src) => maps.some(m => m[f].some(c => src[c]));
  const inp = {
    mx: 0,
    my: 0,
    act: any('act', pressed),
    work: any('work', pressed),
    cyc: any('cyc', pressed),
    back: any('back', pressed),
    up: any('up', pressed),
    down: any('down', pressed),
  };
  if (any('left', keys)) inp.mx -= 1;
  if (any('right', keys)) inp.mx += 1;
  if (any('up', keys)) inp.my -= 1;
  if (any('down', keys)) inp.my += 1;
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const gp = [...pads].filter(Boolean)[pi];
  if (gp) {
    const ax = gp.axes[0] || 0,
      ay = gp.axes[1] || 0;
    if (Math.hypot(ax, ay) > 0.2) {
      inp.mx += ax;
      inp.my += ay;
    }
    const b = i => gp.buttons[i] && gp.buttons[i].pressed,
      pv = padPrev[pi],
      edge = i => b(i) && !pv[i];
    if (b(12)) inp.my -= 1;
    if (b(13)) inp.my += 1;
    if (b(14)) inp.mx -= 1;
    if (b(15)) inp.mx += 1;
    inp.act ||= edge(0);
    inp.work ||= edge(2);
    inp.cyc ||= edge(3);
    inp.back ||= edge(1);
    inp.up ||= edge(12) || (ay < -0.6 && !pv.ay);
    inp.down ||= edge(13) || (ay > 0.6 && !pv.ay);
    if (edge(9)) toggleLedger();
    padPrev[pi] = gp.buttons.map(x => x.pressed);
    padPrev[pi].ay = Math.abs(ay) > 0.6;
  }
  const m = Math.hypot(inp.mx, inp.my);
  if (pi === 0) touchInput(inp);
  const m2 = Math.hypot(inp.mx, inp.my);
  if (m2 > 1) {
    inp.mx /= m2;
    inp.my /= m2;
  }
  if (m > 1) {
    inp.mx /= m;
    inp.my /= m;
  }
  return inp;
}
