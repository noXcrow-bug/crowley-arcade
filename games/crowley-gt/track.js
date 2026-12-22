// Tracks as pure math: no graphics here, so races can be tested without a screen.
export const TAU=Math.PI*2,clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,wrapA=a=>{a=(a+Math.PI)%TAU;return a<0?a+Math.PI:a-Math.PI};
// Surfaces: grip, rolling drag, roughness (for the wheel and sound)
export const SURF={road:{mu:1,drag:.013,rough:0},curb:{mu:.93,drag:.02,rough:1},grass:{mu:.5,drag:.09,rough:.45},gravel:{mu:.66,drag:.045,rough:.6},trap:{mu:.55,drag:.2,rough:.8},snow:{mu:.46,drag:.035,rough:.25},deep:{mu:.36,drag:.16,rough:.5},ice:{mu:.3,drag:.012,rough:.05},walk:{mu:.95,drag:.02,rough:.3}};
/* pts: [x, z, height, half-width?]. short: points left out of the short layout. */
export const TRACKS={
 riverside:{name:'Riverside Street Circuit',note:'Tight city streets by the river',look:'city',w:6,wall:1.6,edge:'walk',curb:false,
  pts:[[-300,120,2],[-120,126,2],[80,120,2],[250,112,2],[322,84,2],[330,20,3],[300,-40,5],[214,-52,6],[190,-100,8],[206,-168,9],[176,-222,9],[90,-226,9],[52,-190,8],[36,-130,7],[-6,-96,6],[-80,-100,6],[-108,-146,7],[-128,-210,8],[-196,-232,8],[-262,-206,7],[-280,-130,5],[-276,-60,4],[-318,-14,3],[-368,20,2],[-372,84,2]],short:[7,8,9,10,11,12,13]},
 erie:{name:'Erie Speedway',note:'Banked oval with an infield',look:'oval',w:8.5,wall:5,edge:'grass',curb:true,bank:.24,
  pts:[[-260,150,1],[0,156,1],[260,150,1],[384,104,3],[430,0,4],[384,-104,3],[260,-150,1],[130,-146,1],[70,-96,0],[84,-30,0],[40,16,0],[-40,4,0],[-76,-54,0],[-124,-122,0],[-260,-150,1],[-384,-104,3],[-430,0,4],[-384,104,3]],short:[7,8,9,10,11,12,13],shortAdd:[[0,-156,1]],shortAt:7},
 escarpment:{name:'Escarpment Ring',note:'Big hills and long corners',look:'hills',w:6.4,wall:11,edge:'grass',curb:true,bank:.07,
  pts:[[-420,250,10],[-200,262,12],[20,250,18],[190,226,26],[300,160,34],[330,60,40],[290,-30,43],[200,-60,40],[130,-20,34],[60,20,29],[-30,0,27],[-70,-80,30],[-30,-160,36],[70,-196,42],[200,-204,46],[330,-226,44],[400,-300,38],[370,-390,31],[260,-420,26],[120,-390,24],[-20,-370,26],[-160,-396,30],[-290,-360,30],[-340,-260,26],[-300,-170,20],[-330,-80,15],[-430,-30,12],[-510,50,10],[-520,160,9]],short:[13,14,15,16,17,18,19,20,21,22,23],shortAdd:[[-64,-236,37],[-160,-284,33],[-262,-262,27]],shortAt:13},
 huron:{name:'Huron Pines',note:'Fast road course through the forest',look:'forest',w:6.8,wall:12,edge:'grass',curb:true,bank:.05,
  pts:[[-350,200,6],[-100,220,6],[160,206,8],[380,214,11],[500,160,12],[510,60,11],[430,0,9],[330,-30,8],[290,-110,8],[340,-200,10],[330,-300,12],[230,-350,12],[90,-320,10],[10,-240,8],[-80,-200,7],[-190,-240,8],[-300,-310,10],[-430,-300,11],[-500,-200,10],[-460,-90,8],[-390,-30,7],[-424,56,6],[-484,116,6],[-456,182,6]],short:[8,9,10,11,12],shortAdd:[[200,-90,7],[90,-140,7]],shortAt:8},
 quarry:{name:'Quarry Rallycross',note:'Half gravel, half pavement',look:'quarry',w:6.6,wall:6,edge:'trap',curb:false,bank:.08,gravel:[[.30,.78]],
  pts:[[-180,110,4],[-20,118,4],[130,108,5],[206,60,7],[196,-10,9],[120,-36,10],[60,-10,10],[0,10,9],[-46,-30,8],[-20,-96,9],[60,-126,11],[130,-150,12],[120,-216,12],[30,-236,10],[-90,-214,7],[-180,-170,5],[-206,-90,4],[-170,-30,4],[-196,30,4],[-250,66,4],[-238,102,4]],short:[8,9,10,11,12,13,14],shortAdd:[[-44,-36,7],[-42,-110,7],[-96,-172,6]],shortAt:8},
 frostline:{name:'Frostline',note:'Snow and ice around a frozen lake',look:'snow',w:7.6,wall:9,edge:'deep',curb:false,bank:.08,base:'snow',ice:[[.42,.52]],
  pts:[[-240,140,3],[-60,160,3],[130,150,4],[270,120,6],[350,40,8],[330,-60,9],[240,-120,8],[150,-90,6],[80,-60,4],[0,-90,3],[-40,-170,4],[-130,-220,6],[-240,-200,7],[-300,-120,6],[-280,-40,4],[-330,30,3],[-330,100,3]],short:[9,10,11,12,13],shortAdd:[[-100,-90,3],[-200,-70,3]],shortAt:9},
 strip:{name:'Erie Drag Strip',note:'A quarter mile, dead straight',look:'oval',w:9,wall:4,edge:'grass',curb:false,hidden:true,
  pts:[[-500,100,1],[-300,100,1],[-100,100,1],[100,100,1],[300,100,1],[500,100,1],[620,60,1],[640,-20,1],[560,-90,1],[300,-100,1],[0,-100,1],[-300,-100,1],[-560,-90,1],[-640,-20,1],[-620,60,1]]}
};
export const TRACK_IDS=['riverside','erie','escarpment','huron','quarry','frostline'];
export const LAYOUTS={full:'Full',short:'Short',rev:'Reverse'};
const cache={};
export function makeTrack(id,layout='full'){
  const key=id+':'+layout;if(cache[key])return cache[key];
  const D=TRACKS[id];let P=D.pts.map(p=>[...p]);
  if(layout==='short'&&D.short){P=P.filter((_,i)=>!D.short.includes(i));if(D.shortAdd)P.splice(D.shortAt,0,...D.shortAdd.map(p=>[...p]))}
  if(layout==='rev')P=[P[0],...P.slice(1).reverse()];
  const n0=P.length,cr=(a,b,c,d,t)=>.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
  const raw=[];
  for(let i=0;i<n0;i++){const a=P[(i-1+n0)%n0],b=P[i],c=P[(i+1)%n0],d=P[(i+2)%n0];
    // centripetal spacing keeps corners round
    const al=.5,d1=Math.hypot(b[0]-a[0],b[1]-a[1])**al,d2=Math.hypot(c[0]-b[0],c[1]-b[1])**al,d3=Math.hypot(d[0]-c[0],d[1]-c[1])**al;
    const tan=(p0,p1,p2,q1,q2)=>(p1-p0)/q1-(p2-p0)/(q1+q2)+(p2-p1)/q2;
    for(let k=0;k<40;k++){const t=k/40,o=[];for(let j=0;j<3;j++){const m1=tan(a[j],b[j],c[j],d1,d2)*d2,m2=tan(b[j],c[j],d[j],d2,d3)*d2;const t2=t*t,t3=t2*t;o.push((2*t3-3*t2+1)*b[j]+(t3-2*t2+t)*m1+(-2*t3+3*t2)*c[j]+(t3-t2)*m2)}raw.push(o)}}
  let L=0;const cum=[0];for(let i=0;i<raw.length;i++){const a=raw[i],b=raw[(i+1)%raw.length];L+=Math.hypot(b[0]-a[0],b[1]-a[1]);cum.push(L)}
  const n=Math.round(L/4),ds=L/n,X=new Float64Array(n),Z=new Float64Array(n),Y=new Float64Array(n);
  let j=0;for(let i=0;i<n;i++){const s=i*ds;while(cum[j+1]<s)j++;const a=raw[j],b=raw[(j+1)%raw.length],t=(s-cum[j])/(cum[j+1]-cum[j]);X[i]=lerp(a[0],b[0],t);Z[i]=lerp(a[1],b[1],t);Y[i]=lerp(a[2],b[2],t)}
  const smooth=(A,k)=>{for(let q=0;q<k;q++){const B=A.slice();for(let i=0;i<n;i++)A[i]=(B[(i-1+n)%n]+2*B[i]+B[(i+1)%n])/4}};
  smooth(X,6);smooth(Z,6);smooth(Y,40);
  const H=new Float64Array(n),K=new Float64Array(n),S=new Float64Array(n),KV=new Float64Array(n),BK=new Float64Array(n);
  for(let i=0;i<n;i++){const p=(i-1+n)%n,q=(i+1)%n;H[i]=Math.atan2(Z[q]-Z[p],X[q]-X[p]);S[i]=(Y[q]-Y[p])/(2*ds);KV[i]=(Y[q]-2*Y[i]+Y[p])/(ds*ds)}
  for(let i=0;i<n;i++)K[i]=wrapA(H[(i+1)%n]-H[(i-1+n)%n])/(2*ds);
  smooth(K,3);smooth(KV,4);
  for(let i=0;i<n;i++)BK[i]=-clamp(K[i]*110,-1,1)*(D.bank||.02);smooth(BK,60); // height change per metre to the right
  const T={id,layout,key,D,name:D.name,n,ds,L:n*ds,X,Z,Y,H,K,S,KV,BK,w:D.w};
  const inZ=(zs,u)=>{if(layout==='rev')u=1-u;return zs&&zs.some(z=>u>=z[0]&&u<=z[1])};
  T.base=new Uint8Array(n);const NM=['road','gravel','snow','ice'];T.NM=NM;
  for(let i=0;i<n;i++){const u=i/n;T.base[i]=D.base==='snow'?(inZ(D.ice,u)?3:2):inZ(D.gravel,u)?1:0}
  T.edge=D.edge;T.wall=D.w+D.wall;T.curb=!!D.curb;
  buildLine(T);cache[key]=T;return T;
}
// Racing line: pull the path toward the straightest one that stays on the road
function buildLine(T){
  const {n,X,Z,H}=T,O=new Float64Array(n),lim=T.w-1.5,st=2,m=Math.floor(n/st),px=new Float64Array(m),pz=new Float64Array(m),o=new Float64Array(m),nx=new Float64Array(m),nz=new Float64Array(m);
  for(let i=0;i<m;i++){const k=i*st;nx[i]=-Math.sin(H[k]);nz[i]=Math.cos(H[k]);px[i]=X[k];pz[i]=Z[k]}
  const at=(i,v)=>[X[i*st]+nx[i]*v,Z[i*st]+nz[i]*v];
  // straighten at long range first, then short range
  for(const [g,N] of [[24,260],[12,260],[6,260],[3,240],[2,160],[1,60]])for(let it=0;it<N;it++)for(let q=0;q<m;q++){const i=it&1?m-1-q:q;
    const a=(i-g+m)%m,b=(i+g)%m,c=(i-2*g+2*m)%m,e=(i+2*g)%m,A=at(a,o[a]),B=at(b,o[b]),C=at(c,o[c]),E=at(e,o[e]);
    const mx=(4*(A[0]+B[0])-C[0]-E[0])/6,mz=(4*(A[1]+B[1])-C[1]-E[1])/6;const v=(mx-X[i*st])*nx[i]+(mz-Z[i*st])*nz[i];o[i]=clamp(lerp(o[i],v,.7),-lim,lim)}
  for(let i=0;i<n;i++){const f=i/st,a=Math.floor(f)%m,b=(a+1)%m;O[i]=lerp(o[a],o[b],f-Math.floor(f))}
  for(let q=0;q<4;q++){const B=O.slice();for(let i=0;i<n;i++)O[i]=(B[(i-1+n)%n]+2*B[i]+B[(i+1)%n])/4}
  const lx=new Float64Array(n),lz=new Float64Array(n),LK=new Float64Array(n),LD=new Float64Array(n);
  for(let i=0;i<n;i++){lx[i]=X[i]-Math.sin(H[i])*O[i];lz[i]=Z[i]+Math.cos(H[i])*O[i]}
  const g=2;for(let i=0;i<n;i++){const a=(i-g+n)%n,b=(i+g)%n,h1=Math.atan2(lz[i]-lz[a],lx[i]-lx[a]),h2=Math.atan2(lz[b]-lz[i],lx[b]-lx[i]),d=(Math.hypot(lx[i]-lx[a],lz[i]-lz[a])+Math.hypot(lx[b]-lx[i],lz[b]-lz[i]))/2;LK[i]=wrapA(h2-h1)/d;LD[i]=Math.hypot(lx[(i+1)%n]-lx[i],lz[(i+1)%n]-lz[i])}
  T.O=O;T.LX=lx;T.LZ=lz;T.LK=LK;T.LD=LD;
}
// Where is this point on the track? Uses the last known index so it is cheap.
export function locate(T,x,z,hint,out){
  const {n,X,Z,H,ds}=T;let b=hint|0,best=1e18;
  if(hint<0){for(let i=0;i<n;i+=2){const d=(X[i]-x)**2+(Z[i]-z)**2;if(d<best){best=d;b=i}}}
  best=(X[b]-x)**2+(Z[b]-z)**2;
  for(let g=0;g<40;g++){const f=(b+1)%n,r=(b-1+n)%n,df=(X[f]-x)**2+(Z[f]-z)**2,dr=(X[r]-x)**2+(Z[r]-z)**2;if(df<best&&df<=dr){b=f;best=df}else if(dr<best){b=r;best=dr}else break}
  const c=Math.cos(H[b]),s=Math.sin(H[b]),dx=x-X[b],dz=z-Z[b],al=dx*c+dz*s;out.i=b;out.s=b*ds+al;const f=clamp(al/ds,-1,1),k=f>=0?(b+1)%n:(b-1+n)%n,t=Math.abs(f);
  out.h=H[b]+wrapA(H[k]-H[b])*t;out.lat=-Math.sin(out.h)*(x-X[b]-c*al)+Math.cos(out.h)*(z-Z[b]-s*al);out.y=lerp(T.Y[b],T.Y[k],t);out.bank=lerp(T.BK[b],T.BK[k],t);out.sl=lerp(T.S[b],T.S[k],t);out.kv=lerp(T.KV[b],T.KV[k],t);out.k=T.K[b];return out;
}
export function surfaceAt(T,i,lat){const a=Math.abs(lat);if(a<=T.w)return T.NM[T.base[i]];if(T.curb&&a<=T.w+1.1&&Math.abs(T.K[i])>.004)return 'curb';return T.edge}
