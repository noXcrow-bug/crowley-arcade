// Wheels Up: everything you see out of the window.
import * as T from './three.module.min.js';
import D from './terrain.js?v=3';

const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const H=new Uint16Array(bytes(D.h).buffer),CLS=bytes(D.cls);
const {nx,nz,x0,x1,z0,z1}=D,clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const toXZ=(lat,lon)=>[(lon-D.lon0)*D.mlon,-(lat-D.lat0)*D.mlat];
export const toLL=(x,z)=>[D.lat0-z/D.mlat,D.lon0+x/D.mlon];
export function height(x,z){ // metres above sea level
  const u=clamp((x-x0)/(x1-x0)*nx-.5,0,nx-1.001),v=clamp((z-z0)/(z1-z0)*nz-.5,0,nz-1.001),i=u|0,j=v|0,a=u-i,b=v-j,k=j*nx+i;
  return ((H[k]*(1-a)+H[k+1]*a)*(1-b)+(H[k+nx]*(1-a)+H[k+nx+1]*a)*b)/10;
}
export function groundClass(x,z){ // 0 farmland, 1 urban, 2+ water
  const i=(x-x0)/(x1-x0)*nx*3|0,j=(z-z0)/(z1-z0)*nz*3|0;if(i<0||j<0||i>=nx*3||j>=nz*3)return 0;const k=j*nx*3+i;return CLS[k>>2]>>(k&3)*2&3;
}
// One entry per runway end, looking down the runway you land on
export const RUNWAYS=[];
for(const [icao,a] of Object.entries(D.airports))for(const r of a.rw){const [ax,az,bx,bz]=r.p;
  for(const [n,x,z,ex,ez] of [[r.a,ax,az,bx,bz],[r.b,bx,bz,ax,az]]){const L=Math.hypot(ex-x,ez-z);
    RUNWAYS.push({icao,name:a.name,id:n,x,z,ux:(ex-x)/L,uz:(ez-z)/L,len:L,w:r.w,el:a.el,hdg:(Math.atan2(ex-x,-(ez-z))*180/Math.PI+360)%360})}}
export const AIM=305; // metres from threshold to the aiming marks (1,000 ft)
export const onRunway=(r,x,z)=>{const dx=x-r.x,dz=z-r.z;return{along:dx*r.ux+dz*r.uz,side:-dx*r.uz+dz*r.ux}};
const SEG=Object.values(D.airports).flatMap(a=>a.rw.map(r=>({p:r.p,w:r.w,L:r.len})));
const distRunway=(x,z)=>{let m=1e9;for(const {p,L} of SEG){const ux=(p[2]-p[0])/L,uz=(p[3]-p[1])/L,t=clamp((x-p[0])*ux+(z-p[1])*uz,0,L);m=Math.min(m,Math.hypot(x-p[0]-ux*t,z-p[1]-uz*t))}return m};

const GLSL_FOG=`vec3 haze(vec3 c,vec3 wp){float d=distance(wp,cameraPosition);float f=1.-exp(-pow(d/uVis,1.35));return mix(c,uHaze,f);}`;
const groundFrag=`precision highp float;
uniform sampler2D uMap;uniform vec4 uBox;uniform vec4 uSeg[${SEG.length}];uniform vec2 uSz[${SEG.length}];uniform vec3 uHaze,uSun;uniform float uVis,uT;varying vec3 wp;
${GLSL_FOG}
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float line(float v,float w,float aa){return 1.-smoothstep(w-aa,w+aa,abs(v));}
void main(){vec2 p=wp.xz;float px=max(length(dFdx(p)),length(dFdy(p)));
 vec3 m=texture2D(uMap,vec2((p.x-uBox.x)/(uBox.y-uBox.x),1.-(p.y-uBox.z)/(uBox.w-uBox.z))).rgb;
 mat2 R=mat2(.883,.469,-.469,.883);vec2 q=R*p;
 // farmland: long-lot fields
 vec2 fs=vec2(230.,820.),fc=floor(q/fs),ff=(fract(q/fs)-.5)*fs;float r=h2(fc),r2=h2(fc+7.7);
 vec3 crop=r<.35?vec3(.30,.41,.17):r<.6?vec3(.39,.47,.21):r<.8?vec3(.55,.52,.29):vec3(.42,.34,.23);crop*=.88+.24*r2;
 crop*=1.+.10*sin(q.x*2.1)*(1.-smoothstep(.3,1.2,px));
 float rd=max(line(abs(ff.y)-410.,5.,px),line(abs(fract(q.x/1380.)-.5)*1380.-690.,5.,px));
 crop=mix(crop,vec3(.21,.30,.13),line(abs(ff.x)-115.,4.,px)*.7);crop=mix(crop,vec3(.47,.46,.43),rd*clamp(12./px,.15,1.));
 // city: blocks and streets
 vec2 bs=vec2(92.,190.),bc=floor(q/bs),bf=(abs(fract(q/bs)-.5))*bs;float far=smoothstep(8.,40.,px);
 vec3 block=mix(vec3(.36,.42,.25),vec3(.47,.45,.40),h2(bc)*.75);block*=.9+.2*h2(bc+3.);
 float st=max(line(bf.x-46.,5.,px),line(bf.y-95.,5.,px));vec3 city=mix(mix(block,vec3(.42,.42,.41),st),vec3(.43,.44,.36)*(.93+.14*vn(p/600.)),far);
 float ur=smoothstep(.35,.65,m.g+.25*(vn(p/300.)-.5));vec3 c=mix(crop,city,ur);
 c=mix(c,vec3(.30,.35,.24),smoothstep(.25,.7,m.b)*.8);
 c*=.86+.28*vn(p/7.)*(1.-smoothstep(2.,9.,px))+.14*smoothstep(2.,9.,px);
 c*=.90+.20*vn(p*1.7)*(1.-smoothstep(.3,1.5,px))+.10*smoothstep(.3,1.5,px);
 // water
 float e=max(fwidth(m.r),.006);float w=smoothstep(.5-e,.5+e,m.r);
 vec3 V=normalize(cameraPosition-wp);vec2 wv=vec2(vn(p/9.+uT*.25)-vn(p/9.+vec2(1.3,0.)+uT*.25),vn(p/9.+uT*.25)-vn(p/9.+vec2(0.,1.3)+uT*.25))*.18*(1.-smoothstep(6.,60.,px));
 vec3 N=normalize(vec3(wv.x,1.,wv.y));float fr=pow(1.-max(dot(V,N),0.),4.);vec3 wc=mix(vec3(.10,.24,.29),vec3(.62,.74,.82),fr*.8);wc+=vec3(1.,.93,.78)*pow(max(dot(reflect(-V,N),uSun),0.),90.)*.7;
 c=mix(c*(.80),wc,w);c=mix(c,c*1.25,1.-w);
 // airports: mown grass, then pavement and paint
 for(int i=0;i<${SEG.length};i++){vec2 a=uSeg[i].xy,b=uSeg[i].zw;float L=uSz[i].y,hw=uSz[i].x*.5;vec2 u=(b-a)/L,d=p-a;if(abs(d.x)+abs(d.y)>L*1.5+900.)continue;
  float t=dot(d,u),s=dot(d,vec2(-u.y,u.x)),o=max(max(-t,t-L),0.),g=max(abs(s),o);
  c=mix(c,vec3(.40,.47,.24)*(.92+.16*vn(p/11.)),1.-smoothstep(170.,200.,g));
  float tx=line(s-150.,8.,px)*step(0.,t)*step(t,L);tx=max(tx,step(-4.,s)*step(s,154.)*max(line(t-20.,8.,px),max(line(t-L*.5,8.,px),line(t-L+20.,8.,px))));c=mix(c,vec3(.40,.40,.39),tx);}
 for(int i=0;i<${SEG.length};i++){vec2 a=uSeg[i].xy,b=uSeg[i].zw;float L=uSz[i].y,hw=uSz[i].x*.5;vec2 u=(b-a)/L,d=p-a;if(abs(d.x)+abs(d.y)>L*1.5+900.)continue;
  float t=dot(d,u),s=dot(d,vec2(-u.y,u.x)),as=abs(s),te=min(t,L-t);
  float pv=(1.-smoothstep(hw+3.-px,hw+3.+px,as))*smoothstep(-px,px,te);if(pv<=0.)continue;
  vec3 pc=vec3(.29,.29,.30)*(.9+.2*vn(p*.6));pc*=1.-.28*exp(-as*as/60.)*smoothstep(150.,320.,te)*(1.-smoothstep(500.,800.,te));
  float mk=line(as-hw+.6,.45,px*.7)*clamp(.9/px,.0,1.);
  mk=max(mk,line(s,.45,px*.7)*step(.4,fract(t/61.))*step(90.,te)*clamp(.9/px,.25,1.));
  mk=max(mk,step(6.,te)*step(te,51.)*step(1.8,as)*step(as,hw-2.)*mix(step(.5,fract(as/3.6)),.5,smoothstep(1.,3.,px)));
  mk=max(mk,step(305.,te)*step(te,350.)*line(as-hw*.42,3.5,px));
  mk=max(mk,step(152.,te)*step(te,175.)*line(as-hw*.42,4.,px)*step(.45,fract(as/3.2)));
  pc=mix(pc,vec3(.90,.90,.87),mk);c=mix(c,pc,pv);}
 gl_FragColor=vec4(haze(pow(max(c,0.),vec3(1.75))*1.12,wp),1.);
 #include <colorspace_fragment>
}`;

export function createScene(canvas,{low=false}={}){
  const R=new T.WebGLRenderer({canvas,antialias:!low,powerPreference:'high-performance'});
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(62,1,.3,140000);
  const HAZE=new T.Color(.60,.72,.82),SUN=new T.Vector3(-.55,.62,.45).normalize();
  const U={uHaze:{value:HAZE},uVis:{value:26000},uSun:{value:SUN},uT:{value:0}};
  scene.fog=new T.FogExp2(HAZE,1/30000);
  scene.add(new T.HemisphereLight(0xdcebf7,0x6b7350,2.1));const sun=new T.DirectionalLight(0xfff1d6,2.4);sun.position.copy(SUN);scene.add(sun);
  // sky
  const sky=new T.Mesh(new T.SphereGeometry(100000,32,20),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:U,
    vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 d;uniform vec3 uHaze,uSun;void main(){vec3 v=normalize(d);float h=max(v.y,0.);vec3 c=mix(uHaze,vec3(.16,.38,.68),1.-exp(-h*4.2));float s=max(dot(v,uSun),0.);c+=vec3(1.,.86,.62)*(pow(s,8.)*.10+pow(s,900.)*2.);gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    }`}));sky.renderOrder=-10;sky.frustumCulled=false;scene.add(sky);
  // ground
  const map=new T.TextureLoader().load(new URL('./map.jpg',import.meta.url).href);map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.anisotropy=8;map.colorSpace=T.NoColorSpace;
  const pos=new Float32Array(nx*nz*3),idx=new Uint32Array((nx-1)*(nz-1)*6);let k=0;
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){pos[k++]=x0+(i+.5)/nx*(x1-x0);pos[k++]=H[j*nx+i]/10;pos[k++]=z0+(j+.5)/nz*(z1-z0)}
  k=0;for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i;idx.set([a,a+nx,a+1,a+1,a+nx,a+nx+1],k);k+=6}
  const gg=new T.BufferGeometry();gg.setAttribute('position',new T.BufferAttribute(pos,3));gg.setIndex(new T.BufferAttribute(idx,1));
  const gm=new T.ShaderMaterial({uniforms:{...U,uMap:{value:map},uBox:{value:new T.Vector4(x0,x1,z0,z1)},uSeg:{value:SEG.map(s=>new T.Vector4(...s.p))},uSz:{value:SEG.map(s=>new T.Vector2(s.w,s.L))}},
    vertexShader:'varying vec3 wp;void main(){vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',fragmentShader:groundFrag});
  const base=new T.Mesh(new T.PlaneGeometry(400000,400000).rotateX(-Math.PI/2),gm);base.position.y=166;base.renderOrder=-6;scene.add(base);
  const ground=new T.Mesh(gg,gm);ground.frustumCulled=false;ground.renderOrder=-5;scene.add(ground);

  // runway numbers
  const flat=(tex,w,h)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:tex,blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor,depthTest:false,depthWrite:false}));m.renderOrder=-4;return m};
  const papi=[],lightPos=[],lightCol=[];
  for(const r of RUNWAYS){const c=document.createElement('canvas');c.width=128;c.height=96;const g=c.getContext('2d');g.fillStyle='#e4e4de';g.font='bold 84px Arial';g.textAlign='center';g.fillText(r.id.replace(/\D/g,''),64,78);
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;const m=flat(t,22,18);m.position.set(r.x+r.ux*68,r.el+.03,r.z+r.uz*68);m.rotation.y=-r.hdg*Math.PI/180;scene.add(m);
    for(let i=0;i<4;i++){const s=-(r.w/2+15+i*9);papi.push({r,a:3.5-i*.333,x:r.x+r.ux*AIM-r.uz*s,z:r.z+r.uz*AIM+r.ux*s,y:r.el+.9})}
    for(let a=0;a<=r.len/2;a+=61)for(const s of[-1,1]){const o=s*(r.w/2+3);lightPos.push(r.x+r.ux*a-r.uz*o,r.el+.4,r.z+r.uz*a+r.ux*o);lightCol.push(1,.95,.75)}
    for(let s=-r.w/2;s<=r.w/2;s+=r.w/8){lightPos.push(r.x-r.ux*2-r.uz*s,r.el+.4,r.z-r.uz*2+r.ux*s);lightCol.push(.3,1,.5)}}
  const pts=(p,c,size)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));const m=new T.Points(g,new T.PointsMaterial({size,sizeAttenuation:false,vertexColors:true,fog:false}));m.frustumCulled=false;scene.add(m);return m};
  pts(lightPos,lightCol,low?1.6:2);const papiPts=pts(papi.flatMap(p=>[p.x,p.y,p.z]),papi.flatMap(()=>[1,0,0]),5);

  const std=(color,o={})=>new T.MeshLambertMaterial({color,...o});
  // downtown Detroit, Windsor riverfront
  const wc=document.createElement('canvas');wc.width=64;wc.height=128;{const g=wc.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,64,128);for(let y=2;y<128;y+=6)for(let x=2;x<64;x+=6){g.fillStyle=`hsl(208 ${18+Math.random()*14}% ${30+Math.random()*26}%)`;g.fillRect(x,y,4,3.6)}}
  const wt=new T.CanvasTexture(wc);wt.colorSpace=T.SRGBColorSpace;
  const rnd=(s=>()=>(s=Math.imul(s^s>>>15,2246822519)+1013904223|0,(s>>>0)/4294967296))(77);
  const tower=(lat,lon,w,d,h,col,round)=>{const [x,z]=toXZ(lat,lon);if(groundClass(x,z)>1)return;const y=height(x,z);const m=new T.Mesh(round?new T.CylinderGeometry(w/2,w/2,h,20):new T.BoxGeometry(w,h,d),std(col,{map:wt}));m.position.set(x,y+h/2-2,z);m.rotation.y=.49;scene.add(m)};
  [['c',42.3291,-83.0397,46,46,222,0x7f97a8,1],['c',42.3298,-83.0388,38,38,155,0x7f97a8,1],['c',42.3286,-83.0406,38,38,155,0x7f97a8,1],['c',42.3300,-83.0402,38,38,155,0x7f97a8,1],['c',42.3283,-83.0393,38,38,155,0x7f97a8,1]].forEach(a=>tower(...a.slice(1)));
  tower(42.3294,-83.0455,38,38,172,0xc09a72);tower(42.3297,-83.0500,42,34,189,0xd9c9b0);tower(42.3322,-83.0466,45,45,150,0xa8b2b8);tower(42.3338,-83.0488,38,42,208,0x9fb4c4);
  for(let i=0;i<54;i++)tower(42.3325+(rnd()-.4)*.014,-83.0475+(rnd()-.5)*.018,24+rnd()*26,24+rnd()*26,28+Math.pow(rnd(),2)*110,[0xc7b39a,0xb0a698,0x9aa7b0,0xd2cbbd,0xa98872][rnd()*5|0]);
  for(let i=0;i<30;i++)tower(42.3172+(rnd()-.4)*.007,-83.0375+(rnd()-.5)*.022,20+rnd()*20,18+rnd()*18,16+rnd()*62,[0xd8d2c5,0xb9a996,0xa9b5bb][rnd()*3|0]);
  // bridges: towers stand at the real shorelines
  const bridge=(x,z,brg,s0,s1,th,cable,col)=>{const g=new T.Group(),mat=std(col),Y=174.8,L=s1-s0,box=(w,h,d,px,py,pz,rx=0)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(px,py,pz);m.rotation.x=rx;g.add(m)};
    const dk=Y+46;box(16,2.5,L+240,0,dk,-(s0+s1)/2);const rl=780;for(const [e,sg] of[[s1+120,-1],[s0-120,1]])box(16,2,Math.hypot(rl,36),0,dk-18,-(e-sg*rl/2),sg*Math.atan(36/rl));
    const pt=[];for(const s of[s0,s1]){for(const o of[-9,9])box(4,th,5,o,Y+th/2,-s);for(const y of[th*.62,th-3])box(20,3,4,0,Y+y,-s)}
    for(const o of[-8,8]){if(cable==='main'){const N=26,f=t=>dk+6+(th-46-8)*Math.pow(2*t-1,2);for(let i=0;i<N;i++){const a=i/N,b=(i+1)/N;pt.push(o,f(a),-(s0+L*a),o,f(b),-(s0+L*b),o,f(a),-(s0+L*a),o,dk,-(s0+L*a))}for(const [e,sg] of[[s0,-1],[s1,1]])pt.push(o,Y+th-2,-e,o,dk-8,-(e+sg*330))}
      else for(const [e,sg] of[[s0,1],[s1,-1]])for(let i=1;i<=14;i++){const d=i/14*L/2;pt.push(o,Y+th-4-i*1.5,-e,o,dk,-(e+sg*d),o,Y+th-4-i*1.5,-e,o,dk-i*.6,-(e-sg*d*.8))}}
    const lg=new T.BufferGeometry();lg.setAttribute('position',new T.Float32BufferAttribute(pt,3));g.add(new T.LineSegments(lg,new T.LineBasicMaterial({color:cable==='main'?0x2f4a45:0xe8e8e4})));
    g.position.set(x,0,z);g.rotation.y=-brg*Math.PI/180;scene.add(g)};
  {const a=toXZ(42.3119,-83.0741);bridge(...a,140,-220,330,118,'main',0x4a6b63);const b=toXZ(42.2880,-83.0990);bridge(...b,125,-330,520,214,'stay',0xc9ccca)}

  // Windsor airport buildings (positions approximate)
  const APT=[-430,1015],ang=Math.atan2(677.5,1426.8);{const g=new T.Group(),m={w:std(0xdfe3e4),g:std(0x8fb4c6),r:std(0x7d868c),h:std(0xb9c4cb),b:std(0x3c6c94)},bx=(w,h,d,x,z,k,y=0)=>{const q=new T.Mesh(new T.BoxGeometry(w,h,d),m[k]);q.position.set(x,y+h/2,z);g.add(q)};
    const ap=flat(null,430,120);ap.material.color.set(0x8d8f90);ap.position.set(0,.03,-62);g.add(ap);
    bx(120,9,34,0,20,'w');bx(116,4.5,.6,0,2.7,'g',2);bx(126,1.4,40,0,20,'r',9);bx(9,24,9,84,16,'w');bx(12,4.6,12,84,16,'g',24);bx(13,1,13,84,16,'r',28.6);
    for(let i=0;i<4;i++){bx(42,11,36,-190+i*(i>1?0:52)+(i>1?320+(i-2)*52:0),24,'h');bx(34,8,.6,-190+i*(i>1?0:52)+(i>1?320+(i-2)*52:0),5.6,i%2?'b':'r')}
    for(let i=0;i<5;i++){const x=-150+i*22;bx(1.2,1.1,7,x,-40,'w',1);bx(10.5,.2,1.5,x,-41,'w',2.2);bx(3.2,.15,.9,x,-36.8,'w',1.9)}
    g.position.set(APT[0],187.45,APT[1]);g.rotation.y=-ang;scene.add(g)}
  const sock=new T.Group(),sleeve=new T.Group();{const pole=new T.Mesh(new T.CylinderGeometry(.09,.09,7,6),std(0xd8dadb));pole.position.y=3.5;sock.add(pole);for(let i=0;i<5;i++){const c=new T.Mesh(new T.CylinderGeometry(.62-i*.08,.70-i*.08,.95,10,1,true),std(i%2?0xffffff:0xff6a13,{side:T.DoubleSide}));c.rotation.x=-Math.PI/2;c.position.z=-.5-i*.95;sleeve.add(c)}sleeve.position.y=7;sock.add(sleeve);
    const r=RUNWAYS.find(r=>r.icao==='CYQG'&&r.id==='25');sock.position.set(r.x+r.ux*340+r.uz*62,r.el,r.z+r.uz*340-r.ux*62);sock.scale.setScalar(1.5);scene.add(sock)}
  // sky gates for guided flights
  const gates=new T.Group();scene.add(gates);

  // houses and trees around you: these are what let you judge height and speed
  const NH=low?1400:3000,NT=low?1600:4200,hg=new T.BufferGeometry();{ // gabled box
    const v=[[-1,0,-1],[1,0,-1],[1,0,1],[-1,0,1],[-1,1,-1],[1,1,-1],[1,1,1],[-1,1,1],[0,1.7,-1],[0,1.7,1]],f=[[0,4,5],[0,5,1],[2,6,7],[2,7,3],[1,5,6],[1,6,2],[3,7,4],[3,4,0],[4,8,5],[6,9,7],[5,8,9],[5,9,6],[7,9,8],[7,8,4]],p=[],c=[];
    f.forEach((t,i)=>{for(const q of t){p.push(...v[q]);c.push(...(i>9?[.42,.36,.33]:[1,1,1]))}});hg.setAttribute('position',new T.Float32BufferAttribute(p,3));hg.setAttribute('color',new T.Float32BufferAttribute(c,3));hg.computeVertexNormals()}
  const houses=new T.InstancedMesh(hg,std(0xffffff,{vertexColors:true}),NH),trees=new T.InstancedMesh(new T.IcosahedronGeometry(1,low?0:1).translate(0,.9,0),std(0xffffff,{flatShading:true}),NT);
  houses.frustumCulled=trees.frustumCulled=false;scene.add(houses,trees);
  const hash=(a,b)=>{let h=Math.imul(a,374761393)+Math.imul(b,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
  const M=new T.Matrix4(),Q=new T.Quaternion(),UP=new T.Vector3(0,1,0),S=new T.Vector3(),P=new T.Vector3(),C=new T.Color(),C28=.883,S28=.469;let lastU=1e9,lastV=1e9;
  function scatter(x,z){const u=C28*x-S28*z,v=S28*x+C28*z; // same rotation as the street grid in the shader
    if(Math.hypot(u-lastU,v-lastV)<240)return;lastU=u;lastV=v;let h=0,t=0;const G=46,rad=low?22:36,cu=Math.round(u/G),cv=Math.round(v/23);Q.setFromAxisAngle(UP,Math.atan2(S28,C28));
    const put=(m,i,wu,wv,sx,sy,sz,col)=>{const wx=C28*wu+S28*wv,wz=-S28*wu+C28*wv;P.set(wx,height(wx,wz),wz);S.set(sx,sy,sz);M.compose(P,Q,S);m.setMatrixAt(i,M);m.setColorAt(i,col)};
    for(let ring=0;ring<=rad;ring++)for(let a=-ring;a<=ring;a++)for(let b=-ring;b<=ring;b++){if(Math.max(Math.abs(a),Math.abs(b))!==ring)continue;
      for(let n=0;n<2;n++){const gu=cu+a,gv=cv+b*2+n,wu=gu*G+23,wv=gv*23,wx=C28*wu+S28*wv,wz=-S28*wu+C28*wv,c=groundClass(wx,wz);if(c>1)continue;const r=hash(gu,gv);
        if(distRunway(wx,wz)<230||Math.hypot(wx-APT[0],wz-APT[1])<270)continue;
        if(c===1){if(h<NH&&r<.72&&Math.abs(((wv/190%1)+1)%1-.5)<.44)put(houses,h++,wu+(gu&1?-7:7),wv,5+r*3,3.4+r*2,4.6+r*2,C.setHSL(.08+r*.03,.12+r*.2,.62+hash(gv,gu)*.25));
          if(t<NT&&hash(gu+9,gv)<.55)put(trees,t++,wu+(hash(gu,gv+5)-.5)*18,wv+9,3+r*3,3.6+r*4,3+r*3,C.setHSL(.24+r*.05,.35,.22+r*.08))}
        else{const edge=Math.abs(((wu/230%1)+1)%1-.5)>.4;if(t<NT&&hash(gu+3,gv)<(edge?.30:.006))put(trees,t++,edge?Math.round(wu/230)*230+(r-.5)*9:wu,wv,3+r*3,4+r*5,3+r*3,C.setHSL(.25+r*.05,.38,.19+r*.08));
          if(h<NH&&r>.994)put(houses,h++,wu,wv,9,6,14,C.setHSL(.01,.5,.36))}}}
    houses.count=h;trees.count=t;for(const m of[houses,trees]){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}}

  // clouds
  const cc=document.createElement('canvas');cc.width=cc.height=128;{const g=cc.getContext('2d');for(let i=0;i<26;i++){const x=64+(rnd()-.5)*70,y=74+(rnd()-.5)*30-Math.abs(rnd()*14),r=12+rnd()*20,q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'rgba(255,255,255,.5)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,128,128)}}
  const ct=new T.CanvasTexture(cc);for(let i=0;i<(low?40:90);i++){const s=new T.Sprite(new T.SpriteMaterial({map:ct,transparent:true,depthWrite:false,opacity:.85,fog:true}));const w=1400+rnd()*1900;s.scale.set(w,w*.62,1);s.position.set(-40000+rnd()*70000,1650+rnd()*350,-28000+rnd()*56000);scene.add(s)}

  // the Cessna
  const plane=new T.Group(),ext=new T.Group(),white=std(0xf4f3ee),blue=std(0x1f4e79),dark=std(0x23262a),glass=std(0x9fc2d6,{transparent:true,opacity:.55});
  const add=(g,m,p,r,to=plane)=>{const q=new T.Mesh(g,m);q.position.set(...p);if(r)q.rotation.set(...r);to.add(q);return q};
  const loft=(secs,m,to)=>{const N=14,v=[],ix=[];secs.forEach(([z,y,w,h,e=2.6])=>{for(let i=0;i<N;i++){const a=i/N*6.2832,c=Math.cos(a),s=Math.sin(a);v.push(Math.sign(c)*Math.pow(Math.abs(c),2/e)*w,y+Math.sign(s)*Math.pow(Math.abs(s),2/e)*h,z)}});
    for(let j=0;j<secs.length-1;j++)for(let i=0;i<N;i++){const a=j*N+i,b=j*N+(i+1)%N;ix.push(a,a+N,b,b,a+N,b+N)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();m.side=T.DoubleSide;return add(g,m,[0,0,0],0,to)};
  loft([[-2.05,-.14,.12,.12,2],[-1.98,-.14,.34,.27],[-1.4,-.14,.47,.34],[-.95,-.12,.54,.38]],white,plane); // cowling
  loft([[-.95,-.10,.55,.42],[-.35,.06,.58,.60],[.9,.06,.56,.60],[2.0,.02,.38,.42],[5.1,.14,.08,.13]],white,ext);
  loft([[-.62,.36,.50,.12],[-.3,.50,.56,.16],[1.0,.50,.54,.16],[1.5,.42,.42,.12]],glass,ext);add(new T.BoxGeometry(1.13,.09,4.6),blue,[0,-.12,1.0],0,ext);
  const wing=s=>{const g=new T.BufferGeometry(),r=1.63,t=1.15,y=.70;const sec=(x,c,z,yy)=>[[x,yy,z],[x,yy+.12*c/r,z+c*.3],[x,yy+.02,z+c],[x,yy-.06*c/r,z+c*.35]];const v=[...sec(0,r,-.42,y),...sec(s*2.6,r,-.42,y+.07),...sec(s*5.45,t,-.30,y+.16)].flat();const ix=[];for(let j=0;j<2;j++)for(let i=0;i<4;i++){const a=j*4+i,b=j*4+(i+1)%4;ix.push(a,b,a+4,b,b+4,a+4)}ix.push(8,9,10,8,10,11);g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);const n=g.toNonIndexed();n.computeVertexNormals();add(n,white,[0,0,0]);
    const st=add(new T.BoxGeometry(.045,2.35,.13),white,[s*1.52,.18,.02]);st.rotation.z=s*-1.12;add(new T.CylinderGeometry(.05,.05,.02,8),s<0?std(0xff2020,{emissive:0xff0000}):std(0x20ff50,{emissive:0x00ff30}),[s*5.46,.86,.1])};wing(-1);wing(1);
  const flaps=[-1,1].map(s=>{const p=new T.Group();p.position.set(s*1.55,.73,1.2);add(new T.BoxGeometry(2.05,.05,.42),white,[0,0,.2],0,p);plane.add(p);return p}),ails=[-1,1].map(s=>{const p=new T.Group();p.position.set(s*4.0,.82,1.02);add(new T.BoxGeometry(2.5,.04,.26),white,[0,0,.12],0,p);plane.add(p);return p});
  add(new T.BoxGeometry(3.4,.06,.8),white,[0,.22,4.75],0,ext);const elev=new T.Group();elev.position.set(0,.22,5.15);add(new T.BoxGeometry(3.4,.05,.45),white,[0,0,.2],0,elev);ext.add(elev);
  {const sh=new T.Shape([new T.Vector2(0,0),new T.Vector2(1.0,1.45),new T.Vector2(1.55,1.45),new T.Vector2(1.35,0)]);const g=new T.ExtrudeGeometry(sh,{depth:.07,bevelEnabled:false});add(g,blue,[-.035,.2,3.9],[0,-Math.PI/2,0],ext)}
  for(const [x,z] of[[-1.09,.43],[1.09,.43],[0,-1.2]]){add(new T.CylinderGeometry(.2,.2,.14,16),dark,[x,-1.08,z],[0,0,Math.PI/2],ext);if(x){const l=add(new T.BoxGeometry(.9,.05,.16),white,[x*.62,-.78,z],[0,0,Math.sign(x)*-.62],ext)}else add(new T.CylinderGeometry(.045,.045,.6,8),dark,[0,-.72,z],0,ext)}
  const prop=new T.Group();prop.position.set(0,-.1,-2.1);const blades=add(new T.BoxGeometry(1.92,.13,.03),dark,[0,0,0],0,prop);const disc=add(new T.CircleGeometry(.96,32),new T.MeshBasicMaterial({color:0x30363a,transparent:true,opacity:.10,side:T.DoubleSide,depthWrite:false}),[0,0,0],0,prop);add(new T.SphereGeometry(.15,12,8),blue,[0,0,-.02],0,prop);plane.add(prop);
  const inn=new T.Group();{const g=std(0x2b2d2f);add(new T.BoxGeometry(1.16,.04,.26),g,[0,.20,-.72],[.16,0,0],inn);for(const s of[-1,1]){add(new T.BoxGeometry(.045,.78,.06),g,[s*.56,.52,-.60],[.55,0,0],inn);add(new T.BoxGeometry(.04,.06,1.5),g,[s*.60,.16,.05],0,inn);add(new T.BoxGeometry(.05,.62,.07),g,[s*.60,.46,.62],0,inn)}add(new T.BoxGeometry(1.2,.05,1.2),g,[0,.90,.18],0,inn)}
  plane.add(ext,inn);scene.add(plane);
  const sc=document.createElement('canvas');sc.width=sc.height=64;{const g=sc.getContext('2d'),q=g.createRadialGradient(32,32,2,32,32,32);q.addColorStop(0,'rgba(0,0,0,.55)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,64,64)}
  const shadow=flat(new T.CanvasTexture(sc),12,8);shadow.renderOrder=-3;scene.add(shadow);

  // crash: a burst of dust (or spray) and a few broken pieces
  const puffs=Array.from({length:22},()=>{const s=new T.Sprite(new T.SpriteMaterial({map:ct,transparent:true,depthWrite:false}));s.visible=false;scene.add(s);return s}),bits=Array.from({length:14},(_,i)=>{const m=new T.Mesh(new T.BoxGeometry(.2+rnd()*.8,.05,.15+rnd()*.5),i%3?white:blue);m.visible=false;scene.add(m);return m});let bang=null;
  const e=new T.Euler(0,0,0,'YXZ'),qa=new T.Quaternion(),v3=new T.Vector3(),chase=new T.Vector3();let first=true,W=0,Hh=0,spin=0,scale=1,slow=0;
  const api={R,scene,cam,calls:()=>R.info.render,
    resize(w,h){W=w;Hh=h;R.setPixelRatio(Math.min(devicePixelRatio||1,low?1.25:1.75)*scale);R.setSize(w,h,false);cam.aspect=w/h;cam.fov=w/h>1.2?56:68;cam.updateProjectionMatrix()},
    snap(){first=true;lastU=1e9},
    crash(x,y,z,wet){bang=x===null?null:{x,y:height(x,z),z,t:0};for(const s of puffs){s.visible=!!bang;s.material.color.set(wet?0xffffff:0xb9a684);s.u=[(rnd()-.5)*9,1+rnd()*5,(rnd()-.5)*9]}for(const b of bits){b.visible=!!bang;b.u=[(rnd()-.5)*16,4+rnd()*8,(rnd()-.5)*16,rnd()*9]}},
    wind(from,kt){sleeve.rotation.y=-(from+180)*Math.PI/180;sleeve.rotation.x=-(1-Math.min(1,kt/15))*1.25;sleeve.rotation.order='YXZ'},
    gates(list){gates.clear();(list||[]).forEach((p,i,l)=>{const n=l[i+1]||p,q=l[i-1]||p,m=new T.Mesh(new T.TorusGeometry(130,6,10,48),new T.MeshBasicMaterial({color:0xff7a1a,transparent:true,fog:false}));m.position.set(...p);m.rotation.y=Math.atan2(n[0]-q[0],n[2]-q[2]);gates.add(m)})},
    gate(k){gates.children.forEach((m,i)=>{m.visible=i>=k&&i<k+2;m.material.opacity=i===k?.95:.35;m.material.color.set(i===k?0xff7a1a:0xffffff)})},
    // s: x,y,z metres; psi,theta,phi radians; rpm,flap(deg),ail,el; view: 'cockpit'|'chase'|'tower'; look [yaw,pitch]
    draw(s,view,look,dt){
      e.set(s.theta,-s.psi,-s.phi);qa.setFromEuler(e);plane.position.set(s.x,s.y,s.z);plane.quaternion.copy(qa);
      const ck=view==='cockpit';ext.visible=!ck;inn.visible=ck;
      spin+=s.rpm/60*6.283*dt;prop.rotation.z=-(s.rpm>400?spin*.13:spin);blades.visible=s.rpm<900;disc.material.opacity=s.rpm>500?.10:.02;
      flaps.forEach(f=>f.rotation.x=s.flap/57.3);ails[0].rotation.x=-s.ail*.3;ails[1].rotation.x=s.ail*.3;elev.rotation.x=-s.el*.4;
      if(ck){v3.set(-.24,.55,.0).applyQuaternion(qa);cam.position.copy(plane.position).add(v3);e.set((look[1]||0)-.02,-(look[0]||0),0);cam.quaternion.copy(qa).multiply(new T.Quaternion().setFromEuler(e))}
      else{const a=s.psi+(look[0]||0);v3.set(-Math.sin(a)*13,3.2+(look[1]||0)*-8,Math.cos(a)*13).add(plane.position);if(first)chase.copy(v3);else chase.lerp(v3,1-Math.exp(-dt*5));const d=chase.distanceTo(v3);if(d>40)chase.copy(v3);
        cam.position.copy(chase);cam.position.y=Math.max(cam.position.y,height(chase.x,chase.z)+1.2);cam.lookAt(plane.position.x,plane.position.y+.8,plane.position.z)}
      if(bang){bang.t+=dt;const t=bang.t;puffs.forEach(s=>{const k=1-Math.exp(-t*1.6);s.position.set(bang.x+s.u[0]*k*1.4,bang.y+1+s.u[1]*k,bang.z+s.u[2]*k*1.4);s.scale.setScalar(2.5+k*9);s.material.opacity=Math.max(0,.8-t*.22)});
        bits.forEach(b=>{const f=Math.min(t,(b.u[1]+Math.sqrt(b.u[1]**2+20))/9.8);b.position.set(bang.x+b.u[0]*f,Math.max(bang.y+.05,bang.y+1+b.u[1]*f-4.9*f*f),bang.z+b.u[2]*f);b.rotation.set(b.u[3]*f,b.u[3]*f*.7,0)});if(t<.7){const q=(.7-t)*.5;cam.position.x+=(rnd()-.5)*q;cam.position.y+=(rnd()-.5)*q}}
      first=false;U.uT.value+=dt;sky.position.copy(cam.position);base.position.x=0;
      const gy=height(s.x,s.z);shadow.position.set(s.x-SUN.x/SUN.y*(s.y-gy),gy+.05,s.z-SUN.z/SUN.y*(s.y-gy));shadow.rotation.y=-s.psi;shadow.material.opacity=clamp(1-(s.y-gy)/250,0,1);
      scatter(s.x,s.z);const col=papiPts.geometry.attributes.color,pp=papiPts.geometry.attributes.position;papi.forEach((p,i)=>{const d=Math.hypot(cam.position.x-p.x,cam.position.z-p.z),w=Math.atan2(cam.position.y-p.y,d)*57.3>p.a;const o=onRunway(p.r,cam.position.x,cam.position.z);const on=o.along<AIM&&Math.abs(o.side)<(AIM-o.along)*.5+60?1:0;col.setXYZ(i,1,w?1:0,w?.95:0);pp.setY(i,on?p.y:-9e4)});col.needsUpdate=pp.needsUpdate=true;
      R.render(scene,cam);
      if(dt>.028)slow++;else slow=Math.max(0,slow-1);if(slow>90&&scale>.55){scale*=.8;slow=0;api.resize(W,Hh)}}};
  return api;
}
