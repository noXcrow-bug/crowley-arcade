'use strict';
/* Inkwood core: the stage, pen input, ink strokes, fills, sound, saving. Loaded first. */
const W = 1280, H = 800;               // same shape as the 10 x 6.25 in Deco 01, so circles stay circles
const TAU = Math.PI * 2, INK = '#1b1730', PAPER = '#fffdf7';
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const hyp = Math.hypot, rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
function seeded(s) { return () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296); }
function el(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const k in props) k === 'on' ? e.addEventListener('click', props.on) : k in e && k !== 'style' ? e[k] = props[k] : e.setAttribute(k, props[k]);
  e.append(...kids.filter(k => k != null)); return e;
}

/* ---------- stage ---------- */
const stage = $('#stage'), cv = $('#c'), ctx = cv.getContext('2d'), ui = $('#ui');
let R = 1, scaleCss = 1, scene = null, clock = 0;
function layer(w, h, s) {
  const c = document.createElement('canvas'); s = s || R;
  c.width = Math.max(1, Math.ceil(w * s)); c.height = Math.max(1, Math.ceil(h * s));
  const g = c.getContext('2d'); g.scale(s, s); c.g = g; c.s = s; return c;
}
function wipe(c) { c.g.save(); c.g.setTransform(1, 0, 0, 1, 0, 0); c.g.clearRect(0, 0, c.width, c.height); c.g.restore(); }
function resize() {
  scaleCss = Math.min(innerWidth / W, innerHeight / H);
  stage.style.transform = `translate(${(innerWidth - W * scaleCss) / 2}px,${(innerHeight - H * scaleCss) / 2}px) scale(${scaleCss})`;
  R = clamp(scaleCss * (devicePixelRatio || 1), .75, 1.75);
  cv.width = W * R; cv.height = H * R;
  if (scene && scene.resize) scene.resize();
}
addEventListener('resize', resize);
function go(s) {
  if (scene && scene.exit) scene.exit();
  ui.textContent = ''; ui.className = ''; $('#toast').classList.remove('on'); hush(); scene = s; if (s.enter) s.enter();
}
let lastT = 0;
function frame(t) {
  const dt = clamp((t - lastT) / 1000, 0, 1 / 25); lastT = t; step(dt); requestAnimationFrame(frame);
}
function step(dt) {
  clock += dt; if (!scene) return;
  if (scene.update) scene.update(dt);
  ctx.setTransform(R, 0, 0, R, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  if (scene.draw) scene.draw(ctx);
}

/* ---------- pen, mouse and touch all arrive here ---------- */
const pen = { x: 640, y: 400, pr: 0, down: false, type: 'mouse', seen: false, min: 1, max: 0, touch: false };
let penId = null, lastMove = 0;
function readPoint(e) {
  const r = stage.getBoundingClientRect(), x = (e.clientX - r.left) / scaleCss, y = (e.clientY - r.top) / scaleCss;
  let pr;
  if (e.pointerType === 'pen') {
    pen.seen = true; pr = e.pressure || .5;
    if (e.pressure > 0) { pen.min = Math.min(pen.min, e.pressure); pen.max = Math.max(pen.max, e.pressure); }
  } else {                              // no pressure: quick lines go thinner, like a real nib
    const now = e.timeStamp, v = hyp(x - pen.x, y - pen.y) / Math.max(4, now - lastMove); lastMove = now;
    pr = lerp(pen.pr || .5, clamp(.72 - v * .14, .34, .72), .3);
  }
  pen.type = e.pointerType; pen.x = x; pen.y = y; pen.pr = pr;
  return { x, y, pr };
}
/* true only when the pen has shown real changes in pressure, not a flat 0.5 */
const hasPressure = () => pen.max - pen.min > .08;
cv.addEventListener('pointerdown', e => {
  wakeAudio(); if (penId !== null || e.button > 0) return;
  penId = e.pointerId; try { cv.setPointerCapture(penId); } catch (_) {}
  if (e.pointerType === 'touch' && !pen.touch) { pen.touch = true; document.body.classList.add('touch'); }
  pen.pr = .5; lastMove = e.timeStamp; const p = readPoint(e); pen.down = true;
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  if (scene && scene.down) scene.down(p); e.preventDefault();
});
cv.addEventListener('pointermove', e => {
  if (penId !== null && e.pointerId !== penId) return;
  const list = pen.down && e.getCoalescedEvents ? e.getCoalescedEvents() : null;
  for (const q of list && list.length ? list : [e]) {
    const p = readPoint(q);
    if (pen.down) { if (scene && scene.move) scene.move(p); } else if (scene && scene.hover) scene.hover(p);
  }
});
function lift(e) {
  if (e.pointerId !== penId) return; penId = null; pen.down = false; scratch(0);
  if (scene && scene.up) scene.up({ x: pen.x, y: pen.y, pr: pen.pr });
}
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
cv.addEventListener('contextmenu', e => e.preventDefault());
const keys = {};
addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA/.test(e.target.tagName)) return;
  if (/^(Arrow|Space)/.test(e.code) || (e.code === 'KeyZ' && (e.ctrlKey || e.metaKey))) e.preventDefault();
  wakeAudio(); if (!e.repeat) { keys[e.code] = true; if (scene && scene.key) scene.key(e); }
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

/* ---------- ink ---------- */
/* A stroke is {k: brush, c: colour, w: width, p: [x, y, pressure%, x, y, pressure%, ...]}.
   A fill is {k: 'fill', c, loops: [[x, y, ...], ...]}. Markers and fills always sit under line brushes. */
const BRUSHES = {
  pen: 'Ink pen', mark: 'Marker', tone: 'Screentone', star: 'Star dust', rain: 'Rainbow',
  glow: 'Moon glow', hair: 'Hair brush', petal: 'Petals'
};
const isUnder = it => it.u || it.k === 'mark' || it.k === 'fill' || it.k === 'tone' || it.k === 'img';
const toneCache = {};
function tonePattern(g, c) {
  if (!toneCache[c]) {
    const t = document.createElement('canvas'); t.width = t.height = 8; const q = t.getContext('2d'); q.fillStyle = c;
    for (const [x, y] of [[2, 2], [6, 6]]) { q.beginPath(); q.arc(x, y, 1.5, 0, TAU); q.fill(); }
    toneCache[c] = t;
  }
  return g.createPattern(toneCache[c], 'repeat');
}
function trail(g, p, dx = 0, dy = 0) {
  g.beginPath(); g.moveTo(p[0] + dx, p[1] + dy);
  if (p.length < 7) g.lineTo((p[3] ?? p[0]) + dx + .1, (p[4] ?? p[1]) + dy);
  else {
    for (let i = 3; i < p.length - 3; i += 3) g.quadraticCurveTo(p[i] + dx, p[i + 1] + dy, (p[i] + p[i + 3]) / 2 + dx, (p[i + 1] + p[i + 4]) / 2 + dy);
    g.lineTo(p[p.length - 3] + dx, p[p.length - 2] + dy);
  }
}
function starPath(g, x, y, r, a, n = 5, q = .42) {
  g.beginPath(); for (let i = 0; i < n * 2; i++) { const s = i & 1 ? r * q : r, b = a + i * Math.PI / n; g.lineTo(x + Math.cos(b) * s, y + Math.sin(b) * s); } g.closePath();
}
function drawStroke(g, s) {
  const p = s.p, n = p.length; if (n < 3) return;
  g.save(); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = s.c;
  if (s.k === 'pen') {
    if (n < 6) { g.beginPath(); g.arc(p[0], p[1], s.w * (.3 + p[2] * .008), 0, TAU); g.fill(); }
    let px = p[0], py = p[1], pw = p[2];
    for (let i = 3; i < n; i += 3) {
      const last = i + 3 >= n, mx = last ? p[i] : (p[i] + p[i + 3]) / 2, my = last ? p[i + 1] : (p[i + 1] + p[i + 4]) / 2;
      pw = pw * .6 + p[i + 2] * .4;
      const taper = Math.min(1, .35 + i / 3 * .16, .35 + (n - i) / 3 * .16);
      g.lineWidth = Math.max(.6, s.w * (.22 + pw * .0156) * taper);
      g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(p[i], p[i + 1], mx, my); g.stroke(); px = mx; py = my;
    }
  } else if (s.k === 'mark') { g.lineWidth = s.w * 3.2; trail(g, p); g.stroke(); }
  else if (s.k === 'tone') { g.strokeStyle = tonePattern(g, s.c); g.lineWidth = s.w * 5; trail(g, p); g.stroke(); }
  else if (s.k === 'glow') {
    g.globalAlpha = .16; for (const m of [5, 3.4, 2.2]) { g.lineWidth = s.w * m; trail(g, p); g.stroke(); }
    g.globalAlpha = 1; g.lineWidth = s.w * .8; g.strokeStyle = '#fff'; trail(g, p); g.stroke();
  } else if (s.k === 'hair') {
    for (let j = -2; j <= 2; j++) { g.lineWidth = Math.max(.7, s.w * (.34 - Math.abs(j) * .07)); trail(g, p, j * s.w * .62, j * s.w * .3); g.stroke(); }
  } else if (s.k === 'rain') {
    let L = 0; g.lineWidth = s.w * 1.6;
    for (let i = 3; i < n; i += 3) { L += hyp(p[i] - p[i - 3], p[i + 1] - p[i - 2]); g.strokeStyle = `hsl(${L * .9 % 360} 88% 58%)`; g.beginPath(); g.moveTo(p[i - 3], p[i - 2]); g.lineTo(p[i], p[i + 1]); g.stroke(); }
  } else {                               // star, petal: stamps spaced along the line
    let L = 0, next = 0, k = 0; const gap = s.w * 2.6 + 5;
    for (let i = 0; i < n; i += 3) {
      if (i) L += hyp(p[i] - p[i - 3], p[i + 1] - p[i - 2]); if (L < next) continue; next = L + gap; k++;
      const h = Math.sin(k * 12.9898) * 43758.5453 % 1, x = p[i] + h * s.w * 2, y = p[i + 1] + Math.cos(k * 7.1) * s.w * 1.6, r = s.w * (.8 + Math.abs(h) * .9) + 1.5;
      if (s.k === 'star') { starPath(g, x, y, r, k, 5); g.fill(); }
      else { g.save(); g.translate(x, y); g.rotate(k * 1.7); g.beginPath(); g.moveTo(0, r); g.quadraticCurveTo(-r, 0, -r * .3, -r); g.lineTo(0, -r * .6); g.lineTo(r * .3, -r); g.quadraticCurveTo(r, 0, 0, r); g.fill(); g.restore(); }
    }
  }
  g.restore();
}
function drawFill(g, f) {
  g.fillStyle = f.c; g.beginPath();
  for (const l of f.loops) { g.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 2) g.lineTo(l[i], l[i + 1]); g.closePath(); }
  g.fill('evenodd');
}
function drawItem(g, it) {
  if (it.k === 'fill') drawFill(g, it);
  else if (it.k === 'img') { if (it.im && (it.im.width || it.im.naturalWidth)) g.drawImage(it.im, it.x, it.y, it.w, it.h); if (it.edge) { g.strokeStyle = INK; g.lineWidth = 5; g.strokeRect(it.x, it.y, it.w, it.h); } }
  else if (it.p) drawStroke(g, it); else if (STICK[it.k]) STICK[it.k](g, it);
}
const STICK = {};                       // speech bubbles and sound words, added by studio.js
function drawItems(g, items) { for (const it of items) if (isUnder(it)) drawItem(g, it); for (const it of items) if (!isUnder(it)) drawItem(g, it); }
/* collect a live stroke, lightly steadied for a hand that can't see itself */
function startStroke(k, c, w, p) { return { k, c, w, p: [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, Math.round(p.pr * 100)], sx: p.x, sy: p.y }; }
function addPoint(s, p, steady = .55) {
  s.sx += (p.x - s.sx) * steady; s.sy += (p.y - s.sy) * steady; const n = s.p.length;
  const d = hyp(s.sx - s.p[n - 3], s.sy - s.p[n - 2]); if (d < 2) return 0;
  s.p.push(Math.round(s.sx * 10) / 10, Math.round(s.sy * 10) / 10, Math.round(p.pr * 100)); return d;
}
function endStroke(s, p) { if (p && hyp(p.x - s.sx, p.y - s.sy) > 1.5) s.p.push(Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, Math.round(p.pr * 70)); delete s.sx; delete s.sy; return s; }
function strokeLen(p) { let L = 0; for (let i = 3; i < p.length; i += 3) L += hyp(p[i] - p[i - 3], p[i + 1] - p[i - 2]); return L; }
const toPts = p => { const o = []; for (let i = 0; i < p.length; i += 3) o.push([p[i], p[i + 1]]); return o; };
/* SVG path text -> points, for guides, demos and the ready-made characters */
const pathCache = {}, svgPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
function samplePath(d, gap = 4) {
  const key = d + gap; if (pathCache[key]) return pathCache[key];
  svgPath.setAttribute('d', d); const L = svgPath.getTotalLength(), n = Math.max(1, Math.ceil(L / gap)), out = [];
  for (let i = 0; i <= n; i++) { const q = svgPath.getPointAtLength(L * i / n); out.push([q.x, q.y]); }
  return pathCache[key] = out;
}

/* ---------- geometry ---------- */
function segDist(x, y, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); return hyp(x - ax - dx * t, y - ay - dy * t); }
function rdp(pts, eps) {
  const n = pts.length; if (n < 3) return pts.slice(); const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1; const st = [[0, n - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let m = 0, k = -1;
    for (let i = a + 1; i < b; i++) { const d = segDist(pts[i][0], pts[i][1], pts[a][0], pts[a][1], pts[b][0], pts[b][1]); if (d > m) { m = d; k = i; } }
    if (m > eps) { keep[k] = 1; st.push([a, k], [k, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
function resample(pts, n) {
  let L = 0; for (let i = 1; i < pts.length; i++) L += hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  if (!L) return Array.from({ length: n }, () => pts[0].slice());
  const out = [pts[0].slice()], st = L / (n - 1); let acc = 0, need = st;
  for (let i = 1; i < pts.length && out.length < n; i++) {
    const d = hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    while (d && acc + d >= need - 1e-9 && out.length < n) { const t = (need - acc) / d; out.push([lerp(pts[i - 1][0], pts[i][0], t), lerp(pts[i - 1][1], pts[i][1], t)]); need += st; }
    acc += d;
  }
  while (out.length < n) out.push(pts[pts.length - 1].slice()); return out;
}
function bounds(pts) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of pts) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return { x: a, y: b, w: c - a, h: d - b, cx: (a + c) / 2, cy: (b + d) / 2 }; }
function loopStats(l) { let A = 0, P = 0; for (let i = 0; i < l.length; i += 2) { const j = (i + 2) % l.length; A += l[i] * l[j + 1] - l[j] * l[i + 1]; P += hyp(l[i] - l[j], l[i + 1] - l[j + 1]); } return { area: Math.abs(A) / 2, per: P }; }

/* What did they draw in the middle of the action?
   line = a platform, zig = lightning, circle = shield or bubble, spiral = whirlwind, caret = spring, heart = heal */
function readMark(p) {
  const raw = toPts(p), b = bounds(raw), size = hyp(b.w, b.h); if (size < 26) return 'tap';
  const pts = resample(raw, 48); let turn = 0, abs = 0, L = 0;
  for (let i = 1; i < 48; i++) L += hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const at = i => Math.atan2(pts[i + 2][1] - pts[i][1], pts[i + 2][0] - pts[i][0]);
  for (let i = 1; i < 46; i++) { let d = at(i) - at(i - 1); d = Math.atan2(Math.sin(d), Math.cos(d)); turn += d; abs += Math.abs(d); }
  const gap = hyp(pts[0][0] - pts[47][0], pts[0][1] - pts[47][1]), T = Math.abs(turn) / TAU;
  if (T > 1.45 && Math.min(b.w, b.h) > size * .3) return 'spiral';
  const simp = rdp(raw, size * .085), corners = [];
  for (let i = 1; i < simp.length - 1; i++) {
    const a = Math.atan2(simp[i][1] - simp[i - 1][1], simp[i][0] - simp[i - 1][0]), c = Math.atan2(simp[i + 1][1] - simp[i][1], simp[i + 1][0] - simp[i][0]);
    corners.push({ d: Math.atan2(Math.sin(c - a), Math.cos(c - a)), p: simp[i], i });
  }
  const sharp = corners.filter(c => Math.abs(c.d) > 1.05);
  if (gap < size * .38 && L > size * 1.7 && Math.min(b.w, b.h) > size * .38) {
    /* heart: starts and ends near a dip in the top, or has a dip there, with a point at the bottom */
    const low = pts.reduce((m, q) => q[1] > m[1] ? q : m), topMid = pts.filter(q => Math.abs(q[0] - b.cx) < b.w * .13 && q[1] < b.cy).reduce((m, q) => Math.max(m, q[1]), -1e9);
    const wide = y => { const r = pts.filter(q => Math.abs(q[1] - y) < b.h * .09); return r.length > 1 ? bounds(r).w : 0; };
    if (topMid > b.y + b.h * .13 && Math.abs(low[0] - b.cx) < b.w * .24 && wide(b.y + b.h * .84) < b.w * .62 && T > .3) return 'heart';
    if (T > .6) return 'circle';
  }
  let flips = 0; for (let i = 1; i < sharp.length; i++) if (sharp[i].d * sharp[i - 1].d < 0) flips++;
  if ((sharp.length >= 3 && flips >= 2) || (sharp.length === 2 && flips && sharp.every(c => Math.abs(c.d) > 1.6))) return 'zig';
  if (sharp.length === 1 && simp.length <= 4) {
    const q = sharp[0].p, a = raw[0], z = raw[raw.length - 1];
    if (q[1] < a[1] - size * .3 && q[1] < z[1] - size * .3 && Math.abs(sharp[0].d) > 1.35 && (q[0] - a[0]) * (z[0] - q[0]) > 0) return 'caret';
  }
  return 'line';
}

/* ---------- masks: paint bucket and cut-out shapes ---------- */
function dilate(m, w, h, r) {
  for (let pass = 0; pass < 2; pass++) {
    const o = new Uint8Array(m.length), A = pass ? w : h, B = pass ? h : w, sa = pass ? 1 : w, sb = pass ? w : 1;
    for (let a = 0; a < A; a++) { let far = -1e9; for (let b = 0; b < B; b++) { const i = a * sa + b * sb; if (m[i]) far = b; if (b - far <= r) o[i] = 1; } far = 1e9; for (let b = B - 1; b >= 0; b--) { const i = a * sa + b * sb; if (m[i]) far = b; if (far - b <= r) o[i] = 1; } }
    m = o;
  }
  return m;
}
function flood(block, w, h, seeds) {
  const m = new Uint8Array(w * h), st = [];
  for (const s of seeds) if (!block[s] && !m[s]) { m[s] = 1; st.push(s); }
  while (st.length) {
    const i = st.pop(), x = i % w;
    if (x && !m[i - 1] && !block[i - 1]) { m[i - 1] = 1; st.push(i - 1); } if (x < w - 1 && !m[i + 1] && !block[i + 1]) { m[i + 1] = 1; st.push(i + 1); }
    if (i >= w && !m[i - w] && !block[i - w]) { m[i - w] = 1; st.push(i - w); } if (i < w * (h - 1) && !m[i + w] && !block[i + w]) { m[i + w] = 1; st.push(i + w); }
  }
  return m;
}
function edgeSeeds(w, h) { const s = []; for (let x = 0; x < w; x++) s.push(x, w * (h - 1) + x); for (let y = 0; y < h; y++) s.push(y * w, y * w + w - 1); return s; }
function maskLoops(m, w, h, eps = 1) {
  const V = w + 1, out = new Map(), add = (a, b) => { const l = out.get(a); l ? l.push(b) : out.set(a, [b]); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!m[y * w + x]) continue; const v = y * V + x;
    if (!y || !m[(y - 1) * w + x]) add(v, v + 1); if (x === w - 1 || !m[y * w + x + 1]) add(v + 1, v + 1 + V);
    if (y === h - 1 || !m[(y + 1) * w + x]) add(v + 1 + V, v + V); if (!x || !m[y * w + x - 1]) add(v + V, v);
  }
  const loops = [];
  for (const [s, l] of out) while (l.length) {
    const pts = []; let v = s; do { pts.push([v % V, v / V | 0]); const n = out.get(v); v = n.pop(); } while (v !== s && out.get(v) && out.get(v).length);
    if (pts.length < 14) continue; const half = pts.length >> 1;
    const r = rdp(pts.slice(0, half + 1), eps).slice(0, -1).concat(rdp(pts.slice(half).concat([pts[0]]), eps).slice(0, -1));
    if (r.length > 2) loops.push(r.flat());
  }
  return loops;
}
const mapLoops = (loops, s, ox, oy) => loops.map(l => l.map((v, i) => Math.round((v * s + (i & 1 ? oy : ox)) * 10) / 10));
/* the paint bucket. Small gaps in the lines are forgiven. Returns a fill, or 'leak' */
function bucket(items, rect, x, y, c, allowLeak) {
  const w = rect.w | 0, h = rect.h | 0, t = layer(w, h, 1), g = t.g; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.translate(-rect.x, -rect.y); drawItems(g, items);
  const d = g.getImageData(0, 0, w, h).data, sx = clamp(x - rect.x | 0, 0, w - 1), sy = clamp(y - rect.y | 0, 0, h - 1), s = (sy * w + sx) * 4;
  const block = new Uint8Array(w * h); for (let i = 0, j = 0; i < block.length; i++, j += 4) block[i] = Math.abs(d[j] - d[s]) + Math.abs(d[j + 1] - d[s + 1]) + Math.abs(d[j + 2] - d[s + 2]) > 70 ? 1 : 0;
  const fillFrom = (m, gap) => ({ k: 'fill', c, loops: mapLoops(maskLoops(dilate(m, w, h, gap + 2), w, h, .9), 1, rect.x, rect.y) }); let leak = false;
  for (const gap of allowLeak ? [3, 0] : [4, 10, 18, 28, 2, 0]) {
    const b = gap ? dilate(block, w, h, gap) : block; if (b[sy * w + sx]) continue;
    const m = flood(b, w, h, [sy * w + sx]);
    if (!allowLeak && edgeSeeds(w, h).some(i => m[i])) { leak = true; continue; }
    return fillFrom(m, gap);
  }
  if (leak) {                             // big gap in the outline: stay inside the character's own shape
    const u = cutout(items, rect, 14), b = new Uint8Array(w * h); for (let q = 0; q < h; q++) for (let p = 0; p < w; p++) { const i = q * w + p; b[i] = block[i] || !u.mask[(20 + (q >> 1)) * u.w + 20 + (p >> 1)] ? 1 : 0; }
    if (b[sy * w + sx]) return 'leak'; return fillFrom(flood(b, w, h, [sy * w + sx]), 0);
  }
  return null;
}
/* everything inside the outline, so a line drawing becomes a solid paper cut-out */
function cutout(items, rect, close = 6) {
  const q = .5, w = Math.ceil(rect.w * q) + 40, h = Math.ceil(rect.h * q) + 40, t = layer(w, h, 1), g = t.g; g.translate(20 - rect.x * q, 20 - rect.y * q); g.scale(q, q); drawItems(g, items);
  const d = g.getImageData(0, 0, w, h).data, ink = new Uint8Array(w * h); let any = 0; for (let i = 0; i < ink.length; i++) if (d[i * 4 + 3] > 60) { ink[i] = 1; any++; }
  if (!any) return { loops: [], mask: ink, w, h, q, area: 0 };
  let out = flood(dilate(ink, w, h, close), w, h, edgeSeeds(w, h)); out = dilate(out, w, h, close);
  const m = new Uint8Array(w * h); let area = 0; for (let i = 0; i < m.length; i++) if (!out[i] || ink[i]) { m[i] = 1; area++; }
  return { loops: mapLoops(maskLoops(m, w, h, .8), 1 / q, rect.x - 20 / q, rect.y - 20 / q), mask: m, w, h, q, area: area / q / q };
}

/* ---------- sound ---------- */
let AC = null, master, musicBus, noiseBuf, scr;
function wakeAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = save.mute ? 0 : .5; master.connect(AC.destination);
    musicBus = AC.createGain(); musicBus.gain.value = save.music === false ? 0 : .34; musicBus.connect(master);
    noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = AC.createBufferSource(), f = AC.createBiquadFilter(); n.buffer = noiseBuf; n.loop = true; f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = .8; scr = AC.createGain(); scr.gain.value = 0; n.connect(f).connect(scr).connect(master); n.start(); scr.f = f;
  } catch (e) { AC = null; }
}
function scratch(v, pr = .5) { if (!AC || !scr) return; scr.gain.setTargetAtTime(clamp(v * .012, 0, .09) * (.4 + pr), AC.currentTime, .02); scr.f.frequency.setTargetAtTime(2200 + v * 60, AC.currentTime, .03); }
function tone(f0, f1, dur, type = 'triangle', vol = .2, when = 0, bus) {
  if (!AC) return; const t = AC.currentTime + when, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g).connect(bus || master); o.start(t); o.stop(t + dur + .03);
}
function noise(dur, f0, f1, vol = .25, when = 0, bus) {
  if (!AC) return; const t = AC.currentTime + when, n = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); n.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); n.connect(f).connect(g).connect(bus || master); n.start(t, Math.random() * .5); n.stop(t + dur + .02);
}
const snd = {
  click: () => tone(520, 760, .07, 'triangle', .12), pop: () => { tone(420, 1100, .09, 'sine', .22); }, jump: () => tone(260, 620, .16, 'triangle', .16),
  land: () => noise(.09, 700, 160, .18), swing: () => noise(.16, 4200, 700, .16), hit: () => { tone(210, 60, .2, 'square', .16); noise(.12, 2600, 300, .3); }, bonk: () => { tone(760, 250, .22, 'triangle', .32); tone(1180, 700, .12, 'sine', .16); },
  zap: () => { for (let i = 0; i < 5; i++) tone(rnd(900, 2400), rnd(80, 300), .12, 'sawtooth', .09, i * .035); noise(.35, 7000, 500, .3); }, boing: () => { tone(170, 640, .28, 'sine', .3); tone(340, 1100, .22, 'triangle', .1, .04); },
  wind: () => noise(1.1, 500, 2600, .16), shield: () => { tone(500, 900, .4, 'sine', .16); tone(750, 1350, .4, 'sine', .1, .06); }, heal: () => [523, 659, 784].forEach((f, i) => tone(f, f, .3, 'sine', .15, i * .08)),
  drop: () => tone(900, 1500, .08, 'sine', .11), hurt: () => { tone(420, 130, .28, 'sawtooth', .13); }, slam: () => { tone(95, 34, .45, 'sine', .5); noise(.35, 900, 90, .4); }, giggle: () => { for (let i = 0; i < 6; i++) tone(620 + (i % 2) * 160, 500 + (i % 2) * 120, .09, 'square', .06, i * .1); },
  good: () => [659, 880, 1175].forEach((f, i) => tone(f, f, .22, 'triangle', .16, i * .09)), win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, .3, 'triangle', .18, i * .12)), oops: () => { tone(330, 270, .2, 'sine', .14); tone(270, 230, .25, 'sine', .12, .16); }, page: () => noise(.25, 5200, 1500, .12)
};
/* a small plucked tune that never quite repeats */
const TUNES = { title: { bpm: 84, root: 57, sc: [0, 2, 5, 7, 9], b: [0, 5, 9, 7] }, moon: { bpm: 116, root: 57, sc: [0, 3, 5, 7, 10], b: [0, 0, 8, 10] }, boss: { bpm: 148, root: 52, sc: [0, 1, 5, 7, 8], b: [0, 0, 1, 0] }, fly: { bpm: 92, root: 60, sc: [0, 2, 4, 7, 9], b: [0, 9, 5, 7] }, studio: { bpm: 72, root: 55, sc: [0, 2, 4, 7, 11], b: [0, 4, 9, 5] } };
let tune = null, beat = 0, nextBeat = 0, walk = 2;
function music(n) { if (tune !== TUNES[n]) { tune = TUNES[n] || null; beat = 0; } }
const hz = n => 440 * Math.pow(2, (n - 69) / 12);
setInterval(() => {
  if (!AC || !tune || AC.state !== 'running' || document.hidden || save.mute || save.music === false) return; const now = AC.currentTime; if (nextBeat < now) nextBeat = now + .05;
  while (nextBeat < now + .25) {
    const w = nextBeat - now, d = 30 / tune.bpm, s = beat % 8, bar = beat / 8 | 0, base = tune.root + tune.b[bar % 4];
    if (s === 0) tone(hz(base - 12), hz(base - 12), d * 5, 'sine', .34, w, musicBus); if (s === 4 || (s === 7 && bar % 2)) tone(hz(base - 5), hz(base - 5), d * 2, 'triangle', .13, w, musicBus);
    if (s % 2 === 0 ? Math.random() < .82 : Math.random() < .34) { walk = clamp(walk + pick([-2, -1, -1, 1, 1, 2]), 0, 9); const n = tune.root + 12 + tune.sc[walk % 5] + 12 * (walk / 5 | 0); tone(hz(n), hz(n) * .997, .5, 'triangle', .2, w, musicBus); tone(hz(n) * 2, hz(n) * 2, .14, 'sine', .07, w, musicBus); }
    if (tune.bpm > 100) { if (s % 4 === 0) noise(.08, 260, 60, .5, w, musicBus); if (s % 4 === 2) noise(.05, 6000, 2600, .13, w, musicBus); }
    beat++; nextBeat += d;
  }
}, 80);
let voice = null;
function hush() { try { speechSynthesis.cancel(); } catch (e) {} }
function say(t) {
  if (save.mute) return; try {
    speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t), vs = speechSynthesis.getVoices();
    voice = voice || vs.find(v => /en-CA/.test(v.lang)) || vs.find(v => /en-US/.test(v.lang)) || vs.find(v => /^en/.test(v.lang)); if (voice) u.voice = voice; u.rate = .88; u.pitch = 1.1; speechSynthesis.speak(u);
  } catch (e) {}
}

/* ---------- saving: progress in localStorage, drawings in IndexedDB ---------- */
const save = Object.assign({ hero: null, lv: 0, done: {}, tricks: [], drops: 0, let: {}, num: {}, word: {}, trail: {}, fly: {}, warm: 0, left: 0, mute: false, music: true, nPages: 0 }, (() => { try { return JSON.parse(localStorage.getItem('inkwood.v1')) || {}; } catch (e) { return {}; } })());
function keep() { try { localStorage.setItem('inkwood.v1', JSON.stringify(save)); } catch (e) {} }
const mem = {}; let dbP = null;
function db() {
  return dbP = dbP || new Promise(ok => { try { const r = indexedDB.open('inkwood-art', 1); r.onupgradeneeded = () => r.result.createObjectStore('art'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null); } catch (e) { ok(null); } });
}
async function artGet(k) { if (k in mem) return mem[k]; const d = await db(); if (!d) return null; return new Promise(ok => { try { const r = d.transaction('art').objectStore('art').get(k); r.onsuccess = () => ok(mem[k] = r.result ?? null); r.onerror = () => ok(null); } catch (e) { ok(null); } }); }
async function artPut(k, v) { mem[k] = v; const d = await db(); if (!d) return; try { const s = d.transaction('art', 'readwrite').objectStore('art'); v == null ? s.delete(k) : s.put(v, k); } catch (e) {} }
/* butterflies drawn by one player can visit another player on the same computer */
const guests = {
  get() { try { return JSON.parse(window.CA ? CA.raw.get('ca.inkwood.guests') : localStorage.getItem('ca.inkwood.guests')) || []; } catch (e) { return []; } },
  add(g) { const l = guests.get(); l.unshift(g); l.length = Math.min(l.length, 6); const t = JSON.stringify(l); try { window.CA ? CA.raw.set('ca.inkwood.guests', t) : localStorage.setItem('ca.inkwood.guests', t); } catch (e) {} }
};
const answer = (skill, ok, d) => { if (window.CA && CA.answer) CA.answer(skill, ok, d); };

/* ---------- small shared bits of screen ---------- */
const ICON = {
  pen: 'M4 20l3-8L17 2l5 5-10 10-8 3zM7 12l5 5', mark: 'M6 14L15 3l6 6-11 9H6zM3 21h9', tone: 'M5 5h.01M12 5h.01M19 5h.01M5 12h.01M12 12h.01M19 12h.01M5 19h.01M12 19h.01M19 19h.01', star: 'M12 2l3 7 7 .6-5.3 4.7L18.5 22 12 17.7 5.5 22l1.8-7.700L2 9.6 9 9z', rain: 'M2 18a10 10 0 0120 0M6 18a6 6 0 0112 0M10 18a2 2 0 014 0', glow: 'M12 7a5 5 0 100 10 5 5 0 000-10zM12 1v2M12 21v2M1 12h2M21 12h2M4 4l1.5 1.500M18.5 18.500L20 20M20 4l-1.5 1.500M5.5 18.500L4 20',
  hair: 'M4 3c1 7-2 11 1 18M9 3c1 7-2 11 1 18M14 3c1 7-2 11 1 18M19 3c1 7-2 11 1 18', petal: 'M12 21C2 13 6 5 10 3l2 3 2-3c4 2 8 10-2 18z', fill: 'M4 12L12 4l8 8-7 7c-1 1-2 1-3 0zM9 1l4 4M21 16c2 3 2 5 0 5s-2-2 0-5z', erase: 'M3 15L14 4l7 7-9 9H7zM8.5 9.500l7 7', undo: 'M9 4L3 10l6 6M3 10h11a6 6 0 010 11h-3', redo: 'M15 4l6 6-6 6M21 10H10a6 6 0 000 11h3', clear: 'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
  bub: 'M4 4h16v11H11l-5 6v-6H4z', move: 'M12 2v20M2 12h20M12 2L9 5M12 2l3 3M12 22l-3-3M12 22l3-3M2 12l3-3M2 12l3 3M22 12l-3-3M22 12l-3 3', sfx: 'M12 1l2.5 6L21 4l-2 6 5 3-6 2 1 7-6-4-5 5-.5-6L1 16l4-5-3-5 6 1z', panel: 'M3 3h18v18H3zM3 12h18M13 3v9M9 12v9', snd: 'M4 9v6h4l6 5V4L8 9zM17 8c2 2 2 6 0 8', mute: 'M4 9v6h4l6 5V4L8 9zM17 9l5 6M22 9l-5 6', hear: 'M4 9v6h4l6 5V4L8 9zM17 8c2 2 2 6 0 8M20 5c4 4 4 10 0 14', big: 'M12 5v14M5 12h14', small: 'M5 12h14', back: 'M14 4l-8 8 8 8'
};
const icon = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.innerHTML = `<path d="${ICON[n]}"/>`; return s; };
function btn(label, on, cls = '', ic) { const b = el('button', { type: 'button', className: 'b ' + cls, on: e => { snd.click(); on(e); } }); if (ic) { b.append(icon(ic)); b.setAttribute('aria-label', label); b.title = label; } if (!ic || /\bwide\b/.test(cls)) b.append(el('span', {}, label)); return b; }
let toastT = 0;
function toast(t, ms = 2600) { const b = $('#toast'); b.textContent = t; b.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => b.classList.remove('on'), ms); }
/* loud manga lettering */
function shout(g, t, x, y, size, c = '#fff', rot = 0, edge = INK) {
  g.save(); g.translate(x, y); g.rotate(rot); g.font = `${size}px "Mochiy Pop One",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.strokeStyle = '#fff'; g.lineWidth = size * .34; g.strokeText(t, 0, 0); g.strokeStyle = edge; g.lineWidth = size * .2; g.strokeText(t, 0, 0); g.fillStyle = c; g.fillText(t, 0, 0); g.restore();
}
function words(g, t, x, y, size = 22, c = INK, align = 'center', font = '"Mochiy Pop One"') { g.font = `${size}px ${font},sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(t, x, y); }
