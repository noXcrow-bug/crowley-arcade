/* Whiteout Station: world, enemies, shooting feel and menus. An original game for Crowley Arcade. */
const V3 = T.Vector3, $ = id => document.getElementById(id), rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
const pulse = (t, a, b) => t <= a || t >= b ? 0 : Math.sin((t - a) / (b - a) * Math.PI);           // 0 → 1 → 0 between a and b
const hold = (t, a, b, c, d) => t < a || t > d ? 0 : t < b ? ease((t - a) / (b - a)) : t < c ? 1 : 1 - ease((t - c) / (d - c)); // ramps up, stays, ramps down
const KEY = 'whiteout-station.v1';
let save = { best: 0, kills: 0, heads: 0, nights: 0, set: { sens: 1, vol: 0.8, fov: 78, shake: 1, high: true } };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) save = { ...save, ...s, set: { ...save.set, ...s.set } }; } catch (e) {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };

/* ---------- map: a grid of cells; # wall, . floor, s shutter, d locked door, x solid prop, o outside ---------- */
const CS = 1.25, PAD = 6, W = 25 + PAD * 2, H = 13 + PAD * 2, grid = [], idx = (c, r) => r * W + c;
for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { const i = c - PAD, j = r - PAD; grid.push({ t: i < 0 || j < 0 || i > 24 || j > 12 ? 'o' : '#', c, r, x: (c + 0.5) * CS, z: (r + 0.5) * CS }); }
const cell = (i, j) => grid[idx(i + PAD, j + PAD)], at = (x, z) => grid[idx(clamp(Math.floor(x / CS), 0, W - 1), clamp(Math.floor(z / CS), 0, H - 1))];
const carve = (a, b, c, d) => { for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) cell(i, j).t = '.'; };
carve(9, 1, 15, 11); carve(1, 1, 7, 5); carve(1, 7, 7, 11); carve(17, 1, 23, 5); carve(17, 7, 23, 11);
cell(8, 3).t = '.'; cell(20, 6).t = '.';
const doors = [{ wing: 'pump room', cost: 40, cells: [cell(8, 9), cell(4, 6)] }, { wing: 'east wing', cost: 70, cells: [cell(16, 3), cell(16, 9)] }];
doors.forEach(d => d.cells.forEach(c => { c.t = 'd'; c.door = d; }));
const shutters = [[12, 0, 0], [12, 12, 0], [0, 3, 1], [4, 0, 0], [0, 9, 1], [4, 12, 0], [20, 0, 0], [24, 3, 1], [24, 9, 1], [20, 12, 0]].map(([i, j, side]) => { const c = cell(i, j); c.t = 's'; return c.shut = { c, side, planks: 5, meshes: [] }; });
const FURN = cell(12, 6), BENCH = cell(9, 7), TUNE = cell(23, 1), VALVE = cell(1, 11);
[FURN, BENCH, TUNE, VALVE, cell(15, 2), cell(15, 1), cell(1, 1), cell(1, 5), cell(7, 1), cell(7, 7), cell(18, 11), cell(23, 7), cell(17, 7), cell(9, 1)].forEach(c => c.t = 'x');
const solidP = c => c.t === '#' || c.t === 'x' || c.t === 'd' || c.t === 's' || c.t === 'o', inside = (x, z) => { const c = at(x, z); return c.t !== 'o'; };

/* ---------- rendering ---------- */
const R = new T.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.8; R.autoClear = false; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(78, 1, 0.05, 90), vs = new T.Scene(), vcam = new T.PerspectiveCamera(56, 1, 0.01, 5);
cam.rotation.order = 'YXZ'; scene.background = new T.Color(0x0b1420); scene.fog = new T.FogExp2(0x0d1826, 0.042);
function size() { const w = innerWidth, h = innerHeight; R.setPixelRatio(Math.min(devicePixelRatio || 1, save.set.high ? 1.75 : 1)); R.setSize(w, h, false); cam.aspect = vcam.aspect = w / h; cam.updateProjectionMatrix(); vcam.updateProjectionMatrix(); }
addEventListener('resize', size);
function tex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } t.anisotropy = 4; return t; }
const speck = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,240,220'},${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, rnd(1, 9), rnd(1, 2)); } };
const planks = (base, n, horiz) => (g, w, h) => { for (let i = 0; i < n; i++) { const l = base[2] + rnd(-5, 5); g.fillStyle = `hsl(${base[0]},${base[1]}%,${l}%)`; horiz ? g.fillRect(0, i * h / n, w, h / n) : g.fillRect(i * w / n, 0, w / n, h); g.fillStyle = 'rgba(0,0,0,.6)'; horiz ? g.fillRect(0, i * h / n, w, 2) : g.fillRect(i * w / n, 0, 2, h); } speck(g, w, h, 900, 0.16); };
const mat = {
  wall: new T.MeshStandardMaterial({ map: tex(256, 512, planks([27, 26, 31], 12, true)), roughness: 0.92 }), floor: new T.MeshStandardMaterial({ map: tex(512, 512, planks([25, 24, 22], 8), [10, 6]), roughness: 0.75 }),
  roof: new T.MeshStandardMaterial({ color: 0x2b2119, roughness: 1 }), plank: new T.MeshStandardMaterial({ map: tex(256, 32, (g, w, h) => { g.fillStyle = '#7b5836'; g.fillRect(0, 0, w, h); speck(g, w, h, 260, 0.25); }), roughness: 0.85 }),
  snow: new T.MeshStandardMaterial({ color: 0xa9bfd6, roughness: 1 }), iron: new T.MeshStandardMaterial({ color: 0x33373d, metalness: 0.6, roughness: 0.5 }), green: new T.MeshStandardMaterial({ color: 0x3f5a4d, metalness: 0.3, roughness: 0.6 }), cloth: new T.MeshStandardMaterial({ color: 0x8a2f26, roughness: 1 }), crate: new T.MeshStandardMaterial({ color: 0x6b5233, roughness: 0.9 }),
  glow: new T.MeshBasicMaterial({ color: 0xffa040 }), lamp: new T.MeshBasicMaterial({ color: 0xffd9a0 }),
  body: new T.MeshStandardMaterial({ color: 0x3c4c5e, roughness: 0.6, flatShading: true }), ice: new T.MeshStandardMaterial({ color: 0xa8d8ee, roughness: 0.16, metalness: 0.15, flatShading: true, emissive: 0x12384a }), core: new T.MeshBasicMaterial({ color: 0x5ff2ff }), flash: new T.MeshBasicMaterial({ color: 0xffffff }), rag: new T.MeshStandardMaterial({ color: 0x2b2f36, roughness: 1, flatShading: true })
};
const add = (g, m, x, y, z, p) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); (p || scene).add(o); return o; }, box = (w, h, d, m, x, y, z, p) => { const o = add(new T.BoxGeometry(w, h, d), m, x, y, z, p); o.receiveShadow = true; o.castShadow = true; return o; };
const lights = {};
(function world() {
  scene.add(new T.HemisphereLight(0x9db4d0, 0x5a4432, 1.15)); const moon = new T.DirectionalLight(0x8fb4e8, 0.55); moon.position.set(-8, 14, -10); scene.add(moon);
  const snow = add(new T.PlaneGeometry(130, 130), mat.snow, W * CS / 2, -0.03, H * CS / 2); snow.rotation.x = -Math.PI / 2;
  const fx = (PAD + 12.5) * CS, fz = (PAD + 6.5) * CS, fl = add(new T.PlaneGeometry(25 * CS, 13 * CS), mat.floor, fx, 0, fz); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true;
  box(25 * CS + 0.8, 0.15, 13 * CS + 0.8, mat.roof, fx, 3.08, fz).castShadow = false;
  const walls = grid.filter(c => c.t === '#'), im = new T.InstancedMesh(new T.BoxGeometry(CS, 3, CS), mat.wall, walls.length), m4 = new T.Matrix4(); walls.forEach((c, i) => im.setMatrixAt(i, m4.makeTranslation(c.x, 1.5, c.z))); im.receiveShadow = true; scene.add(im);
  for (let i = 1; i < 25; i += 3) box(0.18, 0.2, 13 * CS, mat.roof, (PAD + i + 0.5) * CS, 2.92, fz).castShadow = false;
  shutters.forEach(s => { const { x, z } = s.c, sd = s.side; box(CS, 0.9, CS, mat.wall, x, 0.45, z); box(CS, 0.9, CS, mat.wall, x, 2.55, z); box(sd ? CS + 0.1 : CS, 0.06, sd ? CS : CS + 0.1, mat.plank, x, 0.92, z);
    for (let i = 0; i < 5; i++) { const g = new T.Group(); g.position.set(x, 1.04 + i * 0.235, z); g.rotation.y = sd ? Math.PI / 2 : 0; const p = box(CS + 0.06, 0.17, 0.05, mat.plank, 0, 0, 0, g); p.rotation.z = rnd(-0.09, 0.09); scene.add(g); s.meshes.push(g); } });
  doors.forEach(d => { d.meshes = d.cells.map(c => { const g = new T.Group(); g.position.set(c.x, 0, c.z); box(CS, 3, 0.35, mat.iron, 0, 1.5, 0, g); box(CS * 0.8, 0.08, 0.4, mat.cloth, 0, 1.2, 0, g); if (c.c - PAD !== 4) g.rotation.y = Math.PI / 2; scene.add(g); return g; }); });
  // furnace
  const F = new T.Group(); F.position.set(FURN.x, 0, FURN.z); scene.add(F); add(new T.CylinderGeometry(0.52, 0.6, 1.3, 14), mat.iron, 0, 0.7, 0, F).castShadow = true; add(new T.CylinderGeometry(0.15, 0.15, 1.8, 10), mat.iron, 0, 2.2, 0, F); add(new T.CylinderGeometry(0.62, 0.62, 0.08, 14), mat.iron, 0, 1.36, 0, F);
  lights.mouths = [0, Math.PI].map(a => { const g = new T.Group(); g.rotation.y = a; F.add(g); const m = box(0.42, 0.3, 0.04, mat.glow, 0, 0.62, 0.57, g); m.castShadow = false; for (let i = -2; i <= 2; i++) box(0.025, 0.32, 0.03, mat.iron, i * 0.085, 0.62, 0.6, g); return m; });
  lights.fire = new T.PointLight(0xffa05a, 26, 11, 1.7); lights.fire.position.set(FURN.x, 1.7, FURN.z); scene.add(lights.fire);
  lights.lamps = [[12, 3], [12, 9.5], [4, 3], [4, 9], [20, 3], [20, 9]].map(([i, j], k) => { const x = (PAD + i + 0.5) * CS, z = (PAD + j + 0.5) * CS; add(new T.CylinderGeometry(0.02, 0.02, 0.4, 5), mat.iron, x, 2.8, z); add(new T.ConeGeometry(0.24, 0.16, 14, 1, true), mat.green, x, 2.6, z); add(new T.SphereGeometry(0.065, 10, 8), mat.lamp, x, 2.53, z);
    let l; if (k < 2) { l = new T.SpotLight(0xffdcb0, 95, 13, 1.25, 0.6, 1.5); l.position.set(x, 2.5, z); l.target.position.set(x, 0, z); scene.add(l.target); l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.bias = -0.002; } else { l = new T.PointLight(0xffdcb0, 17, 10, 1.4); l.position.set(x, 2.35, z); } l.userData.b = l.intensity; scene.add(l); return l; });
  // workbench + tuning bench, with rack silhouettes
  const bench = (c, m, ry) => { const g = new T.Group(); g.position.set(c.x, 0, c.z); g.rotation.y = ry; box(1.2, 0.08, 0.75, mat.plank, 0, 0.95, 0, g); [-0.5, 0.5].forEach(x => box(0.09, 0.95, 0.6, mat.crate, x, 0.47, 0, g)); box(1.2, 1, 0.05, m, 0, 1.75, -0.5, g); scene.add(g); return g; };
  const b = bench(BENCH, mat.green, Math.PI / 2); ['trapline', 'moosejaw', 'garrison'].forEach((id, i) => { const g = makeGun(id); g.p.lh.visible = g.p.rh.visible = false; g.root.position.set(-0.05, 1.5 + i * 0.27, -0.43); g.root.rotation.y = Math.PI / 2; g.root.scale.setScalar(1.15); b.add(g.root); });
  const t = bench(TUNE, mat.cloth, -Math.PI / 2); add(new T.CylinderGeometry(0.16, 0.16, 0.1, 16), M.brass, 0.25, 1.05, 0, t); box(0.25, 0.22, 0.2, mat.iron, -0.25, 1.1, 0, t);
  const v = new T.Group(); v.position.set(VALVE.x, 0, VALVE.z); scene.add(v); add(new T.CylinderGeometry(0.35, 0.35, 2.2, 12), mat.green, 0, 1.1, 0, v); const wh = add(new T.TorusGeometry(0.2, 0.03, 8, 18), mat.cloth, 0.38, 1.25, 0, v); wh.rotation.y = Math.PI / 2; lights.wheel = wh;
  // furniture
  const desk = (c, ry) => { const g = new T.Group(); g.position.set(c.x, 0, c.z); g.rotation.y = ry; box(1.2, 0.8, 0.8, mat.crate, 0, 0.4, 0, g); box(0.8, 0.5, 0.4, mat.green, 0, 1.05, -0.1, g); [-0.2, 0.1].forEach(x => add(new T.CircleGeometry(0.09, 16), mat.lamp, x, 1.1, 0.105, g)); scene.add(g); }; desk(cell(15, 2), -Math.PI / 2); desk(cell(15, 1), -Math.PI / 2);
  [cell(1, 1), cell(1, 5)].forEach(c => { box(1.1, 0.35, 1.15, mat.crate, c.x, 0.25, c.z); box(1.05, 0.16, 1.1, mat.cloth, c.x, 0.5, c.z); });
  [cell(7, 1), cell(7, 7), cell(18, 11), cell(23, 7), cell(17, 7), cell(9, 1)].forEach(c => { box(1, 0.8, 1, mat.crate, c.x, 0.4, c.z).rotation.y = rnd(-0.1, 0.1); box(0.65, 0.5, 0.65, mat.crate, c.x, 1.05, c.z).rotation.y = rnd(-0.5, 0.5); });
  // outside: drifts, dead pines, the radio mast
  const tr = new T.ConeGeometry(1, 3.4, 7), tm = new T.MeshStandardMaterial({ color: 0x16242c, flatShading: true }); for (let i = 0; i < 46; i++) { const a = rnd(0, 6.28), d = rnd(27, 42), s = rnd(0.9, 2); const o = add(tr, tm, fx + Math.cos(a) * d, 1.7 * s, fz + Math.sin(a) * d); o.scale.setScalar(s); }
  for (let i = 0; i < 4; i++) box(0.1, 16, 0.1, mat.iron, fx - 22 + (i & 1), 8, fz - 13 + (i >> 1));
})();
// falling snow, kept outside the walls
const SN = 1500, sp = new Float32Array(SN * 3), snowPts = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ color: 0xdcecff, size: 0.055, transparent: true, opacity: 0.8 }));
const flake = i => { let x, z; do { x = rnd(-6, W * CS + 6); z = rnd(-6, H * CS + 6); } while (x > 0 && z > 0 && x < W * CS && z < H * CS && at(x, z).t !== 'o'); sp[i * 3] = x; sp[i * 3 + 1] = rnd(0, 7); sp[i * 3 + 2] = z; };
for (let i = 0; i < SN; i++) flake(i); snowPts.geometry.setAttribute('position', new T.BufferAttribute(sp, 3)); snowPts.frustumCulled = false; scene.add(snowPts);

/* ---------- particles ---------- */
const m4 = new T.Matrix4(), q = new T.Quaternion(), e3 = new T.Euler(), v1 = new V3(), v2 = new V3(), v3 = new V3();
function Pool(geo, m, n, bounce, snd) { const im = new T.InstancedMesh(geo, m, n), a = []; im.frustumCulled = false; im.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(im); for (let i = 0; i < n; i++) { a.push({ life: 0 }); im.setMatrixAt(i, m4.makeScale(0, 0, 0)); } let k = 0;
  return { spawn(x, y, z, vx, vy, vz, s, life) { Object.assign(a[k = (k + 1) % n], { x, y, z, vx, vy, vz, s, life, rx: rnd(0, 6), ry: rnd(0, 6), w: rnd(-14, 14), hit: 0 }); }, clear() { a.forEach(p => p.life = 0.001); },
    step(dt) { for (let i = 0; i < n; i++) { const p = a[i]; if (p.life <= 0) continue; p.life -= dt; p.vy -= 11 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.02 && p.vy < 0) { if (!p.hit && snd) snd(); p.hit = 1; p.y = 0.02; p.vy *= -bounce; p.vx *= 0.5; p.vz *= 0.5; p.w *= 0.4; if (p.vy < 0.4) { p.vy = 0; p.w = 0; } } p.rx += p.w * dt; p.ry += p.w * 0.7 * dt; const s = p.life <= 0 ? 0 : p.s * Math.min(1, p.life * 3); m4.compose(v1.set(p.x, p.y, p.z), q.setFromEuler(e3.set(p.rx, p.ry, 0)), v2.set(s, s, s)); im.setMatrixAt(i, m4); } im.instanceMatrix.needsUpdate = true; } }; }
const cg = new T.CylinderGeometry(0.008, 0.008, 0.04, 7), shards = Pool(new T.IcosahedronGeometry(0.055, 0), mat.ice, 420, 0.35), chips = Pool(new T.BoxGeometry(0.02, 0.012, 0.06), mat.plank, 160, 0.2), cases = Pool(cg, M.brass, 70, 0.42, () => Snd.casing(false)), hulls = Pool(new T.CylinderGeometry(0.012, 0.012, 0.055, 8), M.shell, 40, 0.3, () => Snd.casing(true));
const puffT = tex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const puffs = []; for (let i = 0; i < 46; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: puffT, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; scene.add(s); puffs.push({ s, life: 0 }); } let pk = 0;
function puff(x, y, z, size, life, col, op, vy) { const p = puffs[pk = (pk + 1) % puffs.length]; Object.assign(p, { life, max: life, size, op, vy: vy || 0.25 }); p.s.position.set(x, y, z); p.s.material.color.set(col); p.s.material.rotation = rnd(0, 6); p.s.visible = true; }
const tracers = []; for (let i = 0; i < 14; i++) { const g = new T.CylinderGeometry(0.006, 0.012, 1, 4, 1, true); g.rotateX(Math.PI / 2); const o = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })); scene.add(o); tracers.push(o); } let tk = 0;
const holeT = tex(32, 32, g => { const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.35, 'rgba(15,10,8,.95)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); });
const holes = []; for (let i = 0; i < 60; i++) { const o = new T.Mesh(new T.PlaneGeometry(0.085, 0.085), new T.MeshBasicMaterial({ map: holeT, transparent: true, depthWrite: false })); o.visible = false; scene.add(o); holes.push(o); } let hk = 0;

/* something for metal to reflect: warm lamps above, cold storm light to the sides */
const envT = tex(512, 256, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#6d6256'); l.addColorStop(0.45, '#5d7086'); l.addColorStop(0.55, '#3c3a3b'); l.addColorStop(1, '#241c17'); g.fillStyle = l; g.fillRect(0, 0, w, h); g.filter = 'blur(7px)'; g.fillStyle = '#fff1d6'; [60, 230, 400].forEach(x => g.fillRect(x, 34, 74, 30)); g.fillStyle = '#cfe6ff'; [0, 160, 330].forEach(x => g.fillRect(x, 92, 30, 40)); }); envT.mapping = 303;
scene.environment = envT; vs.environment = envT; Object.values(mat).forEach(m => { if (m.envMapIntensity !== undefined) m.envMapIntensity = 0.35; }); mat.ice.envMapIntensity = 0.9; Object.values(M).forEach(m => m.envMapIntensity = 1.7);
/* ---------- viewmodel scene ---------- */
vs.add(new T.HemisphereLight(0xa9c4e6, 0x4a2f1c, 1.5)); const vkey = new T.DirectionalLight(0xffd2a0, 2.3); vkey.position.set(1.2, 2, 1); vs.add(vkey); const vrim = new T.DirectionalLight(0x8fc4ff, 1.4); vrim.position.set(-2, 1, -1); vs.add(vrim);
const flashT = tex(128, 128, g => { g.translate(64, 64); const r = g.createRadialGradient(0, 0, 0, 0, 0, 62); r.addColorStop(0, '#fff'); r.addColorStop(0.2, '#ffe9a8'); r.addColorStop(0.5, 'rgba(255,140,40,.65)'); r.addColorStop(1, 'rgba(255,80,0,0)'); g.fillStyle = r; g.beginPath(); for (let i = 0; i < 14; i++) { const a = i * Math.PI / 7, d = i & 1 ? 18 : 40 + (i % 4) * 11; g.lineTo(Math.cos(a) * d, Math.sin(a) * d); } g.fill(); });
const flash = new T.Sprite(new T.SpriteMaterial({ map: flashT, transparent: true, blending: T.AdditiveBlending, depthWrite: false, depthTest: false })); vs.add(flash); const vflash = new T.PointLight(0xffb060, 0, 2); vs.add(vflash); const wflash = new T.PointLight(0xffb060, 0, 14, 1.4); scene.add(wflash);
const hatchet = new T.Group(); cy(hatchet, 0.013, 0.36, M.pale, 0, 0, 0); bx(hatchet, 0.016, 0.1, 0.07, M.steel, 0, -0.045, -0.15); bx(hatchet, 0.008, 0.02, 0.09, M.bright, 0, -0.1, -0.15); bx(hatchet, 0.05, 0.04, 0.07, M.glove, 0, 0, 0.12); cy(hatchet, 0.036, 0.3, M.sleeve, 0.02, -0.02, 0.29); vs.add(hatchet); hatchet.visible = false;

/* ---------- state ---------- */
const P = { pos: new V3(), vel: new V3(), yaw: 0, pitch: 0, hp: 100, scrap: 0, hurtT: 9, bob: 0, ads: 0, sprint: 0, slot: 0, guns: [], swap: 0, melee: 0, meleeHit: false, stepAcc: 0 };
const G = { mode: 'menu', wave: 0, toSpawn: 0, spawnT: 0, lull: 0, heat: 100, time: 0, stop: 0, kills: 0, heads: 0, shots: 0, hits: 0, valve: 0, enemies: [], shop: null, sel: 0, repair: 0, beat: 0, dim: 0, blend: 1 };
const S = { pitch: 0, yaw: 0, vp: 0, vy: 0, kz: 0, vkz: 0, kr: 0, vkr: 0, roll: 0, vroll: 0, fov: 0, shake: 0, swx: 0, swy: 0, land: 0, bloom: 0, flash: 0 };
const cur = () => P.guns[P.slot];
function give(id) { const g = makeGun(id); Object.assign(g, { mag: g.def.mag, res: g.def.res, tuned: false, cool: 0, cyc: 1, cycT: 0, ej: false, rel: null, spin: 0, empty: 0, flash: 0 }); vs.add(g.root); g.root.visible = false; return g; }
const magOf = g => g.tuned ? Math.ceil(g.def.mag * 1.5) + (g.def.mag % 2 && 0) : g.def.mag, dmgOf = g => g.def.dmg * (g.tuned ? 1.9 : 1);
function equip(i) { if (!P.guns[i] || (i === P.slot && P.swap <= 0 && cur().root.visible)) return; if (cur()) { cur().rel = null; cur().root.visible = false; } P.slot = i; P.swap = 0.42; cur().root.visible = true; Snd.metal(520, 0.4, 0.06, 0.1); hud(); }

/* ---------- pathing: a flow field out from the player ---------- */
const flow = new Float32Array(W * H); let flowT = 0;
function flowField() { flow.fill(1e9); const s = at(P.pos.x, P.pos.z), qd = [idx(s.c, s.r)]; flow[qd[0]] = 0; while (qd.length) { const k = qd.shift(), c = grid[k]; for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nc = c.c + dc, nr = c.r + dr; if (nc < 0 || nr < 0 || nc >= W || nr >= H) continue; const n = grid[idx(nc, nr)]; if (n.t === '#' || n.t === 'x' || n.t === 'd') continue; const f = flow[k] + (n.t === 's' ? 5 : 1); if (f < flow[idx(nc, nr)]) { flow[idx(nc, nr)] = f; qd.push(idx(nc, nr)); } } } }

/* ---------- the Rimed ---------- */
const KIND = { drifter: { hp: 78, sp: 1, s: 1, dmg: 26, scrap: 6, pitch: 78 }, skitter: { hp: 42, sp: 2.1, s: 0.72, dmg: 14, scrap: 5, pitch: 170 }, bulwark: { hp: 190, sp: 0.72, s: 1.22, dmg: 42, scrap: 14, plate: 220, pitch: 52 }, caller: { hp: 900, sp: 0.85, s: 1.55, dmg: 50, scrap: 60, pitch: 38 } };
const eg = { torso: new T.CylinderGeometry(0.25, 0.17, 0.62, 7), head: new T.IcosahedronGeometry(0.17, 0), limb: new T.CylinderGeometry(0.062, 0.045, 0.42, 6), spike: new T.ConeGeometry(0.055, 0.32, 5), chunk: new T.IcosahedronGeometry(0.15, 0), eye: new T.SphereGeometry(0.022, 6, 5), plate: new T.BoxGeometry(0.62, 0.72, 0.09), core: new T.IcosahedronGeometry(0.075, 0) };
function spawnEnemy(kind) {
  const k = KIND[kind], w = G.wave, g = new T.Group(), b = new T.Group(); g.add(b); scene.add(g); const E = { kind, k, g, b, legs: [], arms: [], dead: 0, atk: 0, flash: 0, ph: rnd(0, 6), stag: 0, voice: rnd(1, 6), hp: k.hp * Math.pow(1.13, w - 1), sp: k.sp * Math.min(2.7, 0.85 + w * 0.13) * rnd(0.88, 1.15), plate: k.plate ? k.plate * Math.pow(1.1, w - 1) : 0, vx: 0, vz: 0 };
  const t = add(eg.torso, mat.body, 0, 1.14, 0, b); t.scale.z = 0.72; add(eg.core, mat.core, 0, 1.24, 0.15, b); add(eg.torso, mat.rag, 0, 0.86, 0, b).scale.set(0.95, 0.5, 0.8);
  [[-0.24, 1.42, -0.02, 0.5], [0.22, 1.44, -0.03, -0.6], [0.05, 1.42, -0.17, 0.2]].forEach(([x, y, z, r]) => { const s = add(eg.spike, mat.ice, x, y, z, b); s.rotation.set(-0.7, 0, r); s.scale.setScalar(rnd(0.8, 1.5)); }); const ch = add(eg.chunk, mat.ice, -0.2, 1.33, 0.02, b); ch.scale.set(1, 0.8, 0.9);
  const hd = E.head = new T.Group(); hd.position.set(0, 1.6, 0.05); b.add(hd); const hm = add(eg.head, mat.ice, 0, 0, 0, hd); hm.scale.set(0.88, 1.18, 0.95); hm.rotation.y = rnd(0, 6); [-0.06, 0.06].forEach(x => add(eg.eye, mat.core, x, 0.02, 0.15, hd));
  if (kind === 'caller') [-1, 1].forEach(s => [0, 1, 2].forEach(i => { const a = add(eg.spike, mat.ice, s * (0.1 + i * 0.09), 0.2 + i * 0.09, -0.04, hd); a.rotation.z = -s * (0.5 + i * 0.3); a.scale.set(0.8, 1.6, 0.8); }));
  [-1, 1].forEach(s => { const a = new T.Group(); a.position.set(s * 0.29, 1.38, 0); b.add(a); add(eg.limb, mat.body, 0, -0.2, 0, a); const f = new T.Group(); f.position.y = -0.4; a.add(f); add(eg.limb, mat.ice, 0, -0.18, 0, f).scale.set(0.9, 0.95, 0.9); const c = add(eg.spike, mat.ice, 0, -0.45, 0, f); c.rotation.x = Math.PI; f.rotation.x = -0.45; E.arms.push(a);
    const l = new T.Group(); l.position.set(s * 0.12, 0.8, 0); b.add(l); add(eg.limb, mat.rag, 0, -0.2, 0, l).scale.setScalar(1.25); add(eg.limb, mat.body, 0, -0.58, 0, l).scale.setScalar(1.15); E.legs.push(l); });
  if (E.plate) { E.pm = add(eg.plate, mat.ice, 0, 1.2, 0.27, b); E.pm.rotation.x = -0.08; }
  b.traverse(o => { if (o.isMesh) { o.castShadow = o.geometry === eg.torso; o.userData.m = o.material; } });
  g.scale.setScalar(k.s); if (kind === 'skitter') { b.rotation.x = 0.75; b.position.y = -0.12; }
  const open = grid.filter(c => c.t === 'o' && (c.c === 0 || c.r === 0 || c.c === W - 1 || c.r === H - 1) && flow[idx(c.c, c.r)] < 1e8).sort((a, c) => flow[idx(a.c, a.r)] - flow[idx(c.c, c.r)]), c = open[Math.floor(Math.pow(Math.random(), 1.4) * open.length)] || grid[0];
  g.position.set(c.x + rnd(-0.4, 0.4), 0, c.z + rnd(-0.4, 0.4)); E.r = 0.32 * k.s; G.enemies.push(E); if (kind === 'caller') { Snd.groan(0, 34); Snd.sting(false); say('The Caller is here', 'Its ice is thick. Aim for the head.'); } return E;
}
function paint(E, on) { E.b.traverse(o => { if (o.isMesh) o.material = on ? mat.flash : o.userData.m; }); }
function kill(E, dir, head) {
  E.dead = 0.001; E.dir = dir.clone(); paint(E, false); const p = E.g.position, s = E.k.s; G.kills++; const scrap = E.k.scrap + (head ? 4 : 0); P.scrap += scrap; G.pop = { n: scrap, head, t: 0.9 };
  const y = head ? 1.6 * s : 1.15 * s; for (let i = 0; i < (E.kind === 'caller' ? 90 : head ? 26 : 16); i++) shards.spawn(p.x + rnd(-0.15, 0.15), y + rnd(-0.2, 0.2), p.z + rnd(-0.15, 0.15), dir.x * rnd(1, 6) + rnd(-2, 2), rnd(0.5, 4.5), dir.z * rnd(1, 6) + rnd(-2, 2), rnd(0.4, 1.5) * s, rnd(1.5, 3.5));
  puff(p.x, y, p.z, 1.1 * s, 0.5, 0xcdefff, 0.55); if (head) { E.head.visible = false; G.heads++; G.stop = Math.max(G.stop, cur().def.stop ? 0.06 : 0.035); } Snd.shatter(E.kind !== 'drifter' || head); hud();
}
function damage(E, amt, kind, dir, pt) {
  if (E.dead) return; let head = kind === 'head';
  if (kind === 'plate') { E.plate -= amt; Snd.hit('plate'); mark('plate'); for (let i = 0; i < 4; i++) shards.spawn(pt.x, pt.y, pt.z, -dir.x * 2 + rnd(-1.5, 1.5), rnd(0.5, 3), -dir.z * 2 + rnd(-1.5, 1.5), rnd(0.3, 0.7), 1.2); if (E.plate <= 0) { E.pm.visible = false; E.stag = 0.7; Snd.shatter(true); for (let i = 0; i < 22; i++) shards.spawn(pt.x + rnd(-0.3, 0.3), pt.y + rnd(-0.3, 0.3), pt.z, rnd(-3, 3), rnd(1, 4), rnd(-3, 3), rnd(0.7, 1.7), 2.5); } return; }
  E.hp -= amt; E.flash = 0.055; paint(E, true); const pw = Math.min(1, amt / 90); E.vx += dir.x * pw * 2.6 / E.k.s; E.vz += dir.z * pw * 2.6 / E.k.s; if (E.kind !== 'caller') E.stag = Math.max(E.stag, pw * 0.32); E.twist = rnd(-1, 1) * pw;
  for (let i = 0; i < 3 + pw * 5; i++) shards.spawn(pt.x, pt.y, pt.z, dir.x * rnd(-1.5, 3) + rnd(-1.4, 1.4), rnd(0, 3), dir.z * rnd(-1.5, 3) + rnd(-1.4, 1.4), rnd(0.2, 0.7), rnd(0.8, 1.8)); puff(pt.x, pt.y, pt.z, 0.32, 0.25, 0xd8f4ff, 0.6);
  G.hits++; Snd.hit(head ? 'head' : 'body'); if (E.hp <= 0) { kill(E, dir, head); mark(head ? 'headkill' : 'kill'); } else mark(head ? 'head' : 'hit');
}
function enemyStep(E, dt) {
  const g = E.g, p = g.position;
  if (E.flash > 0 && (E.flash -= dt) <= 0 && !E.dead) paint(E, false);
  if (E.dead) { E.dead += dt; const t = Math.min(1, E.dead / 0.45), a = Math.atan2(E.dir.x, E.dir.z) - g.rotation.y; E.b.rotation.x = Math.cos(a) * t * t * 1.5; E.b.rotation.z = -Math.sin(a) * t * t * 1.5; p.x += E.dir.x * dt * 1.6 * (1 - t); p.z += E.dir.z * dt * 1.6 * (1 - t); if (E.dead > 1.6) p.y -= dt * 0.6; return E.dead < 2.8; }
  E.stag = Math.max(0, E.stag - dt); E.voice -= dt; const dx = P.pos.x - p.x, dz = P.pos.z - p.z, d = Math.hypot(dx, dz); if (E.voice < 0) { E.voice = rnd(3, 9); if (d < 16) Snd.groan(d, E.k.pitch); }
  const c = at(p.x, p.z), here = flow[idx(c.c, c.r)]; let tx = P.pos.x, tz = P.pos.z, next = null;
  if (here > 1.5 || d > 1.9) { let best = here; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nc = c.c + a, nr = c.r + b; if (nc < 0 || nr < 0 || nc >= W || nr >= H) continue; const f = flow[idx(nc, nr)]; if (f < best) { best = f; next = grid[idx(nc, nr)]; } } if (next) { tx = next.x; tz = next.z; } }
  const reach = 1.05 + E.r, at2 = d < reach && here < 4; let speed = E.stag > 0 ? 0.12 : 1;
  const sh = next && next.shut; if (sh && sh.planks > 0) { const dd = Math.hypot(tx - p.x, tz - p.z); if (dd < CS * 0.5 + 0.6) { speed = 0; if ((E.atk -= dt) <= 0) { E.atk = 1.15; E.swing = 0.45; sh.planks--; const m = sh.meshes[sh.planks]; m.visible = false; for (let i = 0; i < 9; i++) chips.spawn(m.position.x, m.position.y, m.position.z, rnd(-2, 2), rnd(0, 3), rnd(-2, 2), rnd(0.8, 1.8), 2.5); Snd.wood(0.6 / (1 + d * 0.12)); } } }
  if (at2 && speed) { speed = 0; if (E.stag <= 0 && (E.atk -= dt) <= 0) { E.atk = 1.05; E.swing = 0.45; E.land = 0.2; } } else if (!sh) E.atk = Math.min(E.atk, 0.22);
  if (E.land > 0 && (E.land -= dt) <= 0 && Math.hypot(P.pos.x - p.x, P.pos.z - p.z) < reach + 0.35) hurt(E.k.dmg, p);
  const l = Math.hypot(tx - p.x, tz - p.z) || 1, sp = E.sp * speed * (c.t === 's' ? 0.6 : 1); let mx = (tx - p.x) / l * sp, mz = (tz - p.z) / l * sp;
  for (const o of G.enemies) if (o !== E && !o.dead) { const ox = p.x - o.g.position.x, oz = p.z - o.g.position.z, od = Math.hypot(ox, oz), m = E.r + o.r + 0.12; if (od < m && od > 0.001) { mx += ox / od * (m - od) * 5; mz += oz / od * (m - od) * 5; } }
  E.vx *= Math.exp(-dt * 7); E.vz *= Math.exp(-dt * 7); const ok = (x, z) => { const k = at(x, z); return k.t === '.' || k.t === 'o' || (k.t === 's' && k.shut.planks <= 0) || k === c; }, r = 0.24; const X = p.x + (mx + E.vx) * dt, Z = p.z + (mz + E.vz) * dt;
  if (ok(X + Math.sign(X - p.x) * r, p.z)) p.x = X; if (ok(p.x, Z + Math.sign(Z - p.z) * r)) p.z = Z;
  const sc = at(p.x, p.z); p.y = lerp(p.y, sc.t === 's' ? 0.88 : 0, Math.min(1, dt * 7)); if (E.kind === 'caller') G.dim = 1;
  const yaw = Math.atan2(at2 ? dx : tx - p.x, at2 ? dz : tz - p.z); let da = yaw - g.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); g.rotation.y += da * Math.min(1, dt * 7);
  E.ph += dt * (2.2 + E.sp * 2.6) * (speed > 0.2 ? 1 : 0.3); const s = Math.sin(E.ph), run = Math.min(1, E.sp / 2); E.swing = Math.max(0, (E.swing || 0) - dt); const sw = Math.sin((0.45 - E.swing) / 0.45 * Math.PI) * (E.swing > 0 ? 1 : 0);
  E.legs[0].rotation.x = s * (0.45 + run * 0.35); E.legs[1].rotation.x = -s * (0.45 + run * 0.35); const raise = d < 7 ? 1.25 : 0.55; E.arms[0].rotation.x = -raise - s * 0.14 - sw * 0.9 + E.stag; E.arms[1].rotation.x = -raise * 0.85 + s * 0.14 - sw * 1.2 + E.stag; E.arms[0].rotation.z = -0.1; E.arms[1].rotation.z = 0.1;
  E.b.rotation.z = s * 0.07 + (E.twist || 0) * E.stag * 1.4; E.b.rotation.x = (E.kind === 'skitter' ? 0.75 : 0.12 + run * 0.13) - E.stag * 1.1; E.head.rotation.z = Math.sin(E.ph * 0.5) * 0.18; return true;
}

/* ---------- shooting ---------- */
const solidAt = (x, y, z) => { if (y < 0) return true; const c = at(x, z); if (c.t === '#' || c.t === 'd') return y < 3; if (c.t === 's') return y < 0.92 || (y > 2.1 && y < 3); if (c.t === 'x') return y < (c === FURN ? 1.35 : 1); return y > 3 && y < 3.2 && c.t !== 'o'; };
function wallDist(o, d, max) { let t = 0.1; while (t < max) { if (solidAt(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t)) { t -= 0.1; for (let i = 0; i < 11; i++, t += 0.01) if (solidAt(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t)) break; return t; } t += 0.1; } return max; }
const raySph = (o, d, x, y, z, r) => { const a = x - o.x, b = y - o.y, c = z - o.z, t = a * d.x + b * d.y + c * d.z; return t < 0 || a * a + b * b + c * c - t * t > r * r ? 0 : t; };
function hitEnemy(E, o, d) {
  const s = E.k.s, p = E.g.position; E.head.getWorldPosition(v3); const h = raySph(o, d, v3.x, v3.y, v3.z, 0.2 * s); if (h && !(E.plate > 0 && d.y < -0.6)) return { t: h, k: 'head' };
  const f = E.g.rotation.y, fx = Math.sin(f), fz = Math.cos(f), ln = E.kind === 'skitter' ? 0.55 : 0; for (const [y, r, fw] of [[1.3, 0.28, ln], [1.02, 0.25, ln * 0.6], [0.62, 0.2, 0], [0.28, 0.18, 0]]) { const t = raySph(o, d, p.x + fx * fw * s, p.y + (y - (fw ? 0.45 : 0)) * s, p.z + fz * fw * s, r * s); if (t) return { t, k: E.plate > 0 && y > 0.8 && d.x * fx + d.z * fz < -0.15 ? 'plate' : 'body' }; } return null;
}
const fwd = new V3(), right = new V3(), up = new V3(0, 1, 0);
function fire(g) {
  const d = g.def; g.mag--; G.shots++; g.cool = d.rate * (g.tuned && d.action === 'auto' ? 0.88 : 1); g.cyc = 0; g.cycT = 0; g.ej = false; g.spin++; g.flash = 0.045; const low = d.mag > 5 && g.mag < 3 ? g.mag + 1 : 0; Snd.shot(d.snd, g.tuned, low);
  cam.updateMatrixWorld(); const o = cam.position, hits = new Map(), base = d.spread * (P.ads > 0.7 ? (d.shell ? 0.7 : 0.08) : 1) + S.bloom * 0.02 * (1 - P.ads * 0.75) + Math.hypot(P.vel.x, P.vel.z) * 0.003 * (1 - P.ads);
  for (let i = 0; i < d.pellets; i++) {
    const a = rnd(0, 6.283), r = base * Math.sqrt(Math.random()), dir = new V3(Math.cos(a) * r, Math.sin(a) * r, -1).applyQuaternion(cam.quaternion).normalize(), wd = wallDist(o, dir, 60); const list = [];
    for (const E of G.enemies) if (!E.dead) { const h = hitEnemy(E, o, dir); if (h && h.t < wd) list.push({ E, ...h }); } list.sort((x, y) => x.t - y.t); let left = d.pen, power = 1, end = wd;
    for (const h of list) { if (!left--) break; const fall = h.t > d.range ? clamp(1 - (h.t - d.range) / d.range, 0.35, 1) : 1, dm = dmgOf(g) * fall * power * (h.k === 'head' ? d.head : 1), pt = o.clone().addScaledVector(dir, h.t - 0.15), rec = hits.get(h.E) || { dm: 0, k: 'body', dir, pt }; rec.dm += dm; if (h.k !== 'body') rec.k = h.k; hits.set(h.E, rec); power *= 0.75; if (left <= 0 || h.k === 'plate') { end = h.t; break; } }
    if (end === wd && wd < 60) impact(o, dir, wd); if (i < 5) tracer(dir, end);
  }
  hits.forEach((h, E) => damage(E, h.dm, h.k, h.dir, h.pt));
  // the kick: camera climbs and mostly settles, gun slams back on its own spring
  const k = d.kick * (g.tuned ? 0.9 : 1), am = 1 - P.ads * 0.3; S.vp += (0.42 + k * 0.62) * am; S.vy += rnd(-0.32, 0.38) * k * am; P.pitch = clamp(P.pitch + 0.0042 * k, -1.5, 1.5); P.yaw += rnd(-0.0022, 0.002) * k; S.vkz += 0.75 + k * 0.62; S.vkr += 1.6 + k * 2.1; S.vroll += rnd(-1, 1) * (0.8 + k * 0.8); S.fov = Math.min(5, S.fov + k * 1.1); S.shake = Math.min(1, S.shake + k * 0.16); S.bloom = Math.min(1.6, S.bloom + 0.22 + k * 0.1);
  rumble(Math.min(1, 0.25 + k * 0.28), Math.min(1, 0.4 + k * 0.2), 60 + k * 45); const m = muzzle(g); puff(m.x, m.y, m.z, 0.25 + k * 0.12, 0.6, 0xb9b2a8, 0.22, 0.5); if (g.mag <= 0 && d.load === 'clip') { Snd.ping(); eject(g, true); } hud();
}
function muzzle(g) { const m = g.p.muz; fwd.set(0, 0, -1).applyQuaternion(cam.quaternion); right.set(1, 0, 0).applyQuaternion(cam.quaternion); return v3.copy(cam.position).addScaledVector(fwd, 0.75).addScaledVector(right, 0.15 * (1 - P.ads)).add(v2.set(0, -0.11 * (1 - P.ads * 0.7), 0)); }
function tracer(dir, len) { if (len < 3) return; const o = tracers[tk = (tk + 1) % tracers.length], m = muzzle(cur()).clone(), e = v1.copy(cam.position).addScaledVector(dir, len); o.position.copy(m).add(e).multiplyScalar(0.5); o.scale.set(1, 1, m.distanceTo(e)); o.lookAt(e); o.material.opacity = 0.65; }
function impact(o, dir, t) {
  const x = o.x + dir.x * t, y = o.y + dir.y * t, z = o.z + dir.z * t, n = new V3(); if (!solidAt(x - dir.x * 0.04, y, z)) n.x = -Math.sign(dir.x); else if (!solidAt(x, y, z - dir.z * 0.04)) n.z = -Math.sign(dir.z); else n.y = -Math.sign(dir.y); const c = at(x, z), ice = c.t === 'o';
  const h = holes[hk = (hk + 1) % holes.length]; h.position.set(x + n.x * 0.012, y + n.y * 0.012, z + n.z * 0.012); h.lookAt(v1.copy(h.position).add(n)); h.rotateZ(rnd(0, 6)); h.scale.setScalar(rnd(0.8, 1.3)); h.visible = c !== FURN;
  for (let i = 0; i < 5; i++) (ice ? shards : chips).spawn(x, y, z, n.x * rnd(1, 3.5) + rnd(-1, 1), n.y * 2 + rnd(0, 2.4), n.z * rnd(1, 3.5) + rnd(-1, 1), rnd(0.4, 1.1), rnd(0.6, 1.5)); puff(x + n.x * 0.08, y + n.y * 0.08, z + n.z * 0.08, 0.36, 0.45, ice ? 0xe8f4ff : 0xa8937a, 0.5); if (Math.random() < 0.4) c === FURN ? Snd.metal(1200, 0.5, 0.16) : Snd.wood(0.16);
}
function eject(g, clip) { const ej = g.p.ej; if (!ej && !clip) return; right.set(1, 0, 0).applyQuaternion(cam.quaternion); fwd.set(0, 0, -1).applyQuaternion(cam.quaternion); const p = v3.copy(cam.position).addScaledVector(fwd, 0.38).addScaledVector(right, 0.13 * (1 - P.ads * 0.7)); p.y -= 0.09; (g.def.shell ? hulls : cases).spawn(p.x, p.y, p.z, right.x * rnd(1.5, 2.6) + P.vel.x, rnd(1.4, 2.4) + (clip ? 1 : 0), right.z * rnd(1.5, 2.6) + P.vel.z, clip ? 1.8 : 1, 3.2); }
function startReload(g) { if (g.rel || g.mag >= magOf(g) || g.res <= 0 || P.swap > 0 || P.melee > 0 || g.cyc < 1) return; g.rel = { t: 0, phase: 'in', empty: g.mag <= 0, done: {} }; Snd.metal(480, 0.3, 0.05); }
function fill(g, n) { const a = Math.min(n, magOf(g) - g.mag, g.res); g.mag += a; g.res -= a; hud(); }

/* how each gun moves: action cycle and reload, all drawn from the clock */
const once = (r, k, t, at, f) => { if (t >= at && !r.done[k]) { r.done[k] = 1; f(); } };
function gunAnim(g, dt) {
  const p = g.p, d = g.def, b = g.body; b.position.set(0, 0, 0); b.rotation.set(0, 0, 0); p.lh.position.copy(p.lh0); if (p.act0) { p.act.position.copy(p.act0); p.act.rotation.set(0, 0, 0); }
  if (g.cyc < 1) { const T0 = d.action === 'auto' ? Math.min(0.1, d.rate * 0.8) : d.action === 'none' ? 0.1 : d.action === 'revolver' ? 0.22 : d.rate; g.cycT += dt; g.cyc = Math.min(1, g.cycT / T0); const t = g.cyc, r = g.cyclog || (g.cyclog = { done: {} }); if (g.cycT <= dt * 1.01) r.done = {};
    if (d.action === 'auto') { p.act.position.z += 0.055 * pulse(t, 0, 1); once(r, 'e', t, 0.3, () => eject(g)); }
    if (d.action === 'revolver') { p.hammer.rotation.x = -0.9 * pulse(t, 0.25, 1); }
    if (d.action === 'pump') { p.act.position.z += 0.105 * hold(t, 0.3, 0.52, 0.58, 0.82); b.rotation.x = 0.1 * pulse(t, 0.25, 0.9); b.rotation.z = -0.1 * pulse(t, 0.25, 0.95); once(r, 'a', t, 0.33, () => { Snd.metal(560, 0.9, 0.05); Snd.wood(0.18); }); once(r, 'e', t, 0.5, () => eject(g)); once(r, 'b', t, 0.72, () => { Snd.metal(760, 1, 0.07); Snd.wood(0.22); S.vkz += 0.22; }); }
    if (d.action === 'lever') { const a = hold(t, 0.22, 0.48, 0.56, 0.84); p.act.rotation.x = 0.95 * a; p.bolt.position.z = p.bolt0.z + 0.05 * a; p.hammer.rotation.x = -0.5 * a; b.rotation.z = -0.22 * a; b.rotation.x = 0.13 * a; once(r, 'a', t, 0.28, () => Snd.metal(880, 0.8, 0.05)); once(r, 'e', t, 0.46, () => eject(g)); once(r, 'b', t, 0.76, () => { Snd.metal(1150, 0.95, 0.06); S.vkz += 0.15; }); }
    if (d.action === 'bolt') { const u = hold(t, 0.24, 0.34, 0.78, 0.9), z = hold(t, 0.34, 0.5, 0.58, 0.78); p.act.rotation.z = 1.15 * u; p.act.position.z += 0.095 * z; b.rotation.z = -0.16 * u; b.rotation.x = 0.06 * u; once(r, 'a', t, 0.25, () => Snd.metal(1250, 0.7, 0.04)); once(r, 'c', t, 0.42, () => Snd.metal(820, 0.8, 0.06)); once(r, 'e', t, 0.48, () => eject(g)); once(r, 'd', t, 0.72, () => Snd.metal(980, 0.85, 0.05)); once(r, 'f', t, 0.86, () => { Snd.metal(1420, 0.9, 0.06); S.vkz += 0.12; }); } }
  if (d.action === 'revolver') { g.rot = lerp(g.rot || 0, g.spin * Math.PI / 3, Math.min(1, dt * 26)); p.act.rotation.z = g.rot; }
  const r = g.rel; if (!r) { if (p.mag) { p.mag.visible = true; p.mag.position.copy(p.mag0); } if (p.crane) p.crane.rotation.z = 0; if (p.barrels) p.barrels.rotation.x = 0; if (p.shells) p.shells.visible = true; return; }
  const sp = g.tuned ? 1.25 : 1; r.t += dt * sp; const L = d.reload, t = r.t / L;
  if (d.load === 'tube' || d.load === 'clip5') { const inT = 0.28; if (r.phase === 'in') { const k = Math.min(1, r.t / inT); b.rotation.set(0.16 * ease(k), 0.12 * k, -0.5 * ease(k)); b.position.y = -0.02 * k; if (d.load === 'clip5') p.act.position.z += 0.095 * ease(k); if (k >= 1) { r.phase = 'loop'; r.t = 0; r.done = {}; } return; }
    if (r.phase === 'loop') { const k = r.t / L; b.rotation.set(0.16, 0.12, -0.5 + 0.05 * pulse(k, 0.4, 0.8)); if (d.load === 'clip5') p.act.position.z += 0.095; const a = pulse(k, 0, 1); if (p.leftOn) p.lh.position.set(p.lh0.x - 0.01, p.lh0.y - 0.07 * (1 - a) - 0.01, p.lh0.z + 0.2); else p.lh.position.lerpVectors(p.lh0, v1.set(0, d.load === 'clip5' ? 0.06 - 0.14 * (1 - a) : -0.05 - 0.09 * (1 - a), 0), 0.9); once(r, 'i', k, 0.55, () => { fill(g, d.load === 'clip5' ? 5 : 1); Snd.metal(d.shell ? 520 : 1050, 0.85, 0.05); if (d.shell) Snd.wood(0.12); S.vkr += 0.7; }); if (k >= 1) { if (g.mag >= magOf(g) || g.res <= 0 || r.stop) { r.phase = 'out'; } r.t = 0; r.done = {}; } return; }
    const k = Math.min(1, r.t / 0.34); b.rotation.set(0.16 * (1 - ease(k)), 0.12 * (1 - k), -0.5 * (1 - ease(k))); if (d.action === 'bolt') p.act.position.z += 0.095 * (1 - ease(k)); if (d.action === 'pump' && r.empty) p.act.position.z += 0.105 * pulse(k, 0.1, 0.95); once(r, 'o', k, 0.55, () => { Snd.metal(d.action === 'bolt' ? 1420 : 760, 0.9, 0.07); S.vkz += 0.14; }); if (k >= 1) g.rel = null; return; }
  const w = hold(t, 0, 0.14, 0.86, 1);
  if (d.load === 'mag' || d.load === 'clip') { const top = p.mag0.y > 0.02, lift = d.load === 'clip' ? 0.05 : top ? 0.12 : -0.24; b.rotation.set(0.3 * w, 0.1 * w, (top ? 0.24 : -0.42) * w); b.position.y = -0.012 * w; const out = d.load === 'clip' ? hold(t, 0.1, 0.18, 0.42, 0.6) : hold(t, 0.2, 0.34, 0.46, 0.62); p.mag.position.set(p.mag0.x, p.mag0.y + lift * out, p.mag0.z + 0.03 * out); p.mag.visible = out < 0.97; const near = hold(t, 0.08, 0.2, 0.62, 0.72); p.lh.position.lerpVectors(p.lh0, v1.set(p.mag0.x - 0.02, p.mag0.y + (top ? 0.0 : -0.11) + lift * out, p.mag0.z + 0.03), near);
    if (d.load === 'mag') once(r, 'o', t, 0.2, () => Snd.metal(640, 0.85, 0.06)); once(r, 'i', t, 0.6, () => { fill(g, 999); Snd.metal(480, 1.1, 0.08); Snd.metal(900, 0.7, 0.05, 0.03); S.vkr += 1.5; }); if (r.empty || d.load === 'clip') { p.act.position.z += 0.06 * (t < 0.8 && d.load === 'clip' ? 1 : pulse(t, 0.74, 0.9)); once(r, 'b', t, 0.8, () => { Snd.metal(1080, 1, 0.07); S.vkz += 0.3; }); } }
  if (d.load === 'break') { const o = hold(t, 0.05, 0.2, 0.74, 0.84); p.barrels.rotation.x = -0.72 * o; b.rotation.set(0.34 * o, 0, -0.14 * o); p.shells.visible = t < 0.2 || t > 0.55; const a = hold(t, 0.28, 0.42, 0.62, 0.74); p.lh.position.lerpVectors(p.lh0, v1.set(0, 0.05, 0.05 + 0.08 * (1 - pulse(t, 0.4, 0.66))), a); once(r, 'o', t, 0.06, () => Snd.metal(700, 0.9, 0.06)); once(r, 'e', t, 0.2, () => { g.p.ej = [0, 0, 0]; for (let i = 0; i < 2 - g.mag; i++) eject(g); g.p.ej = null; }); once(r, 'i', t, 0.55, () => { fill(g, 9); Snd.metal(560, 0.7, 0.05); Snd.wood(0.15); }); once(r, 'c', t, 0.8, () => { Snd.metal(820, 1.25, 0.09); S.vkr -= 2.5; S.vkz += 0.3; }); }
  if (d.load === 'cylinder') { const o = hold(t, 0.06, 0.16, 0.8, 0.9); p.crane.rotation.z = 1.5 * o; b.rotation.set(t < 0.4 ? 0.9 * hold(t, 0.12, 0.22, 0.3, 0.4) : -0.35 * hold(t, 0.4, 0.5, 0.78, 0.9), 0, 0.3 * w); const a = hold(t, 0.4, 0.5, 0.68, 0.78); p.lh.position.lerpVectors(p.lh0, v1.set(-0.06, 0.02, 0.05), a); once(r, 'o', t, 0.08, () => Snd.metal(980, 0.7, 0.05)); once(r, 'e', t, 0.26, () => { g.p.ej = [0, 0, 0]; for (let i = g.mag; i < magOf(g); i++) eject(g); g.p.ej = null; }); once(r, 'i', t, 0.62, () => { fill(g, 99); for (let i = 0; i < 3; i++) Snd.metal(1150, 0.45, 0.04, i * 0.05); }); once(r, 'c', t, 0.86, () => { Snd.metal(1250, 1.1, 0.07); g.spin += 6; S.vroll += 2; }); }
  if (t >= 1) g.rel = null;
}

/* ---------- player ---------- */
const keys = {}, mouse = { l: false, r: false, lp: false }; let pad = null, padPrev = [];
function hurt(n, from) { if (G.mode !== 'play') return; P.hp -= n; P.hurtT = 0; Snd.hurt(); S.shake = 1; S.vroll += rnd(-1, 1) * 5; S.vp -= 1.2; rumble(0.9, 0.5, 180); const a = Math.atan2(from.x - P.pos.x, from.z - P.pos.z) - P.yaw; $('dir').style.transform = `rotate(${Math.PI - a}rad)`; $('dir').style.opacity = 1; if (P.hp <= 0) over(); }
function rumble(s, w, ms) { try { if (pad && pad.vibrationActuator) pad.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: s, weakMagnitude: w }); } catch (e) {} }
const free = (x, z) => { const r = 0.32; for (const [a, b] of [[r, r], [r, -r], [-r, r], [-r, -r]]) if (solidP(at(x + a, z + b))) return false; return true; };
function readPad() { pad = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(p => p && p.connected && p.mapping === 'standard') || null; const b = pad ? pad.buttons.map(x => x.value > 0.4) : [], hit = i => b[i] && !padPrev[i]; const o = { b, hit, ax: 0, ay: 0, lx: 0, ly: 0 }; if (pad) { const dz = v => Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86; o.ax = dz(pad.axes[0]); o.ay = dz(pad.axes[1]); o.lx = dz(pad.axes[2]); o.ly = dz(pad.axes[3]); } o.end = () => padPrev = b; return o; }
function playerStep(dt, rdt, pd) {
  const g = cur(), ln = Math.hypot(pd.lx, pd.ly), aim = lerp(1, 0.48, P.ads); if (ln) { const c = ln * ln * 3.1 * save.set.sens * aim * rdt; P.yaw -= pd.lx / ln * c; P.pitch = clamp(P.pitch - pd.ly / ln * c * 0.75, -1.5, 1.5); }
  let mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + pd.ax, mz = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0) + pd.ay; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; } if (G.shop) mx = mz = 0;
  const wantAds = (mouse.r || pd.b[6]) && !G.shop && !(g.rel && !['tube', 'clip5'].includes(g.def.load)) && P.swap <= 0 && P.melee <= 0, spr = (keys.ShiftLeft || pd.b[10]) && mz < -0.4 && !wantAds && !g.rel && P.melee <= 0 && g.cool <= 0;
  P.ads += ((wantAds && !g.rel ? 1 : 0) - P.ads) * Math.min(1, dt * 15); P.sprint += ((spr ? 1 : 0) - P.sprint) * Math.min(1, dt * 11); const sp = lerp(3.5, 5.5, P.sprint) * lerp(1, 0.58, P.ads) * (g.def.slow || 1), s = Math.sin(P.yaw), c = Math.cos(P.yaw), tx = (mx * c + mz * s) * sp, tz = (-mx * s + mz * c) * sp, ac = Math.min(1, dt * 12); P.vel.x += (tx - P.vel.x) * ac; P.vel.z += (tz - P.vel.z) * ac;
  const X = P.pos.x + P.vel.x * dt, Z = P.pos.z + P.vel.z * dt; if (free(X, P.pos.z)) P.pos.x = X; else P.vel.x = 0; if (free(P.pos.x, Z)) P.pos.z = Z; else P.vel.z = 0;
  const v = Math.hypot(P.vel.x, P.vel.z); P.bob += v * dt; P.stepAcc += v * dt; if (P.stepAcc > 1.75) { P.stepAcc = 0; Snd.step(); }
  // fight
  g.cool -= dt; P.swap -= dt; const trig = (mouse.l || pd.b[7]) && !G.shop, press = trig && !mouse.lp; mouse.lp = trig;
  if (trig && P.melee <= 0 && P.swap <= 0.1 && P.sprint < 0.35) { if (g.rel && g.mag > 0 && press) { if (['tube', 'clip5'].includes(g.def.load)) g.rel.stop = true; } else if (!g.rel && g.cool <= 0 && g.cyc >= 1 && (press || g.def.auto || g.buf)) { g.buf = false; if (g.mag > 0) fire(g); else if (press) { Snd.metal(1700, 0.4, 0.03); if (g.res > 0) startReload(g); else say('Out of rounds', 'Buy more at the workbench'); } } else if (press && g.cool < 0.22) g.buf = true; }
  else if (g.buf && g.cool <= 0 && g.cyc >= 1 && !g.rel) { g.buf = false; if (g.mag > 0) fire(g); } if (trig && P.sprint > 0.3) keys.ShiftLeft = false;
  if (P.melee > 0) { P.melee -= dt; if (!P.meleeHit && P.melee < 0.3) { P.meleeHit = true; const f = v1.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)); let best = null, bd = 2.1; for (const E of G.enemies) if (!E.dead) { const x = E.g.position.x - P.pos.x, z = E.g.position.z - P.pos.z, d = Math.hypot(x, z); if (d < bd && (x * f.x + z * f.z) / d > 0.55) { bd = d; best = E; } } if (best) { const p = best.g.position.clone(); p.y = 1.2; best.plate > 0 ? damage(best, 90, 'plate', f.clone(), p) : damage(best, 85, 'body', f.clone(), p); best.stag = 0.6; G.stop = 0.06; S.shake = 0.6; rumble(0.8, 0.8, 90); } } }
  P.hurtT += dt; if (P.hurtT > 4 && P.hp < 100 && G.heat > 20) P.hp = Math.min(100, P.hp + dt * 22); if (P.hp < 35 && (G.beat -= dt) < 0) { G.beat = 0.95; Snd.beat(); }
}
function melee() { if (P.melee > 0 || G.shop) return; cur().rel = null; P.melee = 0.46; P.meleeHit = false; Snd.hiss(Snd.ctx ? Snd.ctx.currentTime : 0, 'bandpass', 700, 1700, 1.2, 0.35, 0.16, [Snd.bus]); }
if (!Snd.hissSafe) { const h = Snd.hiss; Snd.hiss = function () { if (this.ctx) h.apply(this, arguments); }; Snd.hissSafe = 1; }

/* ---------- things you can use ---------- */
const near = (c, r) => Math.hypot(P.pos.x - c.x, P.pos.z - c.z) < r;
function target() {
  for (const s of shutters) if (s.planks < 5 && near(s.c, 1.75)) return { text: P.scrap > 0 ? `Hold to nail up a plank · 1 scrap (${s.planks}/5)` : 'No scrap for planks', hold: s };
  for (const d of doors) if (!d.open) for (const c of d.cells) if (near(c, 1.7)) return { text: `Cut open the ${d.wing} · ${d.cost} scrap`, act() { if (!pay(d.cost)) return; d.open = true; d.cells.forEach(c => c.t = '.'); d.meshes.forEach(m => m.visible = false); Snd.wood(0.9); Snd.metal(240, 1.3, 0.4); flowT = 0; } };
  if (near(FURN, 1.75)) return G.heat > 92 ? { text: 'The furnace is roaring' } : { text: 'Feed the furnace · 10 scrap', act() { if (!pay(10)) return; G.heat = Math.min(100, G.heat + 34); Snd.hiss(Snd.ctx && Snd.ctx.currentTime, 'lowpass', 1600, 200, 0.7, 0.9, 0.5, [Snd.bus]); for (let i = 0; i < 8; i++) puff(FURN.x + rnd(-0.4, 0.4), 1.1, FURN.z + rnd(-0.4, 0.4), 0.4, 0.7, 0xff9a40, 0.5, 1.4); } };
  if (near(BENCH, 1.75)) return { text: 'Open the workbench', act() { openShop(); } };
  if (near(TUNE, 1.75)) { const g = cur(); return g.tuned ? { text: `The ${g.def.name} is already tuned` } : { text: `Tune the ${g.def.name} · 200 scrap`, act() { if (!pay(200)) return; g.tuned = true; g.mag = magOf(g); g.res = Math.round(g.def.res * 1.5); g.body.traverse(o => { if (o.material === M.steel) o.material = M.tune || (M.tune = new T.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.95, roughness: 0.22 })); }); hud(); Snd.sting(true); say(`${g.def.name}, tuned`, 'Harder hits, bigger load, faster reload'); } }; }
  if (near(VALVE, 1.75)) return G.valve > 0 ? { text: `Boiler pressure building · ${Math.ceil(G.valve)}s` } : { text: 'Vent steam into the hall · 45 scrap', act() { if (!pay(45)) return; G.valve = 60; Snd.steam(); S.shake = 1; for (let i = 0; i < 26; i++) puff(rnd(cell(9, 0).x, cell(15, 0).x), rnd(0.3, 1.9), rnd(cell(0, 1).z, cell(0, 11).z), 2.4, rnd(1, 2.2), 0xf2f6ff, 0.6, 0.6); for (const E of G.enemies) if (!E.dead) { const p = E.g.position; if (p.x > cell(9, 0).x - 1 && p.x < cell(15, 0).x + 1 && at(p.x, p.z).t !== 'o') { const d = new V3(p.x - FURN.x, 0, p.z - FURN.z).normalize(); E.kind === 'caller' ? damage(E, 400, 'body', d, p.clone().setY(1.2)) : (E.plate = 0, E.pm && (E.pm.visible = false), kill(E, d, false)); } } } };
  return null;
}
function pay(n) { if (P.scrap < n) { Snd.no(); say('Not enough scrap', `You need ${n - P.scrap} more`); return false; } P.scrap -= n; Snd.buy(); hud(); return true; }
const ammoCost = d => Math.max(12, Math.round(d.cost * 0.2)), rows = () => [{ id: 'warden', ammo: true }, ...RACK.map(id => ({ id, ammo: P.guns.some(g => g.id === id) }))].filter(r => r.id !== 'warden' || P.guns.some(g => g.id === 'warden'));
function openShop() { G.shop = true; G.sel = Math.min(G.sel, rows().length - 1); $('shop').hidden = false; drawShop(); }
function closeShop() { G.shop = null; $('shop').hidden = true; }
function drawShop() { $('rows').innerHTML = rows().map((r, i) => { const d = GUNS[r.id], c = r.ammo ? ammoCost(d) : d.cost; return `<li class="${i === G.sel ? 'on' : ''} ${P.scrap < c ? 'poor' : ''}"><b>${d.name}</b><span>${d.cal}</span><i>${r.ammo ? 'Refill rounds' : d.mag + ' rounds'}</i><em>${c}</em></li>`; }).join(''); }
function shopMove(n) { const l = rows().length; G.sel = (G.sel + n + l) % l; Snd.metal(1300, 0.25, 0.02); drawShop(); }
function shopBuy() { const r = rows()[G.sel], d = GUNS[r.id], c = r.ammo ? ammoCost(d) : d.cost; if (r.ammo) { const g = P.guns.find(x => x.id === r.id), full = Math.round(d.res * (g.tuned ? 1.5 : 1)); if (g.res >= full) { Snd.no(); return; } if (!pay(c)) return; g.res = full; } else { if (!pay(c)) return; const g = give(r.id); if (P.guns.length < 2) { P.guns.push(g); cur().root.visible = false; P.slot = 1; } else { vs.remove(cur().root); P.guns[P.slot] = g; } g.root.visible = true; P.swap = 0.42; closeShop(); } hud(); if (G.shop) drawShop(); }
function use() { if (G.shop) return shopBuy(); const t = target(); if (t && t.act) t.act(); }

/* ---------- waves ---------- */
function nextWave() { G.wave++; G.lull = 0; G.toSpawn = Math.round(5 + G.wave * 3.2); G.spawnT = 1; G.callerDue = G.wave % 5 === 0; Snd.sting(false); say(`Wave ${G.wave}`, G.wave === 1 ? 'They come through the shutters' : G.wave === 3 ? 'Skitters: low and quick' : G.wave === 4 ? 'Bulwarks: break the ice plate or go for the head' : ''); hud(); }
function pick() { const w = G.wave, r = Math.random(); return w >= 4 && r < Math.min(0.2, 0.06 + w * 0.012) ? 'bulwark' : w >= 3 && r < 0.42 ? 'skitter' : 'drifter'; }
function waveStep(dt) {
  if (G.lull > 0) { G.lull -= dt; if (G.lull <= 0) nextWave(); return; } const alive = G.enemies.filter(E => !E.dead).length;
  if (G.toSpawn > 0 && alive < 20 && (G.spawnT -= dt) <= 0) { G.spawnT = Math.max(0.35, 1.9 - G.wave * 0.12); G.toSpawn--; spawnEnemy(G.callerDue ? 'caller' : pick()); G.callerDue = false; }
  if (G.toSpawn <= 0 && !alive) { G.lull = 20; Snd.sting(true); if (G.wave > save.best) { save.best = G.wave; store(); } P.scrap += 10; say('Quiet, for now', `Wave ${G.wave} held · +10 scrap · press N to start early`); hud(); }
}

/* ---------- screen ---------- */
let sayT = 0, markT = 0; const say = (a, b) => { $('say').innerHTML = `<b>${a}</b>${b ? `<span>${b}</span>` : ''}`; $('say').className = 'on'; sayT = 3.2; };
function mark(k) { const m = $('mark'); m.className = k; void m.offsetWidth; m.classList.add('go'); markT = 0.22; }
function hud() { const g = cur(); if (!g) return; $('mag').textContent = g.mag; $('mag').className = g.mag <= Math.max(1, magOf(g) * 0.25) ? 'low' : ''; $('res').textContent = g.res; $('gname').textContent = g.def.name + (g.tuned ? ' · tuned' : ''); $('cal').textContent = g.def.cal; $('scrap').textContent = P.scrap; $('wave').textContent = G.wave || ''; }
let last = {}; const css = (id, k, v) => { if (last[id + k] !== v) { last[id + k] = v; $(id).style[k] = v; } }, txt = (id, v) => { if (last[id] !== v) { last[id] = v; $(id).textContent = v; } };
function screen(dt) {
  if (sayT > 0 && (sayT -= dt) <= 0) $('say').className = ''; const gap = Math.round(6 + (S.bloom * 9 + Math.hypot(P.vel.x, P.vel.z) * 1.6 + cur().def.spread * 260)); css('cross', 'opacity', P.ads > 0.4 || P.sprint > 0.5 || G.shop ? '0' : '1'); css('cross', 'width', gap * 2 + 'px'); css('cross', 'height', gap * 2 + 'px');
  css('heat', 'width', Math.round(G.heat) + '%'); css('heatw', 'color', G.heat < 25 ? '#8fe6ff' : ''); css('blood', 'opacity', (clamp(1 - P.hp / 100, 0, 1) * 0.95).toFixed(2)); css('frost', 'opacity', clamp(1 - G.heat / 35, 0, 1).toFixed(2)); $('dir').style.opacity = Math.max(0, 1 - P.hurtT * 1.3);
  if (G.pop && G.pop.t > 0) { G.pop.t -= dt; txt('pop', `+${G.pop.n}${G.pop.head ? ' headshot' : ''}`); css('pop', 'opacity', Math.min(1, G.pop.t * 3).toFixed(2)); }
  const t = G.shop ? null : target(); txt('use', t ? (t.act || (t.hold && P.scrap > 0) ? (pad ? '[X] ' : '[E] ') : '') + t.text : ''); txt('left', G.lull > 0 ? `Next wave in ${Math.ceil(G.lull)}` : `${G.toSpawn + G.enemies.filter(E => !E.dead).length} left`);
}

/* ---------- frame ---------- */
const spring = (x, v, k, d, dt) => { S[v] += (-k * S[x] - d * S[v]) * dt; S[x] += S[v] * dt; };
function step(rdt) {
  const pd = readPad(); let dt = rdt; if (G.stop > 0) { G.stop -= rdt; dt = rdt * 0.06; } G.time += dt; // hit-stop: the world freezes for a blink on a heavy kill
  if (G.mode === 'play') {
    if (pd.hit(9)) { pause(); pd.end(); return; } if (G.shop) { if (pd.hit(12)) shopMove(-1); if (pd.hit(13)) shopMove(1); if (pd.hit(0)) shopBuy(); if (pd.hit(1)) closeShop(); if (!near(BENCH, 2.4)) closeShop(); } else { if (pd.hit(2)) { const t = target(); t && t.act ? t.act() : startReload(cur()); } if (pd.hit(3)) equip(P.slot ? 0 : 1); if (pd.hit(11) || pd.hit(5)) melee(); if (pd.hit(12) && G.lull > 1) G.lull = 0.01; }
    if ((flowT -= dt) <= 0) { flowT = 0.22; flowField(); } playerStep(dt, rdt, pd); G.dim = 0; G.enemies = G.enemies.filter(E => enemyStep(E, dt) || (scene.remove(E.g), false)); if (G.mode !== 'play') { pd.end(); return; } waveStep(dt);
    G.heat = Math.max(0, G.heat - dt * (G.wave ? 0.52 + G.wave * 0.02 : 0)); if (G.heat <= 0 && P.hp > 25) { P.hp -= dt * 3; P.hurtT = 2; } if (G.valve > 0) G.valve -= dt;
    const t = target(); if (t && t.hold && (keys.KeyE || pd.b[2]) && P.scrap > 0 && !G.shop) { if ((G.repair += dt) > 0.5) { G.repair = 0; t.hold.meshes[t.hold.planks].visible = true; t.hold.planks++; P.scrap--; Snd.wood(0.8); Snd.metal(1500, 0.5, 0.05, 0.02); S.shake = 0.2; hud(); } } else G.repair = 0;
    screen(rdt); if (Math.random() < rdt * 7 * G.heat / 100) Snd.crackle(0.22 / (1 + Math.hypot(P.pos.x - FURN.x, P.pos.z - FURN.z) * 0.4));
  }
  [shards, chips, cases, hulls].forEach(p => p.step(dt)); puffs.forEach(p => { if (p.life > 0) { p.life -= dt; const k = 1 - p.life / p.max; p.s.scale.setScalar(p.size * (0.5 + k * 1.3)); p.s.position.y += p.vy * dt; p.s.material.opacity = p.op * (1 - k); if (p.life <= 0) p.s.visible = false; } }); tracers.forEach(o => { o.material.opacity = Math.max(0, o.material.opacity - rdt * 9); o.visible = o.material.opacity > 0; });
  for (let i = 0; i < SN; i++) { sp[i * 3 + 1] -= dt * 2.2; sp[i * 3] += dt * 2.6; if (sp[i * 3 + 1] < 0) flake(i); else if (i % 8 === (G.f & 7) && inside(sp[i * 3], sp[i * 3 + 2])) flake(i); } G.f = (G.f || 0) + 1; snowPts.geometry.attributes.position.needsUpdate = true;
  const h = (0.35 + G.heat / 100 * 0.65) * (G.dim ? 0.55 : 1); lights.fire.intensity = 17 * h * (0.85 + Math.sin(G.time * 11) * 0.07 + Math.sin(G.time * 23.7) * 0.08); mat.glow.color.setRGB(1.6 * h, 0.62 * h * h, 0.14 * h); lights.lamps.forEach((l, i) => l.intensity = l.userData.b * h * (G.dim && Math.sin(G.time * 17 + i * 3) > 0.6 ? 0.3 : 1)); lights.wheel.rotation.z = G.valve * 2;
  view(rdt, dt); pd.end();
}
function view(rdt, dt) {
  if (G.mode === 'menu') { const a = G.time * 0.07; cam.position.set(FURN.x + Math.cos(a) * 3.6, 1.75, FURN.z + Math.sin(a) * 4.4); cam.lookAt(FURN.x, 1.1, FURN.z); wflash.intensity = 0; return; }
  const n = Math.max(1, Math.ceil(rdt / 0.006)); for (let i = 0; i < n; i++) { const t = rdt / n; spring('pitch', 'vp', 210, 21, t); spring('yaw', 'vy', 210, 21, t); spring('kz', 'vkz', 330, 24, t); spring('kr', 'vkr', 260, 20, t); spring('roll', 'vroll', 170, 14, t); }
  S.fov *= Math.exp(-rdt * 13); S.shake *= Math.exp(-rdt * 7); S.bloom *= Math.exp(-rdt * 5.5); S.swx += (0 - S.swx) * Math.min(1, rdt * 9); S.swy += (0 - S.swy) * Math.min(1, rdt * 9);
  const g = cur(), d = g.def, a = ease(clamp(P.ads, 0, 1)), v = Math.hypot(P.vel.x, P.vel.z), bx1 = Math.sin(P.bob * 1.8) * Math.min(1, v / 4), by1 = Math.abs(Math.cos(P.bob * 1.8)) * Math.min(1, v / 4), k = save.set.shake, sh = S.shake * S.shake * 0.014 * k;
  cam.position.set(P.pos.x, 1.64 + by1 * 0.035 * (1 - a * 0.7), P.pos.z); cam.rotation.set(P.pitch + S.pitch * 0.62 * k + rnd(-sh, sh), P.yaw + S.yaw * 0.5 * k + rnd(-sh, sh), S.roll * 0.05 * k - bx1 * 0.004); const fov = lerp(save.set.fov + P.sprint * 5, d.ads * save.set.fov / 78, a) + S.fov * k; if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  gunAnim(g, dt); const r = g.root, sw = clamp(P.swap / 0.42, 0, 1), ml = clamp(P.melee / 0.46, 0, 1), s = P.sprint, long = d.load === 'cylinder' ? 0 : 1;
  r.position.set(lerp(0.105 + bx1 * 0.009, bx1 * 0.0012, a) + S.swx * 0.02 * (1 - a * 0.8) - s * 0.03, lerp(-0.125 - by1 * 0.009, -d.sight, a) + S.swy * 0.02 * (1 - a * 0.8) - sw * 0.24 - s * 0.03 - ml * 0.2, lerp(long ? -0.3 : -0.36, long ? -0.3 : -0.38, a) + S.kz * lerp(1, 0.72, a)); r.position.y += Math.sin(G.time * 1.6) * 0.0014 * (1 - a * 0.7);
  r.rotation.set(S.kr * lerp(0.42, 0.13, a) + S.swy * 0.05 - sw * 0.7 - s * 0.16, S.swx * 0.07 + s * 0.62 + lerp(0.035, 0, a), S.roll * lerp(0.09, 0.03, a) + S.swx * 0.05 + s * 0.14);
  g.flash -= rdt; const on = g.flash > 0, m = g.p.muz; flash.visible = on; if (on) { r.updateMatrixWorld(true); flash.position.set(m[0], m[1], m[2]).applyMatrix4(r.matrixWorld); flash.scale.setScalar((0.13 + d.kick * 0.055) * rnd(0.8, 1.25) * (d.shell ? 1.25 : 1)); flash.material.rotation = rnd(0, 6); flash.material.color.set(g.tuned ? 0xffc0ff : 0xffffff); vflash.position.copy(flash.position); wflash.position.copy(muzzle(g)); } vflash.intensity = on ? 1.4 : 0; wflash.intensity = on ? 22 + d.kick * 14 : wflash.intensity * Math.exp(-rdt * 45);
  hatchet.visible = P.melee > 0; if (hatchet.visible) { const t = 1 - P.melee / 0.46, w = ease(clamp(t / 0.35, 0, 1)), o = ease(clamp((t - 0.3) / 0.25, 0, 1)); hatchet.position.set(0.24 - o * 0.34, 0.02 + w * 0.08 - o * 0.22, -0.42 - o * 0.08); hatchet.rotation.set(1.2 * w - 1.7 * o, 0.3 + o * 0.7, -0.2 + o * 0.8); }
}
function draw() { R.clear(); R.render(scene, cam); if (G.mode === 'play' || G.mode === 'pause') { R.clearDepth(); R.render(vs, vcam); } }
let prev = 0, manual = false; function loop(t) { requestAnimationFrame(loop); if (manual) return; const dt = Math.min(0.05, (t - prev) / 1000 || 0.016); prev = t; if (G.mode === 'pause' || G.mode === 'over') { const p = readPad(); if (p.hit(9) || p.hit(0)) G.mode === 'pause' ? resume() : begin(); p.end(); } else step(dt); draw(); }

/* ---------- menus ---------- */
const show = id => ['menu', 'paused', 'over'].forEach(x => $(x).hidden = x !== id);
function begin() {
  Snd.init(); Snd.ctx.resume(); Snd.ambient(); G.enemies.forEach(E => scene.remove(E.g)); P.guns.forEach(g => vs.remove(g.root)); Object.assign(G, { mode: 'play', wave: 0, toSpawn: 0, lull: 14, heat: 100, kills: 0, heads: 0, shots: 0, hits: 0, valve: 0, enemies: [], stop: 0, pop: null }); Object.assign(P, { hp: 100, scrap: 30, yaw: 0, pitch: 0, slot: 0, guns: [give('warden')], swap: 0.42, melee: 0, hurtT: 9, ads: 0, sprint: 0 }); P.pos.set(cell(12, 8).x, 0, cell(12, 8).z); P.vel.set(0, 0, 0); cur().root.visible = true; closeShop();
  shutters.forEach(s => { s.planks = 5; s.meshes.forEach(m => m.visible = true); }); doors.forEach(d => { d.open = false; d.cells.forEach(c => c.t = 'd'); d.meshes.forEach(m => m.visible = true); }); flowT = 0; flowField(); save.nights++; store(); show(''); $('hud').hidden = false; hud(); say('Hold the station', 'Keep the furnace fed. Buy guns at the green bench.'); lock();
}
function lock() { try { const p = $('c').requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(() => { const q2 = $('c').requestPointerLock(); if (q2 && q2.catch) q2.catch(() => {}); }); } catch (e) {} }
function pause() { if (G.mode !== 'play') return; G.mode = 'pause'; closeShop(); mouse.l = mouse.r = false; for (const k in keys) keys[k] = false; show('paused'); if (document.pointerLockElement) document.exitPointerLock(); }
function resume() { if (G.mode !== 'pause') return; G.mode = 'play'; show(''); lock(); }
function over() { G.mode = 'over'; Snd.sting(false); save.kills += G.kills; save.heads += G.heads; const held = Math.max(0, G.wave - 1), best = held >= save.best && held > 0; store(); $('sum').innerHTML = [['Waves held', held], ['Rimed shattered', G.kills], ['Headshots', G.heads], ['Shots on target', G.shots ? Math.min(100, Math.round(G.hits / G.shots * 100)) + '%' : '–']].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); $('ot').textContent = best ? 'Your best night yet' : 'The station went dark'; show('over'); $('hud').hidden = true; if (document.pointerLockElement) document.exitPointerLock(); }
function settings() { document.querySelectorAll('[data-s]').forEach(i => { const k = i.dataset.s; i.type === 'checkbox' ? i.checked = save.set[k] : i.value = save.set[k]; i.oninput = () => { save.set[k] = i.type === 'checkbox' ? i.checked : +i.value; document.querySelectorAll(`[data-s="${k}"]`).forEach(j => { if (j !== i) j.type === 'checkbox' ? j.checked = i.checked : j.value = i.value; }); apply(); store(); }; }); apply(); $('best').textContent = save.best ? `Best night: ${save.best} ${save.best === 1 ? 'wave' : 'waves'} held` : 'No nights held yet'; }
function apply() { Snd.vol = save.set.vol; if (Snd.master) Snd.master.gain.value = save.set.vol; R.shadowMap.enabled = save.set.high; lights.lamps.forEach(l => { if (l.isSpotLight) l.castShadow = save.set.high; }); size(); }
$('start').onclick = begin; $('again').onclick = begin; $('back').onclick = resume; $('quit').onclick = () => { G.mode = 'menu'; $('hud').hidden = true; G.enemies.forEach(E => scene.remove(E.g)); G.enemies = []; settings(); show('menu'); };
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && G.mode === 'play') pause(); }); addEventListener('blur', () => { if (G.mode === 'play' && !manual) pause(); });
addEventListener('mousemove', e => { if (G.mode !== 'play' || !document.pointerLockElement) return; const k = 0.0021 * save.set.sens * lerp(1, 0.55, P.ads); P.yaw -= e.movementX * k; P.pitch = clamp(P.pitch - e.movementY * k, -1.5, 1.5); S.swx = clamp(S.swx - e.movementX * 0.012, -1.4, 1.4); S.swy = clamp(S.swy + e.movementY * 0.012, -1.4, 1.4); });
addEventListener('mousedown', e => { if (G.mode !== 'play') return; if (!document.pointerLockElement) { if (e.target === $('c')) lock(); return; } if (e.button === 0) { if (G.shop) shopBuy(); else mouse.l = true; } if (e.button === 2) mouse.r = true; }); addEventListener('mouseup', e => { if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; }); addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', e => { if (G.mode !== 'play') return; G.shop ? shopMove(Math.sign(e.deltaY)) : equip(P.slot ? 0 : 1); }, { passive: true });
addEventListener('keydown', e => { if (G.mode !== 'play') return; if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (e.repeat) return; keys[e.code] = true; const k = e.code; if (G.shop) { if (k === 'KeyW' || k === 'ArrowUp') shopMove(-1); if (k === 'KeyS' || k === 'ArrowDown') shopMove(1); if (k === 'KeyE' || k === 'Enter') shopBuy(); if (k === 'KeyQ' || k === 'Tab') closeShop(); return; }
  if (k === 'KeyR') startReload(cur()); if (k === 'KeyE') use(); if (k === 'KeyV' || k === 'KeyF') melee(); if (k === 'Digit1') equip(0); if (k === 'Digit2') equip(1); if (k === 'KeyQ') equip(P.slot ? 0 : 1); if (k === 'KeyN' && G.lull > 1) G.lull = 0.01; if (k === 'KeyP') pause(); }); addEventListener('keyup', e => keys[e.code] = false);
settings(); size(); show('menu'); requestAnimationFrame(loop);
