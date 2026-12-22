/* Counterweight: the game. Physics is in sim.js, castles in castles.js, looks in field.js and engines.js. */
import { Siege, ENGINES, AMMO, FOES, WORLDS, EARTH, MAN, DT, arc, allowed, plain } from './sim.js?v=4';
import { REALMS, CASTLES, shotsFor, starsFor } from './castles.js?v=4';
import { T, $, gl, scene, cam, col, mat, paint, add, box, ball, cyl, cone, small, rnd, setSky, steel, white, dark, rock, gem, goldStar, person, clamp, lerp, rad } from './field.js?v=4';
import { buildEngine, ammoMesh, ammoIcons, PAINTS } from './engines.js?v=4';
import { snd } from './sound.js?v=4';
const calmMotion = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches;

/* ---- difficulty: how much arc you see, how tough defenders are, how hard they shoot back, how strong the wind gets */
const LEVELS = {
  easy:   { name: 'Easy',   ages: 'Ages 6 and up',    does: 'The whole arc, plenty of shots',   see: 1,  tough: .7,  wind: 0,   hp: 12, foes: .5 },
  medium: { name: 'Medium', ages: 'Ages 9 and up',    does: 'The start of the arc, fewer shots', see: .3, tough: 1,   wind: 0,   hp: 10, foes: 1 },
  hard:   { name: 'Hard',   ages: 'Ages 12 to adult', does: 'No arc, few shots, shifting wind', see: 0,  tough: 1.3, wind: 2.4, hp: 9,  foes: 1.2 }
};
const TUNICS = { red: ['Crimson', '#a8211f', '#f3bd3c', 0], green: ['Forester', '#3f7a3a', '#fbf1dc', 40], blue: ['Harbour', '#2b5d9b', '#fbf1dc', 40], violet: ['Plum', '#6d3a78', '#f3bd3c', 80], black: ['Night watch', '#26262c', '#c9d1d6', 120], gold: ['Champion', '#e0a526', '#6d1013', 250] };
const PACKS = { pumpkin: ['Pumpkin cart', 'Two pumpkins in every siege', 50], crate: ['Mystery crates', 'Two mystery crates in every siege', 90] };
/* what each engine and each world was really like */
const NOTES = {
  rope: 'Before falling weights, people were the engine. A crew hauled on ropes and the long arm whipped a stone over the wall. Machines like this were used in China many centuries before castles like these were built.',
  ballista: 'A giant crossbow used by the Greeks and Romans. Two bundles of tightly twisted cord act as springs, so it shoots flat, fast and straight.',
  treb: 'Swap the pulling crew for a heavy box and gravity does the work. Doubling the weight doubles the energy, which nearly doubles the distance.',
  mangonel: 'One arm stuck through one thick twisted rope. The Romans called theirs the onager, the wild donkey, because it kicked.',
  couillard: 'A late medieval French design. It splits the weight into two smaller boxes that swing either side of the frame. Here it throws two stones per shot.',
  bombard: 'Gunpowder changed everything. In 1453 great Ottoman guns helped break the famous walls of Constantinople, and castles were never quite as safe again.',
  wolf: 'It was real. In 1304 King Edward I built the War Wolf outside Stirling Castle, and it threw stones of about 140 kg. The garrison tried to surrender when they saw it, and it was fired anyway. Yours is ready.'
};
const LORE = [
  'The quickest castle is a wooden one. The Normans put up timber towers on mounds of earth all over England. They went up fast, and they burned fast too.',
  'Stone does not burn, but square towers have a weak spot: the corners. In 1215 King John’s miners brought down a corner of Rochester Castle by burning pig fat in a tunnel underneath.',
  'Builders learned. A round tower has no corners to knock off, and stones tend to glance away from the curve.',
  'The next idea was a castle inside a castle. Beaumaris in Wales has a low outer wall and a high inner one, so defenders on both could shoot at once.',
  'The last campaign. Win each castle here to finish another piece of the War Wolf, then take it to the Baron’s door.'
];

/* ---- saves. Old saves from the first version still load. */
const KEY = 'counterweight.v1';
let save = { level: 'easy', castle: 'lookout', mute: false, best: {}, coins: 0, own: [], paint: 'oak', tunic: 'red', seen: [], book: [], players: 1, kos: 0 };
try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { /* plays fine without saves */ }
if (!LEVELS[save.level]) save.level = 'easy'; if (!CASTLES.some(c => c.id === save.castle)) save.castle = 'lookout'; if (!PAINTS[save.paint]) save.paint = 'oak'; if (!TUNICS[save.tunic]) save.tunic = 'red';
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* no storage here */ } }; snd.mute = save.mute;
const bestOf = id => Math.max(...Object.keys(LEVELS).map(l => save.best[id + '.' + l] || 0)), total = () => CASTLES.reduce((n, c) => n + bestOf(c.id), 0);
const realmOpen = i => i === 0 || total() >= REALMS[i].need || REALMS[i].castles.some(c => bestOf(c.id)), open = c => realmOpen(c.realm) && (c.spot === 0 || bestOf(c.id) > 0 || bestOf(REALMS[c.realm].castles[c.spot - 1].id) > 0);

/* ---------------------------------------------------------------- looks */
const tex = {
  stone: paint(128, 128, (g, w, h) => { g.fillStyle = '#b9b2a2'; g.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { g.fillStyle = i % 2 ? '#a59e8e55' : '#d2ccbd66'; const s = 2 + rnd() * 9; g.fillRect(rnd() * w, rnd() * h, s, s * .6); } g.strokeStyle = '#726a5b'; g.lineWidth = 9; g.strokeRect(0, 0, w, h); g.strokeStyle = '#e4ddcc99'; g.lineWidth = 4; g.beginPath(); g.moveTo(8, h - 10); g.lineTo(8, 8); g.lineTo(w - 10, 8); g.stroke(); }),
  drum: paint(256, 64, (g, w, h) => { g.fillStyle = '#a9a49b'; g.fillRect(0, 0, w, h); for (let i = 0; i < 600; i++) { g.fillStyle = i % 2 ? '#928c8255' : '#c6c1b766'; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 8, 3); } g.strokeStyle = '#635d53'; g.lineWidth = 4; for (let y = 0; y < 2; y++) for (let x = 0; x < 9; x++) g.strokeRect(x * 32 - (y ? 16 : 0), y * 32, 32, 32); }),
  wood: paint(128, 64, (g, w, h) => { g.fillStyle = '#a9713b'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.strokeStyle = i % 2 ? '#7f4f25aa' : '#c58d5177'; g.lineWidth = 1 + rnd() * 2; const y = rnd() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(40, y + 4, 80, y - 4, w, y + 1); g.stroke(); } g.strokeStyle = '#5a3516'; g.lineWidth = 5; g.strokeRect(0, 0, w, h); }),
  roof: paint(64, 64, (g, w, h) => { g.fillStyle = '#2f6f8f'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = -1; x < 8; x++) { g.fillStyle = (x + y) % 3 ? '#2a6482' : '#3b80a1'; g.fillRect(x * 9 + (y % 2) * 4, y * 8, 8, 7); } }),
  hay: paint(128, 96, (g, w, h) => { g.fillStyle = '#d8b04c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { g.strokeStyle = ['#b98f31', '#efd07a', '#c79d3c'][i % 3]; g.beginPath(); const x = rnd() * w, y = rnd() * h; g.moveTo(x, y); g.lineTo(x + 6 + rnd() * 14, y + rnd() * 6 - 3); g.stroke(); } g.fillStyle = '#7f5a24'; g.fillRect(30, 0, 5, h); g.fillRect(92, 0, 5, h); }),
  powder: paint(128, 128, (g, w, h) => { g.fillStyle = '#7b2b1a'; g.fillRect(0, 0, w, h); for (let x = 0; x < 8; x++) { g.fillStyle = x % 2 ? '#8b3420' : '#6d2415'; g.fillRect(x * 16, 0, 15, h); } g.fillStyle = '#33302c'; g.fillRect(0, 18, w, 12); g.fillRect(0, 98, w, 12); g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(64, 38); g.lineTo(74, 58); g.lineTo(92, 64); g.lineTo(74, 72); g.lineTo(64, 92); g.lineTo(54, 72); g.lineTo(36, 64); g.lineTo(54, 58); g.fill(); })
};
const MAT = Object.fromEntries(Object.keys(tex).map(m => [m, [0, 1, 2, 3].map(i => new T.MeshStandardMaterial({ map: tex[m], roughness: .9, color: new T.Color().setScalar(.84 + i * .055) }))]));
const tarred = mat('#1f1b17', { roughness: .35 }), upright = new T.BoxGeometry(1, 1, 1); { const u = upright.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i), u.getX(i)); }
const gable = (() => { const s = new T.Shape(); s.moveTo(-.5, -.5); s.lineTo(.5, -.5); s.lineTo(0, .5); const g = new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -.5); return g; })();
const COAT = { guard: '#2f6f8f', archer: '#4c7d3a', shield: '#274f78', mason: '#8f8574', warden: '#c98a1c', rival: '#6d3a78', baron: '#201d22' };
let sim = null, looks = new Map(), men = [], hats = [];
function dress(t) {
  if (t.kind === 'guard') {
    const p = person(COAT[t.who], t.who === 'baron' ? '#e0a526' : '#fbf1dc', true, t.who); p.g.scale.setScalar(t.k || 1); scene.add(p.g); p.t = t; p.stars = [0, 1, 2].map(() => add(gem, goldStar, 0, 0, 0, .15, .15, .15, scene, false)); p.stars.forEach(s => s.visible = false);
    p.white = new T.Group(); add(cyl, dark, 0, .8, 0, .05, 1.8, .05, p.white); add(box, white, .55, 1.4, 0, 1, .65, .05, p.white); p.white.visible = false; scene.add(p.white); if (t.ko) { p.ko = 9; p.hat.visible = false; } men.push(p); return p;
  }
  if (t.kind === 'ball') { const g = ammoMesh(t.look, t.size); scene.add(g); return { g }; }
  const m = MAT[t.mat][Math.random() * 4 | 0], big = !t.bit; let o;
  if (t.mat === 'roof' && big) o = add(gable, m, 0, 0, 0, t.w, t.h, 4.8);
  else if (t.mat === 'powder') o = add(cyl, m, 0, 0, .6, t.w / 2, t.h, t.w / 2);
  else if (t.mat === 'drum' && big) o = add(cyl, m, 0, 0, 0, t.w / 2, t.h, 1.9);
  else if (t.mat === 'wood' && big && t.h > t.w) { o = new T.Group(); for (const z of [-1.55, 1.55]) add(upright, m, 0, 0, z, t.w, t.h, .7, o); scene.add(o); }
  else { const dep = t.bit ? Math.min(4, .8 + Math.random() * 1.8) : t.mat === 'stone' ? 4 : t.mat === 'hay' ? 2.6 : t.w > t.h ? 4.2 : 1; o = add(t.h > t.w && t.mat === 'wood' ? upright : box, m, 0, 0, t.bit ? (Math.random() - .5) * (4 - dep) : 0, t.w, t.h, dep); }
  const l = { g: o }; if (t.tar) blacken(l); return l;
}
function blacken(l) { l.g.traverse(o => { if (o.isMesh) o.material = tarred; }); }
function undress(t) { const l = looks.get(t); if (l) { scene.remove(l.g); looks.delete(t); } }
function strip() { for (const t of [...looks.keys()]) undress(t); for (const p of men) { scene.remove(p.g, p.white, ...p.stars); } hats.forEach(h => scene.remove(h.o)); men = []; hats = []; }
function wear(s) { strip(); sim = s; if (s) for (const t of s.items) looks.set(t, dress(t)); }
function raze() { const old = sim; strip(); sim = null; if (old && !duel?.sims.includes(old)) old.world.free(); }

/* dust, flames, chips and KO signs */
const dustTex = paint(64, 64, g => { const s = g.createRadialGradient(32, 32, 0, 32, 32, 32); s.addColorStop(0, '#fff9'); s.addColorStop(.5, '#fff5'); s.addColorStop(1, '#fff0'); g.fillStyle = s; g.fillRect(0, 0, 64, 64); });
const sign = (words, fill = '#ffd23f') => paint(512, 128, g => { g.font = '800 100px "Grenze Gotisch",Georgia'; g.textAlign = 'center'; g.lineWidth = 18; g.lineJoin = 'round'; g.strokeStyle = '#6d1013'; g.strokeText(words, 256, 96); g.fillStyle = fill; g.fillText(words, 256, 96); });
const signTex = {}; const dust = [...Array(small ? 70 : 130)].map(() => { const s = new T.Sprite(new T.SpriteMaterial({ map: dustTex, transparent: true, depthWrite: false })); s.visible = false; scene.add(s); return { s, t: 9 }; }); let dustI = 0;
function poof(x, y, n, c, size, o = {}) { for (let i = 0; i < n; i++) { const p = dust[dustI++ % dust.length]; p.t = 0; p.len = (o.len || .9) * (1 + Math.random()); p.size = size * (.6 + Math.random() * .8); p.vx = (Math.random() - .5) * (o.wide ?? 5) + (o.push || 0); p.vy = Math.random() * 3 + (o.rise || 0); p.s.material.color.copy(c); p.s.material.blending = o.glow ? T.AdditiveBlending : T.NormalBlending; p.s.position.set(x + (Math.random() - .5) * (o.spread ?? 1.6), Math.max(.4, y + (Math.random() - .5)), (Math.random() - .3) * 4); p.s.visible = true; } }
const C = Object.fromEntries(Object.entries({ stone: '#d6cdb9', drum: '#cfc9be', wood: '#c9a070', roof: '#8fb3c4', hay: '#e6c869', powder: '#8a8178', earth: '#c2a873', flame: '#ff8a2a', smoke: '#6b6560', tar: '#1c1916', pumpkin: '#e2761b', bee: '#2b2208', water: '#8fd0ee', white: '#ffffff' }).map(([k, v]) => [k, col(v)])), signs = [];
function shout(words, x, y, fill) { const m = signTex[words] || (signTex[words] = sign(words, fill)); const s = new T.Sprite(new T.SpriteMaterial({ map: m, transparent: true, depthTest: false })); s.position.set(x, y, 4); s.scale.set(8, 2, 1); scene.add(s); signs.push({ s, t: 0 }); }
const dots = (n, c) => { const m = new T.InstancedMesh(ball, new T.MeshBasicMaterial({ color: col(c) }), n); m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
const guide = dots(130, '#ffffff'), trail = dots(170, '#7b2b1a'), M4 = new T.Matrix4();
const setDots = (m, list, r) => { m.count = Math.min(list.length, m.instanceMatrix.count); for (let i = 0; i < m.count; i++) { M4.makeScale(r, r, r); M4.setPosition(list[i].x, list[i].y, 0); m.setMatrixAt(i, M4); } m.instanceMatrix.needsUpdate = true; };
/* wind flag, call marker, and your crew */
add(cyl, dark, -9, 4.5, 3, .09, 9, .09); const flag = new T.Group(); flag.position.set(-9, 8.4, 3); scene.add(flag); const cloth = [0, 1, 2, 3, 4].map(i => add(box, mat(i % 2 ? '#f3bd3c' : '#a8211f'), 0, 0, 0, .62, 1.2 - i * .16, .06, flag));
const peg = new T.Group(); add(cyl, white, 0, 1.6, 0, .08, 3.2, .08, peg); { const f = add(cone, mat('#e0301f'), .5, 2.8, 0, .45, 1, .08, peg); f.rotation.z = -Math.PI / 2; } peg.position.z = 3.4; peg.visible = false; scene.add(peg);
/* the aiming arrow: it points where the shot leaves, and its length is the power. Drag the gold knob, or drag anywhere to nudge it. */
const glow = c => new T.MeshBasicMaterial({ color: col(c), depthTest: false, transparent: true, fog: false }), arrow = new T.Group(), rim = add(box, glow('#5b3c05'), 0, 0, 0, 1, 1, .1, arrow, false), shaft = add(box, glow('#ffd23f'), 0, 0, 0, 1, 1, .1, arrow, false), knobRim = add(ball, glow('#5b3c05'), 0, 0, 0, 1, 1, .1, arrow, false), knob = add(ball, glow('#ffd23f'), 0, 0, 0, 1, 1, .1, arrow, false), chev = add(cone, glow('#5b3c05'), 0, 0, 0, 1, 1, .1, arrow, false); [rim, shaft, knobRim, knob, chev].forEach((o, i) => o.renderOrder = 20 + i); arrow.position.z = 3; arrow.visible = false; scene.add(arrow);
/* what you have left, laid out beside the engine. The one in the sling is not in its pile. */
const rack = new T.Group(); scene.add(rack); let piles = [], rackKey = ''; const halo = add(cyl, new T.MeshBasicMaterial({ color: col('#ffd23f') }), 0, .05, 0, .9, .06, .9, scene, false); halo.visible = false;
function drawRack() {
  const list = [plain(eng), ...Object.keys(stock).filter(a => allowed(eng, a) && stock[a] > 0)], loaded = mode !== 'swing' && mode !== 'fly', key = [eng, ammo, loaded, ...list.map(a => a + (stock[a] ?? ''))].join(); if (key === rackKey) return; rackKey = key; while (rack.children.length) rack.remove(rack.children[0]); piles = [];
  const far = clamp((highX() + 18) / 52, 1, 1.6), step = Math.min(2.4 * far, 9.2 / Math.max(1, list.length - 1)); list.forEach((a, i) => { const x = -1.8 - i * step, all = stock[a] === undefined || stock[a] > 90, tight = step < 2.2 * far, n = all ? tight ? 1 : 3 : Math.min(tight ? 1 : 3, stock[a] - (a === ammo && loaded ? 1 : 0)), size = Math.min(tight ? step * .42 : 9, .5 * far * (tight ? 1.25 : 1));
    for (let j = 0; j < n; j++) { const g = ammoMesh(a, size); g.position.set(x + (n > 1 ? [-1.04, 1.04, 0][j] * size : 0), a === 'bolt' ? .15 + j * .18 : j === 2 ? size * 2.6 : size, 6.3); if (a === 'bolt') g.position.x = x; rack.add(g); } piles.push({ a, x }); if (a === ammo) { halo.position.set(x, .05, 6.3); halo.scale.set(tight ? step * .5 : size * 2.4, .06, size * 1.5); } });
}
let crew = []; function dressCrew() { crew.forEach(p => scene.remove(p.g)); const pair = [save.tunic, save.players === 2 || duel ? (save.tunic === 'blue' ? 'red' : 'blue') : save.tunic]; crew = [[-8.6, 3], [6, 3.4]].map(([x, z], i) => { const c = TUNICS[pair[i]], p = person(c[1], c[2], false); p.g.position.set(x, MAN.h / 2, z); p.g.scale.setScalar(1.1); scene.add(p.g); return p; }); }
let engine = null; function setEngine(type) { const tint = TUNICS[save.tunic][1]; if (engine && engine.type === type && engine.paint === save.paint && engine.tunic === tint) return; if (engine) scene.remove(engine.g); engine = buildEngine(type, save.paint, tint); scene.add(engine.g); }

/* ---------------------------------------------------------------- state */
let R = null, kind = 'campaign', L = LEVELS[save.level], castle = CASTLES[0], g = EARTH, mode = 'home', shots = 0, limit = 0, stock = {}, engines = ['rope'], eng = 'rope', ammo = 'stone', aims = {}, hp = 0, hpMax = 0, log = [], bonus = false, ended = false, called = null, callGood = 0, turn = 0, earned = 0, downs = 0, lastLand = null, path = [], volley = [], duel = null, tab = 'campaign', realm = 0;
let slow = 1, slowT = 0, shake = 0, acc = 0, scoutT = 0, cheer = 0, hop = 0, st = { k: null, free: null, back: null }, view = { x: 36, y: 0, w: 90 }, look = { ...view }, timers = [];
const aim = () => aims[eng] || (aims[eng] = { a: ENGINES[eng].start[0], p: ENGINES[eng].start[1] }), later = (f, ms) => timers.push(setTimeout(f, ms)), hush = () => { timers.forEach(clearTimeout); timers = []; };
const lowX = () => castle.at + Math.min(...castle.parts.map(p => p[1] - p[3] / 2)), highX = () => castle.at + Math.max(...castle.parts.map(p => p[1] + p[3] / 2));
const say = (t, stay) => { const s = $('say'); s.textContent = t; s.hidden = !t; clearTimeout(say.t); if (t && !stay) say.t = setTimeout(() => s.hidden = true, 5600); };
const el = (tag, o = {}, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; }, press = (e, on) => { e.setAttribute('aria-pressed', !!on); return e; };
const show = (id, on) => $(id).hidden = !on, playing = on => { show('top', on); show('deck', on); };
const fmt = (e, p) => (ENGINES[e].p[2] < 1 && ENGINES[e].unit.startsWith(' t') ? p.toFixed(1) : +p.toFixed(1)) + ENGINES[e].unit;
function note(title, words, then, btn = 'Onward') { $('noteT').textContent = title; $('noteP').textContent = words; $('noteB').textContent = btn; show('note', true); $('noteB').onclick = () => { show('note', false); then?.(); }; $('noteB').focus({ preventScroll: true }); }

/* ---- aiming */
function drawAim() {
  const E = ENGINES[eng], q = aim(), A = $('ang'), P = $('wt'); A.min = E.a[0]; A.max = E.a[1]; P.min = E.p[0]; P.max = E.p[1]; P.step = E.p[2]; A.value = q.a; P.value = q.p; $('angO').textContent = q.a + '°'; $('wtO').textContent = fmt(eng, q.p); $('wtN').textContent = E.power;
  const see = kind === 'campaign' ? L.see : kind === 'duel' ? .45 : 1; if (!sim || !see || mode !== 'aim') { guide.count = 0; return; } const l = arc(eng, q.a, q.p, ammo, 0, g), n = Math.max(5, Math.ceil(l.length * see / 120)); setDots(guide, l.slice(0, Math.ceil(l.length * see)).filter((_, i) => i % n === n - 1), .2);
}
function setAim(a, p) { const E = ENGINES[eng], s = E.p[2]; aims[eng] = { a: clamp(Math.round(a), E.a[0], E.a[1]), p: +clamp(Math.round(p / s) * s, E.p[0], E.p[1]).toFixed(2) }; drawAim(); }
function pickEngine(e) { eng = e; setEngine(e); if (!allowed(e, ammo) || ammo !== plain(e) && !(stock[ammo] > 0)) ammo = plain(e); engine.hold(ammo); drawAim(); hud(); }
function pickAmmo(a) { ammo = a; engine.hold(a); drawAim(); hud(); say(`${AMMO[a].name}. ${AMMO[a].does}.`); }

function hud() {
  const who = kind === 'duel' ? `Player ${turn + 1}` : '', free = kind === 'sandbox' || bonus;
  $('name').textContent = kind === 'duel' ? `${who}’s shot` : castle.name; $('info').textContent = free ? 'Smash all you like' : kind === 'duel' ? `${duel.shots[turn]} shots left` : `${shots} ${shots === 1 ? 'shot' : 'shots'} left` + (L.wind ? ` · wind ${Math.abs(sim.wind).toFixed(1)} ${sim.wind < -.05 ? 'against you' : sim.wind > .05 ? 'behind you' : ''}` : '');
  const left = sim.left; $('left').innerHTML = sim.guards.map((_, i) => `<i class="${i < left ? '' : 'out'}"></i>`).join(''); $('left').setAttribute('aria-label', `${left} of ${sim.guards.length} defenders still standing`);
  show('hp', hpMax > 0 && !free); $('hp').querySelector('i').style.width = clamp(hp / hpMax * 100, 0, 100) + '%'; $('hp').classList.toggle('low', hp <= hpMax * .35); $('hp').setAttribute('aria-label', `Your engine has ${Math.max(0, hp)} of ${hpMax} strength left`);
  const busy = mode !== 'aim', two = save.players === 2 && kind === 'campaign'; $('deck').classList.toggle('busy', busy); $('fire').disabled = busy; $('fire').textContent = busy ? 'Watch…' : ENGINES[eng].gun ? 'Fire!' : 'Loose!';
  const arms = $('arms'), slid = [...arms.children].map(d => d.scrollLeft); arms.textContent = ''; const E = engines.map(e => press(el('button', { className: 'eng', textContent: ENGINES[e].name, disabled: busy, onclick: () => { snd.tick(); pickEngine(e); } }), e === eng)); const row = el('div'); if (E.length > 1) arms.append(el('div', {}, ...E)); arms.append(row); drawRack();
  for (const a of [plain(eng), ...Object.keys(stock).filter(a => allowed(eng, a))]) { const n = stock[a], b = press(el('button', { title: AMMO[a].does, disabled: busy || n === 0, onclick: () => { snd.tick(); pickAmmo(a); } }, ...(icons[a] ? [el('img', { src: icons[a], alt: '' })] : []), AMMO[a].name), a === ammo); if (n !== undefined && n < 90) b.append(el('u', { textContent: ' ×' + n })); row.append(b); }
  [...arms.children].forEach((d, i) => d.scrollLeft = slid[i] || 0); for (const e of $('deck').querySelectorAll('.set input,.set button,#call,#callBox button')) e.disabled = busy;
  $('deck').querySelectorAll('.set label').forEach((l, i) => { let s = l.querySelector('small'); if (!s) l.prepend(s = el('small')); s.hidden = !two; s.textContent = `Player ${(turn + i) % 2 + 1}: `; });
  press($('call'), called !== null); show('callBox', called !== null); $('callO').textContent = called + ' m'; peg.visible = called !== null; if (called !== null) peg.position.x = called;
  const box = $('log'); box.textContent = ''; if (!log.length) box.append(el('span', { textContent: `The castle starts ${Math.round(lowX())} m away.` }));
  log.slice().reverse().forEach(q => box.append(el('button', { textContent: `${q.a}°, ${fmt(q.e, q.p)} → ${q.d} m${q.k ? `, ${q.k} KO` : ''}`, title: `${ENGINES[q.e].name}, ${AMMO[q.m].name}. Use these settings again`, onclick: () => { if (mode === 'aim' && engines.includes(q.e)) { snd.tick(); aims[q.e] = { a: q.a, p: q.p }; pickEngine(q.e); } } })));
}

/* ---------------------------------------------------------------- a siege */
const hooks = {
  gone: undress, tar(t) { const l = looks.get(t); if (l) blacken(l); },
  smash(b, p) { snd.crack(b.mat === 'drum' ? 'stone' : b.mat); poof(p.x, p.y, b.bit ? 3 : 8, b.burn < 0 ? C.smoke : C[b.mat], b.bit ? 1.6 : 3); shake = Math.min(1, shake + (b.bit ? .04 : .2)); },
  thud(j) { snd.thud(j); }, clang(t) { if (performance.now() - (clangT || 0) > 250) { clangT = performance.now(); snd.clang(); shout('Clang!', t.x, t.y + 2, '#dfe8ee'); } },
  douse(w, t) { poof(t.x, t.y, 5, C.water, 1.8, { rise: 2 }); snd.fizz(); },
  land(x, y, o) { if (lastLand === null) { lastLand = Math.round(x); if (o && !calmMotion) { slow = .28; slowT = .75; } } shake = Math.min(1, shake + .3); poof(x, y, 7, o ? C[o.mat] || C.stone : C.earth, 2.6); },
  burst(k, x, y) { if (k === 'boom') { snd.bang(); shake = 1; poof(x, y, 14, C.flame, 5, { glow: true, wide: 16, rise: 3 }); poof(x, y + 1, 10, C.smoke, 5, { wide: 9, rise: 4, len: 1.6 }); } else if (k === 'fire') { snd.fizz(); poof(x, y, 9, C.flame, 2.6, { glow: true, rise: 2 }); } else if (k === 'tar') { snd.splat(); poof(x, y, 9, C.tar, 2.2, { len: .5 }); } else if (k === 'pumpkin') { snd.splat(); poof(x, y, 12, C.pumpkin, 1.7, { wide: 9, len: .6 }); shout('Splat!', x, y + 2.5, '#ff9a3c'); } else if (k === 'bees') { snd.buzz(); swarm = { x, y, t: 3 }; } },
  ko(m) { snd.ko(); shout(m.who === 'baron' ? 'Baron down!' : 'KO!', m.x, m.y + 2.4); if (kind === 'campaign' && !bonus) earned += m.who === 'baron' ? 40 : m.who === 'guard' ? 3 : 5; save.kos++; const l = looks.get(m); if (l) { const h = l.hat.clone(); l.hat.visible = false; h.visible = true; h.position.set(m.x, m.y + .7, 1); h.scale.setScalar(m.k); scene.add(h); hats.push({ o: h, vx: (Math.random() - .3) * 5, vy: 6 + Math.random() * 3, r: (Math.random() - .5) * 14 }); } hud(); }
};
let clangT = 0, swarm = null, icons = {};
const breeze = () => { sim.wind = kind === 'campaign' && L.wind ? Math.round((Math.random() * 2 - 1) * L.wind * 10) / 10 : 0; };
function begin(first) {
  hush(); mode = 'aim'; log = []; downs = 0; bonus = false; ended = false; path = []; trail.count = 0; cheer = 0; slow = 1; called = null; callGood = 0; earned = 0; volley.forEach(v => scene.remove(v.o)); volley = []; swarm = null; st = { k: null, free: null, back: null }; aims = {}; ammo = plain(first); show('home', false); show('end', false); show('yard', false); playing(true); breeze(); pickEngine(first); dressCrew();
}
function campaign(c) {
  kind = 'campaign'; duel = null; L = LEVELS[save.level]; castle = c; save.castle = c.id; keep(); g = EARTH; realm = c.realm; setSky(REALMS[realm].sky); raze(); wear(new Siege(R, c, { tough: L.tough })); sim.on = hooks;
  engines = c.engines; stock = { ...c.ammo }; for (const p in PACKS) if (save.own.includes(p)) stock[p] = (stock[p] || 0) + 2; shots = limit = shotsFor(c, save.level); hpMax = c.guards.some(q => q[2] === 'archer' || q[2] === 'rival') ? L.hp : 0; hp = hpMax; turn = 0; begin(engines[0]);
  view = { x: c.at, y: 0, w: 36 }; scoutT = calmMotion ? 0 : 2.4; const first = 'realm' + c.realm;
  const cards = []; if (!save.seen.includes(first) && c.spot === 0) cards.push([REALMS[c.realm].name, LORE[c.realm], first]); for (const e of engines) if (!save.seen.includes(e)) cards.push([ENGINES[e].name, NOTES[e], e]);
  const tip = () => { scoutT = calmMotion ? 0 : 2; say(c.tip + (c.realm + c.spot === 0 ? ' Drag the gold knob: point it to aim, stretch it for more power.' : '')); }, deal = () => { const q = cards.shift(); if (!q) return tip(); save.seen.push(q[2]); keep(); note(q[0], q[1], deal, cards.length ? 'Next' : 'To the siege!'); }; deal();
}
function sandbox(c, world) {
  kind = 'sandbox'; duel = null; castle = c; g = WORLDS[world]; setSky(REALMS[c.realm ?? 0].sky, world); raze(); wear(new Siege(R, c, { tough: .8, g })); sim.on = hooks; engines = Object.keys(ENGINES); stock = Object.fromEntries(Object.keys(AMMO).filter(a => a !== 'stone' && a !== 'bolt').map(a => [a, 99])); hpMax = 0; begin('treb'); scoutT = calmMotion ? 0 : 2; say(world === 'Moon' ? 'One sixth of the gravity. Go gently.' : world === 'Jupiter' ? 'Two and a half times the gravity. Everything drops like a brick.' : 'Every engine, all the ammo, no limits.');
}
function fire() {
  if (mode !== 'aim') return; snd.wake(); const E = ENGINES[eng]; if (E.gun) snd.fizz(); else snd.creak(); mode = 'swing'; st = { k: 0, t: 0, free: null, back: null }; guide.count = 0; if (kind === 'duel') duel.shots[turn]--; else if (kind === 'campaign' && !bonus) shots--; if (stock[ammo] !== undefined && stock[ammo] < 90) stock[ammo]--; say(''); scoutT = 0; hud(); $('fire').blur();
}
function letGo() {
  const E = ENGINES[eng], q = aim(); mode = 'fly'; st = { k: null, free: 0, back: null }; path = []; lastLand = null; acc = 0; if (E.gun) { snd.bang(); shake = .7; poof(3.4, 2.2 + Math.sin(rad(q.a)) * 3, 12, C.white, 3.4, { push: 6, wide: 6 }); } else if (E.bolts) snd.twang(); else snd.whoosh();
  sim.fire(eng, q.a, q.p, ammo); sim.used = { a: q.a, p: q.p, e: eng, m: ammo }; hop = 1; if (sim.surprise) { const n = { anvil: 'An anvil!', chicken: 'A rubber chicken!', cheese: 'Cheese!', bees: 'Bees!', fire: 'Fire!', gravel: 'Gravel!' }[sim.surprise]; say(n); if (sim.surprise === 'chicken') snd.squawk(); }
}
function settle() {
  const out = sim.guards.length - sim.left, k = out - downs, q = sim.used; downs = out; const row = { ...q, d: lastLand ?? 0, k, g: g === EARTH ? undefined : g }; log.push(row); if (log.length > 14) log.shift(); if (lastLand !== null) { save.book.push(row); if (save.book.length > 120) save.book.shift(); } setDots(trail, path.filter((_, i) => i % 4 === 0), .13);
  let extra = ''; if (called !== null && lastLand !== null) { const off = Math.abs(called - lastLand), ok = off <= 3; window.CA?.answer?.('Predicting distance', ok, `${ENGINES[q.e].name}, ${q.a}°, ${fmt(q.e, q.p)}: called ${called} m, landed ${lastLand} m`); if (ok) { callGood++; earned += 10; snd.coin(); extra = `Called it! Landed at ${lastLand} m. `; } else extra = `You called ${called} m and it landed at ${lastLand} m. `; called = null; }
  mode = 'wind'; st = { k: null, free: null, back: 0 }; if (kind === 'duel') return duelNext(k, extra);
  /* the defenders answer */
  if (sim.left && kind === 'campaign' && !bonus) for (const a of sim.answer(L.foes)) { if (a.what === 'mend') { looks.set(a.t, dress(a.t)); poof(a.t.x, a.t.y, 5, C.stone, 1.8); extra += 'The mason put a block back. '; continue; } const o = a.what === 'arrow' ? new T.Group() : ammoMesh('stone', .4); if (a.what === 'arrow') { add(box, dark, 0, 0, 0, 1.3, .07, .07, o); add(cone, steel, .7, 0, 0, .1, .25, .1, o).rotation.z = -Math.PI / 2; } scene.add(o); volley.push({ o, t: -volley.length * .18, x: a.g.x, y: a.g.y + .6, to: a.hit ? 0 : -6 - Math.random() * 8, ty: a.hit ? 3 : .2, hit: a.hit, hurt: a.hurt, big: a.what === 'rock' }); }
  breeze(); if (!ended && !sim.left) return finish(true); if (!ended && kind === 'campaign' && !bonus && shots <= 0) return finish(false, 'shots');
  const near = lowX(), far = highX(); if (kind === 'campaign' && !bonus) say(extra + (k ? k > 2 ? `${k} down with one shot!` : k === 2 ? 'Two down!' : 'One down!' : lastLand === null ? 'Right off the map!' : lastLand < near ? `${Math.max(1, Math.round(near - lastLand))} m short. Add power.` : lastLand > far ? `${Math.max(1, Math.round(lastLand - far))} m too far. Ease off the power.` : extra ? '' : 'A hit, but nobody fell. Aim for what is holding them up.')); else if (extra) say(extra);
  if (save.players === 2) turn = 1 - turn; if (stock[ammo] === 0) { ammo = plain(eng); engine.hold(ammo); }
}
function hurt(v) { if (!v.hit) { poof(v.to, .4, 3, C.earth, 1.4); return; } if (ended || bonus) return; hp -= v.hurt; snd.thud(v.big ? 40 : 14); if (v.big) { shake = .6; snd.crack('wood'); } poof(0, 3, v.big ? 8 : 3, C.wood, v.big ? 2.6 : 1.5); hud(); if (hp <= 0) { mode = 'over'; finish(false, 'engine'); } }
const starRow = n => [1, 2, 3].map(i => i <= n ? '★' : '<s>★</s>').join('');
function finish(won, why) {
  ended = true; if (kind !== 'campaign') { if (won) { snd.win(); cheer = 6; say('Every defender is out. Keep going, or pick another castle from the menu.'); bonus = true; } return; }
  const used = limit - shots, s = won ? starsFor(castle, used) : 0, id = castle.id + '.' + save.level, old = save.best[id] || 0, wolf = REALMS[4].castles, had = realmOpen(castle.realm + 1 < 5 ? castle.realm + 1 : 4);
  if (won) earned += 5 + s * 5 + Math.min(20, sim.rubble >> 1); save.coins += earned; if (s > old) save.best[id] = s; keep(); if (won) { snd.win(); cheer = 6; } else snd.lose();
  later(() => {
    $('endT').textContent = won ? castle.id === 'baron' ? 'The Baron surrenders!' : used === 1 ? 'One shot. Wow.' : 'The castle is yours' : why === 'engine' ? 'Your engine is matchwood' : 'They held out'; $('stars').innerHTML = starRow(s); $('stars').setAttribute('aria-label', s + ' of 3 stars'); const i = CASTLES.indexOf(castle), n = CASTLES[i + 1];
    let w = won ? `Won with ${used} ${used === 1 ? 'shot' : 'shots'}.` + (s < 3 ? ` Use ${castle.par} or fewer for 3 stars.` : '') : why === 'engine' ? 'Take out archers and rival engineers first.' : `${sim.left} still standing.`; if (callGood) w += ` You called ${callGood} ${callGood === 1 ? 'shot' : 'shots'} right.`; w += ` +${earned} coins.`;
    if (won && castle.realm === 4 && castle.spot < 5) w += ` War Wolf: ${wolf.slice(0, 5).filter(c => bestOf(c.id)).length} of 5 pieces built.`; if (won && castle.realm < 4 && !had && realmOpen(castle.realm + 1)) w += ` ${REALMS[castle.realm + 1].name} is open!`; $('endP').textContent = w;
    const go = won && n && open(n); $('next').textContent = !won ? 'Try again' : go ? n.name.replace('The ', 'On to the ') : 'Choose a castle'; $('next').onclick = () => !won ? campaign(castle) : go ? campaign(n) : home('campaign'); show('again', won); show('more', why !== 'engine'); show('end', true); $('next').focus({ preventScroll: true }); }, won ? 1700 : 1000);
}
$('more').onclick = () => { bonus = true; hpMax = 0; stock = Object.fromEntries(Object.keys(stock).map(a => [a, 99])); show('end', false); drawAim(); hud(); say('No limits now. Flatten it.'); };
$('again').onclick = () => campaign(castle);

/* ---------------------------------------------------------------- build and besiege */
const KIT = [['guard', .9, 2.1, 'Guard', 0], ['stone', 2, 1.2, 'Stone block', 2], ['stone', 1.2, 2.2, 'Stone pillar', 2], ['drum', 1.4, 1.7, 'Round stone', 3], ['wood', .6, 2.7, 'Post', 1], ['wood', 3.5, .5, 'Short plank', 1], ['wood', 6, .5, 'Long plank', 2], ['roof', 4.6, 2.2, 'Roof', 2], ['hay', 1.5, 1.1, 'Hay bale', 0]], BUDGET = 36, MEN = 3, AT = 52;
let made = [], piece = 0, ghost = null, spot = null, solo = false;
function builder(p) {
  kind = 'build'; mode = 'build'; hush(); g = EARTH; setSky(0); strip(); sim = null; made = []; piece = 1; castle = { at: AT, parts: [['stone', 0, 0, 1, 1]], guards: [] }; show('home', false); show('end', false); playing(false); show('yard', true); peg.visible = false; guide.count = trail.count = 0; turn = p; $('kit').textContent = '';
  KIT.forEach(([m, w, h, n, c], i) => $('kit').append(el('button', { onclick: () => { piece = i; snd.tick(); yard(); } }, n, el('br'), m === 'guard' ? 'you need 3' : c ? `${c} gold` : 'free'))); yard(); say(solo ? 'Build a castle, then knock it down. Tap the field to place a piece.' : `Player ${p + 1}, build a castle for the other player to attack. Hide your three guards well!`, true);
}
const spent = () => made.reduce((n, m) => n + KIT[m.i][4], 0), menN = () => made.filter(m => KIT[m.i][0] === 'guard').length;
function yard() { [...$('kit').children].forEach((b, i) => press(b, i === piece)); $('budget').textContent = `${BUDGET - spent()} gold left · ${menN()} of ${MEN} guards`; $('built').disabled = menN() < MEN; $('undo').disabled = $('wipe').disabled = !made.length; if (ghost) { scene.remove(ghost); ghost = null; } spot = null; }
const fake = (i, x, y) => { const [m, w, h] = KIT[i]; return m === 'guard' ? { kind: 'guard', who: 'guard', k: 1, w, h, x, y: y + h / 2, x0: x, y0: y + h / 2, r: 0, r0: 0 } : { kind: 'block', mat: m, w, h, x, y: y + h / 2, x0: x, y0: y + h / 2, r: 0, r0: 0 }; };
const ray = new T.Raycaster(), flat = new T.Plane(new T.Vector3(0, 0, 1), 0), hitP = new T.Vector3();
function hover(e) {
  if (mode !== 'build') return; ray.setFromCamera({ x: e.clientX / W * 2 - 1, y: 1 - e.clientY / H * 2 }, cam); if (!ray.ray.intersectPlane(flat, hitP)) return; const [m, w, h] = KIT[piece], x = clamp(Math.round(hitP.x * 4) / 4, AT - 11, AT + 11), py = Math.max(0, hitP.y) + .6;
  /* a piece drops onto the highest thing below your finger */
  let y = 0; for (const o of made) { const t = o.t; if (Math.abs(t.x - x) < (t.w + w) / 2 - .05 && t.y + t.h / 2 <= py) y = Math.max(y, t.y + t.h / 2); } const ok = !made.some(({ t }) => Math.abs(t.x - x) < (t.w + w) / 2 - .05 && Math.abs(t.y - y - h / 2) < (t.h + h) / 2 - .05) && y + h < 15 && (m !== 'guard' || menN() < MEN) && spent() + KIT[piece][4] <= BUDGET; spot = { x, y, ok };
  if (!ghost) { ghost = new T.Mesh(m === 'roof' ? gable : box, new T.MeshBasicMaterial({ transparent: true, opacity: .55, depthTest: false })); scene.add(ghost); } ghost.scale.set(w, h, 1); ghost.position.set(x, y + h / 2, 2.2); ghost.material.color.set(ok ? 0xfff1b0 : 0xd8402a);
}
function place() { if (!spot) return; if (!spot.ok) { snd.clang(); say(spent() + KIT[piece][4] > BUDGET ? 'Not enough gold left.' : KIT[piece][0] === 'guard' && menN() >= MEN ? 'You have your three guards.' : 'No room there.'); return; } const t = fake(piece, spot.x, spot.y); made.push({ i: piece, t, x: spot.x - AT, y: spot.y }); looks.set(t, dress(t)); snd.thud(16); poof(spot.x, spot.y, 3, C.earth, 1.4); yard(); }
$('leave').onclick = () => { strip(); made = []; const c = CASTLES.find(c => c.id === save.castle); home('battle'); backdrop(c); }; $('undo').onclick = () => { const o = made.pop(); if (o) { drop(o.t); yard(); } }; $('wipe').onclick = () => { made.forEach(o => drop(o.t)); made = []; yard(); };
function drop(t) { undress(t); const p = men.find(p => p.t === t); if (p) { scene.remove(p.white, ...p.stars); men.splice(men.indexOf(p), 1); } }
$('built').onclick = () => {
  const c = { id: 'own', name: solo ? 'Your castle' : `Player ${turn + 1}’s castle`, at: AT, realm: 0, engines: ['treb'], ammo: {}, parts: made.filter(m => KIT[m.i][0] !== 'guard').map(m => { const [a, w, h] = KIT[m.i]; return [a, m.x, m.y, w, h]; }), guards: made.filter(m => KIT[m.i][0] === 'guard').map(m => [m.x, m.y]) }; if (!c.parts.length) return say('Give your guards something to hide behind.'); const s = new Siege(R, c, { tough: 1 });
  if (s.plan.some(p => Math.hypot(p.t.x - p.x, p.t.y - p.y) > .6) || s.guards.some((q, i) => Math.abs(Math.sin(q.r / 2)) > .3 || Math.hypot(q.x - c.at - c.guards[i][0], q.y - 1.05 - c.guards[i][1]) > .6)) { s.world.free(); snd.lose(); return say('It fell over before anyone fired. Something needs more support.', true); }
  if (solo) { s.world.free(); return sandbox(c, 'Earth'); } duel.sims[turn] = s; duel.castles[turn] = c; s.on = hooks; if (turn === 0) return note('Pass it over', 'Player 2 builds next. Player 1, no peeking at their guards.', () => builder(1), 'Player 2 is ready'); note('Both castles are ready', 'You take turns. Each of you attacks the other’s castle, eight shots each. First to knock out all three guards wins.', () => duelTurn(0, true), 'To the siege!');
};
function duelTurn(p, first) { kind = 'duel'; turn = p; castle = duel.castles[1 - p]; strip(); wear(duel.sims[1 - p]); engines = ['treb', 'mangonel', 'ballista']; stock = duel.stock[p]; hpMax = 0; const mem = duel.mem[p]; begin(mem?.eng || 'treb'); if (mem) { aims = mem.aims; log = mem.log; pickEngine(mem.eng); } downs = sim.guards.length - sim.left; hud(); scoutT = calmMotion ? 0 : 1.6; say(`Player ${p + 1}, you are attacking Player ${2 - p}’s castle.`); }
function duelNext(k, extra) {
  duel.mem[turn] = { aims, log, eng }; mode = 'over'; say(extra + (k ? `${k} down!` : 'Nobody down.')); const out = duel.sims.map(s => 3 - s.left), won = !sim.left, over = !duel.shots[0] && !duel.shots[1]; later(() => {
    if (won || over) { const w = won ? turn : out[1] === out[0] ? -1 : out[1] > out[0] ? 0 : 1; snd.win(); cheer = 6; $('endT').textContent = w < 0 ? 'A draw!' : `Player ${w + 1} wins!`; $('stars').innerHTML = ''; $('endP').textContent = `Player 1 knocked out ${out[1]}, Player 2 knocked out ${out[0]}.`; $('next').textContent = 'Build again'; $('next').onclick = battle; show('again', false); show('more', false); show('end', true); }
    else duelTurn(duel.shots[1 - turn] ? 1 - turn : turn); }, 1900);
}
function battle() { duel?.sims.forEach(s => s && s !== sim && s.world.free()); solo = false; duel = { sims: [], castles: [], shots: [8, 8], stock: [{ fire: 1, gravel: 1, bees: 1 }, { fire: 1, gravel: 1, bees: 1 }], mem: [] }; builder(0); }

/* ---------------------------------------------------------------- menus */
function home(t) { hush(); ended = false; mode = 'home'; called = null; volley.forEach(v => scene.remove(v.o)); volley = []; for (const i of ['end', 'yard', 'say', 'note']) show(i, false); playing(false); guide.count = 0; peg.visible = false; if (ghost) { scene.remove(ghost); ghost = null; } show('home', true); go(t || tab); }
function backdrop(c) { if (!R) return; duel = null; castle = c; setSky(REALMS[c.realm].sky); raze(); wear(new Siege(R, c)); setEngine(c.engines[0]); }
const radio = (name, v, on, b, rest, off) => { const l = el('label', {}, el('input', { type: 'radio', name, value: v, checked: on, disabled: !!off }), el('b', { textContent: b })); l.append(...rest); return l; };
function go(t) {
  tab = t; for (const b of $('tabs').children) press(b, b.dataset.t === t); $('purse').textContent = `★ ${total()} of ${CASTLES.length * 3}  ·  ${save.coins} coins`; const P = $('page'); P.textContent = ''; if (!R) return P.append(el('p', { textContent: 'Loading the siege engines…' }));
  if (t === 'book') { go(kind === 'sandbox' ? 'sandbox' : 'campaign'); return openBook(); }
  if (t === 'campaign') {
    const lv = el('div', { className: 'pick' }); for (const [k, l] of Object.entries(LEVELS)) lv.append(radio('level', k, k === save.level, l.name, [l.ages, el('br'), l.does])); const f = el('fieldset', {}, el('legend', { textContent: 'Difficulty' }), lv);
    let cur = CASTLES.find(c => c.id === save.castle); if (!open(cur)) cur = CASTLES[0]; if (realm !== cur.realm && !realmOpen(realm)) realm = cur.realm; const rs = el('div', { className: 'realms' }); REALMS.forEach((r, i) => rs.append(press(el('button', { textContent: realmOpen(i) ? r.name : `${r.name} (${r.need} ★)`, disabled: !realmOpen(i), onclick: () => { realm = i; const c = r.castles.filter(open).pop(); save.castle = c.id; keep(); backdrop(c); go('campaign'); } }), i === realm)));
    const cs = el('div', { className: 'pick' }); for (const c of REALMS[realm].castles) { const s = save.best[c.id + '.' + save.level] || 0, o = open(c); cs.append(radio('castle', c.id, c.id === save.castle, c.name, o ? [`${c.at} m, ${c.guards.length} defenders`, el('br'), el('em', { textContent: '★'.repeat(s) + '☆'.repeat(3 - s), ariaLabel: s + ' of 3 stars' })] : ['Win the one before it'], !o)); }
    const two = press(el('button', { className: 'plain', textContent: 'Two-player crew', onclick: () => { save.players = 3 - save.players; keep(); go('campaign'); } }), save.players === 2); two.style.cssText = `color:var(--ink);background:${save.players === 2 ? 'var(--gold)' : 'var(--bone)'}`;
    P.append(f, rs, cs, el('div', { className: 'bar' }, el('button', { className: 'big', id: 'go', textContent: 'To the siege!', onclick: () => { snd.wake(); campaign(CASTLES.find(c => c.id === save.castle)); } }), two)); if (save.players === 2) P.append(el('p', { textContent: 'One of you sets the power, the other sets the angle. You swap after every shot.' }));
  }
  if (t === 'sandbox') { const s = el('select', { id: 'sbC', ariaLabel: 'Castle' }); REALMS.forEach(r => { const o = el('optgroup', { label: r.name }); r.castles.forEach(c => o.append(el('option', { value: c.id, textContent: c.name }))); s.append(o); }); s.value = save.castle; s.onchange = () => backdrop(CASTLES.find(c => c.id === s.value)); const w = el('div', { className: 'pick' }); for (const [k, v] of Object.entries(WORLDS)) w.append(radio('world', k, k === 'Earth', k, [`Gravity ${v} m/s²`]));
    P.append(el('p', { textContent: 'Every castle, every engine and all the ammo, with nothing to win or lose. Try the same shot on the Moon.' }), s, w, el('div', { className: 'bar' }, el('button', { className: 'big', textContent: 'Start smashing', onclick: () => { snd.wake(); sandbox(CASTLES.find(c => c.id === s.value), P.querySelector('[name=world]:checked').value); } }))); }
  if (t === 'battle') P.append(el('p', { textContent: 'Two players, one screen. You each build a castle with the same gold and hide three guards in it. Then you take turns attacking. You soon learn what holds a tower up.' }), el('div', { className: 'bar' }, el('button', { className: 'big', textContent: 'Two players', onclick: () => { snd.wake(); raze(); battle(); } }), el('button', { className: 'big', textContent: 'Build alone', onclick: () => { snd.wake(); raze(); duel = null; solo = true; builder(0); } })));
  if (t === 'shop') {
    const shelf = (title, all, now, swatch, use) => { const d = el('div', { className: 'pick' }); for (const [k, v] of Object.entries(all)) { const cost = v[v.length - 1], own = !cost || save.own.includes(k + '.' + title) || save.own.includes(k); d.append(press(el('button', { disabled: !own && save.coins < cost, onclick: () => { if (!own) { save.coins -= cost; save.own.push(title === 'extras' ? k : k + '.' + title); snd.coin(); } else snd.tick(); use(k); keep(); go('shop'); } }, el('b', {}, ...(swatch ? [Object.assign(el('span', { className: 'swatch' }), { style: `background:${swatch(v)}` })] : []), v[0]), title === 'extras' ? own ? 'Yours. ' + v[1] : `${v[1]}. ${cost} coins` : own ? k === now ? 'In use' : 'Yours, tap to use' : cost + ' coins'), k === now)); } return d; };
    P.append(el('p', { textContent: 'Coins come from winning sieges, knocking out defenders and calling your shots.' }), el('fieldset', {}, el('legend', { textContent: 'Engine paint' }), shelf('paint', PAINTS, save.paint, v => v[1], k => { save.paint = k; setEngine(engine?.type || 'treb'); })), el('fieldset', {}, el('legend', { textContent: 'Crew colours' }), shelf('tunic', TUNICS, save.tunic, v => v[1], k => { save.tunic = k; dressCrew(); setEngine(engine?.type || 'treb'); })), el('fieldset', {}, el('legend', { textContent: 'Silly extras' }), shelf('extras', PACKS, '', null, () => {})));
  }
}
$('page').addEventListener('change', e => { if (e.target.name === 'level') { save.level = e.target.value; keep(); go('campaign'); } if (e.target.name === 'castle') { save.castle = e.target.value; keep(); backdrop(CASTLES.find(c => c.id === save.castle)); } });
$('tabs').onclick = e => { const t = e.target.dataset?.t; if (t) go(t); };
/* ---- the range book: every shot you have taken, as a table and a picture */
function openBook() { const s = $('bookE'); s.textContent = ''; for (const e in ENGINES) s.append(el('option', { value: e, textContent: `${ENGINES[e].name} (${save.book.filter(b => b.e === e).length})` })); s.value = save.book.some(b => b.e === eng) || !save.book.length ? eng : save.book[save.book.length - 1].e; show('bookS', true); drawBook(); }
function drawBook() {
  const e = $('bookE').value, E = ENGINES[e], l = save.book.filter(b => b.e === e && !b.g).reverse(), rows = $('rows'), svg = $('plot'), w = svg.clientWidth || 600, h = 210; rows.textContent = '';
  if (!l.length) { svg.innerHTML = ''; svg.style.display = 'none'; rows.append(el('p', { textContent: 'No shots with this engine yet. Every shot you take on Earth is written down here.' })); return; } svg.style.display = '';
  const max = Math.max(60, ...l.map(b => b.d)) * 1.08, X = p => 44 + (p - E.p[0]) / (E.p[1] - E.p[0]) * (w - 64), Y = d => h - 34 - Math.max(0, d) / max * (h - 50); let s = ''; for (let d = 0; d < max; d += max > 130 ? 40 : 20) s += `<line x1="44" x2="${w - 12}" y1="${Y(d)}" y2="${Y(d)}" stroke="#d9cbb0"/><text x="38" y="${Y(d) + 5}" text-anchor="end" fill="#5a4a3a">${d}</text>`; for (let i = 0; i < 5; i++) { const p = E.p[0] + (E.p[1] - E.p[0]) * i / 4; s += `<text x="${X(p)}" y="${h - 17}" text-anchor="middle" fill="#5a4a3a">${+p.toFixed(1)}</text>`; }
  s += `<text x="${w / 2}" y="${h - 1}" text-anchor="middle" fill="#241a14">${E.power}${E.unit ? ',' + E.unit : ''}</text><text x="46" y="12" fill="#241a14">Metres. Redder dots are steeper shots.</text>`; for (const b of l) { const f = (b.a - E.a[0]) / (E.a[1] - E.a[0]); s += `<circle cx="${X(b.p)}" cy="${Y(b.d)}" r="6" fill="rgb(${Math.round(47 + 150 * f)},${Math.round(111 - 70 * f)},${Math.round(143 - 110 * f)})" fill-opacity=".8"/>`; } svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.innerHTML = s;
  const t = el('table'), H = el('tr'); for (const x of ['Angle', E.power, 'Ammo', 'Landed', 'KOs']) H.append(el('th', { textContent: x })); t.append(H); for (const b of l.slice(0, 40)) { const r = el('tr'); for (const x of [b.a + '°', fmt(e, b.p), AMMO[b.m]?.name || '', b.d + ' m', b.k || '']) r.append(el('td', { textContent: x })); t.append(r); } rows.append(t);
}
$('bookE').onchange = drawBook; $('bookX').onclick = () => show('bookS', false); $('book').onclick = openBook;
$('call').onclick = () => { if (mode !== 'aim') return; snd.tick(); called = called === null ? Math.round(lowX()) : null; hud(); if (called !== null) say('Say where your shot will land. Within 3 m earns 10 coins.'); }; for (const b of $('callBox').querySelectorAll('[data-c]')) hold(b, () => { if (called !== null) { called = clamp(called + +b.dataset.c, 5, 150); hud0(); } }); function hud0() { $('callO').textContent = called + ' m'; peg.position.x = called; }
$('menu').onclick = () => home(kind === 'duel' ? 'battle' : kind === 'sandbox' ? castle.id === 'own' ? 'battle' : 'sandbox' : 'campaign'); $('fire').onclick = fire;
const muteText = () => { $('mute').textContent = save.mute ? 'Sound off' : 'Sound on'; press($('mute'), save.mute); }; $('mute').onclick = () => { save.mute = snd.mute = !save.mute; keep(); muteText(); snd.wake(); }; muteText();
$('ang').oninput = e => setAim(+e.target.value, aim().p); $('wt').oninput = e => setAim(aim().a, +e.target.value);
/* tap for one step, hold to run */
function hold(b, go) { let h; const stop = () => { clearTimeout(h); clearInterval(h); }; b.onpointerdown = () => { snd.wake(); snd.tick(); go(); h = setTimeout(() => h = setInterval(go, 60), 380); }; b.onpointerup = b.onpointerleave = b.onpointercancel = stop; b.onclick = e => { if (!e.detail) go(); }; }
for (const b of $('deck').querySelectorAll('[data-k]')) hold(b, () => { if (mode !== 'aim') return; const q = aim(); b.dataset.k === 'a' ? setAim(q.a + +b.dataset.d, q.p) : setAim(q.a, q.p + b.dataset.d * ENGINES[eng].p[2]); });
/* drag the arrow's knob. In the builder, the same finger places pieces. Tap a pile to load it. */
const heart = () => ({ x: 0, y: ENGINES[eng].size ? 5 * ENGINES[eng].size : 2.4 }), reach = () => { const P = ENGINES[eng].p, hi = Math.max(5, Math.min(view.w * .3, seen.h * .86 - heart().y)), lo = hi * .3; return { P, lo, hi }; };
function knobAt() { const { P, lo, hi } = reach(), q = aim(), l = lo + (q.p - P[0]) / (P[1] - P[0]) * (hi - lo), o = heart(); return { x: o.x + l * Math.cos(rad(q.a)), y: o.y + l * Math.sin(rad(q.a)), l, o }; }
{ let from = null; const c = $('c'); c.onpointerdown = e => { snd.wake(); if (mode === 'build') return hover(e); if (mode === 'aim') { const k = knobAt(); from = { x: e.clientX, y: e.clientY, kx: k.x, ky: k.y, far: false }; c.setPointerCapture(e.pointerId); scoutT = 0; } };
  c.onpointermove = e => { if (mode === 'build') return hover(e); if (!from || mode !== 'aim') return; const dx = e.clientX - from.x, dy = from.y - e.clientY; if (!from.far && Math.hypot(dx, dy) < 5) return; from.far = grabbed = true; const { P, lo, hi } = reach(), o = heart(), x = from.kx + dx * seen.px - o.x, y = from.ky + dy * seen.px - o.y; setAim(Math.atan2(y, Math.max(x, .01)) * 180 / Math.PI, P[0] + (Math.hypot(x, y) - lo) / (hi - lo) * (P[1] - P[0])); };
  c.onpointerup = e => { if (mode === 'build') { hover(e); place(); } else if (from && !from.far && mode === 'aim') { let best = 34, hit = null; for (const p of piles) { const v = new T.Vector3(p.x, .6, 6.3).project(cam), d = Math.hypot((v.x + 1) / 2 * W - e.clientX, (1 - v.y) / 2 * H - e.clientY); if (d < best) { best = d; hit = p.a; } } if (hit && hit !== ammo) { snd.tick(); pickAmmo(hit); } } from = null; }; c.onpointercancel = () => from = null; }
const covered = () => ['home', 'end', 'note', 'bookS'].some(i => !$(i).hidden);
addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('bookS').hidden) show('bookS', false); else if (mode !== 'home' && $('note').hidden) $('menu').click(); return; } if (covered() || e.target.type === 'range' && e.key.startsWith('Arrow')) return; const s = ENGINES[eng].p[2], k = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowRight: [0, s], ArrowLeft: [0, -s], w: [1, 0], s: [-1, 0], d: [0, s], a: [0, -s] }[e.key]; if (k && mode === 'aim') { e.preventDefault(); scoutT = 0; const q = aim(); setAim(q.a + k[0], q.p + k[1]); } else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); if (!e.repeat) fire(); } });
/* gamepad: left stick or d-pad aims, A fires, X changes ammo, Y changes engine */
let padT = 0, was = []; function pad(dt) { const p = navigator.getGamepads?.()[0]; if (!p) return; const hit = i => p.buttons[i]?.pressed && !was[i], now = p.buttons.map(b => b.pressed);
  if (hit(0)) { const id = !$('note').hidden ? 'noteB' : !$('end').hidden ? 'next' : !$('home').hidden ? 'go' : ''; if (id) $(id)?.click(); else fire(); } if (mode === 'aim' && !covered()) { if (hit(3) && engines.length > 1) pickEngine(engines[(engines.indexOf(eng) + 1) % engines.length]); if (hit(2)) { const l = [plain(eng), ...Object.keys(stock).filter(a => stock[a] && allowed(eng, a))]; pickAmmo(l[(l.indexOf(ammo) + 1) % l.length]); } }
  was = now; padT -= dt; if (padT > 0 || mode !== 'aim' || covered()) return; const b = i => now[i] ? 1 : 0, y = b(12) - b(13) - (Math.abs(p.axes[1]) > .3 ? p.axes[1] : 0), x = b(15) - b(14) + (Math.abs(p.axes[0]) > .3 ? p.axes[0] : 0); if (x || y) { scoutT = 0; const q = aim(); setAim(q.a + Math.sign(y), q.p + Math.sign(x) * ENGINES[eng].p[2]); padT = .07; } }

/* ---------------------------------------------------------------- every frame */
let W = 0, H = 0; function size() { if (W === innerWidth && H === innerHeight) return; W = innerWidth; H = innerHeight; gl.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.6 : 2)); gl.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); }
/* put `w` metres across the screen, with the ground sitting just above the controls */
const seen = { h: 17, px: .05 }; let grabbed = false; let footH = 0, footT = 0; function frame(dt) {
  if ((footT -= dt) < 0) { footT = .25; footH = !$('deck').hidden ? $('deck').offsetHeight + 46 : !$('yard').hidden ? $('yard').offsetHeight + 40 : H * .2; footH = Math.min(footH, H * .5); }
  const th = Math.tan(rad(cam.fov / 2)), foot = footH, k = 1 - Math.exp(-dt * 3.2); for (const p of ['x', 'y', 'w']) view[p] = lerp(view[p], look[p], k);
  const room = (H - foot) / H, dist = Math.min(700, Math.max(view.w / 2 / (th * cam.aspect), Math.max(17, view.y + 5) / (2 * th * room))), tall = 2 * dist * th; seen.h = tall * room; seen.px = tall / H; scene.fog.near = dist + 60; scene.fog.far = dist + 460; const cy = tall * (.5 - foot / H); shake = Math.max(0, shake - dt * 1.7); const q = calmMotion ? 0 : shake * shake * .7;
  cam.position.set(view.x + (Math.random() - .5) * q, cy + dist * .13 + (Math.random() - .5) * q, dist); cam.lookAt(view.x, cy, 0);
}
let flameT = 0;
function tick(dt) {
  slowT -= dt; if (slowT < 0) slow = Math.min(1, slow + dt * 2); const gdt = dt * slow, now = performance.now() / 1000;
  if (mode === 'swing') { st.t += dt; st.k = Math.min(1, st.t / engine.time); if (st.k >= 1) letGo(); }
  if (mode === 'fly' || mode === 'over') { if (st.free !== null) st.free += dt; }
  if (mode === 'wind') { st.back = Math.min(1, st.back + dt / 1.1); if (st.back >= 1 && !volley.length) { mode = 'aim'; st.back = null; if (sim) { hud(); drawAim(); } } }
  if (engine) { const q = aims[engine.type] || { a: ENGINES[engine.type].start[0], p: ENGINES[engine.type].start[1] }; engine.pose({ ...st, a: q.a, p: q.p, now }); engine.g.visible = mode !== 'build'; }
  for (const v of [...volley]) { v.t += dt / 1.1; const k = clamp(v.t, 0, 1), px = v.o.position.x, py = v.o.position.y; v.o.visible = v.t > 0; v.o.position.set(lerp(v.x, v.to, k), lerp(v.y, v.ty, k) + Math.sin(k * Math.PI) * 13, .5); if (v.t > .02) v.o.rotation.z = Math.atan2(v.o.position.y - py, v.o.position.x - px); if (k >= 1) { scene.remove(v.o); volley.splice(volley.indexOf(v), 1); hurt(v); } }
  if (sim || mode === 'build') {
    if (sim && mode !== 'home' && sim.shot) { acc = Math.min(acc + gdt, .1); while (acc >= DT) { acc -= DT; sim.step(); const b = sim.ball; if (mode === 'fly' && b && !b.landed && !b.gone) path.push({ x: b.x, y: b.y }); } for (const t of sim.items) if (!looks.has(t)) looks.set(t, dress(t)); if (mode === 'fly' && sim.done) settle(); }
    const a = acc / DT; for (const [t, l] of looks) { let r = t.r - t.r0; if (r > 3.2) r -= 6.2832; else if (r < -3.2) r += 6.2832; l.g.position.x = lerp(t.x0, t.x, a); l.g.position.y = lerp(t.y0, t.y, a); l.g.rotation.z = t.r0 + r * a; }
    if (sim && (flameT -= gdt) < 0) { flameT = .07; if (mode === 'fly') for (const b of sim.balls) if (!b.gone && !b.landed) poof(b.x, b.y, 1, C.white, Math.max(.7, b.size * 1.9), { wide: .4, spread: .1, len: .35 }); for (const t of sim.items) if (t.burn > 0 && Math.random() < .5) { poof(t.x, t.y + t.h * .3, 1, C.flame, 1.7, { glow: true, rise: 2.5, wide: 1.5, spread: t.w, len: .4 }); if (Math.random() < .25) poof(t.x, t.y + 1.5, 1, C.smoke, 2.4, { rise: 3.5, wide: 2, len: 1.1 }); } if (swarm && (swarm.t -= .07) > 0) poof(swarm.x, swarm.y + .5, 3, C.bee, .28, { wide: 10, spread: 5, rise: 1, len: .5 }); }
    men.forEach((p, i) => { const t = p.t; if (t.ko) { p.ko = (p.ko || 0) + dt; p.eyes.forEach(e => e.scale.set(.09, .025, .04)); p.stars.forEach((s, j) => { s.visible = true; const q = now * 3 + j * 2.1; s.position.set(p.g.position.x + Math.cos(q) * .75, p.g.position.y + 1.3, Math.sin(q) * .75 + .3); s.rotation.y = q * 2; }); p.white.visible = p.ko > 1.6 && t.x > -20 && t.x < 200; p.white.position.set(p.g.position.x, p.g.position.y - .3, 1.9); p.white.rotation.z = Math.sin(now * 5 + i) * .22; } else { const hot = t.heat > .2; p.head.rotation.y = Math.sin(now * .7 + i * 2) * .5; p.arms[1].rotation.x = -.7; if (hot || mode === 'fly' && sim?.ball && !sim.ball.landed && t.who !== 'shield') p.arms.forEach((m, j) => m.rotation.z = (j ? 1 : -1) * (2.4 + Math.sin(now * (hot ? 26 : 16) + j) * .4)); else p.arms.forEach(m => m.rotation.z = 0); if (hot) p.g.position.y += Math.abs(Math.sin(now * 14)) * .25; } });
  }
  hop = Math.max(0, hop - dt * .7); cheer = Math.max(0, cheer - dt); crew.forEach((p, i) => { const up = Math.max(hop, Math.min(1, cheer)); p.g.visible = mode !== 'build'; if (i) p.g.position.x = engine?.type === 'rope' ? 11 : engine?.type === 'bombard' ? 8.5 : 6; p.g.position.y = MAN.h * .55 + Math.abs(Math.sin(now * 7 + i)) * .6 * up; p.arms.forEach((m, j) => m.rotation.z = (j ? 1 : -1) * (.15 + 2.6 * up)); });
  { const w = sim && mode !== 'home' && sim.wind ? sim.wind : .4; let x = 0, y = 0; cloth.forEach((o, i) => { const s = clamp(w / 2, -1, 1), droop = (1 - Math.min(1, Math.abs(s) + .15)) * 1.2, an = -droop + Math.sin(now * 5 - i * .9) * .16, dir = s < 0 ? -1 : 1; x += Math.cos(an) * .3 * dir; y += Math.sin(an) * .3; o.position.set(x, y, 0); o.rotation.z = an * dir; x += Math.cos(an) * .3 * dir; y += Math.sin(an) * .3; }); }
  for (const p of dust) if (p.s.visible) { p.t += gdt; const k = p.t / p.len; if (k >= 1) { p.s.visible = false; continue; } p.s.position.x += p.vx * gdt * (1 - k); p.s.position.y += p.vy * gdt * (1 - k); p.s.scale.setScalar(p.size * (.5 + k * 1.2)); p.s.material.opacity = 1 - k; }
  for (const s of [...signs]) { s.t += dt; s.s.position.y += dt * 1.3; s.s.material.opacity = clamp(3 - s.t * 2, 0, 1); if (s.t > 1.5) { scene.remove(s.s); signs.splice(signs.indexOf(s), 1); } }
  for (const h of hats) if (h.vy !== null) { h.vy -= g * gdt; h.o.position.x += h.vx * gdt; h.o.position.y += h.vy * gdt; h.o.rotation.z += h.r * gdt; if (h.o.position.y < .2) { h.o.position.y = .2; h.vy = null; } }
  arrow.visible = mode === 'aim' && !!sim && scoutT <= 0; rack.visible = !!sim && mode !== 'home' && mode !== 'build'; halo.visible = rack.visible && mode === 'aim';
  if (arrow.visible) { const k = knobAt(), u = seen.px, a = Math.atan2(k.y - k.o.y, k.x - k.o.x), beat = grabbed || calmMotion ? 1 : 1 + Math.sin(now * 5) * .14, big = 15 * u * beat, mx = (k.x + k.o.x) / 2, my = (k.y + k.o.y) / 2; for (const [o, t] of [[rim, 9], [shaft, 5]]) { o.position.set(mx, my, 0); o.rotation.z = a; o.scale.set(k.l + (t - 5) * u, t * u, .1); } knobRim.position.set(k.x, k.y, 0); knobRim.scale.set(big + 3 * u, big + 3 * u, .1); knob.position.set(k.x, k.y, 0); knob.scale.set(big, big, .1); chev.position.set(k.x + Math.cos(a) * u, k.y + Math.sin(a) * u, 0); chev.rotation.z = a - Math.PI / 2; chev.scale.set(big * .5, big * .9, .1); }
  /* camera */
  scoutT -= dt; const mid = castle.at, half = (highX() - lowX()) / 2 + 6, all = { x: (highX() + 5 - 13) / 2, y: 0, w: highX() + 5 + 13 };
  if (mode === 'home') look = W < 720 ? { x: mid - 2, y: 0, w: half * 2 } : { x: mid - 13, y: 0, w: 46 };
  else if (mode === 'build') look = { x: AT, y: 0, w: 27 };
  else if (mode === 'aim' && scoutT > 0 || mode === 'aim' && !$('note').hidden) look = { x: mid, y: 0, w: half * 2 };
  else if (mode === 'fly' && sim) { const b = sim.ball, flying = !b.landed && !b.gone; look = !flying ? { x: clamp(lastLand ?? mid, mid - 14, mid + 12) * .35 + mid * .65, y: 0, w: Math.abs((lastLand ?? mid) - mid) > 24 ? 64 : half * 2 + 2 } : { x: clamp(b.x + 8, 10, mid + 6), y: Math.min(b.y, 90), w: 46 }; }
  else if (mode === 'over') look = kind === 'duel' ? { x: mid, y: 0, w: half * 2 } : all; else look = all;
}
let then = 0;
function loop(n) { const dt = Math.min(.05, (n - then) / 1000 || 0); then = n; size(); pad(dt); tick(dt); frame(dt); gl.render(scene, cam); requestAnimationFrame(loop); }
size(); icons = ammoIcons(Object.keys(AMMO)); setEngine('rope'); dressCrew(); home('campaign'); requestAnimationFrame(loop);
import('./rapier.js').then(async m => { R = m.default; await R.init(); const c = CASTLES.find(c => c.id === save.castle); realm = c.realm; backdrop(open(c) ? c : CASTLES[0]); go('campaign'); }).catch(e => { console.error(e); $('page').textContent = 'The physics didn’t load. Refresh to try again.'; });
/* for testing */
window.__cw = { can: allowed, sizeOf(b) { const l = looks.get(b); if (!l) return 0; const s = new T.Box3().setFromObject(l.g).getSize(new T.Vector3()); return Math.max(s.x, s.y); }, get sim() { return sim; }, get mode() { return mode; }, get save() { return save; }, get kind() { return kind; }, get hp() { return hp; }, set: setAim, pickEngine, pickAmmo, campaign: id => campaign(CASTLES.find(c => c.id === id)), sandbox: (id, w) => sandbox(CASTLES.find(c => c.id === id), w), fire, tick, shot() { size(); footT = -1; frame(.0001); Object.assign(view, look); frame(.0001); gl.render(scene, cam); }, knob() { const k = knobAt(), v = new T.Vector3(k.x, k.y, 3).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }, aim, project(x, y) { const v = new T.Vector3(x, y, 0).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; } };
