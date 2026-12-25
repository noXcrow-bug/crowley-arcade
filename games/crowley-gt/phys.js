// Car physics: four tires, weight transfer, engine, gearbox, clutch, differential and air. Pure math.
import {clamp,lerp,wrapA,SURF,locate,surfaceAt} from './track.js';
export const G=9.81;
const B=1.885,C=1.45;                                  // tire curve: peaks at 1, fades to about 0.76 when sliding
const mf=r=>Math.sin(C*Math.atan(B*r)),KT=B*C;
const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};

/* Turn a car, its parts and its tune into the numbers the physics uses */
export function buildSpec(car,parts={},tune={}){
  const p=k=>parts[k]||0,t=k=>tune[k]||0,sw=parts.swap||0,q=[[0,0,0,0],[0,.06,.13,.22],[0,.1,.2,.32]];
  const S={id:car.id,cyl:car.cyl,ev:!!car.ev,eng:p('engine'),swap:sw};
  S.drv=parts.drv||car.drv;
  let kw=car.kw*(1+q[1][p('engine')])*(1+q[2][p('turbo')])*(sw?1.45:1);
  S.m=car.m*(1-[0,.04,.08,.13][p('weight')])+[0,12,20,28][p('turbo')]+(sw?45:0)+75;
  S.kw=kw;S.red=car.red*(1+[0,.01,.03,.06][p('engine')]);S.idle=car.ev?0:Math.max(750,car.red*.13);
  S.ts=clamp((car.ts||0)+[0,.12,.2,.28][p('turbo')],0,.5);S.lag=car.ev?.05:.55-.1*(car.ts?1:0);
  // torque curve: peak torque so that power at 88% of the redline equals kw
  const w88=S.red*.88*Math.PI/30;S.tq=car.ev?kw*1000/(S.red*.42*Math.PI/30):kw*1000/w88/.93;
  S.wb=car.wb;S.tw=car.tw;S.a=S.wb*(1-car.fd);S.b=S.wb*car.fd;S.fd=car.fd;const su=p('susp');
  S.h=Math.max(.24,car.h-[0,.02,.04,.06][su]+t('ride')*.012);S.roll=1-[0,.22,.42,.58][su]-t('spring')*.05;S.resp=[.11,.085,.065,.05][su]*(1-t('spring')*.06);
  S.mu=(car.mu+[0,.05,.11,.19][p('tires')])*(1-.012*Math.abs(t('press'))**1.5)+[0,.006,.012,.02][su];
  S.pk=car.pk*(1-[0,.06,.13,.2][p('tires')])*(1-t('press')*.03);S.wearK=(1+t('press')*.05)*(1-.1*p('tires'));
  S.cda=car.cda*(1+[0,.03,.07,.12][p('aero')])*(1+t('aero')*.03);S.cla=car.cla+[0,.35,.8,1.4][p('aero')]*(1+t('aero')*.12);S.aeroF=clamp(car.fd-.02+t('aerobal')*.02,.3,.6);
  S.brk=(car.brk||1)*(1+[0,.08,.16,.26][p('brakes')]);S.bias=clamp(.5+.26*(car.fd-.5)+.13+t('bbal')*.012,.45,.8);S.fade=[1,.7,.45,.25][p('brakes')];
  S.rollF=clamp(.56+(car.fd-.5)*.3+t('bar')*.025,.35,.78);S.lsd=clamp(.35+(S.drv==='fwd'?-.1:0)+t('diff')*.06,0,.9);S.cam=t('camber');
  S.R=car.R||.33;S.shift=[car.sh||.34,.25,.16,.08][p('trans')];if(p('trans')===0)S.shift=car.sh||.34;
  const n=Math.max(car.g,[0,0,6,car.cls==='D'?6:7][p('trans')]||0),top=car.top*(1+.55*((S.kw/car.kw)**(1/3)-1))*(1-t('gear')*.035)/3.6*1.05,lo=Math.min((car.g1||58)/3.6,top*.5);
  S.G=[];if(car.ev){S.G=[S.red*Math.PI/30*S.R/(top*1.02)]}else for(let i=0;i<n;i++){const f=i/(n-1),v=lo*Math.pow(top/lo,Math.pow(f,.86));S.G.push(S.red*Math.PI/30*S.R/v)}
  S.Ie=car.ev?.05:.12+S.kw*.0004;S.Iw=1.1;S.Iz=S.m*(S.wb*S.wb*.21+.35);S.len=car.len;S.wid=car.wid;S.lock=.52;
  return S;
}
export const torqueAt=(S,rpm)=>{const x=rpm/S.red;if(S.ev)return S.tq*Math.min(1,.42/Math.max(.01,x));if(x>1.015)return 0;return S.tq*(x<.62?lerp(.6,1,smooth(.06,.58,x)):lerp(1,.86,(x-.62)/.4))};

/* Best possible speed all the way round for a given car: used by the drivers, the driving line and the car ratings */
export function speedProfile(T,S,o={}){
  const {n,LK,LD,KV,S:SL,BK,O}=T,V=new Float64Array(n),grip=o.grip||1,wet=o.wet||0,rho=1.2,vmax=S.G.at(-1)?S.red*Math.PI/30*S.R/S.G.at(-1):100;
  const mu=i=>{let s=SURF[T.NM[T.base[i]]].mu;if(T.base[i]===0)s*=1-.24*wet;return S.mu*s*grip};
  for(let i=0;i<n;i++){const k=Math.abs(LK[i]),m=mu(i),bank=BK[i]*Math.sign(-LK[i]);let v=vmax;for(let q=0;q<4;q++){const g=G+Math.min(0,KV[i])*v*v*.8,F=m*(Math.max(3,g)+.5*rho*S.cla*v*v/S.m)+G*Math.max(-.1,bank);v=Math.min(vmax,Math.sqrt(F*.965/Math.max(k,1e-4)))}V[i]=v}
  const pow=v=>S.kw*1000*.86/Math.max(v,6),dr=S.drv==='awd'?1:S.drv==='fwd'?S.fd*.86:Math.min(.8,(1-S.fd)*1.2);
  for(let r=0;r<2;r++)for(let i=0;i<n;i++){const j=(i+1)%n,v=V[i],N=G+.5*rho*S.cla*v*v/S.m,m=mu(i),lat=Math.min(1,v*v*Math.abs(LK[i])/(m*N)),tr=m*N*dr*Math.sqrt(1-lat*lat*.92);const a=Math.min(tr,pow(v)/S.m)-.5*rho*S.cda*v*v/S.m-.13-G*SL[i];V[j]=Math.min(V[j],Math.sqrt(Math.max(9,v*v+2*a*LD[i])))}
  for(let r=0;r<2;r++)for(let i=n-1;i>=0;i--){const j=(i+1)%n,v=V[j],N=G+.5*rho*S.cla*v*v/S.m,m=mu(i),lat=Math.min(1,v*v*Math.abs(LK[i])/(m*N)),a=m*N*(o.brake||.86)*Math.min(1,S.brk+.08)*Math.sqrt(1-lat*lat*.9)+.5*rho*S.cda*v*v/S.m+G*SL[i];V[i]=Math.min(V[i],Math.sqrt(v*v+2*Math.max(1,a)*LD[i]))}
  let t=0;for(let i=0;i<n;i++)t+=LD[i]/Math.max(3,(V[i]+V[(i+1)%n])/2);V.time=t;return V;
}

export function newCar(S,o={}){return{S,x:0,z:0,y:0,h:0,vx:0,vy:0,r:0,w:[0,0,0,0],sy:[0,0,0,0],Fz:[0,0,0,0],rho:[0,0,0,0],sf:['road','road','road','road'],temp:[70,70,70,70],wear:0,fz:[0,0,0,0],
  rpm:S.idle||0,gear:1,shT:0,boost:0,ax:0,ay:0,roll:0,pitch:0,heave:0,loc:{i:-1},clt:0,in:{steer:0,gas:0,brake:0,hb:0,clutch:0},as:{abs:1,tc:1,stab:.6,auto:true},bt:200,dmg:0,ffb:0,rat:0,wd:0,hold:0,cut:0,slide:0,spin:0,lockd:0,grind:0,steer:0,mz:0,absOn:0,hit:0,...o}}

const loc={},FX=[1,1,0,0];
export function placeCar(c,T,s,lat,v=0){const i=((Math.round(s/T.ds)%T.n)+T.n)%T.n;c.h=T.H[i];c.x=T.X[i]-Math.sin(c.h)*lat;c.z=T.Z[i]+Math.cos(c.h)*lat;c.vx=v;c.vy=c.r=0;c.loc.i=i;for(let k=0;k<4;k++)c.w[k]=v/c.S.R;c.sy.fill(0);locate(T,c.x,c.z,i,c.loc);c.y=c.loc.y+c.loc.bank*c.loc.lat;c.ax=c.ay=0}

export function requestGear(c,g){const S=c.S;if(g>S.G.length||g<-1)return false;if(g===c.gear)return true;if(g===-1&&c.vx>2)return false;
  const v=Math.abs(c.vx),rp=g>0?v/S.R*S.G[g-1]*30/Math.PI:0;if(g>0&&g<c.gear&&rp>S.red*1.09)return false;           // would over-rev
  if(c.gear>0&&g>0&&S.shift>.02)c.shT=S.shift*(g<c.gear?.8:1);c.up=g>c.gear;c.gear=g;return true}
/* H-pattern lever: needs the clutch, or matched revs */
export function leverGear(c,g){if(g===0){c.gear=0;c.want=null;return 'ok'}const S=c.S;if(g>S.G.length)return 'none';const rp=g>0?Math.abs(c.vx)/S.R*S.G[g-1]*30/Math.PI:0;
  if(c.in.clutch>.6||Math.abs(rp-c.rpm)<S.red*.07){if(g===-1&&c.vx>2)return 'fast';c.gear=g;c.want=null;c.shT=0;return 'ok'}c.want=g;c.grind=.35;return 'grind'}

export function stepCar(c,T,env,dt){
  const S=c.S,I=c.in,as=c.as,v=Math.hypot(c.vx,c.vy);
  locate(T,c.x,c.z,c.loc.i,c.loc);const L=c.loc,rel=wrapA(c.h-L.h),cr=Math.cos(rel),sr=Math.sin(rel);
  /* gearbox */
  if(c.shT>0)c.shT-=dt;c.hold-=dt;c.grind=Math.max(0,c.grind-dt);
  if(c.want!=null&&I.clutch>.6)leverGear(c,c.want);
  if(as.auto&&c.shT<=0&&!S.ev){
    if(c.gear===0)c.gear=1;
    if(c.gear>0){const ref=Math.max(1,Math.abs(c.vx))/S.R*30/Math.PI,rp=ref*S.G[c.gear-1],wrp=c.wd*S.G[c.gear-1]*30/Math.PI;
      if(c.gear<S.G.length&&(rp>S.red*(I.gas>.75?.975:.72)&&c.spin<.6||wrp>S.red*.94&&c.vx>4&&rp*S.G[c.gear]/S.G[c.gear-1]>S.red*.38)){requestGear(c,c.gear+1);c.hold=1.5}
      else if(c.gear>1&&(c.hold<=0||I.brake>.2)&&(c.spin<.6||rp<S.red*.28)&&wrp<S.red*.8){const dn=ref*S.G[c.gear-2];if(dn<S.red*(I.brake>.2?.86:I.gas>.9?.74:.5))requestGear(c,c.gear-1)}}}
  if(S.ev&&c.gear!==-1)c.gear=1;
  const wr=c.gear>0?S.G[c.gear-1]:c.gear<0?-S.G[0]*1.05:0;
  /* throttle and boost */
  let gas=I.gas;if(c.shT>0)gas=c.up?0:Math.max(gas,.35);
  if(as.tc&&c.spin>1.05)gas*=clamp(1-(c.spin-1.05)*(as.tc>1?3:1.8),.05,1);
  if(env.fuelOut)gas=0;
  c.boost+=((gas*smooth(.22,.5,c.rpm/S.red))-c.boost)*dt/Math.max(.05,S.lag*(gas>c.boost?1:.4));
  const D=S.drv,fS=D==='fwd'?1:D==='awd'?.42:0,wd=c.wd=fS*(c.w[0]+c.w[1])/2+(1-fS)*(c.w[2]+c.w[3])/2;
  let Te=torqueAt(S,Math.max(c.rpm,S.idle))*gas*(1-S.ts+S.ts*c.boost);if(S.ev){if(c.rpm>=S.red*1.01)Te=0}else{if(c.rpm>=S.red*1.006&&c.cut<=0)c.cut=.07;if(c.cut>0){c.cut-=dt;Te=0}}  // rev limiter: cuts, catches, cuts again
  const eb=(S.ev?.05:.13)*S.tq*(.35+.65*c.rpm/S.red)*(1-gas);
  /* clutch */
  const we=c.rpm*Math.PI/30,wt=wd*wr;let Tc=0,locked=false,Ieng=0;
  const ped=Math.max(I.clutch,c.shT>0?1:0),cap=wr===0?0:(1-smooth(.12,.72,ped))*S.tq*2.1;
  if(wr!==0&&cap>0){
    let auto=1;const La=S.idle*1.1+I.gas*.36*(S.red-S.idle);if((as.auto||as.aclt)&&Math.abs(wt)*30/Math.PI<La*.92)auto=clamp(.14+.95*gas,0,1)*clamp((c.rpm-S.idle*.8)/(La-S.idle*.8),0,1)**1.5;
    if(S.ev){locked=true}else{const df=we-wt,lim=cap*auto;if(Math.abs(df)<9&&auto>=1&&wt>S.idle*Math.PI/30*.7&&ped<.3){locked=true}else Tc=clamp(df*S.tq*.045,-lim,lim)}
  }
  if(locked){Ieng=S.Ie*wr*wr;Tc=Te-eb*Math.sign(wt||1);c.rpm=lerp(c.rpm,Math.max(0,wt)*30/Math.PI,Math.min(1,dt*60));if(wt<0&&!S.ev&&c.gear>0)c.rpm=S.idle}
  else{c.rpm+=(Te-eb-Tc)/S.Ie*dt*30/Math.PI;if(c.rpm<S.idle)c.rpm+=(S.idle-c.rpm)*Math.min(1,dt*25);c.rpm=clamp(c.rpm,0,S.red*1.03)}
  const Td=Tc*wr*.93;
  /* loads */
  const q=.6*v*v,mg=S.m*Math.max(2,G+c.vx*c.vx*(L.kv+Math.abs(L.k*L.bank)));
  const lon=S.m*c.ax*S.h/S.wb,lat=S.m*c.ay*S.h/S.tw,df=q*S.cla;
  const f=(mg*S.b/S.wb-lon)/2+df*S.aeroF/2,r=(mg*S.a/S.wb+lon)/2+df*(1-S.aeroF)/2,lf=lat*S.rollF,lr=lat*(1-S.rollF);
  const tgt=[f+lf,f-lf,r+lr,r-lr],kf=Math.min(1,dt/S.resp);
  /* steering */
  const st=c.steer=I.steer*S.lock*(c.lockK||1),cs=Math.cos(st),sn=Math.sin(st);
  let Fx=0,Fy=0,Mz=0,mzs=0,spin=0,lk=0,slide=0,rough=0;const brk=I.brake,muW=1-.24*env.wet;c.absOn=0;
  const X=[S.a,S.a,-S.b,-S.b],Y=[-S.tw/2,S.tw/2,-S.tw/2,S.tw/2],ht=Math.sign(c.h),share=[fS/2,fS/2,(1-fS)/2,(1-fS)/2];
  const dF=S.lsd*S.m*.055,dfr=clamp((c.w[0]-c.w[1])*dF*.8,-S.tq*2,S.tq*2),dre=clamp((c.w[2]-c.w[3])*dF,-S.tq*4,S.tq*4);
  for(let i=0;i<4;i++){
    c.Fz[i]+=(Math.max(0,tgt[i])-c.Fz[i])*kf;const Fz=c.Fz[i];
    const wl=L.lat+X[i]*sr+Y[i]*cr,sf=surfaceAt(T,L.i,wl),su=SURF[sf];c.sf[i]=sf;rough+=su.rough;
    let ux=c.vx-c.r*Y[i],uy=c.vy+c.r*X[i];if(i<2){const a=ux*cs+uy*sn;uy=-ux*sn+uy*cs;ux=a}
    const av=Math.abs(ux),vr=Math.max(av,2.6),loose=su.mu<.8,pk=S.pk*(loose?1.7:1)*(1+env.wet*.15),px=.105*(loose?1.8:1);
    c.sy[i]+=(clamp(Math.atan2(uy,Math.max(av,2.2)),-1.4,1.4)-c.sy[i])*Math.min(1,dt*(av+3)/.32);
    const sx=(c.w[i]*S.R-ux)/vr,nx=sx/px,ny=Math.tan(c.sy[i])/pk,rho=Math.hypot(nx,ny);c.rho[i]=rho;
    const tk=c.temp[i],tm=1-clamp(Math.abs(tk-88)-14,0,80)*.0021;
    const mu=S.mu*su.mu*(sf==='road'||sf==='curb'||sf==='walk'?muW:1)*tm*(1-.2*c.wear)*(1-.06*clamp(Fz/(S.m*G/4)-1,-1,2))*(1+(i<2?S.cam*.004:0)*(Math.abs(c.ay)>4?1:-1));
    const F=rho<1e-5?0:mf(rho)*mu*Fz/rho,fx=F*nx,fy=-F*ny;
    /* wheel spin */
    let Tb=brk*S.brk*S.m*G*S.R*1.02*(i<2?S.bias/2:(1-S.bias)/2)*2.0*(1-c.fadeV*S.fade||1);
    if(as.abs&&v>2.2&&nx<-1.02&&brk>.05){Tb*=clamp(1+(nx+1.02)*2.4,0,1);c.absOn=1}
    if(i>1&&I.hb)Tb+=S.m*G*S.R*.5*I.hb;
    const Ie=S.Iw+Ieng*share[i],drive=Td*share[i]+(i===0?-dfr:i===1?dfr:i===2?-dre:dre),kx=(rho<1?KT:.25)*mu*Fz/px/vr*S.R*S.R;
    let w=c.w[i]+dt*(drive-fx*S.R)/(Ie+dt*kx);const db=dt*(Tb+Fz*su.drag*S.R*.2)/(Ie+dt*kx);w=Math.abs(w)<=db?0:w-Math.sign(w)*db;c.w[i]=w;
    if(share[i]>0&&nx>spin)spin=nx;if(nx<-1.1&&v>3)lk=Math.max(lk,-nx);if(rho>1.02&&v>3)slide=Math.max(slide,Math.min(3,rho)*Fz/(S.m*2.5));
    const rx=fx-Math.sign(ux)*Math.min(1,av)*Fz*su.drag,ry=fy,bx=i<2?rx*cs-ry*sn:rx,by=i<2?rx*sn+ry*cs:ry;
    Fx+=bx;Fy+=by;Mz+=X[i]*by-Y[i]*bx;
    if(i<2){const tr=.046*Math.max(-.12,1-rho*1.02)*(rho<1?1:.6)+.0135;mzs+=-fy*tr+(i?-1:1)*fx*.006}
    const pw=F*rho*Math.hypot(sx*vr,uy)*.0026;c.temp[i]+=dt*(pw/18-(tk-(env.wet?45:70))*(.045+v*.0012));if(!c.noWear)c.wear=Math.min(1,c.wear+dt*pw*1.3e-6*S.wearK*(env.wearX||1));
  }
  c.spin=spin;c.lockd=lk;c.slide=slide;c.rough=rough/4;c.fadeV=clamp((c.fadeV||0)+dt*(brk*v*.0006-(c.fadeV||0)*.06),0,.35);
  /* body */
  const drag=.5*1.2*S.cda*(1-(c.draft||0)*.32)*v,gx=-G*L.sl,gy=-G*L.bank;
  Fx+=-drag*c.vx+S.m*(gx*cr+gy*sr);Fy+=-drag*c.vy+S.m*(-gx*sr+gy*cr);
  if(as.stab&&v>5&&!I.hb){const rr=clamp(c.vx*Math.tan(st)/(S.wb*(1+c.vx*c.vx*.0011)),-S.mu*G*1.05/v,S.mu*G*1.05/v),e=c.r-rr;if(Math.abs(e)>.06*0+.05)Mz-=clamp(e,-1.2,1.2)*S.Iz*as.stab*4.2}
  const axB=Fx/S.m,ayB=Fy/S.m;c.ax+=(axB-c.ax)*Math.min(1,dt*30);c.ay+=(ayB-c.ay)*Math.min(1,dt*30);
  c.vx+=(axB+c.r*c.vy)*dt;c.vy+=(ayB-c.r*c.vx)*dt;c.r+=Mz/S.Iz*dt;
  if(v<1.2&&I.gas<.04&&(brk>.05||as.auto)){const k=Math.exp(-dt*6);c.vx*=k;c.vy*=k;c.r*=k}
  c.r=clamp(c.r,-6,6);const ch=Math.cos(c.h),sh=Math.sin(c.h);c.x+=(ch*c.vx-sh*c.vy)*dt;c.z+=(sh*c.vx+ch*c.vy)*dt;c.h+=c.r*dt;
  /* walls */
  c.hit=Math.max(0,c.hit-dt*4);const ext=S.wid/2*Math.abs(cr)+S.len/2*Math.abs(sr),lim=T.wall-ext;
  if(Math.abs(L.lat)>lim){const sg=Math.sign(L.lat),pen=Math.abs(L.lat)-lim,nxw=Math.sin(L.h)*sg,nzw=-Math.cos(L.h)*sg;c.x+=nxw*pen;c.z+=nzw*pen;
    let wx=ch*c.vx-sh*c.vy,wz=sh*c.vx+ch*c.vy;const vn=wx*nxw+wz*nzw;if(vn<0){const J=-vn*1.22;wx+=nxw*J;wz+=nzw*J;const vt=wx*-nzw+wz*nxw,fr=clamp(-vn*.28,0,Math.abs(vt))*Math.sign(vt);wx-=-nzw*fr;wz-=nxw*fr;c.vx=ch*wx+sh*wz;c.vy=-sh*wx+ch*wz;
      const al=wrapA(c.h-L.h),want=Math.abs(al)<Math.PI/2?0:Math.PI*Math.sign(al);c.r+=clamp(wrapA(want-al)*Math.min(4,-vn)*.5,-2,2);if(-vn>.8){c.hit=Math.min(1.5,Math.max(c.hit,-vn/7));c.wallHit=(c.wallHit||0)+1;c.dmg=Math.min(1,c.dmg+Math.max(0,-vn-3)*.012);c.hitSide=sg}}}
  c.y=L.y+L.bank*L.lat;
  /* looks: body roll and dive */
  const kr=Math.min(1,dt*9);c.roll+=((-c.ay*.0075*S.roll)-c.roll)*kr;c.pitch+=((c.ax*.0055*S.roll)-c.pitch)*kr;
  /* steering torque for the wheel: 1 is roughly a strong pull */
  c.mz+=(mzs/(S.m*G*.5*.0165*1.25)-c.mz)*Math.min(1,dt*90);
}
/* Two cars touching */
export function collide(a,b){
  const dx=b.x-a.x,dz=b.z-a.z;if(dx*dx+dz*dz>36)return 0;let hit=0;
  for(const fa of[-1,0,1])for(const fb of[-1,0,1]){const ra=a.S.wid*.5,rb=b.S.wid*.5,la=(a.S.len/2-ra)*fa,lb=(b.S.len/2-rb)*fb;
    const ax=a.x+Math.cos(a.h)*la,az=a.z+Math.sin(a.h)*la,bx=b.x+Math.cos(b.h)*lb,bz=b.z+Math.sin(b.h)*lb;let nx=bx-ax,nz=bz-az;const d=Math.hypot(nx,nz)||1e-6,pen=ra+rb-d;if(pen<=0)continue;nx/=d;nz/=d;
    const tm=a.S.m+b.S.m,pa=b.S.m/tm,pb=a.S.m/tm;a.x-=nx*pen*pa*.5;a.z-=nz*pen*pa*.5;b.x+=nx*pen*pb*.5;b.z+=nz*pen*pb*.5;
    const W=c=>{const ch=Math.cos(c.h),sh=Math.sin(c.h);return[ch*c.vx-sh*c.vy,sh*c.vx+ch*c.vy]},va=W(a),vb=W(b),vn=(vb[0]-va[0])*nx+(vb[1]-va[1])*nz;if(vn>=0)continue;
    const J=-vn*1.15/(1/a.S.m+1/b.S.m);va[0]-=nx*J/a.S.m;va[1]-=nz*J/a.S.m;vb[0]+=nx*J/b.S.m;vb[1]+=nz*J/b.S.m;
    const set=(c,w,arm,s)=>{const ch=Math.cos(c.h),sh=Math.sin(c.h);c.vx=ch*w[0]+sh*w[1];c.vy=-sh*w[0]+ch*w[1];const tq=(ch*arm*nz-sh*arm*nx)*J*s;c.r=clamp(c.r+tq/c.S.Iz*.55,-2.5,2.5)};set(a,va,la,-1);set(b,vb,lb,1);
    hit=Math.max(hit,-vn);const p=Math.min(1.5,-vn/6);a.hit=Math.max(a.hit,p);b.hit=Math.max(b.hit,p);a.dmg=Math.min(1,a.dmg+Math.max(0,-vn-3)*.01);b.dmg=Math.min(1,b.dmg+Math.max(0,-vn-3)*.01)}
  return hit;
}
/* Snapshot for rewind */
const KEYS=['x','z','y','h','vx','vy','r','rpm','gear','boost','ax','ay','roll','pitch','wear','bt','dmg','s','lap','prog','t0','offT','drift'];
export const snap=c=>{const o={};for(const k of KEYS)o[k]=c[k];o.w=[...c.w];o.sy=[...c.sy];o.Fz=[...c.Fz];o.temp=[...c.temp];o.i=c.loc.i;return o};
export const restore=(c,o)=>{for(const k of KEYS)c[k]=o[k];c.w=[...o.w];c.sy=[...o.sy];c.Fz=[...o.Fz];c.temp=[...o.temp];c.loc.i=o.i;c.hit=0;c.mz=0};
