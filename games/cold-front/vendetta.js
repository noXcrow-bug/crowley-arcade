/* Cold Front: Vendetta, and the badges. Kill too many people from one spot and everybody you are fighting learns where you are.
   They keep you on their maps until they die. Move away, or die, and it is over. It works the same on a soldier who camps you. */
const VEN = { need: 6, needRF: 9, more: 5, camp: 12, out: 20 };   // kills to set it off, kills to stir it up again, how big a "spot" is, how far you must get clear (metres)
const venL = [];
const BADGE = {   // name, what it says under it, colour, picture
  vendetta: ['Vendetta', 'They all know where you are', '#ff5238', 'M12 2l2.2 5.4L20 6l-2 5.6 4 3.4-5.6 1L16 22l-4-3.6L8 22l-.4-6L2 15l4-3.4L4 6l5.8 1.4zM9.500 11.500l1.600 1.600M14.500 11.500l-1.600 1.600M9.500 16h5'],
  slipped: ['Slipped away', 'They have lost you', '#8cc0ff', 'M3 17c3 0 3-3 6-3s3 3 6 3 3-3 6-3M13 4a2 2 0 1 0 .1 0M13 8l-3 4 3 2v4M10 12l-4-1M13 9l3 2 3-1'],
  settled: ['Vendetta settled', 'Nobody left to come for you', '#e9d9a6', 'M12 2l8 3v6c0 5-3.500 8.500-8 11-4.500-2.500-8-6-8-11V5zM8 12l3 3 5-6'],
  hunter: ['Paid in full', 'You ended the camper', '#e9d9a6', 'M12 3v4M12 17v4M3 12h4M17 12h4M12 7a5 5 0 1 0 .1 0M10 10l4 4M14 10l-4 4'],
  payback: ['Payback', 'You got the one who got you', '#ff8a5c', 'M4 9h11a5 5 0 0 1 0 10H8M8 5L4 9l4 4'],
  counter: ['Counter-sniper', 'Glass against glass', '#8cc0ff', 'M12 4a8 8 0 1 0 .1 0M12 1v7M12 16v7M1 12h7M16 12h7'],
  tear: ['On a tear', 'Ten without falling', '#ffd166', 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 2-5 1-9z'],
  unlock: ['Unlocked', '', '#8cc0ff', 'M7 11V8a5 5 0 0 1 9.6-2M5 11h14v10H5zM12 15v3'],
  triple: ['Triple', 'Three before they could turn round', '#ffd166', 'M5 20V9l2-3 2 3v11zM10 20V7l2-3 2 3v13zM15 20V9l2-3 2 3v11z']
};
const bsvg = k => `<svg viewBox="0 0 24 24" aria-hidden="true" style="color:${BADGE[k][2]}"><path d="${BADGE[k][3]}"/></svg>`;
function award(p, k, n, sub) { p.got = p.got || {}; p.got[k] = (p.got[k] || 0) + 1; if (!p.i) { save.badges = save.badges || {}; save.badges[k] = (save.badges[k] || 0) + 1; } p.bq = p.bq || []; if (k === 'vendetta') { p.bq.unshift([k, sub]); p.bt = Math.min(p.bt || 0, 0.01); } else if (p.bq.length < 3) p.bq.push([k, sub]); if (n) xp(p, n, BADGE[k][0]); }
const badgeRow = o => { const L = Object.keys(BADGE).filter(k => o && o[k]); return L.length ? `<div class="bds">${L.map(k => `<span>${bsvg(k)}${BADGE[k][0]}${o[k] > 1 ? ` <b>${o[k]}</b>` : ''}</span>`).join('')}</div>` : ''; };
function badges(p, a, zone, def, dist) { if (a.ven) award(p, 'hunter', 200); if (p.killer === a && a !== p) { award(p, 'payback', 50); p.killer = null; } if (def.scope && dist > 45 && GUNS[a.gun] && GUNS[a.gun].scope) award(p, 'counter', 75); if (p.streak === 10) award(p, 'tear', 150); if (p.multi === 3) award(p, 'triple', 0); }

/* ---------- vendetta ---------- */
function campKill(a) {
  let c = a.camp; if (!c || Math.hypot(a.x - c.x, a.z - c.z) > VEN.camp) c = a.camp = { x: a.x, z: a.z, n: 0 }; c.n++; const V = a.ven;
  if (V) { if (++V.n >= VEN.more) { V.n = 0; V.lvl++; rally(V, true); } } else if (c.n >= (RF.on ? VEN.needRF : VEN.need)) { const n = near(a.x, a.y, a.z, 4); a.ven = { who: a, x: a.x, z: a.z, n: 0, lvl: 1, at: { x: a.x, y: a.y, z: a.z }, f: field(a.x, a.y, a.z) }; if (n < 0) a.ven.f = null; venL.push(a.ven); rally(a.ven); }
}
function rally(V, again) { const a = V.who; V.left = 0; for (const e of G.all) if (e.team !== a.team && e.hp > 0) { e.hunt = V; V.left++; if (e.bot) { e.think = Math.min(e.think, rnd(0, 0.5)); if (hunts(e)) { e.f = null; e.sit = 0; if (!e.nades && Math.random() < 0.35) e.nades = 1; } } else { as(e); say('Vendetta', `${a.name} is on your map. Finish it`, 3); hq(e.team, 'found'); if (!e.i) Snd.horn(true); } }
  if (a.bot) a.sit = Math.min(a.sit || 0, rnd(3, 9)); else { award(a, 'vendetta', 0, again ? `${V.left} hunting you now. Move` : `${V.left} soldiers know where you are. Move`); hq(a.team, 'marked'); if (!a.i) venSound(); } }
/* who drops what they are doing and comes. More of them each time it is stirred up. Snipers stay put and look for you instead */
const hunts = b => { const V = b.hunt; if (!V || !V.f || V.over || b.cls === 'sniper' || b.cls === 'gunner' && V.lvl < 2) return false; const n = near(b.x, b.y, b.z); return n >= 0 && V.f[n] < 64000 && (b.i * 7 % 10) / 10 < (RF.on ? 0.15 : 0.35) + 0.2 * V.lvl; };
function venEnd(V, why) { V.over = 1; const a = V.who; venL.splice(venL.indexOf(V), 1); a.ven = null; a.camp = null; for (const e of G.all) if (e.hunt === V) { e.hunt = null; if (e.bot && e.goal === V.at) { e.f = null; e.goal = null; } } if (!a.bot && G.mode === 'play') { if (why === 'clear') award(a, 'slipped', 50); if (why === 'won') award(a, 'settled', 250); } }
function venStep() { for (const V of [...venL]) { const a = V.who; if (a.hp <= 0) { venEnd(V, 'dead'); continue; } if (Math.hypot(a.x - V.x, a.z - V.z) > VEN.out) { venEnd(V, 'clear'); continue; } let n = 0; for (const e of G.all) if (e.hunt === V && e.hp > 0) n++; V.left = n; if (!n) venEnd(V, 'won'); } }
function venClear() { venL.length = 0; for (const a of G.all) { a.ven = a.hunt = a.camp = null; } }
function venSound() { if (!Snd.ctx) return; const t = Snd.ctx.currentTime; [0, 0.17, 0.62, 0.79].forEach((d, i) => Snd.tone(t + d, 'sine', i % 2 ? 88 : 104, 38, 0.85, 0.3, [Snd.bus])); [196, 207.6].forEach(f => Snd.tone(t, 'triangle', f, f * 0.985, 0.12, 1.5, [Snd.bus, Snd.room], 0.05)); }
/* the mark on a hunter's map: a red diamond that beats */
function venDot(g, x, y, r, turn) { const k = 1 + 0.16 * Math.sin(G.time * 8); g.save(); g.translate(x, y); g.rotate(-turn); g.strokeStyle = 'rgba(255,82,56,.75)'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, r * (1.1 + (G.time * 1.3 % 1) * 1.3), 0, 7); g.stroke(); g.rotate(Math.PI / 4); g.fillStyle = '#ff5238'; g.strokeStyle = '#fff'; g.lineWidth = 2; const s = r * 0.8 * k; g.fillRect(-s, -s, s * 2, s * 2); g.strokeRect(-s, -s, s * 2, s * 2); g.restore(); }
function venHud(p, dt) {
  const V = p.ven, on = V && p.hp > 0; css('ven', 'display', on ? '' : 'none'); if (on) { const d = Math.hypot(p.x - V.x, p.z - V.z); txt('vt', V.lvl > 1 ? `Vendetta x${V.lvl}` : 'Vendetta'); txt('vn', `${V.left} hunting you. ${Math.ceil(VEN.out - d)} m to get clear`); css('vb', 'width', (clamp(d / VEN.out, 0, 1) * 100).toFixed(0) + '%'); }
  const b = h('badge'); if (p.bt > 0) { if ((p.bt -= dt) <= 0) b.className = 'badge'; } else if (p.bq && p.bq.length) { const [k, sub, ti, co] = p.bq.shift(), B1 = BADGE[k]; b.innerHTML = `${bsvg(k)}<b style="color:${co || B1[2]}">${ti || B1[0]}</b><span>${sub || B1[1]}</span>`; b.className = 'badge'; void b.offsetWidth; b.className = 'badge on'; p.bt = k === 'vendetta' ? 3.2 : 1.9; }
}
/* sunlight on a scope that is pointed at you */
function glint(b, e, ed, dt) { if ((b.gl0 = (b.gl0 || 0) - dt) > 0) return; b.gl0 = rnd(0.16, 0.3); fire.spawn(b.x - Math.sin(b.yaw) * 0.5, eyeY(b) + 0.02, b.z - Math.cos(b.yaw) * 0.5, 0.28 + ed * 0.011, 0.13, G.map.night ? 0xcfe0ff : 0xfff6dc, 1, { vy: 0, gr: 0.4 }); }
