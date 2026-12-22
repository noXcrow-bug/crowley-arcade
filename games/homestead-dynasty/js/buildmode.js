// Homestead Dynasty · buildmode.js
// Build mode: a top-down layout view of one homestead. Pick a building and click to place it,
// paint new yard, move or demolish. The game pauses while you plan.
'use strict';
const BM = {
  on: false,
  h: null,
  tool: null,
  type: null,
  cat: 'Machines',
  cam: { x: 0, y: 0 },
  m: null,
  down: false,
  moving: null,
  msg: '',
};

function openBuild(h) {
  closeShop();
  if (ledgerOpen) toggleLedger();
  BM.on = true;
  BM.h = h;
  BM.tool = null;
  BM.moving = null;
  const c = yardCenter(h);
  BM.cam = { x: c.x, y: c.y };
  $('buildbar').classList.remove('hidden');
  renderBuildBar();
}
function closeBuild() {
  if (BM.moving) cancelMove();
  BM.on = false;
  $('buildbar').classList.add('hidden');
}
function cancelMove() {
  if (BM.moving) {
    G.blds.push(BM.moving.b);
    rebuildOcc();
    BM.moving = null;
  }
}
function renderBuildBar() {
  const h = BM.h;
  const types = Object.keys(BTYPES).filter(t => BTYPES[t].cat === BM.cat);
  $('bbTitle').textContent = `${h.name} · layout`;
  $('bbInfo').innerHTML =
    `Grain ${Math.round(grainUsed(h))}/${grainCap(h)} · Shelter ${shelterCap(h)} · Animals ${ANIMAL_KEYS.filter(k => herdCap(h, k)).map(k => ANIMALS[k].name + ' ' + herdCap(h, k)).join(', ') || 'none'} · Hired max ${hiredCap(h)} · Upkeep ${fmt(upkeep(h))}/day${dryerBonus(h) > 1 ? ` · Dryer +${Math.round((dryerBonus(h) - 1) * 100)}%` : ''}${repairSpeed(h) ? ` · Repairs ×${repairSpeed(h)}` : ''}`;
  $('bbCats').innerHTML =
    BCATS.map(c => `<button data-b="cat:${c}" class="${BM.cat === c ? 'on' : ''}">${c}</button>`).join('') +
    `<span class="bb-sp"></span><button data-b="tool:pave" class="${BM.tool === 'pave' ? 'on' : ''}">Pave yard ${fmt(ECON.paveTile)}/tile</button><button data-b="tool:move" class="${BM.tool === 'move' ? 'on' : ''}">Move</button><button data-b="tool:demolish" class="${BM.tool === 'demolish' ? 'on' : ''}">Demolish (50% back)</button><button class="go" data-b="done">Done</button>`;
  $('bbCards').innerHTML = types
    .map(t => {
      const d = BTYPES[t],
        n = bldsOf(h, (x, b) => b.t === t).length;
      return `<button class="bb-card ${BM.tool === 'place' && BM.type === t ? 'on' : ''}" data-b="place:${t}" ${G.money < d.price ? 'disabled' : ''}>
      <img src="${buildingIcon(t)}" alt=""><b>${d.name}</b><span>${d.w}×${d.h} · ${fmt(d.price)} · ${fmt(d.up)}/day${n ? ` · have ${n}` : ''}</span><small>${d.desc}</small></button>`;
    })
    .join('');
  $('bbMsg').textContent =
    BM.msg ||
    (BM.tool === 'place'
      ? `Click to place the ${BTYPES[BM.type].name}. The door is the bottom middle, and it needs yard in front. Esc to stop.`
      : BM.tool === 'pave'
        ? 'Click or drag on cleared land next to the yard to pave it.'
        : BM.tool === 'move'
          ? BM.moving
            ? 'Click where it should go (free). Esc puts it back.'
            : 'Click a building to pick it up.'
          : BM.tool === 'demolish'
            ? 'Click a building to tear it down for half its price.'
            : TOUCH.on
              ? 'Pick a building or a tool. Drag the map to look around.'
              : 'Pick a building, or a tool. Drag the map or use WASD/arrows to pan.');
}
function buildClick(e) {
  const t = e.target.closest('[data-b]');
  if (!t) return;
  const [a, x] = t.dataset.b.split(':');
  BM.msg = '';
  if (a === 'done') return closeBuild();
  if (a === 'cat') BM.cat = x;
  if (a === 'place') ((BM.tool = 'place'), (BM.type = x));
  if (a === 'tool') {
    if (BM.moving) cancelMove();
    BM.tool = BM.tool === x ? null : x;
  }
  renderBuildBar();
}
// footprint top-left for the ghost under the mouse
function ghostAt(t) {
  const d = BTYPES[t];
  return { x: Math.floor(BM.m.x - d.w / 2 + 0.5), y: Math.floor(BM.m.y - d.h / 2 + 0.5) };
}
function buildMouse(kind, wx, wy) {
  BM.m = { x: wx, y: wy };
  const h = BM.h;
  if (kind === 'down') BM.down = true;
  if (kind === 'up') BM.down = false;
  if (BM.tool === 'pave' && (kind === 'down' || (kind === 'move' && BM.down))) {
    if (pave(h, Math.floor(wx), Math.floor(wy))) renderBuildBar();
    return;
  }
  if (kind !== 'down') return;
  if (BM.tool === 'place') {
    const g = ghostAt(BM.type),
      err = placeBuilding(h, BM.type, g.x, g.y);
    BM.msg = err ? '✕ ' + err : `${BTYPES[BM.type].name} built.`;
    if (!err && BTYPES[BM.type].max) BM.tool = null;
  } else if (BM.tool === 'demolish') {
    const b = bAt(wx, wy);
    if (b && b.hs === h.id) {
      const err = demolish(b);
      BM.msg = err ? '✕ ' + err : `${BTYPES[b.t].name} torn down.`;
    }
  } else if (BM.tool === 'move') {
    if (!BM.moving) {
      const b = bAt(wx, wy);
      if (b && b.hs === h.id) {
        G.blds = G.blds.filter(q => q !== b);
        rebuildOcc();
        BM.moving = { b };
      }
    } else {
      const b = BM.moving.b,
        g = ghostAt(b.t),
        err = canPlace(h, b.t, g.x, g.y);
      if (err) BM.msg = '✕ ' + err;
      else {
        b.x = g.x;
        b.y = g.y;
        G.blds.push(b);
        BM.moving = null;
        rebuildOcc();
        G.vehicles.forEach(v => {
          if (!v.transit && bAt(v.x, v.y) === b) {
            const s = parkSpot(h, v);
            v.x = s.x;
            v.y = s.y;
          }
        });
        G.hs.forEach(q => (q._plan = 0));
        BM.msg = 'Moved.';
      }
    }
  }
  renderBuildBar();
}
function buildPan(dt) {
  const k = (a, b) => keys[a] || keys[b];
  const sp = 22 * dt;
  if (k('KeyA', 'ArrowLeft')) BM.cam.x -= sp;
  if (k('KeyD', 'ArrowRight')) BM.cam.x += sp;
  if (k('KeyW', 'ArrowUp')) BM.cam.y -= sp;
  if (k('KeyS', 'ArrowDown')) BM.cam.y += sp;
  BM.cam.x = clamp(BM.cam.x, 0, MW);
  BM.cam.y = clamp(BM.cam.y, 0, MH);
}
// overlay drawn on the map in build mode (ctx already translated to world pixels)
function drawBuildOverlay() {
  const h = BM.h;
  for (const i of yardTiles(h)) {
    ctx.strokeStyle = 'rgba(255,255,255,.12)';
    ctx.strokeRect((i % MW) * TS + 0.5, ((i / MW) | 0) * TS + 0.5, TS - 1, TS - 1);
  }
  if (BM.tool === 'pave') {
    ctx.fillStyle = 'rgba(120,200,255,.25)';
    for (let y = h.y0; y <= h.y1; y++)
      for (let x = h.x0; x <= h.x1; x++) if (canPave(h, x, y)) ctx.fillRect(x * TS, y * TS, TS, TS);
  }
  G.blds.forEach(b => {
    if (b.hs !== h.id) return;
    const d = BTYPES[b.t];
    ctx.font = '700 12px "Barlow Condensed"';
    const tw = ctx.measureText(d.name).width;
    ctx.fillStyle = 'rgba(15,18,20,.75)';
    ctx.fillRect(b.x * TS + 2, b.y * TS + 2, tw + 8, 15);
    ctx.fillStyle = '#ffe3a1';
    ctx.fillText(d.name, b.x * TS + 6, b.y * TS + 13);
    const dr = doorOf(b);
    ctx.fillStyle = 'rgba(255,220,120,.55)';
    ctx.beginPath();
    ctx.moveTo(dr.x * TS, (dr.y - 0.2) * TS);
    ctx.lineTo((dr.x - 0.3) * TS, (dr.y + 0.25) * TS);
    ctx.lineTo((dr.x + 0.3) * TS, (dr.y + 0.25) * TS);
    ctx.fill();
  });
  if (!BM.m) return;
  const t = BM.tool === 'place' ? BM.type : BM.moving ? BM.moving.b.t : null;
  if (t) {
    const d = BTYPES[t],
      g = ghostAt(t),
      ok = !canPlace(h, t, g.x, g.y);
    ctx.globalAlpha = 0.65;
    drawBuildingAt(ctx, t, g.x * TS, g.y * TS, d.w, d.h, TS, null);
    ctx.globalAlpha = 1;
    ctx.fillStyle = ok ? 'rgba(80,220,120,.3)' : 'rgba(230,60,50,.35)';
    ctx.fillRect(g.x * TS, g.y * TS, d.w * TS, d.h * TS);
    ctx.strokeStyle = ok ? '#6fe08a' : '#ff6b5b';
    ctx.lineWidth = 2;
    ctx.strokeRect(g.x * TS, g.y * TS, d.w * TS, d.h * TS);
    ctx.strokeRect((g.x + Math.floor(d.w / 2)) * TS, (g.y + d.h) * TS, TS, TS);
    ctx.lineWidth = 1;
  } else if (BM.tool === 'demolish' || BM.tool === 'move') {
    const b = bAt(BM.m.x, BM.m.y);
    if (b && b.hs === h.id) {
      ctx.strokeStyle = BM.tool === 'demolish' ? '#ff6b5b' : '#9fd0ef';
      ctx.lineWidth = 3;
      ctx.strokeRect(b.x * TS, b.y * TS, b.w * TS, b.h * TS);
      ctx.lineWidth = 1;
    }
  }
}
