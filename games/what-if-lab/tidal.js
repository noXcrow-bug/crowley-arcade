/* What-If Lab: Tidal Wave. Drawing, sound and controls. The physics is in sim.js. */
import R from './rapier.mjs';
import { Tank, PLANS, MATS, THINGS, WORLDS, NX, NZ, X0, Z0, X1, Z1, TOWN, ground } from './sim.js';

import { MAKE, mesh, ball, lam, lin2 } from './toys.js';

const T3 = window.THREE, $ = id => document.getElementById(id), clamp = (v, a, b) => v < a ? a : v > b ? b : v, rnd = (a, b) => a + Math.random() * (b - a);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('whatif.' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('whatif.' + k, JSON.stringify(v)); } catch (e) {} } };

/* ---------------------------------------------------------------- scene */
const canvas = $('c'), touch = matchMedia('(pointer:coarse)').matches;
const gl = new T3.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let ratio = Math.min(devicePixelRatio || 1, touch ? 1.75 : 2); gl.setPixelRatio(ratio);
gl.shadowMap.enabled = true; gl.shadowMap.type = T3.PCFSoftShadowMap; gl.outputEncoding = T3.sRGBEncoding;
const scene = new T3.Scene(); scene.background = new T3.Color('#ffc92e');
const cam = new T3.PerspectiveCamera(50, 1, .5, 400);
scene.add(new T3.HemisphereLight('#fff6e0', '#d9a05a', .62));
const sun = new T3.DirectionalLight('#fff3d6', .72); sun.position.set(30, 58, 34); sun.castShadow = true;
sun.shadow.mapSize.setScalar(touch ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 40, bottom: -40, near: 5, far: 140 }); sun.shadow.bias = -.0012; sun.shadow.normalBias = .06; scene.add(sun);

{ /* table, sand, lawn, glass */
  const table = new T3.Mesh(new T3.CylinderGeometry(120, 120, 2, 64), lam('#f5a623')); table.position.set(0, -12.2, 0); table.receiveShadow = true; scene.add(table);
  const prof = [[X0, -6], [-24, -6], [-1.7, 0], [2, 1], [X1, 1]], cols = ['#d9b877', '#e6c98a', '#f7e2ab', '#f7e2ab', '#f7e2ab'];
  const pos = [], col = [], C = new T3.Color(), tri = (a, b, c, k) => { for (const p of [a, b, c]) { pos.push(...p); C.set(k).convertSRGBToLinear(); col.push(C.r, C.g, C.b); } }, quad = (a, b, c, d, k) => { tri(a, b, c, k); tri(a, c, d, k); };
  for (let i = 0; i < prof.length - 1; i++) { const [xa, ya] = prof[i], [xb, yb] = prof[i + 1], grass = i === 3;
    quad([xa, ya, Z1], [xb, yb, Z1], [xb, yb, Z0], [xa, ya, Z0], grass ? '#7fce5b' : cols[i + 1]);
    for (const [z, s] of [[Z1, 1], [Z0, -1]]) { const a = [xa, -11, z], b = [xb, -11, z], c = [xb, yb, z], d = [xa, ya, z]; s > 0 ? quad(a, b, c, d, '#c99a56') : quad(b, a, d, c, '#c99a56'); } }
  quad([X1, -11, Z1], [X1, -11, Z0], [X1, 1, Z0], [X1, 1, Z1], '#c99a56'); quad([X0, -11, Z0], [X0, -11, Z1], [X0, -6, Z1], [X0, -6, Z0], '#c99a56');
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const land = new T3.Mesh(g, new T3.MeshLambertMaterial({ vertexColors: true })); land.receiveShadow = true; scene.add(land);
  /* streets */
  const road = (x, z, w, d) => { const m = new T3.Mesh(new T3.PlaneGeometry(w, d), lam('#6d7f8c')); m.rotation.x = -Math.PI / 2; m.position.set(x, 1.02, z); m.receiveShadow = true; scene.add(m); };
  road(13.5, 0, 3.4, NZ); road(24.4, 0, 3.4, NZ); road(21, 1.4 - 7, 38, 3.2);
  const edge = new T3.LineSegments(new T3.EdgesGeometry(new T3.BoxGeometry(NX, 23, NZ)), new T3.LineBasicMaterial({ color: '#ffffff' })); edge.position.set(X0 + NX / 2, .5, 0); scene.add(edge);
  const pane = new T3.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .07, side: T3.DoubleSide, depthWrite: false });
  for (const [x, z, w, r] of [[X0 + NX / 2, Z0, NX, 0], [X0 + NX / 2, Z1, NX, 0], [X0, 0, NZ, Math.PI / 2]]) { const m = new T3.Mesh(new T3.PlaneGeometry(w, 23), pane); m.position.set(x, .5, z); m.rotation.y = r; m.renderOrder = 5; scene.add(m); }
}

/* water surface with see-through sides */
const WN = NX * NZ, wpos = new Float32Array((WN + 4 * NX + 2 * NZ) * 3), wcol = new Float32Array(wpos.length), wnor = new Float32Array(wpos.length), foam = new Float32Array(WN);
const wgeo = new T3.BufferGeometry();
{ const ix = [];
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = i + j * NX; ix.push(a, a + NX, a + 1, a + 1, a + NX, a + NX + 1); }
  let o = WN; for (let s = 0; s < 2; s++) { for (let i = 0; i < NX - 1; i++) { const a = o + i, b = o + NX + i; s ? ix.push(a, a + 1, b, b, a + 1, b + 1) : ix.push(a, b, a + 1, a + 1, b, b + 1); } o += 2 * NX; }
  for (let j = 0; j < NZ - 1; j++) { const a = o + j, b = o + NZ + j; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  wgeo.setIndex(ix); for (const [n, a] of [['position', wpos], ['color', wcol], ['normal', wnor]]) { const t = new T3.BufferAttribute(a, 3); t.setUsage(T3.DynamicDrawUsage); wgeo.setAttribute(n, t); } }
const wmesh = new T3.Mesh(wgeo, new T3.MeshPhongMaterial({ vertexColors: true, transparent: true, opacity: .84, shininess: 110, specular: '#9fdfe8', side: T3.DoubleSide })); wmesh.frustumCulled = false; wmesh.renderOrder = 2; scene.add(wmesh);
const lin = h => new T3.Color(h).convertSRGBToLinear(), cDeep = lin('#0a6f9c'), cShal = lin('#27c4c9'), cFoam = lin('#ffffff'), cSide = lin('#0b86ad');
function drawWater(W, t, dt) {
  const { h, b, u, w } = W, sx = NX / (NX - 1), sz = NZ / (NZ - 1), yy = drawWater.y || (drawWater.y = new Float32Array(WN)), fade = Math.exp(-dt * 1.3);
  for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) {
    const d = h[k]; let y;
    if (d > .035) y = b[k] + d + Math.min(.09, d * .1) * Math.sin(i * .9 + t * 2.1) * Math.cos(j * .8 - t * 1.6);
    else { y = b[k] - .22; }
    yy[k] = y;
  }
  for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) {
    const l = i ? k - 1 : k, r = i < NX - 1 ? k + 1 : k, n = j ? k - NX : k, s = j < NZ - 1 ? k + NX : k, gx = (yy[r] - yy[l]) * .5, gz = (yy[s] - yy[n]) * .5, d = h[k];
    const a = i + j * (NX + 1), sp = Math.hypot(u[a], w[k]), q = 3 * k, m = 1 / Math.hypot(gx, 1, gz);
    foam[k] = d < .035 ? 0 : Math.max(foam[k] * fade, clamp(sp * .062 - .34 + Math.abs(gx) * .55 + (d < .5 ? .12 : 0), 0, 1));
    wpos[q] = X0 + i * sx; wpos[q + 1] = yy[k]; wpos[q + 2] = Z0 + j * sz; wnor[q] = -gx * m; wnor[q + 1] = m; wnor[q + 2] = -gz * m;
    const e = clamp(d / 6, 0, 1), f = foam[k]; for (let c = 0; c < 3; c++) { const K = c ? c > 1 ? 'b' : 'g' : 'r', v = cShal[K] + (cDeep[K] - cShal[K]) * e; wcol[q + c] = v + (cFoam[K] - v) * f; }
  }
  let o = WN; const put = (n, k, x, z, nx, nz, step) => { const q = 3 * n, p = 3 * (n + step), y = Math.max(yy[k], b[k] - .2); wpos[q] = wpos[p] = x; wpos[q + 2] = wpos[p + 2] = z; wpos[q + 1] = y; wpos[p + 1] = Math.min(y, b[k] - .05);
    for (const e of [q, p]) { wnor[e] = nx; wnor[e + 1] = 0; wnor[e + 2] = nz; wcol[e] = cSide.r; wcol[e + 1] = cSide.g; wcol[e + 2] = cSide.b; } };
  for (let s = 0; s < 2; s++) { for (let i = 0; i < NX; i++) put(o + i, i + (s ? 0 : NZ - 1) * NX, X0 + i * sx, s ? Z0 : Z1, 0, s ? -1 : 1, NX); o += 2 * NX; }
  for (let j = 0; j < NZ; j++) put(o + j, j * NX, X0, Z0 + j * sz, -1, 0, NZ);
  for (const n in wgeo.attributes) wgeo.attributes[n].needsUpdate = true;
}

/* blocks: one drawing call per material */
const HUES = [['#ff7a63', '#fff4dc', '#c23b3b'], ['#5cc0e8', '#fff4dc', '#2b5f9e'], ['#ffe08a', '#ffffff', '#e0793a'], ['#9fdc8f', '#fff4dc', '#3f8f5a'], ['#d8a6f0', '#ffffff', '#7a4bb0'], ['#ffffff', '#ff9d8a', '#ef5b4c']];
const TONE = { wood: '#e0a765', brick: '#ffffff', steel: '#b9cbd6' };
function tex(mat, win) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128);
  if (mat === 'wood') { for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? '#e9e0d4' : '#fbf5ea'; x.fillRect(0, i * 32, 128, 31); x.fillStyle = '#a48d70'; x.fillRect(0, i * 32 + 30, 128, 3); } }
  if (mat === 'brick') { x.fillStyle = '#e8ddd6'; x.fillRect(0, 0, 128, 128); for (let r = 0; r < 6; r++) for (let i = -1; i < 4; i++) { x.fillStyle = (r * 3 + i) % 3 ? '#fff' : '#f0e8e4'; x.fillRect(i * 43 + (r % 2 ? 21 : 0) + 2, r * 21.4 + 2, 39, 17.5); } }
  if (mat === 'steel') { x.fillStyle = '#eef3f6'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#8b9faa'; x.lineWidth = 9; x.strokeRect(5, 5, 118, 118); if (!win) { x.beginPath(); x.moveTo(8, 8); x.lineTo(120, 120); x.moveTo(120, 8); x.lineTo(8, 120); x.stroke(); } x.fillStyle = '#6d818c'; for (const a of [12, 116]) for (const b of [12, 116]) { x.beginPath(); x.arc(a, b, 4, 0, 7); x.fill(); } }
  if (win) { x.fillStyle = '#fff'; x.fillRect(28, 24, 72, 80); x.fillStyle = '#24506e'; x.fillRect(35, 31, 58, 66); x.fillStyle = '#7fd0ee'; x.beginPath(); x.moveTo(35, 97); x.lineTo(35, 60); x.lineTo(70, 31); x.lineTo(93, 31); x.lineTo(93, 40); x.fill(); x.fillStyle = '#fff'; x.fillRect(61, 31, 6, 66); x.fillRect(35, 61, 58, 5); }
  x.strokeStyle = 'rgba(16,49,74,.42)'; x.lineWidth = 4; x.strokeRect(1, 1, 126, 126);
  const t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding; t.anisotropy = 4; return t;
}
const CAP = 440, bricks = {}, cube = new T3.BoxGeometry(2, 2, 2);
{ const n = cube.attributes.uv; /* tops and bottoms use a plain corner so windows stay on the walls */ for (let i = 8; i < 16; i++) n.setXY(i, n.getX(i) * .12 + .03, n.getY(i) * .1 + .03); }
for (const m in MATS) for (const w of [0, 1]) { const I = new T3.InstancedMesh(cube, new T3.MeshLambertMaterial({ map: tex(m, w) }), CAP); I.instanceMatrix.setUsage(T3.DynamicDrawUsage); I.castShadow = I.receiveShadow = true; I.frustumCulled = false; I.setColorAt(0, new T3.Color()); I.count = 0; bricks[m + w] = I; scene.add(I); }
const M4 = new T3.Matrix4(), Q = new T3.Quaternion(), V = new T3.Vector3(), S = new T3.Vector3(), C3 = new T3.Color(), cc = {};
const colour = b => { const k = b.mat + b.hue + b.c; return cc[k] || (cc[k] = lin(b.mat === 'wood' ? (b.c ? HUES[b.hue][2] : TONE.wood) : b.mat === 'steel' ? (b.c ? HUES[b.hue][2] : TONE.steel) : HUES[b.hue][b.c])); };
function drawBlocks(tank) {
  for (const k in bricks) bricks[k].count = 0; const o = {};
  for (const G of tank.groups) { const r = G.body.rotation(); Q.set(r.x, r.y, r.z, r.w);
    for (const b of G.blocks) { const I = bricks[b.mat + (b.win ? 1 : 0)]; if (I.count >= CAP) continue; tank.where(b, o); M4.compose(V.set(o.x, o.y, o.z), Q, S.set(b.s[0] * .995, b.s[1] * .995, b.s[2] * .995)); I.setMatrixAt(I.count, M4);
      C3.copy(colour(b)).multiplyScalar(b.tint); if (b.stress > .3 && G.fixed) C3.lerp(cRed, clamp(b.stress - .3, 0, .6)); I.setColorAt(I.count++, C3); } }
  for (const k in bricks) { bricks[k].instanceMatrix.needsUpdate = true; bricks[k].instanceColor.needsUpdate = true; }
}
const cRed = lin('#ff3b2a');

/* toys */
function drawThings(tank) {
  for (const t of tank.things) {
    if (!t.mesh) { t.mesh = MAKE[t.kind](); scene.add(t.mesh); } const p = t.body.translation(), r = t.body.rotation(); t.mesh.position.set(p.x, p.y, p.z); t.mesh.quaternion.set(r.x, r.y, r.z, r.w);
    if (t.car) t.mesh.wheels.forEach((w, i) => { const c = t.car.wheelChassisConnectionPointCs(i), l = t.car.wheelSuspensionLength(i) ?? .8; w.position.set(c.x, c.y - l, c.z); w.rotation.y = i < 2 ? t.steer : 0; w.r.rotation.x = t.spin; });
  }
}

/* spray, dust and sparks */
const PN = touch ? 420 : 800, parts = new T3.InstancedMesh(new T3.BoxGeometry(1, 1, 1), new T3.MeshLambertMaterial(), PN), P = Array.from({ length: PN }, () => ({ l: 0 })); let pi = 0, partK = 1;
parts.frustumCulled = false; parts.instanceMatrix.setUsage(T3.DynamicDrawUsage); parts.setColorAt(0, new T3.Color()); scene.add(parts);
const cSpray = lin('#e9fbff'), cDust = { wood: lin('#d99a55'), brick: lin('#e9c9b4'), steel: lin('#9fb3bf') }, cFire = [lin('#ffdd1f'), lin('#ff7a1a')];
function puff(x, y, z, n, sp, c, size = .35, up = 1, life = 1) { n = Math.ceil(n * partK); while (n--) { const p = P[pi = (pi + 1) % PN]; p.x = x + rnd(-.8, .8); p.y = y + rnd(-.3, .6); p.z = z + rnd(-.8, .8); p.vx = rnd(-sp, sp); p.vz = rnd(-sp, sp); p.vy = rnd(.2, 1) * sp * up; p.l = p.L = rnd(.5, 1) * life; p.s = rnd(.5, 1.2) * size; p.c = c; p.a = rnd(0, 6); } }
function drawParts(dt, g) { let n = 0; for (const p of P) { if (p.l <= 0) continue; p.l -= dt; p.vy -= g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const f = ground(p.x) + .1; if (p.x < X1 && p.y < f) { p.y = f; p.vy *= -.3; p.vx *= .6; p.vz *= .6; } const s = p.s * Math.min(1, p.l / p.L * 2); if (s <= 0) continue; Q.setFromAxisAngle(V.set(.6, .8, 0), p.a + p.l * 5); M4.compose(V.set(p.x, p.y, p.z), Q, S.setScalar(s)); parts.setMatrixAt(n, M4); parts.setColorAt(n++, p.c); } parts.count = n; parts.instanceMatrix.needsUpdate = true; parts.instanceColor.needsUpdate = true; }
let shoreMax = 0, flowMax = 0;
function spray(W, dt) {
  let e = 0; for (let n = 0; n < 160; n++) { const i = 2 + Math.random() * (NX - 4) | 0, j = Math.random() * NZ | 0, k = i + j * NX, d = W.h[k]; if (d < .15) continue; const v = W.u[i + j * (NX + 1)], sp = Math.abs(v), gx = W.b[k - 1] + W.h[k - 1] - W.b[k + 1] - W.h[k + 1], hit = W.cover[k + 1] > .9 || W.cover[k - 1] > .9; e += d * sp * sp;
    if (hit && sp > 1.5 && Math.random() < .5) puff(X0 + i + .5, W.b[k] + d, Z0 + j + .5, 2, 2 + sp * .7, cSpray, .4, 1.7, 1.1); else if (gx > 1.1 && sp > 3 && Math.random() < .4) { puff(X0 + i + 1.5, W.b[k] + d, Z0 + j + .5, 1, 2 + sp * .3, cSpray, .4, 1, .8); } }
  spray.e = (spray.e || 0) * .9 + e / 160 * .1;
}

/* ---------------------------------------------------------------- sound, all made on the spot */
const snd = { on: store.get('sound', true), last: {} };
function audio() { if (snd.ac) { if (snd.ac.state === 'suspended') snd.ac.resume(); return; } try { const A = snd.ac = new (window.AudioContext || window.webkitAudioContext)(), m = snd.out = A.createGain(), c = A.createDynamicsCompressor(); m.gain.value = snd.on ? .8 : 0; m.connect(c); c.connect(A.destination);
  const b = snd.buf = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (f, type) => { const s = A.createBufferSource(), l = A.createBiquadFilter(), g = A.createGain(); s.buffer = b; s.loop = true; l.type = type; l.frequency.value = f; g.gain.value = 0; s.connect(l); l.connect(g); g.connect(m); s.start(); return { g, l }; }; snd.roar = loop(300, 'lowpass'); snd.hiss = loop(2600, 'bandpass');
  const o = A.createOscillator(), g = A.createGain(), l = A.createBiquadFilter(); o.type = 'sawtooth'; l.type = 'lowpass'; l.frequency.value = 420; g.gain.value = 0; o.connect(l); l.connect(g); g.connect(m); o.start(); snd.eng = { o, g }; } catch (e) {} }
function noise(k, vol, freq, len, type = 'lowpass', gap = .045) { const A = snd.ac; if (!A || !snd.on) return; const t = A.currentTime; if (t - (snd.last[k] || 0) < gap) return; snd.last[k] = t; const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); s.buffer = snd.buf; s.playbackRate.value = rnd(.8, 1.2) * (slow ? .55 : 1); f.type = type; f.frequency.setValueAtTime(freq * rnd(.8, 1.2), t); f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * .25), t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f); f.connect(g); g.connect(snd.out); s.start(t, Math.random()); s.stop(t + len); }
function tone(f, len = .15, vol = .2, type = 'triangle', to = f, at = 0) { const A = snd.ac; if (!A || !snd.on) return; const t = A.currentTime + at, o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g); g.connect(snd.out); o.start(t); o.stop(t + len); }
const cheer = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .22, .22, 'triangle', f, i * .09));

/* ---------------------------------------------------------------- game state */
let chase = -Math.PI / 2, tank, tool = 'grab', item = 'tower', mat = 'brick', turn = 0, slow = false, world = 'earth', nerd = store.get('nerd', false), shake = 0, punch = 0, hue = 0, layout, hold = null, charge = -1, run = null, prev = null, busy = 0, booted = false;
const SCENES = {
  Town: [['needle', 'wood', 8, -14, 0, 2], ['tower', 'brick', 8, 5, 0, 0], ['house', 'wood', 8, 14, 0, 1], ['house', 'brick', 18.8, -13, 0, 3], ['wide', 'brick', 19, 8, 1, 1], ['tower', 'steel', 30, 4, 0, 4], ['house', 'brick', 30, -14, 0, 5]],
  Skyline: [['needle', 'wood', 7, -16, 0, 0], ['needle', 'brick', 7, -8, 0, 1], ['needle', 'steel', 7, 0, 0, 2], ['tower', 'wood', 8, 12, 0, 3], ['tower', 'brick', 19, -13, 0, 4], ['tower', 'steel', 19, 4, 0, 5], ['tower', 'brick', 31, 14, 0, 0]],
  'Sea walls': [['wall', 'steel', 5, -13, 0, 1], ['wall', 'brick', 5, 0, 0, 0], ['wall', 'wood', 5, 13, 0, 2], ['house', 'wood', 11, -13, 0, 0], ['house', 'wood', 11, 0, 0, 1], ['house', 'wood', 11, 13, 0, 3]],
  'Empty beach': []
};
const ITEMS = { house: 'House', tower: 'Tower', needle: 'Skinny tower', wide: 'Wide block', wall: 'Sea wall', arch: 'Arch', duck: 'Giant duck', beach: 'Beach ball', car: 'Car', piano: 'Piano', boulder: 'Boulder' };
const DARES = [
  ['wipe', 'One-wave wipeout', 'Flatten 4 buildings with a single wave.'],
  ['small', 'Little wave, big fall', 'Knock down a building with a wave under half power.'],
  ['stand', 'Not today, ocean', 'Send a full-power wave and keep 3 buildings standing.'],
  ['surf', 'Surf truck', 'Let a wave carry the truck 12 metres. No gas!'],
  ['moon', 'Moon throw', 'Get anything 25 metres high on the Moon.'],
  ['pull', 'Careful fingers', 'Pull 4 blocks out of one building without it falling.'],
  ['duck', 'Duck on tour', 'Float the giant duck right over the back of the tank.']
];
const done = new Set(store.get('dares', [])), sum = (k, n = 1) => { const s = store.get('sum', {}); s[k] = (s[k] || 0) + n; store.set('sum', s); };
let lastSnap = 0, sayT = 0; function say(a, b = '', ms = 3600) { const e = $('say'); e.textContent = ''; const h = document.createElement('b'); h.textContent = a; e.append(h); if (b) { const s = document.createElement('span'); s.textContent = b; e.append(s); } e.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => e.classList.remove('on'), ms); }
function win(id, wait = .1) { if (done.has(id)) return; done.add(id); store.set('dares', [...done]); sum('tidal'); $('dcount').textContent = done.size + '/' + DARES.length; const d = DARES.find(d => d[0] === id); queue.push([() => { say('Dare done: ' + d[1] + '!', done.size === DARES.length ? 'That is all of them. Legend.' : ''); cheer(); }, wait]); }
const queue = [];
function put(a) { const G = tank.build(a[0], a[1], a[2], a[3], a[4], a[5]); G.site.pulled = 0; }
function rebuild(l) { if (l) { layout = l.map(a => [...a]); store.set('layout', layout); } endRun(); hold = null; const tr = !!tank.truck; for (const t of tank.things) if (t.mesh) scene.remove(t.mesh); tank.clear(); foam.fill(0); layout.forEach(put); if (tr || tool === 'truck') tank.addTruck(35, -5.6); shoreMax = flowMax = 0; prev = l ? null : prev; }
function endRun() { run = null; $('call').hidden = true; }

function hookUp() {
  tank.on.snap = (p, n, how, m) => { lastSnap = tank.time; puff(p.x, p.y, p.z, Math.min(14, 4 + n * 2), how === 'water' ? 4 : 7, cDust[m], .45, .9, .9); noise('snap' + m, Math.min(.9, .3 + n * .08), m === 'steel' ? 2600 : m === 'wood' ? 1500 : 800, m === 'steel' ? .5 : .32, m === 'steel' ? 'bandpass' : 'lowpass'); if (m === 'steel') tone(rnd(180, 320), .5, .08, 'square', 120); if (how !== 'grab') shake = Math.min(1.4, shake + .12 + n * .05); };
  tank.on.topple = G => { lastSnap = tank.time; noise('top', .7, 260, 1.1, 'lowpass', .2); shake = Math.min(1.4, shake + .3); };
  tank.on.hit = (t, sp, n) => { shake = Math.min(1.8, shake + .25 + n * .12); if (n > 2) { punch = .09; try { navigator.vibrate?.(30); } catch (e) {} } noise('hit', .95, 420, .6); tone(90, .35, .5, 'sine', 38); };
  tank.on.thud = (b, F) => { if (Math.random() < .35) { noise('thud', clamp(F / 9000, .08, .55), b.mat === 'steel' ? 1500 : b.mat === 'wood' ? 900 : 420, .22); if (F > 2500) { const p = tank.where(b, {}); puff(p.x, p.y - 1, p.z, 3, 3, cDust[b.mat], .4, .5, .7); } } };
}

/* ---- waves: hold to pull the sea back, let go to send it */
function press() { audio(); if (busy > 0 || charge >= 0) return; charge = 0; }
function release() { if (charge < 0) return; const p = clamp(charge, .04, 1); charge = -1; $('wave').firstElementChild.style.height = 0; sum('waves'); tank.water.launch(p, tank.g); busy = 4 * Math.sqrt(9.81 / tank.g); shoreMax = flowMax = 0; tank.peak = 0; noise('launch', .5, 500, 1.2);
  const up = tank.sites().filter(s => s.frac > .5).map(s => s.site); run = { p, up, t: 0, guess: null, calm: 0, truck: tank.truck ? { x: tank.truck.body.translation().x, clean: true } : null }; if (up.length) $('call').hidden = false; else run.quiet = true; }
function settle(dt) {
  if (!run) return; run.t += dt; const k = Math.sqrt(9.81 / tank.g); if (run.truck && tank.truck) { if (tank.truck.gas) run.truck.clean = false; if (run.truck.clean && tank.truck.wet && Math.abs(tank.truck.body.translation().x - run.truck.x) > 12) win('surf'); }
  if (run.t > 3.6 * k) $('call').hidden = true;
  if (run.t < 8.5 * k || (tank.time - lastSnap < 1.5 && run.t < 14 * k)) return;
  const r = run; endRun(); if (r.quiet) return; const st = new Map(tank.sites().map(s => [s.site, s.frac])), alive = r.up.filter(s => (st.get(s) || 0) > .5), fell = r.up.filter(s => !alive.includes(s)), out = !fell.length ? 0 : alive.length ? 1 : 2;
  if (fell.length >= 4) win('wipe', 4.4); if (fell.length && r.p < .5) win('small', 4.4); if (r.p > .95 && alive.length >= 3) win('stand', 4.4);
  const m = shoreMax.toFixed(1), has = (a, f) => a.some(f); let why;
  if (prev && prev.n === r.up.length && Math.abs(prev.h - shoreMax) > .6) why = `Last wave: ${prev.h.toFixed(1)} m deep, ${prev.f} down. This one: ${m} m deep, ${fell.length} down.`;
  else if (has(alive, s => s.mat === 'steel') && has(fell, s => s.mat !== 'steel')) why = 'Steel joints hold more than 3 times harder than brick.';
  else if (has(alive, s => s.plan === 'wide' || s.plan === 'house') && has(fell, s => s.plan === 'needle' || s.plan === 'tower' || s.plan === 'arch')) why = 'Wide buildings are harder to tip than skinny ones.';
  else if (out === 0) why = `That wave was only ${m} m deep on the beach. Go bigger!`;
  else why = 'Water twice as deep pushes a wall about 4 times as hard.';
  prev = { n: r.up.length, h: shoreMax, f: fell.length };
  if (r.guess != null) { const ok = r.guess === out; say(ok ? 'Called it!' : "Whoa, didn't see that coming!", why, 5200); if (ok) cheer(); try { window.CA && CA.answer('Predicting waves', ok, `${m} m wave, ${r.up.length} buildings`); } catch (e) {} }
  else say(out === 0 ? 'Still standing!' : out === 2 ? 'Total wipeout!' : `${fell.length} down, ${alive.length} standing`, why, 4600);
}

/* ---------------------------------------------------------------- pointer: grab, shoot, build, look around */
const view = { yaw: .62, pitch: .46, dist: 74, x: 6, y: 2, z: 0, fov: 50 }, ptr = new Map(), ray = new T3.Raycaster(), nd = new T3.Vector2(), plane = new T3.Plane(), hitV = new T3.Vector3(); let pinch = 0;
function aim(e) { nd.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(nd, cam); return ray.ray; }
function pick(e) { const r = aim(e), h = tank.world.castRay(new R.Ray(r.origin, r.direction), 300, true, undefined, undefined, undefined, undefined, c => (c.collisionGroups() >>> 16) !== 2); if (!h) return null; return { obj: tank.byCol.get(h.collider.handle), p: r.origin.clone().addScaledVector(r.direction, h.timeOfImpact), d: h.timeOfImpact }; }
function grab(e) {
  const h = pick(e); if (!h || !h.obj) return false; let b = h.obj;
  if (b.bonds) { const s = b.site; if (b.G.blocks.length > 1 && b.G.fixed) { tank.snap(b.G, [b], null, 'grab'); s.pulled = (s.pulled || 0) + 1; if (s.pulled === 4) queue.push([() => { const n = tank.sites().find(q => q.site === s); if (n && n.frac > .7) win('pull'); }, 3]); } b = b.G; }
  const p = b.kind ? b.body.translation() : b.body.worldCom(); hold = { b, id: e.pointerId, off: new T3.Vector3(p.x, p.y, p.z).sub(h.p), at: h.p.clone(), lift: 0 }; b.body.wakeUp(); tone(420, .08, .15, 'sine', 640); return true;
}
function carry(dt) {
  if (!hold) return; const B = hold.b.body; if (!(tank.groups.has(hold.b) || tank.things.has(hold.b)) || hold.b.fixed) { hold = null; return; }
  const p = hold.b.kind ? B.translation() : B.worldCom(), vx = (hold.at.x + hold.off.x - p.x) * 11, vy = (hold.at.y + hold.off.y - p.y) * 11, vz = (hold.at.z + hold.off.z - p.z) * 11, s = Math.min(1, 42 / (Math.hypot(vx, vy, vz) || 1)); B.setLinvel({ x: vx * s, y: vy * s, z: vz * s }, true); const w = B.angvel(); B.setAngvel({ x: w.x * .93, y: w.y * .93, z: w.z * .93 }, true);
}
function shoot(e) {
  const h = pick(e), r = aim(e), o = cam.position.clone().add(new T3.Vector3(0, -2.5, 0)).addScaledVector(r.direction, 5), to = h ? h.p : r.origin.clone().addScaledVector(r.direction, 90), d = to.clone().sub(o), t = d.length() / 62, v = d.multiplyScalar(1 / t); v.y += .5 * tank.g * t;
  const balls = [...tank.things].filter(t => t.kind === 'ball'); if (balls.length > 11) { scene.remove(balls[0].mesh); tank.remove(balls[0]); }
  tank.add('ball', o.x, o.y, o.z, v); noise('boom', .9, 700, .5); tone(120, .3, .5, 'sine', 45); shake = Math.min(1, shake + .2);
}
function place(e) {
  const r = aim(e); plane.set(new T3.Vector3(0, 1, 0), -TOWN); if (!r.intersectPlane(plane, hitV)) return; const toy = !PLANS[item]; let x = hitV.x, z = hitV.z; if (x < X0 - 6 || x > X1 + 6) return;
  if (toy) { tank.add(item, clamp(x, X0 + 3, X1 - 3), Math.max(TOWN, 0) + 9, clamp(z, Z0 + 3, Z1 - 3)); tone(300, .12, .2, 'triangle', 200); if ([...tank.things].length > 26) { const o = [...tank.things].find(t => t.kind !== 'truck'); scene.remove(o.mesh); tank.remove(o); } return; }
  const ps = PLANS[item](), ex = Math.max(...ps.map(p => Math.abs(p.p[turn ? 2 : 0]) + p.s[turn ? 2 : 0])), ez = Math.max(...ps.map(p => Math.abs(p.p[turn ? 0 : 2]) + p.s[turn ? 0 : 2])); x = clamp(Math.round(x), 2 + ex, X1 - ex); z = clamp(Math.round(z), Z0 + ez, Z1 - ez);
  if (tank.blocks.size + ps.length > 420) { say('The tank is full!', 'Smash or rebuild something first.'); return; }
  const o = {}; for (const b of tank.blocks) if (b.G.fixed) { tank.where(b, o); if (Math.abs(o.x - x) < ex + .95 && Math.abs(o.z - z) < ez + .95) { tone(160, .15, .2, 'square', 110); say('No room there', 'Tap an empty spot.', 1300); return; } }
  for (const G of [...tank.groups]) if (!G.fixed) { const p = G.body.worldCom(); if (Math.abs(p.x - x) < ex + 1 && Math.abs(p.z - z) < ez + 1 && p.y < 20) tank.remove(G); }
  const a = [item, mat, x, z, turn, hue++ % HUES.length]; put(a); layout.push(a); store.set('layout', layout); puff(x, 2, z, 14, 6, cDust[mat], .4, .4, .6); noise('place', .5, 500, .2); tone(200, .1, .25, 'sine', 120);
}
canvas.addEventListener('pointerdown', e => { audio(); try { canvas.setPointerCapture(e.pointerId); } catch (x) {} ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() }); if (ptr.size === 1 && tool === 'grab' && grab(e)) ptr.get(e.pointerId).grab = true; if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); a.moved = b.moved = true; } });
canvas.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 9) p.moved = true;
  if (hold && hold.id === e.pointerId) { const r = aim(e), n = cam.getWorldDirection(new T3.Vector3()); plane.setFromNormalAndCoplanarPoint(n, hold.at); if (r.intersectPlane(plane, hitV)) { hold.at.copy(hitV); hold.at.y = Math.max(hold.at.y, ground(clamp(hold.at.x, X0, X1)) + .6); } return; }
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) view.dist = clamp(view.dist * pinch / d, 22, 120); pinch = d; view.yaw -= dx * .003; return; }
  if (p.moved) { view.yaw -= dx * .006; view.pitch = clamp(view.pitch + dy * .005, .06, 1.45); } });
const up = e => { const p = ptr.get(e.pointerId); ptr.delete(e.pointerId); if (hold && hold.id === e.pointerId) hold = null; if (!p || p.moved || p.grab || e.type === 'pointercancel') return; if (tool === 'cannon') shoot(e); else if (tool === 'build') place(e); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => { e.preventDefault(); view.dist = clamp(view.dist * (1 + e.deltaY * .001), 22, 120); }, { passive: false });

/* ---------------------------------------------------------------- buttons */
const W = $('wave'); W.addEventListener('pointerdown', e => { try { W.setPointerCapture(e.pointerId); } catch (x) {} press(); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) W.addEventListener(t, release); W.addEventListener('contextmenu', e => e.preventDefault());
function setTool(t) { tool = t; document.querySelectorAll('.tool').forEach(b => b.classList.toggle('on', b.dataset.t === t)); $('tray').hidden = t !== 'build'; $('drive').hidden = t !== 'truck'; if (t === 'truck' && tank && !tank.truck) { tank.addTruck(35, -5.6); chase = -Math.PI / 2; } keys.clear(); }
document.querySelectorAll('.tool').forEach(b => b.onclick = () => { audio(); setTool(b.dataset.t); tone(500, .06, .12); });
document.querySelectorAll('#call button').forEach(b => b.onclick = () => { if (run) run.guess = +b.dataset.g; $('call').hidden = true; tone(660, .1, .2); });
const chips = (id, o, get, set) => { $(id).innerHTML = Object.entries(o).map(([k, v]) => `<button class="chip" data-v="${k}">${v}</button>`).join(''); const f = () => $(id).querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === String(get()))); $(id).onclick = e => { const b = e.target.closest('button'); if (b) { set(b.dataset.v); f(); tone(500, .06, .12); } }; f(); };
chips('mats', { wood: 'Wood', brick: 'Brick', steel: 'Steel' }, () => mat, v => mat = v); chips('items', ITEMS, () => item, v => item = v);
{ const b = document.createElement('button'); b.className = 'chip'; b.textContent = 'Turn'; b.onclick = e => { e.stopPropagation(); turn ^= 1; b.classList.toggle('on', !!turn); }; $('mats').append(b); }
const WN2 = { earth: 'Earth', moon: 'Moon', jupiter: 'Jupiter' }, SKY = { earth: '#ffc92e', moon: '#5d6b8f', jupiter: '#f0894a' };
$('world').onclick = () => { audio(); const k = Object.keys(WORLDS); world = k[(k.indexOf(world) + 1) % 3]; tank.setGravity(WORLDS[world]); $('wname').textContent = WN2[world]; scene.background.set(SKY[world]); say(WN2[world] + ' gravity', world === 'moon' ? 'Things weigh 6 times less. Waves crawl.' : world === 'jupiter' ? 'Everything weighs 2.5 times more. Even the water.' : 'Back to normal.', 2600); tone(world === 'jupiter' ? 140 : 440, .3, .25, 'sine', world === 'moon' ? 880 : 200); };
const setSlow = v => { slow = v; $('slow').classList.toggle('on', v); }; $('slow').onclick = () => { audio(); setSlow(!slow); tone(slow ? 500 : 250, .25, .2, 'sine', slow ? 250 : 500); };
$('again').onclick = () => { audio(); rebuild(); tone(300, .15, .2, 'triangle', 600); };
const sheet = $('sheet'), box = sheet.firstElementChild; sheet.onclick = e => { if (e.target === sheet || e.target.closest('[data-x]')) sheet.hidden = true; };
$('menu').onclick = () => { audio(); box.innerHTML = `<h2>What-If Lab</h2><div class="grid">${Object.keys(SCENES).map(s => `<button class="chip" data-s="${s}">${s}</button>`).join('')}</div><div class="grid"><button class="chip ${nerd ? 'on' : ''}" data-o="nerd">Nerd Mode ${nerd ? 'on' : 'off'}</button><button class="chip ${snd.on ? 'on' : ''}" data-o="snd">Sound ${snd.on ? 'on' : 'off'}</button><button class="chip" data-o="fudge">What we fudged</button><button class="chip" data-o="labs">Switch labs</button></div><p style="margin:0;font-weight:700">Drag empty space to look around, pinch or scroll to zoom. Keys: W A S D drive, Shift boost, R flip, Space wave.</p><button class="chip" data-x style="margin-top:12px">Back to it</button>`; sheet.hidden = false;
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.s) { rebuild(SCENES[b.dataset.s]); sheet.hidden = true; } if (b.dataset.o === 'labs') window.labs(); if (b.dataset.o === 'nerd') { nerd = !nerd; store.set('nerd', nerd); $('nerd').hidden = !nerd; $('menu').onclick(); } if (b.dataset.o === 'snd') { snd.on = !snd.on; store.set('sound', snd.on); if (snd.out) snd.out.gain.value = snd.on ? .8 : 0; $('menu').onclick(); }
    if (b.dataset.o === 'fudge') box.innerHTML = `<h2>What we fudged</h2><p>Every scientist's model leaves things out. Ours too.</p><p>A real tsunami is many kilometres long. This one is squeezed to fit a tank.</p><p>The water cannot curl over like a surfing wave. The white spray is just for looks.</p><p>Real buildings bend and crack. Ours are blocks held by joints that snap.</p><p>The Moon has no sea. We poured one in.</p><button class="chip" data-x>Got it</button>`; }; };
const tick = '<svg viewBox="0 0 24 24"><path d="M4 13l5 5L20 6"/></svg>';
$('dares').onclick = () => { audio(); box.onclick = null; box.innerHTML = `<h2>Dares</h2>${DARES.map(d => `<button class="dare ${done.has(d[0]) ? 'done' : ''}" data-d="${d[0]}"><i>${tick}</i><span><b>${d[1]}</b>${d[2]}</span></button>`).join('')}<p style="font-weight:700">Tap a dare to hear it.</p><button class="chip" data-x>Let me at it</button>`; sheet.hidden = false;
  box.onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; const d = DARES.find(x => x[0] === b.dataset.d); try { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(d[1] + '. ' + d[2])); } catch (x) {} }; };
$('dcount').textContent = done.size + '/' + DARES.length; $('nerd').hidden = !nerd;

/* driving: on-screen pedals, keys or a gamepad */
const keys = new Set(), KM = { arrowleft: 'l', a: 'l', arrowright: 'r', d: 'r', arrowup: 'g', w: 'g', arrowdown: 'b', s: 'b', shift: 'x' };
document.querySelectorAll('#drive button').forEach(b => { const k = b.dataset.k; b.addEventListener('pointerdown', e => { audio(); try { b.setPointerCapture(e.pointerId); } catch (x) {} if (k === 'flip') tank.flip(); else keys.add(k); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => keys.delete(k)); b.addEventListener('contextmenu', e => e.preventDefault()); });
addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (!sheet.hidden) { if (k === 'escape') sheet.hidden = true; return; } if (k === ' ') { e.preventDefault(); if (!e.repeat) press(); return; } if (KM[k]) { if (k.startsWith('arrow')) e.preventDefault(); if (tool !== 'truck' && !e.repeat && k !== 'shift') setTool('truck'); keys.add(KM[k]); } if (k === 'r' && tank.truck) tank.flip(); });
addEventListener('keyup', e => { const k = e.key.toLowerCase(); if (k === ' ') release(); if (KM[k]) keys.delete(KM[k]); }); addEventListener('blur', () => { keys.clear(); release(); });
let padW = false, padF = false;
function driveIn() { const t = tank.truck; let l = 0, g = 0, b = 0; if (keys.has('l')) l += 1; if (keys.has('r')) l -= 1; if (keys.has('g')) g = 1; if (keys.has('b')) g = -1; if (keys.has('x')) { b = 1; g = g || 1; }
  let p; try { p = [...navigator.getGamepads()].find(q => q && q.mapping === 'standard'); } catch (e) {} if (p) { const B = i => p.buttons[i]?.value || 0, ax = p.axes[0]; if (Math.abs(ax) > .12) l = -ax; if (B(7) > .05) g = B(7); if (B(6) > .05) g = -B(6); if (B(0)) { b = 1; g = g || 1; } if ((g || l) && tool !== 'truck') setTool('truck'); if (B(3) && !padF) tank.flip(); padF = !!B(3); if (B(2) && !padW) press(); if (!B(2) && padW) release(); padW = !!B(2); }
  if (t) { t.turn = tool === 'truck' ? l : 0; t.gas = tool === 'truck' ? g : 0; t.boost = tool === 'truck' ? b : 0; } }

/* ---------------------------------------------------------------- camera and main loop */
const camP = new T3.Vector3(40, 40, 40), look = new T3.Vector3(), want = new T3.Vector3(), wl = new T3.Vector3(); 
function camera(dt) {
  const t = tool === 'truck' && tank.truck, tall = innerWidth / innerHeight < 1;
  if (t) { const p = t.body.translation(), f = t.f || { x: -1, z: 0 }, v = t.body.linvel(), sp = Math.hypot(v.x, v.z), y = Math.atan2(sp > 5 && t.sp > 0 ? v.x : f.x, sp > 5 && t.sp > 0 ? v.z : f.z); let d = y - chase; d = Math.atan2(Math.sin(d), Math.cos(d)); chase += d * Math.min(1, dt * 3.5);
    const D = (tall ? 17 : 14) + sp * .12; want.set(p.x - Math.sin(chase) * D, Math.max(p.y + 6.5, 4), p.z - Math.cos(chase) * D); wl.set(p.x + Math.sin(chase) * 5, p.y + 1.5, p.z + Math.cos(chase) * 5); view.fov = 58 + Math.min(18, sp * .5) + (t.boost ? 7 : 0); }
  else { const D = view.dist * (tall ? 1.82 : 1), c = Math.cos(view.pitch); wl.set(view.x, view.y, view.z); want.set(view.x + Math.sin(view.yaw) * c * D, view.y + Math.sin(view.pitch) * D, view.z + Math.cos(view.yaw) * c * D); want.y = Math.max(want.y, 2); view.fov = 50; }
  const k = 1 - Math.exp(-dt * (t ? 7 : 12)); camP.lerp(want, k); look.lerp(wl, k); cam.position.copy(camP); if (shake > .01) { const s = shake * (t ? .5 : .55); cam.position.x += rnd(-s, s); cam.position.y += rnd(-s, s); cam.position.z += rnd(-s, s); shake *= Math.exp(-dt * 5); } cam.lookAt(look); cam.fov += (view.fov - cam.fov) * Math.min(1, dt * 5); cam.updateProjectionMatrix();
}
function size() { gl.setPixelRatio(ratio); gl.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); } addEventListener('resize', size);
let last = 0, acc = 0, fps = 60, cut = 0, bad = 0, nt = 0, clock = 0;
function sense() { const o = {}, W = tank.water; let d = 0, v = 0; for (let z = Z0 + 2; z < Z1; z += 4) { W.at(4, z, o); d = Math.max(d, o.d); v = Math.max(v, Math.hypot(o.u, o.w) * (o.d > .2)); } shoreMax = Math.max(shoreMax, d); flowMax = Math.max(flowMax, v); }
function tickSim(h) { driveIn(); carry(h); const ducks = [...tank.things]; tank.step(h); for (const t of ducks) if (!tank.things.has(t)) { scene.remove(t.mesh); if (t.kind === 'duck' && t.wasWet) win('duck'); } else if (t.kind === 'duck' && t.wet) t.wasWet = true;
  if (world === 'moon') for (const t of tank.things) if (t.body.translation().y > 25 && t.born < tank.time - .2) win('moon'); if (world === 'moon') for (const G of tank.groups) if (!G.fixed && G.body.worldCom().y > 25) win('moon'); sense(); settle(h); }
function frame(now) {
  requestAnimationFrame(frame); const raw = Math.min(.1, (now - last) / 1000 || .016); last = now; step(raw, true);
  fps += (1 / raw - fps) * .05; if (document.visibilityState === 'visible') { bad = fps < 38 ? bad + raw : 0; if (bad > 2.5 && cut < 4) { cut++; bad = 0; if (cut === 1) { ratio = Math.min(ratio, 1.25); size(); } if (cut === 2) { sun.shadow.mapSize.setScalar(512); sun.shadow.map?.dispose(); sun.shadow.map = null; partK = .5; } if (cut === 3) { ratio = 1; size(); } if (cut === 4) sun.castShadow = false; } }
}
function step(raw, draw) {
  if (!sheet.hidden) raw = 0; clock += raw; const rate = (slow ? .22 : 1) * (punch > 0 ? .25 : 1); punch -= raw;
  if (charge >= 0) { charge = Math.min(1, charge + raw / 1.9); tank.water.pull = charge * 2.2; W.firstElementChild.style.height = charge * 100 + '%'; if (snd.ac) tone(110 + charge * 260, .06, .05, 'sine'); }
  if (busy > 0) busy -= raw * rate; W.classList.toggle('busy', busy > 0);
  for (let i = queue.length - 1; i >= 0; i--) if ((queue[i][1] -= raw) <= 0) queue.splice(i, 1)[0][0]();
  /* the physics always moves in the same size of step; slow motion just takes smaller ones */
  acc += raw; let n = 0; while (acc >= 1 / 60 && n < 3) { tickSim(rate / 60); acc -= 1 / 60; n++; } if (n === 3) acc = 0;
  if (raw) spray(tank.water, raw); if (tank.truck?.boost && tank.truck.f) { const p = tank.truck.body.translation(), f = tank.truck.f; puff(p.x - f.x * 3, p.y + .3, p.z - f.z * 3, 2, 2, cFire[Math.random() * 2 | 0], .32, .6, .28); }
  if (snd.ac) { const t = snd.ac.currentTime, e = clamp((spray.e || 0) / 45, 0, 1); snd.roar.g.gain.setTargetAtTime(e * .75, t, .12); snd.roar.l.frequency.setTargetAtTime((slow ? 130 : 240) + e * 500, t, .1); snd.hiss.g.gain.setTargetAtTime(e * .14, t, .15); const k = tank.truck && tool === 'truck' && raw ? 1 : 0, sp = Math.abs(tank.truck?.sp || 0); snd.eng.g.gain.setTargetAtTime(k * (.05 + .07 * Math.abs(tank.truck?.gas || 0)), t, .08); snd.eng.o.frequency.setTargetAtTime((46 + sp * 4.5 % 70 + sp * 1.6) * (slow ? .6 : 1), t, .06); }
  if (!draw) return; drawWater(tank.water, clock, raw * rate); drawBlocks(tank); drawThings(tank); drawParts(raw * rate, tank.g); camera(raw || .001); gl.render(scene, cam);
  if (nerd && (nt -= raw) <= 0) { nt = .15; const k = Math.round(tank.peak); $('nerd').innerHTML = [['Water in town', shoreMax.toFixed(1) + ' m deep'], ['Top speed', Math.round(flowMax * 3.6) + ' km/h'], ['Hardest push', k.toLocaleString() + ' kN'], ['That is about', Math.round(k / 59) + ' elephants'], ['Gravity', tank.g.toFixed(1) + ' m/s²'], ['Loose pieces', [...tank.groups].filter(g => !g.fixed).length], ['Frames', Math.round(fps) + ' a second']].map(([a, b]) => `<p>${a}<b>${b}</b></p>`).join(''); }
}

R.init().then(() => {
  tank = new Tank(R); hookUp(); layout = store.get('layout', null) || SCENES.Town.map(a => [...a]); try { layout.forEach(put); } catch (e) { layout = SCENES.Town.map(a => [...a]); tank.clear(); layout.forEach(put); }
  tank.add('duck', 5, 4, -3.5); tank.add('car', 13.5, 3, -10); size(); step(.016, true); $('load').style.opacity = 0; setTimeout(() => $('load').remove(), 420); booted = true;
  window.__lab = { tank, step, setTool, press, release, view, win, done, SCENES, rebuild, say, set charge(v) { charge = v; }, get run() { return run; }, stop() { this.halt = true; } };
  if (!window.__still) requestAnimationFrame(frame);
}).catch(e => { $('lmsg').textContent = 'The physics could not start on this device: ' + e.message; });
