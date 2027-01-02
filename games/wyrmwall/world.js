/* Wyrmwall world: renderer, sky, ground, castle. Front of the wall is z = 0, the enemy comes from -z, walkway at y = 6, weapon platform at y = 10. */
const T = THREE, V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), col = h => new T.Color(h);
/* quality: everything the Fast setting strips out hangs off this */
const LOOK = { fast: false };
const scene = new T.Scene(), canvas = document.getElementById('c');
const R3 = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); R3.toneMapping = T.NoToneMapping; R3.shadowMap.enabled = true; R3.shadowMap.type = T.PCFSoftShadowMap; R3.info.autoReset = false; R3.autoClear = false;
/* ---------- noise ---------- */
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return lerp(lerp(h2(i, j), h2(i + 1, j), f), lerp(h2(i, j + 1), h2(i + 1, j + 1), f), g); };
const fbm = (x, y, o = 4) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * vn(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; a *= .5; } return s; };
const GLN = `
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
#ifdef LOWQ
float fbm(vec2 p){return vn(p)*.62+vn(p*2.6+9.)*.34;}
#else
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec2(17.,9.);a*=.5;}return s;}
#endif
`;
const BUMP = `vec3 bumpN(vec3 N,float h,float k){vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 a=cross(sy,N),b=cross(N,sx);float d=dot(sx,a);vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*b);return normalize(abs(d)*N-k*g);}`;
/* ---------- painted textures: a colour map, and a normal map worked out from the same heights ---------- */
function paint(n, fn, rep, bump = 2.2) {
  const a = document.createElement('canvas'), b = document.createElement('canvas'); a.width = a.height = b.width = b.height = n; const ga = a.getContext('2d'), gb = b.getContext('2d'), A = ga.createImageData(n, n), B = gb.createImageData(n, n), H = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, p = fn(x / n, y / n); H[i] = p[3]; A.data[i * 4] = p[0]; A.data[i * 4 + 1] = p[1]; A.data[i * 4 + 2] = p[2]; A.data[i * 4 + 3] = 255; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, dx = (H[y * n + (x + n - 1) % n] - H[y * n + (x + 1) % n]) * bump, dy = (H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x]) * bump, l = Math.hypot(dx, dy, 1); B.data[i * 4] = (dx / l * .5 + .5) * 255; B.data[i * 4 + 1] = (dy / l * .5 + .5) * 255; B.data[i * 4 + 2] = (1 / l * .5 + .5) * 255; B.data[i * 4 + 3] = 255; }
  ga.putImageData(A, 0, 0); gb.putImageData(B, 0, 0); const t = [a, b].map((q, i) => { const t = new T.CanvasTexture(q); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8; if (!i) t.colorSpace = T.SRGBColorSpace; return t; }); return { map: t[0], normalMap: t[1] };
}
/* noise that tiles */
const tn = (x, y, p) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const q = (a, b) => h2(((a % p) + p) % p + p * 3.7, ((b % p) + p) % p); return lerp(lerp(q(i, j), q(i + 1, j), f), lerp(q(i, j + 1), q(i + 1, j + 1), f), g); };
const tf = (u, v, p, o = 4) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * tn(u * p, v * p, p); p *= 2; a *= .5; } return s; };
function stoneTex(u, v) {
  const rows = 8, cols = 4, w = tf(u, v, 8, 3) - .45; let y = v * rows + w * .12, r = Math.floor(y), x = u * cols + (((r % 2) + 2) % 2) * .5 + w * .1, c = Math.floor(x); const fx = x - c, fy = y - r, e = Math.min(fx * 2.1, (1 - fx) * 2.1, fy, 1 - fy), id = h2(((c % cols) + cols) % cols + 3, ((r % rows) + rows) % rows + 7), g = tf(u, v, 16, 5), big = tf(u, v, 3, 3);
  const m = smooth(.03, .13, e + (g - .5) * .09), tone = (118 + (id - .5) * 46 + (g - .5) * 70) * lerp(.36, 1, m) * (.78 + big * .42), moss = smooth(.52, .66, big + (1 - m) * .1) * .45; return [lerp(tone * 1.03, tone * .62, moss), lerp(tone * .97, tone * .74, moss), lerp(tone * .88, tone * .42, moss), m * (1.1 + id * .5) + g * .9];
}
function woodTex(u, v) { const n = 5, x = u * n, c = Math.floor(x), fx = x - c, e = Math.min(fx, 1 - fx), id = h2(c, 4), gr = tf(u * 1, v * .125 + id, 32, 3), st = Math.sin((u * 60 + gr * 7 + id * 30) * 2) * .5 + .5, m = smooth(.01, .06, e), t = (92 + id * 34 + gr * 52 + st * 16) * lerp(.3, 1, m); return [t * 1.0, t * .84, t * .66, m * 1.1 + gr * .8 + st * .18]; }
function metalTex(u, v) { const g = tf(u, v, 8, 5), s = tf(u * 1, v * .06, 64, 2), t = 150 + g * 60 + s * 40; return [t, t, t, g * .5 + s * .25]; }
function roofTex(u, v) { const r = 10, y = v * r, j = Math.floor(y), x = u * 10 + (j % 2) * .5, c = Math.floor(x), fx = x - c - .5, fy = y - j, id = h2(((c % 10) + 10) % 10, j), g = tf(u, v, 16, 3), e = fy * .9 + Math.abs(fx) * .5, t = (64 + id * 26 + g * 30) * lerp(1, .4, smooth(.72, .98, e)); return [t * .95, t * .96, t * 1.16, (1 - e) * 1.3 + g * .4]; }
const TX = { stone: paint(512, stoneTex, 1, 2.6), wood: paint(256, woodTex, 1, 2.2), metal: paint(128, metalTex, 1, .7), roof: paint(256, roofTex, 1, 2.4) };
/* weather and grime over every solid thing, worked out from where it is in the world */
const WET = { value: 0 };
function grime(m, k = 1) {
  m.onBeforeCompile = s => { s.uniforms.wet = WET; s.vertexShader = 'varying vec3 vW;varying vec3 vWN;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  {vec4 w=vec4(transformed,1.);vec3 wn=objectNormal;
  #ifdef USE_INSTANCING
  w=instanceMatrix*w;wn=mat3(instanceMatrix)*wn;
  #endif
  vW=(modelMatrix*w).xyz;vWN=mat3(modelMatrix)*wn;}`);
    s.fragmentShader = 'varying vec3 vW;varying vec3 vWN;uniform float wet;\n' + GLN + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  
#ifdef LOWQ
 diffuseColor.rgb*=1.-.35*wet;
#else
{float a=fbm(vec2(vW.x+vW.z,vW.y*.8+vW.z*.3)*.34);float up=smoothstep(.5,.95,normalize(vWN).y);diffuseColor.rgb*=mix(1.,.62+.72*a,${k.toFixed(2)});float drip=fbm(vec2((vW.x+vW.z)*1.6,vW.y*.12));diffuseColor.rgb*=1.-${(.4 * k).toFixed(2)}*smoothstep(.5,.75,drip)*(1.-up);diffuseColor.rgb*=1.-.38*wet;float ft=smoothstep(.0,2.6,vW.y);diffuseColor.rgb*=mix(1.,.5+.5*ft,step(vW.y,9.)*(1.-up));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.8,.5),(1.-ft)*smoothstep(.45,.7,a)*.8);}
#endif
`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.28,wet*.75*smoothstep(-.2,.9,normalize(vWN).y));'); };
  m.customProgramCacheKey = () => 'grime' + k; return m;
}
const std = o => new T.MeshStandardMaterial(o);
const MAT = { stone: grime(std({ ...TX.stone, roughness: .92, vertexColors: true })), wood: grime(std({ ...TX.wood, roughness: .85, vertexColors: true }), .7), metal: std({ ...TX.metal, metalness: .85, roughness: .42, vertexColors: true }), roof: grime(std({ ...TX.roof, roughness: .8, vertexColors: true }), .6), flat: std({ roughness: .85, vertexColors: true, side: T.DoubleSide }), glow: new T.MeshBasicMaterial({ vertexColors: true }) };
MAT.stone.normalScale.set(1.25, 1.25);
/* ---------- a small modelling kit: shapes go into one big mesh per material ---------- */
const UNIT = { box: new T.BoxGeometry(1, 1, 1).toNonIndexed() };
class Kit {
  constructor() { this.b = {}; this.M = new T.Matrix4(); this.st = []; }
  push(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { this.st.push(this.M.clone()); this.M.multiply(new T.Matrix4().compose(V3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), V3(1, 1, 1))); return this; }
  pop() { this.M = this.st.pop(); return this; }
  geo(mat, g, c = 0xffffff, k = .5, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s) {
    const L = new T.Matrix4().compose(V3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), s || V3(1, 1, 1)), M = this.M.clone().multiply(L), N = new T.Matrix3().getNormalMatrix(M), q = g.index ? g.toNonIndexed() : g, P = q.attributes.position, Nn = q.attributes.normal, o = this.b[mat] = this.b[mat] || { p: [], n: [], u: [], c: [] }, v = V3(), n = V3(), C = c.isColor ? c : col(c), sc = V3().setFromMatrixScale(L);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); n.fromBufferAttribute(Nn, i); const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z), lx = v.x * sc.x + x, ly = v.y * sc.y + y, lz = v.z * sc.z + z; if (ay > ax && ay > az) o.u.push(lx * k, lz * k); else if (g.userData.r) o.u.push(q.attributes.uv.getX(i) * Math.max(1, Math.round(6.283 * g.userData.r * k)), ly * k); else if (ax > az) o.u.push(lz * k, ly * k); else o.u.push(lx * k, ly * k); v.applyMatrix4(M); n.applyMatrix3(N).normalize(); o.p.push(v.x, v.y, v.z); o.n.push(n.x, n.y, n.z); o.c.push(C.r, C.g, C.b); } return this;
  }
  box(mat, w, h, d, x, y, z, c, k = .25, rx = 0, ry = 0, rz = 0) { return this.geo(mat, UNIT.box, c, k, x, y, z, rx, ry, rz, V3(w, h, d)); }
  cyl(mat, r0, r1, h, x, y, z, c, k = .25, n = 14, rx = 0, ry = 0, rz = 0, open = false) { const g = new T.CylinderGeometry(r0, r1, h, n, 1, open); if (mat === 'stone' || mat === 'roof') g.userData.r = Math.max(r0, r1); return this.geo(mat, g, c, k, x, y, z, rx, ry, rz); }
  ball(mat, r, x, y, z, c, k = .5, n = 12) { return this.geo(mat, new T.SphereGeometry(r, n, Math.ceil(n * .7)), c, k, x, y, z); }
  out(parent = scene, shadow = true) { const g = new T.Group(); for (const m in this.b) { const o = this.b[m], q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(o.p, 3)); q.setAttribute('normal', new T.Float32BufferAttribute(o.n, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(o.u, 2)); q.setAttribute('color', new T.Float32BufferAttribute(o.c, 3)); const e = new T.Mesh(q, MAT[m]); e.castShadow = e.receiveShadow = shadow && m !== 'glow'; e.name = m; g.add(e); } parent.add(g); return g; }
}
/* ---------- sky ---------- */
const SKY = { top: col(0), low: col(0), sunc: col(0), dir: V3(0, 1, 0), cloud: 0, night: 0, t: 0 }, now = {}, aim = {};
const skyM = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: SKY.top }, low: { value: SKY.low }, sunc: { value: SKY.sunc }, sd: { value: SKY.dir }, cl: { value: 0 }, nt: { value: 0 }, t: { value: 0 }, bolt: { value: 0 } },
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
  fragmentShader: `varying vec3 d;uniform vec3 top,low,sunc,sd;uniform float cl,nt,t,bolt;${GLN}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);float s=max(dot(v,sd),0.);vec3 c=mix(low,top,pow(smoothstep(0.,.62,y),.62));c+=sunc*(pow(s,7.)*.2+pow(s,60.)*.45)*(1.-nt*.6);
 vec2 q=v.xz*170./(y+.35);vec2 id=floor(q);float r=h12(id);float st=step(.991,r)*smoothstep(.26,.0,length(fract(q)-.5))*nt*smoothstep(.04,.35,y);c+=st*vec3(.9,.95,1.15)*(.4+1.3*h12(id+7.));
 float disc=mix(smoothstep(.9991,.9996,s),smoothstep(.9986,.9989,s),step(.9,nt));float mo=mix(1.,.72+.4*fbm(v.xy*60.),step(.9,nt));c+=disc*sunc*mix(5.,1.9,nt)*mo;
 vec2 p=v.xz/(y+.13);float a=fbm(p*.72+vec2(t*.011,t*.004));float b=fbm(p*1.9-vec2(t*.016,0.)+a*1.4);float m=a*.66+b*.34;float cv=smoothstep(.66-cl*.38,.86-cl*.28,m);float m2=fbm((p+sd.xz*.34)*.72+vec2(t*.011,t*.004));float lit=clamp(.5+(a-m2)*3.4,0.,1.);
 vec3 dark=mix(top*.55,low*.3,.45),hot=mix(low*1.05,sunc,.45)*(.55+1.1*pow(s,3.));vec3 cc=mix(dark,hot,lit*(1.-nt*.45));cc+=sunc*pow(s,14.)*.5*(1.-cv*.55);cc+=vec3(.5,.56,.8)*bolt*smoothstep(.35,.7,b);c=mix(c,cc,cv*smoothstep(.0,.16,y));
 c=mix(c,low*.92,smoothstep(.09,-.01,v.y));gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
const sky = new T.Mesh(new T.SphereGeometry(1, 48, 32), skyM); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
scene.fog = new T.FogExp2(0x555555, .004);
const sun = new T.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 50, bottom: -44, near: 10, far: 260 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .09; scene.add(sun, sun.target); sun.target.position.set(0, 0, -14);
const hemi = new T.HemisphereLight(0xffffff, 0x3a2c22, 1); scene.add(hemi);
const lights = []; for (let i = 0; i < 4; i++) { const l = new T.PointLight(0xff7a2a, 0, 46, 1.8); l.life = 0; l.position.set(0, -50, 0); scene.add(l); lights.push(l); }
/* borrow a light for a moment: breath, blasts, fires */
function flash(p, c, k, life = .3) { let l = lights.reduce((a, b) => a.life < b.life ? a : b); l.position.copy(p); l.color.set(c); l.k = k; l.life = l.max = life; }
/* metal and wet stone reflect the real sky: baked again a few times while the weather changes */
const ENV = { t: 0, n: 5, sc: new T.Scene(), gen: new T.PMREMGenerator(R3), rt: null }; ENV.sc.add(new T.Mesh(sky.geometry, skyM));
function envBake() { if (LOOK.fast) return; const o = ENV.rt; ENV.rt = ENV.gen.fromScene(ENV.sc, .03, .1, 100); scene.environment = LOOK.fast ? null : ENV.rt.texture; if (o) o.dispose(); }
function setSky(n, snap) { const s = skyFor(n); for (const k of ['top', 'low', 'sun', 'hemi', 'fog']) aim[k] = col(s[k]); for (const k of ['si', 'hi', 'fd', 'cloud']) aim[k] = s[k]; aim.night = s.night || 0; aim.rain = s.rain || 0; aim.dir = V3(Math.sin(s.az) * Math.cos(s.el * 1.35), Math.sin(s.el * 1.35), -Math.cos(s.az) * Math.cos(s.el * 1.35)).normalize(); now.key = s.k; ENV.t = .05; ENV.n = 5; if (snap || !now.top) { for (const k in aim) now[k] = aim[k].clone ? aim[k].clone() : aim[k]; } }
function tickSky(dt) {
  const k = 1 - Math.exp(-.5 * dt); for (const q in aim) { if (aim[q].isColor) now[q].lerp(aim[q], k); else if (aim[q].isVector3) now[q].lerp(aim[q], k).normalize(); else now[q] += (aim[q] - now[q]) * k; }
  SKY.t += dt; const u = skyM.uniforms; u.t.value = SKY.t; SKY.top.copy(now.top); SKY.low.copy(now.low); SKY.sunc.copy(now.sun); SKY.dir.copy(now.dir); u.cl.value = now.cloud; u.nt.value = now.night; u.bolt.value = damp(u.bolt.value, 0, 3, dt); if (now.rain > .6 && Math.random() < dt * .05) { u.bolt.value = .7; Snd.play('storm', { v: .3, r: .8, delay: .6 }); }
  sun.color.copy(now.sun); sun.intensity = now.si; sun.position.copy(sun.target.position).addScaledVector(now.dir, 130); hemi.color.copy(now.hemi); hemi.groundColor.copy(now.low).multiplyScalar(.2).lerp(now.hemi, .22); hemi.intensity = now.hi * (LOOK.fast ? 3.1 : 1.5); if ((ENV.t -= dt) < 0) { ENV.t = ENV.n-- > 0 ? 2 : 1e9; envBake(); } scene.environmentIntensity = .8; scene.fog.color.copy(now.fog).lerp(now.low, .25); scene.fog.density = now.fd; WET.value = now.rain;
  for (const l of lights) { l.life = Math.max(0, l.life - dt); l.intensity = l.life > 0 ? l.k * (l.life / l.max) * rnd(.85, 1.1) : 0; }
}
/* ---------- the land ---------- */
function terr(x, z) { const side = smooth(58, 150, Math.abs(x)), far = smooth(-135, -250, z), back = smooth(62, 130, z), h = Math.max(side, far, back); return h * (10 + fbm(x * .011 + 5, z * .011 + 3) * 66) + (fbm(x * .07, z * .07, 3) - .45) * 1.5 * smooth(2, 12, -z) + (z < -2 && z > -9 && Math.abs(x) < 36 ? -1.1 * Math.sin((z + 2) / -7 * Math.PI) * smooth(4, 8, Math.abs(x)) : 0); }
{
  const land = seg => { const g = new T.PlaneGeometry(760, 760, seg, seg); g.rotateX(-Math.PI / 2); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { let x = P.getX(i), z = P.getZ(i) - 90; x = Math.sign(x) * Math.pow(Math.abs(x) / 380, 1.5) * 380; const q = z + 90; z = Math.sign(q) * Math.pow(Math.abs(q) / 380, 1.5) * 380 - 40; P.setXYZ(i, x, terr(x, z), z); } g.computeVertexNormals(); return g; }, g = land(220);
  const m = std({ color: 0xffffff, roughness: 1 }); m.onBeforeCompile = s => { s.uniforms.wet = WET; s.vertexShader = 'varying vec3 vW;varying vec3 vWN;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz;vWN=objectNormal;');
    s.fragmentShader = 'varying vec3 vW;varying vec3 vWN;uniform float wet;\n' + GLN + s.fragmentShader.replace('#include <normal_pars_fragment>', '#include <normal_pars_fragment>\n' + BUMP).replace('#include <map_fragment>', `
  float gA=fbm(vW.xz*.045),gB=fbm(vW.xz*.31+4.),gC=fbm(vW.xz*1.7),slope=1.-normalize(vWN).y;
  vec3 grass=mix(vec3(.05,.078,.03),vec3(.15,.15,.055),gB);vec3 mud=mix(vec3(.075,.05,.032),vec3(.17,.118,.074),gC);vec3 rock=mix(vec3(.09,.086,.085),vec3(.22,.205,.19),gC);
  float lane=smoothstep(54.,16.,abs(vW.x+(gA-.5)*30.))*smoothstep(-150.,-60.,vW.z);float bare=clamp(lane*.95+(gA-.5)*1.5+(gB-.5)*.9,0.,1.);vec3 c=mix(grass,mud,bare);c=mix(c,rock,smoothstep(.14,.34,slope+(gB-.5)*.12));
  float yard=step(-1.,vW.z)*step(vW.z,60.)*step(abs(vW.x),40.);c=mix(c,mix(vec3(.1,.085,.07),vec3(.2,.17,.14),gC),yard*.85);float scorch=smoothstep(.56,.7,fbm(vW.xz*.1+20.))*lane;c*=1.-.7*scorch;c*=.55+gC*.9;c*=1.-.3*wet;diffuseColor.rgb=c;float pud=smoothstep(.56,.64,fbm(vW.xz*.16+50.))*wet*(1.-smoothstep(.02,.08,slope));`)
      .replace('#include <normal_fragment_maps>', '#ifndef LOWQ\n normal=bumpN(normal,(gC*.16+gB*.5)*(1.-pud),.85);\n#endif\n').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.07,pud);'); };
  const e = new T.Mesh(g, m); e.receiveShadow = true; scene.add(e); LOOK.land = e; LOOK.fine = g; LOOK.coarse = () => LOOK.rough = LOOK.rough || land(84);
  /* mountains */
  const G = new T.BufferGeometry(), ps = [], ix = []; const N = 220, Mr = 9; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; for (let j = 0; j < Mr; j++) { const r = 360 + j * 34, pk = Math.sin(j / (Mr - 1) * Math.PI), h = pk * (40 + 190 * Math.pow(fbm(Math.cos(a) * 5 + 9, Math.sin(a) * 5 + 9), 1.3)) + fbm(i * .33, j * 1.3) * 44 * pk - 6; ps.push(Math.cos(a) * r, h, Math.sin(a) * r); if (i < N && j < Mr - 1) { const q = i * Mr + j; ix.push(q, q + 1, q + Mr, q + 1, q + Mr + 1, q + Mr); } } }
  G.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); G.setIndex(ix); const F = G.toNonIndexed(); F.computeVertexNormals(); const mm = std({ color: 0x4a4a55, roughness: 1, side: T.DoubleSide, flatShading: true }); mm.onBeforeCompile = s => { s.vertexShader = 'varying float vY;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vY=position.y;'); s.fragmentShader = 'varying float vY;\n' + s.fragmentShader.replace('#include <fog_fragment>', '#ifdef USE_FOG\n float ff=1.-exp(-vFogDepth*.0019);ff=mix(1.,ff,smoothstep(-10.,120.,vY)*.75+.1);gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,ff);\n#endif').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.8,.9),smoothstep(95.,130.,vY));'); }; const mt = new T.Mesh(F, mm); mt.frustumCulled = false; scene.add(mt);
}
/* pines, dead trees, grass, rocks */
function scatter(geo, mat, n, place, shadow) { const im = new T.InstancedMesh(geo, mat, n), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), c = col(0xffffff); let k = 0; for (let i = 0; i < n * 12 && k < n; i++) { const p = place(i); if (!p) continue; e.set(rnd(-.05, .05), rnd(6.28), rnd(-.05, .05)); m.compose(V3(p[0], terr(p[0], p[1]) + (p[3] || 0), p[1]), q.setFromEuler(e), V3(p[2], p[2] * rnd(.85, 1.25), p[2])); im.setMatrixAt(k, m); im.setColorAt(k, c.setScalar(rnd(.65, 1.15))); k++; } im.count = k; im.castShadow = !!shadow; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); LOOK.sets.push({ im, n: k }); return im; }
const WIND = { value: 0 };
LOOK.sets = [];
{
  const K = new Kit(); K.cyl('wood', .16, .3, 2.6, 0, 1, 0, 0x6a5138, .5, 6); const jag = (r, h, y, c) => { const g = new T.ConeGeometry(r, h, 9, 1, true), P = g.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) < 0) { const k = i % 2 ? .68 : 1.1; P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); P.setY(i, P.getY(i) - (i % 2 ? -.25 : .25)); } g.computeVertexNormals(); K.geo('flat', g, c, .5, 0, y, 0); }; for (let i = 0; i < 5; i++) jag(2.5 - i * .46, 2.5, 2.6 + i * 1.45, [0x16241a, 0x1a2b1e, 0x1e3222, 0x233a28, 0x2a4530][i]);
  const g = K.out(new T.Group()), place = () => { const x = rnd(-230, 230), z = rnd(-270, 150); return (Math.abs(x) < 62 + fbm(z * .05, 3) * 26 && z > -168 && z < 74) || fbm(x * .03, z * .03, 3) < .42 ? null : [x, z, rnd(.8, 1.75), -.3]; }; const spots = []; for (let i = 0; i < 9000 && spots.length < 950; i++) { const p = place(); if (p) spots.push(p); }
  g.children.forEach(ch => { const im = scatter(ch.geometry, ch.material, spots.length, i => spots[i]); im.userData.tree = 1; for (let i = 0; i < spots.length; i++) { const p = spots[i], m = new T.Matrix4().compose(V3(p[0], terr(p[0], p[1]) - .3, p[1]), new T.Quaternion().setFromAxisAngle(V3(0, 1, 0), i * 2.4), V3(p[2], p[2] * (1 + .4 * h2(i, 2)), p[2])); im.setMatrixAt(i, m); } });
  const gg = new T.BufferGeometry(), gp = [], gn = []; for (let i = 0; i < 7; i++) { const a = i * 2.3, r = .1 + .05 * i, x = Math.cos(a) * r, z = Math.sin(a) * r, h = .45 + .4 * h2(i, 1), w = .05, bx = Math.cos(a) * .22, bz = Math.sin(a) * .22; gp.push(x - w, 0, z, x + w, 0, z, x + bx, h, z + bz); gn.push(0, 1, 0, 0, 1, 0, 0, 1, 0); } gg.setAttribute('position', new T.Float32BufferAttribute(gp, 3)); gg.setAttribute('normal', new T.Float32BufferAttribute(gn, 3));
  const gm = std({ color: 0x6f7434, roughness: 1, side: T.DoubleSide }); gm.onBeforeCompile = s => { s.uniforms.wt = WIND; s.vertexShader = 'uniform float wt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n {vec3 o=instanceMatrix[3].xyz;transformed.x+=position.y*position.y*.45*(sin(wt*1.7+o.x*.3+o.z*.21)+.5*sin(wt*3.9+o.x));}'); };
  scatter(gg, gm, 6500, () => { const x = rnd(-85, 85), z = rnd(-112, -9); return fbm(x * .045, z * .045, 5) > .47 + .16 * smooth(50, 16, Math.abs(x)) ? null : [x, z, rnd(.8, 1.9)]; });
  const rg = new T.IcosahedronGeometry(1, 1), rp = rg.attributes.position; for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), k = .72 + .55 * vn(x * 1.7 + 5, y * 1.7 + z * 2.3 + 9); rp.setXYZ(i, x * k, y * k * .75, z * k); } rg.computeVertexNormals(); scatter(rg, grime(std({ color: 0x75706a, roughness: 1 })), 130, () => { const x = rnd(-120, 120), z = rnd(-180, -14); return Math.abs(x) < 24 && z > -60 ? null : [x, z, rnd(.3, 1.9), .1]; }, true);
}
/* ---------- the castle ---------- */
const WALL = 6, DECK = 10, SECT = [{ n: 'West wall', x0: -36, x1: -12 }, { n: 'The gate', x0: -12, x1: 12, gate: 1 }, { n: 'East wall', x0: 12, x1: 36 }], FLAGS = [], FIRES = [];
const WOODC = 0xb9b0a2, DARKW = 0x857b6e;
{
  const K = new Kit(), st = 0xffffff, dk = 0xb8b0a8;
  /* core of each wall, with the middle left for the breach */
  for (const s of SECT) { const c = (s.x0 + s.x1) / 2, h = 4.2; for (const [a, b] of [[s.x0, c - h], [c + h, s.x1]]) K.box('stone', b - a, WALL, 3.9, (a + b) / 2, WALL / 2, 3.05, dk); }
  K.box('stone', 72, .22, 1.4, 0, WALL - .11, 4.4, 0xdad2c6); K.box('stone', 72, .5, .35, 0, WALL + .25, 5.05 - .1, st);
  /* corner towers */
  const tower = (x, z, r, h, roof) => { K.cyl('stone', r, r * 1.14, h, x, h / 2, z, st, .16, 20); K.cyl('stone', r * 1.18, r * 1.02, 1.1, x, h + .4, z, dk, .16, 20); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; K.box('stone', 1.1, 1.2, .6, x + Math.sin(a) * r * 1.08, h + 1.5, z + Math.cos(a) * r * 1.08, st, .25, 0, a); } if (roof) { K.cyl('roof', .05, r * 1.12, roof, x, h + 1.9 + roof / 2, z, 0xffffff, .3, 20, 0, 0, 0, true); K.cyl('wood', .07, .07, 3, x, h + 2.4 + roof, z, DARKW, .5, 6); FLAGS.push([x, h + 3 + roof, z, 2.6, 1.2]); } for (const a of [0, .9, -.9]) K.box('glow', .34, 1.3, .1, x - Math.sin(a) * r * 1.07, h * .62, z - Math.cos(a) * r * 1.07, col(0xffa040).multiplyScalar(1.7), 1, 0, a); };
  tower(-39, 2, 4.2, 12, 6.5); tower(39, 2, 4.2, 12, 6.5); tower(-39, 52, 4, 11, 6); tower(39, 52, 4, 11, 6);
  for (const x of [-12, 12]) { K.box('stone', 3, WALL + 2.4, 2.6, x, (WALL + 2.4) / 2, .2, st); K.box('stone', 3.3, .4, 2.9, x, WALL + 2.5, .2, dk); for (const q of [-1.1, 0, 1.1]) K.box('stone', .7, .8, .6, x + q, WALL + 3, -.9, st); K.box('wood', .15, .15, 1.2, x, 5.6, -1.6, DARKW); FIRES.push([x, WALL + 3.1, .5, .8]); K.cyl('metal', .55, .3, .5, x, WALL + 2.95, .5, 0x3a3230, .5, 10); }
  for (const x of [-38, 38]) K.box('stone', 2.2, 7, 48, x, 3.5, 27, st); K.box('stone', 76, 7, 2.2, 0, 3.5, 54, st);
  /* weapon platform and its two ramps */
  K.box('stone', 16, DECK - .3, 7, 0, (DECK - .3) / 2, 8.6, st); K.box('wood', 16.2, .3, 7.2, 0, DECK - .15, 8.6, WOODC, .28);
  K.box('wood', 16.2, .12, .12, 0, DECK + .95, 12, DARKW); for (let x = -8; x <= 8; x += 2) K.box('wood', .14, 1, .14, x, DECK + .5, 12, DARKW); for (const x of [-8, 8]) { K.box('wood', .12, .12, 4.2, x, DECK + .95, 10, DARKW); K.box('wood', .14, 1, .14, x, DECK + .5, 8, DARKW); }
  for (let i = 0; i < 11; i++) { const x = -7.5 + i * 1.5; if (i % 2 === 0) K.box('stone', .9, .42, .5, x, DECK + .2, 5.25, st); }
  for (const s of [-1, 1]) { const n = 12; for (let i = 0; i < n; i++) { const h = DECK - (i + 1) * (4 / n); K.box('stone', .56, h, 2.5, s * (8.25 + i * .5), h / 2, 6.35, i % 2 ? st : dk); } K.box('stone', 3, WALL, 2.5, s * 15.4, WALL / 2, 6.35, dk); K.box('wood', .14, 1, .14, s * 8.2, DECK + .5, 7.7, DARKW); }
  /* wizard turrets */
  for (const x of [-21, 21, 30]) { K.cyl('stone', 1.9, 2.3, 9, x, 4.5, 8.4, st, .2, 14); K.cyl('stone', 2.3, 1.9, .7, x, 9.1, 8.4, dk, .2, 14); }
  /* the keep */
  K.box('stone', 24, 20, 16, 0, 10, 38, st, .16); K.box('stone', 25, 1, 17, 0, 20.4, 38, dk); for (let x = -12; x <= 12; x += 2.4) { K.box('stone', 1.3, 1.5, .8, x, 21.6, 29.9, st); } K.box('stone', 11, 14, 9, 0, 27, 40, st, .16); K.box('stone', 12, .8, 10, 0, 34, 40, dk); K.geo('roof', new T.ConeGeometry(8.6, 9, 4, 1, true), 0xffffff, .3, 0, 38.8, 40, 0, Math.PI / 4); K.cyl('wood', .09, .09, 4, 0, 45, 40, DARKW, .5, 6); FLAGS.push([0, 46, 40, 4, 2]);
  for (const x of [-12, 12]) { K.cyl('stone', 2.7, 3, 27, x, 13.5, 30, st, .16, 16); K.cyl('roof', .05, 3.3, 6.5, x, 30.2, 30, 0xffffff, .3, 16, 0, 0, 0, true); FLAGS.push([x, 34.5, 30, 2.4, 1.2]); K.cyl('wood', .06, .06, 3, x, 34, 30, DARKW, .5, 5); }
  const warm = col(0xffa040).multiplyScalar(2.1); for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) if (h2(i, r + 2) > .25) { K.box('glow', .8, 1.9, .1, -8 + i * 4, 6.5 + r * 5, 29.96, warm); K.box('stone', 1.2, .3, .3, -8 + i * 4, 5.4 + r * 5, 29.85, dk); } for (const x of [-2.6, 2.6]) K.box('glow', .9, 2.4, .1, x, 27, 35.46, warm); K.box('wood', 4.4, 5.4, .5, 0, 2.7, 29.9, DARKW, .3); K.box('stone', 5.6, .8, .9, 0, 5.8, 29.8, dk);
  /* yard: workshop, tents, barrels, timber */
  K.push(-24, 0, 20, 0, .3, 0); K.box('wood', 9, 4, 6, 0, 2, 0, WOODC, .3); K.box('roof', 10, .25, 4.3, 0, 5, -1.9, 0xffffff, .3, -.62); K.box('roof', 10, .25, 4.3, 0, 5, 1.9, 0xffffff, .3, .62); K.box('glow', 2, 2.4, .1, 0, 1.3, -3.02, col(0xff9030).multiplyScalar(1.1)); for (let i = 0; i < 9; i++) K.cyl('wood', .22, .22, 5, 7 + (i % 3) * .46 + Math.floor(i / 3) * .2, .25 + Math.floor(i / 3) * .4, 0, WOODC, .4, 7, Math.PI / 2); K.pop();
  for (const [x, z, c] of [[18, 20, 0x7a2a20], [27, 26, 0x5d5136], [16, 27, 0x3e4a58]]) K.geo('flat', new T.ConeGeometry(3, 3.6, 8, 1, true), c, .5, x, 1.8, z);
  for (const [x, y, z] of [[-9.6, WALL, 4.2], [9.6, WALL, 4.2], [-30, WALL, 4.3], [30, WALL, 4.3], [-17, 0, 14], [-18, 0, 14.6], [6.6, DECK, 11.2], [-6.9, DECK, 11.3]]) { K.cyl('wood', .46, .42, 1.1, x, y + .55, z, WOODC, .6, 12); for (const h of [.2, .85]) K.cyl('metal', .48, .48, .08, x, y + h, z, 0x4a4440, .5, 12); }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) K.box('wood', 1, 1, 1, s * 6.6 - (i === 2 ? .2 : i * 1.05) * s, DECK + .5 + (i === 2 ? 1 : 0), 11.2 - .0, WOODC, .5, 0, i * .2);
  /* stakes in front of the wall, and what is left of the village */
  for (let i = 0; i < 64; i++) { const x = -37 + i * 1.18; if (Math.abs(x) < 7) continue; K.cyl('wood', .02, .13, 2.5, x, .5, -10.6 + Math.sin(i * 7) * .3, DARKW, .6, 5, -.85, rnd(-.2, .2)); }
  const ruin = (x, z, r) => { K.push(x, terr(x, z), z, 0, r, 0); K.box('stone', 6, 2.2, .5, 0, 1, -3, 0x6a625c); K.box('stone', .5, 3.1, 6, -3, 1.4, 0, 0x6a625c); K.box('stone', .5, 1.3, 4, 3, .6, .8, 0x5a524c); K.box('stone', 1.4, 5.4, 1.4, -2.4, 2.7, 2.3, 0x6a625c); const b = 0x2c221c; for (let i = 0; i < 4; i++) { K.box('wood', .22, 4.2, .22, -2.7 + i * 1.8, 3.3, -1.3, b, .5, .6); } K.box('wood', .25, .25, 6, .3, 2.1, .4, b, .5, .3, .4); K.pop(); FIRES.push([x, terr(x, z) + .6, z, 1.7, 1]); }; ruin(-47, -38, .4); ruin(50, -52, -.5); ruin(-56, -82, 1.2); ruin(62, -92, 2); ruin(-38, -118, .1); ruin(33, -126, .9);
  K.out();
  for (const x of [-7.6, 7.6]) FIRES.push([x, DECK + 1.4, 5.4, .45]); for (const x of [-34.5, 34.5]) FIRES.push([x, WALL + 1.5, 4.6, .5]); const B = new Kit(); for (const [x, y, z] of [[-7.6, DECK, 5.4], [7.6, DECK, 5.4], [-34.5, WALL, 4.6], [34.5, WALL, 4.6]]) { B.cyl('metal', .05, .07, 1.1, x, y + .55, z, 0x3a3230, .5, 6); B.cyl('metal', .32, .16, .3, x, y + 1.2, z, 0x3a3230, .5, 9); } B.out();
  const br = new T.PointLight(0xff8a3a, 60, 26, 1.7); br.position.set(0, DECK + 3.4, 9.5); scene.add(br); SECT.lamp = br;
}
/* cloth that moves */
const CLOTH = std({ color: 0xffffff, roughness: .9, side: T.DoubleSide }); CLOTH.color.set(0x7a1512);
CLOTH.onBeforeCompile = s => { s.uniforms.wt = WIND; s.fragmentShader = 'varying vec2 vCl;varying vec2 vCp;\n' + GLN + s.fragmentShader.replace('#include <map_fragment>', `if(vCl.y>1.5){vec2 p=vCp;if(p.y<-.38-.12*abs(p.x)*2.&&abs(p.x)>(p.y+.5)*4.)discard;float ed=smoothstep(.405,.415,abs(p.x));vec2 q=vec2(p.x,p.y*1.9-.1);float r=length(q);float em=smoothstep(.275,.265,r)*smoothstep(.205,.215,r)+step(abs(q.x),.035)*step(abs(q.y),.3)+step(abs(q.y-.06),.035)*step(abs(q.x),.17);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.36,.12),clamp(ed+em,0.,1.)*.9);}diffuseColor.rgb*=.6+.7*fbm(vCp*vec2(9.,22.));`); s.vertexShader = 'uniform float wt;varying vec2 vCl;varying vec2 vCp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCp=position.xy;vCl=uv;{float k=uv.x;float hang=step(1.5,uv.y);float w=wt*4.+modelMatrix[3].x;if(hang>.5){k=2.-uv.y+1.;k=clamp(1.-(position.y+.5),0.,1.);transformed.z+=k*.14*sin(w*.5+position.x*2.+k*3.);}else{transformed.z+=k*.22*sin(w-k*6.);transformed.y+=k*.07*sin(w*1.3-k*4.)-k*k*.14;}}'); };
{
  const g = new T.PlaneGeometry(1, 1, 14, 5); for (const [x, y, z, w, h] of FLAGS) { const m = new T.Mesh(g, CLOTH); m.scale.set(w, h, 1); m.position.set(x + w / 2, y, z); scene.add(m); }
  const b = new T.PlaneGeometry(1, 1, 5, 12); const uv = b.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), 2); for (const [x, y, z, w, h] of [[-5.6, 15, 29.6, 2.6, 9], [5.6, 15, 29.6, 2.6, 9], [-12, 5.2, -1.25, 1.5, 4.4], [12, 5.2, -1.25, 1.5, 4.4], [-5, 7.6, 4.98, 2.2, 3.8], [5, 7.6, 4.98, 2.2, 3.8]]) { const m = new T.Mesh(b, CLOTH); m.scale.set(w, h, 1); m.position.set(x, y, z); m.castShadow = true; scene.add(m); }
}
/* ---------- walls you can lose, stone by stone ---------- */
class Wall {
  constructor(s, i) {
    Object.assign(this, s, { i, cx: (s.x0 + s.x1) / 2, max: 600, hp: 600, fires: [], ward: 0, tough: 0, lost: false, shown: 1, bell: 0 }); this.fires = [-8.4, -3, 3, 8.4].map(d => ({ x: this.cx + d, h: 0 }));
    const cols = 15, rows = 8, bw = (s.x1 - s.x0) / cols, bh = WALL / rows, L = []; for (let r = 0; r < rows; r++) for (let c = -1; c < cols; c++) { const off = r % 2 ? bw / 2 : 0; let x = s.x0 + c * bw + off + bw / 2, w = bw; const a = Math.max(s.x0, x - w / 2), b = Math.min(s.x1, x + w / 2); if (b - a < .2) continue; x = (a + b) / 2; w = b - a; const y = r * bh + bh / 2; if (s.gate && Math.abs(x - this.cx) < 2.9 && y < 4.7) continue; L.push({ x, y, z: .55 + h2(c, r) * .1, w: w * .985, h: bh * .97, d: 1.15 }); }
    for (let c = 0; c < 12; c++) if (c % 2 === 0 || 1) { const x = s.x0 + 1 + c * 2; L.push({ x, y: WALL + .3, z: .45, w: 1.98, h: .6, d: .8 }); if (c % 2 === (i === 1 ? 1 : 0) || c === 11) L.push({ x, y: WALL + 1.02, z: .45, w: 1.5, h: .9, d: .8 }); }
    this.lip = L.filter(b => b.h === .6); this.mer = L.filter(b => b.h === .9);
    L.forEach((b, k) => { const dx = Math.abs(b.x - this.cx) / 12; b.t = clamp(.93 - dx * .72 + (h2(k, 3) - .5) * .42 - (b.y < 1.5 ? .22 : 0), .02, .96); b.s = 1; }); this.L = L;
    const im = this.im = new T.InstancedMesh(stoneGeo, MAT.stone, L.length); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; const c = col(0); L.forEach((b, k) => im.setColorAt(k, c.setScalar(.82 + h2(k, 9) * .3))); scene.add(im); L.forEach((b, k) => this.put(k));
    const K = new Kit(), cx = this.cx; if (s.gate) { K.box('stone', 2.2, WALL - 1.2, 3.9, cx - 3.2, 2.4, 3.05, 0xb8b0a8); K.box('stone', 2.2, WALL - 1.2, 3.9, cx + 3.2, 2.4, 3.05, 0xb8b0a8); K.box('stone', 8.4, 1.2, 3.9, cx, WALL - .6, 3.05, 0xb8b0a8); } else K.box('stone', 8.4, WALL, 3.9, cx, WALL / 2, 3.05, 0x9a928a); this.core = K.out();
    if (s.gate) { const D = new Kit(); D.box('wood', 5.6, 4.7, .35, cx, 2.35, .75, 0xa08868, .3); for (const y of [.9, 2.3, 3.8]) D.box('metal', 5.5, .24, .1, cx, y, .54, 0x3c3836); for (let x = -2.4; x <= 2.5; x += .8) for (const y of [.9, 2.3, 3.8]) D.ball('metal', .09, cx + x, y, .47, 0x6a645e, .5, 6); D.box('metal', .2, 4.6, .12, cx, 2.3, .55, 0x3c3836); this.door = D.out(); }
    const Q = new Kit(); for (let k = 0; k < 46; k++) { const u = h2(k, 21) * 2 - 1, z = -2.4 + h2(k, 22) * 7, h = (1 - Math.abs(u)) * 1.1 * (1 - Math.abs(z - 1) / 7); Q.box('stone', .5 + h2(k, 23) * .9, .4 + h2(k, 24) * .5, .5 + h2(k, 25) * .8, cx + u * 4.4, h * .7, z, 0xa8a098, .3, h2(k, 26) * 2, h2(k, 27) * 3, h2(k, 28) * 2); } for (const z of [3.2, 3.9, 4.6]) Q.box('wood', 9.6, .14, .6, cx, WALL - .07, z, WOODC, .3, 0, 0, rnd(-.012, .012)); this.rub = Q.out(); this.rub.visible = false;
    const X = new Kit(), ward = this.wardM = new T.Mesh(new T.PlaneGeometry(24, 10, 1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { k: { value: 0 }, t: WIND }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform float k,t;${GLN}void main(){vec2 p=u*vec2(24.,10.);vec2 r=vec2(1.,1.732),h=r*.5;vec2 a=mod(p,r)-h,b=mod(p-h,r)-h;vec2 g=dot(a,a)<dot(b,b)?a:b;g=abs(g);float e=max(dot(g,normalize(r)),g.x);float w=smoothstep(.42,.5,e)*.5+.06+.3*fbm(p*.4+t*.6);float ed=smoothstep(0.,.12,u.x)*smoothstep(1.,.88,u.x)*smoothstep(1.,.6,u.y)*smoothstep(0.,.05,u.y);gl_FragColor=vec4(vec3(.25,.55,1.)*w*ed*k*1.3,1.);
#include <colorspace_fragment>
}` })); ward.position.set(cx, 5, -1.3); ward.visible = false; scene.add(ward);
  }
  put(k) { const b = this.L[k], s = b.s; _m.compose(_a.set(b.x, b.y, b.z), _q.identity(), _b.set(b.w * s, b.h * s, b.d * s)); this.im.setMatrixAt(k, _m); this.im.instanceMatrix.needsUpdate = true; }
  get f() { return this.hp / this.max; } get down() { return this.hp <= 0; }
  reset() { this.hp = this.max; this.lost = false; this.tough = 0; this.ward = 0; this.fires.forEach(f => f.h = 0); }
  hurt(d, at, fire) {
    if (this.down) return; if (this.ward > 0) d *= .12; if (this.tough > 0) d *= .5; d *= G.lv.dmg; const was = this.f; this.hp = Math.max(0, this.hp - d); this.hitT = G.t;
    if (fire && this.ward <= 0 && Math.random() < fire) { const f = this.fires.reduce((a, b) => Math.abs(a.x - at.x) < Math.abs(b.x - at.x) ? a : b); f.h = Math.min(1, f.h + .5); } if (was > .35 && this.f <= .35) { G.alarm(this); } if (this.hp <= 0) this.fall();
  }
  fall() { Snd.play('collapse', { at: V3(this.cx, 3, 0), v: 1.3, ref: 40, duck: .5 }); shake(.5); for (let i = 0; i < 26; i++) FX.smoke(V3(this.cx + rnd(-5, 5), rnd(0, 6), rnd(-2, 3)), V3(rnd(-3, 3), rnd(1, 4), rnd(-5, -1)), rnd(2, 5), 0x8a8078, rnd(2, 4), .5); for (let i = 0; i < 24; i++) FX.rock(V3(this.cx + rnd(-4, 4), rnd(1, 6), .5), V3(rnd(-5, 5), rnd(2, 8), rnd(-9, -1)), rnd(.25, .8)); G.say(this.n + (this.gate ? ' is broken!' : ' has fallen!'), 'Troops can pour through. Hammer it back up.', 1); this.fires.forEach(f => f.h *= .3); }
  mend(d) { if (this.lost || this.hp >= this.max) return 0; const a = this.hp; this.hp = Math.min(this.max, this.hp + d); return this.hp - a; }
  tick(dt) {
    this.ward = Math.max(0, this.ward - dt); this.tough = Math.max(0, this.tough - dt); const w = this.wardM; w.visible = this.ward > 0; w.material.uniforms.k.value = Math.min(1, this.ward, 1.2); const f = this.f; let gone = 0;
    for (let k = 0; k < this.L.length; k++) { const b = this.L[k], on = f > b.t * .96 || f >= 1 ? 1 : 0; if (b.s === on) continue; if (!on && b.s === 1) { b.s = 0; if (gone++ < 5 && G.mode === 'play') { FX.rock(V3(b.x, b.y, 0), V3(rnd(-2, 2), rnd(0, 3), rnd(-6, -2)), .5); FX.smoke(V3(b.x, b.y, -.5), V3(0, .5, -1), 1.2, 0x8a8078, 1.1, .4); } } else b.s = on ? Math.min(1, b.s + dt * 5) : 0; this.put(k); }
    const br = this.down; this.core.visible = this.gate ? true : !br; if (this.door) this.door.visible = !br; if (this.gate) this.core.visible = true; this.rub.visible = br || f < .12;
    for (const q of this.fires) if (q.h > 0) { q.h = Math.min(1, q.h + dt * .03); this.hp = Math.max(1, this.hp - dt * 3.4 * q.h * G.lv.dmg * (this.hp > 1 ? 1 : 0)); if (Math.random() < dt * 34 * q.h) FX.fire(V3(q.x + rnd(-1.3, 1.3) * q.h, WALL + rnd(-.3, .5), rnd(.1, 1.7)), V3(rnd(-.3, .3), rnd(1.5, 3.4), rnd(-.4, .4)), rnd(.7, 1.6) * (.5 + q.h * .5), rnd(.5, .95)); if (Math.random() < dt * 5 * q.h) FX.smoke(V3(q.x, WALL + 1.6, 1), V3(rnd(-.5, .5), 2.4, rnd(-.3, .6)), 1.6, 0x1c1816, 2.6, .5); }
  }
}
const _m = new T.Matrix4(), _a = V3(), _b = V3(), _c = V3(), _q = new T.Quaternion(), stoneGeo = (() => { const g = new T.BoxGeometry(1, 1, 1, 1, 1, 1), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, .03 + u.getX(i) * .2, .012 + u.getY(i) * .1); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(u.count * 3).fill(1), 3)); return g; })();
/* ---------- camera film: HDR picture, glow, sun shafts, grading ---------- */
const QUAD = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); QUAD.frustumCulled = false; qs.add(QUAD);
const qv = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', pass = (fs, un) => new T.ShaderMaterial({ vertexShader: qv, fragmentShader: 'varying vec2 u;\n' + fs, uniforms: un, depthTest: false, depthWrite: false });
const Post = {
  q: 1, scale: 1, rt: null, mips: [], w: 0, h: 0, slow: 0, ms: 16, opt: { bloom: 1 },
  bright: pass('uniform sampler2D s;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,mod(float(i),2.)*2.-1.);c+=min(texture2D(s,u+o*px).rgb,vec3(14.));}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.75,1.7,l),1.);}', { s: { value: null }, px: { value: new T.Vector2() } }),
  down: pass('uniform sampler2D s;uniform vec2 px;void main(){vec3 c=texture2D(s,u).rgb*.25;c+=(texture2D(s,u+px*vec2(1.5,.5)).rgb+texture2D(s,u+px*vec2(-.5,1.5)).rgb+texture2D(s,u+px*vec2(-1.5,-.5)).rgb+texture2D(s,u+px*vec2(.5,-1.5)).rgb)*.1875;gl_FragColor=vec4(c,1.);}', { s: { value: null }, px: { value: new T.Vector2() } }),
  up: pass('uniform sampler2D s,b;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float w=(2.-abs(float(x)))*(2.-abs(float(y)))/16.;c+=w*texture2D(s,u+px*vec2(x,y)).rgb;}gl_FragColor=vec4(texture2D(b,u).rgb+c*.92,1.);}', { s: { value: null }, b: { value: null }, px: { value: new T.Vector2() } }),
  final: pass(`uniform sampler2D s,b;uniform vec2 sun,px,dz;uniform float shaft,hurt,cold,t,gr,sat;uniform vec3 sc;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec3 c=texture2D(s,u).rgb;vec3 n=(texture2D(s,u+vec2(px.x,0.)).rgb+texture2D(s,u-vec2(px.x,0.)).rgb+texture2D(s,u+vec2(0.,px.y)).rgb+texture2D(s,u-vec2(0.,px.y)).rgb)*.25;c=max(c+(c-n)*.22,0.);vec3 g=texture2D(b,u).rgb;c+=g*.16;
 if(shaft>.01){vec3 r=vec3(0.);vec2 d=(sun-u)/20.;vec2 p=u+d*h(u+t)*1.;for(int i=0;i<18;i++){r+=min(texture2D(b,p).rgb,vec3(3.))*(1.-float(i)/18.);p+=d;}c+=r/18.*sc*shaft;}
 vec2 v=u-.5;c*=1.-dot(v,v)*.72;c=aces(c*1.3);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c=mix(c,c*c*(3.-2.*c),.18);c+=(vec3(.012,.004,-.012)*smoothstep(.35,.9,l)+vec3(-.01,.0,.018)*smoothstep(.4,.0,l));
 float e=smoothstep(.25,.95,length(v*vec2(1.15,1.25))*1.25);c=mix(c,vec3(.32,.015,.01)*(.5+l),e*hurt);c=mix(c,vec3(.6,.82,1.)*(.25+l*.9),e*cold*.8);c=mix(vec3(dot(c,vec3(.33))),c,1.-hurt*.35);c=pow(max(c,0.),vec3(1./2.2));c+=(h(u*731.+fract(t))-.5)*gr;gl_FragColor=vec4(c,1.);}`, { s: { value: null }, b: { value: null }, sun: { value: new T.Vector2() }, px: { value: new T.Vector2() }, dz: { value: new T.Vector2() }, shaft: { value: 0 }, hurt: { value: 0 }, cold: { value: 0 }, t: { value: 0 }, gr: { value: .022 }, sat: { value: .94 }, sc: { value: col(0xffffff) } }),
  size(w, h) {
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h)); if (w === this.w && h === this.h && this.rt && this.smp === (this.q > 0 ? 4 : 0)) return; this.w = w; this.h = h; this.smp = this.q > 0 ? 4 : 0; if (this.rt) this.rt.dispose(); this.mips.forEach(m => m.forEach(x => x.dispose())); this.mips = [];
    this.rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: this.smp }); let a = w >> 1, b = h >> 1; for (let i = 0; i < 6 && a > 4 && b > 4; i++) { const mk = () => new T.WebGLRenderTarget(a, b, { type: T.HalfFloatType, depthBuffer: false }); this.mips.push([mk(), mk()]); a >>= 1; b >>= 1; }
  },
  blit(m, to) { QUAD.material = m; R3.setRenderTarget(to); R3.render(qs, qc); },
  /* draw one player's view into a part of the screen */
  view(cam, x, y, w, h, p) {
    if (LOOK.fast) { R3.setRenderTarget(null); R3.setViewport(x, y, w, h); R3.setScissor(x, y, w, h); R3.setScissorTest(true); R3.setClearColor(0, 1); R3.clear(); sky.position.copy(cam.position); R3.render(scene, cam); R3.setScissorTest(false); return; }
    const pr = this.scale; this.size(w * pr, h * pr); R3.setRenderTarget(this.rt); R3.setClearColor(0, 1); R3.clear(); sky.position.copy(cam.position); R3.render(scene, cam); const M = this.mips, f = this.final.uniforms;
    this.bright.uniforms.s.value = this.rt.texture; this.bright.uniforms.px.value.set(.5 / this.w, .5 / this.h); this.blit(this.bright, M[0][0]); for (let i = 1; i < M.length; i++) { this.down.uniforms.s.value = M[i - 1][0].texture; this.down.uniforms.px.value.set(1 / M[i - 1][0].width, 1 / M[i - 1][0].height); this.blit(this.down, M[i][0]); }
    let last = M[M.length - 1][0]; for (let i = M.length - 2; i >= 0; i--) { this.up.uniforms.s.value = last.texture; this.up.uniforms.b.value = M[i][0].texture; this.up.uniforms.px.value.set(1 / last.width, 1 / last.height); this.blit(this.up, M[i][1]); last = M[i][1]; }
    _a.copy(SKY.dir).multiplyScalar(500).add(cam.position).project(cam); const fr = cam.getWorldDirection(_b).dot(SKY.dir); f.sun.value.set(_a.x * .5 + .5, _a.y * .5 + .5); f.shaft.value = fr > 0 ? smooth(.1, .75, fr) * .34 * (1 - now.cloud * .5) : 0; f.sc.value.copy(now.sun);
    f.s.value = this.rt.texture; f.b.value = last.texture; f.px.value.set(1 / this.w, 1 / this.h); f.t.value = SKY.t % 10; f.hurt.value = p ? p.red : 0; f.cold.value = p ? p.cold || 0 : 0; QUAD.material = this.final; R3.setRenderTarget(null); R3.setViewport(x, y, w, h); R3.setScissor(x, y, w, h); R3.setScissorTest(true); R3.render(qs, qc); R3.setScissorTest(false);
  } };

/* Fast: no shadows, no film effects, no surface relief or reflections, no small lights, no grass, a third of the trees, simple noise, coarse land, half the sparks */
function setLook(fast, mid) {
  const ch = LOOK.fast !== fast; LOOK.fast = fast; for (const { im, n } of LOOK.sets) { const t = im.userData.tree, grass = n === 6500 || n > 3000; im.count = Math.round(n * (grass ? (fast ? 0 : mid ? .45 : 1) : t ? (fast ? .34 : mid ? .7 : 1) : fast ? .5 : 1)); im.visible = im.count > 0; } if (!ch) return;
  R3.toneMapping = fast ? T.ACESFilmicToneMapping : T.NoToneMapping; R3.toneMappingExposure = 1.25; R3.shadowMap.enabled = !fast; sun.castShadow = !fast; for (const l of lights) l.visible = !fast; SECT.lamp.visible = !fast; LOOK.land.geometry = fast ? LOOK.coarse() : LOOK.fine; scene.environment = fast || !ENV.rt ? null : ENV.rt.texture; if (!fast) { ENV.t = .1; ENV.n = 2; }
  const seen = new Set(); scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) { if (!seen.has(m)) { seen.add(m); lookMat(m); } } }); if (fast && Post.rt) { Post.rt.dispose(); Post.rt = null; Post.mips.forEach(m => m.forEach(x => x.dispose())); Post.mips = []; Post.w = 0; }
}
function lookMat(m) { m.defines = m.defines || {}; const f = LOOK.fast; if (f) m.defines.LOWQ = ''; else delete m.defines.LOWQ; if (m.normalMap || m.userData.nm) { m.userData.nm = m.userData.nm || m.normalMap; m.normalMap = f ? null : m.userData.nm; } if (m.isMeshStandardMaterial && m.userData.mt === undefined) m.userData.mt = m.metalness; if (m.isMeshStandardMaterial) m.metalness = f ? m.userData.mt * .2 : m.userData.mt; m.needsUpdate = true; }
