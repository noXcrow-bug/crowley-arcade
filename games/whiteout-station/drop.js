/* Whiteout Station: drop a gun (X, or down on the D-pad) and anyone can pick it up with its rounds, tuning, parts and kills just as they were. */
const DROPS = [], HSLOT = { saw: 2, torch: 3, steam: 4 }, dropRing = new T.TorusGeometry(0.34, 0.012, 6, 36), dropMat = new T.MeshBasicMaterial({ color: 0xffd08a, transparent: true, opacity: 0.75, side: T.DoubleSide, depthWrite: false });
function layGun(g, at, yaw) {
  g.rel = null; g.flash = 0; g.buf = 0; if (!g.def.heavy) gunAnim(g, 0); P.vm.remove(g.root); g.p.lh.visible = g.p.rh.visible = false; g.root.visible = true; const o = new T.Group(); o.position.set(at.x, at.y, at.z); g.root.position.set(0, 0.07, 0.05); g.root.rotation.set(0, yaw + 1.1, HP * 0.94); g.root.scale.setScalar(1.25); const r = new T.Mesh(dropRing, dropMat); r.rotation.x = -HP; r.position.y = 0.025; o.add(g.root, r); scene.add(o); DROPS.push({ g, o, x: at.x, y: at.y, z: at.z });
}
function handGun(g) { /* into this player's hands, in this player's sleeves */ g.root.scale.setScalar(1); g.root.traverse(o => { if (o.userData.was === M.sleeve) o.material = P.i ? BLUE : sleeveMat(look().sleeve); }); g.p.lh.visible = g.p.rh.visible = true; g.cool = 0; P.vm.add(g.root); g.root.visible = false; }
/* a clear bit of floor in front of you */
function dropSpot() { const s = { x: P.pos.x, y: P.pos.y, z: P.pos.z }; for (let d = 0.2; d <= 1.1; d += 0.15) { const x = P.pos.x - Math.sin(P.yaw) * d, z = P.pos.z - Math.cos(P.yaw) * d, y = gh(x, z, P.pos.y); if (Math.abs(y - P.pos.y) > 0.5 || solidAt(x, y + 0.25, z) || solidAt(x, y + 0.9, z)) break; s.x = x; s.y = y; s.z = z; } return s; }
function dropGun() {
  if (P.down || P.shop || P.offer || P.eat || P.ride || P.cage || P.melee > 0 || G.mode !== 'play') return; if (P.carry) return dropIce(); const g = cur(); if (P.guns.filter(q => q && !q.def.heavy).length < 2 && !g.def.heavy) { Snd.no(); return say('You need one gun', 'Get another before you drop this one'); }
  layGun(g, dropSpot(), P.yaw); if (P.slot === 0) { P.guns[0] = P.guns[1]; P.guns[1] = null; } else P.guns[P.slot] = null; while (P.guns.length && !P.guns[P.guns.length - 1]) P.guns.pop(); P.slot = 0; P.ads = 0; cur().root.visible = true; P.swap = 0.42; Snd.metal(320, 0.6, 0.16); Snd.wood(0.5, 0.04); say(`Dropped the ${g.def.name}`, G.n > 1 ? 'Your partner can pick it up' : ''); hud();
}
function slotFor(g) { if (g.def.heavy) return HSLOT[g.def.heavy]; const same = P.guns.findIndex(q => q && q.id === g.id); return same >= 0 ? same : !P.guns[1] ? 1 : P.slot > 1 ? 1 : P.slot; }
function takeDrop(D) {
  const i = DROPS.indexOf(D); if (i < 0) return; DROPS.splice(i, 1); scene.remove(D.o); const g = D.g, s = slotFor(g), old = P.guns[s]; D.o.remove(g.root); cur().rel = null; cur().root.visible = false; while (P.guns.length < s) P.guns.push(null); if (old) layGun(old, D, P.yaw); handGun(g); P.guns[s] = g; P.slot = s; P.ads = 0; g.root.visible = true; P.swap = 0.42; Snd.take('lift0', { v: 0.6 }); say(g.def.name + (g.tuned && !g.def.fixed ? ', tuned' : ''), old ? `You left your ${old.def.name}` : ''); hud();
}
/* the gun wins over a bench or a window next to it only when you look down at it */
{ const raw = target; target = function () {
  const t = raw(); if (!DROPS.length || (t && t.up) || P.down || P.carry || P.cage || P.ride) return t; let D = null, bd = 1.7; for (const q of DROPS) { const d = Math.hypot(q.x - P.pos.x, q.z - P.pos.z); if (d < bd && Math.abs(q.y - P.pos.y) < 1.2) { bd = d; D = q; } } if (!D || (t && !(P.pitch < -0.3 && (bd < 0.5 || facing(D) < 0.8)))) return t;
  const g = D.g, old = P.guns[slotFor(g)]; return { text: `Pick up the ${g.def.name}${g.tuned && !g.def.fixed ? ', tuned' : ''} · ${g.def.heavy ? Math.ceil(g.mag) + '% fuel' : `${g.mag} + ${g.res} rounds`}${old ? ` · leaves your ${old.def.name}` : ''}`, act: () => takeDrop(D) }; }; }
{ const raw = playerStep; playerStep = function (dt, rdt, pd) { if (!P.shop && pd.hit(13)) dropGun(); raw(dt, rdt, pd); }; }
addEventListener('keydown', e => { if (e.code === 'KeyX' && !e.repeat && G.mode === 'play') { as(players[0]); dropGun(); } }); if (typeof OWN !== 'undefined') OWN.push('KeyX');
const clearDrops = () => { DROPS.forEach(D => scene.remove(D.o)); DROPS.length = 0; };
{ const raw = nightReset; nightReset = function () { raw(); clearDrops(); }; } { const raw = toMenu; toMenu = function () { raw(); clearDrops(); }; $('quit').onclick = $('omenu').onclick = toMenu; }
/* guns left on the floor are saved with the shift */
{ const raw = punchOut; punchOut = function () { const ok = raw(); if (ok && DROPS.length) try { const s = JSON.parse(localStorage.getItem(PK2)); s.D = DROPS.map(D => [gunOut(D.g), D.x, D.y, D.z]); localStorage.setItem(PK2, JSON.stringify(s)); } catch (e) {} return ok; }; }
{ const raw = punchIn; punchIn = function (s) { raw(s); const o = P; as(players[0]); (s.D || []).forEach(([q, x, y, z]) => { const g = give(q.id); if (q.id === 'kodiak') g.tuned = true; else if (q.tuned) tune(g); g.kills = q.kills; if (q.parts) for (const k in q.parts) for (let j = 0; j < q.parts[k]; j++) fitPart(g, k); g.mag = q.mag; g.res = q.res; layGun(g, { x, y, z }, x); }); as(o); }; }
