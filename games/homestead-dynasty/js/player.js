// Homestead Dynasty · player.js
// Player characters: driving, working, chainsaw, entering and leaving machines.
'use strict';
const menus = [null, null];
let paused = false,
  ledgerOpen = false,
  ledgerTab = 'family';
function nearVeh(p) {
  let best = null,
    bd = 1.8;
  G.vehicles.forEach(v => {
    if (v.driver !== null || v.transit) return;
    const d = Math.hypot(v.x - p.x, v.y - p.y);
    if (d < bd) {
      bd = d;
      best = v;
    }
  });
  return best;
}
function interact(p) {
  if (!p.veh) {
    const v = nearVeh(p);
    if (v) {
      v.driver = p.idx;
      v.ai = null;
      // you've taken the wheel: any standing orders on this machine are dropped
      if (v.order) {
        delete v.order;
        if (typeof MP !== 'undefined' && MP.pick === v.id) MP.pick = null;
      }
      p.veh = v.id;
      p.work = false;
      const m = implOf(v);
      toast(`${VEH[v.type].full}${m ? ' + ' + IMPL[m.type].name : ''}`, p.idx ? '#3fa3ff' : '#ff8a1f');
      return;
    }
  }
  const h = hsAtYard(p.x, p.y);
  if (h && h.owned) {
    openYardMenu(p, h);
    return;
  }
  if (p.veh) exitVeh(p);
  else toast('Walk up to a machine to drive it, or into an owned yard for the yard menu.');
}
function exitVeh(p) {
  const v = vehById(p.veh);
  if (!v) return;
  v.driver = null;
  v.left = G.day;
  p.veh = null;
  p.work = false;
  const ox = Math.cos(v.a + Math.PI / 2) * 1.1,
    oy = Math.sin(v.a + Math.PI / 2) * 1.1;
  if (!isSolid(v.x + ox, v.y + oy)) {
    p.x = v.x + ox;
    p.y = v.y + oy;
  }
}
function footprint(v, m, fn) {
  const I = IMPL[m.type],
    off = implOff(v);
  const c = Math.cos(v.a),
    s = Math.sin(v.a);
  for (let k = 0; k < I.w; k++) {
    const o = k - (I.w - 1) / 2;
    fn(v.x + c * off - s * o * 0.95, v.y + s * off + c * o * 0.95);
  }
}
function updatePlayer(p, inp, dt) {
  if (menus[p.idx]) {
    menuInput(p, inp);
    return;
  }
  const who = person(p.pid);
  if (inp.cyc) {
    p.seed = (p.seed % 4) + 1;
    toast(`P${p.idx + 1} seed: ${CROPS[p.seed].name} (${fmt(CROPS[p.seed].seed)}/tile)`, p.idx ? '#3fa3ff' : '#ff8a1f');
  }
  if (inp.act) {
    interact(p);
    if (menus[p.idx]) return;
  }
  const v = p.veh ? vehById(p.veh) : null,
    m = implOf(v);
  if (inp.work && v && VEH[v.type].cargo) playerAction(p, v);
  else if (inp.work && v && VEH[v.type].cls === 'skidder')
    toast('Skidders grab logs as you drive over them, and drop them at a Log Landing.');
  else if (inp.work) {
    if (v && !m) {
      toast('No implement hitched. Hitch one in a yard.');
    } else if (v && !implOK(v, m)) {
      toast(`${VEH[v.type].name} can't run the ${IMPL[m.type].name}.`);
    } else p.work = !p.work;
  }
  const mag = Math.hypot(inp.mx, inp.my);
  if (v) {
    const d = VEH[v.type];
    let sp = d.speed;
    const working = p.work && m && implOK(v, m);
    if (working && v.downT > 0) {
      v.downT -= dt * G.speed;
      sp = 0;
    } else if (working) {
      const I = IMPL[m.type];
      sp =
        Math.min(sp, I.ws) *
        (0.5 + v.cond / 200) *
        (0.85 + (who ? who.skills[JOBS[I.job].cat] : 0) / 400) *
        workSpecMult(hsAt(v.x, v.y), I.job);
    }
    const t = tileAt(v.x, v.y);
    if (t === T.ROAD && !working) sp *= 1.35;
    else if (t === T.FOREST && d.cls !== 'forestry') sp *= 0.4;
    if (mag > 0.1) {
      moveEnt(v, inp.mx * sp * dt, inp.my * sp * dt);
      const ta = Math.atan2(inp.my, inp.mx);
      let da = ((ta - v.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      v.a += clamp(da, -7 * dt, 7 * dt);
    }
    p.x = v.x;
    p.y = v.y;
    p.a = v.a;
    playerAuto(p, v, dt);
    v.raised = !working;
    if (working && mag > 0.1) {
      const job = IMPL[m.type].job,
        blk = seasonBlock(job);
      if (blk) {
        p.hint = blk;
      } else {
        p.hint = null;
        footprint(v, m, (x, y) => {
          if (inB(x, y)) applyJob(job, idx(x, y), { h: hsAt(x, y), who, veh: v, crop: p.seed, player: true });
        });
      }
    } else p.hint = null;
  } else {
    const sp = 4.2;
    if (mag > 0.1) {
      moveEnt(p, inp.mx * sp * dt, inp.my * sp * dt);
      p.a = Math.atan2(inp.my, inp.mx);
    }
    if (p.work) {
      const fx = p.x + Math.cos(p.a) * 0.9,
        fy = p.y + Math.sin(p.a) * 0.9;
      const i = inB(fx, fy) ? idx(fx, fy) : -1;
      const h = i >= 0 ? hsAt(fx, fy) : null;
      if (i >= 0 && G.tiles[i] === T.FOREST && h && h.owned) {
        p.chain += dt * CHAINSAW.ws * (0.85 + (who ? who.skills.forestry : 0) / 300);
        p.hint = 'Felling…';
        if (p.chain >= 1) {
          p.chain = 0;
          applyJob('fell', i, { h, who, player: true });
        }
      } else {
        p.chain = 0;
        p.hint = i >= 0 && G.tiles[i] === T.FOREST ? "You don't own this land" : 'Face a tree on your land to fell it';
      }
    } else {
      p.chain = 0;
      p.hint = null;
    }
  }
}
function moveEnt(e, dx, dy) {
  const nx = e.x + dx,
    ny = e.y + dy;
  if (e.type && VEH[e.type] && (dx || dy)) e.lastUsed = G.day;
  if (nx > 0.3 && nx < MW - 0.3 && !isSolid(nx, e.y)) e.x = nx;
  if (ny > 0.3 && ny < MH - 0.3 && !isSolid(e.x, ny)) e.y = ny;
}
