/* Counterweight: the field, the light, the people and the shared drawing kit. */
import { MAN } from "./sim.js?v=2";
export const T = window.THREE, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, rad = d => d * Math.PI / 180, $ = id => document.getElementById(id);
export let gl;
try { gl = new T.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('go').textContent = 'This browser can’t draw 3D'; throw e; }
export const small = Math.min(innerWidth, innerHeight) < 560;
gl.outputEncoding = T.sRGBEncoding; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
export const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 1, 900), col = h => new T.Color(h).convertSRGBToLinear();
scene.fog = new T.Fog(col('#d9dcc4'), 130, 520);
export const mat = (h, o = {}) => new T.MeshStandardMaterial({ color: col(h), roughness: .9, ...o });
export const paint = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
const SKIES = [['#3f8fc4', '#9dcfe0', '#f3e3b8', '#f6d79a'], ['#5a8fb5', '#b9cfd0', '#e9dcc0', '#e8cfa5'], ['#5f6fa8', '#d59a8a', '#f4c07a', '#f7d38a']].map(c => paint(4, 256, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); [0, .5, .78, 1].forEach((a, i) => s.addColorStop(a, c[i])); g.fillStyle = s; g.fillRect(0, 0, w, h); }));
const moonSky = paint(4, 256, (g, w, h) => { g.fillStyle = '#0d1020'; g.fillRect(0, 0, w, h); });
export function setSky(i, world) { scene.background = world === 'Moon' ? moonSky : SKIES[i]; scene.fog.color.copy(col(world === 'Moon' ? '#3a3f55' : world === 'Jupiter' ? '#d9a071' : ['#d9dcc4', '#d5d6c4', '#e6c39a'][i])); }
scene.add(new T.HemisphereLight(col('#cfe6f5'), col('#6b6a3a'), .75));
export const sun = new T.DirectionalLight(col('#ffe2ad'), 1.5); sun.position.set(-10, 60, 55); sun.target.position.set(38, 0, 0); sun.castShadow = true; sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 40, bottom: -30, near: 5, far: 160 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; scene.add(sun, sun.target);

export const box = new T.BoxGeometry(1, 1, 1), ball = new T.SphereGeometry(1, 20, 14), cyl = new T.CylinderGeometry(1, 1, 1, 12), cone = new T.ConeGeometry(1, 1, 8);
export const add = (geo, m, x, y, z, sx, sy, sz, into = scene, cast = true) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = cast; o.receiveShadow = true; into.add(o); return o; };
let seed = 7; export const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
{
  const grass = paint(256, 256, (g, w, h) => { g.fillStyle = '#7f9a45'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = ['#8fab50', '#6f8a3a', '#9ab65b', '#76913e'][i % 4]; g.fillRect(rnd() * w, rnd() * h, 2, 3 + rnd() * 5); } }); grass.wrapS = grass.wrapT = T.RepeatWrapping; grass.repeat.set(70, 40);
  const floor = new T.Mesh(new T.PlaneGeometry(1000, 520), new T.MeshStandardMaterial({ map: grass, roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.position.set(40, 0, -150); floor.receiveShadow = true; scene.add(floor);
  /* a worn dirt strip where the stones land */
  add(box, mat('#a98d57'), 45, .01, 0, 150, .02, 6.5, scene, false);
  const hill = (z, c, base, amp, k) => { const s = new T.Shape(); s.moveTo(-420, -5); for (let x = -420; x <= 500; x += 10) s.lineTo(x, base + Math.sin(x * k + z) * amp + Math.sin(x * k * 2.7 + 1) * amp * .35); s.lineTo(500, -5); const o = new T.Mesh(new T.ShapeGeometry(s), new T.MeshBasicMaterial({ color: col(c) })); o.position.z = z; scene.add(o); };
  hill(-330, '#a9c3bd', 40, 17, .011); hill(-240, '#93b08a', 22, 11, .017); hill(-150, '#7d9b58', 9, 6, .028);
  const leaf = [mat('#4f7434'), mat('#648a3b'), mat('#3f6334')], bark = mat('#5a4029');
  for (let i = 0; i < 46; i++) { const x = -70 + rnd() * 230, z = -26 - rnd() * 90, s = 3 + rnd() * 3.5, m = leaf[i % 3]; add(cyl, bark, x, s * .5, z, .35, s, .35);
    if (i % 3) { add(ball, m, x, s * 1.35, z, s * .62, s * .72, s * .62); add(ball, m, x + s * .4, s * 1.1, z + .5, s * .42, s * .42, s * .42); } else add(cone, m, x, s * 1.35, z, s * .55, s * 2, s * .55); }
  /* the camp behind the trebuchet */
  const stripes = c => paint(128, 32, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fbf1dc' : c; g.fillRect(i * w / 8, 0, w / 8, h); } });
  for (const [x, z, r, c] of [[-13, -12, 4, '#a8211f'], [-4, -17, 3.2, '#d79410'], [-24, -8, 3.6, '#a8211f'], [7, -21, 2.8, '#2f6f8f']]) { const m = new T.MeshStandardMaterial({ map: stripes(c), roughness: 1, side: T.DoubleSide }), g = new T.CylinderGeometry(1, 1.1, 1, 24, 1, true), h = new T.ConeGeometry(1, 1, 24, 1, true); add(g, m, x, r * .5, z, r, r, r); add(h, m, x, r * 1.45, z, r * 1.16, r * .95, r * 1.16); add(cyl, bark, x, r * 2.2, z, .07, r * .8, .07); add(box, mat(c), x + .7, r * 2.45, z, 1.4, .7, .05); }
  for (let i = 0; i < 9; i++) add(ball, mat('#8d8a80'), -8.5 + (i % 5) * 1.2 + (i > 4 ? .6 : 0), i > 4 ? 1.45 : .55, 4.4, .58, .58, .58);
  /* distance boards every 10 metres: read these to judge a shot */
  for (let d = 10; d <= 110; d += 10) { const t = paint(128, 80, (g, w, h) => { g.fillStyle = '#f0e2bf'; g.fillRect(0, 0, w, h); g.lineWidth = 8; g.strokeStyle = '#6b4526'; g.strokeRect(4, 4, w - 8, h - 8); g.fillStyle = '#4a2410'; g.font = '700 54px Georgia'; g.textAlign = 'center'; g.fillText(d, w / 2, 59); }); add(box, new T.MeshStandardMaterial({ map: t }), d, .62, 6.4, 1.9, 1.2, .15); }
  const puff = new T.SpriteMaterial({ map: paint(128, 64, (g, w, h) => { for (const [x, y, r] of [[36, 40, 20], [62, 30, 26], [92, 40, 20]]) { const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, '#fff'); s.addColorStop(.6, '#fffc'); s.addColorStop(1, '#fff0'); g.fillStyle = s; g.fillRect(0, 0, w, h); } }), fog: false, transparent: true, depthWrite: false });
  for (let i = 0; i < 9; i++) { const s = new T.Sprite(puff); s.position.set(-150 + i * 44, 62 + rnd() * 40, -270); s.scale.set(50 + rnd() * 30, 20 + rnd() * 8, 1); scene.add(s); }
}

setSky(0);
export const oak = mat('#8a5a30'), dark = mat('#5e3b1f'), iron = mat('#4d5357', { metalness: .5, roughness: .5 }), rope = mat('#d8c18f'), rock = mat('#99958a'), bronze = mat('#8c6a34', { metalness: .6, roughness: .4 });

/* ---- people */
const skins = ['#e8b48c', '#c98e62', '#8d5a3a', '#f0c8a4'].map(c => mat(c)); let skinI = 0;
export const steel = mat('#b9c0c4', { metalness: .55, roughness: .38 }), black = mat('#1d1713'), white = mat('#fffaf0');
export const gem = new T.OctahedronGeometry(1), goldStar = new T.MeshBasicMaterial({ color: col('#ffd23f') }), dome = new T.SphereGeometry(1, 16, 8, 0, 7, 0, 1.75);
export function person(tunic, trim, foe, who = 'guard') {
  const g = new T.Group(), skin = skins[skinI++ % 4], m = mat(tunic), t = mat(trim), h = MAN.h / 2;
  for (const x of [-.2, .2]) add(box, black, x, -h + .2, 0, .26, .42, .34, g);
  add(cyl, m, 0, -h + .78, 0, .43, .8, .36, g); add(box, t, 0, -h + .78, .3, .16, .8, .14, g); add(cyl, black, 0, -h + .62, 0, .45, .1, .38, g);
  const head = new T.Group(); head.position.y = -h + 1.52; g.add(head); add(ball, skin, 0, 0, 0, .4, .4, .4, head); const eyes = [-.13, .13].map(x => add(ball, black, x - (foe ? .06 : -.06), .02, .37, .055, .08, .04, head, false));
  const hat = new T.Group(); hat.position.y = -h + 1.58; g.add(hat); add(dome, steel, 0, .02, 0, .45, .48, .45, hat); add(box, steel, foe ? -.06 : .06, -.04, .43, .09, .34, .06, hat); add(cone, t, 0, .55, 0, .13, .3, .13, hat);
  const arms = [-1, 1].map(s => { const a = new T.Group(); a.position.set(s * .46, -h + 1.08, 0); add(box, m, 0, -.24, 0, .19, .56, .22, a); add(ball, skin, 0, -.55, 0, .12, .12, .12, a); g.add(a); return a; });
  if (who === 'guard' && foe) { add(cyl, dark, -.62, -h + 1.05, .22, .045, 2.2, .045, g); add(cone, steel, -.62, -h + 2.25, .22, .11, .34, .11, g); const s = add(cyl, t, .46, -h + .85, .34, .36, .1, .36, g); s.rotation.x = Math.PI / 2; add(ball, steel, .46, -h + .85, .4, .1, .1, .08, g); }
  if (who === 'archer') { const b = new T.Mesh(new T.TorusGeometry(.62, .05, 6, 14, Math.PI), dark); b.position.set(-.62, -h + 1.05, .2); b.rotation.z = Math.PI / 2; g.add(b); add(box, rope, -.62, -h + 1.05, .2, .03, 1.24, .03, g); }
  if (who === 'shield') { add(box, t, -.52, -h + .95, .15, .14, 1.55, 1.05, g); add(box, steel, -.61, -h + .95, .15, .05, .2, 1.05, g); add(ball, steel, -.62, -h + .95, .15, .14, .2, .2, g); }
  if (who === 'mason') { add(cyl, dark, -.6, -h + 1.2, .25, .05, 1, .05, g); add(box, iron, -.6, -h + 1.7, .25, .5, .28, .28, g); }
  if (who === 'warden') { add(cyl, oak, -.6, -h + .35, .25, .26, .42, .26, g); add(cyl, mat('#4aa3cf'), -.6, -h + .55, .25, .22, .05, .22, g); }
  if (who === 'rival') { add(box, oak, -.1, -h + .16, .95, 1.5, .2, .5, g); const a = add(box, oak, .1, -h + .65, .95, 1.5, .13, .13, g); a.rotation.z = -.7; add(ball, rock, .62, -h + .2, .95, .2, .2, .2, g); }
  if (who === 'baron') { hat.children.forEach(o => o.visible = false); const c = mat('#f3bd3c', { metalness: .5, roughness: .35 }); add(cyl, c, 0, .18, 0, .42, .2, .42, hat); for (let i = 0; i < 6; i++) add(cone, c, Math.cos(i * 1.05) * .36, .4, Math.sin(i * 1.05) * .36, .1, .26, .1, hat); add(box, black, 0, -.24, .42, .36, .08, .06, hat); }
  return { g, head, hat, arms, eyes, tunic: m, trim: t };
}
