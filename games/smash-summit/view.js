/* Smash Summit: draws the summit, the avalanche run and the podium scene behind the menus. */
(function () {
'use strict';
const T3 = THREE, M = Math, TAU = M.PI * 2, X = SIM, { BM, C, mat, mesh, grp, SPH, CONE, CYL, STAR, rbox, tex } = MODELS;
const lerp = (a, b, k) => a + (b - a) * k, cl = X.clamp, V = {}, v3 = new T3.Vector3(), o3 = new T3.Object3D(), c3 = new T3.Color();
const noise = (x, z) => M.sin(x * .7 + z * .3) * .5 + M.sin(x * .23 - z * .51 + 2) * .35 + M.sin(x * 1.9 + z * 1.4) * .15;
/* light and sky for each time of day */
const SKY = {
  day:   { top: '#2f8fe8', mid: '#8fd3ff', low: '#eaf8ff', fog: '#cfeaff', sun: '#fff1d6', si: 2.0, amb: '#bfe0ff', gr: '#a9c4ea', ai: 1.0, dir: [18, 30, 14], cloud: '#ffffff', snow: '#d2e3f8', shade: '#86b1e6' },
  dusk:  { top: '#4a3f9f', mid: '#ff8f7a', low: '#ffd9a0', fog: '#ffc3a3', sun: '#ffc184', si: 2.5, amb: '#c5b2ff', gr: '#8f86d8', ai: 1.0, dir: [-24, 20, 10], cloud: '#ffd2bd', snow: '#f0dbe0', shade: '#9a8fdc' },
  night: { top: '#0c1440', mid: '#223a86', low: '#4c78c0', fog: '#3a5fa8', sun: '#cfe0ff', si: 1.55, amb: '#8fa9ff', gr: '#4f62b8', ai: 1.0, dir: [12, 28, 16], cloud: '#7f9ce0', snow: '#d3e0fb', shade: '#7690de', stars: 1 },
  cave:  { top: '#070c2c', mid: '#14306e', low: '#2f78c0', fog: '#1a4488', sun: '#c8ecff', si: 1.35, amb: '#86c8ff', gr: '#5a5fe0', ai: 1.15, dir: [10, 30, 16], cloud: '#6f9ce0', snow: '#bcdcf6', shade: '#5688dc', stars: 1 },
  canyon: { top: '#3a63c4', mid: '#ff9e6b', low: '#ffe0a8', fog: '#ffc79a', sun: '#ffd9a8', si: 2.3, amb: '#ffd0c0', gr: '#c98a9a', ai: .95, dir: [-20, 24, 12], cloud: '#ffd2bd', snow: '#fbe6da', shade: '#d99a8c' },
  boss:  { top: '#3b2f7d', mid: '#8b6bd6', low: '#ffc6d9', fog: '#b9a0e6', sun: '#ffe6cf', si: 2.4, amb: '#cdbcff', gr: '#8b80cf', ai: 1.05, dir: [16, 28, 20], cloud: '#dcc8ff', snow: '#e6def6', shade: '#9a94e2' }
};
let ren, cam, scene, W = null, stage = null, S = null, shake = 0, clock = 0, slow = 0, res = 1, vw = 1, vh = 1, camP = new T3.Vector3(0, 30, 30), camL = new T3.Vector3(), cut = true, zoomK = 1;

V.init = canvas => {
  ren = new T3.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  ren.outputEncoding = T3.sRGBEncoding; ren.shadowMap.enabled = true; ren.shadowMap.type = T3.PCFSoftShadowMap; ren.toneMapping = T3.LinearToneMapping; ren.toneMappingExposure = .72;
  cam = new T3.PerspectiveCamera(38, 1, .5, 900); V.cam = cam; V.ren = ren; V.size(); addEventListener('resize', V.size);
};
V.size = () => { vw = innerWidth; vh = innerHeight; const pr = M.min(devicePixelRatio || 1, 1080 / vh, 2) * res; ren.setPixelRatio(M.max(.4, pr)); ren.setSize(vw, vh, false); cam.aspect = vw / vh; cam.updateProjectionMatrix(); };
/* a slower laptop gets a slightly softer picture instead of a slower game */
let ft = 16, ftN = 0; V.pace = ms => { if (ms > 200) return; ft = lerp(ft, ms, .03); if (++ftN > 150) { if (ft > 21 && res > .55) { res -= .12; ftN = 0; V.size(); if (res < .7) ren.shadowMap.type = T3.PCFShadowMap; } } }; V.res = () => res;

/* ---------- sky, sun, clouds ---------- */
function sky(sc, k, far) {
  const s = SKY[k]; sc.fog = new T3.Fog(new T3.Color(s.fog), far ? 60 : 70, far || 260);
  const m = new T3.ShaderMaterial({ side: T3.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: C(s.top) }, b: { value: C(s.mid) }, c: { value: C(s.low) }, n: { value: s.stars ? 1 : 0 }, t: { value: 0 } },
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p;uniform vec3 a,b,c;uniform float n,t;float h(vec3 q){return fract(sin(dot(q,vec3(12.98,78.23,37.7)))*43758.5);}void main(){float y=p.y;vec3 k=y<.0?c:mix(c,mix(b,a,smoothstep(.12,.6,y)),smoothstep(.0,.16,y));if(n>.5){vec3 q=floor(p*120.);float s=step(.9965,h(q))*smoothstep(.05,.3,y);k+=s*(.6+.4*sin(t*3.+h(q.zxy)*40.));float w=sin(p.x*5.+t*.25)*.09+sin(p.x*11.-t*.4)*.04;float d=abs(y-.3-w);k+=vec3(.12,.9,.55)*exp(-d*13.)*.55*(.6+.4*sin(p.x*38.+t));k+=vec3(.5,.25,.9)*exp(-abs(y-.42-w)*15.)*.35;}gl_FragColor=linearToOutputTexel(vec4(k*1.38,1.));}' });
  const dome = new T3.Mesh(new T3.SphereGeometry(600, 32, 20), m); dome.frustumCulled = false; sc.add(dome);
  sc.add(new T3.HemisphereLight(C(s.amb), C(s.gr), s.ai));
  const sun = new T3.DirectionalLight(C(s.sun), s.si); sun.position.set(...s.dir); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
  const sh = sun.shadow.camera; sh.left = sh.bottom = -26; sh.right = sh.top = 26; sh.near = 1; sh.far = 100; sc.add(sun, sun.target);
  return { s, dome, sun, m };
}
function peak(sc, x, y, z, r, h, s) { const g = new T3.ConeGeometry(r, h, 11, 9), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = M.atan2(p.getZ(i), p.getX(i)), k = 1 + .22 * M.sin(a * 3 + r) + .14 * M.sin(a * 5 + p.getY(i) * .3); if (p.getY(i) < h / 2 - .01) { p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } } const q = g.toNonIndexed(); q.computeVertexNormals(); const n = q.attributes.normal, P = q.attributes.position, col = new Float32Array(P.count * 3), a = C('#6f86b3'), b = C(s.snow); for (let i = 0; i < P.count; i += 3) { const t = (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3 / h + .5, w = t + n.getY(i) * .5 + noise(P.getX(i), P.getZ(i)) * .12 > .72 ? 1 : .15; c3.copy(a).lerp(b, w); for (let j = 0; j < 3; j++) { col[(i + j) * 3] = c3.r; col[(i + j) * 3 + 1] = c3.g; col[(i + j) * 3 + 2] = c3.b; } } q.setAttribute('color', new T3.BufferAttribute(col, 3)); const m = new T3.Mesh(q, mat('#ffffff', { rough: .9 }).clone()); m.material.vertexColors = true; m.material.flatShading = true; m.position.set(x, y, z); sc.add(m); return m; }
function clouds(sc, s, y, r0, r1, n) { const m = new T3.InstancedMesh(new T3.SphereGeometry(1, 10, 7), new T3.MeshStandardMaterial({ color: C(s.cloud), roughness: 1, emissive: C(s.cloud), emissiveIntensity: .18 }), n); for (let i = 0; i < n; i++) { const a = i * 2.399, r = r0 + (r1 - r0) * M.sqrt((i + .5) / n), k = 5 + (i * 7 % 9); o3.position.set(M.cos(a) * r, y + M.sin(i * 1.7) * 2.4, M.sin(a) * r); o3.scale.set(k * 1.7, k * .62, k * 1.35); o3.rotation.set(0, i, 0); o3.updateMatrix(); m.setMatrixAt(i, o3.matrix); } sc.add(m); const f = new T3.Mesh(new T3.CircleGeometry(420, 32), BM({ color: C(s.cloud) })); f.rotation.x = -M.PI / 2; f.position.y = y - 1.5; sc.add(f); return m; }
function balloon(sc, x, y, z, a, b, k) { const g = grp(sc, x, y, z), t = tex(128, 8, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? a : b; c.fillRect(i * w / 8, 0, w / 8 + 1, h); } }); const bm = new T3.Mesh(new T3.SphereGeometry(4, 24, 16), new T3.MeshStandardMaterial({ map: t, roughness: .6 })); bm.scale.y = 1.15; g.add(bm); const cn = new T3.Mesh(new T3.CylinderGeometry(3.1, 1, 3, 24, 1, true), new T3.MeshStandardMaterial({ map: t, roughness: .6, side: T3.DoubleSide })); cn.position.y = -4; g.add(cn); mesh(rbox(1.5, 1.2, 1.5, .2, 3), mat('#a8703c'), 0, -7, 0, 1, 1, 1, 0, 0, 0, g); g.scale.setScalar(k || 1); return g; }

/* ---------- small flying bits: snow, sparks, confetti ---------- */
const PN = 700; let parts, pp = [], pi = 0;
function makeParts(sc) { parts = new T3.InstancedMesh(new T3.IcosahedronGeometry(1, 0), BM({ color: 0xffffff }), PN); parts.instanceColor = new T3.InstancedBufferAttribute(new Float32Array(PN * 3), 3); parts.frustumCulled = false; pp = []; for (let i = 0; i < PN; i++) pp.push({ l: 0 }); o3.scale.setScalar(0); o3.updateMatrix(); for (let i = 0; i < PN; i++) parts.setMatrixAt(i, o3.matrix); sc.add(parts); }
const colC = {}; const col = h => colC[h] || (colC[h] = C(h));
function puff(n, x, y, z, o) { for (let i = 0; i < n; i++) { const p = pp[pi], a = M.random() * TAU, s = (o.v || 5) * (.4 + M.random() * .8), u = M.random(); p.x = x + (M.random() - .5) * (o.w || .6); p.y = y + (M.random() - .5) * (o.w || .6); p.z = z + (M.random() - .5) * (o.w || .6); p.vx = M.cos(a) * s + (o.vx || 0); p.vz = M.sin(a) * s + (o.vz || 0); p.vy = (o.up == null ? 4 : o.up) * (.3 + u); p.g = o.g == null ? 12 : o.g; p.l = p.L = (o.l || .7) * (.6 + M.random() * .7); p.s = (o.s || .2) * (.5 + M.random()); if (S && S.racing) { p.s *= .62; if (o.vz == null) p.vz -= 13; } p.flat = o.flat; p.r = M.random() * 6; parts.setColorAt(pi, col(o.c[M.floor(M.random() * o.c.length)])); pi = (pi + 1) % PN; } parts.instanceColor.needsUpdate = true; }
const SNOW = ['#ffffff', '#dcefff', '#c4e2ff'], FEST = ['#ff4d3d', '#ffd21a', '#35c759', '#2f8bff', '#ff5fa2', '#9b6bff'];
V.confetti = (x, y, z, n) => puff(n || 60, x, y, z, { v: 9, up: 13, g: 9, l: 2.4, s: .2, flat: 1, c: FEST, w: 2 });
function tickParts(dt) { for (let i = 0; i < PN; i++) { const p = pp[i]; if (p.l <= 0) { if (p.on) { p.on = 0; o3.scale.setScalar(0); o3.updateMatrix(); parts.setMatrixAt(i, o3.matrix); } continue; } p.on = 1; p.l -= dt; p.vy -= p.g * dt; const f = 1 - 1.6 * dt; p.vx *= f; p.vz *= f; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const s = p.s * M.min(1, p.l / p.L * 2.2); o3.position.set(p.x, p.y, p.z); o3.rotation.set(p.r + p.l * 7, p.r, p.l * 5); o3.scale.set(s, p.flat ? s * .16 : s, s); o3.updateMatrix(); parts.setMatrixAt(i, o3.matrix); } parts.instanceMatrix.needsUpdate = true; }

/* ---------- shock rings and marks on the snow ---------- */
let rings = [];
function ringAt(sc, x, y, z, r, c, l) { const m = new T3.Mesh(new T3.RingGeometry(.82, 1, 48), BM({ color: C(c), transparent: true, depthWrite: false, side: T3.DoubleSide })); m.rotation.x = -M.PI / 2; m.position.set(x, y + .25, z); sc.add(m); rings.push({ m, r, t: 0, l: l || .5 }); }
const decal = (c, inner) => { const m = new T3.Mesh(inner ? new T3.CircleGeometry(1, 40) : new T3.RingGeometry(.86, 1, 48), BM({ color: C(c), transparent: true, opacity: inner ? .35 : .95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = -M.PI / 2; m.renderOrder = 2; return m; };

/* ---------- building the summit ---------- */
function snowCol(h, slope, s, n) { return c3.copy(col(s.snow)).lerp(col(s.shade), cl(slope * .9 + .16 + n * .2 - h * .03, 0, .85)); }
function patch(a0, a1, r0, r1, na, nr, base, s, edgeOut) {   /* a piece of the snowy top with a rocky side */
  const pos = [], colr = [], idx = [], nv = nr + 1;
  const pt = (x, y, z, c) => { pos.push(x, y, z); colr.push(c.r, c.g, c.b); };
  for (let i = 0; i <= na; i++) { const a = lerp(a0, a1, i / na), R = edgeOut ? X.edge(a) : r1; for (let j = 0; j <= nr; j++) { const r = lerp(r0, R, j / nr), x = M.cos(a) * r, z = M.sin(a) * r, h = base(x, z), sl = M.hypot(base(x + .2, z) - h, base(x, z + .2) - h) * 5; pt(x, h, z, snowCol(h, sl, s, noise(x * 1.3, z * 1.3))); } }
  for (let i = 0; i < na; i++) for (let j = 0; j < nr; j++) { const a = i * nv + j; idx.push(a, a + nv, a + 1, a + 1, a + nv, a + nv + 1); }
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(colr, 3)); g.setIndex(idx); g.computeVertexNormals(); return snowUV(g);
}
function skirt(loop, depth, s, closed) {   /* rock wall hanging from an outline; loop = [x,y,z] */
  const pos = [], colr = [], L = 6, rockA = C('#8fa3cc'), rockB = C('#5f74a5'), ice = C('#bfe3ff'), n = loop.length; let mx = 0, mz = 0; loop.forEach(p => { mx += p[0] / n; mz += p[2] / n; });
  const at = (i, j) => { const p = loop[i % n], t = j / L, k = 1 - t * t * .34 + (j ? noise(p[0] * 1.7 + j * 3, p[2] * 1.7) * .07 : .004); return [mx + (p[0] - mx) * k, p[1] - depth * t * (1 + .16 * noise(p[0], p[2] + 9)), mz + (p[2] - mz) * k]; };
  for (let i = 0; i < (closed === false ? n - 1 : n); i++) for (let j = 0; j < L; j++) { const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1); [[a, b, c], [b, d, c]].forEach(t => { t.forEach(q => pos.push(...q)); c3.copy(j === 0 ? ice : (i + j) % 2 ? rockA : rockB).lerp(rockB, j / L * .5 + .15 * noise(i * 2, j * 3)); for (let q = 0; q < 3; q++) colr.push(c3.r, c3.g, c3.b); }); }
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(colr, 3)); g.computeVertexNormals(); return g;
}
let snowTex;
const snowMat = () => { snowTex = snowTex || tex(512, 512, (c, w, h) => { c.fillStyle = '#f4f8ff'; c.fillRect(0, 0, w, h); const wrapd = f => { for (const x of [-w, 0, w]) for (const y of [-h, 0, h]) { c.save(); c.translate(x, y); f(); c.restore(); } };
    for (let i = 0; i < 46; i++) { const x = M.random() * w, y = M.random() * h, r = 24 + M.random() * 60, a = M.random() * 7, d = i % 2; wrapd(() => { c.strokeStyle = d ? 'rgba(255,255,255,.75)' : 'rgba(128,172,228,.26)'; c.lineWidth = 5 + r * .08; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r, a, a + 1.3); c.stroke(); }); }
    for (let i = 0; i < 500; i++) { c.fillStyle = i % 3 ? 'rgba(255,255,255,.9)' : 'rgba(130,175,232,.35)'; c.beginPath(); c.arc(M.random() * w, M.random() * h, .8 + M.random() * 2, 0, 7); c.fill(); } }, 1); return new T3.MeshStandardMaterial({ vertexColors: true, map: snowTex, roughness: .78, side: T3.DoubleSide }); };
const snowUV = g => { const p = g.attributes.position, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { u[i * 2] = p.getX(i) / 11; u[i * 2 + 1] = p.getZ(i) / 11; } g.setAttribute('uv', new T3.BufferAttribute(u, 2)); return g; };
const rockMat = () => new T3.MeshStandardMaterial({ vertexColors: true, roughness: .9, flatShading: true, side: T3.DoubleSide });
function rampMesh(p, y0) {
  const N = 12, pos = [], uv = [], idx = [], g = new T3.BufferGeometry(), y = i => .03 + p.H * M.pow(i / N, 1.5);
  for (let i = 0; i <= N; i++) for (const s of [-1, 1]) { pos.push(s * p.W / 2, y(i), -p.L / 2 + p.L * i / N); uv.push(s < 0 ? 0 : 1, i / N); }
  for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const n = M.max(1, M.round(p.W / 5)), t = tex(256, 256, (c, w, h) => { c.fillStyle = '#ff7a1a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 30; c.lineJoin = 'miter'; for (let i = 0; i < 3; i++) { c.beginPath(); const yy = 215 - i * 78; c.moveTo(48, yy); c.lineTo(128, yy - 56); c.lineTo(208, yy); c.stroke(); } c.fillStyle = '#ffd21a'; c.fillRect(0, 0, 14, h); c.fillRect(w - 14, 0, 14, h); }, 1); t.repeat.set(n, 1);
  const q = grp(null, p.x, y0, p.z); q.rotation.y = p.a; const m = new T3.Mesh(g, new T3.MeshStandardMaterial({ map: t, roughness: .55, side: T3.DoubleSide })); m.castShadow = m.receiveShadow = true; q.add(m);
  const sp = [], w = (a, b, c) => sp.push(...a, ...b, ...c); for (const s of [-1, 1]) for (let i = 0; i < N; i++) { const z0 = -p.L / 2 + p.L * i / N, z1 = z0 + p.L / N, x = s * p.W / 2; w([x, -.6, z0], [x, y(i), z0], [x, y(i + 1), z1]); w([x, -.6, z0], [x, y(i + 1), z1], [x, -.6, z1]); } const e = p.L / 2, h = p.W / 2, yy = y(N); w([-h, -.6, e], [h, -.6, e], [h, yy, e]); w([-h, -.6, e], [h, yy, e], [-h, yy, e]);
  const sg = new T3.BufferGeometry(); sg.setAttribute('position', new T3.Float32BufferAttribute(sp, 3)); sg.computeVertexNormals(); const sm = new T3.Mesh(sg, new T3.MeshStandardMaterial({ color: C('#7fc4f5'), roughness: .3, side: T3.DoubleSide, flatShading: true })); sm.castShadow = true; q.add(sm); return q;
}
function buildSummit(st) {
  const sc = new T3.Scene(), w = { sc, race: false }, k = st.map.id; Object.assign(w, sky(sc, k)); const s = w.s, sm = snowMat(), rm = rockMat();
  /* everything outside the slabs */
  const top = new T3.Mesh(patch(0, TAU, 0, X.IN, 72, 20, st.map.base, s), sm); top.receiveShadow = true; sc.add(top);
  const lp = []; for (let i = 0; i < 60; i++) { const a = i / 60 * TAU; lp.push([M.cos(a) * (X.IN - .02), st.map.base(M.cos(a) * X.IN, M.sin(a) * X.IN), M.sin(a) * (X.IN - .02)]); }
  sc.add(new T3.Mesh(skirt(lp, 34, s), rm));
  w.slab = []; for (let i = 0; i < X.SECT; i++) {
    const a0 = i / X.SECT * TAU + .012, a1 = (i + 1) / X.SECT * TAU - .012, g = grp(sc), t = new T3.Mesh(patch(a0, a1, X.IN + .05, 0, 12, 5, st.map.base, s, true), sm); t.receiveShadow = true; g.add(t);
    const o = []; for (let j = 0; j <= 12; j++) { const a = lerp(a0, a1, j / 12), R = X.edge(a); o.push([M.cos(a) * R, 0, M.sin(a) * R]); } for (let j = 12; j >= 0; j -= 3) { const a = lerp(a0, a1, j / 12), R = X.IN + .05; o.push([M.cos(a) * R, 0, M.sin(a) * R]); }
    const r = new T3.Mesh(skirt(o, 4.6, s), rm); r.castShadow = true; g.add(r);
    const am = (a0 + a1) / 2, e = X.edge(am) - .55; for (const q of [a0 + .05, am]) { const R = X.edge(q) - .4, f = grp(g, M.cos(q) * R, 0, M.sin(q) * R); mesh(CYL, mat('#ffffff'), 0, .55, 0, .055, 1.3, .055, 0, 0, 0, f); mesh(SPH, mat(FEST[(i * 2 + (q === am ? 1 : 0)) % 6]), 0, 1.25, 0, .2, .2, .2, 0, 0, 0, f); }
    w.slab.push({ g, vy: 0, m: t.material });
  }
  if (st.map.ice) { const m = new T3.Mesh(new T3.CircleGeometry(st.map.ice.r, 48), new T3.MeshStandardMaterial({ color: C('#7fd0ff'), roughness: .06, metalness: .15, emissive: C('#2f8fe0'), emissiveIntensity: .25 })); m.rotation.x = -M.PI / 2; m.position.set(st.map.ice.x, .04, st.map.ice.z); m.receiveShadow = true; sc.add(m); for (let i = 0; i < 6; i++) { const l = mesh(rbox(2 + i % 3, .02, .08, .01, 1), mat('#e8f8ff'), M.cos(i * 1.9) * 2.4, .06, M.sin(i * 1.9) * 2.4, 1, 1, 1, 0, i * 1.1, 0, sc); l.castShadow = false; } }
  st.map.ramps.forEach(p => sc.add(rampMesh(p, 0)));
  w.pads = st.map.pads.map(p => { const g = grp(sc, p.x, st.map.base(p.x, p.z), p.z); mesh(new T3.TorusGeometry(1.55, .2, 10, 32), mat('#ff3d7f', { rough: .35 }), 0, .16, 0, 1, 1, 1, M.PI / 2, 0, 0, g); const b = mesh(CYL, mat('#ffe14a', { rough: .4 }), 0, .1, 0, 1.45, .12, 1.45, 0, 0, 0, g); mesh(STAR, mat('#ffffff'), 0, .55, 0, .8, .8, .3, -M.PI / 2, 0, 0, b); return { g, b, t: 9 }; });
  [[-95, -120, 38, 74], [-40, -150, 34, 62], [25, -160, 44, 86], [92, -128, 38, 66], [150, -60, 40, 70], [-150, -50, 42, 72], [140, 60, 40, 56], [-140, 60, 40, 56], [60, -95, 20, 36], [-66, -88, 18, 34]].forEach(p => peak(sc, p[0], -46 + p[3] / 2, p[1], p[2], p[3], s));
  w.cl = clouds(sc, s, -30, 30, 210, 150);
  w.bal = [balloon(sc, -38, -2, -46, '#ff4d3d', '#ffffff', 1), balloon(sc, 44, 4, -58, '#2f8bff', '#ffd21a', 1.1), balloon(sc, 30, -14, 26, '#9b6bff', '#ff9fd0', .8), balloon(sc, -34, -15, 18, '#35c759', '#ffffff', .8)].slice(0, st.boss ? 2 : 4); w.bal.forEach(b => b.userData.y = b.position.y);
  if (st.boss) { w.G = MODELS.giant(); sc.add(w.G.root); w.tele = [0, 1].map(() => { const g = grp(sc); g.add(decal('#ff2d4a', 1), decal('#ff2d4a')); g.visible = false; return g; }); w.drops = []; for (let i = 0; i < 10; i++) { const g = grp(sc); g.add(decal('#ff2d4a', 1), decal('#ff2d4a')); const b = MODELS.ball(); b.scale.setScalar(2.4); g.userData.b = b; sc.add(b); g.visible = b.visible = false; w.drops.push(g); }
    w.band = new T3.Mesh(new T3.PlaneGeometry(44, 6.8), BM({ transparent: true, depthWrite: false, map: tex(256, 64, (c) => { c.fillStyle = 'rgba(255,45,74,.45)'; c.fillRect(0, 0, 256, 64); c.strokeStyle = '#fff'; c.lineWidth = 9; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(14 + i * 64, 12); c.lineTo(38 + i * 64, 32); c.lineTo(14 + i * 64, 52); c.stroke(); } }, 1) })); w.band.rotation.x = -M.PI / 2; w.band.position.y = .12; w.band.material.map.repeat.set(1.5, 1); w.band.visible = false; sc.add(w.band);
    w.arrow = [0, 1, 2].map(() => { const g = grp(sc), m = BM({ color: C('#ffe14a') }); mesh(CONE, m, 0, 0, 0, 1, 1.5, 1, M.PI, 0, 0, g); mesh(CYL, m, 0, 1.2, 0, .42, 1.1, .42, 0, 0, 0, g); g.visible = false; return g; }); }
  return w;
}

/* ---------- building the avalanche run ---------- */
/* glues many small coloured shapes into one, so a whole village is one thing to draw */
function Bag() { this.p = []; this.n = []; this.c = []; }
const flatG = new Map(), bm4 = new T3.Matrix4(), bn3 = new T3.Matrix3(), be = new T3.Euler(), bq = new T3.Quaternion(), bs = new T3.Vector3();
Bag.prototype.add = function (geo, hex, x, y, z, sx, sy, sz, rx, ry, rz) {
  let g = flatG.get(geo); if (!g) { g = geo.index ? geo.toNonIndexed() : geo; flatG.set(geo, g); } bm4.compose(v3.set(x, y, z), bq.setFromEuler(be.set(rx || 0, ry || 0, rz || 0)), bs.set(sx, sy == null ? sx : sy, sz == null ? sx : sz)); bn3.getNormalMatrix(bm4);
  const P = g.attributes.position, N = g.attributes.normal, k = col(hex), v = new T3.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(bm4); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(bn3).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(k.r, k.g, k.b); } return this;
};
Bag.prototype.mesh = function (m, to) { if (!this.p.length) return; const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(this.c, 3)); const o = new T3.Mesh(g, m); o.castShadow = !m.isMeshBasicMaterial; o.receiveShadow = o.castShadow; to.add(o); return o; };
const BOX = new T3.BoxGeometry(1, 1, 1), BALL = new T3.IcosahedronGeometry(1, 1), BALL2 = new T3.IcosahedronGeometry(1, 2), SPIKE = new T3.ConeGeometry(1, 1, 5), DRUM = new T3.CylinderGeometry(.86, 1, 1, 9, 1), POLE = new T3.CylinderGeometry(1, 1, 1, 6);
const GABLE = (() => { const q = new T3.Shape(); q.moveTo(-.5, 0); q.lineTo(.5, 0); q.lineTo(0, .5); q.closePath(); const g = new T3.ExtrudeGeometry(q, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -.5); return g; })();
/* rise = how the hills climb past the edge of the run; trees = how thick the forest is */
const LOOK = { alley: { rise: .42, trees: 1, flags: 1 }, cave: { rise: .5, trees: 1, sky: 'cave' }, village: { rise: .07, trees: .3, sky: 'night' }, leap: { rise: .95, trees: .28, sky: 'canyon', flags: 1, rock: 1 } };
function buildSlope(st) {
  const sc = new T3.Scene(), w = { sc, race: true }, t = st.track, id = t.slope.id, LK = LOOK[id]; Object.assign(w, sky(sc, LK.sky || st.map.id, 190)); const s = w.s;
  const hy = (x, z) => { const d = x - X.cx(z), a = M.abs(d) - 11.5; let y = X.base(z) + (M.abs(d) > X.HALF() ? (M.abs(d) - X.HALF()) ** 2 * t.slope.bank : 0); if (a > 0) y = X.base(z) + (11.5 - X.HALF()) ** 2 * t.slope.bank + a * LK.rise + (id === 'village' ? M.max(0, a - 13) * .5 : 0) + noise(x * .5, z * .5) * M.min(2, a * .3) + M.max(0, a - 9) * .55; return y; };
  const off = [-62, -44, -32, -24, -18, -14, -11.5, -10, -9, -6, -3, 0, 3, 6, 9, 10, 11.5, 14, 18, 24, 32, 44, 62], pos = [], cc = [], idx = [], n = off.length; let rows = 0, r3 = 0;
  for (let z = 60; z > -t.len - 150; z -= 2.6) { off.forEach((o, i) => { const x = X.cx(z) + o, y = hy(x, z), track = M.abs(o) <= 9, pit = t.J && z < -t.J + 1 && z > -t.J - X.GAP - 2; pos.push(x, y, z); if (track) c3.copy(col(s.snow)).lerp(col('#ffffff'), .55 - .5 * (M.floor(z / 7.8) % 2 ? 1 : 0)); else if (LK.rock && M.abs(o) > 13) c3.copy(col(noise(x * .3, y * .9) > .1 ? '#c9693f' : '#a94f38')).lerp(col(s.snow), M.max(0, noise(x * .8, z * .8)) * .8); else snowCol(0, .62 + .3 * noise(x, z), s, 0); if (pit) c3.copy(col(r3++ % 3 ? '#8f4334' : '#c9693f')); cc.push(c3.r, c3.g, c3.b); }); rows++; }
  for (let r = 0; r < rows - 1; r++) for (let i = 0; i < n - 1; i++) { const a = r * n + i; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(cc, 3)); g.setIndex(idx); g.computeVertexNormals(); const gm = new T3.Mesh(snowUV(g), snowMat()); gm.receiveShadow = true; gm.frustumCulled = false; sc.add(gm);
  /* forest */
  const spots = []; for (let z = 50; z > -t.len - 130; z -= 3.4) for (const sd of [-1, 1]) { const r = M.abs(noise(z * 3.3, sd * 50)), hid = id === 'cave' && z < -60 && z > -t.len + 80; if (hid || (LK.trees < 1 && M.abs(noise(z * 7.7, sd * 9)) > LK.trees) || (t.J && z < -t.J + 8 && z > -t.J - X.GAP - 8)) continue; spots.push([X.cx(z) + sd * (15 + r * 26), z, 3.6 + r * 3, 0]); }
  t.trees.filter(q => !q.k).forEach(q => spots.push([q.x, q.z, 4.3, 1]));
  const CH = 130, bins = Array.from({ length: M.ceil((60 + t.len + 160) / CH) }, () => []); spots.forEach(q => { const b = M.max(0, M.floor((60 - q[1]) / CH)); (bins[b] = bins[b] || []).push(q); }); w.chunks = bins.map((l, b) => ({ z: 60 - b * CH, g: grp(sc) }));
  const inst = (geo, m, cb) => bins.forEach((l, b) => { if (!l.length) return; const im = new T3.InstancedMesh(geo, m, l.length); l.forEach((q, i) => { cb(q); o3.updateMatrix(); im.setMatrixAt(i, o3.matrix); }); im.castShadow = true; im.frustumCulled = false; w.chunks[b].g.add(im); }); w.CH = CH;
  const lay = (m, lift, rr, hh) => [0, 1, 2].forEach(k => inst(CONE, m, q => { const y = q[3] ? X.base(q[1]) : hy(q[0], q[1]); o3.rotation.set(0, q[1], 0); o3.position.set(q[0], y + q[2] * (.4 + k * .22 + lift), q[1]); const r = q[2] * (.27 - k * .06) * rr; o3.scale.set(r, q[2] * .36 * hh, r); }));
  inst(CYL, mat('#6b4a33'), q => { o3.rotation.set(0, 0, 0); o3.position.set(q[0], (q[3] ? X.base(q[1]) : hy(q[0], q[1])) + q[2] * .12, q[1]); o3.scale.set(q[2] * .05, q[2] * .26, q[2] * .05); }); lay(mat('#1f7a58'), 0, 1, 1); lay(mat('#f4faff'), .075, .72, .62);
  scenery(w, st, hy, CH);
  t.trees.filter(q => q.k === 1).forEach(q => { const m = new T3.Mesh(MODELS.rocky(q.r * 1.25, 2, LK.rock ? '#c0683f' : '#7185ad', .45, q.z), rockMat()); m.position.set(q.x, X.base(q.z) + .5, q.z); m.castShadow = true; sc.add(m); });
  t.ramps.forEach(p => { const m = rampMesh(Object.assign({}, p, { a: 0 }), 0); m.rotation.set(-M.atan(X.DROP), 0, 0); const f = grp(sc, p.x, X.base(p.z), p.z); m.position.set(0, 0, 0); m.rotation.set(0, M.PI, 0); const til = grp(f); til.rotation.x = -M.atan(X.DROP); til.add(m); });
  w.boosts = t.boosts.map(p => { const m = new T3.Mesh(new T3.PlaneGeometry(3.6, 4), BM({ transparent: true, map: boostTex(), depthWrite: false })); m.position.set(p.x, X.base(p.z) + .12, p.z); m.rotation.x = -M.PI / 2 - M.atan(X.DROP); sc.add(m); return m; });
  /* flags down both sides */
  if (LK.flags) { const fn = M.floor(t.len / 13), fl = new T3.InstancedMesh(new T3.CylinderGeometry(.07, .07, 2.4, 6), mat('#ffffff'), fn * 2), fb = new T3.InstancedMesh(rbox(1, .62, .08, .03, 1), new T3.MeshStandardMaterial({ roughness: .6 }), fn * 2); for (let i = 0; i < fn * 2; i++) { const z = -M.floor(i / 2) * 13 - 6, sd = i % 2 ? 1 : -1, x = X.cx(z) + sd * 11.2, y = hy(x, z); o3.rotation.set(0, 0, 0); o3.scale.set(1, 1, 1); o3.position.set(x, y + 1.1, z); o3.updateMatrix(); fl.setMatrixAt(i, o3.matrix); o3.position.set(x + sd * .55, y + 1.95, z); o3.updateMatrix(); fb.setMatrixAt(i, o3.matrix); fb.setColorAt(i, col(i % 2 ? '#ff4d3d' : '#2f8bff')); } fl.frustumCulled = fb.frustumCulled = false; sc.add(fl, fb); }
  /* finish arch */
  const fz = -t.len, fg = grp(sc, X.cx(fz), X.base(fz), fz), chk = tex(512, 64, (c, W2, H2) => { for (let i = 0; i < 32; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#1b2130' : '#ffffff'; c.fillRect(i * 16, j * 16, 16, 16); } }); for (const q of [-1, 1]) { mesh(CYL, mat('#ff4d3d'), q * 11, 4, 0, .55, 9, .55, 0, 0, 0, fg); mesh(STAR, mat('#ffd21a', { em: '#ffb000', ei: .4 }), q * 11, 9.4, 0, 1.3, 1.3, 1.3, 0, 0, 0, fg); } const bn = new T3.Mesh(new T3.BoxGeometry(22, 2.4, .4), new T3.MeshStandardMaterial({ map: chk })); bn.position.y = 7.4; bn.castShadow = true; fg.add(bn); const ln = new T3.Mesh(new T3.PlaneGeometry(20, 2.4), BM({ map: chk })); ln.rotation.x = -M.PI / 2 - M.atan(X.DROP); ln.position.y = .1; fg.add(ln);
  /* the avalanche: a wall of rolling snow */
  const AN = 150; w.av = new T3.InstancedMesh(new T3.IcosahedronGeometry(1, 2), new T3.MeshStandardMaterial({ color: C('#ffffff'), roughness: .85, emissive: C(s.shade), emissiveIntensity: .22 }), AN); w.av.frustumCulled = false; w.av.castShadow = true; sc.add(w.av); w.avs = []; for (let i = 0; i < AN; i++) w.avs.push({ x: (M.random() - .5) * 42, y: M.random(), z: M.random() * 10, r: 1.3 + M.random() * 2.4, p: M.random() * 6, v: 2 + M.random() * 4 });
  { const n = 120, g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(new Float32Array(n * 6), 3)); w.streak = new T3.LineSegments(g, new T3.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .7, depthWrite: false, toneMapped: false })); w.streak.frustumCulled = false; w.flake = []; for (let i = 0; i < n; i++) w.flake.push([M.random() * 34, M.random() * 15, M.random() * 46]); sc.add(w.streak); }
  for (let i = 0; i < 9; i++) peak(sc, (i - 4) * 70 + 20, X.base(-t.len) - 60, -t.len - 260 - (i % 3) * 40, 52, 120 + (i % 3) * 26, s);
  return w;
}
/* what makes each slope its own place */
function scenery(w, st, hy, CH) {
  const t = st.track, id = t.slope.id, n = w.chunks.length, bag = () => Array.from({ length: n }, () => new Bag()), solid = bag(), lit = bag(), ice = bag(), gem = bag(), B = (l, z) => l[M.max(0, M.min(n - 1, M.floor((60 - z) / CH)))], R = k => { const q = M.sin(k * 127.1 + 11.7) * 43758.5; return q - M.floor(q); }, sc = w.sc, tilt = M.atan(X.DROP);
  /* things in the way */
  t.trees.forEach((q, i) => { const y = X.base(q.z), S1 = B(solid, q.z);
    if (q.k === 2) { S1.add(BALL2, '#ffffff', q.x, y + .75, q.z, 1.05).add(BALL2, '#ffffff', q.x, y + 2, q.z, .76).add(BALL2, '#ffffff', q.x, y + 2.95, q.z, .54); S1.add(SPIKE, '#ff8a1f', q.x, y + 2.95, q.z + .8, .13, .75, .13, M.PI / 2).add(DRUM, ['#ff4d3d', '#2f8bff', '#8b5cff'][i % 3], q.x, y + 2.42, q.z, .66, .26, .66); for (const e of [-1, 1]) S1.add(BALL, '#1b2130', q.x + e * .2, y + 3.12, q.z + .46, .08).add(POLE, '#6b4a33', q.x + e * 1.1, y + 2.25, q.z, .05, 1.1, .05, 0, 0, e * -1.05); S1.add(DRUM, '#232a3c', q.x, y + 3.45, q.z, .62, .08, .62).add(DRUM, '#232a3c', q.x, y + 3.75, q.z, .4, .6, .4); }
    if (q.k === 3) for (let k = 0; k < 5; k++) { const a = k * 1.3 + i, r = k ? .75 : 0, h = k ? 1.5 + R(i * 9 + k) * 1.1 : 3.6; B(ice, q.z).add(SPIKE, k % 2 ? '#8fdcff' : '#d6f6ff', q.x + M.cos(a) * r, y + h / 2 - .2, q.z + M.sin(a) * r, k ? .38 : .72, h, k ? .38 : .72, M.sin(a) * .3 * (k ? 1 : 0), 0, -M.cos(a) * .3 * (k ? 1 : 0)); } });
  t.ice.forEach(p => { const m = new T3.Mesh(new T3.CircleGeometry(p.r, 36), new T3.MeshStandardMaterial({ color: C('#6fd0ff'), roughness: .05, metalness: .1, emissive: C('#1f86e0'), emissiveIntensity: .35, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = -M.PI / 2 - tilt; m.position.set(p.x, X.base(p.z) + .08, p.z); m.receiveShadow = true; sc.add(m); });
  if (id === 'cave') {   /* a long ice tunnel, lit by crystals */
    const z0 = -70, z1 = -(t.len - 95), pos = [], cc = [], idx = [], A = 22, dz = 3.2; let rows = 0;
    for (let z = z0; z > z1; z -= dz) { for (let i = 0; i <= A; i++) { const a = i / A * M.PI, k = 1 + noise(z * .16 + i, a * 7) * .09, x = X.cx(z) + M.cos(a) * 14.6 * k, y = X.base(z) - .5 + M.sin(a) * 13.6 * k; pos.push(x, y, z); c3.copy(col('#3f7fd8')).lerp(col('#a8ecff'), cl(.35 + noise(z * .5 + i * 2.1, i * 1.7) * .6, 0, 1)).lerp(col('#6a4fd8'), cl(noise(z * .05, 3) * .8, 0, .7)); cc.push(c3.r, c3.g, c3.b); } rows++; }
    for (let r = 0; r < rows - 1; r++) for (let i = 0; i < A; i++) { const a = r * (A + 1) + i, b = a + A + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(cc, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); const m = new T3.Mesh(f, new T3.MeshStandardMaterial({ vertexColors: true, roughness: .25, flatShading: true, emissive: C('#2456c8'), emissiveIntensity: .38, side: T3.FrontSide })); m.frustumCulled = false; sc.add(m); w.tube = m;
    const GL = ['#4ff0ff', '#b46bff', '#ff6fd0', '#7dffb0']; for (let z = z0 - 4, i = 0; z > z1; z -= 4.2, i++) for (let q = 0; q < 2; q++) { const a = q ? .28 + R(i) * .7 : M.PI - .28 - R(i + 40) * .7, u = R(i * 3 + q) < .3 ? 1.2 + R(i + 7) * .8 : a, x = X.cx(z) + M.cos(u) * 14, y = X.base(z) - .5 + M.sin(u) * 13, c = GL[M.floor(z / -120 + 40) % 4], k = 3; for (let j = 0; j < k; j++) { const h = 1.4 + R(i * 5 + j + q) * 2.4, da = (j - 1) * .5; B(gem, z).add(SPIKE, j === 1 ? '#ffffff' : c, x - M.cos(u) * h * .35, y - M.sin(u) * h * .35, z + (j - 1) * .7, .3, h, .3, da * .5, 0, u + M.PI / 2 + da * .3); } B(gem, z).add(SPIKE, c, x - M.cos(u) * 1.1, y - M.sin(u) * 1.1, z, .5, 3, .5, 0, 0, u + M.PI / 2); }
    for (const z of [z0, z1]) for (let i = 0; i < 15; i++) { const a = i / 14 * M.PI; B(solid, z).add(BALL, i % 3 ? '#8fb4e6' : '#ffffff', X.cx(z) + M.cos(a) * 16, X.base(z) + M.sin(a) * 15, z, 3 + R(i) * 1.4); }
  }
  if (id === 'village') {
    const W1 = ['#d8483a', '#e9a23a', '#3f8f8a', '#f0e2c4', '#8a5fc0', '#4a78c8'];
    const house = (x, z, k, face, big) => { const y = hy(x, z) - .8, b = B(solid, z), l = B(lit, z), wd = 5.2 * big, h = 3.8 * big + k % 2 * 1.4, dp = 6.2 * big, sx = x + face * (dp / 2 + .03); b.add(BOX, W1[k % 6], x, y + h / 2, z, dp, h, wd).add(GABLE, '#ffffff', x, y + h - .05, z, wd + 1.5, 6.4 * big, dp + 1.3, 0, M.PI / 2).add(GABLE, '#5b3b2a', x, y + h - .12, z, wd + .6, 6 * big, dp + 1.45, 0, M.PI / 2).add(BOX, '#7a4a3a', x - face, y + h + 2.6 * big, z + wd * .25, .9, 2.6, .9).add(BOX, '#ffffff', x - face, y + h + 3.95 * big, z + wd * .25, 1.1, .25, 1.1).add(BOX, '#5b3b2a', sx, y + 1.3, z, .14, 2.3, 1.2);
      for (const q of [-1, 1]) { l.add(BOX, '#ffd76a', sx, y + 2, z + q * wd * .3, .12, 1.15, 1); l.add(BOX, '#ffd76a', x + q * dp * .25, y + 2.1, z + wd / 2 + .04, 1, 1.15, .12); } l.add(BOX, '#ffe9a8', sx, y + h + .9, z, .12, .9, .9); l.add(BOX, '#ffd76a', x, y + h + .2, z + wd / 2 + .1, 1.1, 1, .5); };
    for (let z = 26, i = 0; z > -t.len - 90; z -= 11.5, i++) for (const sd of [-1, 1]) { if (R(i * 2 + sd) > .16) house(X.cx(z) + sd * (18.4 + R(i + sd * 3) * 1.6), z + R(i * 7) * 2, M.floor(R(i * 13 + sd * 5) * 12), -sd, .95 + R(i * 3 + sd) * .3); if (R(i * 5 + sd) > .45) house(X.cx(z) + sd * (29 + R(i) * 3), z, M.floor(R(i * 17 + sd) * 12), -sd, 1.25); }
    const BU = ['#ff5a4a', '#ffd21a', '#4fe08a', '#4fb8ff', '#ff7fd0']; for (let z = -14, i = 0; z > -t.len + 14; z -= 28, i++) { const c = X.cx(z), y = X.base(z); for (const sd of [-1, 1]) B(solid, z).add(POLE, '#4a3528', c + sd * 12.6, y + 4.6, z, .16, 9.6, .16); for (let k = 0; k <= 12; k++) { const u = k / 6 - 1; B(lit, z).add(BALL, BU[(k + i) % 5], c + u * 12.4, y + 6.3 + u * u * 2.7, z, .34); } B(solid, z).add(BOX, '#232a3c', c, y + 6.75, z, 11, .05, .05); }
  }
  if (id === 'leap') {
    for (let z = 20, i = 0; z > -t.len - 120; z -= 19, i++) for (const sd of [-1, 1]) { const o = 27 + R(i * 3 + sd) * 30, x = X.cx(z) + sd * o, h = 16 + R(i * 7 + sd) * 30, r = 5 + R(i + sd * 9) * 6; let y = X.base(z) + 2; for (let k = 0; k < 4; k++) { const hh = h / 4; B(solid, z).add(DRUM, ['#b9553a', '#e08a52', '#a34632', '#d5744a'][(k + i) % 4], x, y + hh / 2, z, r * (1 - k * .13), hh * 1.02, r * (1 - k * .13), 0, i + k, 0); y += hh; } B(solid, z).add(DRUM, '#ffffff', x, y + .4, z, r * .64, 1.1, r * .64, 0, i, 0); }
    const J = t.J, hoop = new T3.TorusGeometry(1, .045, 6, 36); for (let k = 0; k < 4; k++) { const tt = .75 + k * .72, z = -J - 33 * tt, y = X.DROP * -J + 7 + 20.5 * tt - 10 * tt * tt; B(lit, z).add(hoop, ['#ffd21a', '#ff7fd0', '#4fe0ff', '#7dff9a'][k], X.cx(z), y + 1, z, 10.5); }
    for (const sd of [-1, 1]) for (let k = 0; k < 7; k++) B(lit, -J + 2).add(BALL, k % 2 ? '#ffd21a' : '#ff5a4a', X.cx(-J) + sd * 12.4, X.DROP * -J + 1 + k * 1.7, -J + 1, .42);
  }
  const ms = new T3.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), ml = BM({ vertexColors: true }), mg = new T3.MeshStandardMaterial({ vertexColors: true, roughness: .15, flatShading: true, emissive: C('#c8b8ff'), emissiveIntensity: .3 }), mi = new T3.MeshStandardMaterial({ vertexColors: true, roughness: .1, flatShading: true, emissive: C('#2f9fff'), emissiveIntensity: .4 }); w.chunks.forEach((c, i) => { solid[i].mesh(ms, c.g); lit[i].mesh(ml, c.g); ice[i].mesh(mi, c.g); gem[i].mesh(mg, c.g); });
}
let bt; const boostTex = () => bt || (bt = tex(128, 160, (c, w, h) => { c.fillStyle = '#12d3ff'; c.beginPath(); c.moveTo(16, 0); c.arcTo(w, 0, w, h, 18); c.arcTo(w, h, 0, h, 18); c.arcTo(0, h, 0, 0, 18); c.arcTo(0, 0, w, 0, 18); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 17; c.lineJoin = 'round'; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(28, 58 + i * 44); c.lineTo(64, 24 + i * 44); c.lineTo(100, 58 + i * 44); c.stroke(); } }));

/* ---------- a rider on screen ---------- */
const PCOL = V.PCOL = ['#ff4d3d', '#2f8bff', '#35c759', '#ffb800'], TCOL = V.TCOL = ['#ff4d3d', '#2f8bff'];
V.colOf = (st, r) => r.col || (st.teams ? TCOL[r.team] : PCOL[r.slot]);
function tagTex(txt, c) { return tex(128, 150, g => { g.fillStyle = c; g.strokeStyle = '#fff'; g.lineWidth = 10; g.lineJoin = 'round'; g.beginPath(); g.arc(64, 58, 48, M.PI * .72, M.PI * .28); g.lineTo(64, 142); g.closePath(); g.stroke(); g.fill(); g.fillStyle = '#fff'; if (txt === 'bot') { g.fillRect(36, 40, 56, 42); g.fillRect(60, 24, 8, 16); g.beginPath(); g.arc(64, 24, 8, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(52, 58, 7, 0, 7); g.arc(76, 58, 7, 0, 7); g.fill(); g.fillRect(50, 71, 28, 5); } else { g.font = '68px Lilita, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 64, 62); } }); }
function dress(sc, st, r) {
  const c = V.colOf(st, r), m = MODELS.rider(r.char, c, r.hat); sc.add(m.root); m.col = c;
  const tg = new T3.Sprite(new T3.SpriteMaterial({ map: tagTex(r.bot ? 'bot' : String(r.slot + 1), c), depthTest: false })); tg.scale.set(1.05, 1.23, 1); tg.renderOrder = 9; m.tag = tg; sc.add(tg);
  m.ring = decal(c); m.disc = decal(c, 1); m.disc.material.opacity = .28; m.chg = new T3.Mesh(new T3.RingGeometry(1.42, 1.82, 40, 1, M.PI / 2, .01), BM({ color: C('#ffffff'), transparent: true, depthWrite: false, side: T3.DoubleSide })); m.chg.rotation.x = -M.PI / 2; m.chg.renderOrder = 3; m.chgA = -1; sc.add(m.ring, m.disc, m.chg);
  const N = 30, tp = new Float32Array(N * 6), ti = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; ti.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } const tgm = new T3.BufferGeometry(); tgm.setAttribute('position', new T3.BufferAttribute(tp, 3)); tgm.setIndex(ti); m.trail = new T3.Mesh(tgm, BM({ color: col('#7fb2ea'), transparent: true, opacity: .38, depthWrite: false, side: T3.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 })); m.trail.frustumCulled = false; m.tr = []; sc.add(m.trail); m.big = 1; m.sqv = 0; m.sqy = 1; m.hitf = 0; m.lean = 0; m.spin = 0; return m;
}
const setEm = (m, on, c, k) => m.root.traverse(o => { if (!o.isMesh || !o.material.isMeshStandardMaterial) return; if (on) { if (!o.userData.om) { o.userData.om = o.material; } const key = c; o.material = flash[key] || (flash[key] = new T3.MeshStandardMaterial({ color: C(c), emissive: C(c), emissiveIntensity: k || .8 })); } else if (o.userData.om) { o.material = o.userData.om; o.userData.om = null; } }), flash = {};
function pose(m, r, dt, st) {
  const t = clock, spd = M.hypot(r.vx, r.vz), g = X.ground(st, r.x, r.z), R = m.root, out = r.out > 0; R.visible = !out && !(r.inv > 0 && !r.para && !r.done && st.phase === 'play' && M.floor(t * 14) % 2 && r.inv < 1.2);
  R.position.set(r.x, r.y, r.z); m.big = lerp(m.big, r.big > 0 ? 1.75 : 1, M.min(1, 9 * dt)); R.scale.setScalar(m.big * 1.16);
  let dy = X.wrap(r.yaw - (m.yaw == null ? r.yaw : m.yaw)); m.yaw = r.yaw; m.lean = lerp(m.lean, cl(dy / M.max(dt, .004) * .07 * M.min(1, spd / 7), -.55, .55), M.min(1, 9 * dt));
  R.rotation.set(0, r.yaw, 0);
  const T = m.tilt; let pitch = 0, roll = -m.lean, yw = 0; const slope = st.racing ? M.atan(X.DROP) : 0;
  if (r.gnd) { const s = M.sin(r.yaw), c = M.cos(r.yaw), a = X.ground(st, r.x + s * .6, r.z + c * .6), b = X.ground(st, r.x - s * .6, r.z - c * .6); if (a > -5000 && b > -5000) pitch = -M.atan((a - b) / 1.2); } else pitch = cl(-r.vy * .025, -.35, .5) + (st.racing ? .1 : 0);
  m.pit = lerp(m.pit || 0, pitch, M.min(1, 12 * dt));
  let ex = 0, ez = 0, ey = 0; if (r.trick) { const u = r.trick.t / X.TRICK, e = u * u * (3 - 2 * u) * TAU; if (r.trick.k === 'spin') yw = e; if (r.trick.k === 'front') ex = e; if (r.trick.k === 'back') ex = -e; if (r.trick.k === 'rollR') ez = -e; if (r.trick.k === 'rollL') ez = e; }
  if (r.stun > 0) { m.spin += dt * 13; ex = m.spin; yw = m.spin * .7; } else m.spin = 0; if (r.bail > 0) { ex = 1.35; ey = .2; } if (r.pow && r.pow.k === 'bunny') ez += t * 16;
  T.position.y = ex || ez ? 1.05 : ey; m.sq.position.y = ex || ez ? -1.05 : 0; T.rotation.set(m.pit + ex, yw, roll + ez);
  /* squash and stretch */
  m.sqv += ((1 - (r.ch > 0 ? M.min(.24, r.ch * .35) : 0) - m.sqy) * 260 - m.sqv * 17) * dt; m.sqy += m.sqv * dt; const q = cl(m.sqy, .55, 1.5); m.sq.scale.set(1 / M.sqrt(q), q, 1 / M.sqrt(q));
  const air = !r.gnd, U = m.up, dash = r.dash > 0, ch = M.min(1, r.ch / .62), w = M.sin(t * 9 + r.i) * M.min(1, spd / 9);
  U.rotation.set(dash ? .55 : r.ch > 0 ? .3 + ch * .25 : .1 + spd * .012, .45 + (r.ch > 0 ? -.8 * ch : 0), 0); m.head.rotation.set(-U.rotation.x * .7, -.45 + (r.ch > 0 ? .8 * ch : 0), m.lean * .4);
  const L = m.arms[0], A = m.arms[1]; let la = -.8, ra = .8, lx = 0, rx = 0; if (air) { la = -2 + M.sin(t * 17) * .22; ra = 2 - M.sin(t * 17) * .22; } if (r.ch > 0) { rx = 1.2 * ch; ra = .5; lx = -.8 * ch; } if (dash) { rx = -1.7; ra = .25; lx = .8; } if (r.para) { la = -2.8; ra = 2.8; } if (r.win) { la = -2.5 + M.sin(t * 11) * .35; ra = 2.5 + M.sin(t * 11 + 1) * .35; }
  if (r.dance > 0) { const b = M.sin(t * 11); la = -1.6 - b * 1.1; ra = 1.6 - b * 1.1; U.rotation.z = b * .3; m.head.rotation.z = -b * .4; T.position.y = M.abs(M.cos(t * 11)) * .5; T.rotation.y = t * 3; } else U.rotation.z = 0;
  const k = M.min(1, 16 * dt); L.rotation.z = lerp(L.rotation.z, la + w * .12, k); A.rotation.z = lerp(A.rotation.z, ra + w * .12, k); L.rotation.x = lerp(L.rotation.x, lx, k); A.rotation.x = lerp(A.rotation.x, rx, k);
  life(m, dt, spd);
  const fl = dash || (r.pow && r.pow.k === 'bunny') || r.boost > 0 ? 1.9 : r.ch > 0 ? .5 + ch * 1.1 : r.done ? 0 : cl(spd / 12, .05, .75); m.flame.forEach(f => { const j = fl * (.75 + M.random() * .5); f.scale.set(.13 * M.min(1.4, .6 + fl * .5), .6 * j + .01, .13 * M.min(1.4, .6 + fl * .5)); f.position.z = -1.2 - .3 * j; });
  /* status bits */
  m.bub.visible = r.bub > 0 && !(r.bub < 1 && M.floor(t * 12) % 2); m.cube.visible = r.ice > 0; m.cube.rotation.y = .3; m.stars.visible = r.stun > .1 || r.bail > 0; m.stars.rotation.y = t * 6; m.chute.visible = r.para; m.spring.visible = r.glove > 0; if (r.glove > 0) { const u = 1 - r.glove / .45; m.spring.scale.set(1.6, 1.6, .3 + M.sin(M.min(1, u * 1.5) * M.PI) * 3.6); m.spring.children[m.spring.children.length - 1].scale.z = 1 / m.spring.scale.z * 1.6; }
  m.magnet.visible = r.mag > 0; m.magnet.rotation.set(0, t * 7, 0); m.disco.visible = !!(r.pow && r.pow.k === 'robot'); m.disco.rotation.y = t * 6;
  if (m.hitf > 0) { m.hitf -= dt; if (m.hitf <= 0) setEm(m, false); }
  const gold = r.ch > 0 && r.ch >= .56 && r.ch <= .84; if (gold && !m.isGold && m.hitf <= 0) { m.isGold = 1; setEm(m, true, '#ffd21a', .9); } else if (!gold && m.isGold) { m.isGold = 0; if (m.hitf <= 0) setEm(m, false); }
  if (r.pow && r.pow.k === 'dragon') { const s = M.sin(r.yaw), c = M.cos(r.yaw); puff(3, r.x + s * 1.6, r.y + 1.5, r.z + c * 1.6, { v: 3, vx: s * 24, vz: c * 24, up: 1.5, g: 0, l: .6, s: .5, c: SNOW }); }
  if (r.sp >= 1 && !out && M.random() < dt * 16) puff(1, r.x, r.y + .5, r.z, { v: .8, up: 4, g: -2, l: .7, s: .17, w: 1.8, c: ['#ffd21a', '#fff2a8'] });
  if (r.mag > 0 && M.random() < .5) ringAt(W.sc, r.x, r.y, r.z, 7, '#ff5f6e', .35);
  if (r.gnd && spd > 6 && M.random() < dt * spd * 2.4) puff(1, r.x - M.sin(r.yaw), r.y + .1, r.z - M.cos(r.yaw), { v: 1.6, up: 2.6, l: .5, s: .2, c: SNOW });
  /* marks around the feet */
  const on = !out && g > -5000; m.ring.visible = m.disc.visible = on; const rr = 1.42 * m.big * (r.sp >= 1 ? 1.06 + .08 * M.sin(t * 8) : 1), sh = on ? 1 / (1 + M.max(0, r.y - g) * .12) : 1; for (const d of [m.ring, m.disc]) { d.position.set(r.x, g + .1, r.z); d.scale.setScalar(rr * sh); d.rotation.x = -M.PI / 2 - slope; } m.ring.material.color.copy(col(r.sp >= 1 && M.floor(t * 6) % 2 ? '#ffe14a' : m.col));
  m.chg.visible = on && r.ch > .05; if (m.chg.visible) { const a = M.min(1, r.ch / .62); if (M.abs(a - m.chgA) > .03) { m.chgA = a; m.chg.geometry.dispose(); m.chg.geometry = new T3.RingGeometry(1.42, 1.85, 40, 1, M.PI / 2, M.max(.01, a * TAU)); } m.chg.position.set(r.x, g + .13, r.z); m.chg.rotation.x = -M.PI / 2 - slope; m.chg.material.color.copy(col(gold ? '#ffd21a' : r.ch > .84 ? '#ff7a5c' : '#ffffff')); }
  m.tag.visible = !out; m.tag.position.set(r.x, r.y + 3.5 * m.big + (r.para ? 1.8 : 0) + M.sin(t * 3 + r.i) * .06, r.z);
  /* trail in the snow */
  const TR = m.tr; if (r.gnd && !out) { const l = TR[0]; if (!l || M.hypot(l[0] - r.x, l[2] - r.z) > .55) { const s = M.cos(r.yaw) * .32, c = -M.sin(r.yaw) * .32; TR.unshift([r.x, g + .06, r.z, s, c]); if (TR.length > 30) TR.pop(); } } else if (TR.length) TR.length = M.max(0, TR.length - 1);
  const P = m.trail.geometry.attributes.position; for (let i = 0; i < 30; i++) { const p = TR[M.min(i, TR.length - 1)], f = 1 - i / 30; if (p) { P.setXYZ(i * 2, p[0] + p[3] * f, p[1], p[2] + p[4] * f); P.setXYZ(i * 2 + 1, p[0] - p[3] * f, p[1], p[2] - p[4] * f); } else { P.setXYZ(i * 2, 0, -90, 0); P.setXYZ(i * 2 + 1, 0, -90, 0); } } P.needsUpdate = true;
}
function life(m, dt, spd) {   /* scarf, ears, tail, wings, blinking */
  const t = clock; m.scarf.forEach((s, i) => { s.rotation.x = .1 + M.sin(t * (5 + spd * .5) - i) * (.12 + spd * .012) + (spd < 2 ? -.5 : -.05); s.rotation.y = M.sin(t * 4 - i * .8) * .2; });
  if (m.ears) m.ears.forEach((e, i) => e.rotation.x = -.1 - spd * .045 + M.sin(t * 5 + i) * .06); if (m.tail) m.tail.rotation.y = M.sin(t * 5) * .4; if (m.wings) m.wings.forEach((w, i) => w.rotation.y = (i ? 1 : -1) * M.sin(t * 9) * .35);
  if (m.hat.userData.spin) m.hat.userData.spin.rotation.y += dt * (5 + spd * 2); m.blink -= dt; if (m.blink < 0) m.blink = 2 + M.random() * 3; const b = m.blink < .12 ? .12 : 1; m.eyes.forEach(e => e.scale.y = b);
}

/* ---------- a match on screen ---------- */
function clear(w) { if (w) w.sc.traverse(o => { if (o.geometry && o.geometry !== SPH && o.geometry !== CONE && o.geometry !== CYL && o.isMesh && o.userData.own) o.geometry.dispose(); }); }
V.begin = st => { S = st; clear(W); W = st.racing ? buildSlope(st) : buildSummit(st); scene = W.sc; rings = []; makeParts(scene); W.r = st.R.map(r => dress(scene, st, r)); W.e = {}; cut = true; shake = 0; V.warm(); };
V.warm = () => { ren.compile(scene, cam); };
V.shake = k => shake = M.max(shake, k);
V.slow = () => slow;
const at = i => S.R[i];

/* ---------- splitscreen: a chase camera for every player ---------- */
V.rects = n => n < 2 ? [[0, 0, 1, 1]] : n === 2 ? [[0, 0, .5, 1], [.5, 0, .5, 1]] : [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]];
const fullView = () => { ren.setScissorTest(false); ren.setViewport(0, 0, vw, vh); const a = vw / vh; if (cam.aspect !== a) { cam.aspect = a; cam.updateProjectionMatrix(); } if (W && W.streak) W.streak.visible = false; };
const showChunks = (z, back) => W.chunks.forEach(c => { c.g.visible = c.z > z - (back ? 40 : 200) && c.z - W.CH < z + (back ? 170 : 40); });
function sunAt(x, z) { const dy = X.base(z); W.sun.position.set(x + W.s.dir[0], dy + W.s.dir[1], z + W.s.dir[2]); W.sun.target.position.set(x, dy, z); }
function tickSlope(raw) {
  W.avs.forEach((a, i) => { const roll = clock * a.v + a.p, zz = S.av + 1 + a.z + M.sin(roll) * 1.3, x = X.cx(zz) + a.x; o3.position.set(x, X.base(zz) + a.r * (a.z < 4 ? .1 : .5) + a.z * .62 + M.abs(M.sin(roll * 1.3)) * 1.6 + M.max(0, M.abs(a.x) - 9) * .3, zz); o3.rotation.set(-roll * 2, a.p, 0); o3.scale.setScalar(a.r * (a.z < 4 ? .7 : 1)); o3.updateMatrix(); W.av.setMatrixAt(i, o3.matrix); }); W.av.instanceMatrix.needsUpdate = true;
  if (S.phase !== 'count' && raw) for (let i = 0; i < 2; i++) puff(1, X.cx(S.av) + M.random() * 26 - 13, X.base(S.av) + 2 + M.random() * 2, S.av - 1, { v: 3, vz: -26, up: 7, c: SNOW, s: .55, l: .8 });
  W.boosts.forEach(b => b.material.opacity = .75 + .25 * M.sin(clock * 9));
}
/* how close the avalanche is to a rider, 0 to 1 */
V.near = r => S.phase === 'count' || r.done ? 0 : r.out > 0 ? 1 : cl(1 - (S.av - r.z - 3) / 15, 0, 1);
function chase(c, r, dt, raw, asp) {
  const p = c.p, spd = M.max(0, -r.vz), cam2 = c.cam, back = r.done || r.lb, g = z => X.DROP * z;
  if (r.out <= 0 || c.cut) {
    c.far = lerp(c.far || 0, r.leap ? 1 : 0, M.min(1, 2.5 * dt)); const dz = back ? -7.5 : 8 + cl(spd - 24, 0, 14) * .07 + c.far * 3.2, zz = r.z + dz, xx = back ? r.x + (X.cx(zz) - X.cx(r.z)) * .6 : r.x - r.vx * .1 + (X.cx(zz) - X.cx(r.z)) * .75, yy = M.max(g(zz) + (back ? 2.4 : 3.1), r.y + (back ? 2.2 : 3.5) + (back ? g(-7.5) * .3 : g(dz) * .55) + (back ? 0 : c.far * 1.6));
    if (c.cut || c.back !== back) { p.set(xx, yy, zz); c.cut = false; c.back = back; } p.x = lerp(p.x, xx, M.min(1, 7 * dt)); p.y = lerp(p.y, yy, M.min(1, 9 * dt)); p.z = lerp(p.z, zz, M.min(1, 20 * dt)); if (dt && !back) p.z = M.max(p.z, r.z + 6.5);
    if (back) c.l.set(r.x, r.y + 1.7, r.z + 5); else c.l.set(r.x + r.vx * .16 + (X.cx(r.z - 12) - X.cx(r.z)) * .6, lerp(c.ly == null ? r.y : c.ly, r.y, M.min(1, 12 * dt)), r.z - 9); c.ly = r.y; if (!back) c.l.y += .9 + g(-9) * .72;
  }
  const near = V.near(r), q = (shake * shake * .5 + near * near * .11) * (raw ? 1 : 0); c.fov = lerp(c.fov, 58 + cl(spd - 22, 0, 18) * 1.25 + (asp < 1.2 ? 9 : 0) + (c.far || 0) * 7, M.min(1, 4 * dt)); if (r.leap && !back) c.l.y -= c.far * 1.5; c.roll = lerp(c.roll, back ? 0 : cl(r.vx * -.0085, -.13, .13), M.min(1, 6 * dt));
  cam2.position.copy(p); cam2.position.x += (M.random() - .5) * q; cam2.position.y += (M.random() - .5) * q; cam2.lookAt(c.l); cam2.rotateZ(c.roll); cam2.aspect = asp; cam2.fov = c.fov; cam2.updateProjectionMatrix(); cam2.updateMatrixWorld();
  /* snow whipping past */
  const P = W.streak.geometry.attributes.position, md = (a, b) => ((a % b) + b) % b, len = back ? .3 : .15 + cl(spd - 10, 0, 32) * .055; W.flake.forEach((f, i) => { const x = p.x - 17 + md(f[0] - p.x, 34), y = p.y - 6 + md(f[1] - p.y - clock * 2, 15), z = p.z - 44 + md(f[2] - p.z, 46); P.setXYZ(i * 2, x, y, z); P.setXYZ(i * 2 + 1, x, y + len * .3, z + len); }); P.needsUpdate = true; W.streak.visible = true;
}
function split(dt, raw) {
  const n = S.views.length, R = V.rects(n); if (!W.vc) { W.vc = S.views.map(i => ({ r: i, cam: new T3.PerspectiveCamera(60, 1, .3, 700), p: new T3.Vector3(), l: new T3.Vector3(), fov: 60, roll: 0, cut: true })); if (n > 2 && !W.sun.shadow.map) W.sun.shadow.mapSize.set(1536, 1536); }
  ren.setScissorTest(true); const tags = S.R.map((r, i) => W.r[i].tag.visible), seen = S.R.map((r, i) => [W.r[i].root.visible, W.r[i].ring.visible, W.r[i].chg.visible]);
  /* in your own view, nobody sits between the camera and you */
  const show = (i, on) => { const m = W.r[i], s = seen[i]; m.root.visible = on && s[0]; m.ring.visible = m.disc.visible = on && s[1]; m.chg.visible = on && s[2]; };
  R.forEach((q, k) => {
    const x = M.round(q[0] * vw), y = M.round(q[1] * vh), w = M.round((q[0] + q[2]) * vw) - x, h = M.round((q[1] + q[3]) * vh) - y; ren.setViewport(x, vh - y - h, w, h); ren.setScissor(x, vh - y - h, w, h);
    const c = W.vc[k]; let use;
    if (c) { const r = S.R[c.r]; chase(c, r, dt, raw, w / h); use = c.cam; S.R.forEach((o, i) => { const d = (o.z - r.z) * (c.back ? -1 : 1), ok = i === c.r || d < 1.3; show(i, ok); W.r[i].tag.visible = tags[i] && i !== c.r && ok; }); sunAt(c.p.x, c.p.z - (c.back ? -8 : 17)); showChunks(c.p.z, c.back); W.dome.position.copy(c.p); }
    else {   /* three players: the last corner is the TV helicopter */
      const L = S.R.filter(r => r.out <= 0), l = L.length ? L : S.R, mz = l.reduce((a, r) => a + r.z, 0) / l.length, sp = cl(M.max(...l.map(r => r.z)) - M.min(...l.map(r => r.z)), 8, 46), cz = mz + 6, my = l.reduce((a, r) => a + r.y, 0) / l.length, cv = S.track.slope.id === 'cave'; v3.set(X.cx(cz) + (cv ? 4 : 7 + sp * .12), M.max(X.base(cz), my - 2) + (cv ? 6 + sp * .08 : 8.5 + sp * .34), cz + 3); if (!W.heli) W.heli = v3.clone(); W.heli.lerp(v3, M.min(1, 6 * dt)); W.heli.z = v3.z; cam.position.copy(W.heli); cam.lookAt(X.cx(mz - 5), my - 2, mz - 5); cam.aspect = w / h; cam.fov = 50; cam.updateProjectionMatrix(); use = cam; W.streak.visible = false; S.R.forEach((o, i) => { show(i, true); W.r[i].tag.visible = tags[i]; }); sunAt(X.cx(mz), mz - 6); showChunks(cz); W.dome.position.copy(W.heli); }
    ren.render(scene, use);
  });
  ren.setScissorTest(false); S.R.forEach((o, i) => { show(i, true); W.r[i].tag.visible = tags[i]; });
}
/* where a point is on the page, in the view that follows rider i */
V.inView = (i, x, y, z) => { const k = W && W.vc ? S.views.indexOf(i) : -1; if (k < 0) return null; const q = V.rects(S.views.length)[k]; v3.set(x, y, z).project(W.vc[k].cam); return { x: (q[0] + q[2] * (v3.x * .5 + .5)) * vw, y: (q[1] + q[3] * (-v3.y * .5 + .5)) * vh, ok: v3.z < 1, q }; };
V.event = e => {   /* what the simulation says happened */
  const sc = W.sc, m = e.r != null ? W.r[e.r] : null, r = e.r != null ? at(e.r) : null;
  if (e.k === 'hit') { const big = e.pow > 20; puff(big ? 26 : 13, e.x, e.y, e.z, { v: big ? 11 : 7, up: 6, s: big ? .3 : .22, c: ['#ffffff', '#ffe14a', '#ffffff', m.col] }); ringAt(sc, e.x, e.y - 1, e.z, big ? 5 : 3, big ? '#ffd21a' : '#ffffff', .35); V.shake(M.min(.9, e.pow * .022)); setEm(m, true, '#ffffff', .7); m.isGold = 0; m.hitf = .1; slow = M.max(slow, big ? .1 : .045); }
  if (e.k === 'perfect') { puff(18, e.x, e.y, e.z, { v: 9, up: 8, s: .26, c: ['#ffd21a', '#fff2a8'], l: .9 }); ringAt(sc, e.x, e.y - 1, e.z, 6.5, '#ffd21a', .45); slow = M.max(slow, .13); }
  if (e.k === 'dash') { puff(10, r.x, r.y + .3, r.z, { v: 4, up: 3, s: .28, c: e.per ? ['#ffd21a', '#ffffff'] : SNOW }); m.sqv += 4; }
  if (e.k === 'jump') { m.sqv += 7; puff(6, r.x, r.y + .1, r.z, { v: 3, up: 2, c: SNOW }); } if (e.k === 'land') { m.sqv -= e.hard ? 9 : 4.5; puff(e.hard ? 14 : 5, r.x, r.y + .1, r.z, { v: e.hard ? 6 : 3, up: 2.5, c: SNOW }); }
  if (e.k === 'combo') { m.sqv -= 6; puff(8 + e.n * 7, r.x, r.y + .3, r.z, { v: 7, up: 7, s: .22, l: 1, c: FEST, flat: 1 }); ringAt(sc, r.x, r.y, r.z, 2.6 + e.n, '#ffe14a', .4); }
  if (e.k === 'ramp') m.sqv += 6; if (e.k === 'pad') { m.sqv += 9; const p = W.pads.find((q, i) => S.map.pads[i].x === e.x && S.map.pads[i].z === e.z); if (p) p.t = 0; ringAt(sc, e.x, r.y, e.z, 4, '#ff5fa2', .4); }
  if (e.k === 'boost') puff(12, r.x, r.y + .3, r.z, { v: 4, up: 4, c: ['#12d3ff', '#ffffff'], l: .5 });
  if (e.k === 'bail') puff(16, r.x, r.y + .2, r.z, { v: 5, up: 4, c: SNOW, s: .3 }); if (e.k === 'bonk') { puff(20, e.x, e.y + 2, e.z, { v: 5, up: 5, c: ['#ffffff', '#1f7a58', '#ffffff'], s: .28 }); V.shake(.25); }
  if (e.k === 'ko') { const R = M.hypot(e.x, e.z) || 1, c = m.col; for (let i = 0; i < 6; i++) puff(9, e.x * (1 - i * .03), -9 + i * 4.2, e.z * (1 - i * .03), { v: 5, up: 16, g: 14, s: .36, l: 1.1, c: ['#ffffff', c, '#ffe14a'] }); V.shake(.7); ringAt(sc, e.x, -3, e.z, 9, c, .6); }
  if (e.k === 'swallow') { puff(30, e.x, e.y + 1, e.z, { v: 9, up: 9, c: SNOW, s: .5 }); }
  if (e.k === 'special') { ringAt(sc, e.x, e.y, e.z, 5, m.col, .5); puff(24, e.x, e.y + 1, e.z, { v: 8, up: 9, c: ['#ffe14a', '#ffffff', m.col], s: .28, l: .9 }); slow = .16; }
  if (e.k === 'stomp') { for (const [q, l] of [[4, .3], [7, .42], [10, .55]]) ringAt(sc, e.x, e.y, e.z, q, '#ffffff', l); puff(60, e.x, e.y + .3, e.z, { v: 17, up: 8, c: SNOW, s: .42 }); V.shake(1.2); }
  if (e.k === 'freeze') { ringAt(sc, e.x, e.y, e.z, 11, '#7fdcff', .5); ringAt(sc, e.x, e.y, e.z, 8, '#ffffff', .4); puff(50, e.x, e.y + .5, e.z, { v: 18, up: 4, c: ['#7fdcff', '#ffffff'], s: .3 }); } if (e.k === 'disco') { ['#ff5fa2', '#ffe14a', '#2fd6ff', '#9b6bff'].forEach((c, i) => ringAt(sc, e.x, e.y, e.z, 11 - i * 2, c, .6)); puff(60, e.x, e.y + 3, e.z, { v: 14, up: 6, c: FEST, flat: 1, s: .3, l: 1.2 }); }
  if (e.k === 'gift') puff(22, e.x, e.y + .8, e.z, { v: 5, up: 8, c: FEST, flat: 1, l: 1.1 }); if (e.k === 'splat') { puff(e.big ? 26 : 12, e.x, e.y, e.z, { v: e.big ? 8 : 5, up: 5, c: SNOW, s: e.big ? .45 : .28 }); if (e.big) V.shake(.2); } if (e.k === 'pop') puff(18, e.x, e.y + 1.2, e.z, { v: 8, up: 4, c: ['#9fe8ff', '#ffffff'], l: .5 }); if (e.k === 'clash') { puff(24, e.x, e.y, e.z, { v: 11, up: 6, c: ['#ffe14a', '#ffffff'], s: .24 }); V.shake(.4); slow = .08; }
  if (e.k === 'drop') { V.shake(1.3); if (S.racing) S.R.forEach(r => puff(26, r.x, r.y + 1, r.z + 2, { v: 9, up: 9, vz: -18, s: .35, c: SNOW })); else S.R.forEach(r => puff(20, r.x, r.y + .5, r.z, { v: 5, up: 11, g: 5, l: 1.2, s: .22, c: ['#ffd21a', '#fff2a8'] })); }
  if (e.k === 'crumble') V.shake(.6); if (e.k === 'slam') { ringAt(sc, e.x, 0, e.z, 7, '#ffffff', .45); puff(46, e.x, .4, e.z, { v: 12, up: 8, c: SNOW, s: .45 }); V.shake(1.1); } if (e.k === 'bosshit') { puff(M.min(40, 10 + e.n), e.x, e.y + .5, e.z, { v: 9, up: 9, c: ['#19d8ff', '#ffffff', '#ffe14a'], s: .28 }); V.shake(.3); slow = M.max(slow, .05); }
  if (e.k === 'leap') { puff(24, r.x, r.y, r.z + 1, { v: 8, up: 6, vz: -10, s: .4, c: SNOW }); V.shake(.35); } if (e.k === 'touch') { ringAt(sc, r.x, r.y, r.z - 1, 6, '#ffd21a', .5); puff(40, r.x, r.y + .3, r.z, { v: 12, up: 9, vz: -20, s: .42, c: SNOW }); m.sqv -= 9; V.shake(.5); }
  if (e.k === 'finish') r.win = true; if (e.k === 'back' && W.vc) W.vc.forEach(c => { if (c.r === e.r) c.cut = true; });
  if (e.k === 'dizzy') V.shake(1); if (e.k === 'bosswin') { V.shake(1.6); slow = .5; } if (e.k === 'finish') V.confetti(r.x, r.y + 3, r.z - 2, 60);
};
function entView(e) { let g; if (e.k === 'gift') g = MODELS.gift(); if (e.k === 'ball') g = MODELS.ball(); if (e.k === 'yeti') g = MODELS.yeti(); if (e.k === 'twister') g = MODELS.twister(); W.sc.add(g); return g; }
function tickEnts(dt) {
  const seen = {}; for (const e of S.ents) { seen[e.id] = 1; const g = W.e[e.id] || (W.e[e.id] = entView(e)); g.position.set(e.x, e.y, e.z);
    if (e.k === 'gift') { const b = g.userData.box; g.userData.chute.visible = !e.land; b.rotation.y = clock * 1.4; b.position.y = .85 + (e.land ? M.abs(M.sin(clock * 3 + e.id)) * .35 : 0); const s = e.land ? 1 : 1; b.scale.set(s, s, s); if (S.racing) g.visible = e.z < S.av && e.z > S.av - 150; }
    if (e.k === 'ball') g.rotation.x += dt * 12; if (e.k === 'yeti') { g.rotation.y = M.atan2(e.vx, e.vz); const w = M.sin(clock * 14); g.userData.b.position.y = M.abs(w) * .35; g.userData.b.rotation.z = w * .13; g.userData.arms.forEach((a, i) => a.rotation.z = w * .3 + (i ? -.3 : .3)); if (M.random() < .3) puff(2, e.x, e.y + .2, e.z, { v: 3, up: 3, c: SNOW, s: .3 }); }
    if (e.k === 'twister') { g.children.forEach((c, i) => { c.rotation.z = clock * (14 - i); c.position.x = M.sin(clock * 7 + i * .7) * .1 * i; c.position.z = M.cos(clock * 6 + i * .7) * .1 * i; }); g.scale.setScalar(M.min(1, e.t * 4, (5.5 - e.t) * 3)); if (M.random() < .4) puff(1, e.x, e.y + .3, e.z, { v: 5, up: 7, g: 2, c: SNOW }); } }
  for (const k in W.e) if (!seen[k]) { W.sc.remove(W.e[k]); delete W.e[k]; }
}
function tickBoss(dt) {
  const B = S.boss, G = W.G, A = B.atk, t = clock; G.head.position.set(M.sin(t * .6) * .5 * (1 - B.head.low), B.head.y, B.head.z); G.head.rotation.set(B.head.low * .5 + (A && A.k === 'blow' ? (A.t < 1.1 ? -.3 : .16) : 0), M.sin(t * .8) * .1, B.head.low * M.sin(t * 5) * .1); G.body.position.y = B.won ? B.head.y - 9 : 0;
  const hurt = B.hurt > 0; G.mat.emissive = G.mat.emissive || C('#000'); G.mat.emissive.copy(col(hurt ? '#ff5a5a' : '#000000')); G.mat.emissiveIntensity = hurt ? .5 : 0; G.nose.material.emissiveIntensity = B.head.low > .8 ? .5 + .5 * M.sin(t * 10) : 0;
  let tx = 0, tz = 0; const al = S.R.filter(r => r.out <= 0); al.forEach(r => { tx += r.x / al.length; tz += r.z / al.length; }); G.eyes.forEach((e, i) => { const dz = B.head.low > .5; e.userData.p.position.set(dz ? M.cos(t * 7 + i * 3) * .35 : cl(tx * .035, -.4, .4), dz ? M.sin(t * 7 + i * 3) * .35 : cl(-.1 - tz * .01, -.35, .2), .5); e.scale.y = B.won ? .15 : (t % 4.3 < .13 ? .1 : 1); }); G.brow.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * (B.head.low > .5 || B.won ? -.35 : .3 + B.stage * .08); b.position.y = 3.75 - (A && A.k === 'slam' ? .3 : 0); });
  const op = A && A.k === 'blow' ? (A.t < 1.1 ? .5 : 1.35) : hurt || B.head.low > .5 ? 1.1 : .42 + (A ? .3 : 0); G.mouth.scale.y = lerp(G.mouth.scale.y, op, .2); G.mouth.scale.x = lerp(G.mouth.scale.x, A && A.k === 'blow' ? 1 : 1.8, .15);
  B.hand.forEach((h, i) => { const q = G.hands[i]; q.g.position.set(h.x, h.y - (h.stuck > 0 ? .1 : 0), h.z); q.g.rotation.x = h.stuck > 0 ? .05 : .15; q.g.scale.setScalar(1.12); q.g.rotation.z = h.stuck > 0 ? M.sin(t * 30) * .04 : 0; q.m.emissiveIntensity = h.stuck > 0 ? .28 + .25 * M.sin(t * 9) : 0; const sx = (i ? 1 : -1) * 13, sy = -5, sz = -27; q.arm.position.set((h.x + sx) / 2, (h.y + sy) / 2 - 1, (h.z + sz) / 2); q.arm.lookAt(sx, sy, sz); q.arm.scale.set(.85, .85, M.hypot(h.x - sx, h.y - sy, h.z - sz) / 3.8); });
  W.tele.forEach((g, i) => { const s = A && A.k === 'slam' && A.h[i]; g.visible = !!(s && !s.hit && A.t > .1); if (g.visible) { g.position.set(s.x, .14, s.z); const u = cl(A.t / s.at, 0, 1); g.children[1].scale.setScalar(3.6); g.children[0].scale.setScalar(3.6 * u); } });
  W.drops.forEach((g, i) => { const s = A && A.k === 'rain' && A.b[i], b = g.userData.b; g.visible = b.visible = !!(s && !s.hit); if (g.visible) { g.position.set(s.x, .13, s.z); g.children[1].scale.setScalar(2.2); g.children[0].scale.setScalar(2.2 * cl(A.t / s.at, 0, 1)); b.position.set(s.x, 1 + (s.at - A.t) * 24, s.z); b.rotation.x = t * 3; b.visible = b.position.y < 26; } });
  W.band.visible = !!(A && A.k === 'sweep' && A.t < 1.6 + 1.5); if (W.band.visible) { W.band.position.z = A.z; W.band.scale.x = A.dir; W.band.material.map.offset.x -= dt * 1.6; W.band.material.opacity = A.t < 1.5 ? .7 + .3 * M.sin(t * 16) : .4; W.band.material.side = T3.DoubleSide; }
  const ws = X.weak(S); W.arrow.forEach((g, i) => { const w = ws[i]; g.visible = !!w; if (w) { g.position.set(w.x, (w.hand == null ? 10.5 : 4.4) + M.abs(M.sin(t * 6)) * .9, w.z + (w.hand == null ? 4 : 0)); g.rotation.y = t * 4; } });
  if (S.wind) for (let i = 0; i < 4; i++) puff(1, M.random() * 34 - 17, 1 + M.random() * 3, -16 + M.random() * 6, { v: 1, vz: 34, up: 0, g: 0, l: 1, s: .28, c: SNOW });
  if (B.won) { G.body.position.y = B.head.y - 9; if (M.random() < .4) V.confetti(M.random() * 24 - 12, 8, -6 + M.random() * 10, 12); }
}
V.frame = (dt, raw) => {
  clock += dt; if (slow > 0) slow = M.max(0, slow - raw); if (!W) return; W.m.uniforms.t.value = clock;
  S.R.forEach((r, i) => pose(W.r[i], r, dt, S)); tickEnts(dt); tickParts(dt);
  for (const q of rings) { q.t += dt; const u = q.t / q.l; q.m.scale.setScalar(q.r * (1 - (1 - u) * (1 - u))); q.m.material.opacity = 1 - u; if (u >= 1) { W.sc.remove(q.m); q.m.geometry.dispose(); q.dead = 1; } } if (rings.length && rings[0].dead) rings = rings.filter(q => !q.dead);
  if (W.race && S.views && S.views.length && S.phase !== 'cut' && !(S.phase === 'count' && S.pt < .1)) { W.look = false; tickSlope(raw); split(dt, raw); shake = M.max(0, shake - raw * 2.1); return; }
  fullView();
  if (W.race) {
    const live = S.R.filter(r => r.out <= 0), L = live.length ? live : S.R, lead = M.min(...L.map(r => r.z)), last = M.max(...L.map(r => r.z)), z = M.min(last, lead + 24), len = z - lead, fz = M.max(z, -S.track.len + 6);
    /* first a look back up the hill at what's coming, then swing round behind everyone */
    const look = S.phase === 'count' && S.pt < .1; if (look !== W.look) { W.look = look; cut = true; }
    if (look) { const u = (S.pt + 1.6) / 1.7; camP.set(X.cx(-12) + 5 - u * 4, X.base(-12) + 3.2 + u, -13 - u * 3); camL.set(X.cx(8), 3.4, 12); if (cam.fov !== 44) { cam.fov = 44; cam.updateProjectionMatrix(); } W.sun.position.set(W.s.dir[0], W.s.dir[1], W.s.dir[2]); W.sun.target.position.set(0, 0, 0); W.dome.position.copy(camP); S.R.forEach((r, i) => W.r[i].tag.visible = false); }
    else {
    const cz = fz + 16 + len * .1, tx = X.cx(cz - 26) * .75 + L.reduce((a, r) => a + r.x, 0) / L.length * .25; v3.set(tx, X.base(cz) + 12.4 + len * .22, cz); if (cut) camP.copy(v3); camP.x = lerp(camP.x, v3.x, M.min(1, 3 * dt)); camP.y = lerp(camP.y, v3.y, M.min(1, 7 * dt)); camP.z = lerp(camP.z, v3.z, M.min(1, 7 * dt)); v3.set(X.cx(camP.z - 30) * .8 + tx * .2, X.base((camP.z - 25)) + .5, camP.z - 27); if (cut) camL.copy(v3); camL.x = lerp(camL.x, v3.x, M.min(1, 4 * dt)); camL.y = v3.y; camL.z = v3.z; if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix(); }
    const sz = camP.z - 24, dy = X.base(sz); W.sun.position.set(camP.x + W.s.dir[0], dy + W.s.dir[1], sz + W.s.dir[2]); W.sun.target.position.set(camP.x, dy, sz); W.dome.position.copy(camP); }
    tickSlope(raw); showChunks(camP.z);
    if (S.phase === 'play') shake = M.max(shake, .07);
  } else {
    const L = S.R.filter(r => r.out <= 0 && r.y > -6); let x0 = -5, x1 = 5, z0 = -4, z1 = 4; if (L.length) { x0 = M.min(...L.map(r => r.x)); x1 = M.max(...L.map(r => r.x)); z0 = M.min(...L.map(r => r.z)); z1 = M.max(...L.map(r => r.z)); }
    const mx = cl((x0 + x1) / 2, -9, 9), mz = cl((z0 + z1) / 2, -8, 8), sp = M.max((x1 - x0) / M.min(1.8, cam.aspect) * 1.15, (z1 - z0) * 1.05), d = S.boss ? 34 : cl(20 + sp * .95, 26, 43);
    if (S.boss) v3.set(mx * .35, 20, 31 + mz * .1); else v3.set(mx * .85, d * .74, mz * .8 + d * .72); if (cut) camP.copy(v3); const k = M.min(1, 2.6 * dt); camP.lerp(v3, k); if (S.boss) v3.set(mx * .3, 1.6, -5); else v3.set(mx * .85, .5, mz * .8 + .7); if (cut) camL.copy(v3); camL.lerp(v3, k); { const f = S.boss ? 49 : 38; if (cam.fov !== f) { cam.fov = f; cam.updateProjectionMatrix(); } }
    W.slab.forEach((s, i) => { const g = S.gone[i]; if (g > 0 && g < 3) { s.g.position.set((M.random() - .5) * .16, -g * .1, (M.random() - .5) * .16); if (M.random() < .35) { const a = (i + M.random()) / X.SECT * TAU, R = X.IN + M.random() * 6; puff(1, M.cos(a) * R, .3, M.sin(a) * R, { v: 1.5, up: 3, c: SNOW, s: .3 }); } if (!s.w) { s.w = 1; const a = (i + .5) / X.SECT * TAU; } } else if (g >= 3 && s.g.visible) { s.vy -= 22 * dt; s.g.position.y += s.vy * dt; s.g.rotation.x += dt * .12; if (s.g.position.y < -49) s.g.visible = false; } });
    W.pads.forEach(p => { p.t += dt; p.b.position.y = .1 + M.sin(p.t * 24) * .35 * M.exp(-p.t * 6); }); W.bal.forEach((b, i) => { b.position.y = b.userData.y + M.sin(clock * .5 + i * 2) * 1.2; b.rotation.y = clock * .1; }); W.cl.rotation.y = clock * .008; if (S.boss) tickBoss(dt);
  }
  cut = false; shake = M.max(0, shake - raw * 2.1); const q = shake * shake * .9; cam.position.copy(camP); cam.position.x += (M.random() - .5) * q; cam.position.y += (M.random() - .5) * q; cam.lookAt(camL); ren.render(scene, cam);
};
/* where a point of the world is on the page */
V.toScreen = (x, y, z) => { v3.set(x, y, z).project(cam); return { x: (v3.x * .5 + .5) * vw, y: (-v3.y * .5 + .5) * vh, ok: v3.z < 1 }; };

/* ---------- the podium scene behind the menus ---------- */
function mkStage() {
  const sc = new T3.Scene(), w = { sc }; Object.assign(w, sky(sc, 'day')); w.sun.position.set(9, 16, 14); w.sun.shadow.camera.left = w.sun.shadow.camera.bottom = -14; w.sun.shadow.camera.right = w.sun.shadow.camera.top = 14; const sm = snowMat();
  const g = new T3.PlaneGeometry(140, 60, 90, 40); g.rotateX(-M.PI / 2); const p = g.attributes.position, cc = []; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), far = M.max(0, -z - 7); p.setY(i, noise(x * .35, z * .35) * .35 * M.min(1, M.abs(z) / 6) + far * .1 + M.max(0, M.abs(x) - 11) * .16); snowCol(0, .25 + noise(x * .6, z * .6) * .22, w.s, 0); cc.push(c3.r, c3.g, c3.b); } g.setAttribute('color', new T3.Float32BufferAttribute(cc, 3)); g.computeVertexNormals(); const gr = new T3.Mesh(snowUV(g), sm); gr.receiveShadow = true; sc.add(gr);
  [[-80, -110, 40, 66], [-30, -120, 34, 54], [24, -130, 46, 78], [80, -112, 40, 62]].forEach(q => peak(sc, q[0], q[3] / 2 - 16, q[1], q[2], q[3], w.s)); [[-15, -7, 5], [-19, -9, 6.5], [-12.5, -11, 5.5], [15, -7, 5.4], [19, -9, 6.8], [12.5, -11, 5]].forEach(q => MODELS.pine(q[2], sc, q[0], -.1 + M.max(0, M.abs(q[0]) - 11) * .16, q[1]));
  w.bal = [balloon(sc, -26, 21, -52, '#ff4d3d', '#ffffff', 1), balloon(sc, 30, 24, -60, '#2f8bff', '#ffd21a', 1.1)];
  /* turning gold rays, spotlights and the trophy for the big moments */
  w.rays = new T3.Mesh(new T3.CircleGeometry(46, 48), BM({ depthWrite: false, fog: false, map: tex(1024, 1024, (c, q) => { const g = c.createRadialGradient(q / 2, q / 2, 10, q / 2, q / 2, q / 2); g.addColorStop(0, '#ffd95a'); g.addColorStop(.3, '#ffb21a'); g.addColorStop(1, '#ff5f2a'); c.fillStyle = g; c.fillRect(0, 0, q, q); c.fillStyle = 'rgba(255,240,170,.38)'; for (let i = 0; i < 16; i++) { c.beginPath(); c.moveTo(q / 2, q / 2); c.arc(q / 2, q / 2, q, i * M.PI / 8, i * M.PI / 8 + M.PI / 16); c.fill(); } }) })); w.rays.position.set(0, 6, -16); w.rays.visible = false; sc.add(w.rays);
  w.beam = [-1, 1].map(s => { const g = new T3.ConeGeometry(3.4, 17, 28, 1, true); g.translate(0, -8.5, 0); const m = new T3.Mesh(g, BM({ color: C('#fff6c0'), transparent: true, opacity: .3, depthWrite: false, side: T3.DoubleSide, blending: T3.AdditiveBlending })); m.position.set(s * 8, 15, -4); m.visible = false; sc.add(m); return m; });
  w.trophy = MODELS.trophy(); w.trophy.visible = false; sc.add(w.trophy);
  w.pod = [0, 1, 2, 3].map(i => { const q = grp(sc, (i - 1.5) * 4.3, 0, 0), m = mesh(rbox(3.3, 1.1, 2.7, .22, 5), new T3.MeshStandardMaterial({ color: C('#a6dcff'), roughness: .18, metalness: .05, emissive: C('#3b9be8'), emissiveIntensity: .18 }), 0, .45, 0, 1, 1, 1, 0, 0, 0, q); m.receiveShadow = true; const c = mesh(rbox(3.4, .24, 2.8, .11, 4), mat('#ffffff'), 0, 1, 0, 1, 1, 1, 0, 0, 0, q); c.receiveShadow = true; return { g: q, m, k: null, r: null, y: 0, vy: 0, hop: 0 }; });
  return w;
}
/* list: for each of the four podiums null or {char, hat, col, ready, bot, x, dim}; view: 'title' | 'join' | 'teams' | 'win' | 'back' */
V.stage = (list, view) => { if (!stage) { stage = mkStage(); stage.p = null; } stage.list = list; if (stage.view !== view) { stage.view = view; } scene = stage.sc; };
V.hop = i => { const p = stage && stage.pod[i]; if (p) { p.hop = 1; p.vy = 7.5; } };
const POD = { show: [[0, 5, 19], [0, 5.35, 0]], cup: [[0, 4.6, 19.5], [0, 1.75, 0]], title: [[0, 5.4, 20], [0, 4.7, 0]], join: [[0, 4.6, 19.5], [0, 1.2, 0]], teams: [[0, 6, 21], [0, 1.9, 0]], win: [[0, 4.6, 20.2], [0, 2.15, 0]], back: [[0, 7, 26], [0, 5.5, 0]] };
V.stageFrame = dt => {
  clock += dt; const w = stage; if (!w) return; w.m.uniforms.t.value = clock; if (w.parts !== 1) { makeParts(w.sc); w.parts = 1; w.pt = parts; w.pl = pp; } if (parts !== w.pt) { parts = w.pt; pp = w.pl; pi = 0; }
  w.pod.forEach((p, i) => { const q = w.list[i], key = q ? q.char + q.hat + q.col : null; if (key !== p.k) { if (p.r) { p.g.remove(p.r.root); p.r = null; } p.k = key; if (q) { p.r = MODELS.rider(q.char, q.col, q.hat); p.r.root.scale.setScalar(1.25); p.g.add(p.r.root); p.y = p.was ? .7 : 5; p.vy = 0; } } p.was = !!q;
    const tx = q && q.x != null ? q.x : (i - 1.5) * 4.3, ty = q && q.up != null ? q.up : 0; p.g.position.x = lerp(p.g.position.x, tx, M.min(1, 9 * dt)); p.g.position.y = lerp(p.g.position.y, ty, M.min(1, 6 * dt)); p.g.position.z = lerp(p.g.position.z, q && q.z || 0, M.min(1, 9 * dt)); p.sc = lerp(p.sc || 1, q && q.s || 1, M.min(1, 9 * dt)); p.g.scale.setScalar(p.sc); p.g.visible = !(q === undefined); p.m.material.color.copy(col(q ? q.col : '#c9d8e8')); p.m.material.emissive.copy(col(q ? q.col : '#7f9ab8')); p.m.material.emissiveIntensity = q ? .25 : .05; p.m.material.opacity = 1;
    if (p.r) { const m = p.r; p.vy -= 26 * dt; p.y += p.vy * dt; if (p.y < 0) { p.y = 0; if (p.vy < -5) puff(8, p.g.position.x, 1.3 + p.g.position.y, 0, { v: 3, up: 2, c: SNOW }); p.vy = q.win ? 6.5 : 0; } m.root.position.y = 1.14 + p.y; m.root.rotation.y = lerp(m.root.rotation.y, q.win ? M.sin(clock * 3) * .4 : (q.turn || 0) + M.sin(clock * .9 + i) * .16, .15); m.board.rotation.y = 1.15; m.body.rotation.y = 0; m.up.rotation.set(0, 0, M.sin(clock * 2.2 + i) * .03); m.head.rotation.set(q.sad ? .28 : 0, 0, M.sin(clock * 1.6 + i * 2) * .07); const up = q.win || q.ready || p.y > .2, s = M.sin(clock * 10 + i); m.arms[0].rotation.z = lerp(m.arms[0].rotation.z, up ? -2.5 + s * .3 : -.45 - M.sin(clock * 2.2) * .06, .2); m.arms[1].rotation.z = lerp(m.arms[1].rotation.z, up ? 2.5 + s * .3 : .45 + M.sin(clock * 2.2) * .06, .2); m.flame.forEach(f => f.visible = false); life(m, dt, 0); } });
  { const sh = w.view === 'show', on = sh && V.party; w.rays.visible = on; w.rays.rotation.z = clock * .16; w.beam.forEach((b, i) => { b.visible = sh; const a = on ? M.sin(clock * 2.2 + i * 2) * .16 : M.sin(clock * 3.1 + i * 2.6) * .5; b.rotation.z = (i ? -1 : 1) * .52 + a; b.material.opacity = V.calm ? 0 : on ? .1 : .34; });
    if (w.dim == null) w.dim = 1; w.dim = lerp(w.dim, sh && !on ? .28 : 1, .12); w.sun.intensity = w.s.si * w.dim; w.trophy.visible = !!(on && V.trophy); if (w.trophy.visible) { w.trophy.position.set(4.1, 1.5 + M.sin(clock * 2) * .15, 2.2); w.trophy.rotation.y = clock * 1.3; }
    if (on && M.random() < dt * 2.6) { const x = M.random() * 22 - 11, y = 6 + M.random() * 5, c = FEST[M.floor(M.random() * 6)]; puff(34, x, y, -7, { v: 7, up: 5, g: 4, l: 1.5, s: .2, c: [c, '#ffffff', c], w: .3 }); SND.fx('firework'); } if (on && M.random() < dt * 14) for (const s of [-1, 1]) puff(4, s * 10, 1, 3, { v: 2.5, vx: -s * 6, up: 15, g: 9, l: 2.4, s: .22, flat: 1, c: FEST }); }
  w.bal.forEach((b, i) => b.position.y += M.sin(clock * .5 + i * 2) * .008); if (w.view === 'win' && M.random() < dt * 9) puff(6, M.random() * 18 - 9, 11, M.random() * 3 - 1, { v: 2, up: 1, g: 4, l: 3.4, s: .2, flat: 1, c: FEST });
  if (M.random() < dt * 14) puff(1, M.random() * 34 - 17, 12, M.random() * 14 - 6, { v: .8, up: 0, g: 1.2, l: 5, s: .09, c: ['#ffffff'] }); tickParts(dt);
  const pv = POD[w.view], ar = M.max(1, 1.62 / cam.aspect); w.cp = w.cp || new T3.Vector3(...pv[0]); w.cl2 = w.cl2 || new T3.Vector3(...pv[1]); const k = M.min(1, 4 * dt); w.cp.lerp(v3.set(pv[0][0] + M.sin(clock * .25) * .7, pv[0][1], pv[0][2] * ar), k); w.cl2.lerp(v3.set(...pv[1]), k); if (cam.fov !== 34) { cam.fov = 34; cam.updateProjectionMatrix(); } cam.position.copy(w.cp); cam.lookAt(w.cl2); fullView(); ren.render(w.sc, cam);
};
/* rider and gift portraits for the score cards and menus */
V.photos = () => {
  const out = { r: {}, i: {}, h: {} }, sz = 192, rr = new T3.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); rr.setSize(sz, sz); rr.outputEncoding = T3.sRGBEncoding; rr.toneMapping = T3.LinearToneMapping; rr.toneMappingExposure = .74; const c = new T3.PerspectiveCamera(26, 1, .1, 50), one = (o, y, d, ry) => { const sc = new T3.Scene(); sc.add(new T3.HemisphereLight(C('#dfeeff'), C('#a9c4ea'), 1.1)); const l = new T3.DirectionalLight(C('#fff4e0'), 2.4); l.position.set(3, 5, 6); sc.add(l); o.rotation.y = ry; sc.add(o); c.position.set(0, y + .25, d); c.lookAt(0, y, 0); rr.render(sc, c); return rr.domElement.toDataURL('image/png'); };
  X.KEYS.forEach(k => { const m = MODELS.rider(k, '#8fa3bd', 'none'); m.board.visible = false; m.arms[0].rotation.z = -.4; m.arms[1].rotation.z = .4; out.r[k] = one(m.root, k === 'bunny' ? 2.05 : k === 'moose' ? 1.95 : 1.85, k === 'bunny' || k === 'moose' ? 5.7 : 4.6, .32); }); X.ITEMS.forEach(k => out.i[k] = one(MODELS.item(k), k === 'yeti' ? .1 : 0, k === 'glove' ? 5.2 : 4.7, .35)); out.l = [['propeller', 'penguin', '#35c759'], ['beanie', 'robot', '#ffb800'], ['viking', 'dragon', '#ff4d3d']].map(q => { const m = MODELS.rider(q[1], q[2], q[0]); m.board.visible = false; m.arms.forEach((a, i) => a.rotation.z = (i ? 1 : -1) * .4); return one(m.root, 1.62, 6.6, .28); });
  MODELS.HATS.slice(1).forEach(k => out.h[k] = one(MODELS.hat(k, null, '#2f8bff'), .2, 3.6, .4));
  out.g = [0, 1, 2].map(i => { const G = MODELS.giant(); G.body.visible = false; G.hands.forEach(h => { h.g.visible = h.arm.visible = false; }); G.brow.forEach((b, j) => { b.rotation.z = (j ? 1 : -1) * [-.3, .12, .55][i]; b.position.y = [4.5, 3.9, 3.35][i]; }); G.mouth.scale.y = [.4, .5, 1.2][i]; return one(G.root, 1.6, 41, .12); });
  out.cup = one(MODELS.trophy(), 1.55, 8.6, .3);
  rr.dispose(); if (rr.forceContextLoss) rr.forceContextLoss(); return out;
};
V.world = () => W; V.stageObj = () => stage; V.camAt = (p, l, f) => { cam.position.set(...p); cam.lookAt(...l); if (f) { cam.fov = f; } cam.updateProjectionMatrix(); ren.render(scene, cam); };
window.VIEW = V;
})();
