/* Drawing for buildings made of blocks, shared by labs. */
import { MATS } from './sim.js';
const T3 = window.THREE, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lin = h => new T3.Color(h).convertSRGBToLinear();
/* blocks: one drawing call per material */
export const HUES = [['#ff7a63', '#fff4dc', '#c23b3b'], ['#5cc0e8', '#fff4dc', '#2b5f9e'], ['#ffe08a', '#ffffff', '#e0793a'], ['#9fdc8f', '#fff4dc', '#3f8f5a'], ['#d8a6f0', '#ffffff', '#7a4bb0'], ['#ffffff', '#ff9d8a', '#ef5b4c']];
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
let scene; const CAP = 1100, bricks = {}, cube = new T3.BoxGeometry(2, 2, 2);
{ const n = cube.attributes.uv; /* tops and bottoms use a plain corner so windows stay on the walls */ for (let i = 8; i < 16; i++) n.setXY(i, n.getX(i) * .12 + .03, n.getY(i) * .1 + .03); }
export function setup(sc) { scene = sc; for (const m in MATS) for (const w of [0, 1]) { const I = new T3.InstancedMesh(cube, new T3.MeshLambertMaterial({ map: tex(m, w) }), CAP); I.instanceMatrix.setUsage(T3.DynamicDrawUsage); I.castShadow = I.receiveShadow = true; I.frustumCulled = false; I.setColorAt(0, new T3.Color()); I.count = 0; bricks[m + w] = I; scene.add(I); } }
const M4 = new T3.Matrix4(), Q = new T3.Quaternion(), V = new T3.Vector3(), S = new T3.Vector3(), C3 = new T3.Color(), cc = {};
const colour = b => { const k = b.mat + b.hue + b.c; return cc[k] || (cc[k] = lin(b.mat === 'wood' ? (b.c ? HUES[b.hue][2] : TONE.wood) : b.mat === 'steel' ? (b.c ? HUES[b.hue][2] : TONE.steel) : HUES[b.hue][b.c])); };
export function drawBlocks(tank) {
  for (const k in bricks) bricks[k].count = 0; const o = {};
  for (const G of tank.groups) { const r = G.body.rotation(); Q.set(r.x, r.y, r.z, r.w);
    for (const b of G.blocks) { const I = bricks[b.mat + (b.win ? 1 : 0)]; if (I.count >= CAP) continue; tank.where(b, o); M4.compose(V.set(o.x, o.y, o.z), Q, S.set(b.s[0] * .995, b.s[1] * .995, b.s[2] * .995)); /* a swaying floor leans: slide its top sideways */ if (G.shear) M4.elements[4] += G.shear * b.s[1]; I.setMatrixAt(I.count, M4);
      C3.copy(colour(b)).multiplyScalar(b.tint); if (b.stress > .3 && G.fixed) C3.lerp(cRed, clamp(b.stress - .3, 0, .6)); I.setColorAt(I.count++, C3); } }
  for (const k in bricks) { bricks[k].instanceMatrix.needsUpdate = true; bricks[k].instanceColor.needsUpdate = true; }
}
const cRed = lin('#ff3b2a');
