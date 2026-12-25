// Runs a race. Knows nothing about graphics, so it can be tested by itself.
import {makeTrack,clamp,lerp,wrapA,SURF} from './track.js';
import {newCar,placeCar,stepCar,collide,speedProfile,snap,restore,requestGear} from './phys.js';
import {think} from './driver.js';
const DT=1/240,wrapN=(d,n)=>d>n/2?d-n:d<-n/2?d+n:d;
export class Race{
  constructor(o){Object.assign(this,{type:'race',laps:3,env:{},assist:{},opps:[],ghost:null},o);
    this.T=makeTrack(o.track,o.layout);const T=this.T,E=this.env={wet:0,wearX:1,go:false,...o.env};if(o.type==='endure')E.wearX=3;this.shower=!!E.shower;if(this.shower)E.wet=0;
    this.t=0;this.go=0;this.count=o.type==='free'?0:3.6;this.state='grid';this.rewinds=this.assist.rewind||0;this.usedRewind=0;this.events=[];this.hist=[];this.acc=0;this.rt=0;this.drag=this.type==='drag';this.finishS=this.drag?402.3:0;
    this.cars=[];const N=this.opps.length,solo=!N;
    this.opps.forEach((p,i)=>{const c=newCar(p.S,{name:p.name,look:p.look,id:p.id,rival:p.rival,ai:{k:p.k,err:p.err},V:null});c.as={abs:1,tc:1,stab:.35,auto:true};this.cars.push(c)});
    const me=this.me=newCar(o.S,{name:'You',look:o.look,id:o.id,human:true,ai:{k:.93,err:0}});this.setAssist(this.assist);
    // you start fourth
    const slot=solo?0:this.drag?1:Math.min(N,3);this.cars.splice(slot,0,me);
    this.profile();
    this.cars.forEach((c,i)=>{const s=this.drag?82:-(10+i*7.5),lat=this.drag?(i?3.4:-3.4):solo?T.O[(T.n-3)%T.n]:(i%2?1:-1)*T.w*.42;placeCar(c,T,this.type==='free'||this.type==='time'?-60:s,lat);c.gear=1;c.lap=0;c.prog=this.type==='time'||this.type==='free'?-60:this.drag?0:s;c.lastI=c.loc.i;c.t0=0;c.best=0;c.laps=[];c.offT=0;c.clean=true;c.drift=0;c.combo=0;c.fin=0;c.x0=c.x;c.noWear=this.type!=='endure'});
    this.S0=82*1;this.ranks=[...this.cars];this.ghostRec=[];this.lapStartRec=0;
  }
  setAssist(a){this.assist=a;const c=this.me;c.as={abs:a.abs,tc:a.tc,stab:a.stab,auto:a.gear==='auto',aclt:a.gear!=='clutch'}}
  profile(){for(const c of this.cars)c.V=speedProfile(this.T,c.S,{wet:this.env.wet,brake:c.human?.78:.84});this.pw=this.env.wet}
  emit(k,v){this.events.push([k,v])}
  /* call as often as you like; it always runs in fixed steps */
  advance(sec,input){this.acc=Math.min(.12,this.acc+sec);let n=0;while(this.acc>=DT){this.step(input);this.acc-=DT;n++}return n}
  step(I){
    const T=this.T,E=this.env,me=this.me;this.rt+=DT;
    if(this.state==='grid'){const p=Math.ceil(this.count);this.count-=DT;if(Math.ceil(this.count)!==p&&this.count>-.01&&Math.ceil(this.count)<=3&&Math.ceil(this.count)>0)this.emit('beep',Math.ceil(this.count));if(this.count<=0){this.state='run';E.go=true;this.emit('go')}}
    else if(this.state==='run'||this.state==='done')this.t+=DT;
    if(this.shower){E.wet=clamp((this.t-25)/40,0,1);if(Math.abs(E.wet-this.pw)>.2)this.profile()}
    /* you */
    const A=this.assist,run=this.state!=='grid';
    if(run&&!me.fin){const ai=me.in,rec={steer:ai.steer,gas:0,brake:0,hb:0,clutch:0};
      let need=A.steerHelp||A.brakeHelp;if(need){const keep=me.in,g=me.gear,au=me.as.auto;me.in=this.rec||(this.rec=rec);me.ai.st=0;me.ai.rev=0;think(me,T,me.V,this.cars,DT,E);me.gear=g;me.as.auto=au;me.in=keep}
      let st=I.steer,gas=I.gas,br=I.brake;const fw=me.gear>=0&&me.vx>3;
      if(A.steerHelp&&fw)st=clamp(lerp(st,this.rec.steer,A.steerHelp*(gas>.05||br>.05?1:.6)),-1,1);
      if(A.brakeHelp&&fw&&me.vx>8){const i=(me.loc.i+Math.round((me.vx*.16+2)/T.ds))%T.n,vt=me.V[i]*.96;if(me.vx>vt+1){gas=0;br=Math.max(br,clamp((me.vx-vt)*.16,0,.95));this.helping=true}else{this.helping=false;if(me.vx>vt-1)gas=Math.min(gas,.55)}}
      if(A.damage){gas*=1-.35*me.dmg;st+=me.dmg*.05*(me.hitSide||1)}
      me.in.steer=clamp(st,-1,1);me.in.gas=gas;me.in.brake=br;me.in.hb=I.hb||0;me.in.clutch=I.clutch||0;
      if(I.gearReq){for(const g of I.gearReq){if(g==='up')requestGear(me,me.gear<0?0:me.gear+1)||0;else if(g==='down')requestGear(me,me.gear-1)}I.gearReq.length=0}
      if(me.as.auto){if(br>.3&&me.vx<.6&&me.gear>0&&gas<.05){me.holdR=(me.holdR||0)+DT;if(me.holdR>.35)me.revAuto=true}else me.holdR=0;if(me.revAuto){if(gas>.1&&me.vx>-1){me.revAuto=false;me.gear=1}else{me.gear=-1;me.in.gas=br;me.in.brake=gas}}}
    }else if(run&&me.fin)think(me,T,me.V.map?me.V:me.V,this.cars,DT,E);
    else{me.in.steer=I.steer;me.in.gas=I.gas;me.in.brake=1;me.in.clutch=1;if(I.gearReq)I.gearReq.length=0}
    if(me.revAuto){const a=me.as.auto;me.as.auto=false;stepCar(me,T,E,DT);me.as.auto=a}else stepCar(me,T,E,DT);
    for(const c of this.cars){if(c===me)continue;if(run)this.drag?this.dragAI(c):think(c,T,c.V,this.cars,DT,E);else{const q=c.rv||(c.rv=1+Math.random()*2);c.in.gas=this.count<1.1?.42:Math.sin(this.rt*q*2.6+q*9)>.55?.9:.05;c.in.brake=1;c.in.clutch=1}stepCar(c,T,E,DT)}
    /* touching and slipstream */
    const k=(this.frame=(this.frame||0)+1);
    if(run)for(let i=0;i<this.cars.length;i++)for(let j=i+1;j<this.cars.length;j++){const h=collide(this.cars[i],this.cars[j]);if(h>1.2&&(this.cars[i]===me||this.cars[j]===me)){if(h>2.5)me.clean=false;this.emit('bump',h)}}
    if(k%12===0)for(const c of this.cars){if(run&&!this.drag&&!c.human){const lost=Math.abs(c.vx)<3||Math.abs(wrapA(c.h-c.loc.h))>1.9;c.stuck=lost?(c.stuck||0)+DT*12:0;if(c.stuck>3.2)this.reset(c)}c.draft=0;if(c.vx>22)for(const o of this.cars){if(o===c)continue;const dx=o.x-c.x,dz=o.z-c.z,f=dx*Math.cos(c.h)+dz*Math.sin(c.h),l=-dx*Math.sin(c.h)+dz*Math.cos(c.h);if(f>3&&f<32&&Math.abs(l)<1.6)c.draft=Math.max(c.draft,1-f/34)}}
    if(run)for(const c of this.cars)this.follow(c);
    if(k%24===0){this.rank();if(this.state==='run'){this.hist.push({t:this.t,wet:E.wet,cars:this.cars.map(snap),rec:this.ghostRec.length});if(this.hist.length>150)this.hist.shift()}}
    if(k%24===0&&run&&me.lap>0&&!me.fin)this.ghostRec.push(Math.round(me.x*20)/20,Math.round(me.z*20)/20,Math.round(me.h*100)/100);
  }
  /* put a stuck car back on the road, pointing the right way */
  reset(c){const T=this.T,s=(c.loc.i+2)*T.ds,p=c.prog,li=c.lastI;placeCar(c,T,s,T.O[(c.loc.i+2)%T.n],c.human?6:9);c.lastI=c.loc.i;c.prog=p+Math.max(0,wrapN(c.loc.i-li,T.n))*T.ds;c.gear=1;c.revAuto=false;c.stuck=0;if(c.human)c.clean=false}
  dragAI(c){c.in.steer=clamp(-(wrapA(c.h-c.loc.h))*2-(c.loc.lat-(c.lane??(c.lane=c.loc.lat)))*.08,-1,1);c.react=(c.react||.12+Math.random()*.3*(1.2-c.ai.k)*4);c.in.gas=this.t>c.react?c.ai.k*1.02:0;c.in.brake=c.prog>430?.6:0;if(c.prog>430)c.in.gas=0;c.in.clutch=0}
  follow(c){
    const T=this.T,i=c.loc.i;let d=i-c.lastI;if(d>T.n/2)d-=T.n;if(d<-T.n/2)d+=T.n;c.lastI=i;c.prog+=d*T.ds;c.gone=false;
    const off=c.sf.every(s=>s!=='road'&&s!=='curb'&&s!==T.NM[T.base[i]]),edge=Math.abs(c.loc.lat)>T.w+1.6;
    if(c===this.me){if(off&&edge){c.offT+=DT;if(c.offT>.6&&c.clean){c.clean=false;this.emit('dirty')}}else c.offT=0;if(c.wallHit>(c.wh0||0)){c.wh0=c.wallHit;c.clean=false}
      const h=wrapA(c.h-T.H[i]);c.wrong=Math.abs(h)>2&&c.vx>4;if(this.type==='drift')this.score(c)}
    if(this.drag){if(!c.fin&&c.prog>=this.finishS){c.fin=this.t;c.trap=c.vx;if(c===this.me)this.end()}return}
    const lap=Math.floor(c.prog/T.L)+1;
    if(lap>c.lap){if(c.lap>0&&!c.fin){const tm=this.t-c.t0;c.laps.push(tm);if(!c.best||tm<c.best)c.best=tm;if(c===this.me)this.lapDone(tm)}c.lap=lap;c.t0=this.t;
      if(lap>this.laps&&!c.fin&&this.type!=='free'){c.fin=this.t;if(c===this.me)this.end()}
      else if(c===this.me){this.ghostRec=[];if(lap===this.laps&&this.laps>1)this.emit('final')}}
  }
  lapDone(tm){this.lastRec=this.ghostRec.slice();this.emit('lap',tm)}
  score(c){const v=Math.hypot(c.vx,c.vy),a=Math.abs(Math.atan2(c.vy,Math.max(1,c.vx))),on=Math.abs(c.loc.lat)<this.T.w+.6;
    if(on&&a>.16&&v>9&&c.vx>3){c.dt=(c.dt||0)+DT;c.combo+=DT*v*Math.min(a,1)*(2.2+Math.min(3,c.dt*.5));c.idle=0}
    else{c.idle=(c.idle||0)+DT;if(!on||c.hit>.3){if(c.combo>60)this.emit('driftlost');c.combo=0;c.dt=0}else if(c.idle>.9&&c.combo>0){if(c.combo>30)this.emit('drift',Math.round(c.combo));c.drift+=c.combo;c.combo=0;c.dt=0}}}
  rank(){this.ranks=[...this.cars].sort((a,b)=>(a.fin&&b.fin)?a.fin-b.fin:a.fin?-1:b.fin?1:b.prog-a.prog);this.me.pos=this.ranks.indexOf(this.me)+1}
  end(){this.rank();this.me.drift+=this.me.combo;this.me.combo=0;this.state='done';this.emit('finish')}
  /* go back about 4 seconds */
  rewind(){if(this.rewinds<=0||this.hist.length<12||this.state!=='run')return null;this.rewinds-=this.rewinds>9?0:1;this.usedRewind++;const n=Math.min(40,this.hist.length-1),fr=this.hist.slice(-n).reverse(),h=this.hist[this.hist.length-1-n];this.hist.length-=n;const lp=this.me.laps.length;
    return{frames:fr.map(f=>f.cars),apply:()=>{this.t=h.t;this.env.wet=h.wet;this.cars.forEach((c,i)=>{restore(c,h.cars[i]);while(c.laps.length>Math.max(0,c.lap-1))c.laps.pop();c.best=c.laps.length?Math.min(...c.laps):0;c.lastI=c.loc.i;c.gone=false;c.in.brake=0});this.ghostRec.length=Math.min(this.ghostRec.length,h.rec);this.acc=0}}}
  gap(){const r=this.ranks,i=r.indexOf(this.me),f=r[i-1],b=r[i+1],g=(a,c)=>Math.abs(a.prog-c.prog)/Math.max(8,c.vx);return{f:f&&!f.fin?g(f,this.me):0,b:b?g(this.me,b):0,fn:f&&f.name,bn:b&&b.name}}
}
