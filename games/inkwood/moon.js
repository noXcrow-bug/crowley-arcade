'use strict';
/* Moonbridge: the side-scrolling adventure. Levels are in LEVELS; positions are in game pixels, ground is 640 or so. */
const LEVELS = [
  { id: 'gate', name: 'The Moon Gate', tune: 'moon', sky: ['#0b2f55', '#1c7a8c', '#f4d79a'], hill: ['#17566e', '#0f3f59', '#0a2c44'], top: '#35b58a', dirt: '#164a56', moon: '#fff2c4', kind: 'trees',
    ground: [[-400, 640, 1440], [1560, 640, 820], [2560, 640, 440], [3000, 372, 520], [3520, 640, 800], [4820, 640, 1440]], plats: [[1980, 500, 170]],
    blots: [[1750, 0], [2200, 0], [3180, 0], [3800, 0], [4060, 1], [4200, 0], [4570, 1]], lights: [900, 2300, 3640, 4900], pots: [1620, 2660, 4250], secrets: [[2065, 420, 0], [3260, 170, 1]],
    drops: [[1180, 540], [1300, 500], [1420, 540], [2010, 450], [2110, 450], [2870, 520], [2920, 440], [3100, 320], [3200, 320], [3300, 320], [4420, 540], [4540, 500], [4660, 540]],
    signs: [[300, 'Run with A and D or the arrow keys. Jump with W, up or space.'], [860, 'Too wide to jump! Draw a line across and run over it. Falling in costs a heart!'], [1640, 'Tap a blot with the pen to swing at it.'], [2640, 'A cliff! Draw a ramp, or draw a ^ to make a spring.'], [3560, 'Draw a fast zigzag over blots to call lightning!'], [4330, 'Big gap. A spiral makes a whirlwind that lifts you.']],
    boss: { x: 5330, rounds: 2, hp: 12 }, end: 6260 },
  { id: 'roofs', name: 'Lantern Rooftops', tune: 'moon', sky: ['#5a1f52', '#e2574c', '#ffc65c'], hill: ['#8d2f55', '#5e2350', '#3a1a42'], top: '#f0713f', dirt: '#472049', moon: '#fff0c9', kind: 'roofs',
    ground: [[-400, 640, 1250], [1050, 560, 420], [1760, 470, 400], [2580, 620, 500], [3420, 300, 420], [4180, 640, 760], [5380, 520, 400], [6200, 640, 1460]], plats: [[3180, 480, 120], [4480, 480, 160], [4700, 330, 160]],
    blots: [[1200, 0], [1900, 0], [2050, 1], [2700, 0], [2900, 0], [3600, 1], [4350, 0], [4620, 1], [5560, 0], [5660, 1], [1615, 1], [5160, 1]], stomps: [[2790, 2.6], [4860, 2.3]], lights: [700, 1950, 3000, 4260, 6280], pots: [1420, 2620, 4240, 5440], secrets: [[4780, 250, 2], [3630, 130, 3]],
    drops: [[930, 520], [1550, 420], [1640, 390], [1700, 420], [2260, 420], [2400, 430], [3220, 420], [3500, 240], [3600, 240], [3700, 240], [3980, 400], [4540, 420], [4760, 270], [5060, 540], [5200, 480], [5300, 460], [5950, 480]],
    signs: [[360, 'Draw a circle around yourself for a shield. Around a blot, it makes a bubble!'], [1660, 'Hold jump while falling. A sidekick with wings can carry you, but only for a moment.'], [2560, 'Watch out for giant erasers. Wait, then run!'], [3040, 'Very tall. Springs, ramps, whirlwinds: your choice.'], [5000, 'Hurt? Draw a heart.']],
    boss: { x: 6730, rounds: 3, hp: 14 }, end: 7660 },
  { id: 'sea', name: 'The Eraser Sea', tune: 'moon', sky: ['#232a63', '#5a63b8', '#f3b8cf'], hill: ['#7f86cf', '#5b62ad', '#3c4287'], top: '#ff8fb4', dirt: '#6a3c80', moon: '#ffffff', kind: 'crystals',
    ground: [[-400, 640, 1150], [1200, 640, 300], [1900, 520, 260], [2600, 400, 260], [3300, 640, 700], [4000, 300, 300], [4900, 640, 360], [5700, 560, 300], [6500, 640, 400], [7280, 640, 1460]], plats: [[3640, 470, 150], [5420, 440, 110], [6180, 400, 120]],
    blots: [[1330, 0], [1500, 1], [2030, 0], [2300, 1], [2720, 0], [3500, 0], [3700, 0], [3850, 1], [4190, 0], [4500, 1], [5050, 0], [5500, 1], [5850, 0], [6200, 1], [6650, 0], [6800, 0], [975, 1], [3080, 1], [7090, 1]], stomps: [[3480, 2.2], [3900, 2.5], [6720, 2]], lights: [620, 2020, 3380, 4960, 6560, 7350], pots: [1240, 1960, 2660, 3360, 4080, 4960, 5760, 6560], secrets: [[2730, 210, 4], [6235, 310, 5]],
    drops: [[840, 520], [960, 480], [1080, 520], [1600, 460], [1720, 420], [2280, 380], [2430, 330], [3000, 420], [3700, 410], [4440, 380], [4600, 420], [4750, 480], [5280, 460], [5460, 380], [6080, 380], [6230, 340], [7040, 520], [7140, 520]],
    signs: [[300, 'The last stretch! Everything here can be crossed with your pen.'], [3340, 'Ink pots fill your pen right up.'], [6900, 'The Smudge is waiting. Take a deep breath.']],
    boss: { x: 7810, rounds: 3, hp: 17 }, end: 8740 }
];
const SAY = { hit: ['BONK!', 'WHAP!', 'POW!', 'THWACK!', 'BAP!'], bounce: ['BOING!', 'BOYOING!', 'SPROING!'], spiky: ['SKRITCH!', 'YOWCH!', 'POKE!'], heavy: ['KA-WHOMP!', 'KRUNCH!', 'BADOOM!'], pop: ['POP!', 'SPLAT!', 'PLOP!'] };
const INKMAX = 1500, CARRY = .5, RIDE = .75; // CARRY: seconds of gliding per jump. RIDE: seconds one whirlwind lifts you.

function blobPath(g, x, y, r, t, wob = .08, sq = 1) {
  g.beginPath(); const n = 18; const P = i => { const a = i / n * TAU, q = r * (1 + wob * Math.sin(a * 3 + t * 3) + wob * .7 * Math.sin(a * 5 - t * 4.1)); return [x + Math.cos(a) * q / Math.sqrt(sq), y + Math.sin(a) * q * sq]; };
  let a = P(0), b = P(1); g.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); for (let i = 1; i <= n; i++) { a = P(i % n); b = P((i + 1) % n); g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } g.closePath();
}
/* scrolling scenery, painted once per level */
function scenery(L) {
  const out = [], rn = seeded(L.name.length * 77 + 5);
  L.hill.forEach((c, k) => {
    const w = 1600, t = layer(w, H, Math.min(R, 1.25)), g = t.g, base = 420 + k * 95; g.fillStyle = c; g.strokeStyle = 'rgba(12,10,40,.55)'; g.lineWidth = 3;
    const y0 = x => base + Math.sin(x / w * TAU) * 34 + Math.sin(x / w * TAU * 3 + k) * 16;
    g.beginPath(); g.moveTo(-10, H + 9); for (let x = -10; x <= w + 10; x += 16) g.lineTo(x, y0(x)); g.lineTo(w + 10, H + 9); g.fill(); g.stroke();
    const N = 9 + k * 3;
    for (let i = 0; i < N; i++) {
      const x = (i + .15 + rn() * .7) / N * w, s = (.55 + rn() * .6) * (.7 + k * .38), y = y0(x) + 12;
      for (const X of [x, x - w, x + w]) {
        if (X < -260 || X > w + 260) continue; g.save(); g.translate(X, y); g.scale(s, s); g.fillStyle = c; g.beginPath();
        if (L.kind === 'trees') { if (i % 3) { g.moveTo(-9, 0); g.lineTo(-6, -70); g.bezierCurveTo(-90, -60, -90, -150, -46, -160); g.bezierCurveTo(-50, -225, 50, -225, 46, -160); g.bezierCurveTo(90, -150, 90, -60, 6, -70); g.lineTo(9, 0); } else { g.moveTo(-8, 0); g.lineTo(-8, -30); g.lineTo(-62, -30); g.lineTo(-26, -90); g.lineTo(-46, -90); g.lineTo(-16, -146); g.lineTo(-30, -146); g.lineTo(0, -214); g.lineTo(30, -146); g.lineTo(16, -146); g.lineTo(46, -90); g.lineTo(26, -90); g.lineTo(62, -30); g.lineTo(8, -30); g.lineTo(8, 0); } }
        else if (L.kind === 'roofs') { const f = 1 + (i % 3); g.moveTo(-50, 20); for (let q = 0; q < f; q++) { const v = -q * 86, m = 1 - q * .16; g.lineTo(-50 * m, v - 52); g.quadraticCurveTo(-78 * m, v - 54, -96 * m, v - 68); g.quadraticCurveTo(-50 * m, v - 74, -42 * m, v - 98); } for (let q = f - 1; q >= 0; q--) { const v = -q * 86, m = 1 - q * .16; g.lineTo(42 * m, v - 98); g.quadraticCurveTo(50 * m, v - 74, 96 * m, v - 68); g.quadraticCurveTo(78 * m, v - 54, 50 * m, v - 52); } g.lineTo(50, 20); }
        else { for (const [q, h, a] of [[-34, 120, -.25], [0, 210, .04], [36, 140, .28]]) { g.moveTo(q - 20, 14); g.lineTo(q - 24 + a * h, -h * .8); g.lineTo(q + a * h * 1.2, -h); g.lineTo(q + 24 + a * h, -h * .78); g.lineTo(q + 20, 14); } }
        g.fill(); g.stroke();
        if (L.kind === 'roofs') { g.fillStyle = '#ffd86b'; for (let q = 0; q < 1 + (i % 3); q++) { g.fillRect(-24, -q * 86 - 38, 14, 22); g.fillRect(10, -q * 86 - 38, 14, 22); } }
        g.restore();
      }
    }
    if (k === 1) { g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .2; g.fillStyle = tonePattern(g, '#fff'); g.fillRect(0, 0, w, 640); g.restore(); }
    out.push(t);
  });
  return out;
}

const Moon = {
  async start(i) {
    this.i = i; const L = this.L = LEVELS[i]; if (!cast.hero) { toast('Waking up your characters…', 1500); await new Promise(r => setTimeout(r, 40)); await loadCast(); }
    this.bg = scenery(L); this.snaps = []; go(this);
  },
  enter() {
    const L = this.L; music(L.tune);
    this.h = { x: 120, y: 600, vx: 0, vy: 0, dir: 1, on: true, t: 0, hp: 5, inv: 0, atk: 0, coy: 0, buf: 0, dbl: true, shield: 0, sq: 1, safe: 120, glide: false, fl: CARRY, wall: true, cheer: 1.6, dead: 0 };
    this.pal = { x: 40, y: 480 }; this.cam = 0; this.ink = INKMAX; this.draws = []; this.fx = []; this.txt = []; this.cur = null; this.shake = 0; this.light = 0; this.col = 620; this.colTo = 900; this.got = 0; this.tm = 0; this.won = 0; this.hint = ''; this.flash = 0; this.slow = 1; this.firsts = {};
    this.lights = L.lights.map(x => ({ x, y: this.groundAt(x), on: false })); this.drops = L.drops.map(([x, y]) => ({ x, y, on: true })); this.pots = L.pots.map(x => ({ x, y: this.groundAt(x), on: true, t: 0 }));
    this.sec = L.secrets.map(([x, y, id]) => ({ x, y, id, on: !save.tricks.includes(TRICKS[id].brush) })); this.stomps = (L.stomps || []).map(([x, p]) => ({ x, p, y: 0, g: this.groundAt(x) }));
    this.blots = L.blots.map(([x, fly], k) => ({ x, x0: x, y: fly ? this.groundAt(x) - 170 : this.groundAt(x), y0: fly ? 0 : 1, fly, hp: 2, d: k % 2 ? 1 : -1, t: k, r: 26, on: true, hurt: 0, bub: 0, vx: 0, vy: 0 }));
    for (const b of this.blots) if (b.fly) { const G = this.groundAt(b.x); b.fy = (G > 900 ? 560 : G) - 160; b.y = b.fy; }
    this.boss = null; this.guests = guests.get().slice(0, 4).map((f, k) => ({ f, x: 700 + k * 900, y: 330, t: k * 2, cv: bakeFly(f, .42) }));
    this.hud(); this.pop('GO!', 640, 300, 90, '#ffd43a', 1.2);
  },
  exit() { music('title'); },
  resize() { this.bg = scenery(this.L); },
  hud() {
    const hold = (label, k, path) => { const b = el('button', { type: 'button', className: 'pad', title: label }); b.setAttribute('aria-label', label); b.append(icon(path)); b.addEventListener('pointerdown', e => { e.preventDefault(); wakeAudio(); keys[k] = true; if (k === 'Space') this.jumpKey(); }); for (const v of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(v, () => { keys[k] = false; }); return b; };
    const r = hold('Run right', 'KeyD', 'back'); r.firstChild.style.transform = 'scaleX(-1)'; const j = hold('Jump', 'Space', 'back'); j.firstChild.style.transform = 'rotate(90deg)';
    ui.append(el('div', { className: 'pads' + (save.left ? ' left' : '') }, hold('Run left', 'KeyA', 'back'), r, j), el('div', { className: 'corner' }, btn('Pause', () => this.pause(), 'small')));
  },
  pause() {
    if (this.paused) return; this.paused = true; const close = () => { box.remove(); this.paused = false; };
    const box = sheet('Paused', [el('p', {}, 'Line: platform. Zigzag: lightning. Circle: shield or bubble. Spiral: whirlwind. ^: spring. Heart: heal.')], [btn('Keep going', close, 'go'), btn('Start this level again', () => { close(); Moon.start(this.i); }), btn('Leave', () => { this.paused = false; go(MoonMap); })]); ui.append(box);
  },
  key(e) { if (e.code === 'Escape' || e.code === 'KeyP') { if (this.paused) { const b = $('#ui .sheet .go'); if (b) b.click(); } else this.pause(); return; } if (this.paused) return; if (/^(KeyW|ArrowUp|Space)$/.test(e.code)) this.jumpKey(); if (/^(KeyF|KeyX|Enter|KeyJ)$/.test(e.code)) this.swing(this.h.dir); },
  jumpKey() { this.h.buf = .13; },
  groundAt(x) { let y = 2000; for (const [gx, gy, w] of this.L.ground) if (x >= gx && x <= gx + w) y = Math.min(y, gy); return y; },
  /* highest thing to stand on at x between y0 and y1 */
  floor(x, y0, y1) {
    let best = null; const hit = (y, k, o) => { if (y >= y0 && y <= y1 && (!best || y < best.y)) best = { y, k, o }; };
    for (const [gx, gy, w] of this.L.ground) if (x > gx - 14 && x < gx + w + 14) hit(gy, 'g');
    for (const [px, py, w] of this.L.plats || []) if (x > px - 10 && x < px + w + 10) hit(py, 'g');
    for (const d of this.draws) if (d.kind === 'line') { const p = d.p; for (let i = 3; i < p.length; i += 3) { const a = p[i - 3], b = p[i]; if ((x >= a && x <= b) || (x >= b && x <= a)) hit(Math.abs(b - a) < .5 ? Math.min(p[i - 2], p[i + 1]) : lerp(p[i - 2], p[i + 1], (x - a) / (b - a)), 'ink', d); } }
    return best;
  },
  pop(t, x, y, s = 44, c = '#fff', life = .8) { this.txt.push({ t, x, y, s, c, life, l: life, r: rnd(-.16, .16) }); },
  splash(x, y, c, n = 14, v = 260) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), q = rnd(.3, 1) * v; this.fx.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 90, r: rnd(3, 10), c: Array.isArray(c) ? pick(c) : c, l: rnd(.35, .8), g: 700 }); } },
  snap(cap, x, y, z = 1.35) {              // keep a picture of a big moment for the manga page
    this.want = { cap, x, y, z };
  },
  takeSnap() {
    const { cap, x, y, z } = this.want; this.want = null; const w = W / z, h = w * .7, sx = clamp(x - this.cam - w / 2, 0, W - w), sy = clamp(y - h * .55, 0, H - h), c = document.createElement('canvas'); c.width = 760; c.height = 532; c.getContext('2d').drawImage(cv, sx * R, sy * R, w * R, h * R, 0, 0, 760, 532); this.snaps.push({ cap, c });
  },

  /* ---- drawing in the action ---- */
  down(p) { if (this.paused || this.won) return; this.t0 = clock; const face = this.boss && this.boss.st === 'dizzy'; this.cur = startStroke('pen', face ? pick(['#e8202a', '#2348d8', '#111']) : '#20184a', face ? 8 : 7, { x: p.x + this.cam, y: p.y, pr: p.pr }); this.cur.face = face; this.cur.len = 0; },
  move(p) {
    const c = this.cur; if (!c) return; const d = addPoint(c, { x: p.x + this.cam, y: p.y, pr: p.pr }, .62); c.len += d; scratch(d, p.pr);
    if (!c.face && c.len > this.ink) { this.dry = true; this.up(p); toast('Out of ink! It refills by itself, or grab an ink pot.', 1800); }
  },
  up(p) {
    const c = this.cur; if (!c) return; this.cur = null; scratch(0); const len = c.len; endStroke(c, this.dry ? null : { x: p.x + this.cam, y: p.y, pr: p.pr }); this.dry = false;
    if (c.face) return this.scribble(c, len); const what = len < 16 ? 'tap' : readMark(c.p);
    if (what === 'tap') { const wx = p.x + this.cam; return this.swing(wx < this.h.x ? -1 : 1); }
    this.ink = Math.max(0, this.ink - len); this.cast(what, c);
  },
  cast(what, c) {
    const pts = toPts(c.p), b = bounds(pts), h = this.h, d = { ...c, kind: what, t: 0, life: 15 }; let hits = 0;
    if (what === 'line') { d.w = 9; this.draws.push(d);
      /* a ramp that starts under your feet scoops you up */
      const u = this.floor(h.x, h.y - 230, h.y - 2), ends = [pts[0], pts[pts.length - 1]]; if (h.on && u && u.o === d && ends.some(e => Math.abs(e[1] - h.y) < 70 && Math.abs(e[0] - h.x) < 200)) { h.y = u.y; h.ramp = true; h.sq = 1.2; snd.jump(); } if (!this.firsts.ramp && b.w > 160) { this.firsts.ramp = 1; this.snapSoon = { t: .9, a: ['ZOOM!'] }; } return; }
    if (what === 'zig') {
      d.life = .5; d.c = '#ffd43a'; d.w = 12; snd.zap(); this.flash = .3; this.shake = 12; this.pop(pick(['ZAP!', 'KRAKOOM!', 'BZZZT!']), b.cx, b.y - 10, 72, '#ffd43a');
      const near = (x, y, r) => pts.some(q => hyp(q[0] - x, q[1] - y) < r); for (const e of this.blots) if (e.on && near(e.x, e.y - 24, 105)) { this.hurtBlot(e, 3, Math.sign(e.x - h.x) || 1); hits++; }
      if (this.boss && near(this.boss.x, this.boss.y - this.boss.r, this.boss.r + 60)) { this.hurtBoss(3); hits++; } for (const p of pts) if (Math.random() < .5) this.splash(p[0], p[1], ['#ffd43a', '#fff'], 1, 200); if (hits && !this.firsts.zap) { this.firsts.zap = 1; this.want = { cap: 'KRAKOOM!', x: b.cx, y: b.cy, z: 1.4 }; }
    } else if (what === 'circle') {
      d.life = .7; d.c = '#39c5c8'; const inC = (x, y) => hyp((x - b.cx) / (b.w / 2 + 14), (y - b.cy) / (b.h / 2 + 14)) < 1; for (const e of this.blots) if (e.on && inC(e.x, e.y - 22)) { e.bub = 2.2; e.hp = 0; hits++; this.pop('BLOOP!', e.x, e.y - 90, 44, '#bff6ff'); }
      if (inC(h.x, h.y - 50) || (!hits && hyp(b.cx - h.x, b.cy - h.y + 50) < 240)) { h.shield = 9; snd.shield(); this.pop('SHIELD!', h.x, h.y - 150, 46, '#7ff0f2'); } else snd.pop();
    } else if (what === 'spiral') { d.life = 5.5; d.c = '#bff6ff'; d.cx = b.cx; d.cy = b.cy; d.r = Math.max(100, Math.max(b.w, b.h) * .62); snd.wind(); this.pop('WHOOSH!', b.cx, b.y - 20, 56, '#bff6ff'); }
    else if (what === 'caret') { d.life = 15; const f = this.floor(b.cx, b.y, H + 50); d.cx = b.cx; d.cy = f ? f.y : b.y + b.h; snd.boing(); this.splash(d.cx, d.cy, '#ff6b57', 6, 160); this.pop('SPRING!', d.cx, d.cy - 90, 40, '#ff9f7f'); }
    else if (what === 'heart') { d.life = 1.2; d.c = '#ff5d8a'; h.hp = Math.min(5, h.hp + (this.boss ? 1 : 2)); snd.heal(); this.pop('AWW!', b.cx, b.y - 12, 52, '#ff9fc0'); this.splash(h.x, h.y - 60, ['#ff5d8a', '#ffb3c7'], 16, 220); }
    this.draws.push(d);
  },
  swing(dir) {
    const h = this.h; if (h.atk > 0 || this.won || h.dead) return; h.atk = .3; h.dir = dir; snd.swing(); const s = cast.stats || { reach: .6, heft: .3 }, reach = 74 + s.reach * 150, dmg = 1 + (s.heft > .3) + (s.heft > .68), say = s.heft > .68 ? SAY.heavy : s.bounce ? SAY.bounce : s.spiky ? SAY.spiky : SAY.hit;
    setTimeout(() => {
      if (scene !== this) return; let hit = null; for (const e of this.blots) { if (!e.on || e.bub) continue; const dx = (e.x - h.x) * dir, dy = e.y - 24 - (h.y - 55); if (dx > -34 && dx < reach + e.r && Math.abs(dy) < 96 + s.reach * 26) { this.hurtBlot(e, dmg, dir * (s.bounce ? 2.3 : 1)); hit = e; } }
      const B = this.boss; if (B && B.st !== 'gone') { const dx = (B.x - h.x) * dir; if (dx > -B.r * .5 && dx < reach + B.r * .95 && h.y > B.y - B.r * 2.4) { if (this.hurtBoss(dmg)) hit = { x: B.x - dir * B.r * .7, y: B.y - B.r }; if (s.bounce) h.vx = -dir * 260; } }
      for (const q of B ? B.shots : []) if (q.on && Math.abs(q.x - h.x - dir * 50) < reach && Math.abs(q.y - h.y + 50) < 110) { q.vx = dir * 620; q.vy = -260; q.mine = true; hit = q; }
      if (hit) { s.bounce ? snd.bonk() : snd.hit(); this.shake = 5 + s.heft * 9; this.pop(pick(say), hit.x, hit.y - 70, 46 + s.heft * 24, '#ffd43a'); this.stop = .05 + s.heft * .05; if (!this.firsts.hit) { this.firsts.hit = 1; this.want = { cap: pick(say), x: h.x + dir * 60, y: h.y - 50, z: 1.7 }; } }
    }, 90);
  },
  hurtBlot(e, d, k) { e.hp -= d; e.hurt = .25; e.vx = 420 * k; e.vy = -260; if (e.hp <= 0) this.popBlot(e); },
  popBlot(e) { e.on = false; snd.pop(); this.splash(e.x, e.y - 20, ['#ff6b57', '#ffd43a', '#39c5c8', '#8a56d8', '#7ccb4a'], 22, 380); this.pop(pick(SAY.pop), e.x, e.y - 60, 40, '#fff'); this.got++; save.drops++; },
  harm(dir) {
    const h = this.h; if (h.inv > 0 || this.won || h.dead) return; if (h.shield > 0) { h.shield = 0; h.inv = 1; snd.shield(); this.pop('PING!', h.x, h.y - 130, 48, '#7ff0f2'); return; }
    h.hp--; h.inv = 1.5; h.vx = dir * 380; h.vy = -380; h.on = false; h.ouch = .4; snd.hurt(); this.shake = 8; this.pop('OW!', h.x, h.y - 130, 48, '#ff9f9f'); if (h.hp <= 0) this.faint();
  },
  faint() { const h = this.h; h.dead = 1.3; this.pop('PHEW…', h.x, h.y - 170, 60, '#fff', 1.2); },
  back() { const h = this.h, l = this.lights.filter(q => q.on).pop(); h.x = l ? l.x : 120; h.y = this.groundAt(h.x) - 60; h.vx = h.vy = 0; h.hp = 5; h.dead = 0; h.inv = 2; this.ink = INKMAX; if (this.boss && this.boss.st !== 'gone') { this.boss.x = this.L.boss.x + 260; this.boss.st = 'wait'; this.boss.t = 0; this.boss.n = 0; this.boss.hp = this.boss.max; this.boss.shots = []; } },

  /* ---- the Smudge ---- */
  makeBoss() { const L = this.L, b = L.boss; music('boss'); snd.slam(); this.shake = 20; this.boss = { x: b.x + 330, y: 640, vx: 0, vy: -700, r: 128, r0: 128, hp: b.hp, max: b.hp, round: 0, rounds: b.rounds, st: 'wait', t: 0, n: 0, shots: [], art: [], sq: 1, flash: 0 }; this.pop('THE SMUDGE', b.x, 220, 84, '#ff9fb8', 1.8); },
  hurtBoss(d) { const b = this.boss; if (!/hop|wait|throw|tired/.test(b.st) || b.flash > .12) return false; if (b.st !== 'tired') d = d > 2 ? 1.5 : 1; /* full hits only land while it is puffed out */ b.hp -= d; b.flash = .22; b.sq = .8; this.splash(b.x, b.y - b.r, ['#8b8fa3', '#ff9fb8'], 10); if (b.hp <= 0) { b.st = 'dizzy'; b.t = 0; b.doodle = 0; b.shots = []; b.vx = 0; snd.oops(); toast('It’s dizzy! Quick, draw something silly on its face!', 3500); this.pop('DIZZY!', b.x, b.y - b.r * 2.3, 60, '#ffd43a', 1.2); } return true; },
  scribble(c, len) {
    const b = this.boss; if (!b) return; const k = b.r / b.r0, p = c.p.slice(); for (let i = 0; i < p.length; i += 3) { p[i] = (p[i] - b.x) / k; p[i + 1] = (p[i + 1] - (b.y - b.r)) / k; } const on = toPts(p).filter(q => hyp(q[0], q[1]) < b.r0 * 1.35).length; if (!on || len < 6) return;
    b.art.push({ k: 'pen', c: c.c, w: 8, p }); b.doodle += len; if (Math.random() < .5) this.pop(pick(['HEY!', 'NO!', 'STOP THAT!', 'TICKLES!']), b.x + rnd(-90, 90), b.y - b.r * 2.2, 36, '#ffb3c7'); snd.giggle();
  },
  tire() { const b = this.boss; b.st = 'tired'; b.t = 0; b.n = 0; this.pop('PUFFED OUT!', b.x, b.y - b.r * 2.3, 46, '#7ff0f2', 1.1); if (!this.firsts.tired) { this.firsts.tired = 1; toast('It’s puffed out! Hit it now, every bonk counts for more!', 2600); } },
  squash() { const b = this.boss; this.draws = this.draws.filter(d => { if (d.kind === 'line' && toPts(d.p).some(p => Math.abs(p[0] - b.x) < b.r + 30 && p[1] > b.y - b.r * 2)) { this.splash(d.p[0], d.p[1], '#20184a', 6); return false; } return true; }); },
  /* hop x3 > throw > (from round 2) roll across the room > puffed out. Each round and each level is quicker. */
  bossStep(dt) {
    const b = this.boss, h = this.h, G = 640; if (!b) return; b.t += dt; b.flash = Math.max(0, b.flash - dt); b.sq = lerp(b.sq, 1, dt * 9); b.vy += 1900 * dt; b.y += b.vy * dt; b.x += b.vx * dt;
    const lo = this.L.boss.x - 520 + b.r * .75, hi = this.L.boss.x + 590 - b.r * .75, lv = this.i, R2 = b.round; /* no safe corners */ b.x = clamp(b.x, lo, hi); let landed = false;
    if (b.y >= G) { if (b.vy > 300) { landed = true; b.sq = .66; snd.slam(); this.shake = 16; this.splash(b.x - b.r * .8, G, '#cfd3e2', 7, 260); this.splash(b.x + b.r * .8, G, '#cfd3e2', 7, 260); } b.y = G; b.vy = 0; b.vx = 0; }
    const touch = Math.abs(h.x - b.x) < b.r * .82 + 14 && h.y > b.y - b.r * (b.st === 'roll' ? 1.25 : 1.75) && h.y - 90 < b.y;
    if (b.st === 'wait' && b.t > 1.1) { b.st = 'hop'; b.t = .6; b.n = 0; }
    else if (b.st === 'hop') {
      if (landed) { b.n++; b.t = 0; for (const s of [-1, 1]) b.shots.push({ x: b.x + s * b.r, y: G, vx: s * (350 + R2 * 30 + lv * 15), vy: 0, wave: true, l: 1.05, on: true }); this.squash(); }
      if (b.n >= 3) { b.st = 'throw'; b.t = 0; b.n = 0; } else if (b.y >= G && b.t > .62 - R2 * .1 - lv * .04) { b.vy = -820; b.vx = clamp((h.x + h.vx * .35 - b.x) * 1.1, -470, 470); b.sq = 1.3; b.t = 0; snd.jump(); }
    } else if (b.st === 'throw') { if (b.t > .58 - R2 * .06) { b.t = 0; b.n++; const d = Math.sign(h.x - b.x) || -1; const to = h.x + h.vx * .5 - b.x; for (const k of lv && R2 ? [.9, .5] : [.9]) b.shots.push({ x: b.x + d * 60, y: b.y - b.r * 1.5, vx: to * k, vy: -560, on: true, a: 0 }); snd.swing(); if (b.n > 2 + R2) { if (R2) { b.st = 'wind'; b.t = 0; b.n = 0; b.dir = d; this.pop('RRRRR…', b.x, b.y - b.r * 2.3, 50, '#ff9fb8', .8); } else this.tire(); } } }
    else if (b.st === 'wind') { b.sq = .74 + Math.sin(b.t * 50) * .04; b.dir = Math.sign(h.x - b.x) || b.dir; if (b.t > .75) { b.st = 'roll'; b.t = 0; b.a = 0; snd.jump(); } }
    else if (b.st === 'roll') { b.vx = b.dir * (470 + lv * 35); b.a = (b.a || 0) + b.vx * dt / b.r; this.squash(); if ((b.dir < 0 ? b.x <= lo + 1 : b.x >= hi - 1) || b.t > 3) { b.vx = 0; snd.slam(); this.shake = 18; this.tire(); } }
    else if (b.st === 'tired' && b.t > 1.7 - lv * .1) { b.st = 'hop'; b.t = 0; b.n = 0; }
    else if (b.st === 'dizzy') { if ((b.doodle > 620 && !this.cur) || (b.t > 9 && b.doodle > 40 && !this.cur) || b.t > 16) { b.st = 'shy'; b.t = 0; this.want = { cap: ['HA HA HA!', 'NOT MY FACE!', 'SO RUDE!'][b.round % 3], x: b.x, y: b.y - b.r, z: 1.9 }; snd.giggle(); } }
    else if (b.st === 'shy') { b.r = lerp(b.r0 * Math.pow(.74, b.round), b.r0 * Math.pow(.74, b.round + 1), clamp(b.t / 1.1, 0, 1)); if (b.t > 1.5) { b.round++; if (b.round >= b.rounds) { b.st = 'gone'; b.t = 0; this.win(); } else { b.hp = b.max; b.st = 'hop'; b.t = 0; b.n = 0; this.pop('GRRR!', b.x, b.y - b.r * 2.3, 60, '#ff9fb8'); } } }
    if (touch && /hop|throw|wait|wind|roll/.test(b.st)) this.harm(Math.sign(h.x - b.x) || -1);
    for (const s of b.shots) {
      if (!s.on) continue; s.x += s.vx * dt; if (s.wave) { s.l -= dt; if (s.l <= 0) s.on = false; if (Math.abs(s.x - h.x) < 26 && h.y > G - 34) this.harm(Math.sign(s.vx)); continue; }
      s.vy += 1100 * dt; s.y += s.vy * dt; s.a += dt * 9; if (s.mine) { if (hyp(s.x - b.x, s.y - b.y + b.r) < b.r + 20) { s.on = false; b.flash = 0; this.hurtBoss(3); this.pop('RETURN!', s.x, s.y - 40, 50, '#ffd43a'); snd.bonk(); } } else if (hyp(s.x - h.x, s.y - h.y + 50) < 52) { s.on = false; this.harm(Math.sign(s.vx) || 1); }
      if (s.y > G - 10) { s.on = false; this.splash(s.x, G - 8, '#ffb3c7', 8, 200); }
    } b.shots = b.shots.filter(s => s.on);
  },
  win() { const b = this.boss; this.won = .01; this.splash(b.x, b.y - 40, ['#ff6b57', '#ffd43a', '#39c5c8', '#8a56d8', '#7ccb4a', '#fff'], 70, 620); this.pop('SPLOOSH!', b.x, b.y - 150, 110, '#ffd43a', 1.6); music('moon'); snd.win(); this.colTo = this.L.end + 800; this.h.inv = 9; },
  async finish() {
    const L = this.L; save.done[L.id] = (save.done[L.id] || 0) + 1; save.lv = Math.max(save.lv, Math.min(LEVELS.length - 1, this.i + 1)); keep(); const s = this.snaps; await Studio.story(s, L.name);
  },

  update(dt) {
    if (this.paused) return; if (this.stop > 0) { this.stop -= dt; return; } const real = dt;
    const inked = this.cur && !this.cur.face && this.cur.len > 12; this.slow = lerp(this.slow, inked ? .1 : 1, Math.min(1, real * 16)); dt *= this.slow; this.tm += dt;
    const h = this.h, s = cast.can || {}, L = this.L, K = keys; h.t += dt; for (const k of ['inv', 'shield', 'cheer', 'ouch']) h[k] = Math.max(0, (h[k] || 0) - dt); h.atk = Math.max(0, h.atk - dt); h.coy -= dt; h.buf -= dt; h.sq = lerp(h.sq, 1, dt * 12); this.shake = Math.max(0, this.shake - real * 40); this.flash = Math.max(0, this.flash - real);
    if (h.dead) { h.dead -= dt; if (h.dead <= 0) this.back(); }
    const dir = this.won || h.dead ? 0 : (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0), jumping = K.KeyW || K.ArrowUp || K.Space;
    if (!h.ouch) { h.vx = lerp(h.vx, dir * 345, Math.min(1, dt * (h.on ? 13 : 7))); if (dir && h.atk <= 0) h.dir = dir; }
    h.vy += (h.vy > 0 ? 2200 : 1850) * dt; if (h.vy < -260 && !jumping && !h.flung) h.vy += 2600 * dt; if (h.vy >= 0) h.flung = false;
    h.glide = s.wings && jumping && h.vy > 120 && !h.on && h.fl > 0; if (h.glide) { h.vy = Math.min(h.vy, 150); h.fl -= dt; if (h.fl <= 0) this.pop('TOO HEAVY!', h.x, h.y - 170, 32, '#fff'); } h.vy = Math.min(h.vy, 1000);
    for (const d of this.draws) if (d.kind === 'spiral' && Math.abs(h.x - d.cx) < d.r * .85 && h.y > d.cy - d.r * 1.8 && h.y - 90 < d.cy + d.r * 1.9 && (d.ride = (d.ride || 0) + dt) < RIDE) { h.vy = lerp(h.vy, -520, Math.min(1, dt * 9)); h.flung = true; h.on = false; if (d.ride + dt >= RIDE) d.life = Math.min(d.life, d.t + .5); }
    if (h.buf > 0 && !h.dead && !this.won) { if (h.on || h.coy > 0) { h.vy = -790; h.on = false; h.coy = 0; h.buf = 0; h.sq = 1.25; snd.jump(); } else if (s.bounce && h.dbl && h.fl > CARRY / 2 && h.vy < 380) { h.vy = -600; h.dbl = false; h.fl = 0; h.buf = 0; h.sq = 1.3; this.pal.x = h.x; this.pal.y = h.y + 26; this.pal.sq = .5; snd.boing(); this.pop('BOING!', h.x, h.y + 30, 34, '#fff'); } }
    const ox = h.x, oy = h.y; h.x += h.vx * dt; for (const [gx, gy, w] of L.ground) if (h.y > gy + 24 && h.x > gx - 20 && h.x < gx + w + 20 && !(h.ramp && (h.x < gx + 50 || h.x > gx + w - 50))) { if (h.y - gy < 50 && dir && h.vy > -420) { h.y = gy; h.vy = 0; h.on = true; h.x = clamp(h.x, gx + 4, gx + w - 4); continue; } /* close enough: climb over the edge */ h.x = ox <= gx + w / 2 ? gx - 20 : gx + w + 20; h.vx = 0; if (cast.stats && cast.stats.spiky && h.vy > 60 && dir && h.wall) { h.wall = false; h.vy = 60; h.coy = .1; } }
    h.x = clamp(h.x, 20, L.end); if (this.boss && !this.won) h.x = clamp(h.x, L.boss.x - 520, L.boss.x + 590);
    h.y += h.vy * dt; const step = Math.abs(h.x - ox) * 3.6 + 9;
    if (h.vy >= 0) { const f = this.floor(h.x, oy - step, h.y + (h.on ? step + 8 : 0)); if (f) { if (!h.on) { h.sq = .78; if (h.vy > 300) snd.land(); } h.y = f.y; h.vy = 0; h.on = true; h.dbl = h.wall = true; h.fl = CARRY; h.coy = .1; h.ramp = f.k === 'ink'; if (f.k === 'g' && !h.dead) { const G = L.ground.find(q => h.x > q[0] + 50 && h.x < q[0] + q[2] - 50); if (G) h.safe = h.x; } } else h.on = h.ramp = false; } else h.on = h.ramp = false;
    for (const d of this.draws) if (d.kind === 'caret' && h.vy >= 0 && Math.abs(h.x - d.cx) < 46 && h.y > d.cy - 40 && h.y < d.cy + 14) { h.vy = -1240; h.on = false; h.flung = true; h.sq = 1.45; d.boing = .3; snd.boing(); this.pop('BOING!', h.x, h.y - 40, 50, '#ff9f7f'); }
    if (h.y > H + 170) { h.x = h.safe; h.y = this.groundAt(h.safe) - 120; h.vx = h.vy = 0; h.inv = 1; snd.oops(); this.pop('WHOOPS!', h.x, h.y - 60, 50, '#fff'); if (!h.dead && !this.won && --h.hp <= 0) this.faint(); this.ink = Math.max(this.ink, INKMAX * .7); }
    /* ink, drawings */
    if (!this.cur) this.ink = Math.min(INKMAX, this.ink + real * (h.on ? 190 : 90)); for (const d of this.draws) { d.t += dt; d.boing = Math.max(0, (d.boing || 0) - dt); } this.draws = this.draws.filter(d => d.t < d.life);
    /* sidekick floats behind */
    const P = this.pal; P.x = lerp(P.x, h.glide ? h.x : h.x - h.dir * 62, Math.min(1, dt * (h.glide ? 14 : 4.5))); P.y = lerp(P.y, h.glide ? h.y - 112 : h.y - 78 + Math.sin(this.tm * 3) * 9, Math.min(1, dt * (h.glide ? 14 : 5))); P.sq = lerp(P.sq || 1, 1, dt * 9);
    /* things to collect */
    for (const d of this.drops) if (d.on) { const q = hyp(d.x - h.x, d.y - h.y + 55); if (s.ears && q < 210) { d.x = lerp(d.x, h.x, dt * 5); d.y = lerp(d.y, h.y - 55, dt * 5); } if (q < 54) { d.on = false; this.got++; save.drops++; this.ink = Math.min(INKMAX, this.ink + 160); snd.drop(); this.splash(d.x, d.y, '#7ff0f2', 5, 150); } }
    for (const p of this.pots) { if (p.on && Math.abs(p.x - h.x) < 44 && Math.abs(p.y - h.y) < 70 && this.ink < INKMAX - 60) { p.on = false; p.t = 8; this.ink = INKMAX; snd.heal(); this.pop('GLUG!', p.x, p.y - 90, 44, '#7ff0f2'); } if (!p.on && (p.t -= dt) < 0) p.on = true; }
    for (const q of this.sec) if (q.on && hyp(q.x - h.x, q.y - h.y + 50) < 64) { q.on = false; const T = TRICKS[q.id]; save.tricks.push(T.brush); keep(); snd.win(); this.pop('NEW BRUSH!', h.x, h.y - 180, 58, '#ffd43a', 1.8); toast(`Trick scroll: ${T.name}. You unlocked the ${BRUSHES[T.brush]} brush!`, 4200); }
    for (const l of this.lights) if (!l.on && h.x > l.x - 20) { l.on = true; h.hp = Math.min(5, h.hp + 1); snd.good(); this.splash(l.x, l.y - 110, ['#ffd43a', '#fff2c4'], 18); const n = this.lights[this.lights.indexOf(l) + 1]; this.colTo = n ? n.x + 180 : L.end - 300; }
    this.col = lerp(this.col, this.colTo, Math.min(1, dt * 1.6)); this.hint = ''; for (const [x, t] of L.signs) if (Math.abs(h.x - x) < 210) this.hint = pen.touch && x === 300 ? 'Use the round buttons to run and jump.' : t;
    /* blots */
    for (const e of this.blots) {
      if (!e.on || Math.abs(e.x - h.x) > 1100) continue; e.t += dt; e.hurt = Math.max(0, e.hurt - dt); if (e.bub) { e.bub -= dt; e.y -= 120 * dt; e.x += Math.sin(e.t * 3) * .7; if (e.bub <= 0) this.popBlot(e); continue; }
      let wind = null; for (const d of this.draws) if (d.kind === 'spiral' && hyp(e.x - d.cx, e.y - 20 - d.cy) < d.r * 1.5) wind = d; if (wind) { e.x = lerp(e.x, wind.cx + Math.cos(e.t * 9) * 60, dt * 6); e.y = lerp(e.y, wind.cy + Math.sin(e.t * 9) * 50, dt * 6); e.wind = (e.wind || 0) + dt; if (e.wind > .9) this.popBlot(e); continue; }
      e.x += e.vx * dt; e.vx = lerp(e.vx, 0, dt * 5);
      if (e.fly) { e.x += Math.cos(e.t * .9) * 60 * dt; e.y = lerp(e.y, e.fy + Math.sin(e.t * 2) * 34, dt * 4); } else { if (e.vx > 40 || e.vx < -40) { e.vy += 1600 * dt; e.y += e.vy * dt; } else { const n = e.x + e.d * 62 * dt; if (Math.abs(n - e.x0) > 110 || this.groundAt(n + e.d * 26) > this.groundAt(e.x0) + 5) e.d *= -1; else e.x = n; } const G = this.groundAt(e.x); if (e.y > G || (Math.abs(e.vx) < 40 && G < 900)) { e.y = G; e.vy = 0; } if (e.y > H + 90) this.popBlot(e); }
      if (hyp(e.x - h.x, e.y - 24 - (h.y - 46)) < 50 && !e.hurt) { if (h.vy > 220 && h.y < e.y - 22) { h.vy = -640; h.flung = true; this.hurtBlot(e, 2, 0); snd.boing(); } else this.harm(Math.sign(h.x - e.x) || 1); }
    }
    for (const q of this.stomps) { const f = (this.tm % q.p) / q.p; const o = q.y; q.y = f < .55 ? lerp(330, 380, Math.sin(f * 40) * .5 + .5) * (f < .4 ? .82 : 1) : f < .63 ? lerp(330, 0, (f - .55) / .08) : f < .75 ? 0 : lerp(0, 300, (f - .75) / .25); if (o > 5 && q.y <= 5 && Math.abs(q.x - h.x) < 700) { snd.slam(); this.shake = Math.max(this.shake, 8); this.splash(q.x, q.g, '#ffb3c7', 8, 220); } if (Math.abs(q.x - h.x) < 62 && h.y - 100 < q.g - q.y && h.y > q.g - q.y - 40 && f > .53 && f < .75) this.harm(Math.sign(h.x - q.x) || -1); }
    if (!this.boss && h.x > L.boss.x - 330) this.makeBoss(); this.bossStep(dt);
    for (const g of this.guests) { g.t += dt; g.x += Math.cos(g.t * .4) * 42 * dt; g.y = 330 + Math.sin(g.t * 1.1) * 70; }
    for (const f of this.fx) { f.l -= dt; f.vy += f.g * dt; f.x += f.vx * dt; f.y += f.vy * dt; } this.fx = this.fx.filter(f => f.l > 0); for (const t of this.txt) { t.l -= real; t.y -= 26 * real; } this.txt = this.txt.filter(t => t.l > 0);
    if (this.snapSoon && (this.snapSoon.t -= dt) < 0 && !this.cur) { this.want = { cap: this.snapSoon.a[0], x: h.x, y: h.y - 40, z: 1.45 }; this.snapSoon = null; }
    if (this.won) { this.won += real; h.cheer = 1; if (this.won > 1.3 && !this.firsts.win) { this.firsts.win = 1; this.want = { cap: 'WE DID IT!', x: h.x, y: h.y - 70, z: 2 }; } if (this.won > 4 && !this.done) { this.done = 1; this.finish().finally(() => this.done = 0); } }
    const cx = this.boss && !this.won ? L.boss.x - 580 : h.x - 520 + h.dir * 70; if (!this.cur) this.cam = lerp(this.cam, clamp(cx, 0, L.end - W), Math.min(1, real * (this.boss ? 3 : 5))); // the view holds still while drawing
  },

  draw(g) {
    const L = this.L, h = this.h, sx = this.shake ? rnd(-1, 1) * this.shake * .5 : 0, sy = this.shake ? rnd(-1, 1) * this.shake * .5 : 0, C = this.cam, T = this.tm;
    let q = g.createLinearGradient(0, 0, 0, 640); L.sky.forEach((c, i) => q.addColorStop(i / 2, c)); g.fillStyle = q; g.fillRect(0, 0, W, H);
    g.fillStyle = L.moon; g.globalAlpha = .16; g.beginPath(); g.arc(930, 215, 190, 0, TAU); g.fill(); g.globalAlpha = 1; g.beginPath(); g.arc(930, 215, 132, 0, TAU); g.fill(); g.fillStyle = 'rgba(180,140,90,.2)'; for (const [a, b, r] of [[-46, -30, 26], [30, 40, 36], [52, -48, 15], [-30, 58, 14]]) { g.beginPath(); g.arc(930 + a, 215 + b, r, 0, TAU); g.fill(); }
    g.fillStyle = '#fff'; for (let i = 0; i < 40; i++) { const x = (i * 197.3 + 40) % 1280, y = (i * 89.7) % 330, r = 1 + (i % 3) * .7; g.globalAlpha = .35 + .4 * Math.sin(T * 2 + i); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } g.globalAlpha = 1;
    this.bg.forEach((b, k) => { const o = -(C * (.12 + k * .16)) % 1600; for (let x = o; x < W; x += 1600) if (x > -1600) g.drawImage(b, x, 0, 1600, H); });
    q = g.createLinearGradient(0, 520, 0, H); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(255,255,255,.85)'); g.fillStyle = q; g.fillRect(0, 520, W, 280); // the bottom of every gap is blank paper
    g.save(); g.translate(-C + sx, sy); const vis = (x, w = 0) => x + w > C - 160 && x < C + W + 160;
    for (const [x, y, w] of L.ground) if (vis(x, w)) this.land(g, x, y, w, L);
    for (const [x, y, w] of L.plats || []) if (vis(x, w)) { g.fillStyle = L.dirt; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.quadraticCurveTo(x + w - 8, y + 34, x + w / 2, y + 40); g.quadraticCurveTo(x + 8, y + 34, x, y); g.fill(); g.stroke(); g.fillStyle = L.top; g.fillRect(x - 4, y - 3, w + 8, 14); g.strokeRect(x - 4, y - 3, w + 8, 14); }
    for (const [x] of L.signs) if (vis(x)) { const y = this.groundAt(x); g.fillStyle = '#c98c5c'; g.strokeStyle = INK; g.lineWidth = 4; g.fillRect(x - 5, y - 46, 10, 46); g.strokeRect(x - 5, y - 46, 10, 46); g.fillRect(x - 32, y - 88, 64, 44); g.strokeRect(x - 32, y - 88, 64, 44); words(g, '!', x, y - 65, 28); }
    for (const l of this.lights) if (vis(l.x)) this.lamp(g, l, T);
    for (const p of this.pots) if (vis(p.x)) { g.save(); g.translate(p.x, p.y); g.globalAlpha = p.on ? 1 : .35; g.fillStyle = '#2f6fdb'; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(-15, -44); g.lineTo(15, -44); g.lineTo(15, -36); g.quadraticCurveTo(34, -30, 28, 0); g.lineTo(-28, 0); g.quadraticCurveTo(-34, -30, -15, -36); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#7ff0f2'; g.fillRect(-15, -20 + Math.sin(T * 3) * 2, 22, 5); g.restore(); }
    /* the parts of the world that are still rubbed out */
    const e = this.col - C; if (e < W) { g.restore(); g.save(); const f = g.createLinearGradient(e - 130, 0, e + 130, 0); f.addColorStop(0, 'rgba(128,128,128,0)'); f.addColorStop(1, 'rgba(128,128,128,1)'); g.globalCompositeOperation = 'saturation'; g.fillStyle = f; g.fillRect(Math.max(0, e - 130), 0, W, H); g.globalCompositeOperation = 'source-over'; const f2 = g.createLinearGradient(e - 130, 0, e + 130, 0); f2.addColorStop(0, 'rgba(255,255,255,0)'); f2.addColorStop(1, 'rgba(255,255,255,.52)'); g.fillStyle = f2; g.fillRect(Math.max(0, e - 130), 0, W, H); g.restore(); g.save(); g.translate(-C + sx, sy); }
    for (const f of this.guests) if (vis(f.x)) { const k = Math.abs(Math.sin(f.t * 7)) * .75 + .25; g.save(); g.translate(f.x, f.y); g.rotate(.2); g.scale(k, 1); g.drawImage(f.cv, -110, -110, 220, 220); g.restore(); }
    for (const d of this.drops) if (d.on && vis(d.x)) { const y = d.y + Math.sin(T * 3 + d.x) * 5; g.fillStyle = '#39d6e8'; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(d.x, y - 18); g.bezierCurveTo(d.x + 4, y - 6, d.x + 13, y, d.x + 11, y + 7); g.arc(d.x, y + 6, 11, .1, Math.PI - .1); g.bezierCurveTo(d.x - 13, y, d.x - 4, y - 6, d.x, y - 18); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(d.x - 4, y + 4, 3, 0, TAU); g.fill(); }
    for (const s of this.sec) if (s.on && vis(s.x)) { g.save(); g.translate(s.x, s.y + Math.sin(T * 2) * 7); g.fillStyle = '#ffd43a'; g.globalAlpha = .3; starPath(g, 0, 0, 58 + Math.sin(T * 5) * 6, T, 8, .5); g.fill(); g.globalAlpha = 1; g.fillStyle = PAPER; g.strokeStyle = INK; g.lineWidth = 4; g.fillRect(-20, -26, 40, 52); g.strokeRect(-20, -26, 40, 52); g.fillStyle = '#e8493f'; g.fillRect(-27, -31, 54, 11); g.strokeRect(-27, -31, 54, 11); g.fillRect(-27, 21, 54, 11); g.strokeRect(-27, 21, 54, 11); g.restore(); if (cast.can && cast.can.ears && Math.abs(s.x - h.x) < 900) { const a = Math.atan2(s.y - this.pal.y, s.x - this.pal.x); g.save(); g.translate(this.pal.x + Math.cos(a) * 52, this.pal.y + Math.sin(a) * 52); g.rotate(a); g.fillStyle = '#ffd43a'; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(15, 0); g.lineTo(-6, -10); g.lineTo(-6, 10); g.closePath(); g.fill(); g.stroke(); g.restore(); } }
    for (const d of this.draws) this.mark(g, d, T);
    for (const s of this.stomps) if (vis(s.x)) { const y = s.g - s.y; g.fillStyle = 'rgba(20,10,50,.3)'; g.beginPath(); g.ellipse(s.x, s.g, 58, 9, 0, 0, TAU); g.fill(); g.fillStyle = '#ff9fb8'; g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.roundRect(s.x - 56, y - 92, 112, 92, 14); g.fill(); g.stroke(); g.fillStyle = '#4b6fd8'; g.fillRect(s.x - 56, y - 190, 112, 106); g.strokeRect(s.x - 56, y - 190, 112, 106); g.fillStyle = INK; for (const q of [-20, 20]) { g.beginPath(); g.ellipse(s.x + q, y - 50, 6, 9, 0, 0, TAU); g.fill(); } g.lineWidth = 4; g.beginPath(); g.moveTo(s.x - 30, y - 70); g.lineTo(s.x - 12, y - 62); g.moveTo(s.x + 30, y - 70); g.lineTo(s.x + 12, y - 62); g.moveTo(s.x - 12, y - 26); g.lineTo(s.x + 12, y - 26); g.stroke(); }
    for (const b of this.blots) if (b.on && vis(b.x)) this.blot(g, b);
    if (this.boss && this.boss.st !== 'gone') this.smudge(g, this.boss, T);
    /* sidekick and hero */
    const P = this.pal, pf = cast.pal[(T * 11 | 0) % 8], ps = .3; g.save(); g.translate(P.x, P.y + 24); g.scale(ps * h.dir / Math.sqrt(P.sq || 1), ps * (P.sq || 1)); g.drawImage(pf, PB.x, PB.y, PB.w, PB.h); g.restore();
    const A = h.dead ? ['hurt', 0] : h.ouch > 0 ? ['hurt', 0] : h.atk > 0 ? ['atk', Math.min(4, (1 - h.atk / .3) * 5 | 0)] : !h.on ? [h.vy < 0 ? 'jump' : 'fall', 0] : Math.abs(h.vx) > 40 ? ['run', (h.t * 17 | 0) % 10] : h.cheer > 0 ? ['cheer', (h.t * 11 | 0) % 8] : ['idle', (h.t * 7 | 0) % 8];
    const near = this.floor(h.x, h.y - 10, 1200); if (near) { g.fillStyle = 'rgba(16,8,46,.32)'; g.beginPath(); g.ellipse(h.x, near.y + 2, clamp(46 - (near.y - h.y) * .09, 12, 46), 8, 0, 0, TAU); g.fill(); }
    if (!(h.inv > 0 && !h.dead && !this.won && (h.inv * 14 | 0) % 2)) drawHero(g, cast.hero[A[0]][A[1]], h.x, h.y + 3, h.dir, HU, cast.weapon, h.sq);
    if (h.shield > 0) { g.strokeStyle = '#7ff0f2'; g.fillStyle = 'rgba(127,240,242,.2)'; g.lineWidth = 5; blobPath(g, h.x, h.y - 62, 84, T, .03); g.fill(); g.stroke(); }
    if (h.dead) for (let i = 0; i < 4; i++) { g.fillStyle = '#ffd43a'; starPath(g, h.x + Math.cos(T * 5 + i * 1.6) * 44, h.y - 150 + Math.sin(T * 5 + i * 1.6) * 12, 11, T); g.fill(); }
    for (const f of this.fx) { g.globalAlpha = Math.min(1, f.l * 3); g.fillStyle = f.c; g.beginPath(); g.arc(f.x, f.y, f.r, 0, TAU); g.fill(); } g.globalAlpha = 1;
    if (this.cur) { if (!this.cur.face) { g.globalAlpha = .4; drawStroke(g, { ...this.cur, c: '#fff', w: 15 }); g.globalAlpha = 1; } drawStroke(g, this.cur); }
    g.restore(); if (this.want && !this.paused) this.takeSnap();
    if (this.slow < .8) { const v = g.createRadialGradient(640, 400, 380, 640, 400, 860); v.addColorStop(0, 'rgba(16,10,60,0)'); v.addColorStop(1, `rgba(16,10,60,${.6 * (1 - this.slow)})`); g.fillStyle = v; g.fillRect(0, 0, W, H); }
    if (this.flash > 0) { g.fillStyle = `rgba(255,250,210,${this.flash * 1.3})`; g.fillRect(0, 0, W, H); }
    for (const t of this.txt) { const k = 1 - t.l / t.life, z = k < .18 ? lerp(.3, 1.18, k / .18) : 1.18 - Math.min(.18, (k - .18) * .7); g.globalAlpha = Math.min(1, t.l * 5); shout(g, t.t, t.x - C, Math.max(60, t.y), t.s * z, t.c, t.r); } g.globalAlpha = 1;
    this.bars(g);
  },
  land(g, x, y, w, L) {
    g.fillStyle = L.dirt; g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.moveTo(x, H + 40); g.lineTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w, H + 40); g.fill(); g.stroke();
    g.save(); g.beginPath(); g.rect(x, y, w, H - y + 40); g.clip(); g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 4; const a = Math.max(x, this.cam - 60), z = Math.min(x + w, this.cam + W + 60); for (let q = Math.floor(a / 74) * 74; q < z; q += 74) { const v = y + 62 + (Math.abs(q * 7) % 90); g.beginPath(); g.moveTo(q, v); g.quadraticCurveTo(q + 18, v + 10, q + 36, v); g.moveTo(q + 12, v + 48); g.lineTo(q + 24, v + 48); g.stroke(); } g.restore();
    g.fillStyle = L.top; g.beginPath(); g.moveTo(x - 6, y - 4); g.lineTo(x + w + 6, y - 4); const n = Math.max(2, Math.round(w / 34)), k = (w + 12) / n; for (let i = n; i > 0; i--) { const X = x - 6 + i * k; g.quadraticCurveTo(X - k * .1, y + 18 + (i * 37 % 13), X - k / 2, y + 15 + (i * 53 % 11)); g.quadraticCurveTo(X - k * .9, y + 13, X - k, y + 7); } g.closePath(); g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke();
    g.lineWidth = 3; for (let q = Math.floor(a / 46) * 46; q < z; q += 46) { const X = q + Math.abs(q * 13) % 30; if (X < x + 8 || X > x + w - 14) continue; g.beginPath(); if (L.kind === 'crystals') { g.moveTo(X, y - 4); g.lineTo(X + 4, y - 15); g.lineTo(X + 9, y - 4); } else { g.moveTo(X, y - 4); g.quadraticCurveTo(X + 1, y - 13, X - 5, y - 17); g.moveTo(X + 5, y - 4); g.quadraticCurveTo(X + 6, y - 14, X + 12, y - 18); } g.stroke(); }
  },
  lamp(g, l, T) { const { x, y, on } = l; g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 140); g.quadraticCurveTo(x, y - 166, x + 26, y - 160); g.stroke(); const X = x + 28, Y = y - 118 + Math.sin(T * 1.6 + x) * 3; if (on) { const r = g.createRadialGradient(X, Y, 6, X, Y, 130); r.addColorStop(0, 'rgba(255,214,90,.6)'); r.addColorStop(1, 'rgba(255,214,90,0)'); g.fillStyle = r; g.fillRect(X - 130, Y - 130, 260, 260); } g.fillStyle = on ? '#ffcf4a' : '#8a8ea6'; g.lineWidth = 4; g.beginPath(); g.ellipse(X, Y, 25, 30, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = on ? '#e8493f' : '#5d6178'; g.fillRect(X - 14, Y - 36, 28, 9); g.strokeRect(X - 14, Y - 36, 28, 9); g.fillRect(X - 14, Y + 27, 28, 9); g.strokeRect(X - 14, Y + 27, 28, 9); },
  mark(g, d, T) {
    const f = Math.min(1, (d.life - d.t) * 1.2), blink = d.life - d.t < 3 && d.life > 6 ? .55 + .45 * Math.sin(d.t * 14) : 1; g.save(); g.globalAlpha = clamp(f, 0, 1) * blink;
    if (d.kind === 'line') { drawStroke(g, { k: 'pen', c: '#fff', w: 19, p: d.p }); drawStroke(g, { k: 'pen', c: '#20184a', w: 11, p: d.p }); }
    else if (d.kind === 'zig') { drawStroke(g, { k: 'pen', c: '#fff', w: 34, p: d.p }); drawStroke(g, { k: 'pen', c: '#ff9f2e', w: 24, p: d.p }); drawStroke(g, { k: 'pen', c: '#fff6b0', w: 11, p: d.p }); }
    else if (d.kind === 'spiral') { g.strokeStyle = '#e8fdff'; g.lineCap = 'round'; for (let i = 0; i < 9; i++) { const k = i / 9, y = d.cy + d.r * 1.7 - k * d.r * 3.2, r = d.r * (.35 + k * .55), a = T * 9 + i * 1.3; g.lineWidth = 7 - k * 3; g.beginPath(); g.ellipse(d.cx + Math.sin(T * 4 + i * .7) * 9, y, r, r * .26, 0, a, a + 3.7); g.stroke(); } }
    else if (d.kind === 'caret') { const x = d.cx, y = d.cy, s = d.boing ? 1.5 : 1; g.strokeStyle = INK; g.lineWidth = 6; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i <= 5; i++) g.lineTo(x + (i % 2 ? 16 : -16), y - i * 5 * s); g.stroke(); g.fillStyle = '#ff6b57'; g.lineWidth = 4; g.beginPath(); g.roundRect(x - 42, y - 38 * s, 84, 14, 7); g.fill(); g.stroke(); }
    else { const k = 1 + d.t * .7, b = bounds(toPts(d.p)); g.translate(b.cx, b.cy); g.scale(k, k); g.translate(-b.cx, -b.cy); drawStroke(g, d); }
    g.restore();
  },
  blot(g, b) {
    const x = b.x, y = b.y - 26, t = b.t; g.save(); if (b.fly) { g.strokeStyle = INK; g.fillStyle = '#c9cde0'; g.lineWidth = 3; for (const s of [-1, 1]) { g.save(); g.translate(x + s * 20, y - 12); g.rotate(s * (-.5 + Math.sin(t * 18) * .5)); g.beginPath(); g.ellipse(s * 20, 0, 22, 10, 0, 0, TAU); g.fill(); g.stroke(); g.restore(); } }
    g.fillStyle = b.hurt ? '#fff' : '#3a3a55'; g.strokeStyle = INK; g.lineWidth = 4; blobPath(g, x, y + 4, b.r, t * 2, .12, .9 + Math.sin(t * 6) * .08); g.fill(); g.stroke(); const d = Math.sign(this.h.x - x) * 4; g.fillStyle = '#fff'; for (const s of [-9, 9]) { g.beginPath(); g.ellipse(x + s + d, y - 2, 7, 9, 0, 0, TAU); g.fill(); } g.fillStyle = INK; for (const s of [-9, 9]) { g.beginPath(); g.arc(x + s + d * 1.6, y, 3.4, 0, TAU); g.fill(); } g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 18 + d, y - 17); g.lineTo(x - 5 + d, y - 11); g.moveTo(x + 18 + d, y - 17); g.lineTo(x + 5 + d, y - 11); g.stroke();
    if (b.bub) { g.strokeStyle = '#bff6ff'; g.fillStyle = 'rgba(191,246,255,.3)'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 44, 0, TAU); g.fill(); g.stroke(); g.strokeStyle = '#fff'; g.beginPath(); g.arc(x, y, 34, -2.4, -1.7); g.stroke(); } g.restore();
  },
  smudge(g, b, T) {
    const r = b.r, x = b.x, y = b.y - r * b.sq, dz = b.st === 'dizzy', shy = b.st === 'shy', wob = shy ? .1 : .05; g.save(); g.fillStyle = 'rgba(16,8,46,.35)'; g.beginPath(); g.ellipse(x, 642, r * .95, 14, 0, 0, TAU); g.fill(); g.save(); if (b.st === 'roll') { g.translate(x, y); g.rotate(b.a || 0); g.translate(-x, -y); }
    g.fillStyle = b.flash ? '#fff' : shy ? '#ff9fb8' : '#9aa0ba'; g.strokeStyle = INK; g.lineWidth = 7; blobPath(g, x, y, r, T, wob, b.sq); g.fill(); g.stroke(); g.save(); g.clip(); g.fillStyle = shy ? 'rgba(255,255,255,.3)' : 'rgba(70,72,105,.45)'; blobPath(g, x + r * .15, y + r * .55, r * .95, T + 2, .1, .8); g.fill(); g.fillStyle = tonePattern(g, 'rgba(40,40,70,.5)'); g.fillRect(x - r * 1.2, y + r * .2, r * 2.4, r); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(x - r * .45, y - r * .55, r * .2, r * .1, -.6, 0, TAU); g.fill(); g.restore();
    const look = clamp((this.h.x - x) / 60, -5, 5) * r / 128, k = r / 128; g.lineWidth = 5; for (const s of [-1, 1]) { const ex = x + s * 38 * k + (dz ? 0 : look), ey = y - 16 * k; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ex, ey, 25 * k, (shy ? 8 : 32) * k, 0, 0, TAU); g.fill(); g.stroke(); if (dz) { g.beginPath(); for (let i = 0; i < 26; i++) { const a = i * .5 + T * 5 * s; g.lineTo(ex + Math.cos(a) * i * .75 * k, ey + Math.sin(a) * i * .9 * k); } g.lineWidth = 3; g.stroke(); g.lineWidth = 5; } else if (!shy) { g.fillStyle = INK; g.beginPath(); g.arc(ex + look, ey + 4, 10 * k, 0, TAU); g.fill(); g.beginPath(); g.moveTo(ex - s * 26 * k, ey - 46 * k); g.lineTo(ex + s * -2 * k - s * 14 * k, ey - 28 * k); g.stroke(); } }
    g.beginPath(); if (dz) g.ellipse(x, y + 48 * k, 16 * k, 20 * k, 0, 0, TAU); else if (shy) { g.moveTo(x - 24 * k, y + 46 * k); for (let i = 1; i < 7; i++) g.lineTo(x + (-24 + i * 8) * k, y + (46 + (i % 2 ? -6 : 6)) * k); } else { g.moveTo(x - 44 * k, y + 34 * k); g.quadraticCurveTo(x, y + 74 * k, x + 44 * k, y + 34 * k); g.quadraticCurveTo(x, y + 48 * k, x - 44 * k, y + 34 * k); } g.fillStyle = '#5a1f3f'; if (!shy) g.fill(); g.stroke();
    g.save(); g.translate(x, y); g.scale(k, k); for (const a of b.art) drawStroke(g, a); g.restore();
    if (dz) { for (let i = 0; i < 5; i++) { g.fillStyle = '#ffd43a'; g.lineWidth = 3; starPath(g, x + Math.cos(T * 4 + i * 1.26) * r * .9, y - r * 1.12 + Math.sin(T * 4 + i * 1.26) * 18, 17, T * 2); g.fill(); g.stroke(); } }
    g.restore(); for (const s of b.shots) { if (s.wave) { g.fillStyle = '#e6e8f2'; g.lineWidth = 4; g.beginPath(); g.moveTo(s.x - 30, 640); g.quadraticCurveTo(s.x - Math.sign(s.vx) * 6, 640 - 50 * s.l - 14, s.x + Math.sign(s.vx) * 26, 640 - 24); g.quadraticCurveTo(s.x + Math.sign(s.vx) * 10, 626, s.x + 30, 640); g.fill(); g.stroke(); } else { g.save(); g.translate(s.x, s.y); g.rotate(s.a); g.fillStyle = '#ff9fb8'; g.lineWidth = 4; g.beginPath(); g.roundRect(-26, -16, 52, 32, 8); g.fill(); g.stroke(); g.fillStyle = '#4b6fd8'; g.fillRect(-26, -16, 24, 32); g.strokeRect(-26, -16, 24, 32); g.restore(); } } g.restore();
  },
  bars(g) {
    const h = this.h; for (let i = 0; i < 5; i++) { const x = 44 + i * 42, y = 44; g.fillStyle = i < h.hp ? '#ff4f6d' : 'rgba(20,14,50,.45)'; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y + 16); g.bezierCurveTo(x - 30, y - 6, x - 14, y - 24, x, y - 9); g.bezierCurveTo(x + 14, y - 24, x + 30, y - 6, x, y + 16); g.fill(); g.stroke(); }
    const w = 330, k = this.ink / INKMAX, u = this.cur && !this.cur.face ? this.cur.len / INKMAX : 0; g.fillStyle = PAPER; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.roundRect(26, 76, w, 26, 13); g.fill(); g.stroke(); g.fillStyle = k - u < .2 ? '#e8493f' : '#2f6fdb'; g.save(); g.beginPath(); g.roundRect(29, 79, w - 6, 20, 10); g.clip(); g.fillRect(29, 79, (w - 6) * Math.max(0, k - u), 20); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(29, 82, w, 5); g.restore(); words(g, 'INK', 44, 90, 15, '#fff', 'left');
    if (this.boss && this.boss.st !== 'gone') { const b = this.boss, W2 = 420; words(g, 'The Smudge', 640, 38, 24, '#fff'); g.fillStyle = PAPER; g.beginPath(); g.roundRect(640 - W2 / 2, 56, W2, 22, 11); g.fill(); g.stroke(); g.fillStyle = '#ff9fb8'; g.save(); g.beginPath(); g.roundRect(643 - W2 / 2, 59, W2 - 6, 16, 8); g.clip(); g.fillRect(643 - W2 / 2, 59, (W2 - 6) * ((b.rounds - b.round - 1) + Math.max(0, b.hp) / b.max) / b.rounds, 16); g.restore(); for (let i = 1; i < b.rounds; i++) { g.beginPath(); g.moveTo(640 - W2 / 2 + W2 * i / b.rounds, 57); g.lineTo(640 - W2 / 2 + W2 * i / b.rounds, 77); g.stroke(); } }
    if (this.hint && !this.boss) { g.font = '23px "Andika",sans-serif'; const tw = Math.min(1100, g.measureText(this.hint).width + 60); g.fillStyle = PAPER; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.roundRect(640 - tw / 2, 122, tw, 56, 28); g.fill(); g.stroke(); words(g, this.hint, 640, 151, 23, INK, 'center', '"Andika"'); }
  }
};
