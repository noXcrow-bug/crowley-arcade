// Builds the 3D cars from a few numbers per body style. All designs are original.
import * as T from './three.module.min.js';
import {CAR} from './data.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t;
function curve(P){return u=>{if(u<=P[0][0])return P[0][1];for(let i=1;i<P.length;i++)if(u<=P[i][0]){const a=P[i-1],b=P[i],t=(u-a[0])/(b[0]-a[0]);const p=P[i-2]||a,n=P[i+1]||b,m1=((b[1]-p[1])/(b[0]-p[0]||1))*(b[0]-a[0])*.5,m2=((n[1]-a[1])/(n[0]-a[0]||1))*(b[0]-a[0])*.5,t2=t*t,t3=t2*t;return(2*t3-3*t2+1)*a[1]+(t3-2*t2+t)*m1+(-2*t3+3*t2)*b[1]+(t3-t2)*m2}return P.at(-1)[1]}}
/* top: height along the car (0 back, 1 front). wid: fraction of half width. cab: [rear glass base, roof back, roof front, windshield base, roof height, roof width] */
const B={
 hatch:{yb:.2,top:[[0,.72],[.03,.86],[.12,.9],[.6,.92],[.74,.88],[.93,.72],[1,.5]],wid:[[0,.86],[.06,.97],[.5,1],[.9,.95],[1,.72]],cab:[.02,.12,.5,.72,1.42,.76],wr:.31,fw:.80,rw:.17},
 roadster:{yb:.17,top:[[0,.6],[.04,.76],[.16,.82],[.38,.82],[.6,.82],[.75,.78],[.94,.64],[1,.42]],wid:[[0,.8],[.08,.96],[.5,.97],[.88,.95],[1,.66]],cab:[.42,.555,.575,.66,1.16,.74],open:1,wr:.30,fw:.815,rw:.19},
 pickup:{yb:.36,top:[[0,.96],[.02,1.0],[.4,1.0],[.66,1.06],[.76,1.06],[.95,.98],[1,.7]],wid:[[0,.95],[.04,.99],[.5,1],[.93,.98],[1,.86]],cab:[.4,.44,.6,.7,1.76,.78],bed:[.03,.385],wr:.40,fw:.82,rw:.20},
 sedan:{yb:.19,top:[[0,.66],[.03,.86],[.16,.93],[.4,.92],[.66,.9],[.78,.85],[.94,.71],[1,.46]],wid:[[0,.84],[.06,.96],[.5,1],[.9,.95],[1,.72]],cab:[.12,.27,.5,.69,1.42,.74],wr:.33,fw:.81,rw:.19},
 muscle:{yb:.2,top:[[0,.68],[.03,.88],[.16,.96],[.36,.94],[.6,.93],[.75,.92],[.95,.82],[1,.5]],wid:[[0,.9],[.05,.98],[.22,1.02],[.5,.97],[.88,1],[1,.86]],cab:[.1,.28,.45,.61,1.33,.72],wr:.345,fw:.81,rw:.19},
 coupe:{yb:.15,top:[[0,.6],[.03,.8],[.13,.88],[.34,.87],[.62,.84],[.75,.82],[.86,.76],[.95,.6],[1,.38]],wid:[[0,.86],[.07,.98],[.2,1.03],[.5,.95],[.85,1],[1,.68]],cab:[.05,.29,.47,.67,1.27,.68],wr:.335,fw:.82,rw:.19},
 mid:{yb:.13,top:[[0,.6],[.03,.78],[.14,.84],[.34,.84],[.62,.79],[.75,.8],[.86,.74],[.95,.55],[1,.34]],wid:[[0,.88],[.07,.99],[.2,1.03],[.48,.93],[.84,1],[1,.62]],cab:[.12,.38,.52,.73,1.13,.64],wr:.325,fw:.825,rw:.2},
 super:{yb:.11,top:[[0,.62],[.03,.8],[.13,.86],[.32,.84],[.6,.78],[.76,.82],[.87,.75],[.95,.52],[1,.28]],wid:[[0,.9],[.07,1],[.2,1.03],[.46,.91],[.83,1.01],[1,.6]],cab:[.1,.4,.53,.77,1.13,.6],wr:.345,fw:.825,rw:.2},
 gt:{yb:.08,top:[[0,.6],[.03,.82],[.13,.9],[.34,.88],[.62,.83],[.76,.84],[.87,.78],[.95,.55],[1,.26]],wid:[[0,.93],[.07,1.02],[.2,1.05],[.38,.93],[.6,.93],[.83,1.05],[1,.82]],cab:[.07,.3,.47,.66,1.22,.64],wr:.35,fw:.815,rw:.2},
 hyper:{yb:.1,top:[[0,.56],[.03,.76],[.14,.83],[.34,.8],[.62,.76],[.77,.82],[.88,.75],[.95,.5],[1,.24]],wid:[[0,.86],[.07,1],[.2,1.04],[.46,.88],[.83,1.02],[1,.56]],cab:[.05,.4,.55,.8,1.08,.52],wr:.355,fw:.825,rw:.2},
 lmp:{yb:.05,top:[[0,.46],[.04,.68],[.15,.8],[.28,.68],[.42,.6],[.62,.58],[.74,.76],[.83,.8],[.92,.6],[1,.16]],wid:[[0,.98],[.08,1.02],[.2,1.03],[.4,.97],[.62,.95],[.82,1.03],[1,.9]],cab:[.12,.44,.54,.7,1.0,.36],fin:1,wr:.345,fw:.82,rw:.19}};
export const RIMS=['Five spoke','Mesh','Turbine','Split ten','Deep dish','Star'];
export const SHAPES=['Circle','Square','Star','Bolt','Flame','Triangle','Heart','Checker','Ring','Leaf','Wave','Text'];
const loftCache={};
function loft(style,W,L,wb,x0){                                       // shared by every car with the same body
  const key=[style,W,L,wb].join();if(loftCache[key])return loftCache[key];const S=B[style],N=76,top=curve(S.top),wid=curve(S.wid),hw0=W/2,R=S.wr*1.18;
  const pos=[],uv=[],idx=[],dark=[],deck=[];const ring=[],M=7,rows=[],uu=[];
  for(let i=0;i<=N;i++){let u=i/N;u=u<.5?.5*Math.pow(2*u,1.12):1-.5*Math.pow(2*(1-u),1.12);uu.push(u);const x=(u-.5)*L,y1=top(u),hw=hw0*wid(u);let yb=S.yb+Math.max(0,.05-u)*2.2+Math.max(0,u-.95)*1.6;yb=Math.min(yb,y1-.12);const h=y1-yb;
    let arch=0;for(const ax of[x0,x0-wb]){const d=Math.abs(x-ax);if(d<R)arch=Math.max(arch,S.wr+Math.sqrt(R*R-d*d)*.98)}
    const fl=Math.max(...[x0,x0-wb].map(a=>Math.exp(-(((x-a)/.42)**2))))*.02,w=hw+fl,cr=.035*Math.min(1,h*2),lo=y=>Math.min(Math.max(y,arch),y1-.06);
    const P=[[0,yb],[w*.9,lo(yb)],[w,lo(yb+.12*h)],[w*1.005,lo(yb+.42*h)],[w*.985,lo(yb+.68*h)],[w*.94,lo(yb+.86*h)],[w*.86,y1-.012]],Q=[[w*.86,y1-.012],[w*.5,y1+cr*.8],[0,y1+cr]];
    const base=pos.length/3;for(const s of[-1,1]){for(const [z,y] of P){pos.push(x,y,z*s);uv.push(u,s<0?1-(.5+.25*cl((y-.05)/1.15,0,1)):1-(.75+.25*cl((y-.05)/1.15,0,1)))}for(const [z,y] of Q){pos.push(x,y,z*s);uv.push(u,1-(.25+z*s/W*.46))}}
    rows.push(base)}
  const per=10;
  for(let i=0;i<N;i++)for(let s=0;s<2;s++)for(let j=0;j<9;j++){if(j===6)continue;const a=rows[i]+s*per+j,b=a+1,c=rows[i+1]+s*per+j,d=c+1,t=j===0?dark:j>6&&uu[i]>S.cab[1]-.1&&uu[i+1]<S.cab[3]-.012?deck:idx;s===0?t.push(a,b,c,b,d,c):t.push(a,c,b,b,c,d)}
  for(const [r,f] of[[rows[0],1],[rows[N],0]])for(let j=1;j<6;j++){const a=r+j,b=r+j+1,c=r+per+j,d=r+per+j+1;f?idx.push(a,c,b,b,c,d):idx.push(a,b,c,b,d,c)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex([...idx,...dark,...deck]);g.addGroup(0,idx.length,0);g.addGroup(idx.length,dark.length,1);g.addGroup(idx.length+dark.length,deck.length,2);g.computeVertexNormals();
  return loftCache[key]={g,top,wid}}
function cabin(S,W,L,top){
  const [r0,r1,f1,f0,ry,rw]=S.cab,X=u=>(u-.5)*L,hw=W/2,pos=[],glass=[],paint=[];const bw=.86,rows=[];
  const st=[];const N=10;for(let i=0;i<=N;i++)st.push([mix(r0,r1,i/N),Math.pow(i/N,.8)]);for(let i=1;i<=6;i++)st.push([mix(r1,f1,i/6),1]);for(let i=1;i<=N;i++)st.push([mix(f1,f0,i/N),1-Math.pow(i/N,1.25)]);
  for(const [u,k] of st){const y0=top(u)-.03,yr=mix(y0,ry,k),crown=.03*k,b=hw*bw*(u<r0+.04||u>f0-.05?.9:.94),t=mix(b*.93,hw*rw,k),x=X(u);rows.push(pos.length/3);for(const s of[-1,1])pos.push(x,y0,b*s,x,mix(y0,yr,.55),mix(b,t,.45)*s,x,yr-.02*k,t*s, x,yr-.02*k,t*s,x,yr+crown*.7,t*.6*s,x,yr+crown,0)}
  for(let i=0;i<rows.length-1;i++){const roof=st[i][1]>=.999&&st[i+1][1]>=.999;for(let s=0;s<2;s++)for(const j of[0,1,3,4]){const a=rows[i]+s*6+j,b=a+1,c=rows[i+1]+s*6+j,d=c+1,t=j>=3&&roof?paint:glass;s===0?t.push(a,b,c,b,d,c):t.push(a,c,b,b,c,d)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex([...glass,...paint]);g.addGroup(0,glass.length,0);g.addGroup(glass.length,paint.length,1);g.computeVertexNormals();return g}

/* ---------- paint and decals ---------- */
export function livery(look,body,name=''){
  const c=document.createElement('canvas');c.width=1024;c.height=1024;const x=c.getContext('2d');x.fillStyle=look.paint||'#c33';x.fillRect(0,0,1024,1024);
  const S=B[body],sc=look.stripeCol||'#ffffff',st=look.stripe||0;
  if(look.roof){x.fillStyle=look.roof;x.fillRect(0,0,1024,40)}
  const top=(f)=>{x.save();x.beginPath();x.rect(0,0,1024,512);x.clip();x.translate(0,256);f();x.restore()};
  const sides=f=>{x.save();x.beginPath();x.rect(0,512,1024,256);x.clip();x.translate(1024,512);x.scale(-1,1);f(-1);x.restore();x.save();x.beginPath();x.rect(0,768,1024,256);x.clip();x.translate(0,768);f(1);x.restore()};
  // sides are drawn in a 1024 x 256 box, y up from the sill
  x.fillStyle=sc;
  if(st===1)top(()=>{x.fillRect(0,-62,1024,44);x.fillRect(0,18,1024,44)});
  if(st===2){top(()=>x.fillRect(0,-46,1024,92))}
  if(st===3)sides(()=>{x.fillRect(0,48,1024,26);x.fillRect(0,82,1024,8)});
  if(st===4)sides(()=>{x.beginPath();x.moveTo(1024,40);x.quadraticCurveTo(620,60,300,170);x.lineTo(180,170);x.quadraticCurveTo(520,40,1024,20);x.fill()});
  if(st===5){top(()=>{for(let i=0;i<9;i++){x.beginPath();x.moveTo(1024,-250+i*62);x.quadraticCurveTo(820,-240+i*62,640+((i*97)%120),-220+i*62);x.quadraticCurveTo(860,-215+i*62,1024,-196+i*62);x.fill()}});sides(m=>{for(let i=0;i<4;i++){x.beginPath();const y=40+i*40;x.moveTo(m>0?1024:0,y);x.quadraticCurveTo(m>0?780:240,y+4,m>0?600-i*30:424+i*30,y+22);x.quadraticCurveTo(m>0?800:220,y+26,m>0?1024:0,y+34);x.fill()}})}
  const txt=(t,px,py,s,col,rot=0)=>{x.save();x.translate(px,py);x.scale(1,-1);x.rotate(rot);x.font=`900 ${s}px Impact,"Arial Narrow",sans-serif`;x.textAlign='center';x.textBaseline='middle';x.fillStyle=col;x.fillText(t,0,0);x.restore()};
  if(look.num){sides(()=>{x.fillStyle='#fff';x.beginPath();x.ellipse(512,112,66,60,0,0,7);x.fill();txt(look.num,512,110,84,'#15171a')});top(()=>{x.save();x.translate(760,0);x.rotate(Math.PI/2);x.fillStyle='#fff';x.beginPath();x.arc(0,0,58,0,7);x.fill();x.font='900 76px Impact,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillStyle='#15171a';x.fillText(look.num,0,4);x.restore()})}
  for(const l of look.layers||[]){const f=(ox,oy,flip)=>{x.save();x.translate(ox,oy);if(flip)x.scale(1,-1);x.rotate((l.r||0)*Math.PI/180);const s=l.s||60;x.scale(s/50,s/50);x.fillStyle=x.strokeStyle=l.c||'#fff';shape(x,l.k,l.t);x.restore()};
    if(l.on==='top'){top(()=>{f(l.x*1024,l.y*230);if(l.m)f(l.x*1024,-l.y*230)})}else sides(m=>f(m>0?l.x*1024:(1-l.x)*1024,30+l.y*200,1))}
  if(name)sides(()=>txt(name.slice(0,12).toUpperCase(),672,150,26,'#ffffffd9'));
  // panel gaps
  const f0=S.cab[3]*1024,r0=S.cab[1]*1024;sides(m=>{x.strokeStyle='#0009';x.lineWidth=3;const X=v=>m>0?v:1024-v,a=X(f0-46),b=X(Math.max(r0-10,330));x.beginPath();x.moveTo(a,235);x.lineTo(X(f0-36),60);x.lineTo(X(Math.max(r0+4,346)),44);x.quadraticCurveTo(X(Math.max(r0-20,322)),120,b,235);x.stroke();x.fillStyle='#0007';x.fillRect(Math.min(X(Math.max(r0+40,376)),X(Math.max(r0+80,416))),176,40,8)});
  top(()=>{x.strokeStyle='#0008';x.lineWidth=3;x.strokeRect(f0+22,-178,1024-f0-120,356);if(!S.bed)x.strokeRect(34,-176,Math.max(40,S.cab[0]*1024-20),352)});
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
function shape(x,k,t){x.beginPath();const P=a=>{x.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)x.lineTo(a[i],a[i+1]);x.closePath();x.fill()};
  if(k===0){x.arc(0,0,25,0,7);x.fill()}else if(k===1)x.fillRect(-25,-25,50,50);else if(k===2){const a=[];for(let i=0;i<10;i++){const r=i%2?11:27,q=i*Math.PI/5-Math.PI/2;a.push(Math.cos(q)*r,Math.sin(q)*r)}P(a)}
  else if(k===3)P([6,-28,-16,4,-2,4,-8,28,16,-6,2,-6]);else if(k===4){x.moveTo(-34,10);x.bezierCurveTo(-10,14,-20,-20,4,-8);x.bezierCurveTo(4,-22,18,-20,32,-26);x.bezierCurveTo(24,-10,34,-6,34,4);x.bezierCurveTo(34,22,4,22,-34,10);x.fill()}
  else if(k===5)P([0,-26,26,22,-26,22]);else if(k===6){x.moveTo(0,24);x.bezierCurveTo(-38,-4,-20,-32,0,-12);x.bezierCurveTo(20,-32,38,-4,0,24);x.fill()}
  else if(k===7){for(let i=0;i<4;i++)for(let j=0;j<4;j++)if((i+j)%2)x.fillRect(-25+i*12.5,-25+j*12.5,12.5,12.5)}else if(k===8){x.lineWidth=9;x.arc(0,0,21,0,7);x.stroke()}
  else if(k===9)P([0,-28,5,-16,13,-20,10,-6,22,-8,19,0,27,6,12,14,13,20,2,18,2,28,-2,28,-2,18,-13,20,-12,14,-27,6,-19,0,-22,-8,-10,-6,-13,-20,-5,-16]);
  else if(k===10){x.lineWidth=9;x.moveTo(-34,6);x.bezierCurveTo(-18,-22,-10,-22,0,0);x.bezierCurveTo(10,22,18,22,34,-6);x.stroke()}
  else{x.font='900 44px Impact,"Arial Narrow",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(t||'GT',0,0)}}
let brushT=null;function brushed(){if(brushT)return brushT;const c=document.createElement('canvas');c.width=512;c.height=512;const x=c.getContext('2d');x.fillStyle='#888';x.fillRect(0,0,512,512);for(let i=0;i<1600;i++){x.fillStyle=`rgba(${Math.random()<.5?0:255},${Math.random()<.5?0:255},120,.08)`;x.fillRect(0,Math.random()*512,512,1)}brushT=new T.CanvasTexture(c);brushT.wrapS=brushT.wrapT=T.RepeatWrapping;return brushT}
export function paintMat(look,map,q=2){const f=look.finish||0,o={map,envMapIntensity:1};
  const P=[{metalness:0,roughness:.32,clearcoat:1,clearcoatRoughness:.04},{metalness:.55,roughness:.36,clearcoat:1,clearcoatRoughness:.05},{metalness:.35,roughness:.3,clearcoat:1,clearcoatRoughness:.03,iridescence:1,iridescenceIOR:1.6,iridescenceThicknessRange:[200,500]},{metalness:.05,roughness:.78},{metalness:1,roughness:.05},{metalness:1,roughness:.34,roughnessMap:brushed(),clearcoat:.3}][f];
  if(q<1){const{clearcoat,clearcoatRoughness,iridescence,iridescenceIOR,iridescenceThicknessRange,...r}=P;if(clearcoat)r.roughness=.22;return new T.MeshStandardMaterial({...o,...r})}return new T.MeshPhysicalMaterial({...o,...P})}
const M={};function mat(k){if(M[k])return M[k];const m={dark:{color:0x0c0d0f,roughness:.75},trim:{color:0x17191c,roughness:.5,metalness:.3},tire:{color:0x141414,roughness:.92},glass:{color:0x0b1116,roughness:.04,metalness:.4},disc:{color:0x8b9096,roughness:.35,metalness:.9},cloth:{color:0x1d1f23,roughness:.95},carbon:{color:0x1a1b1e,roughness:.35,metalness:.4},chrome:{color:0xdfe3e6,roughness:.12,metalness:1}}[k];return M[k]=new T.MeshStandardMaterial(m)}
const G={};const geo=(k,f)=>G[k]||(G[k]=f());
function wheelGeo(rim,R,w){
  return geo('w'+rim+R+w,()=>{const parts=[],rr=R*.70;const add=(g,m)=>{parts.push([g,m])};
    const t=new T.LatheGeometry([[rr,-w/2],[R*.93,-w/2],[R*.985,-w*.42],[R,-w*.3],[R,w*.3],[R*.985,w*.42],[R*.93,w/2],[rr,w/2]].map(p=>new T.Vector2(...p)),26);t.rotateX(Math.PI/2);add(t,0);
    const b=new T.CylinderGeometry(rr,rr,w*.9,26,1,true);b.rotateX(Math.PI/2);add(b,2);const lip=new T.TorusGeometry(rr*.98,.012,6,28);lip.translate(0,0,w*.47);add(lip,1);
    const sp=(n,wd,off=0,tw=0,z=.36)=>{for(let i=0;i<n;i++){const s=new T.BoxGeometry(rr*.98,wd,.03);s.translate(rr*.49,0,w*z);if(tw)s.rotateX(tw);s.rotateZ(i/n*Math.PI*2+off);add(s,1)}};
    if(rim===0)sp(5,.07);else if(rim===1){sp(14,.018,.1);sp(14,.018,-.1)}else if(rim===2)sp(11,.05,0,.6);else if(rim===3){sp(5,.03,.11);sp(5,.03,-.11)}else if(rim===4){sp(6,.05,0,0,.05);const d=new T.CylinderGeometry(rr*.5,rr*.62,.03,20);d.rotateX(Math.PI/2);d.translate(0,0,w*.06);add(d,1)}else{sp(6,.055);sp(6,.02,Math.PI/6)}
    const h=new T.CylinderGeometry(.045,.055,.06,12);h.rotateX(Math.PI/2);h.translate(0,0,w*.37);add(h,1);
    return merge(parts,3)})}
export function merge(parts,n){const pos=[],nor=[],uv=[],ix=Array.from({length:n},()=>[]);let o=0;for(const [g0,m] of parts){const g=g0.index?g0:g0,p=g.attributes.position,q=g.attributes.normal,u=g.attributes.uv;for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));nor.push(q.getX(i),q.getY(i),q.getZ(i));u?uv.push(u.getX(i),u.getY(i)):uv.push(0,0)}const I=g.index;if(I)for(let i=0;i<I.count;i++)ix[m].push(I.getX(i)+o);else for(let i=0;i<p.count;i++)ix[m].push(i+o);o+=p.count}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix.flat());let s=0;ix.forEach((a,i)=>{if(a.length)g.addGroup(s,a.length,i);s+=a.length});return g}
const box=(w,h,d,x=0,y=0,z=0,rx=0,rz=0)=>{const g=new T.BoxGeometry(w,h,d);if(rx)g.rotateX(rx);if(rz)g.rotateZ(rz);g.translate(x,y,z);return g};

export function buildCar(id,look={},o={}){
  const C=CAR[id],S=B[C.body],L=C.len,W=C.wid,q=o.q??2,grp=new T.Group(),bodyG=new T.Group();grp.add(bodyG);const fx=(S.fw-.5)*L,x0=fx,wb=C.wb,cx=x0-wb*(1-C.fd);  // cx: centre of mass
  bodyG.position.x=-cx;const lk={paint:C.col,...look};const {g,top}=loft(C.body,W,L,wb,x0),map=livery(lk,C.body,o.name),pm=paintMat(lk,map,q);
  const deckM=mat('dark').clone();const body=new T.Mesh(g,[pm,mat('dark'),deckM]);body.castShadow=true;bodyG.add(body);
  const roofM=new T.MeshPhysicalMaterial();roofM.copy(paintMat({...lk},null,2));roofM.map=null;roofM.color.set(lk.roof||((lk.stripe===2||lk.stripe===1)&&0?lk.stripeCol:lk.paint));
  const gm=mat('glass').clone();gm.color.set(['#0b1116','#26333b','#020304','#2b1a05','#071a2b'][lk.tint||0]);
  const cab=new T.Mesh(cabin(S,W,L,top),[gm,roofM]);cab.castShadow=true;bodyG.add(cab);
  if(S.open){cab.material=[new T.MeshStandardMaterial({color:0x9fb4c0,transparent:true,opacity:.28,roughness:.05}),mat('trim')]}
  const X=u=>(u-.5)*L,D=[],A=(g,m)=>D.push([g,m]);     // 0 trim 1 paint 2 chrome 3 dark
  // nose, tail, sills, mirrors, pipes
  const kit=lk.kit||0,yf=S.yb;A(box(.05,.13,W*.6,L/2-.05,yf+.17,0),3);A(box(.06,.05,W*.36,L/2-.04,yf+.31,0),3);
  A(box(.05,.14,W*.74,-L/2+.05,yf+.16,0),3);A(box(.3+kit*.06,.022,W*(.8+kit*.05),L/2-.12+kit*.05,yf+.02,0),0);
  for(const s of[-1,1]){A(box(wb*.62,.05+kit*.02,.05+kit*.03,x0-wb/2,yf+.03,s*(W/2*.95)),0);const mx=X(S.cab[3]-.045),my=top(S.cab[3])+.09;if(!S.fin){A(box(.09,.1,.17,mx,my,s*(W/2+.02)),1);A(box(.04,.03,.12,mx+.01,my-.05,s*(W/2-.05)),0);A(box(.02,.08,.13,mx-.05,my,s*(W/2+.02)),2)}
    const ex=new T.CylinderGeometry(.038,.038,.14,10);ex.rotateZ(Math.PI/2);ex.translate(-L/2+.02,yf+.12,s*W*(C.body==='gt'||C.body==='super'?.1:.29));if(!C.ev)A(ex,2)}
  if(C.cyl===8&&C.body==='muscle')A(box(.5,.07,.42,X(.8),top(.8)+.05,0),1);
  if(kit>1||C.body==='gt')for(let i=0;i<3;i++)A(box(.26,.02,.03,X(.8)-.02,top(.8)+.035,(i-1)*.22),3);
  if(S.bed){const b0=X(S.bed[0]),b1=X(S.bed[1]);A(box(b1-b0,.02,W*.8,(b0+b1)/2,1.045,0),3);A(box(.05,.5,W*.7,b1,1.25,0),3);for(const s of[-1,1])A(box(.05,.5,.05,b1-.1,1.25,s*W*.36),2);A(box(.07,.05,W*.72,b1-.1,1.5,0),2)}
  if(S.fin)A(box(L*.32,.34,.025,X(.27),.88,0),1);
  if(S.open){const s0=X(.47),tb=top(.47);for(const s of[-1,1]){A(box(.14,.42,.44,s0,tb+.1,s*W*.2,0,.18),3);A(box(.05,.26,.32,s0-.13,tb+.24,s*W*.2),2)}}
  // wing: 0 none, 1 lip, 2 street wing, 3 big wing
  const wing=lk.wing??C.wing??0,ty=top(.06);if(wing===1)A(box(.24,.035,W*.86,-L/2+.16,ty+.05,0,0,.18),1);
  else if(wing>=2){const h=wing===2?.22:.36,w=wing===2?W*.88:W*1.0,xw=-L/2+(wing===2?.18:.1);A(box(.26+.06*(wing-2),.03,w,xw,ty+h,0,0,.14),wing===2?1:0);if(wing>2)A(box(.12,.025,w,xw-.17,ty+h+.09,0,0,.4),0);for(const s of[-1,1]){A(box(.07,h,.025,xw+.04,ty+h/2,s*w*.3,0,-.15),0);A(box(.34,.15+.05*(wing-2),.02,xw,ty+h+.03,s*w/2),0)}}
  const det=new T.Mesh(merge(D,4),[mat('trim'),roofM,mat('chrome'),mat('dark')]);det.castShadow=q>1;bodyG.add(det);
  // lights
  const hl=new T.MeshStandardMaterial({color:0xffffff,emissive:0xf3f6ff,emissiveIntensity:.5,roughness:.1}),tl=new T.MeshStandardMaterial({color:0x5a0508,emissive:0xff1408,emissiveIntensity:.3,roughness:.3}),H=[],TL=[];
  const slim=['super','hyper','mid','lmp','gt'].includes(C.body),uh=.955,yh=top(uh)-.06;for(const s of[-1,1]){const e=slim?box(.24,.045,.3,X(uh)-.02,yh,s*W*.33,0,-.22):geo('sph',()=>new T.SphereGeometry(1,14,10)).clone();if(!slim){e.scale(.1,.075,.14);e.translate(X(.975)-.03,top(.93)-.14,s*W*.33)}H.push([e,0]);TL.push([box(.05,slim?.045:.11,slim?.42:.26,-L/2+.035,top(.03)-.13,s*W*.32),0])}
  if(C.body==='hyper'||C.body==='super')TL.push([box(.04,.02,W*.62,-L/2+.03,top(.03)-.12,0),0]);
  bodyG.add(new T.Mesh(merge(H,1),[hl]),new T.Mesh(merge(TL,1),[tl]));
  // plate
  if(!['gt','lmp'].includes(C.body)&&q>0){const c=document.createElement('canvas');c.width=256;c.height=64;const x=c.getContext('2d');x.fillStyle='#f4f6f8';x.fillRect(0,0,256,64);x.fillStyle='#1b3f8f';x.font='900 46px "Arial Narrow",Arial';x.textAlign='center';x.fillText((lk.plate||'CROWLEY').slice(0,8),128,50);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;const p=new T.Mesh(new T.PlaneGeometry(.42,.105),new T.MeshStandardMaterial({map:t,roughness:.5}));p.rotation.y=-Math.PI/2;p.position.set(-L/2-.005,yf+.33,0);bodyG.add(p)}
  // wheels
  const R=.33*(S.wr/.33>1.12?1.15:1),ww=C.cls==='S'?.31:C.cls==='D'?.2:.26,wg=wheelGeo(lk.rim||0,S.wr,ww),rm=new T.MeshStandardMaterial({color:lk.rimCol||'#c9ced3',metalness:.85,roughness:.28}),wheels=[];
  const cm=new T.MeshStandardMaterial({color:lk.cal||'#c8102e',roughness:.4}),dm=mat('disc').clone();
  for(let i=0;i<4;i++){const s=i%2?1:-1,st=new T.Group(),sp=new T.Mesh(wg,[mat('tire'),rm,mat('dark')]);st.position.set((i<2?x0:x0-wb)-cx,S.wr,s*(W/2-ww/2+.005));if(s<0)sp.rotation.y=Math.PI;const inn=new T.Group();inn.add(sp);sp.castShadow=q>1;st.add(inn);
    if(q>0){const di=new T.Mesh(geo('disc'+S.wr,()=>{const g=new T.CylinderGeometry(S.wr*.55,S.wr*.55,.025,20);g.rotateX(Math.PI/2);return g}),dm);di.position.z=s*ww*.12;st.add(di);const ca=new T.Mesh(geo('cal',()=>box(.09,.2,.07)),cm);ca.position.set(-S.wr*.45,.03,s*ww*.16);st.add(ca)}
    grp.add(st);wheels.push({st,sp:inn})}
  let glow=null;if(lk.glow){glow=new T.Mesh(new T.PlaneGeometry(L*1.15,W*1.5),new T.MeshBasicMaterial({map:softDot(),color:lk.glow,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));glow.rotation.x=-Math.PI/2;glow.position.set(-cx,.03,0);grp.add(glow)}
  const eye={x:X((S.cab[2]+S.cab[3])/2)-cx-(S.open?.42:.5),y:Math.min(S.cab[4]-.17,9)+(S.open?.05:0),z:-W*(S.fin||C.body==='gt'?0.02:.18)},hood={x:X(S.cab[3])-cx+.12,y:Math.max(top(S.cab[3])+.2,.9),z:0};
  const fl=[];if(!C.ev&&q>.3)for(const s of[-1,1]){const m=new T.Sprite(new T.SpriteMaterial({map:softDot(),color:0xffffff,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));m.position.set(-L/2-.16,yf+.12,s*W*(C.body==='gt'||C.body==='super'?.1:.29));m.visible=false;m.k=0;bodyG.add(m);fl.push(m)}
  const U={grp,body:bodyG,fl,deckM,wheels,hl,tl,dm,cab,det,eye,hood,L,W,cx,wr:S.wr,top:u=>top(u),S,C,pm,roofM,map,look:lk};
  U.repaint=(nl)=>{Object.assign(lk,nl);const m=livery(lk,C.body,o.name);U.map.dispose();U.map=m;pm.dispose();const n=paintMat(lk,m,q);body.material=[n,mat('dark'),deckM];U.pm=n;roofM.copy(paintMat(lk,null,2));roofM.map=null;roofM.color.set(lk.roof||lk.paint);rm.color.set(lk.rimCol||'#c9ced3');cm.color.set(lk.cal||'#c8102e')};
  /* a tongue of flame out of one pipe */
  U.flame=(a,b)=>{const m=fl[b%2]||fl[0];if(!m||a<.75)return;m.k=1;m.s=Math.min(.9,.16+a*.19);m.material.color.set(a>1.9?0xffd9a0:a>1.2?0xff9a3c:0xff6a1f)};
  U.burn=dt=>{for(const m of fl){if(m.k<=0){m.visible=false;continue}m.visible=true;const z=m.s*(.55+.6*Math.sin(m.k*3.1));m.scale.set(z*1.25,z*.8,1);m.position.x=-L/2-.1-z*.32;m.material.opacity=Math.min(1,m.k*1.5);m.material.rotation=m.k*2;m.k-=dt/.085}};
  U.dispose=()=>{U.map.dispose();grp.traverse(m=>{if(m.isMesh&&m.geometry&&!Object.values(G).includes(m.geometry)&&m.geometry!==g)m.geometry.dispose()})};
  return U}
let dot=null;export function softDot(){if(dot)return dot;const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,2,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.5,'#fff6');g.addColorStop(1,'#fff0');x.fillStyle=g;x.fillRect(0,0,64,64);return dot=new T.CanvasTexture(c)}

/* ---------- what you see from the driver's seat ---------- */
export function buildCockpit(U){
  const g=new T.Group(),C=U.C,e=U.eye,W=U.W,race=['gt','lmp'].includes(C.body),D=[],A=(x,m)=>D.push([x,m]);const dx=e.x+.62,dy=e.y-.33;
  const wx=(U.S.cab[3]-.5)*U.L-U.cx,dl=Math.max(.3,wx-dx+.12);
  A(box(dl,.05,W*.92,dx-.06+dl/2,e.y-.235,0),0);A(box(.06,.4,W*.9,dx-.08,e.y-.44,0,0,-.2),1);A(box(.3,.03,.46,dx-.03,e.y-.175,e.z,0,-.08),0);for(const s of[-1,1])A(box(.2,.16,.03,dx-.06,e.y-.25,e.z+s*.225),0);
  A(box(.8,.2,.24,e.x+.2,e.y-.62,e.z+W*.22),1);const kn=new T.SphereGeometry(.028,12,10);A(box(2.4,.04,W*.9,e.x,U.S.yb+.02,0),1);                                  // console, floor
  const belt=Math.min(e.y-.2,U.top(.5)+.01);for(const s of[-1,1]){A(box(1.9,belt-U.S.yb,.05,e.x+.1,(belt+U.S.yb)/2,s*W*.44),1);A(box(1.7,.05,.09,e.x+.1,belt,s*W*.43),0)}
  const [ , ,f1,f0,ry,rw]=U.S.cab,X=u=>(u-.5)*U.L-U.cx,bx=X(f0),by=U.top(f0),tx=X(f1),ty=ry;
  for(const s of[-1,1]){const a=new T.Vector3(bx,by,s*W*.43),b=new T.Vector3(tx,ty-.02,s*W*.5*rw),l=a.distanceTo(b),p=new T.CylinderGeometry(.03,.038,l,8);p.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize()));p.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);A(p,0)}
  A(box(.08,.05,W*rw,tx,ty-.02,0),0);A(box(1.3,.03,W*.05,tx-.6,ty-.03,W*.5*rw),0);A(box(1.3,.03,W*.05,tx-.6,ty-.03,-W*.5*rw),0);
  const mir=box(.03,.075,.25,tx+.06,ty-.1,e.z+W*.2);A(mir,1);A(box(.004,.062,.235,tx+.042,ty-.1,e.z+W*.2),2);
  const m=new T.Mesh(merge(D,3),[new T.MeshStandardMaterial({color:0x33373c,roughness:.85}),new T.MeshStandardMaterial({color:0x212429,roughness:.95}),mat('chrome')]);g.add(m);
  const c=document.createElement('canvas');c.width=512;c.height=192;const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const gau=new T.Mesh(new T.PlaneGeometry(.36,.135),new T.MeshBasicMaterial({map:tex,toneMapped:false}));gau.position.set(dx-.135,e.y-.262,e.z);gau.rotation.set(0,-Math.PI/2,0);gau.rotateX(-.3);g.add(gau);
  // steering wheel
  const sw=new T.Group(),R=race?.14:.175,P=[],rim=new T.TorusGeometry(R,.017,10,36);if(race){rim.scale(1.05,.72,1)}P.push([rim,0]);for(const a of[0,Math.PI,-Math.PI/2])P.push([(()=>{const b=new T.BoxGeometry(R,.032,.012);b.translate(R/2,0,0);b.rotateZ(a);if(race)b.scale(1.05,.72,1);return b})(),1]);const hub=new T.CylinderGeometry(.045,.05,.03,18);hub.rotateX(Math.PI/2);P.push([hub,0]);const mk=new T.BoxGeometry(.018,.022,.038);mk.translate(0,R*(race?.72:1),0);P.push([mk,2]);
  sw.add(new T.Mesh(merge(P,3),[new T.MeshStandardMaterial({color:0x101114,roughness:.7}),mat('chrome'),new T.MeshStandardMaterial({color:0xd0141e,emissive:0x400408})]));
  // gloves
  const gl=new T.MeshStandardMaterial({color:0x9c1a22,roughness:.8});for(const s of[-1,1]){const h=new T.Mesh(new T.SphereGeometry(.03,12,10),gl);h.scale.set(.85,1.45,.95);h.position.set(s*R*(race?1.05:.97),.03,.01);sw.add(h)}
  const piv=new T.Group();piv.add(sw);piv.position.set(dx-.24,e.y-.315,e.z);piv.rotation.set(0,-Math.PI/2,0);piv.rotateX(-.32);g.add(piv);
  // shifter knob
  const sh=new T.Mesh(kn,mat('chrome'));sh.position.set(e.x+.36,e.y-.4,e.z+W*.2);const st=new T.Mesh(new T.CylinderGeometry(.008,.01,.14,8),mat('chrome'));st.position.set(e.x+.36,e.y-.47,e.z+W*.2);g.add(sh,st);
  return{grp:g,sw,sh,sh0:sh.position.clone(),ctx:c.getContext('2d'),tex}}
export function drawGauges(k,c,S,kmh){const x=k.ctx;x.fillStyle='#07080a';x.fillRect(0,0,512,192);const r=c.rpm/S.red,dial=(cx,cy,R,f,txt,sub,hot)=>{x.lineWidth=10;x.strokeStyle='#2a2e34';x.beginPath();x.arc(cx,cy,R,2.4,7.03);x.stroke();x.strokeStyle='#c81e1e';x.beginPath();x.arc(cx,cy,R,2.4+4.63*.9,7.03);x.stroke();const a=2.4+4.63*Math.min(1.02,Math.max(0,f));x.strokeStyle=hot?'#ff3b30':'#ff8a1f';x.lineWidth=7;x.beginPath();x.moveTo(cx+Math.cos(a)*R*.25,cy+Math.sin(a)*R*.25);x.lineTo(cx+Math.cos(a)*R*.96,cy+Math.sin(a)*R*.96);x.stroke();x.fillStyle='#fff';x.textAlign='center';x.font='900 40px Arial';x.fillText(txt,cx,cy+R*.62);x.font='700 15px Arial';x.fillStyle='#9aa3ab';x.fillText(sub,cx,cy+R*.62+20)};
  dial(104,92,76,r,S.ev?'EV':String(Math.round(c.rpm/100)/10),'x1000',r>.95);dial(408,92,76,kmh/360,String(Math.round(kmh)),'km/h');x.font='900 92px Arial';x.fillStyle=r>.94?'#ff3b30':'#fff';x.fillText(c.gear<0?'R':c.gear===0?'N':S.ev?'D':c.gear,256,118);
  const n=Math.max(0,Math.min(8,Math.floor((r-.6)/.045)));for(let i=0;i<8;i++){x.fillStyle=i<n?(i<4?'#2fd05a':i<6?'#ffc21f':'#ff3b30'):'#22262b';x.fillRect(178+i*20,14,15,13)}
  const t=[c.temp[0],c.temp[1],c.temp[2],c.temp[3]];t.forEach((v,i)=>{x.fillStyle=v<60?'#3f8fe0':v<110?'#2fd05a':v<130?'#ffc21f':'#ff3b30';x.fillRect(238+(i%2)*22,138+(i>>1)*24,14,20)});k.tex.needsUpdate=true}
