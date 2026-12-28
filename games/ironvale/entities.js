'use strict';
/* Ironvale — creatures: enemies, bosses, animals, projectiles, particles */
const BOXC = {}, LAMC = {}, BASC = {};
const BOX = (w, h, d) => BOXC[w + ',' + h + ',' + d] || (BOXC[w + ',' + h + ',' + d] = new THREE.BoxGeometry(w, h, d));
const PBOX = (w, h, d) => { const k = 'p' + w + ',' + h + ',' + d; if (!BOXC[k]) { BOXC[k] = new THREE.BoxGeometry(w, h, d); BOXC[k].translate(0, -h / 2, 0); } return BOXC[k]; };
const lamC = c => LAMC[c] || (LAMC[c] = new THREE.MeshLambertMaterial({ color: c }));
const basC = c => BASC[c] || (BASC[c] = new THREE.MeshBasicMaterial({ color: c }));
const lamN = c => new THREE.MeshLambertMaterial({ color: c });
function addBox(g, geo, m, x, y, z) { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); g.add(me); return me; }

let mobs = [], animals = [], projs = [], parts = [], meteors = [];
const BF = [1, 1.7, 2.6, 3.6, 4.8];

/* ---------- models live in beings.js ---------- */
/* a body's drawn height glides over the land instead of hopping from block to block, and takes the light where it stands */
function visY(b, dt) { const go = b.onGround || (b.vy0 != null && Math.abs(b.vel.y) < .01) ? groundOff(b.pos.x, b.pos.y, b.pos.z) : (b.gof || 0) * Math.exp(-dt * 6); b.gof = go; const want = b.pos.y + go; if (b.vy0 == null || Math.abs(b.vy0 - want) > 1.6) b.vy0 = want; else if (b.onGround) b.vy0 += (want - b.vy0) * Math.min(1, dt * 13); else b.vy0 = want + (b.vy0 - want) * Math.exp(-dt * 7); return b.vy0; }
function litAt(mats, x, y, z) { const L = lightAt(x, y, z); for (const m of mats) if (m.lit) { m.lit.x += (L[0] / 15 - m.lit.x) * .15; m.lit.y += (L[1] / 15 - m.lit.y) * .15; } }
function place(b, g, dt, mats) { g.position.set(b.pos.x, visY(b, dt), b.pos.z); if (mats) litAt(mats, b.pos.x, b.pos.y + 1, b.pos.z); }
const ENEMY = {
  ghoul: { hp: 10, dmg: 1.5, spd: 2.5, w: .6, h: 1.9, make: () => humanoid({ kind: 'ghoul', skin: 0x7d9a76, body: 0x4b3d5c, reach: 1 }) },
  bogghoul: { hp: 12, dmg: 1.8, spd: 2.3, w: .6, h: 1.9, make: () => humanoid({ kind: 'bogghoul', skin: 0x6c8a44, body: 0x3a4a2a, reach: 1, eye: 0xc0ff40 }) },
  archer: { hp: 8, dmg: 2, spd: 2.3, w: .6, h: 1.9, ranged: 'arrow', every: 2.6, make: () => humanoid({ kind: 'archer', skin: 0xe8e0c8, body: 0xc8c4b4, eye: 0x40c0ff, bow: 1 }) },
  brute: { hp: 30, dmg: 3.5, spd: 1.8, w: .9, h: 2.4, breaker: 1, make: () => humanoid({ kind: 'brute', s: 1.25, skin: 0x7c8c62, body: 0x3a3430, reach: 1, eye: 0xffa020 }) },
  wolf: { hp: 16, dmg: 2.5, spd: 5, w: .8, h: 1.1, make: () => quadruped({ kind: 'wolf', s: 1, body: 0xd8e4f0, dark: 0x8aa0b8, eye: 0x40d0ff, len: 1.1, leg: .45, tail: .5 }) },
  imp: { hp: 14, dmg: 3, spd: 3, w: .5, h: 1.2, ranged: 'fire', every: 2.4, hover: 1.2, make: () => humanoid({ kind: 'imp', s: .62, skin: 0xd8502c, body: 0x701810, eye: 0xffe040 }) },
  embrute: { hp: 40, dmg: 5, spd: 1.9, w: .9, h: 2.4, breaker: 1, make: () => humanoid({ kind: 'embrute', s: 1.3, skin: 0x4a3630, body: 0x201814, reach: 1, eye: 0xff6020, crown: 0xff6020 }) },
  b0: { boss: 0, dmg: 3, spd: 3.2, w: 1.4, h: 2.6, make: () => quadruped({ kind: 'stag', s: 1.9, body: 0x8a5a32, dark: 0x5a3a20, headCol: 0x9a6a3e, eye: 0xffe040, antlers: 0xe8dcc0, len: 1.3, leg: .7 }) },
  b1: { boss: 1, dmg: 4, spd: 2.2, w: 1, h: 3, make: () => humanoid({ kind: 'wight', s: 1.6, skin: 0xa8b4b0, body: 0x1e2226, eye: 0x80ffa0, crown: 0x7a8a9a }) },
  b2: { boss: 2, dmg: 5, spd: 3, w: 1.4, h: 1.4, serpent: 1, make: () => serpent({ body: 0x3a6a2a, belly: 0x6a9a3a }) },
  b3: { boss: 3, dmg: 5, spd: 3, w: 1.8, h: 2.4, make: () => quadruped({ kind: 'drake', s: 1.9, body: 0xa0d0f0, dark: 0x5080b0, eye: 0xffffff, wings: 0x80b0e0, tail: 1.4, len: 1.5, leg: .6 }) },
  b4: { boss: 4, dmg: 7, spd: 2.4, w: 1.4, h: 4.2, make: () => humanoid({ kind: 'king', s: 2.1, skin: 0x3a2420, body: 0x2a1a16, arm: 0x4a2a20, eye: 0xff8020, crown: 0xffc040, sword: 0xffa040 }) }
};
let lastBoss = null;
function spawnMob(kind, x, y, z, o) {
  const E = ENEMY[kind], md = E.make(), b = biomeAt(x, z), f = (o && o.f) || BF[b];
  const m = { kind, E, pos: new THREE.Vector3(x, y, z), vel: new THREE.Vector3(), w: E.w, h: E.h, mob: true, g: md.g, mats: md.mats, legs: md.legs, arms: md.arms, segs: md.segs,
    hp: E.boss != null ? BOSSES[E.boss].hp : Math.round(E.hp * f), dmg: E.dmg * (E.boss != null ? 1 : f), hurt: 0, atk: 1, shoot: E.every || 0, walk: 0, wd: Math.random() * 6.28,
    raid: o && o.raid, vil: o && o.vil, burnT: 0, slowT: 0, t: 0, timers: {}, groan: 3 + Math.random() * 8, breakT: 0, lair: o && o.lair };
  m.maxhp = m.hp;
  if (!m.segs) { md.g.position.copy(m.pos); scene.add(md.g); } else { m.trail = []; for (let i = 0; i < 40; i++) m.trail.push(m.pos.clone()); }
  mobs.push(m); if (E.boss != null) { lastBoss = m; sfx('roar'); }
  return m;
}
function removeMob(m) { if (m.segs) m.segs.forEach(s => scene.remove(s)); else scene.remove(m.g); const i = mobs.indexOf(m); if (i >= 0) mobs.splice(i, 1); if (m === lastBoss) lastBoss = null; }
function makeDummy(x, y, z) {
  const g = new THREE.Group(), mat = cMat(false); g.add(makeDummyModel(mat)); g.position.set(x, y, z); scene.add(g);
  const m = { kind: 'dummy', pos: g.position, vel: new THREE.Vector3(), w: .7, h: 2, hp: 999, maxhp: 999, g, mats: [mat], hurt: 0, wob: 0, timers: {} }; mobs.push(m); return m;
}

/* ---------- animals ---------- */
const ANIMAL = {
  sheep: { make: () => quadruped(ANI.sheep), w: .7, h: 1 },
  cow: { make: () => quadruped(Object.assign({ s: 1.15 }, ANI.cow)), w: .9, h: 1.3 },
  chicken: { make: () => quadruped(Object.assign({ s: .66 }, ANI.chicken)), w: .4, h: .6 },
  horse: { make: () => quadruped(Object.assign({ s: 1.25 }, ANI.horse)), w: 1, h: 1.6 },
  dog: { make: () => quadruped(Object.assign({ s: .8 }, ANI.dog)), w: .55, h: .8 }
};
function spawnAnimal(type, x, y, z) {
  const A = ANIMAL[type], md = A.make(), a = { type, pos: new THREE.Vector3(x, y, z), vel: new THREE.Vector3(), w: A.w, h: A.h, mob: true, g: md.g, mats: md.mats, head: md.head, legs: md.legs, walk: 0, wd: Math.random() * 6.28, wt: 0, cd: 0, follow: false };
  md.g.position.copy(a.pos); scene.add(md.g); animals.push(a); return a;
}
function removeAnimal(a) { scene.remove(a.g); const i = animals.indexOf(a); if (i >= 0) animals.splice(i, 1); }
function updateAnimals(dt) {
  for (const a of animals) {
    a.cd = Math.max(0, a.cd - dt);
    const rider = players.find(pl => pl.P.riding === a);
    if (rider) { const RP = rider.P; a.pos.copy(RP.pos); place(a, a.g, dt, a.mats); a.g.rotation.y = rider.yaw + Math.PI; a.walk += Math.hypot(RP.vel.x, RP.vel.z) * dt * 2.5; a.legs.forEach((l, i) => l.rotation.x = Math.sin(a.walk + (i % 2 ? Math.PI : 0)) * .7); continue; }
    if (a.type === 'dog' && a.tame) { const r = dogAI(a, dt); const k = Math.min(1, dt * 6); a.vel.x += (r.tx * r.sp - a.vel.x) * k; a.vel.z += (r.tz * r.sp - a.vel.z) * k;
      a.vel.y = Math.max(-30, a.vel.y - 26 * dt); moveBody(a, dt); if (a.hitWall && a.onGround) a.vel.y = 8; if (inLiquid(a)) a.vel.y = 2.5;
      const hs = Math.hypot(a.vel.x, a.vel.z); if (hs > .3) a.g.rotation.y = Math.atan2(a.vel.x, a.vel.z); a.walk += hs * dt * 5; a.legs.forEach((l, i) => l.rotation.x = a.tame.sit ? (i < 2 ? 0 : -1.2) : Math.sin(a.walk + (i % 2 ? Math.PI : 0)) * .6);
      place(a, a.g, dt, a.mats); if (a.g.userData.tail) a.g.userData.tail.rotation.z = Math.sin(time * 14) * .5; a.g.rotation.x = a.tame.sit ? -.35 : 0; if (a.tame.sit) a.g.position.y += .08; if (a.pos.y < -5) a.pos.set(CX, H0 + 2, CZ); continue; }
    let lp = null; for (const pl of players) { const d = a.pos.distanceTo(pl.P.pos), it = IT[pl.hotbar[pl.sel]]; if (d < 10 && d > 2 && it && it.feed) { lp = pl.P.pos; break; } }
    let tx = 0, tz = 0, sp = 0;
    if (lp) { const dp = a.pos.distanceTo(lp); tx = (lp.x - a.pos.x) / dp; tz = (lp.z - a.pos.z) / dp; sp = 2.6; }
    else { a.wt -= dt; if (a.wt <= 0) { a.wt = 2 + Math.random() * 5; a.wd = Math.random() < .5 ? -1 : Math.random() * 6.28; if (a.pen && a.pos.distanceTo(a.pen) > 8) { a.wd = Math.atan2(a.pen.x - a.pos.x, a.pen.z - a.pos.z); } } if (a.wd >= 0) { tx = Math.sin(a.wd); tz = Math.cos(a.wd); sp = a.type === 'horse' ? 1.6 : 1; } }
    if (sp) { const ahead = get(Math.floor(a.pos.x + tx * .8), Math.floor(a.pos.y - .5), Math.floor(a.pos.z + tz * .8)); if (!ahead && !get(Math.floor(a.pos.x + tx * .8), Math.floor(a.pos.y - 1.5), Math.floor(a.pos.z + tz * .8))) sp = 0; if (WAT[ahead]) sp = 0; }
    const k = Math.min(1, dt * 5); a.vel.x += (tx * sp - a.vel.x) * k; a.vel.z += (tz * sp - a.vel.z) * k;
    a.vel.y = Math.max(-30, a.vel.y - 26 * dt); moveBody(a, dt); if (a.hitWall && a.onGround) a.vel.y = 7.5;
    if (inLiquid(a)) a.vel.y = 2;
    if (sp) a.g.rotation.y = Math.atan2(a.vel.x, a.vel.z);
    a.walk += Math.hypot(a.vel.x, a.vel.z) * dt * 4; a.legs.forEach((l, i) => l.rotation.x = Math.sin(a.walk + (i % 2 ? Math.PI : 0)) * .5);
    place(a, a.g, dt, a.mats); if (a.head) { const gz = a.type !== 'dog' && !sp; a.graze = lerp(a.graze || 0, gz ? 1 : 0, Math.min(1, dt * 2)); a.head.rotation.x = a.graze * (a.type === 'chicken' ? .5 + Math.sin(time * 7 + a.wt) * .4 : .55 + Math.sin(time * 2.4) * .06); }
    if (a.pos.y < -5) { a.pos.set(CX, H0 + 2, CZ); }
  }
}

/* ---------- particles ---------- */
const CHIP = new THREE.IcosahedronGeometry(.075, 0), CHIP2 = new THREE.IcosahedronGeometry(.13, 0);
function puff(x, y, z, col, n, sp) { sp = sp || 4; for (let i = 0; i < n; i++) { const m = new THREE.Mesh(CHIP, basC(col)); m.position.set(x + (Math.random() - .5) * .6, y + (Math.random() - .5) * .6, z + (Math.random() - .5) * .6); scene.add(m); parts.push({ m, v: new THREE.Vector3((Math.random() - .5) * sp, Math.random() * sp + 1, (Math.random() - .5) * sp), life: .6 + Math.random() * .3 }); } }
function ring(x, y, z, r, col) { for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, m = new THREE.Mesh(CHIP2, basC(col)); m.position.set(x + Math.cos(a) * .5, y + .2, z + Math.sin(a) * .5); scene.add(m); parts.push({ m, v: new THREE.Vector3(Math.cos(a) * r * 2.2, 1.5, Math.sin(a) * r * 2.2), life: .45, ng: 1 }); } }
function updateParts(dt) { for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life -= dt; if (p.life <= 0) { scene.remove(p.m); parts.splice(i, 1); continue; } if (!p.ng) p.v.y -= 14 * dt; p.m.position.addScaledVector(p.v, dt); p.m.rotation.x += dt * 6; p.m.scale.setScalar(Math.min(1, p.life * 3)); } }

/* ---------- projectiles ---------- */
const PROJ = {
  arrow: { gr: 16, len: .7, col: 0xa8743e, head: 0xb8c0cc },
  bolt: { gr: 7, len: .45, col: 0x7a5230, head: 0xb8c0cc },
  earrow: { gr: 10, len: .6, col: 0xe8e4d4, head: 0x40c0ff },
  shadow: { gr: 0, ball: 0x40ff80, sz: .4 },
  spit: { gr: 12, ball: 0x90e030, sz: .45 },
  ice: { gr: 0, ball: 0xc0e8ff, sz: .3 },
  fire: { gr: 2, ball: 0xff7020, sz: .45 }
};
function projMesh(kind) {
  const P_ = PROJ[kind], g = new THREE.Group();
  if (P_.ball) { for (const [k, o] of [[1, .35], [.6, 1]]) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(P_.sz * k * .75, 1), new THREE.MeshBasicMaterial({ color: k < 1 ? mixC(P_.ball, 0xffffff, .55) : P_.ball, transparent: o < 1, opacity: o, depthWrite: o === 1 })); g.add(m); } }
  else { const m = new THREE.Mesh(cached('arrowfly' + kind, q => q.at(0, 0, -.42, [1.5708, 0, 0], 1, w => arrowModel(w))), matStill); m.castShadow = true; g.add(m); }
  scene.add(g); return g;
}
function fire(kind, from, dir, speed, dmg, owner, pl) { projs.push({ kind, pos: from.clone(), vel: dir.clone().normalize().multiplyScalar(speed), gr: PROJ[kind].gr, dmg, owner, pl, mesh: projMesh(kind), stuck: false, life: kind === 'ice' ? 1.2 : 7 }); }
function updateProjs(dt) {
  for (let i = projs.length - 1; i >= 0; i--) {
    const p = projs[i]; p.life -= dt;
    if (p.life <= 0) { scene.remove(p.mesh); projs.splice(i, 1); continue; }
    if (p.stuck) continue;
    const n = Math.max(1, Math.ceil(p.vel.length() * dt / .25)), s = dt / n; let gone = false;
    for (let k = 0; k < n && !gone && !p.stuck; k++) {
      p.pos.addScaledVector(p.vel, s); p.vel.y -= p.gr * s;
      const bx = Math.floor(p.pos.x), by = Math.floor(p.pos.y), bz = Math.floor(p.pos.z);
      if (bx < 0 || bz < 0 || bx >= W || bz >= D || by < -2) { gone = true; break; }
      const id = get(bx, by, bz);
      if (id && !NSL[id] && !PLN[id]) { if (PROJ[p.kind].ball) { gone = true; puff(p.pos.x, p.pos.y, p.pos.z, PROJ[p.kind].ball, 5); } else { p.stuck = true; p.life = 5; sfxAt('thunk', p.pos); } break; }
      if (p.owner === 'e') {
        for (const pl of players) { const Q = pl.P.pos; if (!pl.dead && Math.abs(p.pos.x - Q.x) < .5 && Math.abs(p.pos.z - Q.z) < .5 && p.pos.y > Q.y && p.pos.y < Q.y + 1.9) { hurtPlayer(p.dmg, p.vel.x * .05, p.vel.z * .05, p.kind, pl); gone = true; break; } }
        if (gone) break;
        for (const v of villagers) { if (v.knocked) continue; if (Math.abs(p.pos.x - v.pos.x) < .45 && Math.abs(p.pos.z - v.pos.z) < .45 && p.pos.y > v.pos.y && p.pos.y < v.pos.y + 1.8) { hurtVillager(v, p.dmg); gone = true; break; } }
      } else {
        for (const m of mobs) { if (Math.abs(p.pos.x - m.pos.x) < m.w / 2 + .15 && Math.abs(p.pos.z - m.pos.z) < m.w / 2 + .15 && p.pos.y > m.pos.y && p.pos.y < m.pos.y + m.h) { damageMob(m, p.dmg, p.vel.clone().normalize(), p.owner, p.pl); gone = true; break; } }
      }
    }
    if (gone) { scene.remove(p.mesh); projs.splice(i, 1); continue; }
    p.mesh.position.copy(p.pos); if (!p.stuck && !PROJ[p.kind].ball) p.mesh.lookAt(p.pos.x + p.vel.x, p.pos.y + p.vel.y, p.pos.z + p.vel.z);
  }
  for (let i = meteors.length - 1; i >= 0; i--) { const m = meteors[i]; m.t -= dt; m.mark.scale.setScalar(1 + Math.sin(time * 20) * .1);
    if (m.t <= 0) { scene.remove(m.mark); meteors.splice(i, 1); puff(m.x, m.y + .5, m.z, 0xff7020, 14, 6); sfxAt('fire', { x: m.x, y: m.y, z: m.z });
      for (const pl of players) { const Q = pl.P.pos; if (Math.hypot(Q.x - m.x, Q.z - m.z) < 2.6 && Math.abs(Q.y - m.y) < 3) hurtPlayer(m.dmg, 0, 0, 'fire', pl); } } }
}
function nearestPl(p) { let d = 1e9; for (const pl of players) d = Math.min(d, Math.hypot(p.x - pl.P.pos.x, p.y - pl.P.pos.y, p.z - pl.P.pos.z)); return d; }
function sfxAt(k, p) { sfx(k, clamp(1 - nearestPl(p) / 32, 0, 1)); }

/* ---------- damage ---------- */
function damageMob(m, d, dir, src, pl) {
  m.hurt = .18; pl = pl || curPl;
  if (m.kind === 'dummy') { m.wob = .45; sfx('dummy'); if (src === 'p') withPlayer(pl, () => pop('-' + d)); return; }
  if (src === 'p') withPlayer(pl, () => { pop('-' + d); const it = IT[held()]; if (it && it.frost) m.slowT = 3; if (it && it.fire) m.burnT = 3; });
  sfxAt('hit', m.pos); m.hp -= d;
  if (m.E.boss == null) { m.vel.x += dir.x * 6; m.vel.z += dir.z * 6; m.vel.y = 4.5; }
  if (m.hp <= 0) killMob(m, src === 'p' || src === 'v', src === 'p' ? pl : players[0]);
}
function killMob(m, loot, pl) {
  removeMob(m); puff(m.pos.x, m.pos.y + 1, m.pos.z, m.E && m.E.boss != null ? 0xffe080 : 0x7d9a76, m.E && m.E.boss != null ? 40 : 10, m.E && m.E.boss != null ? 9 : 4);
  if (m.E && m.E.boss != null) { bossDefeated(m); return; }
  if (!loot) return; sfxAt('ghoul', m.pos);
  withPlayer(pl || curPl, () => lootFor(m));
}
function lootFor(m) {
  const r = Math.random(), k = m.kind;
  if (k === 'archer') { add(160, 1 + (r < .4 ? 1 : 0)); if (r < .5) add(105, 2); }
  else if (k === 'ghoul' || k === 'bogghoul') { if (r < .35) add(160, 1); else if (r < .6) add(100, 1); }
  else if (k === 'brute' || k === 'embrute') { add(153, 1); if (r < .5) add(k === 'brute' ? 61 : 71, 1); }
  else if (k === 'wolf') { add(153, 1); if (r < .3) add(162, 1); }
  else if (k === 'imp') { if (r < .5) add(100, 2); else add(71, 1); }
}

/* ---------- AI ---------- */
function nearestTarget(m, range) {
  let best = null, bd = range;
  for (const pl of players) { if (pl.dead) continue; const d = m.pos.distanceTo(pl.P.pos); if (d < bd) { bd = d; best = { pos: pl.P.pos, isP: true, pl }; } }
  for (const v of villagers) { if (v.knocked || v.inside) continue; const d = m.pos.distanceTo(v.pos); if (d < bd) { bd = d; best = { pos: v.pos, v }; } }
  return best;
}
function los(a, b) { const o = new THREE.Vector3(a.x, a.y, a.z), d = new THREE.Vector3(b.x - a.x, b.y - a.y, b.z - a.z), len = d.length(); if (len < .01) return true; d.divideScalar(len); const h = raycast(o, d, len); return !h; }
function strike(m, tgt, dmg, dx, dz) { if (tgt.isP) hurtPlayer(dmg, dx, dz, 'melee', tgt.pl); else if (tgt.v) hurtVillager(tgt.v, dmg); }
function updateMobs(dt) {
  for (const m of mobs.slice()) {
    if (m.hurt > 0) m.hurt -= dt; const fl = m.hurt > 0; for (const mt of m.mats) mt.emissive.setRGB(...(fl ? [.5, .1, .06] : m.burnT > 0 ? [.3, .1, 0] : m.slowT > 0 ? [.03, .1, .25] : [0, 0, 0])); if (m.segs) litAt(m.mats, m.pos.x, m.pos.y + 1, m.pos.z);
    if (m.kind === 'dummy') { m.wob *= Math.pow(.02, dt); m.g.rotation.z = Math.sin(time * 24) * m.wob; continue; }
    m.t += dt; for (const k in m.timers) m.timers[k] -= dt;
    if (m.burnT > 0) { m.burnT -= dt; m.timers.burn = (m.timers.burn || 0); if (m.timers.burn <= 0) { m.timers.burn = .5; m.hp -= 1.5; if (m.hp <= 0) { killMob(m, true); continue; } } }
    if (m.slowT > 0) m.slowT -= dt;
    const E = m.E, boss = E.boss != null, range = boss ? 48 : 26;
    let tgt = nearestTarget(m, range);
    if (!tgt && m.raid && m.vil) tgt = { pos: new THREE.Vector3(m.vil.x + .5, m.vil.y, m.vil.z + .5), banner: 1 };
    let tx = 0, tz = 0, sp = 0, dist = 99, dx = 0, dz = 0;
    if (tgt) { dx = tgt.pos.x - m.pos.x; dz = tgt.pos.z - m.pos.z; dist = Math.hypot(dx, dz) || .01; tx = dx / dist; tz = dz / dist; sp = E.spd; }
    else { m.wd += (Math.random() - .5) * dt * 2; tx = Math.sin(m.wd); tz = Math.cos(m.wd); sp = boss ? 0 : 1; }
    if (m.slowT > 0) sp *= .5;
    if (E.ranged && tgt && !tgt.banner) { if (dist < 7) sp = -sp * .8; else if (dist < 13) { const s2 = Math.sin(m.t * .7); tx = -dz / dist * s2; tz = dx / dist * s2; sp = E.spd * .6; }
      m.shoot -= dt; if (m.shoot <= 0 && dist < 22) { m.shoot = E.every; const from = new THREE.Vector3(m.pos.x, m.pos.y + m.h * .8, m.pos.z), to = new THREE.Vector3(tgt.pos.x, tgt.pos.y + 1.3, tgt.pos.z);
        if (los(from, to)) { const dir = to.clone().sub(from); if (E.ranged === 'arrow') dir.y += dist * .06; fire(E.ranged === 'arrow' ? 'earrow' : 'fire', from, dir, E.ranged === 'arrow' ? 20 : 13, m.dmg, 'e'); sfxAt(E.ranged === 'arrow' ? 'bow' : 'fire', m.pos); } } }
    if (boss) { const r = bossAI(m, tgt, dist, dx, dz, dt); if (r) { tx = r.tx; tz = r.tz; sp = r.sp; } }
    if (!E.serpent) {
      const k = Math.min(1, dt * (m.onGround ? 6 : 1.5)); m.vel.x += (tx * sp - m.vel.x) * k; m.vel.z += (tz * sp - m.vel.z) * k;
      if (E.hover) { const ty = (topY(m.pos.x, m.pos.z) > 0 ? topY(m.pos.x, m.pos.z) : m.pos.y) + E.hover + Math.sin(m.t * 3) * .3; m.vel.y = (ty - m.pos.y) * 3; m.pos.addScaledVector(m.vel, dt); if (collides(m)) m.pos.addScaledVector(m.vel, -dt); }
      else { m.vel.y = Math.max(-40, m.vel.y - 26 * dt); moveBody(m, dt); if (m.hitWall && m.onGround) m.vel.y = boss ? 9 : 8; }
      if (inLiquid(m) === 'water') m.vel.y = Math.max(m.vel.y, 2.5);
      if (E.breaker && m.hitWall) { m.breakT += dt; if (m.breakT > 1.2) { m.breakT = 0; for (const yy of [0, 1]) { const bx = Math.floor(m.pos.x + tx * .9), by = Math.floor(m.pos.y + yy), bz = Math.floor(m.pos.z + tz * .9), id = get(bx, by, bz); if (id && (BL[id].wood || id === 26)) { setBlock(bx, by, bz, 0); puff(bx + .5, by + .5, bz + .5, avgCol[BL[id].t[1]], 6); sfxAt('break', m.pos); } } } } else m.breakT = 0;
      if (Math.abs(m.vel.x) + Math.abs(m.vel.z) > .2) m.g.rotation.y = Math.atan2(m.vel.x, m.vel.z) + (sp < 0 ? Math.PI : 0);
      m.walk += Math.hypot(m.vel.x, m.vel.z) * dt * 3; if (m.legs) { if (m.legs.length === 4) m.legs.forEach((l, i) => l.rotation.x = Math.sin(m.walk + (i % 2 ? Math.PI : 0)) * .6); else { m.legs[0].rotation.x = Math.sin(m.walk) * .7; m.legs[1].rotation.x = -Math.sin(m.walk) * .7; } }
      place(m, m.g, dt, m.mats); if (m.arms && !E.ranged && !boss) { const s_ = Math.sin(m.walk) * .22; m.arms[0].rotation.x = (E.breaker ? -.5 : -1.25) + s_ - (m.atk > .8 ? 1 : 0) * .7; m.arms[1].rotation.x = (E.breaker ? -.5 : -1.25) - s_ - (m.atk > .8 ? 1 : 0) * .7; } else if (m.arms && boss) { m.arms[0].rotation.x = -Math.sin(m.walk) * .35; m.arms[1].rotation.x = -.4 + Math.sin(m.walk) * .3 - (m.atk > 1 ? 1.4 : 0); }
      if (m.g.userData.wings) m.g.userData.wings.forEach((w, i) => w.rotation.z = Math.sin(m.t * 4) * .4 * (i ? -1 : 1));
    }
    // melee
    if (tgt && !tgt.banner && !E.ranged) { m.atk -= dt; const reach = boss ? 2.2 + E.w * .5 : 1.4; if (dist < reach && Math.abs(tgt.pos.y - m.pos.y) < 2.2 && m.atk <= 0) { m.atk = boss ? 1.4 : 1.1; strike(m, tgt, m.dmg, dx / dist, dz / dist); } }
    if (tgt && tgt.banner && dist < 3 && m.vil) { m.timers.ban = m.timers.ban || 0; if (m.timers.ban <= 0) { m.timers.ban = 2; m.vil.safeHit = (m.vil.safeHit || 0) + 1; } }
    const dP = nearestPl(m.pos);
    m.groan -= dt; if (m.groan <= 0) { m.groan = 6 + Math.random() * 8; if (dP < 18) sfxAt('groan', m.pos); }
    // despawn
    if (!boss && !m.raid) { if (dP > 80) { removeMob(m); continue; }
      if (!isNight && m.daySpawn !== true) { if (m.burn == null) m.burn = Math.random() * 4; m.burn -= dt; if (m.burn <= 0) { puff(m.pos.x, m.pos.y + 1, m.pos.z, 0x444444, 8); removeMob(m); continue; } } }
    if (m.raid && !raid.active && dP > 30) { removeMob(m); continue; }
    if (boss && dP > 70) { m.leave = (m.leave || 0) + dt; if (m.leave > 15) { msg(`${BOSSES[E.boss].n} withdraws to its lair.`); removeMob(m); continue; } } else m.leave = 0;
    if (m.pos.y < -5) removeMob(m);
  }
}

/* ---------- boss behaviours ---------- */
function bossAI(m, tgt, dist, dx, dz, dt) {
  const k = m.E.boss, T = m.timers; if (!tgt) return null;
  const toT = new THREE.Vector3(tgt.pos.x - m.pos.x, tgt.pos.y + 1 - (m.pos.y + m.h * .6), tgt.pos.z - m.pos.z);
  const head = new THREE.Vector3(m.pos.x, m.pos.y + m.h * .7, m.pos.z);
  if (k === 0) { // Grimhorn: charge + stomp
    if (T.charge > 0) { if (dist < 2.4 && !m.hitC) { m.hitC = 1; strike(m, tgt, 4, dx / dist, dz / dist); } return { tx: m.cdx, tz: m.cdz, sp: 10 }; }
    if ((T.nextCharge || 0) <= 0 && dist > 5) { T.nextCharge = 6; T.charge = 1.1; m.cdx = dx / dist; m.cdz = dz / dist; m.hitC = 0; sfx('roar'); }
    if ((T.stomp || 0) <= 0 && dist < 4.5) { T.stomp = 4; ring(m.pos.x, m.pos.y, m.pos.z, 5, 0xc8a060); sfxAt('break', m.pos); for (const pl of players) { const Q = pl.P.pos; if (Math.hypot(Q.x - m.pos.x, Q.z - m.pos.z) < 5 && Q.y - m.pos.y < 2) hurtPlayer(3, dx / dist, dz / dist, 'stomp', pl); } }
    return null;
  }
  if (k === 1) { // Wight: bolts + summons
    if ((T.bolt || 0) <= 0) { T.bolt = 3; fire('shadow', head, toT, 16, 4, 'e'); sfxAt('ice', m.pos); }
    if ((T.summon || 0) <= 0) { T.summon = 12; for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28, x = m.pos.x + Math.cos(a) * 3, z = m.pos.z + Math.sin(a) * 3, y = topY(x, z); if (y > 0) { spawnMob('ghoul', x, y, z, { f: 2 }); puff(x, y + 1, z, 0x40ff80, 10); } } sfx('groan'); }
    m.pos.y += Math.sin(m.t * 2) * .004; return null;
  }
  if (k === 2) { // Bog Wyrm: serpent around its shrine
    const L = m.lair || m.pos; m.ang = (m.ang || 0) + dt * (dist < 6 ? 1.4 : .7);
    const want = dist < 14 ? tgt.pos : new THREE.Vector3(L.x + Math.cos(m.ang) * 6, L.y, L.z + Math.sin(m.ang) * 6);
    const hv = new THREE.Vector3(want.x - m.pos.x, 0, want.z - m.pos.z); const hl = hv.length(); if (hl > .1) hv.multiplyScalar(Math.min(1, dt * 3.2 / hl * (dist < 14 ? 1.4 : 1)));
    if (Math.hypot(m.pos.x + hv.x - L.x, m.pos.z + hv.z - L.z) < 14) m.pos.add(hv);
    m.pos.y = (L.y || m.pos.y) + .6 + Math.sin(m.t * 2) * .5;
    m.trail.unshift(m.pos.clone()); m.trail.length = 40;
    m.segs.forEach((s, i) => { const p = m.trail[Math.min(39, i * 4)]; s.position.copy(p); const nx = m.trail[Math.min(39, i * 4 + 2)]; s.lookAt(p.x * 2 - nx.x, p.y * 2 - nx.y, p.z * 2 - nx.z); });
    if ((T.spit || 0) <= 0 && dist < 22) { T.spit = 2.4; const dir = toT.clone(); dir.y += dist * .35; fire('spit', head, dir, 14, 4, 'e'); sfxAt('splash', m.pos); }
    if ((T.lunge || 0) <= 0 && dist < 4) { T.lunge = 3; strike(m, tgt, 6, dx / dist, dz / dist); }
    return { tx: 0, tz: 0, sp: 0 };
  }
  if (k === 3) { // Frost Drake: ice breath + tail sweep
    if ((T.breath || 0) <= 0 && dist < 16) { T.breath = 5; sfx('ice'); for (let i = -3; i <= 3; i++) { const dir = toT.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), i * .12); fire('ice', head, dir, 14, 2.5, 'e'); } }
    if ((T.tail || 0) <= 0 && dist < 4.5) { T.tail = 3; ring(m.pos.x, m.pos.y + .5, m.pos.z, 4, 0xc0e8ff); if (dist < 4.5) strike(m, tgt, 6, dx / dist, dz / dist); }
    return null;
  }
  if (k === 4) { // Ember King
    if ((T.ball || 0) <= 0) { T.ball = 2; fire('fire', head, toT, 15, 5, 'e'); sfxAt('fire', m.pos); }
    if ((T.meteor || 0) <= 0) { T.meteor = 8; for (let i = 0; i < 4; i++) { const a = Math.random() * 6.28, r = Math.random() * 4, x = tgt.pos.x + Math.cos(a) * r, z = tgt.pos.z + Math.sin(a) * r, y = topY(x, z); if (y < 0) continue; const mk = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, .06, 26), new THREE.MeshBasicMaterial({ color: 0xff4a18, transparent: true, opacity: .7 })); mk.position.set(x, y + .06, z); scene.add(mk); meteors.push({ x, y, z, t: 1.3, mark: mk, dmg: 7 }); } }
    if ((T.imps || 0) <= 0) { T.imps = 15; for (let i = 0; i < 2; i++) { const x = m.pos.x + (Math.random() - .5) * 6, z = m.pos.z + (Math.random() - .5) * 6, y = topY(x, z); if (y > 0) spawnMob('imp', x, y + 1, z, { f: 4 }); } }
    return null;
  }
  return null;
}
