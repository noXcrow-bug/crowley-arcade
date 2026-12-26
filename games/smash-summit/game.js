/* Smash Summit: controllers, menus, scoreboard and the main loop.
   Menus ask one thing at a time, with pictures, and are read out loud. */
(function () {
'use strict';
const X = SIM, V = VIEW, $ = id => document.getElementById(id), ui = $('ui'), hud = $('hud'), fx = $('fx'), big = $('big'), M = Math;
const PC = V.PCOL, TC = V.TCOL, HATS = MODELS.HATS, HATN = { none: 'No hat', beanie: 'Cozy hat', crown: 'Crown', propeller: 'Propeller', chef: 'Chef hat', cone: 'Cone', viking: 'Viking', unicorn: 'Unicorn', tophat: 'Top hat', duck: 'Rubber duck' };
const LV = [['Easy', '#7be0a0', 'propeller', 'Easy. The computers are still learning.'], ['Medium', '#ffd86b', 'beanie', 'Medium. A good match.'], ['Hard', '#ff8a7a', 'viking', 'Hard. Hold on tight!']];
let pics = null;

/* ---------- saves ---------- */
const KEY = 'smash-summit.v1'; let save = { games: 0, wins: 0, kos: 0, tricks: 0, boss: 0, hats: 1, music: true, voice: true, best: 0 };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {} const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };
SND.on.music = save.music; SND.on.voice = save.voice;

/* ---------- controllers and keyboard ----------
   A device is 'p0'..'p3' (controllers), 'k1' (WASD) or 'k2' (arrows). */
const KB = { k1: { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', a: 'Space', x: 'KeyF', b: 'KeyE', y: 'KeyQ', l: 'KeyC' }, k2: { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', a: 'Enter', x: 'ShiftRight', b: 'Slash', y: 'Period', l: 'Comma' } };
const KN = { k1: { a: 'Space', x: 'F', b: 'E', y: 'Q' }, k2: { a: 'Enter', x: 'Shift', b: '/', y: '.' } }, keys = {}, dev = {}, WHEEL = /driving force|wheel|g29|g920|g923|pedal|shifter/i;
const ACT = ['up', 'down', 'left', 'right', 'a', 'b', 'x', 'y', 'start'];
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (/^(Arrow|Space|Slash|Enter|Backspace)/.test(e.code)) e.preventDefault(); if (e.repeat) return; keys[e.code] = 1; kick(); if (e.code === 'Escape' || e.code === 'Backspace') press('k1', st.name === 'play' ? 'start' : 'b'); });
addEventListener('keyup', e => { keys[e.code] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
let kicked = false; const kick = () => { SND.start(); if (!kicked) { kicked = true; if (st.name === 'title') SND.music('menu'); } };
addEventListener('pointerdown', kick); document.addEventListener('contextmenu', e => e.preventDefault());
const full = () => { try { const d = document.documentElement; if (!document.fullscreenElement && d.requestFullscreen) d.requestFullscreen().catch(() => {}); } catch (e) {} };
addEventListener('dblclick', full);
function readPads() {
  const l = navigator.getGamepads ? navigator.getGamepads() : [];
  for (let i = 0; i < 4; i++) {
    const g = l[i], id = 'p' + i; if (!g || !g.connected || WHEEL.test(g.id)) { if (dev[id]) dev[id].on = false; continue; }
    const b = n => !!(g.buttons[n] && (g.buttons[n].pressed || g.buttons[n].value > .4)), ax = g.axes[0] || 0, ay = g.axes[1] || 0; let x = ax, z = ay; if (b(14)) x = -1; if (b(15)) x = 1; if (b(12)) z = -1; if (b(13)) z = 1;
    feed(id, { x, z, a: b(0), b: b(1), x_: b(2) || b(7) || b(5), y: b(3) || b(6), l: b(4), start: b(9) }, g);
  }
  for (const id of ['k1', 'k2']) { const k = KB[id], d = n => !!keys[k[n]]; feed(id, { x: d('right') - d('left'), z: d('down') - d('up'), a: d('a'), b: d('b'), x_: d('x'), y: d('y'), l: d('l'), start: false }); }
}
function feed(id, s, g) {
  const o = dev[id] || (dev[id] = { h: {}, rep: 0 }), n = performance.now(); o.on = true; o.s = s; o.g = g; const m = M.hypot(s.x, s.z), now = { a: s.a, b: s.b, x: s.x_, y: s.y, start: s.start, up: s.z < -.55 && M.abs(s.z) > M.abs(s.x), down: s.z > .55 && M.abs(s.z) > M.abs(s.x), left: s.x < -.55 && M.abs(s.x) >= M.abs(s.z), right: s.x > .55 && M.abs(s.x) >= M.abs(s.z) };
  for (const k of ACT) { const dir = k === 'up' || k === 'down' || k === 'left' || k === 'right'; if (now[k] && !o.h[k]) { if (dir) o.rep = n + 420; press(id, k); } else if (dir && now[k] && n > o.rep) { o.rep = n + 190; press(id, k); } o.h[k] = now[k]; }
}
const rumble = (id, p, ms) => { const d = dev[id], v = d && d.on && d.g && d.g.vibrationActuator; if (v && v.playEffect) try { v.playEffect('dual-rumble', { duration: ms, strongMagnitude: p, weakMagnitude: p * .7 }).catch(() => {}); } catch (e) {} };
const btn = (k, d) => { const n = d && KN[d]; return n ? `<i class="k key">${n[k]}</i>` : `<i class="k k${k.toUpperCase()}">${k.toUpperCase()}</i>`; };
const lastDev = () => st.dev || 'p0';

/* ---------- little drawings ---------- */
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.6l3.1 6.6 7.2.9-5.3 5 1.4 7.2L12 17.8 5.6 21.300l1.400-7.200-5.300-5 7.200-.9z" fill="#ffcf24" stroke="#14305e" stroke-width="1.8" stroke-linejoin="round"/></svg>';
const HEART = c => `<svg viewBox="0 0 24 24" class="${c || ''}" aria-hidden="true"><path d="M12 21C4 15 1.500 11 2.300 7.300 3.200 3.300 9 2 12 6.500 15 2 20.800 3.300 21.700 7.300 22.500 11 20 15 12 21z" fill="#ff4d6d" stroke="#14305e" stroke-width="1.800"/></svg>`;
const BOT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v4" stroke="#14305e" stroke-width="2.500"/><circle cx="12" cy="2.500" r="1.800" fill="#ff4d3d"/><rect x="3" y="6" width="18" height="14" rx="4" fill="#14305e"/><circle cx="8.500" cy="12" r="2" fill="#4ff0ff"/><circle cx="15.500" cy="12" r="2" fill="#4ff0ff"/><path d="M8.500 16.500h7" stroke="#4ff0ff" stroke-width="1.600" stroke-linecap="round"/></svg>';
const FLAG = '<svg viewBox="0 0 24 40" class="fl" aria-hidden="true"><path d="M4 2v36" stroke="#14305e" stroke-width="4" stroke-linecap="round"/><path d="M5 3h17v14H5z" fill="#fff" stroke="#14305e" stroke-width="2"/><path d="M5 3h6v5H5zM17 3h5v5h-5zM11 8h6v5h-6z" fill="#14305e"/></svg>';
const IC = { play: '<svg viewBox="0 0 24 24"><path d="M6 3.500l15 8.500-15 8.500z" fill="#fff" stroke="#14305e" stroke-width="1.800" stroke-linejoin="round"/></svg>', again: '<svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.300-5.200" fill="none" stroke="#14305e" stroke-width="6" stroke-linecap="round"/><path d="M19 12a7 7 0 1 1-2.300-5.200" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M14 8.500h7V1.500z" fill="#fff" stroke="#14305e" stroke-width="1.500" stroke-linejoin="round"/></svg>', home: '<svg viewBox="0 0 24 24"><path d="M12 2.500L1.800 11.500h3V21h5.400v-6h3.600v6h5.400v-9.500h3z" fill="#fff" stroke="#14305e" stroke-width="1.800" stroke-linejoin="round"/></svg>' };

/* ---------- screens ---------- */
const st = { name: 'boot', mode: 'smash', level: 0, teams: false, map: M.floor(M.random() * 3), dev: null }, SC = {}; let S = null, focus = null, slots = [null, null, null, null], howSeen = false, tIn = 0;
function go(n) { if (SC[st.name] && SC[st.name].out) SC[st.name].out(); st.name = n; ui.innerHTML = ''; focus = null; tIn = performance.now(); ui.className = 's-' + n; hud.style.opacity = n === 'pause' ? 0 : 1; SC[n].in(); }
function press(id, k) { kick(); st.dev = id; const s = SC[st.name]; if (!s || !s.key) return; if (performance.now() - tIn < 220) return; s.key(id, k); }
/* cards and buttons: the stick jumps to the nearest one, the mouse works too */
const opts = () => [...ui.querySelectorAll('[data-go]')];
function pick(el, quiet) { if (!el || el === focus) return; if (focus) focus.classList.remove('sel'); focus = el; el.classList.add('sel'); if (!quiet) SND.fx('move'); if (el.dataset.say) SND.say(el.dataset.say); }
function nav(id, k, acts, back) {
  if (k === 'a' || k === 'start') { if (focus) { SND.fx('pick'); acts[focus.dataset.go](focus); } return; } if (k === 'b') { if (back) { SND.fx('back'); back(); } return; }
  const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[k]; if (!d) return; const o = opts(); if (!focus) return pick(o[0]); const c = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, a = c(focus); let b = null, bs = 1e9;
  o.forEach(e => { if (e === focus) return; const p = c(e), f = (p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1], s = M.abs((p[0] - a[0]) * d[1]) + M.abs((p[1] - a[1]) * d[0]); if (f > 12 && f + s * 1.6 < bs) { bs = f + s * 1.6; b = e; } }); if (b) pick(b);
}
function mouse(acts) { opts().forEach(e => { e.addEventListener('pointerenter', () => pick(e)); e.addEventListener('click', ev => { ev.preventDefault(); if (performance.now() - tIn < 220) return; if (!st.dev) st.dev = 'k2'; pick(e, 1); SND.fx('pick'); acts[e.dataset.go](e); }); }); }
const foot = l => `<div class="foot">${l.map(q => `<span>${btn(q[0], lastDev())} ${q[1]}</span>`).join('')}</div>`;
const ask = t => `<h1 class="ask out" style="font-weight:400">${t}</h1>`;
const arcade = () => window.CA && CA.game ? '../index.html#fun' : null;
const cast = () => slots.map((q, i) => q ? { char: q.char, hat: q.hat, col: PC[i], ready: q.ready } : null);
const show4 = () => ['fox', 'moose', 'penguin', 'dragon'].map((c, i) => ({ char: c, hat: ['none', 'none', 'none', 'none'][i], col: PC[i] }));

SC.title = {
  in() { V.stage(show4(), 'title'); SND.music('menu'); ui.innerHTML = `<div class="logo"><b>Smash</b><b>Summit</b></div><button class="press" data-go="x">Press ${btn('a')} to play</button>` + (arcade() ? `<a class="corner" href="${arcade()}">&larr; Arcade</a>` : ''); ui.querySelector('.press').onclick = () => { full(); st.dev = st.dev || 'k2'; this.key(st.dev, 'a'); }; },
  key(id, k) { if (k === 'a' || k === 'start' || k === 'x') { SND.fx('pick'); if (KN[id]) full(); go('mode'); } }
};
SC.mode = {
  acts: { smash: () => SC.mode.set('smash'), race: () => SC.mode.set('race'), boss: () => SC.mode.set('boss'), voice: e => { save.voice = SND.on.voice = !save.voice; keep(); if (!save.voice) SND.hush(); e.textContent = SC.mode.vt(); if (save.voice) SND.say('I will read the menus to you.'); }, arc: () => { location.href = arcade(); } }, vt: () => save.voice ? 'Reads out loud: on' : 'Reads out loud: off',
  set(m) { st.mode = m; go('join'); },
  in() { V.stage([undefined, undefined, undefined, undefined], 'back'); const c = [['smash', 'Smash!', '#ff7a5c', 'Smash! Knock your friends off the mountain.'], ['race', 'Race!', '#4db8ff', 'Race! Beat the avalanche to the bottom.'], ['boss', 'Boss!', '#a98bff', 'Boss! Team up against Grumble, the mountain giant.']];
    ui.innerHTML = ask('Pick a game!') + `<div class="cards">${c.map((q, i) => `<button class="card" style="--i:${i};--c:${q[2]}" data-go="${q[0]}" data-say="${q[3]}"><span class="pic" style="background-image:url(${window.SS_PIC ? SS_PIC[q[0]] : 'smash-summit/' + q[0] + '.jpg?v=1'})"></span><span class="nm">${q[1]}</span></button>`).join('')}</div>` + (arcade() ? `<button class="corner" data-go="arc" data-say="Back to the arcade">&larr; Arcade</button>` : '') + `<button class="corner" style="left:auto;right:3vw" data-go="voice">${this.vt()}</button>` + foot([['a', 'Pick'], ['b', 'Back']]); mouse(this.acts); pick(ui.querySelector(`[data-go=${st.mode}]`), 1); },
  key(id, k) { nav(id, k, this.acts, () => go('title')); }
};

/* ---------- who's playing ---------- */
const humans = () => slots.filter(q => q && !q.bot), used = () => slots.filter(Boolean).map(q => q.char);
const fresh = () => { const f = X.KEYS.filter(k => !used().includes(k)); return f[M.floor(M.random() * f.length)] || 'fox'; };
SC.join = {
  in() { slots.forEach(q => { if (q && !q.bot) q.ready = false; }); this.said = 0; this.draw(); SND.say(humans().length ? 'Pick your rider!' : 'Who is playing? Press A to join!'); },
  can() { const h = humans(), n = slots.filter(Boolean).length; return h.length && h.every(q => q.ready) && n >= (st.mode === 'boss' ? 1 : 2); },
  draw() {
    V.stage(cast(), 'join'); const h = humans(), all = h.length && h.every(q => q.ready), d = lastDev();
    ui.innerHTML = (all ? '' : ask(h.length ? 'Pick your rider!' : "Who's playing?")) + slots.map((q, i) => {
      if (!q) return `<div class="slot empty" data-i="${i}"><button class="pill" data-j="${i}">${btn('a')} Join!</button>${h.length ? `<button class="pill" data-b="${i}">${btn('x', d)} Computer</button>` : ''}</div>`;
      const c = X.RIDERS[q.char]; return `<div class="slot" data-i="${i}" style="--c:${PC[i]}"><div class="nm">${q.bot ? '' : q.ready ? `<i class="num" style="font-style:normal">${i + 1}</i>` : '<i class="arr"></i>'}${c.name}${q.bot || q.ready ? '' : '<i class="arr r"></i>'}</div>` + (q.bot ? `<div class="pill bot">${BOT} Computer</div>` : q.ready ? `<div class="pill go">Ready!</div><div class="pill sp">${btn('y', q.dev)} ${c.sp}</div>` : `<div class="pill">${btn('a', q.dev)} Ready!</div><div class="mini">${save.hats > 1 ? `<span class="pill">&uarr;&darr; ${HATN[q.hat]}</span>` : ''}<span class="pill ${q.help ? 'on' : ''}">${btn('y', q.dev)} Little helper${q.help ? ': on' : ''}</span></div>`) + '</div>'; }).join('')
      + (this.can() ? `<button class="letsgo" id="lg">${btn('a', d)} Let's go!</button>` : all ? `<button class="letsgo hint" id="lx">${btn('x', d)} Add a computer to play against</button>` : '');
    ui.querySelectorAll('[data-j]').forEach(e => e.onclick = () => { const f = ['k2', 'k1'].find(k => !slots.some(q => q && q.dev === k)); if (f) this.join(f); }); ui.querySelectorAll('[data-b]').forEach(e => e.onclick = () => this.bot()); const l = $('lg'); if (l) l.onclick = () => this.next(); const x = $('lx'); if (x) x.onclick = () => this.bot(); this.place();
    if (this.can() && !this.said) { this.said = 1; SND.say("Everybody ready? Let's go!"); } if (all && !this.can()) SND.say('Press X to add a computer.');
  },
  place() { ui.querySelectorAll('.slot').forEach(e => { const p = V.toScreen((e.dataset.i - 1.5) * 4.3, 1, 1.3); e.style.left = p.x + 'px'; }); },
  join(id) { let i = slots.indexOf(null); if (i < 0) { i = slots.findIndex(q => q.bot); if (i < 0) return SND.fx('no'); slots[i] = null; } const c = fresh(); slots[i] = { dev: id, char: c, hat: 'none', ready: false, help: false, bot: false }; SND.fx('join'); rumble(id, .6, 160); this.said = 0; this.draw(); SND.say('Player ' + (i + 1) + '! ' + X.RIDERS[c].say); },
  bot() { const i = slots.indexOf(null); if (i >= 0) { const c = fresh(); slots[i] = { bot: true, char: c, hat: 'none', ready: true }; SND.fx('join'); SND.say('Computer ' + X.RIDERS[c].name); } else if (slots.some(q => q.bot)) { slots = slots.map(q => q.bot ? null : q); SND.fx('back'); } else SND.fx('no'); this.said = 0; this.draw(); },
  next() { SND.fx('pick'); if (slots.some(q => q && q.bot) || st.mode === 'boss') go('level'); else SC.level.next(); },
  key(id, k) {
    const i = slots.findIndex(q => q && q.dev === id), q = slots[i];
    if (!q) { if (k === 'a' || k === 'start') this.join(id); else if (k === 'x' && humans().length) this.bot(); else if (k === 'b' && !humans().length) { slots = [null, null, null, null]; SND.fx('back'); go('mode'); } return; }
    if (k === 'x') return this.bot();
    if (q.ready) { if (k === 'b') { q.ready = false; this.said = 0; SND.fx('back'); this.draw(); } else if ((k === 'a' || k === 'start') && this.can()) this.next(); return; }
    if (k === 'left' || k === 'right') { const n = X.KEYS.length; let j = X.KEYS.indexOf(q.char); j = (j + (k === 'left' ? n - 1 : 1)) % n; q.char = X.KEYS[j]; SND.fx('move'); SND.say(X.RIDERS[q.char].say); }
    if (k === 'up' || k === 'down') { const n = save.hats; q.hat = HATS[(HATS.indexOf(q.hat) + (k === 'up' ? 1 : n - 1)) % n]; SND.fx(n > 1 ? 'move' : 'no'); if (n > 1) SND.say(HATN[q.hat]); else SND.say('Finish a game to win a hat!'); }
    if (k === 'y') { q.help = !q.help; SND.fx(q.help ? 'ready' : 'back'); SND.say(q.help ? 'Little helper on' : 'Little helper off'); }
    if (k === 'a' || k === 'start') { q.ready = true; SND.fx('ready'); V.hop(i); rumble(id, .4, 100); }
    if (k === 'b') { slots[i] = null; if (!humans().length) slots = [null, null, null, null]; SND.fx('back'); } this.said = 0; this.draw();
  }
};

/* ---------- how tough, and teams ---------- */
SC.level = {
  acts: { 0: () => SC.level.set(0), 1: () => SC.level.set(1), 2: () => SC.level.set(2) }, set(l) { st.level = l; SC.level.next(); }, next() { if (st.mode !== 'boss' && slots.filter(Boolean).length > 2) go('vs'); else { st.teams = false; ready(); } },
  in() { V.stage([undefined, undefined, undefined, undefined], 'back'); const b = st.mode === 'boss', q = b ? 'How grumpy is Grumble?' : 'How tough are the computers?'; ui.innerHTML = ask(q) + `<div class="cards">${LV.map((l, i) => `<button class="card" style="--i:${i};--c:${l[1]}" data-go="${i}" data-say="${b ? l[0] : l[3]}"><span class="pic lvl"><span class="faces"><img src="${b ? pics.g[i] : pics.l[i]}" alt=""></span></span><span class="nm">${l[0]}</span></button>`).join('')}</div>` + foot([['a', 'Pick'], ['b', 'Back']]); mouse(this.acts); SND.say(q); pick(ui.querySelector(`[data-go="${st.level}"]`), 1); },
  key(id, k) { nav(id, k, this.acts, () => go('join')); }
};
SC.vs = {
  acts: { ffa: () => { st.teams = false; ready(); }, team: () => { st.teams = true; go('sides'); } },
  in() { V.stage([undefined, undefined, undefined, undefined], 'back'); const f = slots.filter(Boolean).map(q => q.char); while (f.length < 4) f.push(X.KEYS.find(k => !f.includes(k))); const im = i => `<img src="${pics.r[f[i]]}" alt="">`;
    ui.innerHTML = ask('Teams?') + `<div class="cards"><button class="card" style="--i:0;--c:#ffcf24" data-go="ffa" data-say="Everyone for themselves!"><span class="pic"><span class="faces ffa">${[0, 1, 2, 3].map(i => `<i style="--c:${PC[i]}">${im(i)}</i>`).join('')}</span></span><span class="nm" style="font-size:4rem">On your own</span></button><button class="card" style="--i:1;--c:#a98bff" data-go="team" data-say="Teams! Red against blue."><span class="pic"><span class="faces duo"><i style="--c:${TC[0]}">${im(0)}${im(1)}</i><i style="--c:${TC[1]}">${im(2)}${im(3)}</i></span></span><span class="nm" style="font-size:4rem">Red vs Blue</span></button></div>` + foot([['a', 'Pick'], ['b', 'Back']]); mouse(this.acts); pick(ui.querySelector(`[data-go=${st.teams ? 'team' : 'ffa'}]`), 1); },
  key(id, k) { nav(id, k, this.acts, () => go(slots.some(q => q && q.bot) ? 'level' : 'join')); }
};
SC.sides = {
  in() { let n = 0; slots.forEach(q => { if (q) { if (q.team == null) q.team = n++ % 2; q.lock = false; } }); this.at = -1; this.draw(); SND.say('Pick a side! Push left for red, or right for blue.'); },
  lay() { const l = [[], []]; slots.forEach((q, i) => q && l[q.team].push(i)); const x = {}; l.forEach((a, t) => { const g = a.length > 3 ? 2.6 : 3.5; a.forEach((i, j) => x[i] = (t ? 1 : -1) * (2.3 + j * g)); }); return x; },
  draw() { const x = this.lay(), wait = humans().every(q => q.lock), cur = wait ? slots.findIndex(q => q && q.bot && !q.lock) : -1; if (cur !== this.at && cur >= 0) SND.say('Which side for ' + X.RIDERS[slots[cur].char].name + ', the computer?'); this.at = cur;
    V.stage(slots.map((q, i) => q ? { char: q.char, hat: q.hat, col: TC[q.team], ready: q.lock, x: x[i], turn: q.team ? -.35 : .35, up: i === cur ? .5 : 0 } : undefined), 'teams');
    ui.innerHTML = `<div class="half l"></div><div class="half r"></div>` + ask('Pick a side!') + `<div class="side l out">Red</div><div class="side r out">Blue</div>` + slots.map((q, i) => q ? `<div class="who" data-i="${i}" style="--c:${TC[q.team]}"><div class="num">${q.bot ? '<span class="bot" style="background:#fff;border-radius:50%;padding:.6rem">' + BOT + '</span>' : i + 1}</div>${q.lock ? '<div class="pill go">Ready!</div>' : !q.bot || i === cur ? `<div class="ar"><i class="arr"></i><i class="arr r"></i></div>` : ''}</div>` : '').join('') + foot([['a', cur >= 0 ? 'Computer stays here' : 'Stay here'], ['b', 'Back']]); this.place(x);
    ui.querySelectorAll('.who').forEach(e => e.onclick = () => { const q = slots[e.dataset.i]; q.team = 1 - q.team; SND.fx('move'); this.draw(); }); },
  place(x) { x = x || this.lay(); ui.querySelectorAll('.who').forEach(e => { const i = +e.dataset.i, p = V.toScreen(x[i], 0, 1.4); e.style.left = p.x + 'px'; e.style.top = p.y + 8 + 'px'; }); },
  done() { const t = slots.filter(Boolean).map(q => q.team); if (new Set(t).size < 2) { slots.forEach(q => { if (q) q.lock = false; }); this.at = -1; this.draw(); SND.fx('no'); ui.querySelector('.ask').textContent = 'Someone switch sides!'; ui.querySelector('.ask').classList.add('shake'); SND.say('Someone has to go on the other team!'); } else ready(); },
  key(id, k) {
    const mine = slots.find(q => q && q.dev === id), wait = humans().every(q => q.lock), c = wait ? slots.find(q => q && q.bot && !q.lock) : null, q = c || mine; if (!q) return;
    if (k === 'b') { if (mine && mine.lock) { slots.forEach(o => { if (o && (o === mine || o.bot)) o.lock = false; }); SND.fx('back'); return this.draw(); } SND.fx('back'); return go('vs'); }
    if ((k === 'left' || k === 'right') && !q.lock) { const t = k === 'left' ? 0 : 1; if (q.team !== t) { q.team = t; SND.fx('move'); SND.say(t ? 'Blue' : 'Red'); } }
    if (k === 'a' || k === 'start') { q.lock = true; SND.fx('ready'); V.hop(slots.indexOf(q)); if (slots.every(o => !o || o.lock)) return this.done(); } this.draw();
  }
};
const ready = () => howSeen ? start() : go('how');
const howHTML = d => `<div class="how">${[['a', 'Jump', 'Press it again in the air for a trick!'], ['x', 'Bash', 'Hold it. Let go when you flash <span class="gold">gold</span>!'], ['b', 'Open gift', 'Grab a present, then use the surprise.'], ['y', 'Star power', 'Do tricks and bashes to fill your star.']].map((q, i) => `<div style="--i:${i}">${btn(q[0], d)}<span><b>${q[1]}</b><span class="t">${q[2]}</span></span></div>`).join('')}</div>`;
SC.how = {
  in() { howSeen = true; V.stage(cast().map(q => q || undefined), 'back'); const h = humans()[0], d = h ? h.dev : 'p0'; ui.innerHTML = `<div class="dim" style="background:rgba(20,48,94,.35)"></div>` + ask('How to play') + howHTML(d) + `<div class="two"><button class="btn y" id="hg">${btn('a', d)} Go!</button></div>`; $('hg').onclick = () => start(); SND.say('A jumps. Press it again in the air to do a trick. Hold X, and let go when you flash gold, to bash. Ready? Press A.'); },
  key(id, k) { if (k === 'a' || k === 'start') { SND.fx('pick'); start(); } if (k === 'b') { SND.fx('back'); go('join'); } }
};

/* ---------- the match ---------- */
let H = null, popN = 0;
SND.onsong = t => { const o = $('song'); if (o) o.remove(); const e = document.createElement('div'); e.id = 'song'; e.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V5l11-2v13" fill="none" stroke="#14305e" stroke-width="2.600" stroke-linejoin="round"/><circle cx="6" cy="18" r="3.500" fill="#14305e"/><circle cx="17" cy="16" r="3.500" fill="#14305e"/></svg>'; e.append(t); document.body.appendChild(e); setTimeout(() => e.remove(), 5200); };
function start() {
  SND.hush(); const wipe = $('wipe'); wipe.className = ''; void wipe.offsetWidth; wipe.className = 'on'; ui.innerHTML = ''; st.name = 'wait'; focus = null; SND.fx('cut');
  setTimeout(() => {
    const L = slots.map((q, i) => q && Object.assign({ slot: i }, q)).filter(Boolean); if (st.mode !== 'boss' && L.length < 2) { return go('join'); }
    const cue = SND.cue(st.mode); S = X.make({ cue: cue || undefined, mode: st.mode, map: st.map, level: st.level, teams: st.teams, riders: L.map(q => ({ char: q.char, hat: q.hat, slot: q.slot, bot: q.bot, team: q.team, help: q.help })) }); S.dev = L.map(q => q.dev); S.views = S.boss ? null : S.R.filter(r => !r.bot).map(r => r.i); st.map = (st.map + 1) % 3; V.begin(S); mkHud(); hud.hidden = false; SND.roll(); go('play'); }, 480);
}
function mkHud() {
  if (S.racing) return mkSlope(); hud.className = '';
  const ord = S.teams ? S.R.slice().sort((a, b) => a.team - b.team) : S.R; let h = '';
  if (S.boss) h += `<div class="boss"><div class="hp"><i></i></div><div class="hearts">${Array(S.heartsMax).fill(HEART()).join('')}</div></div>`; else if (S.racing) h += `<div class="trk"><span class="av"></span>${S.R.map(r => `<i data-t="${r.i}" style="--c:${V.colOf(S, r)}"><img src="${pics.r[r.char]}" alt=""></i>`).join('')}${FLAG}</div>`; else h += `<div class="clock"></div>` + (S.teams ? `<div class="tm l">${STAR}<span>0</span></div><div class="tm r">${STAR}<span>0</span></div>` : '');
  hud.innerHTML = h + `<div class="bar">${ord.map(r => `<div class="pc" data-r="${r.i}" style="--c:${V.colOf(S, r)}"><div class="ph"><i><img src="${pics.r[r.char]}" alt=""></i></div>${S.racing ? '<span class="pl">1st</span>' : `<span class="dm">0<small>%</small></span>${S.boss ? '' : `<span class="st">${STAR}<span>0</span></span>`}`}</div>`).join('')}</div>`;
  H = { pc: [], q: s => hud.querySelector(s) }; hud.querySelectorAll('.pc').forEach(e => { H.pc[e.dataset.r] = { e, dm: e.querySelector('.dm'), st: e.querySelector('.st span'), pl: e.querySelector('.pl'), d: -1, s: -1, it: null, sp: -1, p: '' }; }); H.trk = [...hud.querySelectorAll('[data-t]')]; H.av = H.q('.av'); H.clock = H.q('.clock'); H.tm = [...hud.querySelectorAll('.tm span')]; H.hp = H.q('.hp i'); H.he = [...hud.querySelectorAll('.hearts svg')]; H.last = '';
}
const ORD = ['1st', '2nd', '3rd', '4th'];
/* on the slope everyone has their own view, so everyone gets their own display */
function mkSlope() {
  const n = S.views.length, R = V.rects(n); hud.className = 'v' + n;
  hud.innerHTML = S.views.map((i, k) => { const r = S.R[i], q = R[k], d = S.dev[i]; return `<div class="vw" data-v="${i}" style="left:${q[0] * 100}%;top:${q[1] * 100}%;width:${q[2] * 100}%;height:${q[3] * 100}%;--c:${V.colOf(S, r)}"><div class="dg"></div><div class="wh"></div><div class="vp out">1st</div><div class="ph"><i><img src="${pics.r[r.char]}" alt=""></i></div><div class="lk">${KN[d] ? `<i class="k key">${d === 'k1' ? 'C' : ','}</i>` : '<i class="k kS">LB</i>'} Look back</div></div>`; }).join('') + (n > 1 ? '<div class="cv"></div>' : '') + (n > 2 ? '<div class="ch"></div>' : '') + `<div class="trk"><span class="av"></span>${S.R.map(r => `<i data-t="${r.i}" style="--c:${V.colOf(S, r)}"><img src="${pics.r[r.char]}" alt=""></i>`).join('')}${FLAG}</div>`;
  H = { vw: [...hud.querySelectorAll('.vw')].map(e => ({ r: S.R[e.dataset.v], e, p: e.querySelector('.vp'), ph: e.querySelector('.ph'), dg: e.querySelector('.dg'), wh: e.querySelector('.wh'), it: null, o: -1, sp: -1 })), trk: [...hud.querySelectorAll('[data-t]')], av: hud.querySelector('.av') };
}
function tickSlopeHud() {
  const o = S.R.slice().sort((a, b) => (a.place || 9) - (b.place || 9) || a.z - b.z), full = S.phase === 'count' && S.pt < .1; hud.style.visibility = full ? 'hidden' : '';
  for (const v of H.vw) { const r = v.r, p = o.indexOf(r), sp = M.round(r.sp * 100), nr = V.near(r); if (p !== v.o) { v.o = p; v.p.textContent = ORD[p]; v.p.classList.toggle('one', p === 0); v.p.classList.remove('bump'); void v.p.offsetWidth; v.p.classList.add('bump'); } if (sp !== v.sp) { v.sp = sp; v.ph.style.setProperty('--sp', sp + '%'); v.ph.classList.toggle('full', sp >= 100); }
    if (v.it !== r.item) { v.it = r.item; const q = v.e.querySelector('.it'); if (q) q.remove(); if (r.item) v.e.insertAdjacentHTML('beforeend', `<div class="it"><img src="${pics.i[r.item]}" alt=""></div>`); }
    v.dg.style.opacity = r.out > 0 ? 0 : nr * .95; v.wh.style.opacity = r.out > 0 ? M.min(1, (.8 - r.out) * 9) : 0; if (nr > .5 && r.out <= 0 && M.random() < .12) rumble(S.dev[r.i], nr * .5, 90); }
  H.trk.forEach(e => { const r = S.R[e.dataset.t]; e.style.left = X.clamp(-r.z / S.track.len, 0, 1) * 100 + '%'; e.style.zIndex = M.round(-r.z) + (r.bot ? 0 : 5000); }); H.av.style.width = X.clamp(-S.av / S.track.len, 0, 1) * 100 + '%';
}
function tickHud() {
  if (S.racing) { if (H.vw) tickSlopeHud(); return; }
  for (const r of S.R) { const p = H.pc[r.i], d = M.round(r.dmg), sp = M.round(r.sp * 100);
    if (p.dm && d !== p.d) { p.dm.innerHTML = d + '<small>%</small>'; p.dm.style.setProperty('--d', d < 35 ? '#14305e' : d < 70 ? '#e08600' : d < 110 ? '#f0522a' : '#d1123f'); if (d > p.d + 2) { p.dm.classList.add('hit'); setTimeout(() => p.dm.classList.remove('hit'), 130); } p.d = d; }
    if (p.st && p.s !== r.stars) { p.s = r.stars; p.st.textContent = r.stars; } if (sp !== p.sp) { p.sp = sp; p.e.style.setProperty('--sp', sp + '%'); p.e.classList.toggle('full', sp >= 100 && !r.bot); } if (p.it !== r.item) { p.it = r.item; const o = p.e.querySelector('.it'); if (o) o.remove(); if (r.item) p.e.insertAdjacentHTML('beforeend', `<div class="it"><img src="${pics.i[r.item]}" alt=""></div>`); } p.e.classList.toggle('gone', r.out > 0); }
  if (H.clock) { const l = M.ceil(M.min(S.left, S.full)), t = M.floor(l / 60) + ':' + String(l % 60).padStart(2, '0'); if (t !== H.last) { H.last = t; H.clock.textContent = t; H.clock.classList.toggle('hot', l <= 10); if (l <= 5 && l > 0 && S.phase === 'play') { say3(l, .8); SND.fx('count'); } } }
  if (H.tm.length) [0, 1].forEach(t => { const n = String(S.R.filter(r => r.team === t).reduce((a, r) => a + r.stars, 0)); if (H.tm[t].textContent !== n) H.tm[t].textContent = n; });
  if (S.racing) { const o = S.R.slice().sort((a, b) => (a.place || 9) - (b.place || 9) || a.z - b.z); o.forEach((r, i) => { const p = H.pc[r.i]; if (p.pl && p.p !== ORD[i]) { p.p = ORD[i]; p.pl.textContent = ORD[i]; } }); H.trk.forEach(e => { const r = S.R[e.dataset.t]; e.style.left = X.clamp(-r.z / S.track.len, 0, 1) * 100 + '%'; e.style.zIndex = M.round(-r.z); }); H.av.style.width = X.clamp(-S.av / S.track.len, 0, 1) * 100 + '%'; }
  if (S.boss) { H.hp.style.width = S.boss.hp / S.boss.max * 100 + '%'; H.he.forEach((e, i) => e.classList.toggle('no', i >= S.hearts)); }
}
function say3(t, sec, c) { big.innerHTML = `<b class="${c || ''}" style="animation-duration:${sec || 1}s">${t}</b>`; clearTimeout(say3.t); say3.t = setTimeout(() => big.innerHTML = '', (sec || 1) * 1000); }
function pop(x, y, z, t, c, i) { const p = S.racing && i != null ? V.inView(i, x, y, z) : V.toScreen(x, y, z); if (!p) return; if (p.q) { const Q = p.q, W2 = innerWidth, H2 = innerHeight; p.x = X.clamp(p.x, (Q[0] + Q[2] * .18) * W2, (Q[0] + Q[2] * .82) * W2); p.y = X.clamp(p.y, (Q[1] + Q[3] * .22) * H2, (Q[1] + Q[3] * .7) * H2); } if (!p.ok || popN > 14) return; const e = document.createElement('div'); e.className = 'pop ' + (c || ''); e.textContent = t; const w = innerWidth, h = innerHeight; e.style.transform = `translate(${M.round(X.clamp(p.x, w * .06, w * .94))}px,${M.round(X.clamp(p.y, h * .12, h * .8))}px) translate(-50%,-50%)`; fx.appendChild(e); popN++; setTimeout(() => { e.remove(); popN--; }, 950); }
const TR = { spin: 'Spin!', front: 'Front flip!', back: 'Backflip!', rollR: 'Barrel roll!', rollL: 'Barrel roll!' }, IT = { snow: 'Snowballs!', glove: 'Spring glove!', magnet: 'Magnet!', yeti: 'Yeti whistle!', bubble: 'Bubble!', giant: 'Giant burger!' };
function events() {
  const l = S.ev; S.ev = []; for (const e of l) {
    if (e.k === 'slope') { V.begin(S); mkHud(); continue; } V.event(e); SND.event(e); const r = e.r != null ? S.R[e.r] : null, d = r && S.dev[e.r];
    if (e.k === 'hit') { rumble(d, X.clamp(e.pow / 26, .25, 1), 130 + e.pow * 8); if (e.by >= 0) rumble(S.dev[e.by], .35, 80); } if (e.k === 'perfect') { pop(e.x, e.y + 2.6, e.z, 'Perfect!', 'g', e.r); } if (e.k === 'trick' && !r.bot) pop(r.x, r.y + 3, r.z, TR[e.t] + (e.n > 1 ? ' x' + e.n : ''), '', e.r); if (e.k === 'combo' && e.full && !r.bot) pop(r.x, r.y + 4, r.z, 'Star power!', 's', e.r); if (e.k === 'bail') pop(r.x, r.y + 3, r.z, 'Oops!', '', e.r); if (e.k === 'gift' && !r.bot) pop(r.x, r.y + 3.4, r.z, IT[e.item], 'g', e.r);
    if (e.k === 'special') { pop(r.x, r.y + 4, r.z, r.c.sp + '!', 's', e.r); } if (e.k === 'ko') { rumble(d, 1, 420); if (!S.boss && e.by >= 0) { const b = S.R[e.by]; pop(b.x, b.y + 4, b.z, '+1 star', 's'); } } if (e.k === 'pad') rumble(d, .5, 90); if (e.k === 'slam' || e.k === 'stomp') S.dev.forEach(q => rumble(q, .7, 260)); if (e.k === 'swallow') { pop(e.x, e.y + 3, e.z, 'Whoosh!', '', e.r); rumble(d, 1, 350); }
    if (e.k === 'count') { say3(e.n, .85); } if (e.k === 'go') say3(S.racing ? 'Ride!' : S.boss ? 'Bash him!' : 'Smash!', 1, 'gd'); if (e.k === 'siren') { say3('Avalanche coming!', 2.1, 'long'); SND.say('Avalanche!'); } if (e.k === 'cut') { say3('Ride for it!', 2, 'long gd'); setTimeout(() => { const w = $('wipe'); w.className = ''; void w.offsetWidth; w.className = 'on'; }, 1050); } if (e.k === 'crack' && !S.cr) { S.cr = 1; say3('The edge is breaking!', 1.8, 'long'); }
    if (e.k === 'dizzy') { say3('Bash his nose!', 2.1, 'long gd'); SND.say('Bash his nose!'); } if (e.k === 'bosswin') { say3('You did it!', 3, 'gd'); } if (e.k === 'bosslose') { say3('So close!', 3); } if (e.k === 'finish') { pop(r.x, r.y + 4, r.z, ORD[e.n - 1] + '!', 's', e.r); rumble(d, .8, 300); if (e.n === 1 && S.views.length < 2) say3(X.RIDERS[r.char].name + '!', 1.4, 'gd'); } if (e.k === 'drop') { S.dev.forEach(q => rumble(q, 1, 600)); say3(S.racing ? 'Avalanche surge!' : 'Grumble goes wild!', 1.9, 'long gd'); SND.say(S.racing ? 'Hold on!' : 'Star power for everyone!'); } if (e.k === 'atk' && !S.tip) { S.tip = 1; say3('Watch the red circle!', 1.8, 'long'); }
  }
}
SC.play = { in() { ui.innerHTML = ''; }, key(id, k) { if (k === 'start') { SND.fx('pick'); go('pause'); } } };
SC.pause = {
  acts: { play: () => { go('play'); SND.hold(false); }, again: () => { SND.duck(1); start(); }, quit: () => { quit(); go('mode'); }, music: e => { save.music = !save.music; SND.setMusic(save.music); keep(); e.textContent = SC.pause.mt(); }, voice: e => { save.voice = SND.on.voice = !save.voice; keep(); e.textContent = SC.mode.vt(); } }, mt: () => save.music ? 'Music: on' : 'Music: off',
  in() { SND.hold(true); SND.ride(0, 0); const c = [['play', 'Keep going', '#35c759', 'Keep going', IC.play], ['again', 'Start over', '#2f8bff', 'Start over', IC.again], ['quit', 'Menu', '#ff7a5c', 'Back to the menu', IC.home]]; ui.innerHTML = `<div class="dim"></div>` + ask(st.lost ? st.lost : 'Paused') + `<div class="cards p">${c.map((q, i) => `<button class="card solid" style="--i:${i};--c:${q[2]}" data-go="${q[0]}" data-say="${q[3]}"><span class="pic ic">${q[4]}</span><span class="nm" style="font-size:4rem">${q[1]}</span></button>`).join('')}</div><div class="rounds"><button class="round" data-go="music" data-say="Music">${this.mt()}</button><button class="round" data-go="voice" data-say="Reading out loud">${SC.mode.vt()}</button></div>` + foot([['a', 'Pick'], ['b', 'Keep going']]); st.lost = null; mouse(this.acts); pick(ui.querySelector('[data-go=play]'), 1); },
  key(id, k) { if (k === 'start') return this.acts.play(); nav(id, k, this.acts, this.acts.play); }
};
function quit() { S = null; hud.hidden = true; hud.innerHTML = ''; big.innerHTML = ''; fx.innerHTML = ''; popN = 0; SND.ride(0, 0); SND.duck(1); SND.music('menu'); }

/* ---------- the podium ---------- */
SC.over = {
  in() {
    const res = X.result(S), won = !S.boss || !S.lost, top = res[0], R = S.R.slice(), hum = R.some(r => !r.bot); SND.ride(0, 0); hud.hidden = true; big.innerHTML = ''; fx.innerHTML = ''; popN = 0;
    const rank = {}; if (S.boss) R.forEach(r => rank[r.i] = S.lost ? 3 : 0); else res.forEach((t, i) => t.riders.forEach(r => rank[r.i] = i));
    /* everybody gets a medal for something */
    const aw = {}, best = (k, f) => { const l = R.filter(r => !aw[r.i] && f(r) > 0).sort((a, b) => f(b) - f(a)); if (l[0]) aw[l[0].i] = k; };
    if (S.boss) best('Biggest basher', r => r.stars); else if (!S.teams) aw[top.riders[0].i] = 'Champion'; if (S.mode !== 'race') best('Most knockouts', r => r.kos); best('Trick star', r => r.tricks); best('Speedy', r => r.place === 1 ? 1 : 0); best('Never gives up', r => r.falls); best('Tough cookie', r => 4 - r.falls); R.forEach(r => aw[r.i] = aw[r.i] || 'Great sport');
    const title = S.boss ? (S.lost ? 'Grumble got away!' : 'Grumble is beaten!') : S.teams ? (top.team ? 'Blue team wins!' : 'Red team wins!') : X.RIDERS[top.riders[0].char].name + ' wins!';
    save.games++; if (S.boss && won) save.boss++; if (!S.boss && top.riders.some(r => !r.bot)) save.wins++; R.forEach(r => { if (!r.bot) { save.kos += r.kos; save.tricks += r.tricks; if (r.kos > save.best) save.best = r.kos; } }); const hatNew = save.hats < HATS.length ? HATS[save.hats++] : null; keep();
    this.R = R; V.stage(slots.map((q, i) => { const r = R.find(o => o.slot === i); return r ? { char: r.char, hat: r.hat, col: V.colOf(S, r), win: rank[r.i] === 0, sad: rank[r.i] > 2 && !!S.boss, up: S.boss ? 0 : [1.5, .8, .35, 0][rank[r.i]] } : undefined; }), 'win');
    ui.innerHTML = ask(title) + R.map((r, i) => `<div class="rs" data-i="${r.slot}" style="--i:${i}">${S.boss ? '' : `<div class="pts">${S.mode === 'race' ? ORD[r.place - 1] : STAR + r.stars}</div>`}<div class="pill">${aw[r.i]}</div></div>`).join('') + (hatNew ? `<div class="new"><img src="${pics.h[hatNew]}" alt="">New hat!</div>` : '') + `<div class="two"><button class="btn y" id="ag">${btn('a', lastDev())} Again!</button><button class="btn" id="ch">${btn('b', lastDev())} Change</button></div>`;
    $('ag').onclick = () => this.key('', 'a'); $('ch').onclick = () => this.key('', 'b'); SND.duck(.7); if (won) { SND.win(); SND.cheer(1); } setTimeout(() => { if (st.name !== 'over') return; SND.say(title); if (hatNew) { SND.fx('unlock'); SND.say('You won a new hat!', 1); } }, 900); tIn = performance.now() + 900; this.place();
  },
  place() { ui.querySelectorAll('.rs').forEach(e => { e.style.left = V.toScreen((e.dataset.i - 1.5) * 4.3, 0, 1.3).x + 'px'; }); },
  key(id, k) { if (k === 'a' || k === 'start') { SND.duck(1); SND.fx('pick'); start(); } if (k === 'b') { SND.fx('back'); quit(); go('mode'); } }
};

/* ---------- main loop ---------- */
let t0 = 0; const zero = { x: 0, z: 0, jump: 0, bash: 0, item: 0, spec: 0 };
function frame(t) {
  requestAnimationFrame(frame); const raw = M.min(.05, (t - t0) / 1000 || .016); if (t - t0 > 0) V.pace(t - t0); t0 = t; readPads();
  const inGame = S && (st.name === 'play' || st.name === 'pause' || st.name === 'wait') && !hud.hidden;
  if (!inGame) { V.stageFrame(raw); if (SC[st.name] && SC[st.name].place) SC[st.name].place(); return; }
  if (st.name === 'play') {
    S.R.forEach((r, i) => { if (r.bot) return; const d = dev[S.dev[i]]; if (!d || !d.on) { Object.assign(r.in, zero); r.lb = false; if (!S.warned) { S.warned = 1; st.lost = `Controller ${r.slot + 1} fell asleep`; go('pause'); SND.say('Press a button on controller ' + (r.slot + 1)); } return; } S.warned = 0; const s = d.s; r.in.x = s.x; r.in.z = s.z; r.in.jump = s.a ? 1 : 0; r.in.bash = s.x_ ? 1 : 0; r.in.item = s.b ? 1 : 0; r.in.spec = s.y ? 1 : 0; r.lb = S.racing && s.l && !r.done; });
    if (st.name !== 'play') return V.frame(0, 0); const dt = raw * (V.slow() > 0 ? .25 : 1), n = M.max(1, M.ceil(dt * 62)); S.clk = SND.clock(); for (let i = 0; i < n; i++) X.step(S, dt / n); events(); V.frame(dt, raw); tickHud();
    let v = 0; S.R.forEach(r => { if (r.gnd && r.out <= 0) v = M.max(v, M.hypot(r.vx, r.vz)); }); let near = 0; if (S.racing) S.R.forEach(r => { near = M.max(near, 1 - M.min(1, (S.av - r.z) / 30)); }); SND.ride(v, S.racing ? .3 + near * .7 : 0);
    if (S.phase === 'over') go('over');
  } else V.frame(0, 0);
}
document.addEventListener('visibilitychange', () => { if (document.hidden && st.name === 'play') go('pause'); });
function boot() {
  try { V.init($('c')); } catch (e) { $('load').innerHTML = '<b>Oh no</b><span>This computer can\'t show 3D games. Turn on graphics acceleration in the browser settings and try again.</span>'; return; }
  pics = V.photos(); go('title'); requestAnimationFrame(t => { t0 = t; frame(t); const l = $('load'); l.style.opacity = 0; setTimeout(() => l.remove(), 450); });
}
window.SS = { st, dev, slots: () => slots, sim: () => S, go, press, save };
(document.fonts && document.fonts.load ? Promise.race([document.fonts.load('40px Lilita'), new Promise(r => setTimeout(r, 1500))]) : Promise.resolve()).then(boot, boot);
})();
