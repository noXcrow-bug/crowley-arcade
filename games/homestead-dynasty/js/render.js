// Homestead Dynasty · render.js
// Toasts and all canvas drawing: tiles, buildings, machines, people, HUD.
'use strict';
function toast(msg, col) {
  const d = document.createElement('div');
  d.textContent = msg;
  if (col) d.style.borderLeftColor = col;
  const box = $('toasts');
  box.appendChild(d);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => d.remove(), 5200);
}

// ---------- rendering ----------
const cv = $('c'),
  ctx = cv.getContext('2d');
let dpr = 1;
function resize() {
  dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = innerWidth * dpr;
  cv.height = innerHeight * dpr;
}
addEventListener('resize', resize);
resize();
// pointer events cover mouse and touch. In build mode with no tool picked, dragging pans the view.
let panDrag = null;
cv.addEventListener('pointerdown', e => {
  if (!G || !running || !BM.on) return;
  const w = worldAt(e.clientX, e.clientY);
  if (!w) return;
  if (!BM.tool || (BM.tool === 'move' && !BM.moving && !bAt(w.x, w.y))) {
    panDrag = { x: e.clientX, y: e.clientY, cx: BM.cam.x, cy: BM.cam.y };
    return;
  }
  buildMouse('down', w.x, w.y);
});
addEventListener('pointerup', e => {
  panDrag = null;
  if (BM.on && BM.m) buildMouse('up', BM.m.x, BM.m.y);
});
cv.addEventListener('click', e => {
  if (!G || !running || ledgerOpen || BM.on) return;
  const w = worldAt(e.clientX, e.clientY);
  if (!w) return;
  // a machine under the click (or picking where to send one) comes before the yard
  if (machineClick(w)) return;
  const h = hsAtYard(w.x, w.y);
  if (h && h.owned) openShop(h);
  else if (h) toast(h.name + ' is for sale. Buy it in the Ledger.');
});
cv.addEventListener('pointermove', e => {
  if (!G || !running) return;
  if (BM.on && panDrag) {
    BM.cam.x = clamp(panDrag.cx - (e.clientX - panDrag.x) / TS / ZOOM, 0, MW);
    BM.cam.y = clamp(panDrag.cy - (e.clientY - panDrag.y) / TS / ZOOM, 0, MH);
    return;
  }
  const w = worldAt(e.clientX, e.clientY);
  if (BM.on) {
    if (w) buildMouse('move', w.x, w.y);
    cv.style.cursor = 'crosshair';
    return;
  }
  if (machineHover(e, w)) {
    cv.style.cursor = MP.pick ? 'crosshair' : 'pointer';
    return;
  }
  const h = w && hsAtYard(w.x, w.y);
  cv.style.cursor = MP.pick ? 'crosshair' : h && h.owned ? 'pointer' : 'default';
});
cv.addEventListener('pointerleave', () => {
  if (typeof MP !== 'undefined') MP.hover = null;
  if (typeof tipEl !== 'undefined') tipEl.classList.add('hidden');
});
const BASE = [
  '#6f9a45',
  '#2d5628',
  '#7a6a43',
  '#8a7b5c',
  '#7b5a3a',
  '#5e4026',
  '#5e4026',
  '#000',
  '#b9a46a',
  '#b9a46a',
  '#454749',
  '#9a958a',
  '#3a7bbf',
  '#57b043',
  '#8fb34a',
  '#6f9f42',
  '#a39e93',
];
function drawTile(x, y, i) {
  const t = G.tiles[i],
    px = x * TS,
    py = y * TS,
    h = hash2(x, y, 3);
  let col = BASE[t];
  if (t === T.RIPE) col = CROPS[G.crop[i]].ripe;
  if (t === T.GRASS || t === T.PASTURE || t === T.GRAZED) col = h < 0.5 ? col : shade(col, -8);
  ctx.fillStyle = col;
  ctx.fillRect(px, py, TS + 0.5, TS + 0.5);
  switch (t) {
    case T.FOREST:
      ctx.fillStyle = '#1f421c';
      ctx.beginPath();
      ctx.arc(px + 6 + h * 8, py + 8 + h * 4, 7, 0, 7);
      ctx.arc(px + 15 + h * 4, py + 15, 8, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#3e7535';
      ctx.beginPath();
      ctx.arc(px + 5 + h * 8, py + 6 + h * 4, 3.5, 0, 7);
      ctx.arc(px + 13 + h * 4, py + 13, 4, 0, 7);
      ctx.fill();
      break;
    case T.STUMPS:
      ctx.fillStyle = '#4e3a22';
      ctx.beginPath();
      ctx.arc(px + 7 + h * 6, py + 8, 3, 0, 7);
      ctx.arc(px + 16, py + 16 - h * 4, 3.5, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#b99a64';
      ctx.beginPath();
      ctx.arc(px + 7 + h * 6, py + 8, 1.6, 0, 7);
      ctx.arc(px + 16, py + 16 - h * 4, 1.8, 0, 7);
      ctx.fill();
      break;
    case T.ROUGH:
      ctx.fillStyle = '#b5b4ac';
      ctx.beginPath();
      ctx.arc(px + 6 + h * 10, py + 7, 2.6, 0, 7);
      ctx.arc(px + 16, py + 15 + h * 4, 3.2, 0, 7);
      ctx.arc(px + 5, py + 18, 1.8, 0, 7);
      ctx.fill();
      break;
    case T.SOIL:
      ctx.fillStyle = '#6d4f33';
      ctx.fillRect(px + 4 + h * 10, py + 6, 3, 2);
      ctx.fillRect(px + 12, py + 16 - h * 6, 3, 2);
      break;
    case T.TILLED:
      ctx.fillStyle = '#4c331e';
      for (let k = 3; k < TS; k += 6) ctx.fillRect(px, py + k, TS, 2);
      break;
    case T.PLANTED: {
      const c = CROPS[G.crop[i]],
        g = Math.min(1, G.growth[i] / c.grow);
      ctx.fillStyle = '#4c331e';
      for (let k = 3; k < TS; k += 6) ctx.fillRect(px, py + k, TS, 2);
      ctx.fillStyle = g < 0.6 ? '#5fa040' : '#7fb24a';
      ctx.globalAlpha = 0.35 + g * 0.65;
      const hh = 1 + g * 3;
      for (let k = 2; k < TS; k += 6) ctx.fillRect(px, py + k, TS, hh);
      ctx.globalAlpha = 1;
      break;
    }
    case T.RIPE: {
      ctx.fillStyle = shade(col, -25);
      if (G.crop[i] === 3) {
        for (let k = 3; k < TS; k += 6) for (let j = 2; j < TS; j += 5) ctx.fillRect(px + j, py + k - 1, 2, 4);
      } else for (let k = 2; k < TS; k += 6) ctx.fillRect(px, py + k, TS, 2);
      break;
    }
    case T.SWATHED:
      ctx.fillStyle = '#d6be3c';
      ctx.fillRect(px, py + 8, TS, 8);
      ctx.fillStyle = '#a8932d';
      ctx.fillRect(px, py + 11, TS, 2);
      break;
    case T.STUBBLE:
      ctx.fillStyle = '#9c8a55';
      for (let k = 4; k < TS; k += 6)
        for (let j = 1 + ((k / 6) % 2) * 3; j < TS; j += 6) ctx.fillRect(px + j, py + k, 1.5, 3);
      break;
    case T.WATER:
      ctx.fillStyle = '#5a98d6';
      ctx.fillRect(px + 3 + h * 8, py + 8, 6, 1.5);
      break;
    case T.PASTURE:
      ctx.fillStyle = '#3f8f30';
      ctx.fillRect(px + 4 + h * 10, py + 5, 2, 4);
      ctx.fillRect(px + 14, py + 14 - h * 5, 2, 4);
      break;
    case T.ROAD:
      if (y === 48 || x === 57 || x === 113 || x === 159) break;
      ctx.fillStyle = '#c9b44a';
      if (y === 49 && x % 3 === 0) ctx.fillRect(px, py - 1, TS * 0.6, 2);
      if ((x === 58 || x === 114 || x === 160) && y % 3 === 0) ctx.fillRect(px - 1, py, 2, TS * 0.6);
      break;
    case T.MOWN:
      ctx.fillStyle = '#c9c36a';
      ctx.fillRect(px, py + 9, TS, 6);
      ctx.fillStyle = '#a7a34c';
      ctx.fillRect(px, py + 11, TS, 2);
      break;
    case T.GRAZED:
      ctx.fillStyle = '#5b8f3a';
      ctx.fillRect(px + 5 + h * 9, py + 7, 2, 2);
      break;
    case T.TOWN:
      ctx.fillStyle = '#958f84';
      if ((x + y) % 2) ctx.fillRect(px, py, TS, TS);
      break;
    case T.YARD:
      ctx.fillStyle = '#8a857a';
      ctx.fillRect(px + h * 18, py + h * 14, 2, 2);
      ctx.fillRect(px + 18 - h * 10, py + 6 + h * 10, 2, 2);
      break;
    case T.GRASS:
      if (h > 0.85) {
        ctx.fillStyle = '#5b8738';
        ctx.fillRect(px + h * 14, py + 8, 2, 4);
      }
      break;
  }
}
function drawFx(x, y, i) {
  const f = G.fx[i];
  if (!f) return;
  const px = x * TS,
    py = y * TS;
  if (f & FX.LOGS) {
    ctx.fillStyle = '#7a4c22';
    ctx.fillRect(px + 3, py + 15, TS - 6, 4);
    ctx.fillStyle = '#9a6a35';
    ctx.fillRect(px + 5, py + 10, TS - 9, 4);
  }
  if (f & FX.WEEDS && (G.tiles[i] === T.PLANTED || G.tiles[i] === T.RIPE)) {
    ctx.fillStyle = '#8e5fa8';
    const hh = hash2(x, y, 5);
    ctx.fillRect(px + 3 + hh * 14, py + 4, 3, 3);
    ctx.fillRect(px + 14 - hh * 8, py + 15, 3, 3);
  }
  if (f & FX.FERT && (G.tiles[i] === T.TILLED || G.tiles[i] === T.PLANTED)) {
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    ctx.fillRect(px + 2, py + 2, 2, 2);
    ctx.fillRect(px + 12, py + 9, 2, 2);
    ctx.fillRect(px + 7, py + 18, 2, 2);
  }
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255),
    g = clamp(((n >> 8) & 255) + amt, 0, 255),
    b = clamp((n & 255) + amt, 0, 255);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}
function drawPerson(x, y, col, a) {
  ctx.fillStyle = 'rgba(0,0,0,.3)';
  ctx.beginPath();
  ctx.arc(x * TS + 2, y * TS + 3, 6, 0, 7);
  ctx.fill();
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(x * TS, y * TS, 6, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#f0c9a0';
  ctx.beginPath();
  ctx.arc(x * TS + Math.cos(a) * 2, y * TS + Math.sin(a) * 2, 3, 0, 7);
  ctx.fill();
}
const PCOL = ['#ff8a1f', '#3fa3ff'];
function drawView(vx, vy, vw, vh, p) {
  const tgt = BM.on ? BM.cam : p.veh ? vehById(p.veh) : p;
  // ZOOM scales the world; vw/vh below are the visible size in world pixels
  const Z = ZOOM,
    sw = vw,
    sh = vh;
  vw = sw / Z;
  vh = sh / Z;
  const bar = BM.on ? $('buildbar').offsetHeight / 2 / Z : 0;
  let cx = tgt.x * TS - vw / 2,
    cy = tgt.y * TS - vh / 2 + bar;
  cx = clamp(cx, 0, Math.max(0, MW * TS - vw));
  cy = clamp(cy, 0, Math.max(0, MH * TS - vh + bar * 2));
  views.push({ vx, vy, vw: sw, vh: sh, cx, cy, z: Z });
  ctx.save();
  ctx.beginPath();
  ctx.rect(vx, vy, sw, sh);
  ctx.clip();
  ctx.translate(vx, vy);
  ctx.scale(Z, Z);
  ctx.translate(-cx, -cy);
  const x0 = Math.max(0, Math.floor(cx / TS)),
    y0 = Math.max(0, Math.floor(cy / TS)),
    x1 = Math.min(MW - 1, Math.ceil((cx + vw) / TS)),
    y1 = Math.min(MH - 1, Math.ceil((cy + vh) / TS));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) drawTile(x, y, x + y * MW);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (G.fx[x + y * MW]) drawFx(x, y, x + y * MW);
  G.blds.forEach(b => {
    if (b.x > x1 + 1 || b.x + b.w < x0 - 1 || b.y > y1 + 2 || b.y + b.h < y0 - 1) return;
    drawBuildingAt(ctx, b.t, b.x * TS, b.y * TS, b.w, b.h, TS, b);
    if (b.t === 'buyer') {
      const B = BUYERS.find(q => q.id === b.buyer);
      ctx.font = '700 15px "Barlow Condensed"';
      const tw = ctx.measureText(B.name).width;
      ctx.fillStyle = 'rgba(15,18,20,.78)';
      ctx.fillRect(b.x * TS, (b.y - 1.6) * TS, tw + 12, 20);
      ctx.fillStyle = '#9fe0a8';
      ctx.fillText(B.name, b.x * TS + 6, (b.y - 1.6) * TS + 15);
      ctx.fillStyle = 'rgba(255,220,120,.5)';
      ctx.fillRect((B.dock.x - 1.5) * TS, (B.dock.y - 0.5) * TS, 3 * TS, TS);
    }
  });
  G.hs.forEach(h => {
    const X = h.x0 * TS,
      Y = h.y0 * TS,
      W = (h.x1 - h.x0 + 1) * TS,
      H = (h.y1 - h.y0 + 1) * TS;
    if (!h.owned) {
      ctx.fillStyle = 'rgba(15,15,20,.3)';
      ctx.fillRect(X, Y, W, H);
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = 'rgba(255,255,255,.55)';
    } else {
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(255,230,160,.6)';
    }
    ctx.lineWidth = 2;
    ctx.strokeRect(X + 1, Y + 1, W - 2, H - 2);
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
    drawAnimals(h);
    const hd = h.head && person(h.head);
    const lab = h.owned
      ? `${h.name} · ${PLANS[planOf(h)].name}${hd ? ' · ' + hd.name + "'s" : ''}${h.tier ? ' · ' + SPEC_NAME[h.spec] + ' ' + 'I'.repeat(h.tier) : ''}`
      : `${h.name} · for sale ${fmt(h.price)}`;
    ctx.font = '700 15px "Barlow Condensed"';
    const tw = ctx.measureText(lab).width;
    ctx.fillStyle = 'rgba(20,24,28,.78)';
    rrPath(X + 8, Y + 8, tw + 16, 22, 6);
    ctx.fill();
    ctx.fillStyle = h.owned ? '#ffe3a1' : '#e6e6e6';
    ctx.fillText(lab, X + 16, Y + 24);
  });
  if (
    G.mech &&
    G.mech.on &&
    G.mech.x != null &&
    (G.mech.state === 'walk' || G.mech.state === 'idle' || G.mech.state === 'back')
  ) {
    drawPerson(G.mech.x, G.mech.y, '#3d5f8f', 0);
  }
  if (G.butler && G.butler.on && G.butler.x != null && !G.butler.vid) drawPerson(G.butler.x, G.butler.y, '#2c2f33', 0);
  G.hs.forEach(h =>
    (h.crew || []).forEach(c => {
      if (!c.vid && (c.state === 'chop' || c.state === 'walkHome')) {
        drawPerson(c.x, c.y, '#7d5a3c', c.a || 0);
        if (c.carry) {
          // a log over the shoulder
          ctx.save();
          ctx.translate(c.x * TS, c.y * TS - 6);
          ctx.rotate(-0.35);
          ctx.fillStyle = '#7a4f2a';
          ctx.fillRect(-10, -2.5, 20, 5);
          ctx.fillStyle = '#d9b27a';
          ctx.beginPath();
          ctx.arc(10, 0, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        if (c.state === 'chop' && c.acc > 0) {
          ctx.fillStyle = '#000';
          ctx.fillRect(c.x * TS - 8, c.y * TS - 13, 16, 3);
          ctx.fillStyle = '#ffb84d';
          ctx.fillRect(c.x * TS - 8, c.y * TS - 13, 16 * c.acc, 3);
        }
      }
    }),
  );
  G.vehicles.forEach(v => {
    let lab = null,
      col = null;
    if (v.driver !== null && v.driver < G.players) {
      col = PCOL[v.driver];
    } else if (v.ai) {
      col = '#e8d9b5';
      if (v.ai.key === 'mech') {
        lab = 'Head Mechanic';
        col = '#9fc3ff';
      } else if (v.ai.key === 'butler') {
        lab = 'Butler';
        col = '#f0a6c8';
      } else {
        const h = G.hs[v.ai.h];
        const c = h && h.crew && h.crew.find(q => q.key === v.ai.key);
        if (c && c.w) lab = c.w.p ? c.w.p.name : 'Hired hand';
      }
    }
    if (!v.transit) drawVeh(v, lab, col);
  });
  activePl().forEach(q => {
    if (!q.veh) {
      drawPerson(q.x, q.y, PCOL[q.idx], q.a);
      if (q !== p) {
        const pp = person(q.pid);
        ctx.font = '600 11px Barlow';
        ctx.fillStyle = '#fff';
        ctx.fillText(pp ? pp.name : '', q.x * TS - 12, q.y * TS - 10);
      }
    } else if (q !== p) {
      const v = vehById(q.veh);
      ctx.font = '700 12px Barlow';
      ctx.fillStyle = PCOL[q.idx];
      ctx.fillText('P' + (q.idx + 1), v.x * TS - 6, v.y * TS - VEH[v.type].len * TS * 0.6 - 4);
    }
  });
  if (p.veh && p.work) {
    const v = vehById(p.veh),
      m = implOf(v);
    if (m && implOK(v, m)) {
      ctx.fillStyle = 'rgba(255,255,140,.18)';
      footprint(v, m, (x, y) => ctx.fillRect(Math.floor(x) * TS, Math.floor(y) * TS, TS, TS));
    }
  }
  if (!BM.on) drawMachineMarks(Z);
  if (BM.on) drawBuildOverlay();
  if (!p.veh && p.chain > 0 && !BM.on) {
    ctx.fillStyle = '#000';
    ctx.fillRect(p.x * TS - 12, p.y * TS - 16, 24, 4);
    ctx.fillStyle = '#ffb84d';
    ctx.fillRect(p.x * TS - 12, p.y * TS - 16, 24 * p.chain, 4);
  }
  // "Find" from the Fleet tab: a pulsing ring on the machine
  const pv = G.ping && performance.now() < G.ping.until && vehById(G.ping.id);
  if (pv) {
    const k = (performance.now() / 600) % 1;
    ctx.strokeStyle = `rgba(255,210,60,${1 - k})`;
    ctx.lineWidth = 3 / Z;
    ctx.beginPath();
    ctx.arc(pv.x * TS, pv.y * TS, TS * (1 + k * 2.5), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  // and an arrow at the edge of the screen pointing to it when it's off-screen
  if (pv) {
    const sx = (pv.x * TS - cx) * Z,
      sy = (pv.y * TS - cy) * Z;
    if (sx < 0 || sy < 0 || sx > sw || sy > sh) {
      const ax = clamp(sx, 30, sw - 30),
        ay = clamp(sy, 60, sh - 30),
        an = Math.atan2(sy - ay, sx - ax);
      ctx.save();
      ctx.translate(vx + ax, vy + ay);
      ctx.rotate(an);
      ctx.fillStyle = '#ffd23c';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(-10, -12);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-10, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.font = '700 13px Barlow';
      ctx.fillStyle = '#ffd23c';
      ctx.fillText(`${vName(pv)} · ${Math.round(Math.hypot(pv.x - tgt.x, pv.y - tgt.y))} tiles`, vx + clamp(ax - 60, 6, sw - 200), vy + ay + (ay > sh / 2 ? -22 : 30));
    }
  }
  if (!BM.on) drawHud(vx, vy, sw, sh, p);
}
// HUD plate: graphite brushed metal with rounded corners, like the panel headers
function plateRect(x, y, w, h) {
  const r = 11;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.45)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(58,66,73,.94)');
  g.addColorStop(0.5, 'rgba(36,42,47,.94)');
  g.addColorStop(1, 'rgba(23,27,31,.94)');
  ctx.fillStyle = g;
  rrPath(x, y, w, h, r);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.13)';
  ctx.lineWidth = 1;
  rrPath(x + 0.5, y + 0.5, w - 1, h - 1, r);
  ctx.stroke();
}
function drawHud(vx, vy, vw, vh, p) {
  const who = person(p.pid),
    v = p.veh ? vehById(p.veh) : null,
    m = implOf(v);
  const lines = [];
  lines.push(`${who ? who.name + ' (' + ageOf(who) + ')' : '?'}`);
  if (v) {
    const d = VEH[v.type];
    lines.push(`${d.full} · ${d.hp} hp · ${Math.round(v.cond)}%`);
    if (d.cargo === 'machine') {
      const m2 = G.vehicles.find(o => o.transit && o.transit.carried === v.id);
      lines.push(m2 ? `Carrying: ${vName(m2)}` : 'Empty trailer');
    } else if (d.cargo)
      lines.push(
        v.cargoN > 0
          ? `Cargo: ${Math.round(v.cargoN)}/${d.cap} ${GOODS[v.cargo].name.toLowerCase()}`
          : `Empty · carries ${d.cargo}`,
      );
    else if (d.cls === 'skidder') lines.push(`Logs: ${v.logs || 0}/${d.cap}`);
    else if (d.cls !== 'loader')
      lines.push(
        m
          ? `${IMPL[m.type].name} ${implOK(v, m) ? (p.work ? '▼ WORKING' : '▲ raised') : '✕ too heavy'}`
          : 'No implement',
      );
    if (holdCap(v))
      lines.push(
        `${tankCap(v) ? 'Tank' : 'Cart'}: ${Math.round(tankLoad(v))}/${holdCap(v)}${v.load ? ' ' + CROPS[v.load.c].name.toLowerCase() : ''}`,
      );
  } else lines.push(p.work ? 'Chainsaw running' : 'On foot');
  if ((m && IMPL[m.type].job === 'seed') || !v) lines.push(`Seed: ${CROPS[p.seed].name}`);
  const tx = p.x,
    ty = p.y,
    i = idx(tx, ty),
    h = hsAt(tx, ty);
  lines.push(
    `${h ? h.name + (h.owned ? '' : ' (not yours)') : 'Public land'} · ${G.tiles[i] === T.PLANTED || G.tiles[i] === T.RIPE ? CROPS[G.crop[i]].name + ' ' : ''}${TNAME[G.tiles[i]]}${G.tiles[i] === T.PLANTED ? ' ' + Math.round((G.growth[i] / CROPS[G.crop[i]].grow) * 100) + '%' : ''}`,
  );
  if (p.hint) lines.push('⚠ ' + p.hint);
  const w = Math.min(vw - 20, 310),
    hh = 22 + lines.length * 17 + (v ? 10 : 0),
    x = vx + 12,
    y = TOUCH.on ? vy + 58 : vy + vh - hh - 12;
  plateRect(x, y, w, hh);
  ctx.fillStyle = PCOL[p.idx];
  rrPath(x + 8, y + 10, 4, hh - 20, 2);
  ctx.fill();
  lines.forEach((l, k) => {
    ctx.font = k === 0 ? '700 17px "Barlow Condensed"' : '500 13px Barlow';
    ctx.fillStyle = l.startsWith('⚠') ? '#ffb09a' : k === 0 ? '#fff' : '#cfd6db';
    ctx.fillText(l, x + 20, y + 22 + k * 17, w - 30);
  });
  if (v) {
    // condition gauge under the text
    const by = y + hh - 13,
      bw = w - 40,
      c = v.cond / 100;
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    rrPath(x + 20, by, bw, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = v.cond < 35 ? '#e5533d' : v.cond < 60 ? '#e0a030' : '#3fbf6a';
    rrPath(x + 20, by, Math.max(5, bw * c), 5, 2.5);
    ctx.fill();
  }
  if (TOUCH.on) return;
  const near = !v && nearVeh(p);
  const yd = hsAtYard(p.x, p.y);
  const tip = G.players === 2 && p.idx === 1 ? ['Enter', 'R-Shift', '/'] : ['E', 'Space', 'Q'];
  let t = near
    ? `${tip[0]}: drive ${VEH[near.type].full}`
    : yd && yd.owned
      ? `${tip[0]}: yard menu · click yard: workshop`
      : v && VEH[v.type].cargo
        ? `${tip[0]}: get out · ${tip[1]}: load / unload / sell`
        : v
          ? `${tip[0]}: get out · ${tip[1]}: implement`
          : `${tip[1]}: chainsaw · ${tip[2]}: seed`;
  ctx.font = '600 12px Barlow';
  const tw = ctx.measureText(t).width;
  ctx.fillStyle = 'rgba(23,27,31,.82)';
  rrPath(vx + vw - tw - 30, vy + vh - 36, tw + 18, 24, 12);
  ctx.fill();
  ctx.fillStyle = '#e9edf0';
  ctx.fillText(t, vx + vw - tw - 21, vy + vh - 20);
}
function render() {
  views = [];
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const W = innerWidth,
    H = innerHeight;
  ctx.fillStyle = '#111';
  ctx.fillRect(0, 0, W, H);
  if (BM.on) drawView(0, 0, W, H, G.pl[0]);
  else if (G.players === 2) {
    const hw = Math.floor(W / 2);
    drawView(0, 0, hw - 2, H, G.pl[0]);
    drawView(hw + 2, 0, W - hw - 2, H, G.pl[1]);
    ctx.fillStyle = '#6b7278';
    ctx.fillRect(hw - 2, 0, 4, H);
  } else drawView(0, 0, W, H, G.pl[0]);
  const hist = G.hist || [],
    per = hist.length > 1 ? (hist[hist.length - 1] - hist[0]) / (hist.length - 1) : 0;
  $('tbMoney').textContent = fmt(G.money);
  $('tbTrend').textContent = hist.length > 1 ? `${per >= 0 ? '▲' : '▼'} ${fmt(Math.abs(per))}/day` : '';
  $('tbTrend').style.color = per >= 0 ? '#7be39a' : '#ff8a7a';
  $('tbMoney').style.color = G.money < 0 ? '#ff8a7a' : '#7be39a';
  loanBadge();
  $('tbDate').textContent =
    `Year ${year()} · ${SEASONS[season()]} day ${(doy() % SEASON_DAYS) + 1} · Gen ${G.generation}${paused ? ' · PAUSED' : ''}`;
}
