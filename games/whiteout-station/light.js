/* Whiteout Station speed: how much work each pixel costs.
   The lamps never move, so their light is worked out once per station (walls included) and kept in a block of space the size of the station.
   A wall then looks its lamplight up in one step instead of adding up ten lamps. Grime and grain come from one small stored noise too.
   Three quality steps: 0 fast, 1 balanced, 2 fancy (soft moving lamp shadows, contact shadows, glow). */
const LV = { now: 1, all: new Set(), cell: 0.32, cache: new Map() };
const vol0 = new T.Data3DTexture(new Uint16Array(4), 1, 1, 1);
const LU = { vol: { value: vol0 }, volO: { value: new V3() }, volS: { value: new V3() }, lampC: { value: new T.Color() }, nz: { value: null } };
{ // 64 steps across 8 metres, wrapping: red is layered noise, green is plain noise
  const N = 64, P = 8, d = new Uint8Array(N * N * N * 2), lat = {}, L = n => lat[n] || (lat[n] = Float32Array.from({ length: n * n * n }, Math.random)), at = (x, y, z, f) => { const n = P * f, a = L(n), X = x / N * n, Y = y / N * n, Z = z / N * n, i = X | 0, j = Y | 0, k = Z | 0, s = t => t * t * (3 - 2 * t), u = s(X - i), v = s(Y - j), w = s(Z - k), g = (p, q, r) => a[((r % n) * n + q % n) * n + p % n]; const m = (p, q, t) => p + (q - p) * t; return m(m(m(g(i, j, k), g(i + 1, j, k), u), m(g(i, j + 1, k), g(i + 1, j + 1, k), u), v), m(m(g(i, j, k + 1), g(i + 1, j, k + 1), u), m(g(i, j + 1, k + 1), g(i + 1, j + 1, k + 1), u), v), w); };
  let o = 0; for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = at(x, y, z, 1), b = at(x, y, z, 2), c = at(x, y, z, 4); d[o++] = (a * 0.55 + b * 0.3 + c * 0.15) * 255; d[o++] = a * 255; }
  const t = new T.Data3DTexture(d, N, N, N); t.format = T.RGFormat; t.type = T.UnsignedByteType; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; LU.nz.value = t;
}
const NOISE_FAST = '\nuniform highp sampler3D nz;\nfloat h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}\nfloat vn(vec3 p){return texture(nz,p*.125).g;}\nfloat fb(vec3 p){return texture(nz,p*.125).r;}\n';
const LAMPS = `
#if NUM_DIR_LIGHTS < 2 && defined(RE_Direct)
{ vec3 wN=geometryNormal*mat3(viewMatrix),wP=cameraPosition-vViewPosition*mat3(viewMatrix); vec4 L=texture(vol,(wP+wN*.2-volO)*volS); float len=length(L.xyz);
 if(L.a>.002){ directLight.direction=normalize((viewMatrix*vec4(L.xyz,0.)).xyz); directLight.color=lampC*len; directLight.visible=true;
  RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
  reflectedLight.indirectDiffuse+=lampC*(max(0.,L.a-len)*.3+L.a*.035)*BRDF_Lambert(material.diffuseColor); } }
#endif
`;
const CHUNK = T.ShaderChunk.lights_fragment_begin.replace(/RE_Direct\( directLight/g, 'if ( directLight.visible ) RE_Direct( directLight').replace('getPointLightInfo( pointLight, geometryPosition, directLight );', 'if ( pointLight.color.r > 0.0 ) getPointLightInfo( pointLight, geometryPosition, directLight ); else directLight.visible = false;').replace('#if defined( RE_IndirectDiffuse )', LAMPS + '\n#if defined( RE_IndirectDiffuse )');
const CHEAP = `
void RE_Direct_Lo(const in IncidentLight l,const in vec3 p,const in vec3 n,const in vec3 v,const in vec3 c,const in PhysicalMaterial m,inout ReflectedLight r){r.directDiffuse+=saturate(dot(n,l.direction))*l.color*BRDF_Lambert(m.diffuseColor);}
#undef RE_Direct
#define RE_Direct RE_Direct_Lo
`;
function lite(m, s) {
  LV.all.add(m); Object.assign(s.uniforms, LU); const lo = LV.now === 0, env = LV.now === 2 || (!lo && (m.metalness > 0.25 || m.envMapIntensity >= 0.9)); let f = s.fragmentShader;
  f = f.replace('#include <lights_fragment_begin>', CHUNK); if (lo) f = f.replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>' + CHEAP).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor*=.3;');
  if (!env) f = f.replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n#undef RE_IndirectSpecular\n');
  s.fragmentShader = (lo ? '#define LOWQ\n#undef USE_NORMALMAP\n#undef USE_NORMALMAP_TANGENTSPACE\n' : '') + (env ? '' : '#undef USE_ENVMAP\n') + 'uniform highp sampler3D vol;uniform vec3 volO,volS,lampC;\n' + f;
}
Object.defineProperty(T.MeshStandardMaterial.prototype, 'onBeforeCompile', { configurable: true, get() { const m = this; return m._lite || (m._lite = (s, r) => { if (m._obc) m._obc(s, r); lite(m, s); }); }, set(f) { this._obc = f; } });
Object.defineProperty(T.MeshStandardMaterial.prototype, 'customProgramCacheKey', { configurable: true, get() { const m = this; return () => 'q' + LV.now + (m.metalness > 0.25 || m.envMapIntensity >= 0.9 ? 'e' : '') + (m._key ? m._key() : ''); }, set(f) { this._key = f; } });
/* add up every lamp at every point of the station, stopping light at walls, floors and ceilings */
function bakeLamps() {
  const key = ST.name + (UP.on ? 'w' : '') + (LV.now === 2), had = LV.cache.get(key), S = ST.cell || LV.cell, ox = PADM - 2, oz = PADM - 2, oy = ST.low || -2.2, nx = Math.ceil((ST.size[0] + 4) / S), nz = Math.ceil((ST.size[1] + 4) / S), ny = Math.ceil((6.4 - oy) / S); let t = had;
  if (!t) {
    const walls = boxes.filter(b => b.bul && !b.door && !b.furn && !b.pl && (b.wall || b.fl || (b.x1 - b.x0) * (b.z1 - b.z0) > 3)), A = new Float32Array(nx * ny * nz * 4);
    lights.lamps.forEach((l, i) => { const spot = l.isSpotLight; if (spot && LV.now === 2) return; const X = l.position.x, Y = l.position.y, Z = l.position.z, D = l.distance, I = l.userData.b, c0 = spot ? Math.cos(l.angle) : 0, c1 = spot ? Math.cos(l.angle * (1 - l.penumbra)) : 0, near = walls.filter(b => b.x0 < X + D && b.x1 > X - D && b.z0 < Z + D && b.z1 > Z - D && !(X > b.x0 && X < b.x1 && Z > b.z0 && Z < b.z1 && Y > b.y0 - 0.05 && Y < b.y1));
      for (let k = Math.max(1, (Z - D - oz) / S | 0); k < Math.min(nz - 1, (Z + D - oz) / S); k++) for (let j = 1; j < ny - 1; j++) for (let n = Math.max(1, (X - D - ox) / S | 0); n < Math.min(nx - 1, (X + D - ox) / S); n++) {
        const x = ox + (n + 0.5) * S, y = oy + (j + 0.5) * S, z = oz + (k + 0.5) * S, dx = X - x, dy = Y - y, dz = Z - z, d = Math.hypot(dx, dy, dz); if (d > D) continue; let a = I / Math.max(Math.pow(d, l.decay), 0.6) * Math.pow(clamp(1 - Math.pow(d / D, 4), 0, 1), 2); if (spot) { const q = clamp((dy / d - c0) / (c1 - c0), 0, 1); a *= q * q * (3 - 2 * q); } if (a < 0.004) continue;
        let hit = false; for (const b of near) { let t0 = 0.02, t1 = 0.98; const ax = (b.x0 - x) / dx, bx = (b.x1 - x) / dx, ay = (b.y0 - y) / dy, by = (b.y1 - y) / dy, az = (b.z0 - z) / dz, bz = (b.z1 - z) / dz; t0 = Math.max(t0, Math.min(ax, bx), Math.min(ay, by), Math.min(az, bz)); t1 = Math.min(t1, Math.max(ax, bx), Math.max(ay, by), Math.max(az, bz)); if (t0 < t1) { hit = true; break; } }
        const o = ((k * ny + j) * nx + n) * 4; if (hit) a *= spot ? 0.02 : 0.04; A[o] += dx / d * a; A[o + 1] += dy / d * a; A[o + 2] += dz / d * a; A[o + 3] += a; } });
    const H = new Uint16Array(A.length); for (let i = 0; i < A.length; i++) H[i] = A[i] ? T.DataUtils.toHalfFloat(A[i]) : 0; t = new T.Data3DTexture(H, nx, ny, nz); t.format = T.RGBAFormat; t.type = T.HalfFloatType; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; LV.cache.set(key, t);
  }
  LU.vol.value = t; LU.volO.value.set(ox, oy, oz); LU.volS.value.set(1 / (nx * S), 1 / (ny * S), 1 / (nz * S));
}
/* called on a new station and whenever the quality changes */
function relight() {
  bakeLamps(); lights.lamps.forEach(l => { l.visible = LV.now === 2 && !!l.isSpotLight; if (l.isSpotLight) l.castShadow = LV.now === 2; });
  if (moonL) { moonL.castShadow = true; moonL.shadow.autoUpdate = false; moonL.shadow.needsUpdate = true; } R.shadowMap.enabled = true; const ty = LV.now === 2 ? T.PCFSoftShadowMap : T.BasicShadowMap;
  R.shadowMap.type = ty; LV.all.forEach(m => { m.needsUpdate = true; [m.map, m.normalMap].forEach(t => { const a = [2, 4, 8][LV.now]; if (t && t.anisotropy !== a) { t.anisotropy = a; t.needsUpdate = true; } }); }); lights.cones.forEach(o => o.userData.off = LV.now === 0);
}
function lampLevel() { const l = lights.lamps[lights.lamps.length - 1]; LU.lampC.value.set(ST.lamp).multiplyScalar(l.intensity / l.userData.b); players[1].wflash.visible = G.n > 1; }
