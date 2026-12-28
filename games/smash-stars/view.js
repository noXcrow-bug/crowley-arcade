/* Smash Stars: everything you see. three.js r128. One renderer, one or two views. */
(function () {
'use strict';
const { W, L, H, B, CRUMB, solid, WEP } = SS, V3 = THREE.Vector3;
const TEAM = [{ c: 0x2f7dff, d: 0x1a4bb0, l: '#6fb1ff', n: 'Blue' }, { c: 0xff7a1f, d: 0xb84a0c, l: '#ffab5e', n: 'Orange' }];
const rnd = (a, b) => a + Math.random() * (b - a), lerp = (a, b, t) => a + (b - a) * t;
let seed = 7; const rs = () => (seed = seed * 16807 % 2147483647) / 2147483647;

/* ---------------- block pictures: painted into one sheet, each with a border so they don't bleed ---------------- */
const TS = 128, PADP = 16, CELL = TS + PADP * 2, COLS = 6;
const T = { grassT: 0, grassS: 1, dirt: 2, rock: 3, cobble: 4, plank: 5, logS: 6, logT: 7, hay: 8, brick: 9, sand: 10, stoneS: 11, stoneT: 12, snow: 13, ice: 14, leaf: 15, roof: 16, lamp: 17, red: 18, path: 19, keep: 20, snowS: 21, hayT: 22 };
/* block: [top, side] */
const FACE = []; FACE[B.GRASS] = [T.grassT, T.grassS]; FACE[B.DIRT] = [T.dirt, T.dirt]; FACE[B.ROCK] = [T.rock, T.rock]; FACE[B.COBBLE] = [T.cobble, T.cobble]; FACE[B.PLANK] = [T.plank, T.plank]; FACE[B.LOG] = [T.logT, T.logS]; FACE[B.HAY] = [T.hayT, T.hay]; FACE[B.BRICK] = [T.brick, T.brick]; FACE[B.SAND] = [T.sand, T.red]; FACE[B.SANDSTONE] = [T.stoneT, T.stoneS]; FACE[B.SNOW] = [T.snow, T.snowS]; FACE[B.ICE] = [T.ice, T.ice]; FACE[B.LEAF] = [T.leaf, T.leaf]; FACE[B.ROOF] = [T.roof, T.roof]; FACE[B.LAMP] = [T.lamp, T.lamp]; FACE[B.REDROCK] = [T.red, T.red]; FACE[B.PATH] = [T.path, T.dirt]; FACE[B.KEEP] = [T.keep, T.keep];
function atlas() {
  const cv = document.createElement('canvas'); cv.width = CELL * COLS; cv.height = CELL * 4; const c = cv.getContext('2d');
  const tile = document.createElement('canvas'); tile.width = tile.height = TS; const g = tile.getContext('2d');
  const fill = (a, b) => { const q = g.createLinearGradient(0, 0, 0, TS); q.addColorStop(0, a); q.addColorStop(1, b || a); g.fillStyle = q; g.fillRect(0, 0, TS, TS); };
  const spots = (n, cols, a, b, al) => { for (let i = 0; i < n; i++) { g.globalAlpha = al; g.fillStyle = cols[i % cols.length]; const x = rs() * TS, y = rs() * TS, r = a + rs() * (b - a), h = r * (.6 + rs() * .5); for (const ox of [-TS, 0, TS]) for (const oy of [-TS, 0, TS]) { g.beginPath(); g.ellipse(x + ox, y + oy, r, h, 0, 0, 7); g.fill(); } } g.globalAlpha = 1; };
  const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill(); };
  /* a raised stone: dark gap, body, lit top edge */
  const stone = (x, y, w, h, r, body, hi, lo) => { g.fillStyle = lo; rr(x + 2, y + 3, w - 4, h - 5, r); g.fillStyle = hi; rr(x + 2, y + 2, w - 4, h - 7, r); g.fillStyle = body; rr(x + 3, y + 6, w - 6, h - 13, Math.max(1, r - 2)); };
  const mix = (a, b, t) => { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16), f = s => Math.round(lerp(p >> s & 255, q >> s & 255, t)); return '#' + ((1 << 24) + (f(16) << 16) + (f(8) << 8) + f(0)).toString(16).slice(1); };
  const rows = (gap, body, body2, hi, lo, rws, r) => { fill(gap); const h = TS / rws.length; rws.forEach((cut, i) => { let x = cut[0]; const w = cut.slice(1); w.forEach(v => { const k = mix(body, body2, rs()); for (const o of [0, -TS]) stone(x + o, i * h, v, h, r, k, mix(k, hi, .6), mix(k, lo, .65)); x += v; }); }); };
  const blades = (cols, n) => { for (let i = 0; i < n; i++) { g.strokeStyle = cols[i % cols.length]; g.lineWidth = 2.4; g.globalAlpha = .55; const x = rs() * TS, y = rs() * TS; for (const ox of [-TS, 0, TS]) for (const oy of [-TS, 0, TS]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + (rs() - .5) * 3, y + oy - 6 - rs() * 6); g.stroke(); } } g.globalAlpha = 1; };
  const D = {
    grassT() { fill('#7fb23f'); spots(14, ['#8fc14a', '#739f35'], 14, 30, .3); blades(['#a4d158', '#5f8f2c', '#92c44b'], 70); },
    grassS() { fill('#96683f', '#7d5433'); spots(20, ['#a97a4d', '#6f492b'], 4, 9, .6); g.fillStyle = '#7fb23f'; g.fillRect(0, 0, TS, 26); for (let x = 0; x < TS; x += 16) { g.beginPath(); g.ellipse(x + 8, 26, 9, 8 + (x * 7 % 9), 0, 0, 7); g.fill(); } g.fillStyle = '#9ccc52'; g.fillRect(0, 0, TS, 6); },
    dirt() { fill('#96683f', '#8a5e38'); spots(26, ['#a97a4d', '#6f492b'], 4, 10, .55); },
    rock() { fill('#8d9198'); spots(10, ['#9ea2a9', '#7b7f87'], 16, 34, .45); g.strokeStyle = 'rgba(70,74,84,.35)'; g.lineWidth = 3; for (let i = 0; i < 4; i++) { const y = 14 + i * 32; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(40, y + 10, 80, y - 12, 128, y); g.stroke(); } },
    cobble() { rows('#5d6068', '#a5a8ae', '#8a8e97', '#ffffff', '#3f424b', [[0, 44, 40, 44], [-20, 40, 46, 42], [0, 50, 36, 42]], 11); },
    plank() { rows('#5a3a1e', '#cf9554', '#b97e42', '#ffe2ae', '#5a3617', [[0, 128], [0, 128], [0, 128], [0, 128]], 3); g.fillStyle = 'rgba(80,48,20,.8)'; for (let i = 0; i < 4; i++) for (const x of [9, 119]) { g.beginPath(); g.arc(x, i * 32 + 15, 2.6, 0, 7); g.fill(); } g.strokeStyle = 'rgba(110,68,30,.35)'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(16, i * 32 + 18); g.bezierCurveTo(50, i * 32 + 10, 80, i * 32 + 24, 112, i * 32 + 15); g.stroke(); } },
    logS() { fill('#7d5230'); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#8f6039' : '#6b4426'; rr(i * 16 + 1, -8, 13, TS + 16, 5); g.fillStyle = 'rgba(255,220,170,.16)'; g.fillRect(i * 16 + 3, 0, 3, TS); } },
    logT() { fill('#7d5230'); for (const [r, k] of [[58, '#d9a866'], [46, '#c18f4f'], [38, '#dcae6e'], [27, '#c18f4f'], [20, '#dcae6e'], [9, '#b98344']]) { g.fillStyle = k; g.beginPath(); g.arc(64, 64, r, 0, 7); g.fill(); } },
    hay() { fill('#e8bd48'); g.lineWidth = 3; for (let i = 0; i < 90; i++) { g.strokeStyle = ['#f8da78', '#cf9d31', '#ffe794'][i % 3]; g.globalAlpha = .7; const x = rs() * TS, y = rs() * TS; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6 + rs() * 22, y + (rs() - .5) * 7); g.stroke(); } g.globalAlpha = 1; g.fillStyle = '#a3622c'; g.fillRect(0, 30, TS, 9); g.fillRect(0, 88, TS, 9); g.fillStyle = 'rgba(255,220,170,.35)'; g.fillRect(0, 30, TS, 3); g.fillRect(0, 88, TS, 3); },
    hayT() { fill('#efc858'); g.lineWidth = 3; for (let i = 0; i < 120; i++) { g.strokeStyle = ['#fbe28c', '#d3a338', '#fff0a8'][i % 3]; g.globalAlpha = .7; const x = rs() * TS, y = rs() * TS, a = rs() * 6.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14); g.stroke(); } g.globalAlpha = 1; },
    brick() { rows('#e2c9a8', '#cf6a4c', '#b65139', '#ffc7a0', '#6d2a1c', [[0, 64, 64], [-32, 64, 64, 64], [0, 64, 64], [-32, 64, 64, 64]], 4); },
    sand() { fill('#efcd8c'); spots(12, ['#f7dba0', '#e3bb76'], 16, 34, .4); spots(40, ['#fdeabf', '#cfa25f'], 1, 2.4, .7); },
    stoneS() { rows('#b98544', '#f0c98a', '#e2b26c', '#fff3cf', '#9a6830', [[0, 74, 54], [-30, 60, 68, 60]], 7); },
    stoneT() { fill('#f3d097'); spots(12, ['#fbe0b0', '#e2b776'], 14, 30, .4); g.strokeStyle = 'rgba(160,108,52,.4)'; g.lineWidth = 5; g.strokeRect(2, 2, TS - 4, TS - 4); },
    red() { fill('#d98f55', '#c97d47'); const k = ['#e6a269', '#bf6f3c', '#eeb27c', '#cc8149']; for (let i = 0; i < 6; i++) { g.fillStyle = k[i % 4]; g.globalAlpha = .7; const y = i * 21.3; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(40, y + 8, 88, y - 8, 128, y); g.lineTo(128, y + 11); g.bezierCurveTo(88, y + 4, 40, y + 20, 0, y + 11); g.fill(); } g.globalAlpha = 1; },
    snow() { fill('#f1f6ff'); spots(12, ['#ffffff', '#dbe6fa'], 16, 34, .55); spots(14, ['#ffffff'], 1.4, 2.6, 1); },
    snowS() { D.rock(); g.fillStyle = '#f4f8ff'; g.fillRect(0, 0, TS, 30); for (let x = 0; x < TS; x += 21.33) { g.beginPath(); g.ellipse(x + 10, 30, 12, 9 + (x * 5 % 11), 0, 0, 7); g.fill(); } },
    ice() { rows('#5fa5cf', '#b5e6fa', '#97d5f2', '#ffffff', '#4e93c4', [[0, 64, 64], [-32, 64, 64, 64]], 8); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 4; for (const p of [[14, 40, 34, 18], [82, 46, 96, 28], [44, 108, 62, 86]]) { g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[2], p[3]); g.stroke(); } },
    leaf() { fill('#c46a22'); spots(90, ['#f0953a', '#d9762a', '#f7b14e', '#a85318'], 7, 13, .9); },
    roof() { fill('#7c2a22'); for (let r = 0; r < 5; r++) for (let i = -1; i < 5; i++) { const x = i * 32 + (r % 2 ? 16 : 0), y = r * 25.6 - 4; g.fillStyle = '#6a211b'; rr(x + 1, y + 3, 30, 32, 9); g.fillStyle = mix('#d0503f', '#b84033', rs()); rr(x + 2, y, 28, 30, 9); g.fillStyle = 'rgba(255,205,170,.25)'; g.fillRect(x + 6, y + 4, 20, 3); } },
    lamp() { fill('#4a3222'); g.fillStyle = '#ffd76a'; rr(12, 12, 104, 104, 10); const q = g.createRadialGradient(64, 64, 4, 64, 64, 56); q.addColorStop(0, '#fffbe0'); q.addColorStop(1, 'rgba(255,190,70,0)'); g.fillStyle = q; g.fillRect(8, 8, 112, 112); g.fillStyle = '#4a3222'; g.fillRect(59, 0, 10, TS); g.fillRect(0, 59, TS, 10); },
    path() { fill('#c9a26a'); spots(26, ['#d9b680', '#b48b54'], 7, 14, .6); spots(12, ['#a9a496', '#c2bcae'], 6, 11, .8); },
    keep() { rows('#4e5a7a', '#93a1c2', '#7f8db0', '#e6eeff', '#3a4564', [[0, 66, 62], [-34, 64, 60, 66], [0, 58, 70]], 6); }
  };
  for (const n in T) { D[n](); const i = T[n], x = (i % COLS) * CELL, y = (i / COLS | 0) * CELL; c.save(); c.beginPath(); c.rect(x, y, CELL, CELL); c.clip(); for (const ox of [-1, 0, 1]) for (const oy of [-1, 0, 1]) c.drawImage(tile, x + PADP + ox * TS, y + PADP + oy * TS); c.restore(); }
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
const AT_W = CELL * COLS, AT_H = CELL * 4, blockMat = new THREE.MeshLambertMaterial({ map: atlas(), vertexColors: true });

/* ---------------- block meshes: hidden faces skipped, corners shaded ---------------- */
const DIRS = [ /* normal, corner origin, u, v */
  [[1, 0, 0], [1, 0, 1], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 1, 1], [1, 0, 0], [0, 0, -1]],
  [[0, -1, 0], [0, 0, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [0, 0, 0 + 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0]]];
const AO = [.52, .7, .86, 1];
function blockGeo(get, x0, x1, z0, z1, y0, y1) {
  const P = [], N = [], C = [], U = [], I = []; let n = 0;
  for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
    const b = get(x, y, z); if (!solid(b)) continue;
    const j = .94 + ((x * 73856093 ^ y * 19349663 ^ z * 83492791) >>> 0) % 100 / 900, glow = b === B.LAMP;
    for (const [nn, o, u, v] of DIRS) {
      if (solid(get(x + nn[0], y + nn[1], z + nn[2])) || (nn[1] < 0 && y === y0)) continue;
      const tx = FACE[b][nn[1] ? 0 : 1], cx = (tx % COLS) * CELL + PADP, cy = (tx / COLS | 0) * CELL + PADP, a = [];
      for (let q = 0; q < 4; q++) {
        const s = q === 1 || q === 2 ? 1 : 0, t = q > 1 ? 1 : 0;
        P.push(x + o[0] + u[0] * s + v[0] * t, y + o[1] + u[1] * s + v[1] * t, z + o[2] + u[2] * s + v[2] * t); N.push(...nn);
        U.push((cx + s * TS) / AT_W, 1 - (cy + (1 - t) * TS) / AT_H);
        const su = s * 2 - 1, sv = t * 2 - 1, bx = x + nn[0], by = y + nn[1], bz = z + nn[2];
        const s1 = solid(get(bx + u[0] * su, by + u[1] * su, bz + u[2] * su)), s2 = solid(get(bx + v[0] * sv, by + v[1] * sv, bz + v[2] * sv)), s3 = solid(get(bx + u[0] * su + v[0] * sv, by + u[1] * su + v[1] * sv, bz + u[2] * su + v[2] * sv));
        const k = glow ? 3 : s1 && s2 ? 0 : 3 - s1 - s2 - s3; a.push(k); const l = AO[k] * j * (glow ? 1.7 : 1); C.push(l, l, l);
      }
      if (a[0] + a[2] > a[1] + a[3]) I.push(n, n + 1, n + 2, n, n + 2, n + 3); else I.push(n + 1, n + 2, n + 3, n + 1, n + 3, n);
      n += 4;
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}

/* ---------------- chunky toy shapes ---------------- */
/* a box with soft round corners */
function soft(w, h, d, r, x, y, z, col, o) {
  o = o || {}; const n = o.n || 4, g = new THREE.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position, q = g.attributes.normal, v = new V3(), c = new V3(); r = Math.min(r, w / 2, h / 2, d / 2);
  for (let i = 0; i < p.count; i++) {
    /* push the inner grid lines out to where the rounding starts */
    v.fromBufferAttribute(p, i); const f = (t, s) => { const k = Math.abs(t) > .499 ? 1 : Math.abs(t) > .01 ? (1 - r / s) : 0; return Math.sign(t) * k * s; };
    v.set(f(v.x, w / 2), f(v.y, h / 2), f(v.z, d / 2)); if (o.taper) { const t = 1 - o.taper * (v.y / h + .5); v.x *= t; v.z *= t; }
    c.set(Math.max(-w / 2 + r, Math.min(w / 2 - r, v.x)), Math.max(-h / 2 + r, Math.min(h / 2 - r, v.y)), Math.max(-d / 2 + r, Math.min(d / 2 - r, v.z)));
    const m = v.clone().sub(c); if (m.lengthSq() > 1e-9) { m.normalize(); v.copy(c).addScaledVector(m, r); q.setXYZ(i, m.x, m.y, m.z); } p.setXYZ(i, v.x, v.y, v.z);
  }
  return tint(g, col, x, y, z, o);
}
function tint(g, col, x, y, z, o) {
  o = o || {}; if (g.index) g = g.toNonIndexed(); if (o.rx) g.rotateX(o.rx); if (o.ry) g.rotateY(o.ry); if (o.rz) g.rotateZ(o.rz); g.translate(x || 0, y || 0, z || 0);
  const k = new THREE.Color(col).convertSRGBToLinear(), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = k.r; a[i + 1] = k.g; a[i + 2] = k.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
}
const cyl = (r1, r2, h, x, y, z, col, o) => tint(new THREE.CylinderGeometry(r1, r2, h, (o && o.s) || 14), col, x, y, z, o), ball = (r, x, y, z, col, o) => { const g = new THREE.SphereGeometry(r, 14, 10); if (o && o.sc) g.scale(...o.sc); return tint(g, col, x, y, z, o); }, cone = (r, h, x, y, z, col, o) => tint(new THREE.ConeGeometry(r, h, (o && o.s) || 14), col, x, y, z, o);
const ring = (r, t, x, y, z, col, o) => tint(new THREE.TorusGeometry(r, t, 8, 20, (o && o.arc) || 6.3), col, x, y, z, o);
function glue(list) { let n = 0; list.forEach(g => n += g.attributes.position.count); const out = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const a = new Float32Array(n * 3); let o = 0; for (const g of list) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, 3)); } return out; }
const toyMat = () => new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 34, specular: 0x3a3a3a });
const toy = toyMat(), glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });

const STEEL = 0xb9c4d2, DARK = 0x39404d, GOLD = 0xffc53a, WOOD = 0x8d5a30;
/* hats: all look different, none change how hard you are to hit */
const HAT = {
  pot: t => [soft(.62, .2, .62, .09, 0, .2, 0, STEEL), ball(.31, 0, .28, 0, STEEL, { sc: [1, .72, 1] }), soft(.08, .5, .1, .03, 0, .2, .29, GOLD), cone(.1, .34, 0, .6, -.02, t.c), ball(.1, 0, .5, 0, t.c)],
  horns: t => [ball(.34, 0, .16, 0, 0x8b93a2, { sc: [1, .85, 1] }), ring(.33, .045, 0, .14, 0, GOLD, { rx: Math.PI / 2 }), cone(.1, .4, .42, .38, 0, 0xfff2d6, { rz: -.55 }), cone(.1, .4, -.42, .38, 0, 0xfff2d6, { rz: .55 }), cyl(.11, .13, .12, .33, .22, 0, GOLD, { rz: -1 }), cyl(.11, .13, .12, -.33, .22, 0, GOLD, { rz: 1 })],
  wizard: t => [cyl(.5, .52, .06, 0, .2, 0, 0x5a36b0, { s: 20 }), cone(.34, .8, 0, .6, 0, 0x6d45cf), cone(.12, .3, .1, 1.02, -.06, 0x6d45cf, { rz: -.7 }), cyl(.35, .35, .1, 0, .28, 0, GOLD, { s: 18 }), ball(.06, .2, 1.1, -.06, GOLD)],
  crown: t => { const a = [cyl(.35, .33, .2, 0, .26, 0, GOLD, { s: 20 })]; for (let i = 0; i < 6; i++) { const q = i * 1.047; a.push(cone(.09, .24, Math.sin(q) * .3, .44, Math.cos(q) * .3, GOLD, { s: 8 }), ball(.05, Math.sin(q) * .3, .58, Math.cos(q) * .3, i % 2 ? 0xff4f6d : 0x53d6ff)); } return a; },
  pumpkin: t => { const a = []; for (let i = 0; i < 8; i++) { const q = i * .785; a.push(ball(.24, Math.sin(q) * .17, .24, Math.cos(q) * .17, i % 2 ? 0xf58a1f : 0xe8761a, { sc: [1, 1.15, 1] })); } a.push(cyl(.05, .08, .2, 0, .56, 0, 0x4f7a2a, { rz: .2 })); return a; },
  bear: t => [ball(.37, 0, .14, -.04, 0x8a5733, { sc: [1, .9, 1] }), ball(.13, .28, .42, 0, 0x8a5733), ball(.13, -.28, .42, 0, 0x8a5733), ball(.08, .28, .42, .08, 0xe8b98a), ball(.08, -.28, .42, .08, 0xe8b98a), ball(.13, 0, .2, .32, 0xe8b98a), ball(.05, 0, .24, .44, 0x2b1d14)],
  frog: t => [ball(.37, 0, .12, -.04, 0x57b947, { sc: [1, .85, 1] }), ball(.14, .19, .42, .08, 0x57b947), ball(.14, -.19, .42, .08, 0x57b947), ball(.09, .19, .45, .17, 0xffffff), ball(.09, -.19, .45, .17, 0xffffff), ball(.045, .19, .45, .245, 0x111111), ball(.045, -.19, .45, .245, 0x111111)],
  bucket: t => [cyl(.33, .37, .5, 0, .24, 0, 0xa9b3bf, { s: 18 }), cyl(.375, .375, .06, 0, .02, 0, 0x7e8894, { s: 18 }), cyl(.34, .34, .05, 0, .47, 0, 0x7e8894, { s: 18 }), ring(.3, .025, 0, .2, .06, 0x7e8894, { rx: -.3 })],
  shark: t => [ball(.38, 0, .16, 0, 0x5b86a8, { sc: [1, .85, 1.1] }), cone(.18, .42, 0, .56, -.08, 0x5b86a8, { rx: -.35, s: 4 }), ...[-.2, -.1, 0, .1, .2].map(x => cone(.05, .12, x, .03, .36 - Math.abs(x) * .3, 0xffffff, { rx: Math.PI, s: 6 }))],
  unicorn: t => [ball(.37, 0, .14, -.02, 0xffffff, { sc: [1, .88, 1] }), cone(.09, .5, 0, .62, .16, 0xffd95a, { rx: .3 }), cone(.09, .2, .22, .46, 0, 0xffffff), cone(.09, .2, -.22, .46, 0, 0xffffff), ball(.14, 0, .42, -.18, 0xff7ac2), ball(.14, 0, .28, -.32, 0xb07aff), ball(.13, 0, .1, -.38, 0x6fd3ff)]
};
const CAPE = { team: null, red: 0xd8344a, night: 0x2a2f55, leaf: 0x4f9d3f, gold: 0xf0b429, pink: 0xff86c3, snow: 0xeaf4ff };
function weapon(id) {
  if (id === 'sword') return [soft(.115, .84, .04, .02, 0, .56, 0, 0xe6eef8), cone(.082, .16, 0, 1.03, 0, 0xe6eef8, { s: 4, ry: Math.PI / 4 }), soft(.03, .7, .055, .01, 0, .5, 0, 0xaab8ca), soft(.36, .075, .1, .03, 0, .13, 0, GOLD), cyl(.035, .035, .2, 0, .01, 0, 0x6b4124, { s: 8 }), ball(.06, 0, -.11, 0, GOLD)];
  if (id === 'bow') return [ring(.44, .035, 0, 0, -.12, WOOD, { arc: 2.3, rz: -1.15, }), ring(.44, .045, 0, 0, -.12, WOOD, { arc: .5, rz: -.25 })].map(g => (g.rotateY(-Math.PI / 2), g)).concat([soft(.07, .2, .09, .03, 0, 0, .33, 0x4a2c16)]);
  if (id === 'cross') return [soft(.1, .12, .8, .03, 0, 0, .1, WOOD), soft(.84, .07, .1, .03, 0, .05, .42, STEEL), soft(.07, .07, .22, .03, .42, .05, .36, STEEL, { ry: -.6 }), soft(.07, .07, .22, .03, -.42, .05, .36, STEEL, { ry: .6 }), soft(.05, .05, .5, .02, 0, .1, .25, GOLD)];
  if (id === 'cannon') return [cyl(.15, .17, .62, 0, .02, .2, DARK, { rx: Math.PI / 2 }), cyl(.2, .2, .12, 0, .02, .5, GOLD, { rx: Math.PI / 2 }), cyl(.19, .19, .08, 0, .02, 0, GOLD, { rx: Math.PI / 2 }), ball(.17, 0, .02, -.12, DARK), soft(.1, .22, .12, .03, 0, -.14, -.08, WOOD), cyl(.11, .11, .02, 0, .02, .565, 0x111111, { rx: Math.PI / 2 })];
  return [cyl(.04, .05, 1.25, 0, .05, 0, WOOD), ring(.15, .035, 0, .76, 0, GOLD), tint(new THREE.OctahedronGeometry(.13), 0xb77bff, 0, .76, 0), ball(.06, 0, -.58, 0, GOLD)];
}
const WG = {}, wGeo = id => WG[id] || (WG[id] = glue(weapon(id)));
/* forging a weapon turns a knight into someone else. Each returns the shapes that replace the armour; team colour stays
   on the biggest parts, and nobody gets easier or harder to hit. b: base colour of the face */
const SKIN = [0xf2c39b, 0xc98a5c, 0x8d5a3a, 0xe0a878];
const eyes = (z, y) => [ball(.05, .12, y, z, 0x1d1a24, { sc: [1, 1.35, .5] }), ball(.05, -.12, y, z, 0x1d1a24, { sc: [1, 1.35, .5] }), ball(.018, .135, y + .03, z + .025, 0xffffff), ball(.018, -.105, y + .03, z + .025, 0xffffff)];
const CLASS = {
  staff: { name: 'Wizard', make(t, b) { const HAIR = 0xf4f4fa; return {
    /* a robe to the floor, a big beard, and a hat with a bent tip */
    torso: [cyl(.27, .5, .74, 0, -.2, 0, t.c, { s: 18 }), cyl(.505, .52, .08, 0, -.56, 0, GOLD, { s: 18 }), soft(.58, .4, .42, .15, 0, .12, 0, t.c), soft(.13, .62, .06, .02, 0, -.12, .3, GOLD, { rx: -.2 }), ring(.31, .045, 0, -.06, 0, 0x5a36b0, { rx: Math.PI / 2 }), ball(.09, .2, -.16, .3, 0xb77bff)],
    face: [soft(.56, .54, .54, .24, 0, .16, 0, b), ball(.075, 0, .1, .3, b), ...eyes(.262, .19), soft(.15, .05, .08, .02, .13, .29, .27, HAIR, { rz: -.25 }), soft(.15, .05, .08, .02, -.13, .29, .27, HAIR, { rz: .25 }), ball(.2, 0, -.06, .23, HAIR, { sc: [1.15, .9, .6] }), cone(.17, .42, 0, -.26, .25, HAIR, { rx: Math.PI - .1 }), ball(.09, .1, .035, .3, HAIR, { sc: [1.3, .6, .7] }), ball(.09, -.1, .035, .3, HAIR, { sc: [1.3, .6, .7] }), ball(.27, 0, .06, -.12, HAIR, { sc: [1.05, 1, .8] })],
    hat: [cyl(.56, .6, .06, 0, .2, 0, t.d, { s: 24 }), cyl(.24, .37, .4, 0, .42, 0, t.c, { s: 18 }), cyl(.13, .24, .3, .03, .75, -.05, t.c, { rz: -.16, rx: -.16 }), cone(.13, .36, .13, 1.02, -.15, t.c, { rz: -.62, rx: -.3 }), cyl(.375, .385, .1, 0, .27, 0, GOLD, { s: 20 }), ball(.07, .24, 1.17, -.2, GOLD), tint(starGeo(.12, .055, .03), 0xffe27a, 0, .47, .33), tint(starGeo(.12, .055, .03), 0xffe27a, 0, .47, -.33)],
    leg: [soft(.2, .24, .22, .08, 0, -.12, 0, t.d), soft(.22, .15, .36, .07, 0, -.34, .06, 0x5a36b0)],
    arm: [ball(.15, 0, 0, 0, t.c), cyl(.1, .2, .38, 0, -.17, 0, t.c), cyl(.205, .205, .05, 0, -.345, 0, GOLD), ball(.1, 0, -.4, .02, b)] }; } },
  sword: { name: 'Knight' },
  bow: { name: 'Ranger', make(t, b) { const G = 0x3f7a3a, G2 = 0x2e5c2c, L = 0x7a4a28; return {
    /* a green hood with a feather, a leather jerkin, and a quiver over the shoulder */
    torso: [soft(.54, .52, .38, .13, 0, .03, 0, G), cyl(.28, .39, .24, 0, -.27, 0, t.c, { s: 14 }), soft(.58, .1, .42, .04, 0, -.15, 0, L), soft(.13, .12, .06, .02, 0, -.15, .215, GOLD), soft(.1, .72, .42, .03, 0, .05, .005, L, { rz: .72 }), cyl(.34, .4, .12, 0, .27, 0, t.c, { s: 16 }),
      cyl(.13, .11, .62, .12, .1, -.34, L, { rz: .42 }), cyl(.14, .14, .06, -.005, .38, -.34, GOLD, { rz: .42 }), ...[[-.07, 0], [0, .05], [.05, -.04]].map(([x, z], i) => soft(.05, .2, .12, .02, -.07 + x, .52 + i * .02, -.34 + z, i === 1 ? 0xffffff : t.l2, { rz: .42 }))],
    face: [soft(.54, .52, .5, .23, 0, .16, 0, b), ball(.06, 0, .12, .275, b), ...eyes(.245, .2), soft(.17, .04, .07, .02, .12, .29, .25, 0x5a3218, { rz: .12 }), soft(.17, .04, .07, .02, -.12, .29, .25, 0x5a3218, { rz: -.12 }), soft(.2, .035, .05, .015, 0, .015, .255, 0x7a3a28), soft(.44, .13, .1, .05, 0, .36, .19, 0x5a3218)],
    hat: [ball(.38, 0, .05, -.19, G, { sc: [1, 1.06, .95] }), ring(.31, .075, 0, .03, .03, G2, { rx: -.1 }), cone(.2, .5, 0, .32, -.46, G, { rx: -1.05 }), soft(.05, .46, .16, .02, .33, .42, -.12, t.c, { rx: -.5, rz: -.22 }), soft(.02, .4, .03, .008, .345, .42, -.12, 0xffffff, { rx: -.5, rz: -.22 }), ball(.06, .33, .2, 0, GOLD)],
    leg: [soft(.2, .3, .22, .08, 0, -.1, 0, 0x6b5a3a), soft(.24, .1, .27, .04, 0, -.2, 0, L), soft(.22, .19, .34, .07, 0, -.32, .04, L)],
    arm: [ball(.15, 0, 0, 0, t.c), soft(.16, .3, .18, .07, 0, -.15, 0, G2), soft(.19, .16, .2, .05, 0, -.26, 0, L), ball(.105, 0, -.38, .02, b)] }; } },
  cross: { name: 'Hunter', make(t, b) { const L = 0x7b4b2a, D2 = 0x4d3020; return {
    /* a wide-brimmed hat, a scarf over the chin, a long coat, and bolts across the chest and back */
    torso: [soft(.6, .56, .42, .13, 0, .03, 0, L), cyl(.27, .46, .46, 0, -.32, -.02, L, { s: 16 }), soft(.2, .8, .06, .02, 0, -.12, .2, t.c, { rx: -.08 }), soft(.64, .1, .46, .04, 0, -.17, 0, D2), soft(.15, .13, .06, .02, 0, -.17, .25, GOLD), cyl(.31, .42, .2, 0, .27, 0, t.c, { s: 16 }), soft(.11, .7, .45, .03, 0, .04, .01, D2, { rz: -.75 }), ...[-.16, -.04, .08, .2].map((x, i) => cyl(.028, .028, .15, x * .95, x * .9 + .03, .245, i % 2 ? STEEL : GOLD, { s: 6 })),
      soft(.44, .5, .16, .05, 0, .1, -.32, D2), ...[-.14, 0, .14].flatMap(x => [cyl(.03, .03, .5, x, .2, -.44, 0xd8a868, { s: 6 }), soft(.09, .16, .02, .005, x, .44, -.44, t.c, { n: 1 }), soft(.02, .16, .09, .005, x, .44, -.44, 0xffffff, { n: 1 })])],
    face: [soft(.54, .52, .5, .23, 0, .16, 0, b), ball(.06, 0, .14, .28, b), ...eyes(.245, .21), soft(.16, .04, .07, .02, .12, .3, .25, 0x2b1d14, { rz: -.15 }), soft(.16, .04, .07, .02, -.12, .3, .25, 0x2b1d14, { rz: .15 }), soft(.6, .22, .56, .1, 0, -.02, .02, t.c), ball(.28, 0, .14, -.07, 0x2b1d14, { sc: [1.02, 1, .85] }), soft(.16, .4, .05, .02, .2, -.12, -.3, t.c, { rz: .3 })],
    hat: [cyl(.62, .66, .05, 0, .2, 0, D2, { s: 26 }), ring(.63, .035, 0, .21, 0, D2, { rx: Math.PI / 2 }), cyl(.27, .35, .3, 0, .36, 0, D2, { s: 18 }), ball(.27, 0, .5, 0, D2, { sc: [1, .4, 1] }), cyl(.356, .362, .1, 0, .26, 0, t.c, { s: 18 }), soft(.04, .42, .14, .02, .34, .46, -.08, 0xffffff, { rx: -.6, rz: -.2 }), tint(starGeo(.08, .036, .03), GOLD, 0, .27, .37)],
    leg: [soft(.22, .28, .24, .08, 0, -.1, 0, 0x3b4256), soft(.25, .24, .34, .07, 0, -.3, .04, D2)],
    arm: [ball(.16, 0, 0, 0, L), soft(.18, .34, .2, .07, 0, -.16, 0, L), soft(.21, .09, .22, .03, 0, -.3, 0, t.c), ball(.11, 0, -.39, .02, D2)] }; } },
  cannon: { name: 'Gunner', make(t, b) { const L = 0x4a3226, R = 0xd8344a; return {
    /* a captain's hat, goggles and moustache, bombs on the belt, and a powder keg on the back */
    torso: [soft(.68, .56, .48, .15, 0, .02, 0, t.c), soft(.24, .5, .05, .02, 0, .02, .235, 0xfff3dc), ...[-.12, .06, .24].flatMap(y => [ball(.035, .16, y - .02, .245, GOLD), ball(.035, -.16, y - .02, .245, GOLD)]), soft(.72, .12, .52, .04, 0, -.2, 0, L), soft(.18, .15, .06, .03, 0, -.2, .265, GOLD), ...[.28, -.28].flatMap(x => [ball(.1, x, -.28, .2, 0x2b2f3a), ball(.03, x, -.17, .22, 0xffa23a)]), cyl(.36, .42, .16, 0, -.31, 0, t.d, { s: 14 }),
      cyl(.25, .25, .54, 0, .1, -.44, 0xa8642f, { s: 14 }), cyl(.29, .29, .16, 0, .1, -.44, 0x8a4d22, { s: 14 }), ...[-.16, .36].map(y => cyl(.265, .265, .06, 0, y, -.44, DARK, { s: 14 })), cyl(.02, .02, .16, .06, .44, -.44, 0xf3e3bf, { rz: -.4, s: 6 }), ball(.045, .1, .53, -.44, 0xffa23a), ball(.09, 0, .1, -.725, 0xfff3dc, { sc: [1, 1, .4] })],
    face: [soft(.58, .54, .54, .22, 0, .16, 0, b), ball(.085, 0, .1, .3, b), ring(.1, .035, .13, .19, .28, GOLD), ring(.1, .035, -.13, .19, .28, GOLD), ball(.095, .13, .19, .265, 0x8fe3ff, { sc: [1, 1, .5] }), ball(.095, -.13, .19, .265, 0x8fe3ff, { sc: [1, 1, .5] }), soft(.62, .07, .56, .03, 0, .19, -.02, L), ball(.1, .1, .01, .29, 0x5a3218, { sc: [1.5, .7, .7], rz: .25 }), ball(.1, -.1, .01, .29, 0x5a3218, { sc: [1.5, .7, .7], rz: -.25 }), ball(.26, 0, .02, -.1, 0x5a3218, { sc: [1, .8, .8] })],
    hat: [ball(.33, 0, .22, 0, DARK, { sc: [1, .8, 1] }), ...[0, 2.094, 4.189].map(a => { const g = soft(.74, .24, .08, .04, 0, .3, -.33, DARK, { rx: .22 }); g.rotateY(a); return g; }), ...[0, 2.094, 4.189].map(a => { const g = soft(.76, .05, .1, .02, 0, .42, -.36, GOLD, { rx: .22 }); g.rotateY(a); return g; }), tint(starGeo(.11, .05, .03), GOLD, 0, .33, -.4), soft(.05, .44, .17, .02, -.3, .6, -.06, R, { rx: .35, rz: .35 }), soft(.05, .3, .13, .02, -.25, .55, .1, 0xffffff, { rx: .5, rz: .3 })],
    leg: [soft(.24, .28, .25, .08, 0, -.1, 0, 0x2f3850), soft(.27, .26, .35, .08, 0, -.3, .03, L), soft(.28, .06, .3, .02, 0, -.18, 0, GOLD)],
    arm: [ball(.165, 0, 0, 0, GOLD), soft(.19, .32, .21, .08, 0, -.16, 0, t.c), soft(.22, .1, .23, .03, 0, -.29, 0, 0xfff3dc), ball(.125, 0, -.39, .02, L)] }; } }
};
TEAM.forEach(t => t.l2 = t.c); const CG = {};
/* swap a knight's shapes for its weapon's character (and back to armour for the bow) */
function become(K, wep) {
  const parts = { torso: K.torso, face: K.face, hat: K.hatM, lL: K.lL.children[0], lR: K.lR.children[0], aL: K.aL.children[0], aR: K.aR.children[0] }; K.mine = K.mine || Object.fromEntries(Object.entries(parts).map(([n, m]) => [n, m.geometry]));
  if (!CLASS[wep] || !CLASS[wep].make) { for (const n in parts) parts[n].geometry = K.mine[n]; K.cm.position.z = -.23; K.cm.rotation.x = 0; K.robe = 0; return; }
  const key = wep + K.team + K.tone, g = CG[key] || (CG[key] = (() => { const p = CLASS[wep].make(TEAM[K.team], SKIN[K.tone]), o = {}; for (const n in p) o[n] = glue(p[n]); return o; })());
  parts.torso.geometry = g.torso; parts.face.geometry = g.face; parts.hat.geometry = g.hat; parts.lL.geometry = parts.lR.geometry = g.leg; parts.aL.geometry = parts.aR.geometry = g.arm; K.robe = wep === 'staff' ? 1 : 0; K.cm.position.z = wep === 'staff' ? -.26 : -.235; K.cm.rotation.x = wep === 'staff' ? .4 : 0;
}
/* capes: a gold star and a hem in the team colour, since it's what you look at all match */
const CT = {}; function capeTex(c, team) { const k = c + '/' + team; if (CT[k]) return CT[k]; const cv = document.createElement('canvas'); cv.width = 96; cv.height = 128; const g = cv.getContext('2d'), h = v => '#' + v.toString(16).padStart(6, '0'); g.fillStyle = h(c); g.fillRect(0, 0, 96, 128); g.fillStyle = 'rgba(0,0,0,.13)'; for (const x of [12, 40, 70]) g.fillRect(x, 0, 9, 128); g.fillStyle = h(team); g.fillRect(0, 104, 96, 24); g.fillStyle = '#ffd23f'; g.fillRect(0, 99, 96, 6); g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, q = i % 2 ? 11 : 24; g.lineTo(48 + Math.sin(a) * q, 54 - Math.cos(a) * q); } g.fill(); const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; return CT[k] = t; }
/* a knight: chunky body, big head; team colour on the tabard, cape and shield arm */
function Knight(team, hat, cape, tone) {
  const t = TEAM[team], root = new THREE.Group(), body = new THREE.Group(), mat = toyMat(); root.add(body);
  const M = (list, p, x, y, z) => { const m = new THREE.Mesh(glue(list), mat); m.castShadow = true; m.position.set(x, y, z); p.add(m); return m; };
  const torso = M([soft(.6, .56, .42, .13, 0, .02, 0, t.c), soft(.3, .5, .05, .02, 0, -.02, .2, 0xfff3dc), tint(starGeo(.11, .05, .04), GOLD, 0, .05, .225), soft(.64, .1, .46, .04, 0, -.2, 0, 0x6b4124), soft(.14, .12, .06, .02, 0, -.2, .235, GOLD), soft(.5, .12, .36, .05, 0, .29, 0, STEEL)], body, 0, .68, 0);
  const head = new THREE.Group(); head.position.set(0, 1.02, 0); body.add(head);
  const face = M([soft(.62, .56, .58, .2, 0, .17, 0, 0xcfd8e4), soft(.46, .17, .08, .05, 0, .14, .272, 0x20242e), ball(.055, .11, .14, .31, 0xffffff, { sc: [1, 1.3, .5] }), ball(.055, -.11, .14, .31, 0xffffff, { sc: [1, 1.3, .5] }), soft(.5, .05, .06, .02, 0, .255, .28, STEEL)], head, 0, 0, 0);
  const H1 = M((HAT[hat] || HAT.pot)(t), head, 0, .17, 0);
  const limb = (x, y, list) => { const g = new THREE.Group(); g.position.set(x, y, 0); body.add(g); M(list, g, 0, 0, 0); return g; };
  const leg = s => limb(s * .16, .42, [soft(.22, .32, .24, .08, 0, -.12, 0, DARK), soft(.25, .17, .34, .07, 0, -.33, .04, STEEL)]), arm = s => limb(s * .38, .9, [ball(.15, 0, 0, 0, STEEL), soft(.17, .34, .19, .07, 0, -.18, 0, t.d), ball(.115, 0, -.37, .02, 0xcfd8e4)]);
  const lL = leg(1), lR = leg(-1), aL = arm(1), aR = arm(-1);
  const cg = new THREE.PlaneGeometry(.56, .74, 3, 5); cg.translate(0, -.37, 0); const cm = new THREE.Mesh(cg, new THREE.MeshLambertMaterial({ map: capeTex(cape && CAPE[cape] != null ? CAPE[cape] : t.c, t.c), side: THREE.DoubleSide })); cm.position.set(0, .98, -.23); cm.castShadow = true; body.add(cm);
  const hand = new THREE.Group(); hand.position.set(-.3, .8, .42); body.add(hand); const shield = new THREE.Mesh(shieldGeo(team), mat); shield.castShadow = true; body.add(shield); const wm = new THREE.Mesh(wGeo('sword'), mat); wm.castShadow = true; hand.add(wm);
  const nock = new THREE.Mesh(arrowGeo, mat); hand.add(nock);
  return { shield, face, hatM: H1, tone: (tone || 0) % SKIN.length, pop: 0, root, body, head, torso, lL, lR, aL, aR, cm, cg, hand, wm, nock, mat, wep: 'sword', lean: 0, phase: 0, team, cp: cg.attributes.position.array.slice() };
}
/* the shield a knight carries, in the team colour */
const SHG = []; function shieldGeo(team) { if (SHG[team]) return SHG[team]; const sh = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w, h * .5); s.quadraticCurveTo(0, h * .62, w, h * .5); s.lineTo(w, 0); s.quadraticCurveTo(w * .9, -h * .45, 0, -h * .72); s.quadraticCurveTo(-w * .9, -h * .45, -w, 0); s.lineTo(-w, h * .5); return s; }, ex = (w, h, d) => new THREE.ExtrudeGeometry(sh(w, h), { depth: d, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 2 }), t = TEAM[team];
  return SHG[team] = glue([tint(ex(.33, .72, .05), STEEL, 0, 0, -.03), tint(ex(.265, .6, .03), t.c, 0, .01, .03), soft(.07, .74, .03, .01, 0, -.03, .085, 0xfff3dc), tint(starGeo(.17, .08, .03), GOLD, 0, .06, .12), soft(.1, .3, .06, .02, 0, 0, -.07, 0x6b4124)]); }
function starGeo(r, r2, d) { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, q = i % 2 ? r2 : r; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q); } const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: r * .12, bevelThickness: r * .16, bevelSegments: 2 }); g.translate(0, 0, -d / 2); return g; }
const arrowGeo = glue([cyl(.022, .022, .8, 0, 0, 0, 0xd8a868, { rx: Math.PI / 2, s: 6 }), cone(.06, .16, 0, 0, .46, STEEL, { rx: Math.PI / 2, s: 6 }), soft(.14, .012, .18, .005, 0, 0, -.34, 0xffffff, { n: 1 }), soft(.012, .14, .18, .005, 0, 0, -.34, 0xff5b4a, { n: 1 })]);
const boltGeo = glue([cyl(.035, .035, .6, 0, 0, 0, DARK, { rx: Math.PI / 2, s: 6 }), cone(.08, .2, 0, 0, .38, GOLD, { rx: Math.PI / 2, s: 6 }), soft(.18, .015, .16, .005, 0, 0, -.24, 0xffd070, { n: 1 })]);
const ballGeo = glue([ball(.19, 0, 0, 0, 0x2b2f3a), ball(.06, 0, .17, 0, 0xffa23a)]), sparkGeo = glue([tint(new THREE.OctahedronGeometry(.17), 0xc99bff, 0, 0, 0)]);
const starMesh = glue([tint(starGeo(.34, .16, .1), 0xffd23f, 0, 0, 0)]), oreBit = glue([tint(new THREE.OctahedronGeometry(.2), 0x45e8d8, 0, 0, 0)]);
/* ore: glowing crystals growing out of a rock */
const oreGeo = glue([ball(.42, 0, .05, 0, 0x6d6f7d, { sc: [1.1, .55, 1] }), ...[[0, .55, 0, .17, .95, 0, 0], [.22, .38, .1, .12, .62, -.45, .2], [-.2, .36, .12, .12, .58, .5, .3], [.04, .32, -.22, .11, .5, 0, -.6], [-.12, .28, -.14, .09, .44, .5, -.5]].map(a => { const g = new THREE.CylinderGeometry(0, a[3], a[4] * .36, 5); g.translate(0, a[4] * .5, 0); const h = new THREE.CylinderGeometry(a[3], a[3] * .8, a[4] * .64, 5); const q = glue([tint(g, 0xb8fff4, 0, 0, 0), tint(h, 0x2fd6c8, 0, 0, 0)]); q.rotateZ(a[5]); q.rotateX(a[6]); q.translate(a[0], a[1] - .1, a[2]); return q; })]);

function pose(K, k, dt, t) {
  const sp = k.dead ? 0 : Math.hypot(k.vx, k.vz), run = Math.min(1, sp / 4.5); K.phase = k.walk * 2.7; const s = Math.sin(K.phase) * run, air = !k.ground;
  K.lL.rotation.x = air ? .7 : s * .95; K.lR.rotation.x = air ? -.5 : -s * .95;
  const bob = Math.abs(Math.cos(K.phase)) * .07 * run + (run < .1 ? Math.sin(t * 2.4 + k.i) * .012 : 0); K.body.position.y = bob;
  /* lean the way you run */
  const f = (k.vx * Math.sin(k.yaw) + k.vz * Math.cos(k.yaw)) / 5, sd = (-k.vx * Math.cos(k.yaw) + k.vz * Math.sin(k.yaw)) / 5, a = 1 - Math.exp(-dt * 10);
  K.lx = lerp(K.lx || 0, f * .16, a); K.lz = lerp(K.lz || 0, sd * .13, a); K.body.rotation.set(K.lx + (k.leaping ? .5 : 0), 0, K.lz);
  const w = WEP[k.wep], ch = Math.min(1, k.ch / w.draw), aim = lerp(K.aim || 0, k.draw || k.shotT > t - .35 ? 1 : 0, 1 - Math.exp(-dt * 16)); K.aim = aim; const kick = Math.max(0, 1 - (t - (k.shotT || -9)) * 6);
  if (K.wep !== k.wep) { K.wep = k.wep; K.wm.geometry = wGeo(k.wep); become(K, k.wep); K.pop = !K.met || k.dead ? 0 : k.wep === 'bow' || k.wep === 'sword' ? .55 : 1; } K.met = 1;
  /* the change itself: a spin and a bounce */
  K.pop = Math.max(0, K.pop - dt * 1.7); const po = K.pop; K.body.rotation.y = po * po * Math.PI * 4; const bo = Math.sin(po * Math.PI * 3) * po * .28; K.body.scale.set(1 - bo * .6, 1 + bo, 1 - bo * .6); if (K.robe) { K.lL.rotation.x *= .55; K.lR.rotation.x *= .55; }
  K.head.rotation.x = -k.pitch * .7; K.head.rotation.y = 0;
  const up = -1.45 - k.pitch;
  K.aR.rotation.set(lerp(-.55 - s * .35, up + kick * .25, aim), 0, lerp(-.12, .18, aim)); K.aL.rotation.set(k.mine > 0 ? -1.6 + Math.sin(t * 14) * .8 : lerp(s * .8 - .1, up + .1, aim), lerp(0, -.5 + ch * .55, aim), lerp(.12, -.3, aim));
  K.hand.position.set(lerp(-.42, -.24, aim), lerp(.62, .93, aim) + bob * .3 - k.pitch * -.12 * aim, lerp(.3, .46, aim) - kick * .16); K.hand.rotation.set(lerp(k.wep === 'staff' ? .15 : .5, -k.pitch, aim) - kick * .3, 0, k.wep === 'bow' ? lerp(.3, .12, aim) : 0);
  if (k.wep === 'staff') K.hand.rotation.x = lerp(.1, .55 - k.pitch, aim);
  K.shield.visible = k.wep === 'sword'; if (K.shield.visible) {
    /* shield up while held; the blade goes back over the shoulder, then sweeps across */
    const up = K.up = lerp(K.up || 0, k.draw ? 1 : 0, 1 - Math.exp(-dt * 20)), sw = k.swAt != null ? (t - k.swAt) / .3 : 9, on = sw >= 0 && sw < 1, e = on ? 1 - (1 - sw) * (1 - sw) : 0, br = k.broke > 0 ? 1 : 0;
    K.shield.position.set(lerp(.47, .16, up), lerp(.62, .8, up) - br * .22, lerp(.2, .55, up)); K.shield.rotation.set(br * .7, lerp(1.05, .06, up), 0); K.aL.rotation.set(lerp(-.55 + s * .2, -1.45, up), lerp(0, -.35, up), .1);
    if (on) { const a = lerp(1.25, -1.35, e); K.hand.position.set(-Math.sin(a) * .5 - .08, lerp(1.15, .72, e), .2 + Math.cos(a) * .42); K.hand.rotation.set(lerp(.5, 1.75, Math.min(1, e * 1.6)), -a * .9, 0); K.aR.rotation.set(-1.5, -a * .6, 0); K.body.rotation.y -= Math.sin(e * Math.PI) * .35; }
    else { K.hand.position.set(-.45, lerp(.56, 1.02, ch * up) + bob * .3, lerp(.24, -.04, ch * up)); K.hand.rotation.set(lerp(.55, -.75, ch * up), 0, lerp(.12, .3, up)); K.aR.rotation.set(lerp(-.4 - s * .3, -2.5, ch * up), 0, -.12); }
  }
  K.nock.visible = k.wep === 'bow' && k.draw && k.cd <= 0; K.nock.position.set(0, .02, .3 - ch * .34);
  const p = K.cg.attributes.position, b = K.cp; for (let i = 0; i < p.count; i++) { const y = -b[i * 3 + 1]; p.array[i * 3 + 2] = -y * y * (.3 + run * .8 + (air ? .5 : 0)) + Math.sin(t * 7 + y * 6 + b[i * 3] * 3) * .05 * y * (1 + run); p.array[i * 3 + 1] = b[i * 3 + 1] * (1 - run * .2 * y); } p.needsUpdate = true;
  const h = k.flash > 0 ? .75 : k.safe > 0 ? .22 + Math.sin(t * 14) * .18 : 0; K.mat.emissive.setRGB(h, h, h * (k.safe > 0 ? 1.4 : 1)); K.mat.emissiveIntensity = 1;
}

/* ---------------- the scene for one match ---------------- */
function softDot() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.4, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
const DOT = softDot();
function skyDome(a) {
  const u = { a: { value: new THREE.Color(a[0]) }, b: { value: new THREE.Color(a[1]) }, c: { value: new THREE.Color(a[2]) }, t: { value: 0 }, star: { value: a[3] || 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(150, 24, 14), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p;uniform vec3 a,b,c;uniform float t,star;float h(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*43758.5);}float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){float y=max(p.y,0.);vec3 k=mix(c,b,smoothstep(0.,.13,y));k=mix(k,a,smoothstep(.05,.4,y));vec2 q=p.xz/(p.y+.22)*1.5+t*.012;float f=n(q)*.55+n(q*2.1)*.3+n(q*4.3)*.15;float cl=smoothstep(.57,.66,f)*smoothstep(.02,.2,p.y);k=mix(k,mix(b,vec3(1.),.72),cl*(.85-star*.55));
    vec2 s=floor(p.xz/(p.y+.3)*46.);k+=star*step(.985,h(s))*smoothstep(.15,.5,p.y)*(1.-cl);gl_FragColor=vec4(k,1.);}` })); m.frustumCulled = false; m.renderOrder = -9; return m;
}
function World(sim, R) {
  const S = sim, map = S.map, sc = new THREE.Scene(), X = { sc, ks: [], shake: [0, 0] }; const fogC = new THREE.Color(map.fog).convertSRGBToLinear(); sc.fog = new THREE.Fog(fogC, 34, 105);
  const sky = skyDome([...map.sky, map.id === 'frost' ? 1 : 0]); sc.add(sky);
  sc.add(new THREE.HemisphereLight(new THREE.Color(map.hemi[0]).convertSRGBToLinear(), new THREE.Color(map.hemi[1]).convertSRGBToLinear(), map.hemi[2]));
  const sun = new THREE.DirectionalLight(new THREE.Color(map.sunC).convertSRGBToLinear(), map.sunI); sun.position.set(15 + map.sun[0] * 40, map.sun[1] * 40, 26 + map.sun[2] * 40); sun.target.position.set(15, 0, 26); sc.add(sun, sun.target); sun.castShadow = true; const sm = sun.shadow; sm.mapSize.set(2048, 2048); Object.assign(sm.camera, { left: -31, right: 31, top: 31, bottom: -31, near: 4, far: 90 }); sm.bias = -.0006; sm.normalBias = .03; X.sun = sun;
  /* chunks */
  const CX = 10, CZ = 13, ch = [], dirty = new Set(), get = S.M.get;
  const build = c => { const g = blockGeo(get, c.x, Math.min(W, c.x + CX), c.z, Math.min(L, c.z + CZ), 0, H); if (c.m) { c.m.geometry.dispose(); c.m.geometry = g; } else { c.m = new THREE.Mesh(g, blockMat); c.m.castShadow = c.m.receiveShadow = true; sc.add(c.m); } };
  for (let z = 0; z < L; z += CZ) for (let x = 0; x < W; x += CX) { const c = { x, z }; ch.push(c); build(c); }
  const touch = (x, z) => { for (const c of ch) if (x >= c.x - 1 && x <= c.x + CX && z >= c.z - 1 && z <= c.z + CZ) dirty.add(c); };
  /* land beyond the rim: rolling hills with trees, so the world doesn't stop */
  { const g = new THREE.PlaneGeometry(260, 260, 52, 52); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.max(Math.abs(x) - 17, Math.abs(z) - 28, 0); p.setY(i, d <= 0 ? -1.4 : Math.min(d, 26) * .28 * (1 + Math.sin(x * .13) * .5 + Math.cos(z * .11 + x * .05) * .6)); } g.translate(15, 0, 26); g.computeVertexNormals(); sc.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: new THREE.Color(map.land).convertSRGBToLinear() }))); }
  { const tree = map.id === 'quarry' ? glue([soft(3, 5, 3, .5, 0, 2, 0, 0xd18a50, { taper: .25 }), soft(2.2, 2.4, 2.2, .4, .3, 5.2, .2, 0xe0a066, { taper: .2 })]) : glue([cyl(.3, .4, 1.6, 0, .8, 0, 0x6b4426, { s: 7 }), cone(1.7, 2.6, 0, 2.6, 0, map.id === 'frost' ? 0xe9f1ff : 0xd9812e, { s: 8 }), cone(1.35, 2.3, 0, 4, 0, map.id === 'frost' ? 0xbcd0ee : 0xeaa03c, { s: 8 }), cone(.9, 1.9, 0, 5.3, 0, map.id === 'frost' ? 0xffffff : 0xf4be57, { s: 8 })]);
    const n = 64, im = new THREE.InstancedMesh(tree, new THREE.MeshLambertMaterial({ vertexColors: true }), n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0); seed = 11 + map.id.length; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rs() * .1, r = 1 + rs() * .75, x = Math.cos(a) * 23 * r, z = Math.sin(a) * 34 * r, s = .8 + rs() * 1.1, d = Math.max(Math.abs(x) - 17, Math.abs(z) - 28, 0); m.compose(new V3(15 + x, Math.max(0, Math.min(d, 26) * .28 * (1 + Math.sin(x * .13) * .5 + Math.cos(z * .11 + x * .05) * .6)) - .4, 26 + z), q.setFromAxisAngle(up, rs() * 6), new V3(s, s * (.8 + rs() * .5), s)); im.setMatrixAt(i, m); } sc.add(im); }
  /* river and mill wheel */
  let water = null; const spin = [];
  if (map.wheel) {
    const wc = document.createElement('canvas'); wc.width = wc.height = 128; const g = wc.getContext('2d'); g.fillStyle = '#3f9fd0'; g.fillRect(0, 0, 128, 128); g.lineCap = 'round'; for (let i = 0; i < 26; i++) { g.strokeStyle = i % 3 ? 'rgba(160,225,245,.5)' : 'rgba(255,255,255,.75)'; g.lineWidth = 3; const x = rnd(0, 128), y = rnd(0, 128), w = rnd(10, 26); for (const o of [-128, 0, 128]) { g.beginPath(); g.moveTo(x + o, y); g.quadraticCurveTo(x + o + w / 2, y - 5, x + o + w, y); g.stroke(); } }
    const wt = new THREE.CanvasTexture(wc); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.encoding = THREE.sRGBEncoding; wt.repeat.set(9, 2.2); water = new THREE.Mesh(new THREE.PlaneGeometry(26, 7), new THREE.MeshLambertMaterial({ map: wt, transparent: true, opacity: .86 })); water.rotation.x = -Math.PI / 2; water.position.set(15, 1.72, 26); water.receiveShadow = true; sc.add(water);
    for (const s of [0, 1]) { const p = []; for (let i = 0; i < 8; i++) { const a = i * .785; p.push(soft(.16, 2.5, .14, .03, 0, 0, 0, WOOD, { rx: a, n: 1 }), soft(.7, .1, .5, .03, 0, Math.cos(a) * 1.25, Math.sin(a) * 1.25, 0xc08a4c, { rx: a, n: 1 })); } p.push(ring(1.15, .07, .3, 0, 0, WOOD, { ry: Math.PI / 2 }), ring(1.15, .07, -.3, 0, 0, WOOD, { ry: Math.PI / 2 })); const w = new THREE.Mesh(glue(p), toy); w.castShadow = true; w.position.set(s ? 26.6 : 3.4, 2.7, s ? 28.4 : 23.6); w.rotation.y = Math.PI / 2; const h = new THREE.Group(); h.add(w); sc.add(h); spin.push(w); }
  }
  /* ore, pads, drops, shots */
  const ores = S.ore.map(o => { const g = new THREE.Group(), m = new THREE.Mesh(oreGeo, new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 80, emissive: 0x0b5a54 })); m.castShadow = true; const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: DOT, color: 0x39e6d2, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .4 })); gl.scale.set(2.6, 2.6, 1); gl.position.y = .7; g.add(m, gl); g.position.set(o.x, o.y, o.z); sc.add(g); return { o, g, m, gl, s: 1 }; });
  const pads = S.pads.map(p => { const t = TEAM[p.team], g = new THREE.Group(), base = new THREE.Mesh(glue([cyl(.85, .98, .16, 0, .08, 0, 0x6a7182, { s: 8 }), cyl(.7, .7, .05, 0, .18, 0, t.c, { s: 24 }), cyl(.56, .56, .05, 0, .2, 0, 0x2b3040, { s: 24 })]), toy); base.receiveShadow = true; const w = new THREE.Mesh(wGeo(p.wep), toy); w.position.y = 1.15; w.scale.setScalar(1.25); w.castShadow = true; g.add(base, w); g.position.set(p.x, p.y, p.z); sc.add(g); return { p, w }; });
  const banner = []; for (const t of [0, 1]) for (const x of [11.2, 18.8]) { const g = new THREE.PlaneGeometry(.9, 1.7, 2, 6); g.translate(0, -.85, 0); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: new THREE.Color(TEAM[t].c).convertSRGBToLinear(), side: THREE.DoubleSide })), po = new THREE.Mesh(glue([cyl(.06, .07, 3.6, 0, 1.8, 0, WOOD, { s: 8 }), soft(1.1, .08, .08, .03, 0, 3.4, 0, WOOD), ball(.12, 0, 3.66, 0, GOLD)]), toy); po.castShadow = m.castShadow = true; const wx = t ? W - x : x, wz = t ? L - 4.6 : 4.6; po.position.set(wx, 2, wz); m.position.set(wx, 5.38, wz + (t ? -.08 : .08)); sc.add(po, m); banner.push([m, g.attributes.position.array.slice()]); }
  for (const k of S.ks) { const K = Knight(k.team, k.hat, k.cape, k.i * 3 + (k.i > 3 ? 1 : 0)); sc.add(K.root); X.ks.push(K); }
  const pool = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.frustumCulled = false; sc.add(m); return m; }, I = { bow: pool(arrowGeo, toy, 60), cross: pool(boltGeo, toy, 30), cannon: pool(ballGeo, toy, 16), staff: pool(sparkGeo, glowMat, 48), star: pool(starMesh, toy, 24), ore: pool(oreBit, toy, 40) }, stuck = [];
  /* crumbs and sparkles */
  const NP = R.low ? 220 : 420, bits = [], bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), NP); bm.frustumCulled = false; bm.castShadow = !R.low; const col = new THREE.Color(); for (let i = 0; i < NP; i++) bm.setColorAt(i, col.set(0xffffff)); sc.add(bm); let bi = 0; for (let i = 0; i < NP; i++) bits.push({ l: 0 });
  const crumb = (x, y, z, c, n, sp, sz, up) => { for (let i = 0; i < n; i++) { const b = bits[bi]; b.x = x + rnd(-.35, .35); b.y = y + rnd(-.35, .35); b.z = z + rnd(-.35, .35); b.vx = rnd(-sp, sp); b.vy = rnd(.2, 1) * (up || sp); b.vz = rnd(-sp, sp); b.s = sz * rnd(.6, 1.2); b.l = b.m = rnd(.7, 1.5); b.r = rnd(0, 6); bm.setColorAt(bi, col.set(Array.isArray(c) ? c[i % c.length] : c).convertSRGBToLinear()); bi = (bi + 1) % NP; } bm.instanceColor.needsUpdate = true; };
  const puffs = []; for (let i = 0; i < (R.low ? 24 : 44); i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: DOT, transparent: true, depthWrite: false })); s.visible = false; sc.add(s); puffs.push({ s, l: 0 }); } let pi = 0;
  const puff = (x, y, z, c, r, life, op, add, vy) => { const p = puffs[pi++ % puffs.length]; p.l = p.m = life; p.r = r; p.o = op; p.vy = vy || 0; p.s.position.set(x, y, z); p.s.material.color.set(c).convertSRGBToLinear(); p.s.material.blending = add ? THREE.AdditiveBlending : THREE.NormalBlending; p.s.visible = true; };
  const slashes = []; const slash = (k, q, gold) => { const g = new THREE.RingGeometry(1.15, 2.1 + q * .35, 22, 1, Math.PI / 2 - .95, 1.9), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: gold ? 0xffd23f : 0xffffff, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })), h = new THREE.Group(); m.rotation.x = Math.PI / 2; h.add(m); h.rotation.set(0, k.yaw, .12); h.position.set(k.x, k.y + .95, k.z); sc.add(h); slashes.push({ h, m, k, l: .2 }); };
  const waves = []; const wave = (x, y, z, r, c) => { const m = new THREE.Mesh(new THREE.RingGeometry(.72, 1, 36), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).convertSRGBToLinear(), transparent: true, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); sc.add(m); waves.push({ m, r, l: .45 }); };
  /* weather */
  const NW = R.low ? 120 : 260, wp = new Float32Array(NW * 3); for (let i = 0; i < NW; i++) { wp[i * 3] = rnd(-2, 32); wp[i * 3 + 1] = rnd(1, 14); wp[i * 3 + 2] = rnd(-2, 54); } const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(wp, 3)); sc.add(new THREE.Points(wg, new THREE.PointsMaterial({ map: DOT, color: { snow: 0xffffff, leaves: 0xf29a3a, dust: 0xffe9b8 }[map.fx], size: { snow: .17, leaves: .2, dust: .09 }[map.fx], transparent: true, depthWrite: false, opacity: .85 })));
  const near = X.near = (x, z) => { const h = S.ks.filter(k => k.human >= 0); return h.length ? Math.min(...h.map(k => Math.hypot(k.x - x, k.z - z))) : 20; };

  X.event = e => {
    const k = e.k != null ? S.ks[e.k] : null;
    if (e.t === 'block') { touch(e.x, e.z); crumb(e.x + .5, e.y + .5, e.z + .5, CRUMB[e.b] || 0xaaaaaa, R.low ? 3 : e.fall ? 5 : 8, e.fall ? 1.6 : 4, .2, e.fall ? 1 : 5); }
    else if (e.t === 'collapse') { for (let i = 0; i < 2; i++) X.shake[i] = Math.max(X.shake[i], .25); }
    else if (e.t === 'boom') { const c = e.how === 'slam' ? 0xffd23f : 0xffb04a; puff(e.x, e.y + .3, e.z, c, 3.6, .22, 1, 1); for (let i = 0; i < 6; i++) puff(e.x + rnd(-1, 1), e.y + rnd(0, .8), e.z + rnd(-1, 1), 0xe8dccb, rnd(1.4, 2.4), rnd(.5, .9), .6, 0, 1); wave(e.x, e.y - .4, e.z, e.r * 1.1, c); crumb(e.x, e.y, e.z, e.how === 'slam' ? [0xffd23f, 0xfff0a8] : [0x4a4a55, 0xffa23a], 12, 5, .13, 7); S.ks.forEach(h => { if (h.human >= 0) { const d = Math.hypot(h.x - e.x, h.z - e.z); X.shake[h.human] = Math.max(X.shake[h.human], .5 * (1 - d / 14)); } }); }
    else if (e.t === 'smash') { const t = TEAM[k.team]; crumb(e.x, e.y + .7, e.z, [t.c, t.d, STEEL, 0xcfd8e4, GOLD], R.low ? 16 : 34, 4.4, .24, 7); puff(e.x, e.y + .9, e.z, 0xfff0b8, 2.8, .25, 1, 1); wave(e.x, e.y + .1, e.z, 2.2, 0xffffff); }
    else if (e.t === 'hit') { crumb(e.x, e.y, e.z, [STEEL, 0xffffff], 5, 3, .09, 3); puff(e.x, e.y, e.z, 0xffffff, .9, .12, .9, 1); }
    else if (e.t === 'stick') { crumb(e.x, e.y, e.z, CRUMB[e.b] || 0xd8c8a8, 3, 1.8, .08, 2); if (e.w === 'staff') puff(e.x, e.y, e.z, 0xb77bff, 1.1, .2, 1, 1); else { stuck.push({ x: e.x, y: e.y, z: e.z, d: new V3(e.vx, e.vy, e.vz).normalize(), w: e.w, l: 7, b: [Math.floor(e.x + e.vx * .02), Math.floor(e.y + e.vy * .02), Math.floor(e.z + e.vz * .02)] }); if (stuck.length > 26) stuck.shift(); } }
    else if (e.t === 'swing') slash(k, e.q, e.perfect);
    else if (e.t === 'guard') { puff(e.x, e.y, e.z, 0xbfe3ff, 1.5, .16, 1, 1); crumb(e.x, e.y, e.z, [0xffffff, 0xffd23f], e.broke ? 14 : 6, 3.4, .08, 3); }
    else if (e.t === 'tink') crumb(e.x, e.y, e.z, CRUMB[e.b] || 0xffffff, 5, 2.4, .1, 2.5);
    else if (e.t === 'swap') { for (let i = 0; i < 4; i++) puff(k.x + rnd(-.4, .4), k.y + rnd(.3, 1.5), k.z + rnd(-.4, .4), 0xffffff, rnd(.8, 1.3), .3, .6, 0, 1); }
    else if (e.t === 'shot') { if (e.w === 'cannon') { puff(e.x, e.y, e.z, 0xffc060, 1.5, .12, 1, 1); for (let i = 0; i < 3; i++) puff(e.x, e.y, e.z, 0xe8e0d4, rnd(.8, 1.5), .6, .55, 0, .8); } else if (e.w === 'staff') puff(e.x, e.y + .4, e.z, 0xb77bff, 1.3, .16, 1, 1); }
    else if (e.t === 'pick') crumb(e.x, e.y, e.z, [0x45e8d8, 0xb8fff4, 0x8a8c9a], 5, 2.4, .09, 3.4);
    else if (e.t === 'ore' || e.t === 'got') { crumb(e.x, e.y + .5, e.z, e.what === 'star' ? [0xffd23f, 0xfff0a8] : [0x45e8d8, 0xb8fff4], 9, 2.6, .11, 5); puff(e.x, e.y + .6, e.z, e.what === 'star' ? 0xffd23f : 0x45e8d8, 1.5, .2, .9, 1); }
    else if (e.t === 'forge') { puff(e.x, 3, e.z, 0xffa040, 2.8, .4, 1, 1); for (let i = 0; i < 6; i++) puff(k.x + rnd(-.6, .6), k.y + rnd(.2, 1.7), k.z + rnd(-.6, .6), i % 2 ? 0xffffff : 0xffe08a, rnd(1, 1.7), rnd(.35, .6), .8, 0, 1); wave(e.x, 2.25, e.z, 2, 0xffc060); crumb(e.x, 2.8, e.z, [0xffd070, 0xff8a2b, 0xfff0c0], 22, 3, .1, 7); }
    else if (e.t === 'spawn') { puff(k.x, k.y + .8, k.z, TEAM[k.team].c, 2.4, .35, .9, 1); wave(k.x, k.y + .1, k.z, 1.5, TEAM[k.team].c); }
    else if (e.t === 'leap') { crumb(k.x, k.y + .1, k.z, [0xffd23f, 0xe8dccb], 10, 2.5, .13, 3); wave(k.x, k.y + .1, k.z, 1.3, 0xffd23f); }
    else if (e.t === 'land') crumb(k.x, k.y + .1, k.z, 0xd8c8a8, 4, 1.4, .08, 1.2);
  };
  const m4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new V3(), SZ = new V3(1, 1, 1), F = new V3(0, 0, 1), E = new THREE.Euler();
  X.tick = (dt, t) => {
    let n = 0; for (const c of dirty) { build(c); dirty.delete(c); if (++n > 1) break; }
    sky.material.uniforms.t.value = t; if (water) water.material.map.offset.x = -t * .09; spin.forEach(w => w.rotation.x += dt * .8);
    for (const o of ores) { const w = o.o.on ? 1 : 0; o.s = lerp(o.s, w, 1 - Math.exp(-dt * 9)); o.m.scale.setScalar(.12 + o.s * .98); o.gl.visible = o.s > .2; o.gl.material.opacity = o.s * (.34 + Math.sin(t * 3 + o.o.x) * .1); }
    for (const p of pads) { p.w.rotation.y = t * 1.3; p.w.position.y = 1.15 + Math.sin(t * 2 + p.p.x) * .08; }
    for (const [m, b] of banner) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const y = -b[i * 3 + 1]; p.array[i * 3 + 2] = Math.sin(t * 2.6 + y * 2 + m.position.x) * .1 * y; } p.needsUpdate = true; }
    S.ks.forEach((k, i) => { const K = X.ks[i]; K.root.visible = !k.dead; if (k.dead) return; K.root.position.set(k.x, k.y - (k.wet ? .05 : 0), k.z); K.root.rotation.y = k.yaw; pose(K, k, dt, S.t); if (k.wet && Math.hypot(k.vx, k.vz) > 1 && Math.random() < dt * 14) crumb(k.x, 1.7, k.z, 0xd8f3ff, 1, 1, .09, 2.6); });
    const cnt = {}; for (const w in I) cnt[w] = 0;
    const put = (w, x, y, z, q, s) => { const im = I[w]; if (cnt[w] >= im.instanceMatrix.count) return; im.setMatrixAt(cnt[w]++, m4.compose(P.set(x, y, z), q, SZ.setScalar(s || 1))); };
    for (const s of S.shots) { put(s.w, s.x, s.y, s.z, s.w === 'staff' ? Q.setFromEuler(E.set(t * 9, t * 7, 0)) : Q.setFromUnitVectors(F, P.set(s.vx, s.vy, s.vz).normalize()), 1); s.tr = (s.tr || 0) - dt; if (s.tr <= 0) { s.tr = R.low ? .05 : .025; if (s.w === 'staff') puff(s.x, s.y, s.z, 0xa565ff, .6, .28, .7, 1); else if (s.w === 'cannon') puff(s.x, s.y, s.z, 0xcfc8bd, .5, .35, .5, 0); else if (s.q > .8 || s.w === 'cross') puff(s.x, s.y, s.z, TEAM[s.team].c, .22, .2, .8, 1); } }
    for (const s of stuck) { s.l -= dt; if (!solid(get(...s.b))) s.l = 0; if (s.l > 0) put(s.w, s.x, s.y, s.z, Q.setFromUnitVectors(F, s.d), Math.min(1, s.l * 2)); } for (let i = stuck.length; i--;) if (stuck[i].l <= 0) stuck.splice(i, 1);
    for (const d of S.drops) if (d.life > 3 || Math.sin(t * 18) > 0) put(d.t, d.x, d.y + .15 + Math.sin(t * 3 + d.x) * .08, d.z, Q.setFromEuler(E.set(0, t * 2.4, 0)), d.t === 'star' ? 1 : .9);
    for (const w in I) { I[w].count = cnt[w]; I[w].instanceMatrix.needsUpdate = true; }
    for (let i = 0; i < NP; i++) { const b = bits[i]; if (b.l > 0) { b.l -= dt; b.vy -= 17 * dt; const ny = b.y + b.vy * dt; if (S.sol(b.x, ny, b.z)) { b.vy *= -.35; b.vx *= .6; b.vz *= .6; } else b.y = ny; b.x += b.vx * dt; b.z += b.vz * dt; const s = b.s * Math.min(1, b.l * 3); bm.setMatrixAt(i, m4.compose(P.set(b.x, b.y, b.z), Q.setFromEuler(E.set(b.r + b.l * 5, b.r, b.l * 4)), SZ.setScalar(Math.max(.001, s)))); } else bm.setMatrixAt(i, m4.makeScale(0, 0, 0)); } bm.instanceMatrix.needsUpdate = true;
    for (const p of puffs) if (p.l > 0) { p.l -= dt; const q = Math.max(0, p.l / p.m), s = p.r * (1.25 - q * .5); p.s.scale.set(s, s, 1); p.s.material.opacity = p.o * q; p.s.position.y += p.vy * dt; if (p.l <= 0) p.s.visible = false; }
    for (const q of slashes) { q.l -= dt; q.m.material.opacity = Math.max(0, q.l / .2) * .85; q.h.position.set(q.k.x, q.k.y + .95, q.k.z); if (q.l <= 0) { sc.remove(q.h); q.m.geometry.dispose(); q.m.material.dispose(); } } for (let i = slashes.length; i--;) if (slashes[i].l <= 0) slashes.splice(i, 1);
    for (const w of waves) { w.l -= dt; const q = 1 - w.l / .45; w.m.scale.setScalar(.3 + w.r * Math.sqrt(q)); w.m.material.opacity = (1 - q) * .8; if (w.l <= 0) { sc.remove(w.m); w.m.geometry.dispose(); w.m.material.dispose(); } } for (let i = waves.length; i--;) if (waves[i].l <= 0) waves.splice(i, 1);
    const f = map.fx; for (let i = 0; i < NW; i++) { const j = i * 3; wp[j + 1] -= dt * (f === 'snow' ? 1.1 : f === 'leaves' ? .8 : .1); wp[j] += dt * (Math.sin(t + i) * .5 + (f === 'dust' ? .9 : .4)); if (wp[j + 1] < 1.5) wp[j + 1] = 14; if (wp[j] > 32) wp[j] = -2; } wg.attributes.position.needsUpdate = true;
    for (let i = 0; i < 2; i++) X.shake[i] = Math.max(0, X.shake[i] - dt * 1.5);
  };
  X.dispose = () => { sc.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && ![arrowGeo, boltGeo, ballGeo, sparkGeo, starMesh, oreBit, oreGeo, ...Object.values(WG)].includes(o.geometry)) o.geometry.dispose(); if (o.material && ![blockMat, toy, glowMat].includes(o.material)) o.material.dispose(); }); sm.map && sm.map.dispose(); };
  return X;
}

/* ---------------- cameras ---------------- */
function lens(cam, w, h) { /* upright screens get a taller lens so you can still see to the sides */
  const a = w / h, want = 2 * Math.atan(Math.tan(27 * Math.PI / 180) / a) * 180 / Math.PI; cam.aspect = a; cam.baseFov = Math.max(56, Math.min(84, want)); cam.fov = cam.baseFov; cam.updateProjectionMatrix();
}
function follow(cam, S, k, X, dt, flip, pane) {
  const o = S.look(k), d = o.d, wide = cam.aspect < .75 ? 1.36 : cam.aspect < 1.1 ? 1.15 : 1, back = (k.leaping ? 5.2 : 3.9 - (k.draw ? .75 : 0)) * wide;
  /* slide in rather than go through a wall */
  let f = back; for (const p of [[0, 0], [.18, .12], [-.18, .12], [0, -.15]]) f = Math.min(f, S.ray(o.x - Math.cos(k.yaw) * p[0], o.y + p[1], o.z + Math.sin(k.yaw) * p[0], -d[0], -d[1], -d[2], back + .3) - .3); f = Math.max(.35, f);
  cam.back = cam.back == null ? f : f < cam.back ? lerp(cam.back, f, 1 - Math.exp(-dt * 30)) : lerp(cam.back, f, 1 - Math.exp(-dt * 5));
  cam.ey = cam.ey == null || Math.abs(cam.ey - k.y) > 2.5 ? k.y : lerp(cam.ey, k.y, 1 - Math.exp(-dt * 14)); const dy = cam.ey - k.y, sh = X.shake[pane] * X.shakeAmt;
  cam.up.set(0, 1, 0); cam.position.set(o.x - d[0] * cam.back + rnd(-sh, sh) * .3, Math.max(1.3, o.y + dy - d[1] * cam.back + .12 + rnd(-sh, sh) * .3), o.z - d[2] * cam.back + rnd(-sh, sh) * .3); cam.lookAt(o.x + d[0] * 20, o.y + dy + d[1] * 20, o.z + d[2] * 20); if (flip) cam.rotateZ(Math.PI);
  const fov = cam.baseFov - (k.draw ? 5 : 0); if (Math.abs(cam.fov - fov) > .05) { cam.fov = lerp(cam.fov, fov, 1 - Math.exp(-dt * 10)); cam.updateProjectionMatrix(); }
}
/* before each view is drawn: leave out anyone standing right in front of its camera */
function clear(cam, S, k, X) { S.ks.forEach((e, i) => { X.ks[i].root.visible = !e.dead && (e === k ? cam.back > 1.15 : Math.hypot(e.x - cam.position.x, e.y + .9 - cam.position.y, e.z - cam.position.z) > Math.max(2.3, cam.back * .74)); }); }
window.VIEW = { CLASS, become, clear, World, Knight, pose, lens, follow, skyDome, soft, tint, cyl, ball, cone, ring, glue, toy, glowMat, blockGeo, blockMat, starMesh, oreGeo, wGeo, TEAM, HAT, CAPE, DOT, STEEL, GOLD, WOOD, DARK };
})();
