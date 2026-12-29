'use strict';
/* Ironvale — the look: shared light and mist, the modelling kit, painted materials, picture icons.
   Everything in the world is drawn with one lighting function (LIT) so land, buildings, creatures and tools sit together. */

/* ---------- shared light: one set of uniforms for the whole world ---------- */
const U = {
  uSun: { value: new THREE.Color(1, .93, .8) }, uSunDir: { value: new THREE.Vector3(.5, .7, .5).normalize() }, uSky: { value: new THREE.Color(.5, .62, .8) }, uGnd: { value: new THREE.Color(.34, .3, .22) },
  uFloor: { value: new THREE.Color(.02, .023, .034) }, uFog: { value: new THREE.Color(.7, .8, .9) }, uFogSun: { value: new THREE.Color(1, .85, .6) }, uFogR: { value: new THREE.Vector2(34, 110) },
  uTime: { value: 0 }, uNight: { value: 0 }, uNoise: { value: null }
};
U.uNoise.value = (function () { // a small tiling noise picture: r broad, g fine, b streaks, a cells
  const S = 128, d = new Uint8Array(S * S * 4), r = (s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; })(4711);
  const lay = (n) => { const g = Float32Array.from({ length: n * n }, r); return (x, y) => { const fx = x / S * n, fy = y / S * n, x0 = Math.floor(fx) % n, y0 = Math.floor(fy) % n, x1 = (x0 + 1) % n, y1 = (y0 + 1) % n; let a = fx % 1, b = fy % 1; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); return (g[y0 * n + x0] * (1 - a) + g[y0 * n + x1] * a) * (1 - b) + (g[y1 * n + x0] * (1 - a) + g[y1 * n + x1] * a) * b; }; };
  const A = [lay(4), lay(8), lay(16)], F = [lay(16), lay(32), lay(64)], pts = Array.from({ length: 40 }, () => [r() * S, r() * S]);
  const st = (function () { const n = 32, m = 8, g = Float32Array.from({ length: n * m }, r); return (x, y) => { const fx = x / S * n, fy = y / S * m, x0 = Math.floor(fx) % n, y0 = Math.floor(fy) % m, x1 = (x0 + 1) % n, y1 = (y0 + 1) % m, a = fx % 1, b = fy % 1; return (g[y0 * n + x0] * (1 - a) + g[y0 * n + x1] * a) * (1 - b) + (g[y1 * n + x0] * (1 - a) + g[y1 * n + x1] * a) * b; }; })();
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4; d[i] = 255 * (A[0](x, y) * .5 + A[1](x, y) * .32 + A[2](x, y) * .18); d[i + 1] = 255 * (F[0](x, y) * .45 + F[1](x, y) * .33 + F[2](x, y) * .22); d[i + 2] = 255 * st(x, y);
    let a = 1e9, b = 1e9; for (const p of pts) { let dx = Math.abs(x - p[0]), dy = Math.abs(y - p[1]); dx = Math.min(dx, S - dx); dy = Math.min(dy, S - dy); const q = Math.hypot(dx, dy); if (q < a) { b = a; a = q; } else if (q < b) b = q; } d[i + 3] = Math.min(255, (b - a) * 34); }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
})();

const LIT = `
uniform vec3 uSun; uniform vec3 uSunDir; uniform vec3 uSky; uniform vec3 uGnd; uniform vec3 uFloor; uniform vec3 uFog; uniform vec3 uFogSun; uniform vec2 uFogR; uniform float uTime; uniform float uNight;
vec3 toLin(vec3 c){ return pow(max(c, 0.0), vec3(2.2)); }
vec3 finish(vec3 c){ c = c * (1.0 + c * 0.12) / (1.0 + c * 0.42); return pow(max(c, 0.0), vec3(1.0 / 2.2)); }
vec3 mist(vec3 c, vec3 wp){ vec3 d = wp - cameraPosition; float r = length(d); float f = smoothstep(uFogR.x, uFogR.y, r); f = f * f * 0.35 + f * 0.65; float s = pow(max(dot(d / max(r, 0.001), uSunDir), 0.0), 6.0); return mix(c, mix(uFog, uFogSun, s * 0.6), f); }
vec3 shine(vec3 alb, vec3 N, vec3 L, float sh, float emis, float wrap){
  float open = smoothstep(0.62, 0.98, L.r), amb = L.r * (0.35 + 0.65 * L.r);
  float nl = max((dot(N, SDIR) + wrap) / (1.0 + wrap), 0.0);
  vec3 a = mix(uGnd, uSky, N.y * 0.5 + 0.5) * amb * (0.3 + 0.7 * L.b);
  vec3 b = vec3(1.0, 0.56, 0.24) * pow(L.g, 1.7) * 1.5 * (0.5 + 0.5 * L.b);
  vec3 c = alb * (uSun * nl * sh * open * (0.55 + 0.45 * L.b) + a + b + uFloor * (0.35 + 0.65 * L.b));
  return c + alb * emis * 1.9; }
`;
const VCOM = `#include <common>
#include <shadowmap_pars_vertex>
varying vec3 vW; varying vec3 vN; uniform float uTime;`;
const VEND = `vec4 worldPosition = modelMatrix * vec4(p, 1.0); vec3 transformedNormal = normalMatrix * normal; vN = normalize(mat3(modelMatrix) * normal); vW = worldPosition.xyz;
#include <shadowmap_vertex>
gl_Position = projectionMatrix * viewMatrix * worldPosition;`;
const FCOM = `#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
varying vec3 vW; varying vec3 vN;`;
function shaderMat(o) {
  const un = Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.lights), {}); for (const k in U) un[k] = U[k]; Object.assign(un, o.uniforms || {});
  return new THREE.ShaderMaterial({ uniforms: un, vertexShader: VCOM + o.vs, fragmentShader: FCOM + '\n#define SDIR ' + (o.sdir || 'uSunDir') + '\n' + LIT + o.fs, lights: true, transparent: !!o.transparent, side: o.side || THREE.FrontSide, depthWrite: o.depthWrite !== false, defines: o.defines || {}, extensions: { derivatives: true } });
}

/* land, trunks, plants and furniture: colour lives on the corners, detail comes from world-space noise so nothing repeats */
const matPaint = shaderMat({
  vs: `attribute vec4 alb; attribute vec4 alb2; attribute vec4 lit; varying vec4 vA; varying vec4 vB; varying vec4 vL;
  void main(){ vec3 p = position; vA = alb; vB = alb2; vL = lit; float s = alb2.w; if (s > 0.0) { p.x += sin(uTime * 1.7 + p.x * 0.7 + p.z * 0.5) * 0.16 * s; p.z += cos(uTime * 1.3 + p.x * 0.4 + p.z * 0.8) * 0.13 * s; } ${VEND} }`,
  fs: `varying vec4 vA; varying vec4 vB; varying vec4 vL; uniform sampler2D uNoise;
  void main(){ vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 alb = vA.rgb; float dt = vL.a;
    vec2 q = abs(N.y) > 0.6 ? vW.xz : vec2(vW.x * abs(N.z) + vW.z * abs(N.x) + (vW.x + vW.z) * 0.02, vW.y);
    vec4 n1 = texture2D(uNoise, q * 0.085), n2 = texture2D(uNoise, q * 0.31 + 0.37);
    if (dt > 0.05) { vec4 n0 = texture2D(uNoise, vW.xz * 0.012);
      float up = smoothstep(0.46, 0.66, N.y + (n2.r - 0.5) * 0.42 + (n1.g - 0.5) * 0.2); vec3 top = vA.rgb, side = vB.rgb; float g = clamp(top.g * 2.0 - top.r - top.b, 0.0, 1.0);
      top = mix(top, top * vec3(1.26, 1.1, 0.72), g * smoothstep(0.42, 0.78, n0.r + (n1.r - 0.5) * 0.5) * 1.5); top *= mix(1.0, 0.7 + 0.6 * n1.r, 0.85); top *= 0.84 + 0.32 * mix(n2.g, n2.b, g * 0.5);
      float strata = texture2D(uNoise, vec2(vW.y * 0.16 + n1.r * 0.13, (vW.x + vW.z) * 0.01)).g; side *= 0.8 + 0.16 * strata + 0.28 * n2.r; side *= 1.0 - 0.13 * (1.0 - smoothstep(0.05, 0.4, n1.a)) * (1.0 - g);
      // grass and snow hang a ragged lip over the sides; blocks close by show a soft edge so each one is easy to pick out
      vec3 aN = abs(N); float lip = step(0.03, distance(vA.rgb, vB.rgb)) * step(aN.y, 0.3) * smoothstep(0.0, 0.05, fract(vW.y - 0.002) - 0.8 + 0.24 * (texture2D(uNoise, vec2(q.x * 0.33, 0.21)).g - 0.35));
      alb = mix(side, top, max(up, lip));
      vec2 e = aN.y > 0.6 ? vW.xz : aN.x > aN.z ? vW.zy : vW.xy; e = min(fract(e), 1.0 - fract(e)); alb *= 1.0 - 0.13 * (1.0 - smoothstep(0.008, 0.032, min(e.x, e.y))) * (1.0 - smoothstep(7.0, 20.0, distance(vW, cameraPosition))); }
    else alb *= 0.9 + 0.2 * n2.g;
    float sh = getShadowMask(); vec3 c = shine(toLin(alb), N, vL.rgb, sh, vA.a, vB.a > 0.0 ? 0.45 : 0.0); gl_FragColor = vec4(finish(c), 1.0); gl_FragColor.rgb = mist(gl_FragColor.rgb, vW); }`,
  side: THREE.DoubleSide
});
/* built blocks: painted tiles */
const matTile = shaderMat({ uniforms: { map: { value: null } },
  vs: `attribute vec4 alb; attribute vec4 lit; varying vec4 vA; varying vec4 vL; varying vec2 vU; void main(){ vec3 p = position; vA = alb; vL = lit; vU = uv; ${VEND} }`,
  fs: `varying vec4 vA; varying vec4 vL; varying vec2 vU; uniform sampler2D map; uniform sampler2D uNoise;
  void main(){ vec4 t = texture2D(map, vU); if (t.a < 0.45) discard; vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; float n = texture2D(uNoise, vec2(vW.x + vW.z, vW.y + vW.z * 0.31) * 0.07).r; vec3 alb = t.rgb * vA.rgb * 2.0 * (0.86 + 0.28 * n);
    vec3 c = shine(toLin(alb), N, vL.rgb, getShadowMask(), vA.a * 0.1, 0.0) + vec3(1.0, 0.5, 0.14) * vA.a * uNight * smoothstep(0.1, 0.7, vL.g) * (0.35 + t.g * 1.3); gl_FragColor = vec4(finish(c), 1.0); gl_FragColor.rgb = mist(gl_FragColor.rgb, vW); }`, side: THREE.DoubleSide });
/* leaves */
const matLeaf = shaderMat({ uniforms: { map: { value: null } },
  vs: `attribute vec4 alb; attribute vec4 lit; varying vec4 vA; varying vec4 vL; varying vec2 vU; void main(){ vec3 p = position; vA = alb; vL = lit; vU = uv; float s = lit.a; p.x += sin(uTime * 1.2 + p.x * 0.6 + p.y * 0.4) * 0.09 * s; p.y += sin(uTime * 1.9 + p.x + p.z * 0.9) * 0.04 * s; p.z += cos(uTime * 1.05 + p.z * 0.6 + p.y * 0.3) * 0.08 * s; ${VEND} }`,
  fs: `varying vec4 vA; varying vec4 vL; varying vec2 vU; uniform sampler2D map;
  void main(){ vec4 t = texture2D(map, vU); if (t.a < 0.42) discard; vec3 N = normalize(vN); float sh = getShadowMask(); vec3 alb = toLin(vA.rgb * (0.55 + 0.9 * t.r));
    vec3 L = vec3(max(vL.r, 0.72 * step(0.2, vL.r)), vL.g, vL.b); vec3 c = shine(alb, N, L, mix(0.35, 1.0, sh), 0.0, 0.5); float back = pow(max(dot(normalize(vW - cameraPosition), uSunDir), 0.0), 3.0); c += alb * uSun * back * 0.7 * sh * vL.r; gl_FragColor = vec4(finish(c), 1.0); gl_FragColor.rgb = mist(gl_FragColor.rgb, vW); }`, side: THREE.DoubleSide });
/* water and lava */
const matWater = shaderMat({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vs: `attribute vec4 lit; varying vec4 vL; void main(){ vec3 p = position; vL = lit; if (normal.y > 0.5) p.y += (sin(uTime * 1.3 + p.x * 0.8 + p.z * 0.6) + sin(uTime * 0.9 - p.x * 0.5 + p.z * 0.9)) * 0.022; ${VEND} }`,
  fs: `varying vec4 vL; uniform sampler2D uNoise;
  void main(){ vec3 V = normalize(cameraPosition - vW); vec2 q = vW.xz; float a = texture2D(uNoise, q * 0.05 + uTime * vec2(0.012, 0.007)).r, b = texture2D(uNoise, q * 0.13 - uTime * vec2(0.016, 0.02)).g;
    if (vL.a > 0.9) { float h = texture2D(uNoise, q * 0.06 + vec2(uTime * 0.006, 0.0) + a * 0.12).a; float k = smoothstep(0.0, 0.55, h); vec3 c = mix(vec3(1.0, 0.72, 0.22), vec3(0.62, 0.1, 0.03), k) * (0.85 + 0.35 * b); c = mix(c, vec3(0.2, 0.06, 0.05), smoothstep(0.7, 1.0, h) * 0.75); gl_FragColor = vec4(mist(c, vW), 1.0); return; }
    vec3 N = normalize(vec3((a - 0.5) * 0.55 + (b - 0.5) * 0.4, 1.0, (b - 0.5) * 0.55 - (a - 0.5) * 0.4)); if (vN.y < 0.5) N = normalize(vN + N * 0.2);
    float fr = pow(1.0 - max(dot(N, V), 0.0), 4.0); vec3 deep = toLin(vec3(0.1, 0.36, 0.44)), sky = toLin(uFog); vec3 L = vec3(vL.r, vL.g, 1.0);
    vec3 c = shine(deep, N, L, getShadowMask(), 0.0, 0.3); c = mix(c, sky * vL.r, clamp(fr * 0.8 + 0.06, 0.0, 0.85)); float sp = pow(max(dot(reflect(-uSunDir, N), V), 0.0), 140.0); c += uSun * sp * 2.5 * vL.r;
    float foam = smoothstep(0.52, 0.8, vL.b + (b - 0.5) * 0.7 + sin(uTime * 1.1 + a * 9.0) * 0.07); c = mix(c, shine(vec3(0.85), vec3(0.0, 1.0, 0.0), L, 1.0, 0.0, 0.0), foam * 0.6);
    gl_FragColor = vec4(mist(finish(c), vW), mix(0.74, 0.95, max(fr, foam))); }` });

/* creatures, tools and loose things: one instance per creature, so each can flash, burn and take the light where it stands */
const CVS = `attribute vec4 alb; varying vec4 vA; void main(){ vec3 p = position; vA = alb; ${VEND} }`;
const CFS = `varying vec4 vA; uniform vec2 uLit; uniform vec3 uEmis; uniform float uFade; uniform sampler2D uNoise;
  void main(){ vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 a = toLin(vA.rgb); vec3 c = shine(a, N, vec3(uLit, 1.0), getShadowMask(), vA.a, 0.18) * HELDK;
    vec3 V = normalize(cameraPosition - vW); c += a * pow(1.0 - max(dot(N, V), 0.0), 3.0) * uSky * 0.55 * uLit.x; c += uEmis; gl_FragColor = vec4(finish(c), 1.0); NOMIST gl_FragColor.rgb = mist(gl_FragColor.rgb, vW); }`;
function cMat(held) { const m = shaderMat({ uniforms: { uLit: { value: new THREE.Vector2(1, 0) }, uEmis: { value: new THREE.Color(0, 0, 0) }, uFade: { value: 1 } }, vs: CVS, fs: CFS.replace('HELDK', held === 2 ? '0.7' : '1.0').replace('NOMIST', held ? '//' : '').replace(/\/\/([^\n]*)\n?/, held ? '} //$1\n' : ''), sdir: held ? 'normalize(vec3(-0.45, 0.8, 0.55))' : 'uSunDir', side: THREE.DoubleSide });
  m.emissive = m.uniforms.uEmis.value; m.lit = m.uniforms.uLit.value; return m; }
const matHeld = cMat(2), matIcon = cMat(true), matStill = cMat(false);

/* ---------- the modelling kit ---------- */
const hexC = c => [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255];
const shadeC = (c, k) => { const q = hexC(c).map(v => Math.max(0, Math.min(255, Math.round(v * k * 255)))); return (q[0] << 16) | (q[1] << 8) | q[2]; };
const mixC = (a, b, t) => { const p = hexC(a), q = hexC(b); return (Math.round((p[0] + (q[0] - p[0]) * t) * 255) << 16) | (Math.round((p[1] + (q[1] - p[1]) * t) * 255) << 8) | Math.round((p[2] + (q[2] - p[2]) * t) * 255); };
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _e = new THREE.Euler(), _m = new THREE.Matrix4();
class Geo {
  constructor() { this.p = []; this.n = []; this.a = []; this.i = []; this.sw = []; this.m = new THREE.Matrix4(); this.sway = 0; }
  at(x, y, z, r, s, fn) { const old = this.m.clone(), t = new THREE.Matrix4(); r = r || [0, 0, 0]; t.makeRotationFromEuler(_e.set(r[0], r[1], r[2])); if (s && s !== 1) t.scale(Array.isArray(s) ? _v.set(s[0], s[1], s[2]) : _v.set(s, s, s)); t.setPosition(x, y, z); this.m.multiply(t); fn(this); this.m = old; return this; }
  v(x, y, z, nx, ny, nz, c, e) { _v.set(x, y, z).applyMatrix4(this.m); _n.set(nx, ny, nz).transformDirection(this.m); this.p.push(_v.x, _v.y, _v.z); this.n.push(_n.x, _n.y, _n.z); const k = e ? 1 : .93 + .1 * _n.y; this.a.push(Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k), e || 0); this.sw.push(typeof this.sway === 'function' ? this.sway(_v.x, _v.y, _v.z) : this.sway); return this.p.length / 3 - 1; }
  box(x, y, z, w, h, d, col, o) { o = o || {}; if (o.r) { const q = Object.assign({}, o); delete q.r; return this.at(x, y, z, o.r, 1, g => g.box(0, 0, 0, w, h, d, col, q)); }
    const c = hexC(col), b = Math.min(o.b == null ? .02 : o.b, w / 2.2, h / 2.2, d / 2.2), hw = [w / 2, h / 2, d / 2], C = [x, y, z], e = o.e || 0, tp = o.taper == null ? 1 : o.taper;
    const P = (s, ax) => { const q = [0, 0, 0]; for (let a = 0; a < 3; a++) q[a] = s[a] * (hw[a] - (a === ax || !b ? 0 : b)); if (tp !== 1) { const k = 1 + (tp - 1) * (q[1] / h + .5); q[0] *= k; q[2] *= k; } return [C[0] + q[0], C[1] + q[1], C[2] + q[2]]; };
    const face = (pts, n) => { const u = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]], w2 = [pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2]], cr = (u[1] * w2[2] - u[2] * w2[1]) * n[0] + (u[2] * w2[0] - u[0] * w2[2]) * n[1] + (u[0] * w2[1] - u[1] * w2[0]) * n[2]; if (cr < 0) pts = pts.slice().reverse(); const f = this.p.length / 3; for (const q of pts) this.v(q[0], q[1], q[2], n[0], n[1], n[2], c, e); for (let k = 1; k < pts.length - 1; k++) this.i.push(f, f + k, f + k + 1); };
    const S = [-1, 1];
    for (let a = 0; a < 3; a++) for (const s of S) { const u = (a + 1) % 3, w2 = (a + 2) % 3, n = [0, 0, 0]; n[a] = s; face([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const q = [0, 0, 0]; q[a] = s; q[u] = i; q[w2] = j; return P(q, a); }), n); }
    if (b) { for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, w2 = (a + 2) % 3; for (const i of S) for (const j of S) { const n = [0, 0, 0]; n[u] = i * .707; n[w2] = j * .707; const q = t => { const r = [0, 0, 0]; r[a] = t; r[u] = i; r[w2] = j; return r; }; face([P(q(-1), u), P(q(1), u), P(q(1), w2), P(q(-1), w2)], n); } }
      for (const i of S) for (const j of S) for (const k of S) { const q = [i, j, k]; face([P(q, 0), P(q, 1), P(q, 2)], [i * .577, j * .577, k * .577]); } }
    return this; }
  ell(x, y, z, rx, ry, rz, col, o) { o = o || {}; if (o.r) { const q = Object.assign({}, o); delete q.r; return this.at(x, y, z, o.r, 1, g => g.ell(0, 0, 0, rx, ry, rz, col, q)); }
    const A = o.seg || 12, B = o.rows || Math.max(4, Math.round(A * .6)), c = hexC(col), c2 = o.c2 != null ? hexC(o.c2) : null, y0 = o.from == null ? 0 : o.from, y1 = o.to == null ? 1 : o.to, f = this.p.length / 3; // from/to: 0 = top, 1 = bottom
    for (let j = 0; j <= B; j++) { const t = (y0 + (y1 - y0) * j / B) * Math.PI, sy = Math.cos(t), sr = Math.sin(t), cc = c2 ? c.map((q, k) => q + (c2[k] - q) * smo((j / B - .35) / .3)) : c; for (let i = 0; i <= A; i++) { const a = i / A * 6.28318, w = o.lump ? 1 + Math.sin(a * 3 + j * 1.7) * o.lump : 1, nx = Math.cos(a) * sr, nz = Math.sin(a) * sr; const l = Math.hypot(nx / rx, sy / ry, nz / rz) || 1; this.v(x + nx * rx * w, y + sy * ry * w, z + nz * rz * w, nx / rx / l, sy / ry / l, nz / rz / l, cc, o.e || 0); } }
    for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const p = f + j * (A + 1) + i; this.i.push(p, p + 1, p + A + 1, p + 1, p + A + 2, p + A + 1); } return this; }
  cyl(x0, y0, z0, x1, y1, z1, r0, r1, col, o) { o = o || {}; const A = o.seg || 8, d = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0), L = d.length() || .001; d.divideScalar(L); const u = Math.abs(d.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), a = new THREE.Vector3().crossVectors(u, d).normalize(), b = new THREE.Vector3().crossVectors(d, a), c = hexC(col), c2 = o.c2 != null ? hexC(o.c2) : c, f = this.p.length / 3, sl = (r0 - r1) / L;
    const R = (cx, cy, cz, r, cc) => { for (let i = 0; i <= A; i++) { const t = i / A * 6.28318, k = Math.cos(t), s = Math.sin(t), nx = a.x * k + b.x * s, ny = a.y * k + b.y * s, nz = a.z * k + b.z * s; this.v(cx + nx * r, cy + ny * r, cz + nz * r, nx + d.x * sl, ny + d.y * sl, nz + d.z * sl, cc, o.e || 0); } };
    R(x0, y0, z0, r0, c); R(x1, y1, z1, r1, c2); for (let i = 0; i < A; i++) { const p = f + i; this.i.push(p, p + 1, p + A + 1, p + 1, p + A + 2, p + A + 1); }
    if (o.cap !== false) for (const [cx, cy, cz, r, s, cc] of [[x0, y0, z0, r0, -1, o.capC != null ? hexC(o.capC) : c], [x1, y1, z1, r1, 1, o.capC != null ? hexC(o.capC) : c2]]) { if (r < .004) continue; const m = this.v(cx, cy, cz, d.x * s, d.y * s, d.z * s, cc, o.e || 0); for (let i = 0; i <= A; i++) { const t = i / A * 6.28318, k = Math.cos(t), q = Math.sin(t); this.v(cx + (a.x * k + b.x * q) * r, cy + (a.y * k + b.y * q) * r, cz + (a.z * k + b.z * q) * r, d.x * s, d.y * s, d.z * s, cc, o.e || 0); } for (let i = 0; i < A; i++) this.i.push(m, m + 1 + i, m + 2 + i); }
    return this; }
  limb(x0, y0, z0, x1, y1, z1, r0, r1, col, o) { o = Object.assign({ seg: 9 }, o); this.cyl(x0, y0, z0, x1, y1, z1, r0, r1, col, Object.assign({ cap: false }, o)); const q = { seg: o.seg, rows: 5, e: o.e }; this.ell(x0, y0, z0, r0, r0, r0, col, q); this.ell(x1, y1, z1, r1, r1, r1, o.c2 != null ? o.c2 : col, q); return this; }
  lathe(pr, col, o) { o = o || {}; const A = o.seg || 12, f = this.p.length / 3; for (let j = 0; j < pr.length; j++) { const a = pr[Math.max(0, j - 1)], b = pr[Math.min(pr.length - 1, j + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, c = hexC(pr[j][2] != null ? pr[j][2] : col); for (let i = 0; i <= A; i++) { const t = i / A * 6.28318; this.v(Math.cos(t) * pr[j][0], pr[j][1], Math.sin(t) * pr[j][0], Math.cos(t) * dy / l, -dx / l, Math.sin(t) * dy / l, c, o.e || 0); } }
    for (let j = 0; j < pr.length - 1; j++) for (let i = 0; i < A; i++) { const p = f + j * (A + 1) + i; this.i.push(p, p + A + 1, p + 1, p + 1, p + A + 1, p + A + 2); } return this; }
  tri(a, b, c, col, e) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1, k = hexC(col); const f = this.p.length / 3; for (const q of [a, b, c]) this.v(q[0], q[1], q[2], n[0] / l, n[1] / l, n[2] / l, k, e); this.i.push(f, f + 1, f + 2); return this; }
  quad(a, b, c, d, col, e) { this.tri(a, b, c, col, e); return this.tri(a, c, d, col, e); }
  prism(pts, z0, z1, col, o) { o = o || {}; const n = pts.length, cx = pts.reduce((s, p) => s + p[0], 0) / n, cy = pts.reduce((s, p) => s + p[1], 0) / n, bv = o.bev || 0; // flat outline with thickness; bev raises the middle, as on a blade
    for (const s of [0, 1]) { const z = s ? z1 : z0, zc = z + (s ? bv : -bv); for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; if (s) this.tri([a[0], a[1], z], [b[0], b[1], z], [cx, cy, zc], col, o.e); else this.tri([b[0], b[1], z], [a[0], a[1], z], [cx, cy, zc], col, o.e); } }
    if (z1 - z0 > .001) for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; this.quad([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1], o.edge != null ? o.edge : col, o.e); } return this; }
  add(g, x, y, z, r, s) { return this.at(x || 0, y || 0, z || 0, r, s || 1, () => { const f = this.p.length / 3; for (let k = 0; k < g.p.length / 3; k++) { _v.set(g.p[k * 3], g.p[k * 3 + 1], g.p[k * 3 + 2]).applyMatrix4(this.m); _n.set(g.n[k * 3], g.n[k * 3 + 1], g.n[k * 3 + 2]).transformDirection(this.m); this.p.push(_v.x, _v.y, _v.z); this.n.push(_n.x, _n.y, _n.z); this.a.push(g.a[k * 4], g.a[k * 4 + 1], g.a[k * 4 + 2], g.a[k * 4 + 3]); this.sw.push(g.sw[k]); } for (const i of g.i) this.i.push(i + f); }); }
  build() { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); b.setAttribute('alb', new THREE.BufferAttribute(Uint8Array.from(this.a, v => Math.max(0, Math.min(255, Math.round(v * 255)))), 4, true)); b.setIndex(this.i); b.computeBoundingSphere(); return b; }
}
const smo = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const geoCache = new Map();
const cached = (k, fn) => { let g = geoCache.get(k); if (!g) { const q = new Geo(); fn(q); g = q.build(); geoCache.set(k, g); } return g; };

/* ---------- metals and cloth ---------- */
const METAL = { wood: [0xa8743e, 0x7a5028], stone: [0x99989a, 0x6c6a70], iron: [0xb4bbc6, 0x79818f], steel: [0xdfe6ef, 0x98a4b6], moon: [0xb8e2ff, 0x6fa6d8], sun: [0xffcb62, 0xd0752a], gold: [0xf2c04a, 0xb07a1c], bone: [0xe8dcc0, 0xb8a47c], dark: [0x3a3a42, 0x232329] };
const WOOD = 0x7d5433, WOODD = 0x573a24, WOODL = 0xa87a4a, LEATHER = 0x6b4528;

/* ---------- picture icons and portraits, rendered from the real models ---------- */
const shotScene = new THREE.Scene(), shotCam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 60);
let shotRT = null;
const DAYU = { uSun: [1.55, 1.42, 1.2], uSky: [.62, .7, .86], uGnd: [.42, .38, .34], uFloor: [.03, .03, .04] };
function shoot3(objs, size, h, frame) { // draws objects to a small picture and hands back a canvas
  const w2 = size * 2, h2 = (h || size) * 2; if (!shotRT || shotRT.width !== w2 || shotRT.height !== h2) { if (shotRT) shotRT.dispose(); shotRT = new THREE.WebGLRenderTarget(w2, h2); }
  const keep = {}; for (const k in DAYU) { keep[k] = U[k].value.clone(); U[k].value.setRGB(...DAYU[k]); }
  const kl = isoLit.value.clone(); isoLit.value.set(1, 0);
  for (const o of objs) shotScene.add(o); shotScene.updateMatrixWorld(true);
  const asp = w2 / h2; let c, r;
  if (frame) { c = frame.c; r = frame.r; } else { const bb = new THREE.Box3(); for (const o of objs) bb.expandByObject(o); c = bb.getCenter(new THREE.Vector3()); const s = bb.getSize(new THREE.Vector3()); r = Math.max(s.x / asp, s.y) * .54; }
  shotCam.left = -r * asp; shotCam.right = r * asp; shotCam.top = r; shotCam.bottom = -r; shotCam.position.set(c.x, c.y, c.z + 20); shotCam.lookAt(c); shotCam.updateProjectionMatrix(); shotCam.updateMatrixWorld();
  const px = new Uint8Array(w2 * h2 * 4), sc = renderer.getScissorTest(), sm = renderer.shadowMap.enabled; renderer.setScissorTest(false); renderer.setClearColor(0x000000, 0);
  renderer.setRenderTarget(shotRT); renderer.clear(); renderer.render(shotScene, shotCam); renderer.readRenderTargetPixels(shotRT, 0, 0, w2, h2, px); renderer.setRenderTarget(null); renderer.setScissorTest(sc);
  for (const o of objs) shotScene.remove(o); for (const k in keep) U[k].value.copy(keep[k]); isoLit.value.copy(kl); void sm;
  const a = document.createElement('canvas'); a.width = w2; a.height = h2; const g = a.getContext('2d'), im = g.createImageData(w2, h2); for (let y = 0; y < h2; y++) im.data.set(px.subarray((h2 - 1 - y) * w2 * 4, (h2 - y) * w2 * 4), y * w2 * 4); g.putImageData(im, 0, 0);
  const b = document.createElement('canvas'); b.width = w2 / 2; b.height = h2 / 2; const q = b.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(a, 0, 0, w2 / 2, h2 / 2); return b;
}
