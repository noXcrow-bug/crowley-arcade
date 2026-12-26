/* Smash Summit: everything you can see up close, built from simple shapes (three.js r128). */
(function () {
'use strict';
const T3 = THREE, M = Math, TAU = M.PI * 2;
const C = h => new T3.Color(h).convertSRGBToLinear();
const BM = o => { const m = new T3.MeshBasicMaterial(o); m.toneMapped = false; return m; };
const cache = {};
function mat(hex, o) { const k = hex + JSON.stringify(o || 0); return cache[k] || (cache[k] = new T3.MeshStandardMaterial(Object.assign({ color: C(hex), roughness: .62, metalness: 0 }, o && o.em ? { emissive: C(o.em), emissiveIntensity: o.ei || 1 } : {}, o && o.rough != null ? { roughness: o.rough } : {}, o && o.metal ? { metalness: o.metal } : {}, o && o.op ? { transparent: true, opacity: o.op, depthWrite: false } : {}, o && o.ds ? { side: T3.DoubleSide } : {}))); }
const SPH = new T3.SphereGeometry(1, 22, 16), CONE = new T3.ConeGeometry(1, 1, 14), CYL = new T3.CylinderGeometry(1, 1, 1, 20);
function rboxGeo(w, h, d, r, n) {   /* box with rounded corners */
  const g = new T3.BoxGeometry(w, h, d, n || 5, n || 5, n || 5), p = g.attributes.position, v = new T3.Vector3(), q = new T3.Vector3(), N = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); q.set(M.max(-w / 2 + r, M.min(w / 2 - r, v.x)), M.max(-h / 2 + r, M.min(h / 2 - r, v.y)), M.max(-d / 2 + r, M.min(d / 2 - r, v.z))); v.sub(q).normalize(); N.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r).add(q); p.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
const rb = {}; const rbox = (w, h, d, r, n) => { const k = [w, h, d, r, n].join(); return rb[k] || (rb[k] = rboxGeo(w, h, d, r, n)); };
const caps = {}; function capsule(r, l) { const k = r + ',' + l; if (caps[k]) return caps[k]; const pts = []; for (let i = 0; i <= 8; i++) { const a = -M.PI / 2 + i / 8 * M.PI / 2; pts.push(new T3.Vector2(M.max(.0001, M.cos(a) * r), M.sin(a) * r - l / 2)); } for (let i = 0; i <= 8; i++) { const a = i / 8 * M.PI / 2; pts.push(new T3.Vector2(M.max(.0001, M.cos(a) * r), M.sin(a) * r + l / 2)); } return caps[k] = new T3.LatheGeometry(pts, 14); }
function mesh(g, m, x, y, z, sx, sy, sz, rx, ry, rz, to) { const o = new T3.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); o.scale.set(sx == null ? 1 : sx, sy == null ? (sx == null ? 1 : sx) : sy, sz == null ? (sx == null ? 1 : sx) : sz); o.rotation.set(rx || 0, ry || 0, rz || 0); o.castShadow = true; if (to) to.add(o); return o; }
const grp = (to, x, y, z) => { const g = new T3.Group(); g.position.set(x || 0, y || 0, z || 0); if (to) to.add(g); return g; };

/* ---------- pictures painted on a canvas ---------- */
function tex(w, h, f, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = T3.RepeatWrapping; return t; }

/* ---------- riders ---------- */
const FUR = { moose: ['#8a5a34', '#c99a68'], bunny: ['#f6f1f4', '#ffb3c8'], robot: ['#b9c6d6', '#5f7088'], penguin: ['#26324a', '#ffffff'], dragon: ['#3fbf6b', '#d9f27a'], fox: ['#f07a26', '#fff3e2'] };
const HATS = ['none', 'beanie', 'crown', 'propeller', 'chef', 'cone', 'viking', 'unicorn', 'tophat', 'duck'];
function star(r1, r2, d) { const s = new T3.Shape(); for (let i = 0; i < 10; i++) { const a = i * M.PI / 5 + M.PI / 2, r = i % 2 ? r2 : r1; s[i ? 'lineTo' : 'moveTo'](M.cos(a) * r, M.sin(a) * r); } s.closePath(); const g = new T3.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: r1 * .1, bevelThickness: d * .3, bevelSegments: 2 }); g.translate(0, 0, -d / 2); return g; }
const STAR = star(1, .5, .35);
function hat(k, to, col) {
  const g = grp(to); if (k === 'none') return g;
  if (k === 'beanie') { mesh(SPH, mat(col), 0, 0, 0, .56, .42, .56, 0, 0, 0, g); mesh(new T3.TorusGeometry(.5, .11, 8, 24), mat('#ffffff'), 0, -.02, 0, 1, 1, 1, M.PI / 2, 0, 0, g); mesh(SPH, mat('#ffffff'), 0, .46, 0, .16, .16, .16, 0, 0, 0, g); }
  if (k === 'crown') { mesh(new T3.CylinderGeometry(.42, .36, .26, 20, 1, true), mat('#ffc61a', { metal: .5, rough: .3, ds: 1 }), 0, .1, 0, 1, 1, 1, 0, 0, 0, g); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; mesh(CONE, mat('#ffc61a', { metal: .5, rough: .3 }), M.cos(a) * .4, .33, M.sin(a) * .4, .1, .24, .1, 0, 0, 0, g); mesh(SPH, mat(i % 2 ? '#ff3d6e' : '#2fb4ff', { rough: .2 }), M.cos(a) * .41, .1, M.sin(a) * .41, .07, .07, .07, 0, 0, 0, g); } }
  if (k === 'propeller') { mesh(SPH, mat('#ff4d3d'), 0, 0, 0, .5, .36, .5, 0, 0, 0, g); mesh(SPH, mat('#ffd21a'), 0, .012, .02, .5, .36, .32, 0, 0, 0, g); mesh(CYL, mat('#3a4456'), 0, .42, 0, .035, .16, .035, 0, 0, 0, g); g.userData.spin = grp(g, 0, .5, 0); mesh(rbox(1, .05, .16, .024, 2), mat('#2fb4ff'), 0, 0, 0, 1, 1, 1, .3, 0, 0, g.userData.spin); }
  if (k === 'chef') { mesh(CYL, mat('#ffffff'), 0, .1, 0, .38, .34, .38, 0, 0, 0, g); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; mesh(SPH, mat('#ffffff'), M.cos(a) * .24, .42, M.sin(a) * .24, .25, .22, .25, 0, 0, 0, g); } mesh(SPH, mat('#ffffff'), 0, .52, 0, .28, .22, .28, 0, 0, 0, g); }
  if (k === 'cone') { mesh(rbox(.86, .08, .86, .035, 2), mat('#ff6a13'), 0, -.02, 0, 1, 1, 1, 0, 0, 0, g); mesh(new T3.CylinderGeometry(.09, .36, .8, 20), mat('#ff6a13'), 0, .38, 0, 1, 1, 1, 0, 0, 0, g); mesh(new T3.CylinderGeometry(.19, .275, .2, 20), mat('#ffffff'), 0, .4, 0, 1.03, 1, 1.03, 0, 0, 0, g); }
  if (k === 'viking') { mesh(SPH, mat('#9aa7b8', { metal: .6, rough: .35 }), 0, 0, 0, .55, .42, .55, 0, 0, 0, g); mesh(new T3.TorusGeometry(.53, .06, 8, 24), mat('#c98a2c', { metal: .4, rough: .4 }), 0, 0, 0, 1, 1, 1, M.PI / 2, 0, 0, g); for (const s of [-1, 1]) { mesh(CONE, mat('#fff4d9'), s * .68, .26, 0, .13, .5, .13, 0, 0, -s * .55, g); } }
  if (k === 'unicorn') { mesh(CONE, mat('#ffd86b', { metal: .3, rough: .3 }), 0, .3, .22, .12, .75, .12, .35, 0, 0, g); ['#ff5fa2', '#ffc61a', '#3fd17a', '#2fb4ff', '#9b6bff'].forEach((c, i) => mesh(SPH, mat(c), 0, .08 - i * .17, -.16 - M.sin(i * .5) * .34, .17, .2, .2, 0, 0, 0, g)); }
  if (k === 'tophat') { mesh(CYL, mat('#20283a'), 0, 0, 0, .6, .05, .6, 0, 0, 0, g); mesh(CYL, mat('#20283a'), 0, .32, 0, .37, .62, .37, 0, 0, 0, g); mesh(CYL, mat(col), 0, .1, 0, .385, .13, .385, 0, 0, 0, g); }
  if (k === 'duck') { mesh(SPH, mat('#ffd21a'), 0, .14, -.04, .34, .26, .42, 0, 0, 0, g); mesh(SPH, mat('#ffd21a'), 0, .46, .2, .23, .23, .23, 0, 0, 0, g); mesh(CONE, mat('#ff7a1a'), 0, .43, .46, .09, .16, .09, M.PI / 2, 0, 0, g); for (const s of [-1, 1]) mesh(SPH, mat('#1b2130'), s * .11, .53, .37, .035, .035, .035, 0, 0, 0, g); }
  return g;
}
const HATY = { moose: .56, bunny: .5, robot: .5, penguin: .5, dragon: .52, fox: .5 };
function rider(char, col, hatK) {
  const R = { root: new T3.Group(), char }, [f1, f2] = FUR[char], fur = mat(f1), lite = mat(f2), dark = mat('#1b2130', { rough: .3 }), jac = mat(col), glove = mat('#ffffff');
  R.tilt = grp(R.root); R.sq = grp(R.tilt);
  /* the rocket board */
  const B = R.board = grp(R.sq, 0, .16, 0);
  const bg = rbox(.86, .15, 2.5, .07, 10), bm = new T3.Mesh(R.boardGeo = bg.clone(), mat(col, { rough: .35 })); { const p = bm.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), a = M.max(0, M.abs(z) - .7); p.setY(i, p.getY(i) + a * a * .75); p.setX(i, p.getX(i) * (1 - a * a * .75)); } bm.geometry.computeVertexNormals(); } bm.castShadow = true; B.add(bm);
  mesh(rbox(.3, .06, 1.5, .028, 3), mat('#ffffff', { rough: .4 }), 0, .07, 0, 1, 1, 1, 0, 0, 0, B);
  R.flame = []; for (const s of [-1, 1]) { mesh(CYL, mat('#5b687c', { metal: .6, rough: .35 }), s * .3, .17, -.92, .15, .56, .15, M.PI / 2, 0, 0, B); mesh(SPH, mat('#ffffff'), s * .3, .17, -.62, .15, .15, .2, 0, 0, 0, B); const fl = mesh(CONE, BM({ color: C('#ff9a1f') }), s * .3, .17, -1.45, .13, .6, .13, -M.PI / 2, 0, 0, B); fl.castShadow = false; const f2 = mesh(CONE, BM({ color: C('#fff2b0') }), 0, -.12, 0, .55, .6, .55, 0, 0, 0, fl); f2.castShadow = false; R.flame.push(fl); }
  /* body, standing a bit sideways like a snowboarder */
  const P = R.body = grp(R.sq, 0, .3, 0);
  R.legs = []; for (const s of [-1, 1]) { const l = grp(P, s * .24, .34, s * .06); mesh(capsule(.16, .2), dark, 0, -.1, 0, 1, 1, 1, 0, 0, 0, l); mesh(rbox(.34, .24, .5, .11, 4), mat('#3a4456'), 0, -.24, .06, 1, 1, 1, 0, 0, 0, l); R.legs.push(l); }
  const U = R.up = grp(P, 0, .42, 0);
  mesh(SPH, jac, 0, .28, 0, .5, .46, .42, 0, 0, 0, U); mesh(new T3.TorusGeometry(.42, .075, 8, 24), mat('#ffffff'), 0, .02, 0, 1, .86, 1, M.PI / 2, 0, 0, U); mesh(rbox(.07, .6, .1, .03, 2), mat('#ffffff'), 0, .3, .39, 1, 1, 1, -.1, 0, 0, U);
  R.arms = []; for (const s of [-1, 1]) { const a = grp(U, s * .43, .46, 0); mesh(capsule(.14, .3), jac, 0, -.17, 0, 1, 1, 1, 0, 0, 0, a); mesh(SPH, glove, 0, -.44, 0, .18, .18, .18, 0, 0, 0, a); a.rotation.z = s * .8; R.arms.push(a); }
  mesh(new T3.TorusGeometry(.27, .12, 8, 20), mat(col === '#ffb800' ? '#ff5fa2' : '#ffd21a'), 0, .7, 0, 1, 1, 1, M.PI / 2, 0, 0, U); R.scarf = []; let to = grp(U, .18, .7, -.24); for (let i = 0; i < 3; i++) { mesh(rbox(.2, .07, .34, .03, 2), mat(col === '#ffb800' ? '#ff5fa2' : '#ffd21a'), 0, 0, -.16, 1, 1, 1, 0, 0, 0, to); R.scarf.push(to); to = grp(to, 0, 0, -.31); }
  /* head */
  const H = R.head = grp(U, 0, 1.12, .04), eyes = (x, y, z, r) => { R.eyes = []; for (const s of [-1, 1]) { const e = grp(H, s * x, y, z); mesh(SPH, mat('#ffffff', { rough: .25 }), 0, 0, 0, r, r * 1.2, r * .7, 0, 0, 0, e); mesh(SPH, dark, -s * r * .12, -r * .05, r * .42, r * .58, r * .72, r * .42, 0, 0, 0, e); mesh(SPH, mat('#ffffff', { em: '#ffffff' }), r * .16, r * .32, r * .78, r * .2, r * .2, r * .1, 0, 0, 0, e).castShadow = false; R.eyes.push(e); } };
  if (char === 'robot') {
    mesh(rbox(1.16, .96, .96, .22, 6), mat(f1, { metal: .35, rough: .35 }), 0, 0, 0, 1, 1, 1, 0, 0, 0, H); mesh(rbox(.94, .66, .2, .09, 4), mat('#16233a', { rough: .15 }), 0, .02, .43, 1, 1, 1, 0, 0, 0, H);
    R.eyes = []; for (const s of [-1, 1]) { const e = grp(H, s * .22, .08, .55); mesh(SPH, BM({ color: C('#4ff0ff') }), 0, 0, 0, .13, .17, .04, 0, 0, 0, e); R.eyes.push(e); mesh(CYL, mat(col), s * .62, 0, 0, .2, .14, .2, 0, 0, M.PI / 2, H); }
    mesh(new T3.TorusGeometry(.15, .03, 6, 16, M.PI), BM({ color: C('#4ff0ff') }), 0, -.1, .55, 1, 1, 1, 0, 0, M.PI, H); if (hatK === 'none') { mesh(CYL, mat(f2), 0, .58, 0, .035, .3, .035, 0, 0, 0, H); mesh(SPH, mat('#ff4d3d', { em: '#ff2a1a', ei: .7 }), 0, .78, 0, .12, .12, .12, 0, 0, 0, H); }
  } else {
    mesh(SPH, fur, 0, 0, 0, .62, .57, .56, 0, 0, 0, H);
    if (char === 'moose') { mesh(SPH, lite, 0, -.17, .46, .36, .28, .32, 0, 0, 0, H); for (const s of [-1, 1]) { mesh(SPH, dark, s * .13, -.08, .74, .055, .07, .04, 0, 0, 0, H); mesh(SPH, fur, s * .62, .2, -.05, .2, .1, .12, 0, 0, s * .3, H); const a = grp(H, s * .36, .42, -.06); const am = mat('#e8c48e'); mesh(capsule(.07, .34), am, s * .2, .12, 0, 1, 1, 1, 0, 0, -s * 1.05, a); mesh(SPH, am, s * .56, .32, 0, .3, .2, .08, 0, 0, s * .5, a); for (let i = 0; i < 4; i++) mesh(capsule(.055, .16), am, s * (.36 + i * .15), .5 + i * .04, 0, 1, 1, 1, 0, 0, -s * (i * .28 - .3), a); } eyes(.22, .16, .43, .15); }
    if (char === 'bunny') { R.ears = []; for (const s of [-1, 1]) { const e = grp(H, s * .24, .44, -.04); mesh(capsule(.15, .6), fur, 0, .38, 0, 1, 1, .6, 0, 0, 0, e); mesh(capsule(.08, .5), lite, 0, .38, .07, 1, 1, .5, 0, 0, 0, e); e.rotation.z = -s * .18; R.ears.push(e); mesh(SPH, fur, s * .16, -.2, .46, .2, .16, .16, 0, 0, 0, H); mesh(SPH, lite, s * .42, -.14, .36, .11, .08, .08, 0, 0, 0, H); } mesh(SPH, mat('#ff6f9c'), 0, -.09, .6, .08, .06, .06, 0, 0, 0, H); mesh(rbox(.16, .16, .06, .02, 2), mat('#ffffff'), 0, -.35, .54, 1, 1, 1, 0, 0, 0, H); eyes(.23, .1, .45, .15); mesh(SPH, fur, 0, .05, -.45, .2, .2, .2, 0, 0, 0, U); }
    if (char === 'penguin') { for (const s of [-1, 1]) mesh(SPH, lite, s * .2, 0, .22, .3, .4, .36, 0, 0, 0, H); mesh(SPH, lite, 0, -.2, .24, .38, .28, .36, 0, 0, 0, H); mesh(CONE, mat('#ff9a1f'), 0, -.1, .68, .16, .34, .11, M.PI / 2, 0, 0, H); mesh(CONE, fur, 0, .62, -.04, .1, .26, .1, -.5, 0, 0, H); eyes(.21, .13, .48, .14); }
    if (char === 'dragon') { mesh(SPH, fur, 0, -.12, .44, .37, .27, .34, 0, 0, 0, H); mesh(SPH, lite, 0, -.26, .4, .33, .18, .32, 0, 0, 0, H); for (const s of [-1, 1]) { mesh(SPH, mat('#1f7d40'), s * .14, 0, .73, .055, .055, .05, 0, 0, 0, H); mesh(CONE, mat('#fff0c2'), s * .32, .58, -.12, .1, .42, .1, -.35, 0, -s * .3, H); const w = grp(U, s * .34, .5, -.32); const ws = new T3.Shape(); ws.moveTo(0, 0); ws.quadraticCurveTo(.5, .75, 1.05, .6); ws.quadraticCurveTo(.8, .36, .86, .1); ws.quadraticCurveTo(.6, .16, .5, -.12); ws.quadraticCurveTo(.3, .02, 0, 0); mesh(new T3.ShapeGeometry(ws, 8), mat('#ff8a3c', { ds: 1 }), 0, 0, 0, s, 1, 1, 0, s * .5, 0, w); (R.wings = R.wings || []).push(w); } for (let i = 0; i < 3; i++) mesh(CONE, mat('#ff8a3c'), 0, .52 - i * .24, -.3 - i * .13, .1, .28, .14, -.7 - i * .4, 0, 0, H); eyes(.23, .2, .4, .16); }
    if (char === 'fox') { for (const s of [-1, 1]) { mesh(SPH, lite, s * .3, -.16, .3, .26, .25, .24, 0, 0, 0, H); mesh(CONE, fur, s * .38, .58, -.04, .22, .5, .14, 0, 0, -s * .25, H); mesh(CONE, mat('#3a2a2a'), s * .43, .74, -.04, .1, .22, .1, 0, 0, -s * .25, H); mesh(CONE, lite, s * .37, .54, .05, .12, .3, .08, 0, 0, -s * .25, H); } mesh(CONE, lite, 0, -.14, .6, .22, .42, .17, M.PI / 2, 0, 0, H); mesh(SPH, dark, 0, -.1, .8, .08, .07, .06, 0, 0, 0, H); eyes(.23, .12, .44, .145); const t = R.tail = grp(U, 0, .1, -.34); mesh(SPH, fur, 0, .16, -.34, .24, .24, .46, .5, 0, 0, t); mesh(SPH, lite, 0, .4, -.66, .19, .19, .24, .5, 0, 0, t); }
  }
  R.hat = hat(hatK || 'none', H, col); R.hat.position.y = HATY[char];
  R.mats = null; R.blink = M.random() * 4;
  /* things that show on a rider when something happens */
  const F = R.fx = grp(R.root);
  R.bub = mesh(SPH, new T3.MeshStandardMaterial({ color: C('#9fe8ff'), transparent: true, opacity: .32, roughness: .05, depthWrite: false, emissive: C('#4aa8ff'), emissiveIntensity: .35 }), 0, 1.25, 0, 1.75, 1.75, 1.75, 0, 0, 0, F);
  R.cube = mesh(rbox(1.9, 2.7, 1.9, .16, 3), new T3.MeshStandardMaterial({ color: C('#a8e4ff'), transparent: true, opacity: .52, roughness: .08, depthWrite: false, emissive: C('#2f8fd8'), emissiveIntensity: .25 }), 0, 1.35, 0, 1, 1, 1, 0, 0, 0, F);
  R.stars = grp(F, 0, 2.7, 0); for (let i = 0; i < 3; i++) { const a = i * TAU / 3; mesh(STAR, mat('#ffd21a', { em: '#ffae00', ei: .5 }), M.cos(a) * .7, 0, M.sin(a) * .7, .2, .2, .2, 0, 0, 0, R.stars); }
  R.chute = grp(R.tilt, 0, 3.6, 0); { const c = mesh(new T3.SphereGeometry(1.7, 16, 8, 0, TAU, 0, M.PI / 2.4), mat(col, { ds: 1 }), 0, -.6, 0, 1, .9, 1, 0, 0, 0, R.chute); const c2 = mesh(new T3.SphereGeometry(1.72, 16, 8, 0, M.PI / 4, 0, M.PI / 2.4), mat('#ffffff', { ds: 1 }), 0, -.6, 0, 1, .9, 1, 0, 0, 0, R.chute); for (let i = 1; i < 4; i++) { const k = c2.clone(); k.rotation.y = i * M.PI / 2; R.chute.add(k); } for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .4; mesh(CYL, glove, M.cos(a) * .8, -1.2, M.sin(a) * .8, .015, 2.2, .015, M.sin(a) * .7, 0, -M.cos(a) * .7, R.chute); } }
  R.spring = grp(R.tilt, 0, 1.1, .5); { for (let i = 0; i < 9; i++) mesh(new T3.TorusGeometry(.2, .05, 6, 14), mat('#aeb9c9', { metal: .5, rough: .3 }), 0, 0, .1 + i * .11, 1, 1, 1, 0, 0, 0, R.spring); const gl = grp(R.spring, 0, 0, 1.35); mesh(SPH, mat('#ff3d3d', { rough: .35 }), 0, 0, 0, .52, .46, .56, 0, 0, 0, gl); mesh(SPH, mat('#ff3d3d', { rough: .35 }), .34, .14, -.05, .2, .2, .3, 0, 0, 0, gl); mesh(CYL, mat('#ffffff'), 0, 0, -.46, .36, .2, .36, M.PI / 2, 0, 0, gl); }
  R.magnet = grp(R.tilt, 0, 2.95, 0); magnet(R.magnet, .8);
  R.disco = mesh(new T3.IcosahedronGeometry(.75, 2), new T3.MeshStandardMaterial({ color: C('#e8eefc'), metalness: .9, roughness: .15, flatShading: true, emissive: C('#b14dff'), emissiveIntensity: .5 }), 0, 3.6, 0, 1, 1, 1, 0, 0, 0, F);
  for (const k of ['bub', 'cube', 'disco']) R[k].castShadow = false;
  for (const k of ['bub', 'cube', 'stars', 'chute', 'spring', 'magnet', 'disco']) R[k].visible = false;
  return R;
}
function magnet(to, s) { const g = grp(to); g.scale.setScalar(s); mesh(new T3.TorusGeometry(.5, .19, 10, 24, M.PI), mat('#ff3d3d', { rough: .35 }), 0, 0, 0, 1, 1, 1, 0, 0, 0, g); for (const x of [-1, 1]) { mesh(CYL, mat('#ff3d3d', { rough: .35 }), x * .5, -.17, 0, .19, .36, .19, 0, 0, 0, g); mesh(CYL, mat('#eef2f8', { rough: .35 }), x * .5, -.45, 0, .195, .24, .195, 0, 0, 0, g); } return g; }

/* ---------- gifts, yeti, twister ---------- */
function gift() {
  const g = new T3.Group(), b = grp(g, 0, .75, 0), cols = ['#ff4d8d', '#8b5cff', '#19b8ff', '#ff8a1f'], c = cols[M.floor(M.random() * 4)];
  mesh(rbox(1.25, 1.05, 1.25, .12, 4), mat(c), 0, 0, 0, 1, 1, 1, 0, 0, 0, b); mesh(rbox(1.36, .3, 1.36, .1, 3), mat(c), 0, .5, 0, 1, 1, 1, 0, 0, 0, b); mesh(rbox(.28, 1.4, 1.4, .05, 2), mat('#fff3b8'), 0, .03, 0, 1, 1, 1, 0, 0, 0, b); mesh(rbox(1.4, 1.4, .28, .05, 2), mat('#fff3b8'), 0, .03, 0, 1, 1, 1, 0, 0, 0, b);
  for (const s of [-1, 1]) mesh(new T3.TorusGeometry(.24, .08, 8, 16), mat('#fff3b8'), s * .24, .86, 0, 1, .8, 1, 0, 0, s * .5, b);
  g.userData.box = b; const ch = g.userData.chute = grp(g, 0, 3.1, 0); mesh(new T3.SphereGeometry(1.5, 16, 8, 0, TAU, 0, M.PI / 2.4), mat('#ffffff', { ds: 1 }), 0, -.6, 0, 1, .8, 1, 0, 0, 0, ch); return g;
}
function ball() { return mesh(new T3.IcosahedronGeometry(.62, 2), mat('#ffffff', { em: '#8fc4ff', ei: .25 }), 0, 0, 0); }
function yeti() {
  const g = new T3.Group(), w = mat('#e9f4ff'), s = mat('#7cb8e8'), b = g.userData.b = grp(g);
  mesh(SPH, w, 0, 1.7, 0, 1.25, 1.3, 1.05, 0, 0, 0, b); for (let i = 0; i < 22; i++) { const a = i * 2.4, y = .8 + i * .085; mesh(CONE, w, M.cos(a) * 1.12, y, M.sin(a) * .95, .26, .55, .26, M.PI - M.sin(a) * .5, 0, M.cos(a) * .5, b); }
  mesh(SPH, s, 0, 2.5, .55, .72, .62, .55, 0, 0, 0, b); for (const x of [-1, 1]) { mesh(SPH, mat('#ffffff'), x * .26, 2.68, 1.0, .19, .22, .12, 0, 0, 0, b); mesh(SPH, mat('#1b2130'), x * .24, 2.66, 1.1, .1, .12, .06, 0, 0, 0, b); mesh(CONE, mat('#ffe9b8'), x * .62, 3.25, .2, .16, .5, .16, 0, 0, -x * .5, b); mesh(CONE, mat('#ffffff'), x * .2, 2.25, 1.06, .07, .22, .07, 0, 0, 0, b); mesh(rbox(.7, .5, 1, .2, 4), s, x * .55, .25, .1, 1, 1, 1, 0, 0, 0, b); }
  mesh(SPH, mat('#2a3c58'), 0, 2.3, .98, .34, .12, .1, 0, 0, 0, b); g.userData.arms = [-1, 1].map(x => { const a = grp(b, x * 1.1, 2.2, .1); mesh(capsule(.36, 1), w, x * .15, .5, 0, 1, 1, 1, 0, 0, -x * .3, a); mesh(SPH, s, x * .34, 1.2, 0, .42, .42, .36, 0, 0, 0, a); return a; }); return g;
}
function twister() { const g = new T3.Group(); for (let i = 0; i < 7; i++) { const t = mesh(new T3.TorusGeometry(.45 + i * .2, .17 + i * .025, 8, 22), new T3.MeshStandardMaterial({ color: C(i % 2 ? '#ffffff' : '#bfe3ff'), transparent: true, opacity: .8, roughness: .6 }), 0, .3 + i * .55, 0, 1, 1, .9, M.PI / 2 + .12, 0, 0, g); t.castShadow = i > 3; } return g; }

/* ---------- pickup models, for the little pictures ---------- */
function item(k) {
  const g = new T3.Group();
  if (k === 'snow') [[-.5, -.35], [.5, -.35], [0, .42]].forEach(p => mesh(SPH, mat('#eaf6ff', { em: '#86bdf5', ei: .28 }), p[0], p[1], 0, .52, .52, .52, 0, 0, 0, g));
  if (k === 'glove') { mesh(SPH, mat('#ff3d3d', { rough: .35 }), .1, .28, 0, .74, .68, .6, 0, 0, 0, g); mesh(SPH, mat('#ff3d3d', { rough: .35 }), -.6, .1, .22, .27, .42, .3, 0, 0, .4, g); mesh(rbox(.95, .42, .8, .14, 4), mat('#ffffff'), .1, -.52, 0, 1, 1, 1, 0, 0, 0, g); for (let i = 0; i < 2; i++) mesh(new T3.TorusGeometry(.3, .07, 6, 16), mat('#aeb9c9', { metal: .4 }), .1, -.85 - i * .15, 0, 1, 1, 1, M.PI / 2, 0, 0, g); }
  if (k === 'magnet') magnet(g, 1.3).position.y = -.1;
  if (k === 'yeti') { const y = yeti(); y.scale.setScalar(.92); y.position.y = -2.3; g.add(y); }
  if (k === 'bubble') { mesh(SPH, new T3.MeshStandardMaterial({ color: C('#7fdcff'), transparent: true, opacity: .75, roughness: .05, emissive: C('#2a90ff'), emissiveIntensity: .3 }), 0, 0, 0, .95, .95, .95, 0, 0, 0, g); mesh(SPH, mat('#ffffff', { em: '#ffffff' }), -.34, .4, .72, .2, .13, .08, 0, 0, .7, g); }
  if (k === 'giant') { mesh(SPH, mat('#ff9a2e', { rough: .4 }), 0, .1, 0, .85, .62, .8, 0, 0, 0, g); mesh(CYL, mat('#6b3d1e'), 0, -.2, 0, .86, .2, .82, 0, 0, 0, g); mesh(CYL, mat('#52c44a'), 0, -.06, 0, .93, .1, .88, 0, 0, 0, g); mesh(CYL, mat('#ffcf4a'), 0, -.34, 0, .9, .08, .86, 0, .4, 0, g); mesh(SPH, mat('#ff9a2e', { rough: .4 }), 0, -.45, 0, .84, .25, .8, 0, 0, 0, g); for (let i = 0; i < 9; i++) { const a = i * 2.4; mesh(SPH, mat('#fff6df'), M.cos(a) * .15 * M.sqrt(i) * 1.1, .7 - i * .025, M.sin(a) * .15 * M.sqrt(i) * 1.1, .05, .03, .07, 0, a, 0, g); } }
  return g;
}

/* ---------- Grumble, the mountain giant ---------- */
function rocky(r, det, hex, sn, seed) {   /* a lumpy boulder with snow on top */
  const g = new T3.IcosahedronGeometry(r, det), p = g.attributes.position, col = new Float32Array(p.count * 3), v = new T3.Vector3(), n = new T3.Vector3(), a = C(hex), b = C('#ffffff'), c = new T3.Color();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const u = v.clone().normalize(), k = 1 + .09 * M.sin(u.x * 5 + seed) * M.cos(u.y * 6 + seed * 2) + .06 * M.sin(u.z * 9 + seed * 3 + u.y * 4); v.multiplyScalar(k); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); const N = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { n.fromBufferAttribute(N, i); v.fromBufferAttribute(p, i); const s = M.max(0, M.min(1, (n.y - sn) * 6)); c.copy(a).multiplyScalar(.85 + .3 * (.5 + .5 * M.sin(v.y * 2.2 / r * 3))).lerp(b, s); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new T3.BufferAttribute(col, 3)); return g;
}
function pine(h, to, x, y, z, s) { const g = grp(to, x, y, z); g.scale.setScalar(s || 1); mesh(CYL, mat('#6b4a33'), 0, h * .12, 0, h * .05, h * .26, h * .05, 0, 0, 0, g); for (let i = 0; i < 3; i++) { mesh(CONE, mat('#1f7a58'), 0, h * (.38 + i * .22), 0, h * (.27 - i * .06), h * .36, h * (.27 - i * .06), 0, 0, 0, g); mesh(CONE, mat('#ffffff'), 0, h * (.45 + i * .22), 0, h * (.19 - i * .045), h * .23, h * (.19 - i * .045), 0, 0, 0, g); } return g; }
function giant() {
  const G = { root: new T3.Group(), hands: [] }, rock = (hs) => new T3.MeshStandardMaterial({ vertexColors: true, roughness: .85, flatShading: true });
  const rm = rock(); G.mat = rm; const H = G.head = grp(G.root), add = (g, x, y, z, to) => { const m = new T3.Mesh(g, rm); m.position.set(x, y, z); m.castShadow = true; (to || H).add(m); return m; };
  add(rocky(6, 4, '#7d8fb0', .55, 1), 0, 1, 0).scale.set(1.12, 1, .92); add(rocky(3.4, 3, '#8b9cbd', .75, 3), 0, -2.6, 2.6).scale.set(1.35, .75, 1);
  G.brow = [-1, 1].map(s => { const b = add(rocky(1.5, 2, '#56688c', .3, 5 + s), s * 2.35, 3.75, 5.0); b.scale.set(1.35, .45, .6); return b; });
  G.eyes = [-1, 1].map(s => { const e = grp(H, s * 2.15, 1.7, 5.05); mesh(SPH, mat('#fff7d6', { em: '#ffdf70', ei: .55 }), 0, 0, 0, 1.3, 1.35, .75, 0, 0, 0, e); const pu = mesh(SPH, mat('#1b2130', { rough: .3 }), 0, 0, .5, .52, .62, .34, 0, 0, 0, e); mesh(SPH, mat('#ffffff', { em: '#ffffff' }), .18, .24, .8, .16, .16, .1, 0, 0, 0, e); e.userData.p = pu; return e; });
  G.nose = mesh(SPH, new T3.MeshStandardMaterial({ color: C('#ff7a3c'), roughness: .5, emissive: C('#ff3d00'), emissiveIntensity: 0 }), 0, -.2, 5.9, 1.25, 1.05, 1.1, 0, 0, 0, H);
  G.mouth = mesh(SPH, mat('#2b3557'), 0, -2.3, 5.4, 1.8, .5, .6, 0, 0, 0, H); for (const s of [-1, 1]) mesh(rbox(.6, .7, .4, .12, 2), mat('#ffffff'), s * .55, .32, .5, 1 / 1.8, 1 / .5, 1 / .6, 0, 0, 0, G.mouth);
  for (let i = 0; i < 9; i++) { const a = (i - 4) * .3; mesh(CONE, mat('#d9f0ff', { rough: .2 }), M.sin(a) * 5, -4.4 + M.abs(i - 4) * .35, M.cos(a) * 4.6, .7, 2.8 - M.abs(i - 4) * .3, .7, M.PI, 0, 0, H); }
  [[0, 6.6, 0, 5], [-2.5, 6, .6, 3.8], [2.6, 5.9, .4, 4.1], [-1.2, 6.3, 1.9, 3], [1.4, 6.3, -1.8, 4], [-4.2, 4.9, -.5, 3], [4.3, 4.8, -.6, 3.2]].forEach(t => { const p = pine(t[3], H, t[0], t[1] - .5, t[2]); p.rotation.z = -t[0] * .07; });
  G.body = grp(G.root); add(rocky(12, 4, '#6b7da0', .5, 8), 0, -14, -5, G.body).scale.set(1.5, .9, .8);
  for (const s of [-1, 1]) { const h = grp(G.root); const hm = new T3.MeshStandardMaterial({ vertexColors: true, roughness: .85, flatShading: true, emissive: C('#19d8ff'), emissiveIntensity: 0 }); const put = (r, d, x, y, z, a, b, c2) => { const m = new T3.Mesh(rocky(r, d, '#7d8fb0', .62, r * 3 + x), hm); m.position.set(x, y, z); m.scale.set(a, b, c2); m.castShadow = true; h.add(m); }; put(2, 3, 0, .4, 0, 1.15, .8, 1.05); for (let i = 0; i < 3; i++) put(.85, 2, (i - 1) * 1.35, -.1, 2, .85, .75, 1.35); put(.8, 2, -s * 2.3, 0, .6, .9, .75, 1.2);
    const arm = add(rocky(1.8, 3, '#6b7da0', .7, 11), 0, 0, 0, G.root); G.hands.push({ g: h, m: hm, arm }); }
  return G;
}
function trophy() {
  const g = new T3.Group(), au = mat('#ffc21a', { metal: .55, rough: .22, em: '#a85a00', ei: .28 }), pts = [[0, .55], [.18, .55], [.2, 1.05], [.34, 1.2], [.85, 1.6], [1.08, 2.2], [1.12, 2.85], [1.02, 2.85], [.95, 2.2], [.7, 1.75], [0, 1.6]].map(p => new T3.Vector2(p[0], p[1])); mesh(new T3.LatheGeometry(pts, 30), au, 0, 0, 0, 1, 1, 1, 0, 0, 0, g).material.side = T3.DoubleSide;
  for (const s of [-1, 1]) mesh(new T3.TorusGeometry(.46, .1, 8, 22, M.PI * 1.25), au, s * 1.12, 2.2, 0, 1, 1.15, 1, 0, s < 0 ? M.PI : 0, -M.PI * .62, g); mesh(CYL, mat('#6b3d1e'), 0, .18, 0, .72, .36, .72, 0, 0, 0, g); mesh(CYL, au, 0, .44, 0, .55, .2, .55, 0, 0, 0, g); mesh(STAR, mat('#ffffff', { em: '#fff3c0', ei: .5 }), 0, 2.25, 1.02, .42, .42, .3, 0, 0, 0, g); return g;
}
window.MODELS = { trophy, BM, C, mat, mesh, grp, SPH, CONE, CYL, STAR, rbox, capsule, tex, rider, hat, HATS, FUR, gift, ball, yeti, twister, item, giant, pine, rocky, magnet };
})();
