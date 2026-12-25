'use strict';
/* Drawings that come alive. Each point of a drawing follows the nearest "bones" of a pose guide, so nothing has to be
   cut up or drawn in order. A finished drawing is baked into a set of small animation frames. */

/* ---------- the drawing board, used everywhere something is drawn ---------- */
const COLORS = ['#1b1730', '#ffffff', '#8b8fa3', '#7a4a2b', '#d6322f', '#ff6b57', '#ff9f2e', '#ffd43a', '#f9dcc0', '#c98c5c', '#7ccb4a', '#1f8f5f', '#39c5c8', '#2f6fdb', '#8a56d8', '#ff7fb6'];
class Easel {
  constructor(o) {
    Object.assign(this, { rect: { x: 230, y: 30, w: 820, h: 740 }, items: [], leak: false, tool: 'pen', c: INK, size: 1, redo: [], cur: null, bg: PAPER }, o);
    this.make();
  }
  make() { this.lo = layer(W, H); this.hi = layer(W, H); this.redraw(); }
  redraw() { wipe(this.lo); wipe(this.hi); for (const it of this.items) this.put(it); }
  put(it) { drawItem(isUnder(it) ? this.lo.g : this.hi.g, it); }
  changed() { if (this.onChange) this.onChange(this.items); }
  push(it) { this.items.push(it); this.redo = []; this.put(it); this.changed(); }
  undo() { if (this.items.length > (this.floor || 0)) { this.redo.push(this.items.pop()); this.redraw(); this.changed(); snd.page(); } }
  again() { if (this.redo.length) { this.items.push(this.redo.pop()); this.redraw(); this.changed(); snd.page(); } }
  clear() { if (this.items.length > (this.floor || 0)) { this.redo = this.items.splice(this.floor || 0).reverse(); this.redraw(); this.changed(); snd.page(); toast('Page cleared. Redo brings it back.'); } }
  width() { return [3, 6, 11][this.size]; }
  inside(p) { const r = this.rect; return p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h; }
  down(p) {
    if (!this.inside(p)) return false;
    if (this.tool === 'fill') {
      const f = bucket(this.items, this.rect, p.x, p.y, this.c, this.leak);
      if (f === 'leak') { toast('The paint would run out! Look for a gap in the line.'); snd.oops(); } else if (f && f.loops.length) { this.push(f); snd.pop(); }
    } else if (this.tool === 'erase') this.rub(p);
    else this.cur = startStroke(this.tool, this.c, this.width(), p);
    return true;
  }
  move(p) {
    if (this.tool === 'erase') return this.rub(p); if (!this.cur) return;
    const r = this.rect; p = { x: clamp(p.x, r.x + 2, r.x + r.w - 2), y: clamp(p.y, r.y + 2, r.y + r.h - 2), pr: p.pr }; scratch(addPoint(this.cur, p), p.pr);
  }
  up(p) { if (!this.cur) return; const s = endStroke(this.cur); this.cur = null; this.push(s); }
  rub(p) {
    const lim = this.width() * 1.4 + 6;
    for (const over of [1, 0]) for (let i = this.items.length - 1; i >= (this.floor || 0); i--) {
      const it = this.items[i]; if (!it.p || isUnder(it) === !!over) continue; const q = it.p, ex = lim + (it.k === 'mark' ? it.w * 1.5 : 0);
      for (let j = 0; j < q.length; j += 3) if (j ? segDist(p.x, p.y, q[j - 3], q[j - 2], q[j], q[j + 1]) < ex : hyp(q[0] - p.x, q[1] - p.y) < ex) { this.items.splice(i, 1); this.redraw(); this.changed(); snd.drop(); return; }
    }
    if (!pen.down || this.rubbed === clock) return;
    const t = ctx; for (let i = this.items.length - 1; i >= (this.floor || 0); i--) { const it = this.items[i]; if (it.k !== 'fill') continue; const f = new Path2D(); for (const l of it.loops) { f.moveTo(l[0], l[1]); for (let j = 2; j < l.length; j += 2) f.lineTo(l[j], l[j + 1]); f.closePath(); } t.setTransform(1, 0, 0, 1, 0, 0); if (t.isPointInPath(f, p.x, p.y, 'evenodd')) { this.rubbed = clock; this.items.splice(i, 1); this.redraw(); this.changed(); snd.drop(); pen.down = false; return; } }
  }
  key(e) { if (e.code === 'KeyZ') e.shiftKey ? this.again() : this.undo(); if (e.code === 'KeyY') this.again(); if (e.code === 'KeyE') this.setTool('erase'); if (e.code === 'KeyB') this.setTool('pen'); if (e.code === 'KeyG') this.setTool('fill'); }
  draw(g, paper = true) {
    const r = this.rect;
    if (paper) { g.fillStyle = 'rgba(20,14,50,.28)'; g.fillRect(r.x + 9, r.y + 11, r.w, r.h); g.fillStyle = this.bg; g.fillRect(r.x, r.y, r.w, r.h); }
    g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip(); if (this.guide) this.guide(g);
    const c = this.cur, u = c && isUnder(c); g.drawImage(this.lo, 0, 0, W, H); if (u) drawStroke(g, c); g.drawImage(this.hi, 0, 0, W, H); if (c && !u) drawStroke(g, c); g.restore();
    if (paper) { g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(r.x, r.y, r.w, r.h); }
  }
  setTool(t) { this.tool = t; this.paint(); }
  paint() { if (!this.bar) return; for (const b of this.bar.querySelectorAll('[data-t]')) b.classList.toggle('on', b.dataset.t === this.tool); for (const b of this.side.querySelectorAll('[data-c]')) b.classList.toggle('on', b.dataset.c === this.c); for (const b of this.side.querySelectorAll('[data-s]')) b.classList.toggle('on', +b.dataset.s === this.size); }
  toolbar(extra = []) {
    const t = (n, l) => { const b = btn(l, () => this.setTool(n), 'ic', n); b.dataset.t = n; return b; };
    const own = Object.keys(BRUSHES).filter(k => k === 'pen' || k === 'mark' || save.tricks.includes(k));
    this.bar = el('div', { className: 'bar tools' }, ...own.map(k => t(k, BRUSHES[k])), t('fill', 'Paint bucket'), t('erase', 'Eraser'), ...extra.map(x => t(...x)), el('i', {}), btn('Undo', () => this.undo(), 'ic', 'undo'), btn('Redo', () => this.again(), 'ic', 'redo'), btn('Clear the page', () => this.clear(), 'ic', 'clear'));
    this.side = el('div', { className: 'bar paint' }, ...COLORS.map((c, i) => { const b = el('button', { type: 'button', className: 'sw', title: 'Colour ' + (i + 1), style: 'background:' + c, on: () => { this.c = c; if (this.tool === 'erase' || this.tool === 'move') this.tool = 'pen'; this.paint(); } }); b.setAttribute('aria-label', 'Colour ' + (i + 1)); b.dataset.c = c; return b; }), ...[0, 1, 2].map(i => { const b = el('button', { type: 'button', className: 'sz', title: ['Thin', 'Medium', 'Thick'][i], on: () => { this.size = i; this.paint(); } }, el('u', { style: `width:${[6, 13, 22][i]}px;height:${[6, 13, 22][i]}px` })); b.setAttribute('aria-label', ['Thin', 'Medium', 'Thick'][i]); b.dataset.s = i; return b; }));
    ui.append(this.bar, this.side); this.paint();
  }
}

/* ---------- skeletons ---------- */
/* a, b = ends of the bone, r = how fat that part is, v = the point it turns around. Feet are at 0,0 and up is negative. */
const BONES = [
  { n: 'body', a: [0, -70], b: [0, -126], r: 27, v: [0, -70] }, { n: 'head', up: 'body', a: [0, -165], b: [0, -205], r: 50, v: [0, -140] }, { n: 'ears', up: 'head', a: [-34, -282], b: [34, -282], r: 16, v: [0, -244] },
  { n: 'aL', up: 'body', a: [-30, -122], b: [-62, -118], r: 9, v: [-26, -122] }, { n: 'aL2', up: 'aL', a: [-66, -118], b: [-108, -114], r: 14, v: [-64, -118] }, { n: 'aR', up: 'body', a: [30, -122], b: [62, -118], r: 9, v: [26, -122] }, { n: 'aR2', up: 'aR', a: [66, -118], b: [108, -114], r: 14, v: [64, -118] },
  { n: 'lL', a: [-16, -58], b: [-21, -36], r: 11, v: [-15, -64] }, { n: 'lL2', up: 'lL', a: [-22, -30], b: [-28, -4], r: 14, v: [-21, -33] }, { n: 'lR', a: [16, -58], b: [21, -36], r: 11, v: [15, -64] }, { n: 'lR2', up: 'lR', a: [22, -30], b: [28, -4], r: 14, v: [21, -33] },
  { n: 't1', up: 'body', a: [-36, -64], b: [-62, -56], r: 7, v: [-20, -68] }, { n: 't2', up: 't1', a: [-68, -58], b: [-112, -72], r: 14, v: [-64, -56] }
];
const PAL_BONES = [
  { n: 'body', a: [0, -52], b: [0, -58], r: 48, v: [0, 0] }, { n: 'wL', up: 'body', a: [-66, -72], b: [-118, -112], r: 16, v: [-48, -66] }, { n: 'wR', up: 'body', a: [66, -72], b: [118, -112], r: 16, v: [48, -66] }, { n: 'eL', up: 'body', a: [-26, -122], b: [-34, -152], r: 10, v: [-24, -102] }, { n: 'eR', up: 'body', a: [26, -122], b: [34, -152], r: 10, v: [24, -102] }
];
function skin(x, y, bones) { const w = bones.map(b => { const d = Math.max(0, segDist(x, y, b.a[0], b.a[1], b.b[0], b.b[1]) - b.r) + 3; return 1 / (d * d * d * d); }), s = w.reduce((a, b) => a + b, 0); return w.map(v => v / s); }
/* attach every point of a drawing to the bones. A stroke mostly on one part sticks to that part. */
function rig(items, toX, toY, bones, S) {
  const one = (pts, st, stick) => {
    const W0 = []; const mean = new Array(bones.length).fill(0), n = pts.length / st;
    for (let i = 0; i < pts.length; i += st) { const w = skin(toX(pts[i]), toY(pts[i + 1]), bones); W0.push(w); w.forEach((v, j) => mean[j] += v / n); }
    if (stick) for (const w of W0) { let s = 0; w.forEach((v, j) => { w[j] = v * Math.pow(.02 + mean[j], 1.4); s += w[j]; }); w.forEach((v, j) => w[j] = v / s); }
    return { pts, st, w: W0 };
  };
  return items.filter(it => it.p || it.loops).map(it => it.p ? { it, parts: [one(it.p, 3, true)] } : { it, parts: it.loops.map(l => one(dense(l), 2, false)) }).map(r => (r.S = S, r));
}
function dense(l) { const o = []; for (let i = 0; i < l.length; i += 2) { const j = (i + 2) % l.length, d = hyp(l[j] - l[i], l[j + 1] - l[i + 1]), n = Math.max(1, Math.ceil(d / 14)); for (let k = 0; k < n; k++) o.push(lerp(l[i], l[j], k / n), lerp(l[i + 1], l[j + 1], k / n)); } return o; }
/* pose: {bone: angle, dx, dy, rot, sx, sy} -> one matrix per bone */
function solve(bones, pose) {
  const M = {}, c0 = Math.cos(pose.rot || 0), s0 = Math.sin(pose.rot || 0), sx = pose.sx || 1, sy = pose.sy || 1, root = [c0 * sx, s0 * sx, -s0 * sy, c0 * sy, pose.dx || 0, pose.dy || 0];
  return bones.map(b => { const p = b.up ? M[b.up] : root, a = pose[b.n] || 0, c = Math.cos(a), s = Math.sin(a), [vx, vy] = b.v, tx = vx - c * vx + s * vy, ty = vy - s * vx - c * vy; return M[b.n] = [p[0] * c + p[2] * s, p[1] * c + p[3] * s, -p[0] * s + p[2] * c, -p[1] * s + p[3] * c, p[0] * tx + p[2] * ty + p[4], p[1] * tx + p[3] * ty + p[5]]; });
}
function pose(rigged, mats, toX, toY, S) {
  return rigged.map(({ it, parts }) => {
    const out = parts.map(({ pts, st, w }) => { const o = new Array(pts.length); for (let i = 0, k = 0; i < pts.length; i += st, k++) { const x = toX(pts[i]), y = toY(pts[i + 1]), ww = w[k]; let X = 0, Y = 0; for (let j = 0; j < ww.length; j++) if (ww[j] > .004) { const m = mats[j]; X += ww[j] * (m[0] * x + m[2] * y + m[4]); Y += ww[j] * (m[1] * x + m[3] * y + m[5]); } o[i] = X; o[i + 1] = Y; if (st === 3) o[i + 2] = pts[i + 2]; } return o; });
    return it.p ? { k: it.k, c: it.c, w: it.w / S, p: out[0], u: it.u } : { k: 'fill', c: it.c, loops: out, base: it.base };
  });
}
const HP = { S: 2.2, x: 640, y: 742 };             // where the hero sits on the drawing page
const hx = x => (x - HP.x) / HP.S, hy = y => (y - HP.y) / HP.S;
const BK = 1.05, BOX = { x: -200, y: -372, w: 400, h: 400 };      // baked frame: pixels per unit, and the area kept
const DOWN = 1.05;
const ANIM = {
  idle: [8, t => ({ aL: -DOWN + Math.sin(t) * .06, aR: DOWN - Math.sin(t) * .06, aL2: -.15, aR2: .15, head: Math.sin(t) * .035, ears: Math.sin(t - .8) * .08, t1: Math.sin(t) * .16, t2: Math.sin(t - .7) * .25, sy: 1 + Math.sin(t) * .013, sx: 1 - Math.sin(t) * .008 })],
  run: [10, t => { const s = Math.sin(t), c = Math.cos(t); return { rot: .1, dy: -Math.abs(c) * 9, lL: -s * .85, lL2: .25 + Math.max(0, c) * 1.1, lR: s * .85, lR2: .25 + Math.max(0, -c) * 1.1, aL: -DOWN - .1 + s * .75, aR: DOWN + .1 - s * .75, aL2: -.75, aR2: -.65, head: -.05 + Math.sin(t * 2) * .03, ears: -.22 + Math.sin(t * 2) * .12, t1: .25 + Math.sin(t * 2) * .16, t2: .2 + Math.sin(t * 2 - .8) * .28 }; }],
  jump: [1, () => ({ rot: .05, lL: -.75, lL2: 1.15, lR: .3, lR2: .55, aL: .55, aR: -.75, aL2: .3, aR2: -.3, head: -.08, ears: .12, t1: -.35, t2: -.4, sy: 1.05, sx: .97 })],
  fall: [1, () => ({ lL: -.35, lL2: .3, lR: .4, lR2: -.15, aL: .75, aR: -.75, aL2: .35, aR2: -.35, head: .06, ears: -.3, t1: .55, t2: .5 })],
  atk: [5, (t, i) => { const a = [-1.9, -1.2, 0, .42, .3][i]; return { rot: [-.1, -.04, .14, .17, .1][i], aR: a, aR2: [-.6, -.3, 0, .1, .1][i], aL: -.8 - i * .1, aL2: -.5, lL: .3, lR: -.4, lR2: .3, head: .04, ears: [.15, .2, -.3, -.2, 0][i], t1: .3, t2: [.3, .1, -.3, -.3, 0][i] }; }],
  hurt: [1, () => ({ rot: -.28, aL: .5, aR: -.4, aL2: .6, aR2: -.6, lL: -.5, lR: -.7, lR2: .5, head: -.2, ears: .4, t1: -.4, t2: -.6 })],
  cheer: [8, t => ({ dy: -Math.max(0, Math.sin(t)) * 26, aL: .95 + Math.sin(t * 2) * .18, aR: -.95 - Math.sin(t * 2) * .18, aL2: .35, aR2: -.35, lL: Math.max(0, Math.sin(t)) * .3, lR: -Math.max(0, Math.sin(t)) * .3, head: Math.sin(t) * .1, ears: Math.cos(t) * .22, t1: Math.sin(t * 2) * .35, t2: Math.sin(t * 2 - .6) * .5, sy: 1 + Math.min(0, Math.sin(t)) * .07 })],
  look: [8, t => ({ aL: -.5, aL2: 1.3 + Math.sin(t) * .1, aR: .5, aR2: -1.3 - Math.sin(t) * .1, head: Math.sin(t) * .16, ears: Math.sin(t - .5) * .16, t1: Math.sin(t) * .2, t2: Math.sin(t) * .3 })]
};
function bakeOne(g, posed, S) {
  g.lineJoin = 'round'; const base = posed.filter(p => p.base); for (const b of base) { g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 9; drawFill(g, b); g.beginPath(); for (const l of b.loops) { g.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 2) g.lineTo(l[i], l[i + 1]); g.closePath(); } g.stroke(); }
  drawItems(g, posed.filter(p => !p.base));
}
/* turn a finished hero drawing into animation frames */
function bakeHero(items) {
  const rect = { x: 230, y: 20, w: 820, h: 760 }, shape = { k: 'fill', c: '#fff', loops: cutout(items, rect).loops, base: true }, r = rig([shape, ...items], hx, hy, BONES, HP.S), out = {};
  for (const n in ANIM) { const [N, f] = ANIM[n]; out[n] = []; for (let i = 0; i < N; i++) { const mats = solve(BONES, f(i / N * TAU, i)), c = layer(BOX.w, BOX.h, BK), m = mats[6]; c.g.translate(-BOX.x, -BOX.y); bakeOne(c.g, pose(r, mats, hx, hy, HP.S)); const at = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]], h = at(108, -114), e = at(66, -118); c.hand = [h[0], h[1], n === 'atk' ? Math.atan2(h[1] - e[1], h[0] - e[0]) : (n === 'run' ? -.75 : n === 'cheer' ? -1.3 : -1.05) + Math.sin(i / N * TAU) * .06]; out[n].push(c); } }
  return out;
}
const HU = .47;                                     // hero units -> game pixels
function drawHero(g, fr, x, y, dir, scale = HU, weapon, squash = 1) {
  g.save(); g.translate(x, y); g.scale(scale * dir / Math.sqrt(squash), scale * squash);
  const w = () => { if (!weapon) return; g.save(); g.translate(fr.hand[0], fr.hand[1]); g.rotate(fr.hand[2]); const k = weapon.k / scale; g.scale(k, k); g.drawImage(weapon.cv, weapon.ox, weapon.oy, weapon.w, weapon.h); g.restore(); };
  w(); g.drawImage(fr, BOX.x, BOX.y, BOX.w, BOX.h); g.restore();
}

/* ---------- sidekick ---------- */
const PP = { S: 3.4, x: 640, y: 640 }, qx = x => (x - PP.x) / PP.S, qy = y => (y - PP.y) / PP.S, PB = { x: -160, y: -190, w: 320, h: 220 };
function readPal(items) {
  let L = 0, Rr = 0, top = 0; for (const it of items) for (const l of it.p ? [it.p] : it.loops || []) { const st = it.p ? 3 : 2; for (let i = 0; i < l.length; i += st) { const x = qx(l[i]), y = qy(l[i + 1]); if (y < -48 && x < -64) L++; if (y < -48 && x > 64) Rr++; if (y < -118 && Math.abs(x) < 64) top++; } }
  const c = cutout(items, { x: 230, y: 30, w: 820, h: 740 }); let belly = 0; for (let i = 0; i < c.mask.length; i++) if (c.mask[i]) { const x = qx((i % c.w - 20) / c.q + 230), y = qy(((i / c.w | 0) - 20) / c.q + 30); if (Math.abs(x) < 62 && y > -108 && y < 4) belly++; }
  belly = belly / c.q / c.q / PP.S / PP.S; const wings = L > 5 && Rr > 5, ears = top > 7, bounce = belly > 6200 || (!wings && !ears); return { wings, ears, bounce };
}
function bakePal(items) {
  const shape = { k: 'fill', c: '#fff', loops: cutout(items, { x: 230, y: 30, w: 820, h: 740 }).loops, base: true }, r = rig([shape, ...items], qx, qy, PAL_BONES, PP.S), out = [];
  for (let i = 0; i < 8; i++) { const t = i / 8 * TAU, c = layer(PB.w, PB.h, 1.05); c.g.translate(-PB.x, -PB.y); bakeOne(c.g, pose(r, solve(PAL_BONES, { sy: 1 + Math.sin(t) * .06, sx: 1 - Math.sin(t) * .05, wL: Math.sin(t) * .55, wR: -Math.sin(t) * .55, eL: Math.sin(t - .6) * .16, eR: -Math.sin(t - .6) * .16 }), qx, qy, PP.S)); out.push(c); } return out;
}

/* ---------- weapon: its shape decides its power ---------- */
const GRIP = { x: 380, y: 400 }, WK = .2;
function readWeapon(items) {
  const rect = { x: 230, y: 30, w: 820, h: 740 }, c = cutout(items, rect), pts = c.loops.flatMap(l => { const o = []; for (let i = 0; i < l.length; i += 2) o.push([l[i], l[i + 1]]); return o; });
  if (!pts.length) return null; const b = bounds(pts), reach = Math.max(...pts.map(p => hyp(p[0] - GRIP.x, p[1] - GRIP.y)));
  /* judge the far end on its own: a frying pan is a circle on a stick */
  const m = new Uint8Array(c.mask.length); for (let i = 0; i < m.length; i++) if (c.mask[i] && (i % c.w - 20) / c.q + rect.x > GRIP.x + reach * .42) m[i] = 1;
  let round = 0, spikes = 0; const loops = maskLoops(m, c.w, c.h, 2.2).sort((a, z) => loopStats(z).area - loopStats(a).area);
  if (loops[0]) { const s = loopStats(loops[0]); round = Math.min(1, 4 * Math.PI * s.area / s.per / s.per); const l = loops[0], n = l.length / 2; for (let i = 0; i < n; i++) { const A = [l[(i - 1 + n) % n * 2], l[(i - 1 + n) % n * 2 + 1]], B = [l[i * 2], l[i * 2 + 1]], C = [l[(i + 1) % n * 2], l[(i + 1) % n * 2 + 1]]; let d = Math.atan2(C[1] - B[1], C[0] - B[0]) - Math.atan2(B[1] - A[1], B[0] - A[0]); d = Math.atan2(Math.sin(d), Math.cos(d)); if (d > 1.2 && hyp(A[0] - B[0], A[1] - B[1]) > 6 && hyp(C[0] - B[0], C[1] - B[1]) > 6) spikes++; } }
  const st = { reach: clamp(reach / 640, 0, 1), heft: clamp(c.area / 110000, 0, 1), bounce: round > .7 && spikes < 5, spiky: spikes >= 5 };
  const A = st.spiky ? ['Prickly', 'Spiky', 'Grumpy'] : st.bounce ? ['Boingy', 'Bouncy', 'Bonky'] : st.heft > .6 ? ['Mega', 'Chonky', 'Thundering'] : st.reach > .75 ? ['Extra Long', 'Far-Away', 'Noodly'] : ['Tiny', 'Sneaky', 'Polite'];
  const B = st.heft > .6 ? ['Whomper', 'Flattener', 'Clobberer'] : st.reach > .75 ? ['Poker', 'Wand', 'Swisher'] : ['Tickler', 'Bopper', 'Whacker']; const h = Math.round(c.area) ; st.name = A[h % 3] + ' ' + B[(h >> 2) % 3]; return st;
}
function bakeWeapon(items) {
  const cut = cutout(items, { x: 230, y: 30, w: 820, h: 740 }), pts = cut.loops.flatMap(l => { const o = []; for (let i = 0; i < l.length; i += 2) o.push([l[i], l[i + 1]]); return o; }); if (!pts.length) return null;
  const b = bounds(pts), c = layer(b.w + 60, b.h + 60, .5); c.g.translate(30 - b.x, 30 - b.y); c.g.lineJoin = 'round'; c.g.strokeStyle = '#fff'; c.g.lineWidth = 26; const f = { k: 'fill', c: '#fff', loops: cut.loops }; c.g.beginPath(); for (const l of cut.loops) { c.g.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 2) c.g.lineTo(l[i], l[i + 1]); c.g.closePath(); } c.g.stroke(); drawFill(c.g, f); drawItems(c.g, items);
  return { cv: c, ox: b.x - 30 - GRIP.x, oy: b.y - 30 - GRIP.y, w: b.w + 60, h: b.h + 60, k: WK };
}

/* ---------- ready-made characters, for anyone who wants to play before drawing ---------- */
function build(list, X, Y, S) {
  const out = []; for (const [d, c, w = 5, k] of list) {
    const pts = samplePath(d, 3).map(([x, y]) => [X + x * S, Y + y * S]); if (c && k !== 'line') out.push({ k: 'fill', c, loops: [rdp(pts, .7).flat()] });
    if (w) out.push({ k: 'pen', u: 1, c: k === 'line' ? c : INK, w, p: pts.flatMap(([x, y], i) => [x, y, 45 + 18 * Math.sin(i / pts.length * Math.PI)]) });
  } return out;
}
const oval = (x, y, a, b = a) => `M${x - a} ${y}a${a} ${b} 0 1 0 ${a * 2} 0a${a} ${b} 0 1 0 ${-a * 2} 0`;
const READY = {
  fern: () => build([
    ['M-22 -76C-44 -78 -60 -86 -84 -88C-112 -90 -128 -76 -130 -62C-118 -44 -88 -36 -66 -40C-48 -44 -34 -54 -20 -58Z', '#ff8a3c'], ['M-104 -87C-120 -83 -128 -74 -130 -62C-122 -50 -110 -44 -98 -41C-104 -52 -94 -60 -104 -68C-96 -75 -104 -80 -104 -87Z', '#fff3dc', 3],
    ['M-26 -34L-12 -34L-12 -62L-24 -62Z', '#2f3a6b', 4], ['M26 -34L12 -34L12 -62L24 -62Z', '#2f3a6b', 4], ['M-46 0C-52 -16 -40 -36 -26 -36L-10 -36L-10 0Z', '#e8493f'], ['M46 0C52 -16 40 -36 26 -36L10 -36L10 0Z', '#e8493f'],
    ['M-28 -128L-104 -124C-120 -124 -120 -104 -104 -104L-28 -108Z', '#3b8f7a', 4], ['M28 -128L104 -124C120 -124 120 -104 104 -104L28 -108Z', '#3b8f7a', 4], [oval(-110, -114, 12), '#ff8a3c', 4], [oval(110, -114, 12), '#ff8a3c', 4],
    ['M-30 -132C-36 -100 -40 -74 -42 -58L42 -58C40 -74 36 -100 30 -132Z', '#3b8f7a'], ['M-34 -92L34 -92L36 -80L-36 -80Z', '#ffd43a', 3],
    ['M-56 -222C-62 -262 -54 -292 -44 -304C-26 -290 -12 -268 -6 -246Z', '#ff8a3c'], ['M56 -222C62 -262 54 -292 44 -304C26 -290 12 -268 6 -246Z', '#ff8a3c'], ['M-46 -236C-50 -262 -46 -276 -41 -284C-32 -272 -24 -260 -20 -248Z', '#2a2440', 0], ['M46 -236C50 -262 46 -276 41 -284C32 -272 24 -260 20 -248Z', '#2a2440', 0],
    ['M0 -254C-46 -254 -68 -226 -68 -192C-68 -160 -30 -138 0 -138C30 -138 68 -160 68 -192C68 -226 46 -254 0 -254Z', '#ff8a3c'], ['M-66 -184C-46 -180 -20 -190 0 -170C20 -190 46 -180 66 -184C62 -158 28 -138 0 -138C-28 -138 -62 -158 -66 -184Z', '#fff3dc', 0],
    ['M-52 -236C-34 -266 30 -270 54 -234C36 -238 30 -232 22 -222C14 -232 -2 -236 -12 -220C-20 -232 -36 -238 -52 -236Z', '#d6532a', 3],
    [oval(-28, -192, 12, 17), '#1b1730', 2], [oval(28, -192, 12, 17), '#1b1730', 2], [oval(-24, -199, 5, 6), '#fff', 0], [oval(32, -199, 5, 6), '#fff', 0], [oval(-32, -184, 3), '#8fd8ff', 0], [oval(24, -184, 3), '#8fd8ff', 0], ['M-5 -170L5 -170L0 -164Z', '#1b1730', 2], ['M-11 -157Q-4 -151 0 -158Q4 -151 11 -157', INK, 4, 'line'], [oval(-48, -170, 8, 4), '#ff9f9f', 0], [oval(48, -170, 8, 4), '#ff9f9f', 0]
  ], HP.x, HP.y, HP.S),
  pan: () => build([['M-40 -9L250 -12L250 12L-40 9Z', '#7a4a2b', 6], [oval(340, 0, 108), '#4b5470', 8], [oval(340, 0, 78), '#6d7899', 4], ['M290 -34Q318 -62 352 -56', '#fff', 8, 'line']], GRIP.x, GRIP.y, 1),
  mochi: () => build([
    ['M-46 -78C-90 -128 -130 -128 -132 -108C-128 -80 -92 -60 -48 -58Z', '#bfe9ff', 5], ['M46 -78C90 -128 130 -128 132 -108C128 -80 92 -60 48 -58Z', '#bfe9ff', 5], ['M-38 -96C-42 -126 -38 -146 -30 -150C-20 -140 -14 -122 -12 -106Z', '#fff', 5], ['M38 -96C42 -126 38 -146 30 -150C20 -140 14 -122 12 -106Z', '#fff', 5],
    ['M0 -108C-42 -108 -58 -74 -56 -44C-54 -14 -30 0 0 0C30 0 54 -14 56 -44C58 -74 42 -108 0 -108Z', '#fff', 6], [oval(-20, -62, 7, 10), INK, 2], [oval(20, -62, 7, 10), INK, 2], [oval(-18, -66, 2.5), '#fff', 0], [oval(22, -66, 2.5), '#fff', 0], ['M-8 -46Q0 -38 8 -46', INK, 4, 'line'], [oval(-34, -48, 8, 5), '#ffb3c7', 0], [oval(34, -48, 8, 5), '#ffb3c7', 0]
  ], PP.x, PP.y, PP.S)
};

/* the player's current cast, baked once and reused */
const cast = { hero: null, weapon: null, pal: null, stats: null, can: null };
async function loadCast() {
  const id = save.hero, h = id && await artGet('hero:' + id); const hero = h && h.items || READY.fern(), w = await artGet('weapon'), p = await artGet('pal');
  cast.items = hero; cast.hero = bakeHero(hero); cast.name = h ? h.name : 'Fern'; const wi = w || READY.pan(), pi = p || READY.mochi(); cast.weapon = bakeWeapon(wi); cast.stats = readWeapon(wi); cast.pal = bakePal(pi); cast.can = readPal(pi);
}
