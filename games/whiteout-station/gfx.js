/* Whiteout Station graphics: how light, air and surfaces look. Loaded after game.js, whose materials and world it dresses.
   With High graphics on, a frame goes: world and gun into a soft high-range picture, contact shadows from its depth, glow, then colour grading.
   With it off, none of that runs and the plain renderer draws straight to the screen. */
const GFX = { on: false, scale: 1, t: 0, slow: 0, n: 0, exposure: 1.6 };
const NOISE = `
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15;}
`;
/* ---------- surfaces: relief worked out from each painted texture, and grime that ignores where the tiles repeat ---------- */
function relief(m, k, blur = 1) {
  if (!m.map || m.normalMap) return; const src = m.map.image, w = src.width, h2 = src.height, a = document.createElement('canvas'); a.width = w; a.height = h2; const g = a.getContext('2d', { willReadFrequently: true }); g.filter = `blur(${blur}px)`; g.drawImage(src, 0, 0); const d = g.getImageData(0, 0, w, h2).data, H = new Float32Array(w * h2); for (let i = 0; i < H.length; i++) H[i] = (d[i * 4] * 0.4 + d[i * 4 + 1] * 0.45 + d[i * 4 + 2] * 0.15) / 255;
  const o = g.createImageData(w, h2), at = (x, y) => H[((y + h2) % h2) * w + (x + w) % w]; for (let y = 0; y < h2; y++) for (let x = 0; x < w; x++) { const nx = (at(x - 1, y) - at(x + 1, y)) * 3.2, ny = (at(x, y + 1) - at(x, y - 1)) * 3.2, l = Math.hypot(nx, ny, 1), i = (y * w + x) * 4; o.data[i] = (nx / l * 0.5 + 0.5) * 255; o.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; o.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; o.data[i + 3] = 255; }
  g.filter = 'none'; g.putImageData(o, 0, 0); const t = new T.CanvasTexture(a); t.wrapS = m.map.wrapS; t.wrapT = m.map.wrapT; t.repeat.copy(m.map.repeat);   m.normalMap = t; m.normalScale = new T.Vector2(k, k); m.needsUpdate = true;
}
function grit(m, kind = 'wall') {
  if (!m || !m.isMeshStandardMaterial || m.userData.grit) return; m.userData.grit = kind; const snow = kind === 'snow';
  m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vWP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = 'varying vec3 vWP;\n' + NOISE_FAST + s.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\n float gA=fb(vWP*.62),gB=fb(vWP*3.1+11.);' + (snow ? 'diffuseColor.rgb*=.86+.2*gA; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.83,1.),smoothstep(.45,.75,gB)*.5);' : 'diffuseColor.rgb*=.66+.62*gA; diffuseColor.rgb*=1.-.3*smoothstep(.52,.78,gB);'))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor+(gB-.45)*' + (snow ? '.1' : '.55') + ',.05,1.);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (snow ? '\n#ifndef LOWQ\n{vec3 q=vWP*2.4;float e=.12,n0=fb(q);vec3 gr=vec3(fb(q+vec3(e,0,0))-n0,0.,fb(q+vec3(0,0,e))-n0)/e;normal=normalize(normal-(viewMatrix*vec4(gr*.42,0.)).xyz);}\n#endif\n' : ''))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (snow ? '\n#ifndef LOWQ\n{vec3 c=floor(vWP*70.);float r=h13(c);float tw=step(.9965,r)*pow(max(0.,sin(r*900.+dot(normalize(vViewPosition),vec3(31.,47.,23.))*9.)),12.);totalEmissiveRadiance+=vec3(.75,.88,1.)*tw*.9*exp(-length(vViewPosition)*.16);}\n#endif\n' : ''));
  }; m.customProgramCacheKey = () => 'grit' + (snow ? 's' : 'w'); m.needsUpdate = true;
}
function dressMats() {
  [['log', 1.5, 1.5], ['green', 0.8, 1], ['cream', 0.8, 1], ['board', 1.1, 1], ['ext', 1, 1], ['stone', 1.7, 2], ['oak', 0.7, 0.8], ['slab', 0.8, 1], ['pack', 0.8, 2], ['roof', 1, 1], ['rug', 0.7, 0.6]].forEach(([k, s, b]) => { if (FIN[k]) { relief(FIN[k], s, b); grit(FIN[k], k === 'pack' ? 'snow' : 'wall'); } });
  relief(mat.plank, 0.8, 0.6); FIN.beam.normalMap = mat.plank.normalMap; FIN.beam.normalScale = new T.Vector2(0.8, 0.8); FIN.beam.needsUpdate = true; ['trim', 'beam', 'white', 'wool'].forEach(k => grit(FIN[k])); ['plank', 'iron', 'green', 'cloth', 'crate'].forEach(k => grit(mat[k])); grit(mat.snow, 'snow'); mat.snow.color.set(0xb4c4d8); FIN.oak.roughness = 0.42; FIN.oak.envMapIntensity = 0.55;
}
/* ---------- the sky: stars, a hazy moon and northern lights that drift very slowly ---------- */
const MOON = new T.Vector3(-0.42, 0.62, -0.66).normalize();
const skyM = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { t: { value: 0 }, dawn: { value: 0 }, fogc: { value: new T.Color() }, m: { value: MOON } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform float t,dawn;uniform vec3 fogc,m;${NOISE}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(fogc*1.05,vec3(.004,.009,.024),pow(smoothstep(0.,.75,y),.55));
 vec3 q=v*150.;vec3 id=floor(q);float r=h13(id);vec3 f=fract(q)-.5;float s=smoothstep(.3,.0,length(f))*step(.9925,r);c+=s*mix(vec3(.7,.82,1.),vec3(1.,.88,.7),fract(r*77.))*(.5+fract(r*311.)*1.3)*smoothstep(.06,.4,y);
 vec2 p=v.xz/(y+.32);float a=0.;for(int i=0;i<3;i++){float k=float(i);float w=fb(vec3(p.x*.9+k*3.7,t*.012+k,p.y*.35))*2.4;float b=p.y*1.15+w-1.9+k*.75;float cur=exp(-b*b*9.)*(.35+.65*vn(vec3(p.x*5.+w*4.,t*.05,k*9.)));a+=cur*(1.-k*.22);}
 a*=smoothstep(.1,.34,y)*smoothstep(1.02,.55,y);c+=a*mix(vec3(.05,.52,.27),vec3(.26,.12,.5),smoothstep(.32,.78,y))*.42;
 float md=dot(v,m);float cl=fb(vec3(p*1.3+vec2(t*.006,0.),2.));c+=smoothstep(.99905,.9993,md)*vec3(1.9,2.05,2.3)*(.78+.3*vn(v*40.));c+=vec3(.2,.28,.42)*pow(max(md,0.),90.)*.55+vec3(.1,.15,.26)*pow(max(md,0.),9.)*.35;
 c=mix(c,fogc*1.5+vec3(.02,.03,.05)*pow(max(md,0.),4.),smoothstep(.5,.85,cl)*.65*(1.-y*.4));c=mix(c,mix(vec3(.95,.42,.2),vec3(.16,.2,.42),smoothstep(.0,.62,y)),dawn*.86);gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` });
const sky = new T.Mesh(new T.SphereGeometry(74, 40, 24), skyM); sky.renderOrder = 10; sky.frustumCulled = false; scene.add(sky);
const skyT = new T.WebGLRenderTarget(1024, 512, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false }); skyT.texture.wrapS = T.RepeatWrapping;
const skyB = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: skyM.uniforms, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: skyM.fragmentShader.replace('varying vec3 d;', 'varying vec2 u;').replace('vec3 v=normalize(d);', 'float th=u.x*6.2831853,ph=(u.y-.5)*3.1415927;vec3 v=vec3(cos(th)*cos(ph),sin(ph),sin(th)*cos(ph));').replace(/c\+=s\*mix[^;]*;/, '').replace(/c\+=smoothstep\(\.99905[^;]*;/, '').replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '') });
const skyL = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { s: { value: skyT.texture }, m: { value: MOON } }, vertexShader: skyM.vertexShader, fragmentShader: `varying vec3 d;uniform sampler2D s;uniform vec3 m;float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
void main(){vec3 v=normalize(d);float a=atan(v.z,v.x)/6.2831853;vec3 c=textureLod(s,vec2(a,asin(clamp(v.y,-1.,1.))/3.1415927+.5),0.).rgb;if(v.y>.05){vec3 q=v*150.,id=floor(q);float r=h13(id);if(r>.9925){vec3 f=fract(q)-.5;c+=smoothstep(.3,.0,length(f))*mix(vec3(.7,.82,1.),vec3(1.,.88,.7),fract(r*77.))*(.5+fract(r*311.)*1.3)*smoothstep(.06,.4,v.y);}}c+=smoothstep(.99905,.9993,dot(v,m))*vec3(1.75,1.9,2.1);gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` });
function bakeSky() { skyM.uniforms.t.value = 40; const tm = R.toneMapping, sc = R.getScissorTest(); R.setScissorTest(false); blit(skyB, skyT); R.setRenderTarget(null); R.setScissorTest(sc); sky.material = LV.now === 2 ? skyM : skyL; }
/* ---------- air: a soft cone under every lamp, and dust hanging in the warm rooms ---------- */
const coneM = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { k: { value: 1 }, c: { value: new T.Color() } }, vertexShader: 'varying vec2 u;varying vec3 n,e;varying float z;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-p.xyz);z=-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 u;varying vec3 n,e;varying float z;uniform float k;uniform vec3 c;void main(){float r=pow(min(1.,abs(dot(normalize(n),normalize(e)))+1e-4),2.2);gl_FragColor=vec4(c*k*r*smoothstep(1.2,4.5,z)*pow(clamp(u.y,0.,1.),2.1)*.13,1.);}' });
snowPts.material.map = puffT; snowPts.material.size = 0.075; snowPts.material.depthWrite = false; snowPts.material.needsUpdate = true;
const DN = 260, dustP = new Float32Array(DN * 3), dustV = [], dustG = new T.BufferGeometry(); dustG.setAttribute('position', new T.BufferAttribute(dustP, 3)); const dust = new T.Points(dustG, new T.PointsMaterial({ color: 0xffd9a8, size: 0.02, map: puffT, transparent: true, opacity: 0.5, depthWrite: false, blending: T.AdditiveBlending })); dust.frustumCulled = false; scene.add(dust);
function mote(i, first) { const L = ST.R.rooms.filter(r => !r.open), r = L[Math.random() * L.length | 0]; dustP[i * 3] = rnd(r.r[0] + 0.3, r.r[2] - 0.3); dustP[i * 3 + 1] = rnd(0.2, 3) + hf((r.r[0] + r.r[2]) / 2, (r.r[1] + r.r[3]) / 2); dustP[i * 3 + 2] = rnd(r.r[1] + 0.3, r.r[3] - 0.3); dustV[i] = [rnd(-0.03, 0.03), rnd(-0.02, 0.012), rnd(-0.03, 0.03), rnd(8, 30)]; }
/* ---------- dressing the station: moonlight with real shadows, dimmer rooms, warmer pools of light ---------- */
let moonL = null;
function dressWorld() {
  dressMats(); skyM.uniforms.fogc.value.set(ST.fog); const C0 = ST.mid || [ST.size[0] / 2, ST.size[1] / 2]; sky.position.set(PADM + C0[0], -4, PADM + C0[1]); sky.frustumCulled = false;
  level.traverse(o => { if (o.isHemisphereLight) { o.intensity = 1.25; lights.hemi = o; } if (o.isDirectionalLight) moonL = o; if (o.isMesh && o.material.isMeshStandardMaterial) { if (!o.material.userData.grit && o.material.map) grit(o.material); if (o.material.side === T.DoubleSide && o.material !== FIN.roof) o.castShadow = true; } });
  const cx = PADM + C0[0], cz = PADM + C0[1], W0 = ST.span || 24; moonL.color.set(0x86aef0); moonL.intensity = 1.5; moonL.position.set(cx + MOON.x * 40, MOON.y * 40, cz + MOON.z * 40); moonL.target.position.set(cx, 0, cz); level.add(moonL.target); const c = moonL.shadow.camera; c.left = -W0; c.right = W0; c.top = W0; c.bottom = -W0; c.updateProjectionMatrix(); c.near = 4; c.far = 80; moonL.shadow.mapSize.set(2048, 2048); moonL.shadow.bias = -0.0006; moonL.shadow.normalBias = 0.05;
  lights.cones = []; coneM.uniforms.c.value.set(ST.lamp); lights.lamps.forEach((l, i) => { const open = (roomAt(l.position.x, l.position.z) || {}).open; l.userData.b *= l.isSpotLight ? 0.62 : open ? 0.5 : 0.78; const g = new T.CylinderGeometry(0.16, 1.25, 2.1, 28, 1, true), o = new T.Mesh(g, coneM); o.position.set(l.position.x, l.position.y - 1.02, l.position.z); o.renderOrder = 5; level.add(o); lights.cones.push(o); });
  // snow lying along the tops of the fences and on the crates outside
  const cap = []; for (const p of ST.pieces) { const open = (p.A && p.A.open) || (p.B && p.B.open), roof = (p.A && !p.A.open) || (p.B && !p.B.open); if (!open || roof || p.y1 < 2) continue; const L = p.b - p.a, n = Math.max(1, Math.round(L / 0.7)); for (let i = 0; i < n; i++) cap.push([p.X, p.c, p.a + (i + 0.5) * L / n, L / n, p.y1]); }
  const cg = new T.SphereGeometry(0.5, 10, 6, 0, 6.3, 0, HP); shared.add(cg); if (cap.length) { const im = new T.InstancedMesh(cg, mat.snow, cap.length), M4 = new T.Matrix4(), Q4 = new T.Quaternion(); cap.forEach(([X, c, a, l, y], i) => { M4.compose(new V3(X ? a : c, y - 0.02, X ? c : a), Q4, X ? new V3(l * 1.5, rnd(0.2, 0.3), 0.34) : new V3(0.34, rnd(0.2, 0.3), l * 1.5)); im.setMatrixAt(i, M4); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; level.add(im); }
  for (let i = 0; i < DN; i++) mote(i, true); dustG.attributes.position.needsUpdate = true;
}
{ const raw = world; world = function () { raw(); dressWorld(); relight(); bakeSky(); }; }
/* ---------- the picture: contact shadows, glow, grading ---------- */
const FS = 'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}', fsG = new T.PlaneGeometry(2, 2), fsC = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsS = new T.Scene(), fsQ = new T.Mesh(fsG); fsQ.frustumCulled = false; fsS.add(fsQ);
const pass = (f, u) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, blending: T.NoBlending, uniforms: u, vertexShader: FS, fragmentShader: 'varying vec2 uv0;\n' + f }), U = v => ({ value: v });
const aoM = pass(`uniform sampler2D d;uniform vec2 px;uniform vec4 pj;uniform float n;
float lz(vec2 u){float z=texture2D(d,u).x;return z<.045?-1.:pj.z*pj.w/(pj.w-z*(pj.w-pj.z));}
vec3 vp(vec2 u,float z){vec2 q=n>1.5?vec2(u.x,fract(u.y*2.)):u;return vec3((q*2.-1.)*pj.xy*z,-z);}
void main(){float z=lz(uv0);if(z<0.||z>40.){gl_FragColor=vec4(1.);return;}vec3 p=vp(uv0,z);
 float zr=lz(uv0+vec2(px.x,0.)),zl=lz(uv0-vec2(px.x,0.)),zu=lz(uv0+vec2(0.,px.y)),zd=lz(uv0-vec2(0.,px.y));
 vec3 dx=abs(zr-z)<abs(z-zl)?vp(uv0+vec2(px.x,0.),zr)-p:p-vp(uv0-vec2(px.x,0.),zl),dy=abs(zu-z)<abs(z-zd)?vp(uv0+vec2(0.,px.y),zu)-p:p-vp(uv0-vec2(0.,px.y),zd);
 vec3 N=normalize(cross(dx,dy));float a=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*6.2832,o=0.;
 for(int i=0;i<12;i++){float k=(float(i)+.5)/12.;float r=k*k*.75+.03;float t=a+float(i)*2.39996;vec2 w=vec2(cos(t),sin(t))*r/(z*pj.xy)*.5;w.y*=n>1.5?.5:1.;vec2 u=uv0+w;if(n>1.5&&floor(u.y*2.)!=floor(uv0.y*2.))continue;float sz=lz(u);if(sz<0.)continue;vec3 v=vp(u,sz)-p;float l=length(v);o+=max(0.,dot(N,v)/(l+.001)-.12)*smoothstep(1.,.2,l);}
 gl_FragColor=vec4(clamp(1.-o/12.*2.7,0.,1.),z*.02,0.,1.);}`, { d: U(null), px: U(new T.Vector2()), pj: U(new T.Vector4()), n: U(1) });
const dnM = pass('uniform sampler2D s;uniform vec2 px;uniform float first;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i==0||i==2?-1.:1.,i<2?-1.:1.);vec3 q=texture2D(s,uv0+o*px).rgb;if(first>.5){q=min(q,vec3(14.));float l=max(q.r,max(q.g,q.b));q*=smoothstep(.75,2.4,l);}c+=q;}gl_FragColor=vec4(c*.25,1.);}', { s: U(null), px: U(new T.Vector2()), first: U(0) });
const upM = pass('uniform sampler2D s,b;uniform vec2 px;void main(){vec3 c=texture2D(s,uv0).rgb*.25;for(int i=0;i<4;i++){vec2 o=vec2(i==0||i==2?-1.:1.,i<2?-1.:1.);c+=texture2D(s,uv0+o*px).rgb*.1875;}gl_FragColor=vec4(texture2D(b,uv0).rgb+c*.82,1.);}', { s: U(null), b: U(null), px: U(new T.Vector2()) });
const outM = pass(`uniform sampler2D s,ao,bl;uniform vec2 px;uniform float ex,n,gloom;
vec3 aces(vec3 c){const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=a*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.432951)+.238081);return clamp(b*c,0.,1.);}
void main(){vec3 c=texture2D(s,uv0).rgb;float zc=texture2D(ao,uv0).y,a=0.,w=0.;for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){vec2 q=texture2D(ao,uv0+(vec2(float(x),float(y))-.5)*px).xy;float k=1./(.004+abs(q.y-zc)/(zc+.01));a+=q.x*k;w+=k;}a/=w;
 float l=max(c.r,max(c.g,c.b));c*=mix(1.,mix(a*a,a,.35),1.-smoothstep(1.2,5.,l));c+=texture2D(bl,uv0).rgb*.085;c=aces(c*ex/.6);
 float y=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(y),c,1.04-.3*gloom);c+=(1.-smoothstep(0.,.42,y))*vec3(-.007,.0,.016);c*=mix(vec3(1.),vec3(1.035,1.,.955),smoothstep(.35,.95,y));c=mix(c,c*c*(3.-2.*c),.16);
 vec2 v=n>1.5?vec2(uv0.x,fract(uv0.y*2.)):uv0;v-=.5;c*=1.-dot(v,v)*.62;c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));
 c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.*1.6;gl_FragColor=vec4(c,1.);}`, { s: U(null), ao: U(null), bl: U(null), px: U(new T.Vector2()), ex: U(1), n: U(1), gloom: U(0) });
let rt = null, aoT = null, mips = [];
function targets() {
  const e = R.getDrawingBufferSize(new T.Vector2()), w = Math.max(2, e.x), h2 = Math.max(2, e.y); if (rt && rt.width === w && rt.height === h2) return; [rt, aoT, ...mips].forEach(q => { if (q) { if (q.depthTexture) q.depthTexture.dispose(); q.dispose(); } });
  const o = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, generateMipmaps: false }; rt = new T.WebGLRenderTarget(w, h2, { ...o, depthBuffer: true, samples: 4 }); rt.depthTexture = new T.DepthTexture(w, h2, T.UnsignedIntType); aoT = new T.WebGLRenderTarget(w >> 1, h2 >> 1, o); aoT.texture.minFilter = aoT.texture.magFilter = T.LinearFilter; mips = []; for (let i = 0, a = w >> 1, b = h2 >> 1; i < 6 && a > 8 && b > 8; i++, a >>= 1, b >>= 1) mips.push([0, 1].map(() => new T.WebGLRenderTarget(a, b, o))); mips = mips.flat();
}
const blit = (m, to) => { fsQ.material = m; R.setRenderTarget(to); R.render(fsS, fsC); };
function drawNice() {
  targets(); const n = views(), W = rt.width, H = rt.height, gl = R.getContext(); rt.scissorTest = true; const auto = R.shadowMap.autoUpdate;
  for (let i = 0; i < n; i++) { const p = players[i], hh = n > 1 ? H >> 1 : H, y = n > 1 ? (1 - i) * hh : 0; rt.viewport.set(0, y, W, hh); rt.scissor.set(0, y, W, hh); R.setRenderTarget(rt); players.forEach(o => { o.fig.visible = n > 1 && o !== p; o.vm.visible = o === p && G.mode !== 'menu'; }); R.clear(); if (i) R.shadowMap.autoUpdate = false; gunLight(p); R.render(scene, p.cam); if (G.mode === 'play' || G.mode === 'pause' || show3d.g) { gl.depthRange(0, 0.04); gl.clear(0); R.render(vs, vcam); gl.depthRange(0, 1); } }
  R.shadowMap.autoUpdate = auto; const c = P.cam, ty = Math.tan(c.fov * Math.PI / 360) / c.zoom; aoM.uniforms.d.value = rt.depthTexture; aoM.uniforms.px.value.set(1 / W, 1 / H); aoM.uniforms.pj.value.set(ty * c.aspect, ty, c.near, c.far); aoM.uniforms.n.value = n; blit(aoM, aoT);
  const L = mips.length / 2; let s = rt; for (let i = 0; i < L; i++) { const to = mips[i * 2]; dnM.uniforms.s.value = s.texture; dnM.uniforms.px.value.set(0.5 / s.width, 0.5 / s.height).multiplyScalar(i ? 1.6 : 1); dnM.uniforms.first.value = i ? 0 : 1; blit(dnM, to); s = to; } let u = mips[(L - 1) * 2]; for (let i = L - 2; i >= 0; i--) { const to = mips[i * 2 + 1]; upM.uniforms.s.value = u.texture; upM.uniforms.b.value = mips[i * 2].texture; upM.uniforms.px.value.set(1 / u.width, 1 / u.height); blit(upM, to); u = to; }
  outM.uniforms.s.value = rt.texture; outM.uniforms.ao.value = aoT.texture; outM.uniforms.bl.value = u.texture; outM.uniforms.px.value.set(1 / aoT.width, 1 / aoT.height); outM.uniforms.ex.value = GFX.exposure; outM.uniforms.n.value = n; outM.uniforms.gloom.value = G.gloom || 0; R.setScissorTest(false); R.setViewport(0, 0, innerWidth, innerHeight); blit(outM, null);
}
/* the gun is lit by the room you are standing in: warm under the lamps, blue and dim in the yard */
const gl0 = vs.children.filter(o => o.isLight).map(l => [l, l.intensity]); function gunLight(p) { const r = roomAt(p.pos.x, p.pos.z), out = !r || r.open || p.ride || onRoof(p.pos.x, p.pos.z, p.pos.y), k = p.lit = lerp(p.lit === undefined ? 1 : p.lit, show3d.g ? 1 : out ? 0 : 1, 0.06), dim = (1 - 0.35 * (G.gloom || 0)); gl0.forEach(([l, b]) => l.intensity = show3d.g ? b * 1.9 : b * dim * (l.isHemisphereLight ? 0.32 + 0.2 * k : l === gl0[1][0] ? 0.3 + 0.6 * k : 1.15 - 0.45 * k)); }
{ const raw = draw; draw = function () { skyM.uniforms.t.value = 40 + (G.time || 0); lampLevel(); if (lights.cones) lights.cones.forEach((o, i) => o.visible = !o.userData.off && lights.lamps[i].intensity > 0.5); players.forEach(p => { if (p.blob) p.blob.visible = LV.now < 2 && !p.down; }); if (LV.now === 2 && !GFX.failed) { try { return drawNice(); } catch (e) { GFX.failed = true; console.warn(e); R.setRenderTarget(null); } } R.setRenderTarget(null); R.toneMappingExposure = GFX.exposure; gunLight(P); raw(); }; }
{ const raw = step; step = function (dt) { raw(dt); for (let i = 0; i < DN; i++) { const v = dustV[i]; if (!v) continue; if ((v[3] -= dt) < 0) mote(i); else { dustP[i * 3] += v[0] * dt; dustP[i * 3 + 1] += v[1] * dt; dustP[i * 3 + 2] += v[2] * dt; } } dustG.attributes.position.needsUpdate = true; }; }
/* ---------- quality: pick a step, and in Auto keep the picture moving by drawing fewer pixels, then simpler ones ---------- */
const autoQ = () => save.set.q === undefined || +save.set.q === 3;
function setLevel(l) { if (LV.now === l && LV.ready) return; LV.now = l; LV.ready = true; relight(); bakeSky(); warm(); }
function pickLevel() { const a = save.set.auto || (save.set.auto = { lv: 1, k: 1 }); GFX.scale = autoQ() ? a.k : 1; setLevel(autoQ() ? a.lv : +save.set.q); }
/* build every shader before the night starts, so nothing hitches when the first Rimed appears */
function warm() { const g = new T.Group(), q = new T.PlaneGeometry(0.01, 0.01), seen = new Set(); const put = m => { if (!m || !m.isMaterial || seen.has(m)) return; seen.add(m); if (m.vertexColors && !q.attributes.color) q.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(12), 3)); const o = new T.Mesh(q, m); o.receiveShadow = true; g.add(o); }; Object.values(mat).forEach(put); if (typeof flesh !== 'undefined') [flesh, rime, blobM].forEach(put); scene.add(g); lampLevel(); try { R.compile(scene, players[0].cam); R.compile(vs, vcam); } catch (e) {} scene.remove(g); q.dispose(); }
const FT = []; let gLast = 0, settle = 0;
function pace(t) {
  requestAnimationFrame(pace); const d = t - gLast; gLast = t; if (manual || document.hidden || d > 400 || !autoQ() || show3d.on || (G.mode !== 'play' && G.mode !== 'menu')) { FT.length = 0; settle = 40; return; } if (settle > 0) { settle--; return; } FT.push(d); if (FT.length < 40) return;
  const m = FT.sort((a, b) => a - b)[24], a = save.set.auto; FT.length = 0; if (m < 19.5) return;
  if (a.k > 0.72) a.k = Math.max(0.7, a.k * (m > 30 ? 0.75 : 0.87)); else if (a.lv > 0) { a.lv = 0; a.k = 0.85; } else if (a.k > 0.5) a.k = Math.max(0.5, a.k * 0.85); else return; settle = 25; pickLevel(); size(); store(); draw();
} addEventListener('load', () => requestAnimationFrame(pace));
if (save.set.auto && save.set.auto.k < 1) save.set.auto.k = Math.min(1, save.set.auto.k * 1.15); // a slow spell last time shouldn't blur the picture for good
dressWorld(); relight();
/* say which graphics chip the browser is using: on a laptop with two, it often picks the slow one */
addEventListener('load', () => { const o = $('gpu'); if (!o) return; let n = ''; try { const g = R.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); n = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); } catch (e) {} const soft = /swiftshader|basic render|llvmpipe|software/i.test(n), m = (n.includes(',') ? n.slice(n.indexOf(',')) : n).match(/(NVIDIA|AMD|Intel|Apple|Radeon|GeForce|Adreno|Mali)[^,()/]*(\((R|TM)\)[^,()/]*)*/i); o.textContent = soft ? 'Your browser is drawing without the graphics chip, so this will be slow. Turn on graphics acceleration in the browser settings, then restart it.' : m ? `Running on: ${m[0].replace(/\((R|TM)\)/g, '').replace(/(Direct3D|OpenGL|vs_|0x).*$/i, '').replace(/\s+/g, ' ').trim()}` : ''; });
