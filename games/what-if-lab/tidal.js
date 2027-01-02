/* What-If Lab: Tidal Wave. Drawing, sound and controls. The physics is in sim.js. */
import R from './rapier.mjs';
import { Tank, PLANS, BITS, STORMS, MATS, THINGS, WORLDS, NX, NZ, X0, Z0, X1, Z1, TOWN, CURB, ground } from './sim.js';

import { MAKE, mesh, ball, lam, lin2 } from './toys.js';
import { setup, drawBlocks, HUES } from './blocks.js';

const T3 = window.THREE, $ = id => document.getElementById(id), clamp = (v, a, b) => v < a ? a : v > b ? b : v, rnd = (a, b) => a + Math.random() * (b - a);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('whatif.' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('whatif.' + k, JSON.stringify(v)); } catch (e) {} } };

/* ---------------------------------------------------------------- scene */
const canvas = $('c'), touch = matchMedia('(pointer:coarse)').matches;
const gl = new T3.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let ratio = Math.min(devicePixelRatio || 1, touch ? 1.75 : 2); gl.setPixelRatio(ratio);
gl.shadowMap.enabled = true; gl.shadowMap.type = T3.PCFSoftShadowMap; gl.outputEncoding = T3.sRGBEncoding;
const scene = new T3.Scene(); scene.background = new T3.Color('#ffc92e');
const cam = new T3.PerspectiveCamera(50, 1, .5, 700);
const hemi = new T3.HemisphereLight('#fff6e0', '#d9a05a', .62); scene.add(hemi);
const sun = new T3.DirectionalLight('#fff3d6', .72); sun.position.set(48, 80, 48); sun.target.position.set(8, 0, 0); scene.add(sun.target); sun.castShadow = true;
sun.shadow.mapSize.setScalar(touch ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -66, right: 66, top: 56, bottom: -56, near: 5, far: 220 }); sun.shadow.bias = -.0012; sun.shadow.normalBias = .09; scene.add(sun);

{ /* table, sand, lawn, glass */
  const table = new T3.Mesh(new T3.CylinderGeometry(230, 230, 2, 64), lam('#f5a623')); table.position.set(0, -12.2, 0); table.receiveShadow = true; table.name = 'table'; scene.add(table);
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
  const RX = [13.5, 24.4, 36.5, 57], RZ = [-27, -5.6, 27], RW = 4.4;
  for (const x of RX) road(x, 0, RW, 54 + RW); for (const z of RZ) RX.slice(1).forEach((x, i) => { const a = RX[i] + RW / 2, b = x - RW / 2; road((a + b) / 2, z, b - a, RW); });
  /* dashes down the middle, skipping the corners */
  const D = []; for (const x of RX) for (let z = -23; z < 24; z += 3.6) if (Math.abs(z + 5.6) > 3.4) D.push([x, z, 0]); for (const z of RZ) for (let x = 17; x < 54.5; x += 3.6) if (RX.every(r => Math.abs(r - x) > 3.4)) D.push([x, z, 1]);
  const dash = new T3.InstancedMesh(new T3.PlaneGeometry(.28, 1.7).rotateX(-Math.PI / 2), lam('#fff3c4'), D.length), dm = new T3.Matrix4(); D.forEach(([x, z, t], i) => { dm.makeRotationY(t * Math.PI / 2); dm.setPosition(x, 1.04, z); dash.setMatrixAt(i, dm); }); dash.receiveShadow = true; scene.add(dash);
  const kerb = new T3.Mesh(new T3.BoxGeometry(.8, CURB, NZ), lam('#f4efe2')); kerb.position.set(X1 - .4, TOWN + CURB / 2, 0); kerb.castShadow = kerb.receiveShadow = true; scene.add(kerb);
  const edge = new T3.LineSegments(new T3.EdgesGeometry(new T3.BoxGeometry(NX, 32, NZ)), new T3.LineBasicMaterial({ color: '#ffffff' })); edge.position.set(X0 + NX / 2, 5, 0); scene.add(edge);
  const pane = new T3.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .07, side: T3.DoubleSide, depthWrite: false });
  for (const [x, z, w, r] of [[X0 + NX / 2, Z0, NX, 0], [X0 + NX / 2, Z1, NX, 0], [X0, 0, NZ, Math.PI / 2]]) { const m = new T3.Mesh(new T3.PlaneGeometry(w, 32), pane); m.position.set(x, 5, z); m.rotation.y = r; m.renderOrder = 5; scene.add(m); }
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

setup(scene);
const M4 = new T3.Matrix4(), Q = new T3.Quaternion(), V = new T3.Vector3(), S = new T3.Vector3(), C3 = new T3.Color();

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
/* crumbs: hundreds of tiny bits that ride the water. They look after themselves, so they cost almost nothing */
const CN = touch ? 420 : 900, crumbs = new T3.InstancedMesh(new T3.BoxGeometry(1, 1, 1), new T3.MeshLambertMaterial(), CN), K = Array.from({ length: CN }, () => ({ on: false })); let ki = 0;
crumbs.frustumCulled = false; crumbs.instanceMatrix.setUsage(T3.DynamicDrawUsage); crumbs.setColorAt(0, new T3.Color()); crumbs.receiveShadow = true; scene.add(crumbs);
const CRUMB = { wood: ['#c98d4b', '#e0a765', '#a86f36'], brick: ['#d9b3a2', '#b98f80', '#efe2d8'], steel: ['#8b9faa', '#b9cbd6', '#6d818c'] }; for (const m in CRUMB) CRUMB[m] = CRUMB[m].map(lin);
function crumble(p, mat, n, v, sp = 5) { while (n--) { const k = K[ki = (ki + 1) % CN]; k.on = true; k.x = p.x + rnd(-1, 1); k.y = p.y + rnd(-.8, .8); k.z = p.z + rnd(-1, 1); k.vx = (v?.x || 0) * .7 + rnd(-sp, sp); k.vy = (v?.y || 0) * .5 + rnd(0, sp); k.vz = (v?.z || 0) * .7 + rnd(-sp, sp); const s = rnd(.16, .48); k.sx = s * (mat === 'wood' ? rnd(1.6, 3) : rnd(.8, 1.4)); k.sy = s * (mat === 'wood' ? .5 : rnd(.6, 1)); k.sz = s; k.a = rnd(0, 6); k.c = CRUMB[mat][Math.random() * 3 | 0]; k.float = mat === 'wood'; } }
const co = {}, cw = {};
function drawCrumbs(W, dt, g) { let n = 0; const st = tank.storm;
  for (const k of K) { if (!k.on) continue; const f = k.x < X1 ? ground(k.x) + k.sy * .5 : -99; W.at(k.x, k.z, co); const wet = co.d > .06 && k.y < co.s + .1;
    if (dt) { if (wet) { const q = Math.min(1, dt * (k.float ? 5 : 3.2)); k.vx += (co.u * 1.05 - k.vx) * q; k.vz += (co.w - k.vz) * q; k.vy += ((k.float ? (co.s - .04 - k.y) * 6 : -1.6) - k.vy) * Math.min(1, dt * 6); k.a += k.vx * dt * .3; }
      else { if (st) { const w = tank.wind(k.x, k.z, Math.max(0, k.y - TOWN), cw), q = Math.min(1, dt * w.v * .035); if (w.v > 14) { k.vx += (w.x * .7 - k.vx) * q; k.vz += (w.z * .7 - k.vz) * q; if (k.y < 20) k.vy += w.v * .62 * dt * Math.random(); k.a += dt * 6; } } k.vy -= g * dt; if (k.y <= f + .02) { const q = Math.exp(-dt * 7); k.vx *= q; k.vz *= q; } else k.a += dt * 4; }
      k.x += k.vx * dt; k.y += k.vy * dt; k.z += k.vz * dt; if (k.y < f) { k.y = f; k.vy *= -.25; } if (k.x > X1 - 1.1 && k.x < X1 && k.y < TOWN + CURB) k.x = X1 - 1.1; if (k.x < X0 + .4) k.x = X0 + .4; if (Math.abs(k.z) > Z1 - .3) k.z = Math.sign(k.z) * (Z1 - .3); if (k.y < -11) { k.on = false; continue; } }
    Q.setFromAxisAngle(V.set(0, 1, 0), k.a); M4.compose(V.set(k.x, k.y, k.z), Q, S.set(k.sx, k.sy, k.sz)); crumbs.setMatrixAt(n, M4); crumbs.setColorAt(n++, k.c); }
  crumbs.count = n; crumbs.instanceMatrix.needsUpdate = true; crumbs.instanceColor.needsUpdate = true; }

/* meteors: the rock, its target ring, the shock ring and a scorch mark */
const rocks = [], rings = [], scars = [], glow = c => new T3.MeshBasicMaterial({ color: lin(c), transparent: true, opacity: .8, depthWrite: false, side: T3.DoubleSide });
function drawMeteors(dt) {
  tank.meteors.forEach((m, i) => { let r = rocks[i]; if (!r) { r = rocks[i] = { g: new T3.Group(), ring: new T3.Mesh(new T3.RingGeometry(.82, 1, 48).rotateX(-Math.PI / 2), glow('#ef4b3c')) }; const b = MAKE.boulder(); b.scale.setScalar(2.5); r.g.add(b, new T3.Mesh(ball(5.2), glow('#ff7a1a')), new T3.Mesh(ball(4.7), glow('#ffdd1f'))); r.g.children[1].material.opacity = .35; r.g.children[2].material.opacity = .4; scene.add(r.g, r.ring); }
    r.g.visible = r.ring.visible = true; r.g.position.set(m.px, m.py, m.pz); r.g.children[0].rotation.x += dt * 7; r.ring.position.set(m.x, Math.max(m.y, 0) + .3, m.z); r.ring.scale.setScalar(13 - 6 * m.t / m.T); if (dt) puff(m.px, m.py, m.pz, 5, 4, cFire[Math.random() * 2 | 0], 1.7, .6, .75); });
  for (let i = tank.meteors.length; i < rocks.length; i++) rocks[i].g.visible = rocks[i].ring.visible = false;
  tank.shocks.forEach((s, i) => { let r = rings[i]; if (!r) { r = rings[i] = new T3.Mesh(new T3.TorusGeometry(1, .035, 8, 64).rotateX(Math.PI / 2), glow('#ffffff')); scene.add(r); } r.visible = true; r.position.set(s.x, 1.8, s.z); r.scale.set(s.r + .1, 14, s.r + .1); r.material.opacity = .75 * Math.max(0, 1 - s.r / 62); });
  for (let i = tank.shocks.length; i < rings.length; i++) rings[i].visible = false;
  flash *= Math.exp(-dt * 5); flashL.intensity = flash * 1.1; for (const t of tank.things) if (t.hot && dt) { if (tank.time - t.born > 4) t.hot = false; else if (Math.random() < .5) { const p = t.body.translation(); puff(p.x, p.y, p.z, 1, 2, cFire[Math.random() * 2 | 0], .8, 1, .6); } }
}
/* hurricane: a turning spiral of cloud with a hole for the eye, slanting rain, and a dark sky */
const RN = touch ? 450 : 1000, rpos = new Float32Array(RN * 6), rain = new T3.LineSegments(new T3.BufferGeometry(), new T3.LineBasicMaterial({ color: '#e6f4ff', transparent: true, opacity: 0, depthWrite: false })), drops = Array.from({ length: RN }, () => ({ x: rnd(X0, X1), y: rnd(0, 34), z: rnd(Z0, Z1) }));
rain.geometry.setAttribute('position', new T3.BufferAttribute(rpos, 3).setUsage(T3.DynamicDrawUsage)); rain.frustumCulled = false; rain.renderOrder = 6; rain.visible = false; scene.add(rain);
const swirl = (() => { const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.translate(N / 2, N / 2);
  for (let arm = 0; arm < 5; arm++) for (let i = 0; i < 190; i++) { const u = i / 190, r = 30 + u * 215, a = arm * 1.2566 + Math.log(r / 30) * 2.5, s = (10 + 24 * u) * rnd(.7, 1.3), px = Math.cos(a) * r + rnd(-7, 7), py = Math.sin(a) * r + rnd(-7, 7), g = x.createRadialGradient(px, py, 0, px, py, s), A = .2 * (1 - u * .8); g.addColorStop(0, `rgba(255,255,255,${A})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(px - s, py - s, 2 * s, 2 * s); }
  x.globalCompositeOperation = 'destination-out'; const g = x.createRadialGradient(0, 0, 14, 0, 0, 40); g.addColorStop(0, '#000'); g.addColorStop(.55, 'rgba(0,0,0,.9)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 40, 0, 7); x.fill();
  x.globalCompositeOperation = 'destination-in'; const e = x.createRadialGradient(0, 0, 130, 0, 0, N / 2); e.addColorStop(0, '#000'); e.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = e; x.fillRect(-N / 2, -N / 2, N, N);
  const t = new T3.CanvasTexture(c), G = new T3.Group(); for (const [y, s, o] of [[30, 205, .5], [36, 240, .38]]) { const m = new T3.Mesh(new T3.PlaneGeometry(s, s).rotateX(-Math.PI / 2), new T3.MeshBasicMaterial({ map: t, color: '#eef3f6', transparent: true, opacity: 0, depthWrite: false, side: T3.DoubleSide })); m.position.y = y; m.o = o; m.renderOrder = 7; G.add(m); } G.visible = false; scene.add(G); return G; })();
const eyeRing = new T3.Mesh(new T3.RingGeometry(.9, 1, 56).rotateX(-Math.PI / 2), glow('#ffdd1f')); eyeRing.visible = false; eyeRing.renderOrder = 3; scene.add(eyeRing);
const tableC = scene.getObjectByName('table').material.color, tableDay = tableC.clone(), tableDark = lin('#56616b'), skyDark = new T3.Color('#46535f'), skyNow = new T3.Color(), EYE = 9; let gloom = 0, bolt = 5, windNow = 0;
function drawStorm(dt) {
  const s = tank.storm, k = s ? s.k : 0; gloom += (k - gloom) * Math.min(1, dt * 1.6); if (gloom < .004) gloom = 0;
  skyNow.set(SKY[world]).lerp(skyDark, gloom * .9); scene.background.copy(skyNow); tableC.copy(tableDay).lerp(tableDark, gloom * .85); hemi.intensity = .62 - gloom * .2; sun.intensity = .72 - gloom * .42;
  const on = gloom > 0; rain.visible = swirl.visible = on; eyeRing.visible = !!s && k > .3; windNow = s ? tank.wind(camT.x, camT.z, 4, cw).v : 0; if (!on) return;
  if (s) { swirl.position.set(s.x, 0, s.z); eyeRing.position.set(s.x, 1.35, s.z); eyeRing.scale.setScalar(EYE); eyeRing.material.opacity = .8 * k; }
  swirl.children.forEach((m, i) => { m.rotation.y += dt * (i ? .55 : .8); m.material.opacity = m.o * gloom; });
  rain.material.opacity = .5 * gloom; let n = 0;
  for (const p of drops) { const w = tank.wind(p.x, p.z, 8, cw), calm = s && Math.hypot(p.x - s.x, p.z - s.z) < EYE + 2; p.x += w.x * .55 * dt; p.z += w.z * .55 * dt; p.y -= 30 * dt; if (p.y < 0 || p.x < X0 || p.x > X1 || p.z < Z0 || p.z > Z1) { p.x = rnd(X0, X1); p.z = rnd(Z0, Z1); p.y = rnd(18, 36); } if (calm) continue;
    const q = n++ * 6, L = .05; rpos[q] = p.x; rpos[q + 1] = p.y; rpos[q + 2] = p.z; rpos[q + 3] = p.x - w.x * L; rpos[q + 4] = p.y + 30 * L; rpos[q + 5] = p.z - w.z * L; }
  rain.geometry.setDrawRange(0, n * 2); rain.geometry.attributes.position.needsUpdate = true;
  /* far-off lightning: soft, and never quick flickers */
  if (s && s.cat > 1 && dt && (bolt -= dt) <= 0) { bolt = rnd(5, 10); flash = Math.max(flash, .45); noise('thunder', .6, 190, 2.2, 'lowpass', 1); }
}
const camT = { x: 25, z: 0 };
let flash = 0; const flashL = new T3.AmbientLight('#ffe0a0', 0); scene.add(flashL);
const scarT = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(40,24,16,.95)'); g.addColorStop(.55, 'rgba(60,40,28,.75)'); g.addColorStop(1, 'rgba(60,40,28,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T3.CanvasTexture(c); })();
function scar(x, z) { const m = new T3.Mesh(new T3.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T3.MeshBasicMaterial({ map: scarT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })), w = Math.min(20, 2 * Math.min(x - 2, X1 - 1 - x, Z1 - Math.abs(z))); if (w < 3) return; m.position.set(x, 1.07, z); m.scale.setScalar(w); m.renderOrder = 1; scene.add(m); scars.push(m); if (scars.length > 6) scene.remove(scars.shift()); }

let shoreMax = 0, flowMax = 0;
function spray(W, dt) {
  let e = 0; for (let n = 0; n < 300; n++) { const i = 2 + Math.random() * (NX - 4) | 0, j = Math.random() * NZ | 0, k = i + j * NX, d = W.h[k]; if (d < .15) continue; const v = W.u[i + j * (NX + 1)], sp = Math.abs(v), gx = W.b[k - 1] + W.h[k - 1] - W.b[k + 1] - W.h[k + 1], hit = W.cover[k + 1] > .9 || W.cover[k - 1] > .9; e += d * sp * sp;
    if (hit && sp > 1.5 && Math.random() < .5) puff(X0 + i + .5, W.b[k] + d, Z0 + j + .5, 2, 2 + sp * .7, cSpray, .4, 1.7, 1.1); else if (gx > 1.1 && sp > 3 && Math.random() < .4) { puff(X0 + i + 1.5, W.b[k] + d, Z0 + j + .5, 1, 2 + sp * .3, cSpray, .4, 1, .8); } }
  spray.e = (spray.e || 0) * .9 + e / 300 * .1;
}

/* ---------------------------------------------------------------- sound, all made on the spot */
const snd = { on: store.get('sound', true), last: {} };
function audio() { if (snd.ac) { if (snd.ac.state === 'suspended') snd.ac.resume(); return; } try { const A = snd.ac = new (window.AudioContext || window.webkitAudioContext)(), m = snd.out = A.createGain(), c = A.createDynamicsCompressor(); m.gain.value = snd.on ? .8 : 0; m.connect(c); c.connect(A.destination);
  const b = snd.buf = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (f, type) => { const s = A.createBufferSource(), l = A.createBiquadFilter(), g = A.createGain(); s.buffer = b; s.loop = true; l.type = type; l.frequency.value = f; g.gain.value = 0; s.connect(l); l.connect(g); g.connect(m); s.start(); return { g, l }; }; snd.roar = loop(300, 'lowpass'); snd.hiss = loop(2600, 'bandpass'); snd.wind = loop(420, 'bandpass');
  const o = A.createOscillator(), g = A.createGain(), l = A.createBiquadFilter(); o.type = 'sawtooth'; l.type = 'lowpass'; l.frequency.value = 420; g.gain.value = 0; o.connect(l); l.connect(g); g.connect(m); o.start(); snd.eng = { o, g }; } catch (e) {} }
function noise(k, vol, freq, len, type = 'lowpass', gap = .045) { const A = snd.ac; if (!A || !snd.on) return; const t = A.currentTime; if (t - (snd.last[k] || 0) < gap) return; snd.last[k] = t; const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); s.buffer = snd.buf; s.playbackRate.value = rnd(.8, 1.2) * (slow ? .55 : 1); f.type = type; f.frequency.setValueAtTime(freq * rnd(.8, 1.2), t); f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * .25), t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f); f.connect(g); g.connect(snd.out); s.start(t, Math.random()); s.stop(t + len); }
function tone(f, len = .15, vol = .2, type = 'triangle', to = f, at = 0) { const A = snd.ac; if (!A || !snd.on) return; const t = A.currentTime + at, o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g); g.connect(snd.out); o.start(t); o.stop(t + len); }
const cheer = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .22, .22, 'triangle', f, i * .09));

/* ---------------------------------------------------------------- game state */
let chase = -Math.PI / 2, tank, tool = 'grab', item = 'block', paint = 0, mat = 'brick', turn = 0, slow = false, world = 'earth', nerd = store.get('nerd', false), shake = 0, punch = 0, hue = 0, layout, hold = null, charge = -1, run = null, prev = null, busy = 0, booted = false;
const SKY = { earth: '#ffc92e', moon: '#5d6b8f', jupiter: '#f0894a' };
const SCENES = {
  Town: [['needle', 'wood', 8, -14, 0, 2], ['tower', 'brick', 8, 5, 0, 0], ['house', 'wood', 8, 14, 0, 1], ['house', 'brick', 19, -13, 0, 3], ['wide', 'brick', 19, 8, 1, 1], ['tower', 'steel', 30, 4, 0, 4], ['house', 'brick', 30, -14, 0, 5],
    ['house', 'brick', 8, 25, 0, 4], ['house', 'wood', 30, 18, 0, 3], ['shop', 'brick', 44, -16, 0, 1], ['needle', 'steel', 51, 3, 0, 2], ['house', 'wood', 43, 6, 0, 5], ['tower', 'brick', 48, 18, 0, 0]],
  Skyline: [['needle', 'wood', 7, -16, 0, 0], ['needle', 'brick', 7, -8, 0, 1], ['needle', 'steel', 7, 0, 0, 2], ['tower', 'wood', 8, 12, 0, 3], ['tower', 'brick', 19, -13, 0, 4], ['tower', 'steel', 19, 4, 0, 5], ['tower', 'brick', 31, 14, 0, 0], ['sky', 'steel', 46, -16, 0, 1], ['needle', 'brick', 43, 8, 0, 3], ['tower', 'wood', 50, 18, 0, 2]],
  'Sea walls': [['wall', 'steel', 5, -13, 0, 1], ['wall', 'brick', 5, 0, 0, 0], ['wall', 'wood', 5, 13, 0, 2], ['house', 'wood', 11, -13, 0, 0], ['house', 'wood', 11, 0, 0, 1], ['house', 'wood', 11, 13, 0, 3]],
  'Empty beach': []
};
const OLD_TOWN = '[["needle","wood",8,-14,0,2],["tower","brick",8,5,0,0],["house","wood",8,14,0,1],["house","brick",18.8,-13,0,3],["wide","brick",19,8,1,1],["tower","steel",30,4,0,4],["house","brick",30,-14,0,5]]';
const ITEMS = { block: 'Block', window: 'Window block', slab: 'Flat slab', small: 'Mini block', house: 'House', tower: 'Tower', needle: 'Skinny tower', wide: 'Wide block', wall: 'Sea wall', arch: 'Arch', duck: 'Giant duck', beach: 'Beach ball', car: 'Car', piano: 'Piano', boulder: 'Boulder' };
const DARES = [
  ['wipe', 'One-wave wipeout', 'Flatten 4 buildings with a single wave.'],
  ['small', 'Little wave, big fall', 'Knock down a building with a wave under half power.'],
  ['stand', 'Not today, ocean', 'Send a MEGA wave and keep 3 buildings standing.'],
  ['surf', 'Surf truck', 'Let a wave carry the truck 12 metres. No gas!'],
  ['moon', 'Moon throw', 'Get anything 25 metres high on the Moon.'],
  ['pull', 'Careful fingers', 'Pull 4 blocks out of one building without it falling.'],
  ['duck', 'Duck on tour', 'Float the giant duck right over the back of the tank.'],
  ['mason', 'Master builder', 'Build something from 8 or more single blocks that survives a full-power wave.'],
  ['meteor', 'Lights out', 'Flatten 6 or more buildings with one meteor.'],
  ['eye', 'Eye of the storm', 'Park the truck in the calm eye of a Category 3 or stronger hurricane.'],
  ['cat5', 'Hurricane proof', 'Build something from 8 or more single blocks that survives a Category 5.']
];
const done = new Set(store.get('dares', [])), sum = (k, n = 1) => { const s = store.get('sum', {}); s[k] = (s[k] || 0) + n; store.set('sum', s); };
let lastSnap = 0, sayT = 0; function say(a, b = '', ms = 3600) { const e = $('say'); e.textContent = ''; const h = document.createElement('b'); h.textContent = a; e.append(h); if (b) { const s = document.createElement('span'); s.textContent = b; e.append(s); } e.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => e.classList.remove('on'), ms); }
function win(id, wait = .1) { if (done.has(id)) return; done.add(id); store.set('dares', [...done]); sum('tidal'); $('dcount').textContent = done.size + '/' + DARES.length; const d = DARES.find(d => d[0] === id); queue.push([() => { say('Dare done: ' + d[1] + '!', done.size === DARES.length ? 'That is all of them. Legend.' : ''); cheer(); }, wait]); }
const queue = [];
const refs = new Map(); /* what each line of the layout turned into, for undo */
function put(a) { if (BITS[a[0]]) { const b = tank.addBlock(a[0], a[1], a[2], a[4], a[3], a[5]); if (b) refs.set(a, [b]); return b; } const G = tank.build(a[0], a[1], a[2], a[3], a[4], a[5]); G.site.pulled = 0; refs.set(a, [...G.blocks]); return G; }
function undo() { const a = layout.pop(); if (!a) { say('Nothing to undo', '', 1200); return; } const l = refs.get(a); refs.delete(a); if (l) { for (const b of l) if (BITS[a[0]]) b.site.n--; tank.erase(l); } store.set('layout', layout); tone(400, .12, .2, 'triangle', 200); }
function rebuild(l) { if (l) { layout = l.map(a => [...a]); store.set('layout', layout); } endRun(); hold = null; const tr = !!tank.truck; for (const t of tank.things) if (t.mesh) scene.remove(t.mesh); tank.clear(); foam.fill(0); refs.clear(); for (const k of K) k.on = false; for (const s of scars.splice(0)) scene.remove(s); boom = null; blown = null; stormBar(); layout.forEach(put); if (tr || tool === 'truck') tank.addTruck(35, -5.6); shoreMax = flowMax = 0; prev = l ? null : prev; }
function endRun() { run = null; $('call').hidden = true; }

/* ---- hurricane mode */
let blown = null;
const FACTS = ['A real Category 1 has winds of 119 km/h or more.', 'Wind twice as fast pushes 4 times as hard.', 'The wind is strongest in the ring right around the eye.', 'The storm pushes the sea onto land. That is called storm surge.', 'A real Category 5 has winds over 250 km/h.'];
function stormBar() { const s = tank?.storm; $('storm').classList.toggle('on', !!s || !$('cats').hidden); document.querySelectorAll('#cats [data-c]').forEach(b => b.classList.toggle('on', !!s && !s.cut && +b.dataset.c === s.cat)); $('calm').hidden = !s || !!s.cut; }
function startStorm(c) { audio(); tank.hurricane(c); endRun(); blown = { up: standing(), cat: c, seen: false }; sum('storms'); bolt = 7; stormBar(); say('Category ' + c + ' hurricane!', 'Winds up to ' + STORMS[c].kmh + ' km/h. Watch for the eye.', 3600); noise('gust', .7, 500, 2.4, 'bandpass'); }
function stormTick(dt) { const s = tank.storm; if (!s) return; shake = Math.max(shake, Math.max(0, windNow - 30) * .0042);
  if (blown && !blown.seen && !s.cut && Math.hypot(25 - s.x, s.z) < EYE + 2) { blown.seen = true; say('The eye!', 'It goes calm. Then the wind comes back the other way.', 4200); }
  const t = tank.truck; if (t && tool === 'truck' && s.cat > 2 && s.k > .9) { const p = t.body.translation(); if (Math.hypot(p.x - s.x, p.z - s.z) < EYE && p.y > 0) win('eye'); } }

function hookUp() {
  tank.on.stormEnd = s => { stormBar(); const b = blown; blown = null; if (!b || s.cut) return; const ok = new Set(standing()), left = b.up.filter(q => ok.has(q)), n = b.up.length - left.length; if (s.cat === 5 && left.some(q => q.plan === 'blocks' && q.n >= 8)) win('cat5', 4.6); if (b.up.length) say(n === b.up.length ? 'Nothing left standing!' : n ? `${n} down, ${left.length} standing` : 'Everything held!', FACTS[s.cat - 1], 5200); };
  tank.on.crumble = (p, m, v) => { crumble(p, m, touch ? 3 : 6, v); noise('crumb', .3, m === 'wood' ? 1900 : 1100, .2); };
  tank.on.impact = (m, wet) => { shake = 3.2; flash = 1; punch = .14; sum('meteors'); noise('boom1', 1, 300, 2.6, 'lowpass', 0); noise('boom2', .9, 1400, .9, 'lowpass', 0); tone(70, 1.6, .7, 'sine', 24); try { navigator.vibrate?.([80, 40, 160]); } catch (e) {} puff(m.x, m.y + 2, m.z, 60, 24, wet ? cSpray : cFire[0], 1.5, 1.2, 1.5); puff(m.x, m.y + 2, m.z, 50, 17, wet ? cSpray : cFire[1], 1.9, 1.3, 1.6); if (!wet) { puff(m.x, m.y + 1, m.z, 50, 20, cDust.brick, 1.6, .6, 2); scar(m.x, m.z); } };
  tank.on.snap = (p, n, how, m) => { if (how === 'undo') return; if (how !== 'grab') crumble(p, m, Math.min(touch ? 5 : 10, 2 + n), null, how === 'meteor' ? 11 : 5); lastSnap = tank.time; puff(p.x, p.y, p.z, Math.min(14, 4 + n * 2), how === 'water' ? 4 : 7, cDust[m], .45, .9, .9); noise('snap' + m, Math.min(.9, .3 + n * .08), m === 'steel' ? 2600 : m === 'wood' ? 1500 : 800, m === 'steel' ? .5 : .32, m === 'steel' ? 'bandpass' : 'lowpass'); if (m === 'steel') tone(rnd(180, 320), .5, .08, 'square', 120); if (how !== 'grab') shake = Math.min(1.4, shake + .12 + n * .05); };
  tank.on.topple = G => { lastSnap = tank.time; noise('top', .7, 260, 1.1, 'lowpass', .2); shake = Math.min(1.4, shake + .3); };
  tank.on.hit = (t, sp, n) => { shake = Math.min(1.8, shake + .25 + n * .12); if (n > 2) { punch = .09; try { navigator.vibrate?.(30); } catch (e) {} } noise('hit', .95, 420, .6); tone(90, .35, .5, 'sine', 38); };
  tank.on.thud = (b, F) => { if (Math.random() < .35) { noise('thud', clamp(F / 9000, .08, .55), b.mat === 'steel' ? 1500 : b.mat === 'wood' ? 900 : 420, .22); if (F > 2500) { const p = tank.where(b, {}); puff(p.x, p.y - 1, p.z, 3, 3, cDust[b.mat], .4, .5, .7); } } };
}

/* ---- waves: hold to pull the sea back, let go to send it */
function label() { const i = W.firstElementChild, c = Math.max(0, charge), big = c > 1; i.style.height = Math.min(1, big ? c - 1 : c) * 100 + '%'; i.style.background = big ? '#7a3fd0' : ''; W.style.background = big ? 'var(--red)' : ''; W.lastElementChild.innerHTML = charge < 0 ? 'WAVE<small>hold = MEGA</small>' : c >= 2 ? 'MEGA!<small>let go!</small>' : big ? 'MEGA<small>keep holding</small>' : c > .85 ? 'BIG<small>keep holding</small>' : 'WAVE<small>let go to send</small>'; }
function press() { audio(); if (busy > 0 || charge >= 0) return; charge = 0; }
/* a pile of hand-placed blocks counts as a building once it has 6 */
const standing = () => tank.sites().filter(s => s.frac > .5 && (s.site.plan !== 'blocks' || s.site.n >= 6)).map(s => s.site);
function release() { if (charge < 0) return; const p = clamp(charge, .04, 2); charge = -1; label(); sum('waves'); tank.water.launch(p, tank.g); busy = 5 * Math.sqrt(9.81 / tank.g); if (p > 1.5) say('MEGA WAVE!', '', 1500); shoreMax = flowMax = 0; tank.peak = 0; noise('launch', .5, 500, 1.2);
  const up = standing(); run = { p, up, t: 0, guess: null, calm: 0, truck: tank.truck ? { x: tank.truck.body.translation().x, clean: true } : null }; if (up.length) $('call').hidden = false; else run.quiet = true; }
function settle(dt) {
  if (!run) return; run.t += dt; const k = Math.sqrt(9.81 / tank.g); if (run.truck && tank.truck) { if (tank.truck.gas) run.truck.clean = false; if (run.truck.clean && tank.truck.wet && Math.abs(tank.truck.body.translation().x - run.truck.x) > 12) win('surf'); }
  if (run.t > 4.2 * k) $('call').hidden = true;
  if (run.t < 11 * k || (tank.time - lastSnap < 1.5 && run.t < 16 * k)) return;
  const r = run; endRun(); if (r.quiet) return; const st = new Map(tank.sites().map(s => [s.site, s.frac])), alive = r.up.filter(s => (st.get(s) || 0) > .5), fell = r.up.filter(s => !alive.includes(s)), out = !fell.length ? 0 : alive.length ? 1 : 2;
  if (fell.length >= 4) win('wipe', 4.4); if (fell.length && r.p < .5) win('small', 4.4); if (r.p > 1.5 && alive.length >= 3) win('stand', 4.4); if (r.p > .95 && alive.some(s => s.plan === 'blocks' && s.n >= 8)) win('mason', 4.4);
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
const view = { yaw: .62, pitch: .5, dist: 98, x: 16, y: 2, z: 0, fov: 50 }, ptr = new Map(), ray = new T3.Raycaster(), nd = new T3.Vector2(), plane = new T3.Plane(), hitV = new T3.Vector3(); let pinch = 0;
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
let boom = null;
function drop(e) {
  if (tank.meteors.length > 2) return; const r = aim(e), h = pick(e); plane.set(new T3.Vector3(0, 1, 0), -TOWN); const p = h ? h.p : r.intersectPlane(plane, hitV); if (!p || Math.abs(p.z) > Z1 + 8 || p.x < X0 - 8 || p.x > X1 + 8) return;
  const x = clamp(p.x, X0 + 4, X1 - 4), z = clamp(p.z, Z0 + 4, Z1 - 4); if (!boom) boom = { up: standing(), t: 0 }; else boom.t = 0; tank.meteor(x, z); noise('fall', .5, 2600, 1.3, 'bandpass'); tone(900, 1.25, .16, 'sawtooth', 110);
}
function settleBoom(dt) { if (!boom) return; boom.t += dt; if (boom.t < 6 * Math.min(1.6, Math.sqrt(9.81 / tank.g))) return; const b = boom; boom = null; if (!b.up.length) return; const s = new Set(standing()), n = b.up.filter(q => !s.has(q)).length; if (n >= 6) win('meteor', 3.6); say(n === b.up.length ? 'City flattened!' : n ? `${n} of ${b.up.length} flattened` : 'Everyone is fine!', n === b.up.length ? 'Tap Rebuild to put it all back.' : 'The shock wave gets weaker the further it travels.', 3800); }

/* ---- single blocks: tap the ground, or any side of something standing, and it clicks into line */
const line = (v, o, h, s) => o - h + s + Math.round((v - (o - h + s)) / (2 * s)) * 2 * s, on = (v, o, h, s) => s >= h ? (v < o || s === h ? o - h + s : o + h - s) : clamp(line(v, o, h, s), o - h + s, o + h - s);
function spot(e) {
  const r = aim(e), h = tank.world.castRayAndGetNormal(new R.Ray(r.origin, r.direction), 400, true, undefined, undefined, undefined, undefined, c => (c.collisionGroups() >>> 16) !== 2); if (!h) return null;
  const s = BITS[item], p = r.origin.clone().addScaledVector(r.direction, h.timeOfImpact), b = tank.byCol.get(h.collider.handle), o = {}, half = q => q.G.site.turn ? [q.s[2], q.s[1], q.s[0]] : q.s; let x, y, z;
  if (b && b.bonds && b.G.fixed) { tank.where(b, o); const w = half(b), n = h.normal, c = [o.x, o.y - TOWN, o.z], q = [p.x, p.y - TOWN, p.z], N = [n.x, n.y, n.z], a = [0, 1, 2].reduce((m, i) => Math.abs(N[i]) > Math.abs(N[m]) ? i : m, 0);
    [x, y, z] = c.map((v, i) => i === a ? v + Math.sign(N[i]) * (w[i] + s[i]) : on(q[i], v, w[i], s[i])); if (y - s[1] < -.01) return null; }
  else { if (p.x < 1.5 || p.x > X1) return null; let near = null, d = 6; for (const q of tank.blocks) if (q.G.fixed && q.foot) { tank.where(q, o); const k = Math.max(Math.abs(o.x - p.x), Math.abs(o.z - p.z)); if (k < d) { d = k; near = { x: o.x, z: o.z, w: half(q) }; } }
    y = s[1]; x = near ? line(p.x, near.x, near.w[0], s[0]) : line(p.x, 3, 1, s[0]); z = near ? line(p.z, near.z, near.w[2], s[2]) : line(p.z, 0, 1, s[2]); }
  if (x - s[0] < 1.9 || x + s[0] > X1 - .7 || Math.abs(z) + s[2] > Z1 + .1 || y + s[1] > 19) return null; return { x, y, z, s };
}
const ghost = new T3.Mesh(new T3.BoxGeometry(2, 2, 2), new T3.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .45, depthWrite: false })); ghost.visible = false; ghost.renderOrder = 4; scene.add(ghost);
function hint(e) { const q = tool === 'build' && BITS[item] && e.pointerType === 'mouse' && !ptr.size && spot(e); ghost.visible = !!q; if (q) { ghost.position.set(q.x, q.y + TOWN, q.z); ghost.scale.set(q.s[0] * 1.02, q.s[1] * 1.02, q.s[2] * 1.02); } }
function lay(e) {
  const q = spot(e); if (!q) { tone(160, .15, .2, 'square', 110); say('Blocks go on the grass', 'Or tap the side or top of another block.', 1800); return; }
  if (solid() >= FULL) { say('The tank is full!', 'Smash or rebuild something first.'); return; }
  const a = [item, mat, q.x, q.z, q.y, paint], b = put(a); if (!b) { tone(160, .15, .2, 'square', 110); say('No room there', 'Tap an empty spot.', 1300); return; }
  layout.push(a); store.set('layout', layout); puff(q.x, q.y + TOWN - q.s[1], q.z, 5, 3, cDust[mat], .28, .4, .5); noise('place', .5, mat === 'steel' ? 1500 : 600, .12); tone(260 + q.y * 22, .09, .22, 'sine', 180); ghost.visible = false;
}
const FULL = 800, solid = () => { let n = 0; for (const b of tank.blocks) if (!b.bit) n++; return n; };
function place(e) {
  if (BITS[item]) return lay(e);
  const r = aim(e); plane.set(new T3.Vector3(0, 1, 0), -TOWN); if (!r.intersectPlane(plane, hitV)) return; const toy = !PLANS[item]; let x = hitV.x, z = hitV.z; if (x < X0 - 6 || x > X1 + 6) return;
  if (toy) { tank.add(item, clamp(x, X0 + 3, X1 - 3), Math.max(TOWN, 0) + 9, clamp(z, Z0 + 3, Z1 - 3)); tone(300, .12, .2, 'triangle', 200); if ([...tank.things].length > 26) { const o = [...tank.things].find(t => t.kind !== 'truck'); scene.remove(o.mesh); tank.remove(o); } return; }
  const ps = PLANS[item](), ex = Math.max(...ps.map(p => Math.abs(p.p[turn ? 2 : 0]) + p.s[turn ? 2 : 0])), ez = Math.max(...ps.map(p => Math.abs(p.p[turn ? 0 : 2]) + p.s[turn ? 0 : 2])); x = clamp(Math.round(x), 2 + ex, X1 - 1 - ex); z = clamp(Math.round(z), Z0 + ez, Z1 - ez);
  if (solid() + ps.length > FULL) { say('The tank is full!', 'Smash or rebuild something first.'); return; }
  const o = {}; for (const b of tank.blocks) if (b.G.fixed) { tank.where(b, o); if (Math.abs(o.x - x) < ex + .95 && Math.abs(o.z - z) < ez + .95) { tone(160, .15, .2, 'square', 110); say('No room there', 'Tap an empty spot.', 1300); return; } }
  for (const G of [...tank.groups]) if (!G.fixed) { const p = G.body.worldCom(); if (Math.abs(p.x - x) < ex + 1 && Math.abs(p.z - z) < ez + 1 && p.y < 20) tank.remove(G); }
  const a = [item, mat, x, z, turn, hue++ % HUES.length]; put(a); layout.push(a); store.set('layout', layout); puff(x, 2, z, 14, 6, cDust[mat], .4, .4, .6); noise('place', .5, 500, .2); tone(200, .1, .25, 'sine', 120);
}
canvas.addEventListener('pointerdown', e => { audio(); try { canvas.setPointerCapture(e.pointerId); } catch (x) {} ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() }); if (ptr.size === 1 && tool === 'grab' && grab(e)) ptr.get(e.pointerId).grab = true; if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); a.moved = b.moved = true; } });
canvas.addEventListener('pointerleave', () => ghost.visible = false);
canvas.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return hint(e); const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 9) p.moved = true;
  if (hold && hold.id === e.pointerId) { const r = aim(e), n = cam.getWorldDirection(new T3.Vector3()); plane.setFromNormalAndCoplanarPoint(n, hold.at); if (r.intersectPlane(plane, hitV)) { hold.at.copy(hitV); hold.at.y = Math.max(hold.at.y, ground(clamp(hold.at.x, X0, X1)) + .6); } return; }
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) view.dist = clamp(view.dist * pinch / d, 16, 165); pinch = d; view.yaw -= dx * .003; /* two fingers also slide the view along */ slide(dx / 2, dy / 2); return; }
  if (p.moved && e.buttons & 6) { slide(dx, dy); return; }
  if (p.moved) { view.yaw -= dx * .006; view.pitch = clamp(view.pitch + dy * .005, .06, 1.45); } });
function slide(dx, dy) { const k = view.dist * .0014, s = Math.sin(view.yaw), c = Math.cos(view.yaw); view.x = clamp(view.x - (dx * c + dy * s) * k, X0 + 10, X1 - 4); view.z = clamp(view.z + (dx * s - dy * c) * k, Z0 + 4, Z1 - 4); }
const up = e => { const p = ptr.get(e.pointerId); ptr.delete(e.pointerId); if (hold && hold.id === e.pointerId) hold = null; if (!p || p.moved || p.grab || e.type === 'pointercancel') return; if (e.button > 0) return; if (tool === 'cannon') shoot(e); else if (tool === 'meteor') drop(e); else if (tool === 'build') place(e); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => { e.preventDefault(); view.dist = clamp(view.dist * (1 + e.deltaY * .001), 16, 165); }, { passive: false });

/* ---------------------------------------------------------------- buttons */
const W = $('wave'); W.addEventListener('pointerdown', e => { try { W.setPointerCapture(e.pointerId); } catch (x) {} press(); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) W.addEventListener(t, release); W.addEventListener('contextmenu', e => e.preventDefault());
function setTool(t) { tool = t; ghost.visible = false; document.querySelectorAll('.tool').forEach(b => b.classList.toggle('on', b.dataset.t === t)); $('tray').hidden = t !== 'build'; $('drive').hidden = t !== 'truck'; if (t === 'truck' && tank && !tank.truck) { tank.addTruck(35, -5.6); chase = -Math.PI / 2; } keys.clear(); }
document.querySelectorAll('.tool').forEach(b => b.onclick = () => { audio(); setTool(b.dataset.t); tone(500, .06, .12); });
document.querySelectorAll('#call button').forEach(b => b.onclick = () => { if (run) run.guess = +b.dataset.g; $('call').hidden = true; tone(660, .1, .2); });
const chips = (id, o, get, set) => { $(id).innerHTML = Object.entries(o).map(([k, v]) => `<button class="chip" data-v="${k}">${v}</button>`).join(''); const f = () => $(id).querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === String(get()))); $(id).onclick = e => { const b = e.target.closest('button'); if (b) { set(b.dataset.v); f(); tone(500, .06, .12); } }; f(); };
chips('mats', { wood: 'Wood', brick: 'Brick', steel: 'Steel' }, () => mat, v => mat = v); chips('items', ITEMS, () => item, v => item = v);
{ const c = document.createElement('button'); c.className = 'chip'; const dot = document.createElement('i'); dot.style.cssText = 'width:24px;height:24px;border-radius:50%;border:3px solid var(--line)'; const f = () => dot.style.background = HUES[paint][0]; f(); c.append(dot, 'Colour'); c.onclick = e => { e.stopPropagation(); paint = (paint + 1) % HUES.length; f(); tone(500, .06, .12); };
  const n = document.createElement('button'); n.className = 'chip'; n.textContent = 'Undo'; n.onclick = e => { e.stopPropagation(); audio(); undo(); }; $('mats').prepend(n); $('mats').append(c);
  const b = document.createElement('button'); b.className = 'chip'; b.textContent = 'Turn'; b.onclick = e => { e.stopPropagation(); turn ^= 1; b.classList.toggle('on', !!turn); }; $('mats').append(b); }
const WN2 = { earth: 'Earth', moon: 'Moon', jupiter: 'Jupiter' };
$('world').onclick = () => { audio(); const k = Object.keys(WORLDS); world = k[(k.indexOf(world) + 1) % 3]; tank.setGravity(WORLDS[world]); $('wname').textContent = WN2[world]; say(WN2[world] + ' gravity', world === 'moon' ? 'Things weigh 6 times less. Waves crawl.' : world === 'jupiter' ? 'Everything weighs 2.5 times more. Even the water.' : 'Back to normal.', 2600); tone(world === 'jupiter' ? 140 : 440, .3, .25, 'sine', world === 'moon' ? 880 : 200); };
const setSlow = v => { slow = v; $('slow').classList.toggle('on', v); }; $('slow').onclick = () => { audio(); setSlow(!slow); tone(slow ? 500 : 250, .25, .2, 'sine', slow ? 250 : 500); };
$('storm').onclick = () => { audio(); $('cats').hidden = !$('cats').hidden; stormBar(); tone(500, .06, .12); };
$('cats').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'calm') { tank.calm(); stormBar(); say('Calming down', '', 1600); tone(500, .3, .2, 'sine', 250); } else startStorm(+b.dataset.c); };
$('again').onclick = () => { audio(); rebuild(); tone(300, .15, .2, 'triangle', 600); };
const sheet = $('sheet'), box = sheet.firstElementChild; sheet.onclick = e => { if (e.target === sheet || e.target.closest('[data-x]')) sheet.hidden = true; };
$('menu').onclick = () => { audio(); box.innerHTML = `<h2>What-If Lab</h2><div class="grid">${Object.keys(SCENES).map(s => `<button class="chip" data-s="${s}">${s}</button>`).join('')}</div><div class="grid"><button class="chip ${nerd ? 'on' : ''}" data-o="nerd">Nerd Mode ${nerd ? 'on' : 'off'}</button><button class="chip ${snd.on ? 'on' : ''}" data-o="snd">Sound ${snd.on ? 'on' : 'off'}</button><button class="chip" data-o="fudge">What we fudged</button><button class="chip" data-o="labs">Switch labs</button></div><p style="margin:0;font-weight:700">Drag empty space to look around, pinch or scroll to zoom. Slide with two fingers or the right mouse button to move over town. Keys: W A S D drive, Shift boost, R flip, Space wave.</p><button class="chip" data-x style="margin-top:12px">Back to it</button>`; sheet.hidden = false;
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.s) { rebuild(SCENES[b.dataset.s]); sheet.hidden = true; } if (b.dataset.o === 'labs') window.labs(); if (b.dataset.o === 'nerd') { nerd = !nerd; store.set('nerd', nerd); $('nerd').hidden = !nerd; $('menu').onclick(); } if (b.dataset.o === 'snd') { snd.on = !snd.on; store.set('sound', snd.on); if (snd.out) snd.out.gain.value = snd.on ? .8 : 0; $('menu').onclick(); }
    if (b.dataset.o === 'fudge') box.innerHTML = `<h2>What we fudged</h2><p>Every scientist's model leaves things out. Ours too.</p><p>A real tsunami is many kilometres long. This one is squeezed to fit a tank.</p><p>After a wave, we tip the land a little so the sea can drag the wreckage back out. Real towns by the sea often do slope that way.</p><p>Real hurricanes are hundreds of kilometres wide and last for days. Ours is tiny and quick, and its wind pushes about 10 times harder than real air so toy blocks feel it.</p><p>A real meteor this size would dig a deep crater. Our ground only gets scorched.</p><p>The water cannot curl over like a surfing wave. The white spray is just for looks.</p><p>Real buildings bend and crack. Ours are blocks held by joints that snap.</p><p>The Moon has no sea. We poured one in.</p><button class="chip" data-x>Got it</button>`; }; };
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
let last = 0, acc = 0, fps = 60, cut = 0, bad = 0, nt = 0, wt = 0, clock = 0;
function sense() { const o = {}, W = tank.water; let d = 0, v = 0; for (let z = Z0 + 2; z < Z1; z += 4) { W.at(4, z, o); d = Math.max(d, o.d); v = Math.max(v, Math.hypot(o.u, o.w) * (o.d > .2)); } shoreMax = Math.max(shoreMax, d); flowMax = Math.max(flowMax, v); }
function tickSim(h) { driveIn(); carry(h); const ducks = [...tank.things]; tank.step(h); for (const t of ducks) if (!tank.things.has(t)) { scene.remove(t.mesh); if (t.kind === 'duck' && t.wasWet) win('duck'); } else if (t.kind === 'duck' && t.wet) t.wasWet = true;
  if (world === 'moon') for (const t of tank.things) if (t.body.translation().y > 25 && t.born < tank.time - .2) win('moon'); if (world === 'moon') for (const G of tank.groups) if (!G.fixed && G.body.worldCom().y > 25) win('moon'); sense(); settle(h); settleBoom(h); stormTick(h); }
function frame(now) {
  requestAnimationFrame(frame); const raw = Math.min(.1, (now - last) / 1000 || .016); last = now; step(raw, true);
  fps += (1 / raw - fps) * .05; if (document.visibilityState === 'visible') { bad = fps < 38 ? bad + raw : 0; if (bad > 2.5 && cut < 4) { cut++; bad = 0; if (cut === 1) { ratio = Math.min(ratio, 1.25); size(); } if (cut === 2) { sun.shadow.mapSize.setScalar(512); sun.shadow.map?.dispose(); sun.shadow.map = null; partK = .5; tank.maxBits = 110; } if (cut === 3) { ratio = 1; size(); } if (cut === 4) sun.castShadow = false; } }
}
function step(raw, draw) {
  if (!sheet.hidden) raw = 0; clock += raw; const rate = (slow ? .22 : 1) * (punch > 0 ? .25 : 1); punch -= raw;
  if (charge >= 0) { charge = Math.min(2, charge + raw / 1.9); tank.water.pull = Math.min(3.4, charge * 2.4); label(); if (charge > 1) shake = Math.max(shake, (charge - 1) * .35); if (snd.ac) tone(110 + charge * 260, .06, .05, 'sine'); }
  if (busy > 0) busy -= raw * rate; W.classList.toggle('busy', busy > 0);
  for (let i = queue.length - 1; i >= 0; i--) if ((queue[i][1] -= raw) <= 0) queue.splice(i, 1)[0][0]();
  /* the physics always moves in the same size of step; slow motion just takes smaller ones */
  acc += raw; let n = 0; while (acc >= 1 / 60 && n < 3) { tickSim(rate / 60); acc -= 1 / 60; n++; } if (n === 3) acc = 0;
  if (raw) spray(tank.water, raw); if (tank.truck?.boost && tank.truck.f) { const p = tank.truck.body.translation(), f = tank.truck.f; puff(p.x - f.x * 3, p.y + .3, p.z - f.z * 3, 2, 2, cFire[Math.random() * 2 | 0], .32, .6, .28); }
  if (snd.ac) { const t = snd.ac.currentTime, e = clamp((spray.e || 0) / 45, 0, 1); snd.roar.g.gain.setTargetAtTime(e * .75, t, .12); snd.roar.l.frequency.setTargetAtTime((slow ? 130 : 240) + e * 500, t, .1); snd.hiss.g.gain.setTargetAtTime(e * .14 + gloom * .03, t, .15); const wv = raw ? clamp(windNow / 75, 0, 1) : 0; snd.wind.g.gain.setTargetAtTime(wv * .95, t, .2); snd.wind.l.frequency.setTargetAtTime((slow ? 200 : 300) + wv * 520, t, .25); const k = tank.truck && tool === 'truck' && raw ? 1 : 0, sp = Math.abs(tank.truck?.sp || 0); snd.eng.g.gain.setTargetAtTime(k * (.05 + .07 * Math.abs(tank.truck?.gas || 0)), t, .08); snd.eng.o.frequency.setTargetAtTime((46 + sp * 4.5 % 70 + sp * 1.6) * (slow ? .6 : 1), t, .06); }
  if (!draw) return; drawWater(tank.water, clock, raw * rate); drawBlocks(tank); drawThings(tank); drawMeteors(raw * rate); drawStorm(raw * rate); drawCrumbs(tank.water, raw * rate, tank.g); drawParts(raw * rate, tank.g); camera(raw || .001); gl.render(scene, cam);
  if (tool === 'truck' && tank.truck) { const p = tank.truck.body.translation(); camT.x = p.x; camT.z = p.z; } else { camT.x = Math.max(8, view.x + 6); camT.z = view.z; }
  if (tank.storm && (wt -= raw) <= 0) { wt = .25; $('gauge').textContent = Math.round(windNow * 3.6) + ' km/h'; } $('gauge').hidden = !tank.storm;
  if (nerd && (nt -= raw) <= 0) { nt = .15; const k = Math.round(tank.peak); $('nerd').innerHTML = [['Water in town', shoreMax.toFixed(1) + ' m deep'], ['Top speed', Math.round(flowMax * 3.6) + ' km/h'], ['Hardest push', k.toLocaleString() + ' kN'], ['That is about', Math.round(k / 59) + ' elephants'], ['Gravity', tank.g.toFixed(1) + ' m/s²'], ['Loose pieces', [...tank.groups].filter(g => !g.fixed).length], ['Frames', Math.round(fps) + ' a second']].map(([a, b]) => `<p>${a}<b>${b}</b></p>`).join(''); }
}

R.init().then(() => {
  tank = new Tank(R); tank.crumble = true; tank.maxBits = touch ? 150 : 280; hookUp(); layout = store.get('layout', null); if (!layout || JSON.stringify(layout) === OLD_TOWN) layout = SCENES.Town.map(a => [...a]); label(); try { layout.forEach(put); } catch (e) { layout = SCENES.Town.map(a => [...a]); tank.clear(); layout.forEach(put); }
  tank.add('duck', 5, 4, -3.5); tank.add('car', 13.5, 3, -10); size(); step(.016, true); $('load').style.opacity = 0; setTimeout(() => $('load').remove(), 420); booted = true;
  window.__lab = { tank, step, setTool, press, release, view, win, done, SCENES, rebuild, say, set charge(v) { charge = v; }, get run() { return run; }, stop() { this.halt = true; } };
  if (!window.__still) requestAnimationFrame(frame);
}).catch(e => { $('lmsg').textContent = 'The physics could not start on this device: ' + e.message; });
