// Engines run live in engine.js, one combustion at a time, and are played through recorded exhausts (see snd/LICENSE.txt).
// Everything else is made in code. The simple engine loop below is only used if the browser has no audio worklet.
import {clamp} from './track.js';
import {voiceOf,LEVEL} from './voices.js';
let AC=null,out,ebus,nb,vol=.8,evol=1,live=false,settled=false,ready=null,want=null;const IR={};export const snd={on:true};
export function unlock(){if(AC){if(AC.state==='suspended')AC.resume();return}try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return}out=AC.createGain();out.gain.value=vol;const c=AC.createDynamicsCompressor();c.threshold.value=-7;c.knee.value=4;c.ratio.value=12;c.attack.value=.002;c.release.value=.09;out.connect(c);c.connect(AC.destination);ebus=AC.createGain();ebus.gain.value=evol;ebus.connect(out);prep();nb=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
for(const e of['pointerdown','keydown'])addEventListener(e,unlock);
export const setVol=v=>{vol=v;if(out)out.gain.setTargetAtTime(v,AC.currentTime,.05)};
export const setEngineVol=v=>{evol=v;if(ebus)ebus.gain.setTargetAtTime(v,AC.currentTime,.05)};
let popFn=()=>{};export const onPop=f=>popFn=f;
function prep(){if(!AC.audioWorklet){ready=Promise.resolve();settled=true;return}
  const load=n=>fetch(new URL('./snd/'+n+'.wav',import.meta.url)).then(r=>r.arrayBuffer()).then(b=>AC.decodeAudioData(b)).then(b=>{const d=b.getChannelData(0);let e=0;for(const v of d)e+=v*v;e=1/Math.sqrt(e);IR[n]=d.map(v=>v*e)});
  ready=Promise.all([AC.audioWorklet.addModule(new URL('./engine.js?v=2',import.meta.url)),...['deep','body','open','smooth'].map(load)]).then(()=>{live=settled=true;if(want){const w=want;want=null;startCars(...w)}}).catch(e=>{console.warn('Live engine sound is off:',e.message);settled=true;if(want){const w=want;want=null;startCars(...w)}})}
let curve=null;
/* one car: engine -> its exhaust -> snarl -> the listener */
function liveEngine(S,tag){const v=voiceOf(S),mix=v.mix;let len=1;for(const k in mix)if(IR[k])len=Math.max(len,IR[k].length);const ib=AC.createBuffer(1,len,AC.sampleRate),d=ib.getChannelData(0);d[0]=mix.dry;for(const k in mix)if(IR[k]){const q=IR[k],g=mix[k];for(let i=0;i<q.length;i++)d[i]+=q[i]*g}
  const n=new AudioWorkletNode(AC,'crowley-engine',{numberOfInputs:0,numberOfOutputs:2,outputChannelCount:[1,1],processorOptions:v}),cv=new ConvolverNode(AC,{buffer:ib,disableNormalization:true}),pre=AC.createGain(),hp=AC.createBiquadFilter(),sh=AC.createWaveShaper(),f=AC.createBiquadFilter(),lo=AC.createBiquadFilter(),g=AC.createGain(),ig=AC.createGain();
  if(!curve){curve=new Float32Array(2049);for(let i=0;i<2049;i++){const x=(i-1024)/1024*4;curve[i]=Math.tanh(x*1.15)*.92}}
  const lv=LEVEL[v.key]||.12;pre.gain.value=lv/4;hp.type='highpass';hp.frequency.value=28;sh.curve=curve;f.type='lowpass';f.frequency.value=15000;f.Q.value=.3;lo.type='lowshelf';lo.frequency.value=170;lo.gain.value=0;g.gain.value=0;ig.gain.value=0;
  n.connect(cv,0);cv.connect(hp);hp.connect(pre);pre.connect(sh);sh.connect(lo);lo.connect(f);f.connect(g);g.connect(ebus);n.connect(ig,1);ig.connect(ebus);
  n.port.onmessage=m=>{for(let i=0;i<m.data.length;i+=2)popFn(tag(),m.data[i],m.data[i+1])};let gear=0,sent={};
  return{live:1,g,f,lo,ig,v,lv,S,send(c){const cut=c.cut>0?1:0,up=c.gear>gear&&gear>0;gear=c.gear;const gas=c.shT>0?(c.up?0:.45):c.in.gas,ratio=c.gear>0&&S.G?S.G[c.gear-1]:0;n.port.postMessage({rpm:c.rpm*(c.dop||1),gas,cut,shift:up?1:0,whine:v.race?(c.wd||0)*3.4*(c.dop||1)+(c.gear>0?ratio*2:0):0})},
    stop(){g.gain.setTargetAtTime(0,AC.currentTime,.02);ig.gain.setTargetAtTime(0,AC.currentTime,.02);setTimeout(()=>{n.port.postMessage('stop');n.disconnect();cv.disconnect();g.disconnect();ig.disconnect()},150)}}}
const REF=3000;
function engineBuf(cyl,seed=1){const sr=AC.sampleRate,cyc=120/REF,rep=6,n=Math.round(cyc*rep*sr),b=AC.createBuffer(1,n,sr),d=b.getChannelData(0);let r=seed*9301;const rn=()=>{r=(r*1664525+1013904223)>>>0;return r/4294967296};
  const amp=[],off=[];for(let c=0;c<cyl;c++){amp.push(.75+rn()*.5);off.push((cyl===8?[0,.012,-.02,.01,.016,-.012,.02,-.008][c]:cyl===4?[0,.004,-.004,.003][c]||0:0)+(rn()-.5)*.006)}
  const f1=cyl>=10?520:cyl===8?150:cyl===6?260:210,f2=f1*2.7;for(let k=0;k<rep;k++)for(let c=0;c<cyl;c++){const t0=(k+c/cyl+off[c])*cyc,a=amp[c]*(.92+rn()*.16),s0=Math.round(t0*sr),L=Math.round(sr*.022);for(let i=0;i<L;i++){const t=i/sr,e=Math.exp(-t*190),v=a*(e*Math.sin(6.283*f1*t+.6)+.55*Math.exp(-t*330)*Math.sin(6.283*f2*t)+.35*Math.exp(-t*900)*(rn()*2-1));d[((s0+i)%n+n)%n]+=v}}
  let m=0;for(let i=0;i<n;i++)m=Math.max(m,Math.abs(d[i]));for(let i=0;i<n;i++)d[i]=Math.tanh(d[i]/m*1.8)*.7;return b}
const bufs={};const loop=(b,dest)=>{const s=AC.createBufferSource();s.buffer=b;s.loop=true;const f=AC.createBiquadFilter(),g=AC.createGain();f.type='lowpass';g.gain.value=0;s.connect(f);f.connect(g);g.connect(dest);s.start(0,Math.random());return{s,f,g}};
let me=null,ot=[],fx=null;
export function startCars(S,others){stopCars();shopStop();if(!AC)return;if(!settled&&AC.audioWorklet){want=[S,others];return}
  const mk=(c,own,tag)=>{if(c.ev){const o=AC.createOscillator(),o2=AC.createOscillator(),f=AC.createBiquadFilter(),g=AC.createGain();o.type='sawtooth';o2.type='sine';f.type='lowpass';f.frequency.value=2600;g.gain.value=0;o.connect(f);o2.connect(f);f.connect(g);g.connect(out);o.start();o2.start();return{ev:1,o,o2,f,g,stop(){o.stop();o2.stop()}}}
    if(live)return liveEngine(c,tag);
    const k=c.cyl;bufs[k]||(bufs[k]=engineBuf(k,k));const e=loop(bufs[k],out);e.stop=()=>e.s.stop();return e};
  me=mk(S,1,()=>0);me.S=S;me.tu=loop(nb,out);me.tu.f.type='bandpass';me.tu.f.Q.value=14;ot=others.slice(0,3).map(o=>({c:null,e:null}));ot.forEach(o=>o.mk=mk);
  fx={};for(const[k,t,q]of[['skid','bandpass',5],['wind','lowpass',.3],['rough','lowpass',.8],['rain','highpass',.3],['road','lowpass',.5]]){const l=loop(nb,out);l.f.type=t;l.f.Q.value=q;fx[k]=l}}
export function stopCars(){want=null;try{me&&(me.stop(),me.tu.s.stop());ot.forEach(o=>o.e&&o.e.stop());fx&&Object.values(fx).forEach(l=>l.s.stop())}catch(e){}me=null;ot=[];fx=null}
const setE=(e,c,S,v,inside,cam)=>{const T=AC.currentTime,r=c.rpm/S.red,load=c.in.gas;
  if(e.live){e.send(c);const own=cam!=null,open=S.id==='loon',k=!own?1:cam==='cockpit'?(open?.88:.74):cam==='hood'?.8:1;e.g.gain.setTargetAtTime(v*e.v.vol*k,T,.03);e.ig.gain.setTargetAtTime(v*e.v.im*e.lv*(!own?.25:cam==='cockpit'?1.5:cam==='hood'?1.7:.7),T,.03);
    e.f.frequency.setTargetAtTime(!own?clamp(15000/(1+(c.far||0)*.035),900,15000):cam==='cockpit'&&!open?3800+2600*load:cam==='hood'?9000:15000,T,.05);e.lo.gain.setTargetAtTime(own&&cam==='cockpit'?3.5:1.5,T,.1);return}if(e.ev){const f=90+c.rpm*.075;e.o.frequency.setTargetAtTime(f,T,.03);e.o2.frequency.setTargetAtTime(f*2.02,T,.03);e.g.gain.setTargetAtTime(v*(.05+.11*load),T,.05);return}
  e.s.playbackRate.setTargetAtTime(Math.max(.2,c.rpm/REF),T,.018);e.f.frequency.setTargetAtTime((inside?700:1200)+r*(inside?2600:4200)*(.35+.65*load),T,.04);e.g.gain.setTargetAtTime(v*(.2+.26*load+.18*r),T,.03)};
export function tickCars(c,S,others,o){if(!AC||!me)return;const T=AC.currentTime,v=Math.hypot(c.vx,c.vy),mute=o.mute?0:1;setE(me,c,S,(me.live?.84:.62)*mute,o.inside,o.cam);
  me.tu.f.frequency.setTargetAtTime(1500+c.boost*5200,T,.06);me.tu.g.gain.setTargetAtTime(mute*S.ts*c.boost*.28,T,.05);if(S.ts>.15&&c.boost>.6)me.hi=1;if(me.hi&&c.in.gas<.1&&S.ts>.15){me.hi=0;hiss()}
  const L=others.map(k=>[k,Math.hypot(k.x-c.x,k.z-c.z)]).sort((a,b)=>a[1]-b[1]);ot.forEach((x,i)=>{const n=L[i];if(!n){x.e&&x.e.g.gain.setTargetAtTime(0,T,.1);return}x.car=n[0];const nk=live?n[0].S.id+(n[0].S.swap||0):n[0].S.cyl+''+!!n[0].S.ev;if(x.key!==nk){if(x.e){const old=x.e;old.g.gain.setTargetAtTime(0,T,.04);setTimeout(()=>{try{old.stop()}catch(e){}},250)}x.car=n[0];x.e=x.mk(n[0].S,0,()=>x.car);x.key=nk}
    {const k=n[0],dx=(k.x-c.x)/(n[1]||1),dz=(k.z-c.z)/(n[1]||1),V=q=>[Math.cos(q.h)*q.vx-Math.sin(q.h)*q.vy,Math.sin(q.h)*q.vx+Math.cos(q.h)*q.vy],a=V(k),b=V(c);k.dop=clamp(343/(343+(a[0]-b[0])*dx+(a[1]-b[1])*dz),.7,1.4);k.far=n[1]}setE(x.e,n[0],n[0].S,mute*.75/(1+n[1]*n[1]*.012)*(o.inside?.7:1),false)});
  const loose=c.rough>.2,sl=Math.max(0,...c.rho.map((r,i)=>(r-.82)*c.Fz[i]/(S.m*2.45)));fx.skid.f.frequency.setTargetAtTime(760+Math.min(sl,1)*300+v*6,T,.05);fx.skid.g.gain.setTargetAtTime(mute*(v>3&&!loose?clamp(sl*1.5,0,.75)*(1-o.wet*.7):0),T,.04);
  fx.wind.f.frequency.setTargetAtTime(220+v*13,T,.1);fx.wind.g.gain.setTargetAtTime(mute*clamp((v-12)/75,0,1)*.42,T,.1);const cb=c.sf.some(s=>s==='curb');fx.rough.f.frequency.setTargetAtTime(cb?150+v*3:420,T,.03);fx.rough.g.gain.setTargetAtTime(mute*(cb&&v>4?.65*(.6+.4*Math.sin(T*v*3)):clamp(c.rough*v/22,0,.6)),T,.02);
  fx.rain.f.frequency.value=2400;fx.rain.g.gain.setTargetAtTime(mute*o.wet*.09,T,.3);fx.road.f.frequency.setTargetAtTime(160+v*4,T,.1);fx.road.g.gain.setTargetAtTime(mute*clamp(v/60,0,1)*.2,T,.1)}
function burst(f0,f1,t,v,type='lowpass',q=1){if(!AC||!snd.on)return;const n=AC.currentTime,s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();s.buffer=nb;f.type=type;f.Q.value=q;f.frequency.setValueAtTime(f0,n);f.frequency.exponentialRampToValueAtTime(f1,n+t);g.gain.setValueAtTime(v,n);g.gain.exponentialRampToValueAtTime(.001,n+t);s.connect(f);f.connect(g);g.connect(out);s.start(n,Math.random());s.stop(n+t+.02)}
export function tone(f0,f1,t,v=.15,type='sine',at=0){if(!AC)return;const n=AC.currentTime+at,o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f0,n);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),n+t);g.gain.setValueAtTime(.0001,n);g.gain.exponentialRampToValueAtTime(v,n+.008);g.gain.exponentialRampToValueAtTime(.001,n+t);o.connect(g);g.connect(out);o.start(n);o.stop(n+t+.03)}
const hiss=()=>burst(5200,1400,.32,.2,'bandpass',2);
export const sfx={shift:()=>burst(900,200,.07,.28),grind:()=>{burst(1900,1500,.3,.34,'bandpass',7);tone(190,150,.28,.1,'sawtooth')},hit:v=>{burst(700,90,.32,clamp(v*.14,.12,.75));tone(95,40,.22,clamp(v*.08,.08,.5))},beep:()=>tone(520,520,.18,.24,'square'),go:()=>tone(1040,1040,.55,.24,'square'),nav:()=>tone(760,700,.045,.05,'triangle'),ok:()=>{tone(520,780,.09,.09,'triangle')},no:()=>tone(200,140,.16,.12,'square'),cash:()=>[880,1175,1480].forEach((f,i)=>tone(f,f,.13,.11,'triangle',i*.07)),win:()=>[523,659,784,1047,784,1047].forEach((f,i)=>tone(f,f,.24,.14,'triangle',i*.12)),lap:()=>{tone(880,880,.1,.12,'triangle');tone(1320,1320,.16,.12,'triangle',.1)},rewind:()=>{burst(300,4200,.7,.24,'bandpass',4)},horn:()=>{tone(392,392,.4,.12,'sawtooth');tone(494,494,.4,.12,'sawtooth')},wrench:()=>{for(let i=0;i<5;i++)setTimeout(()=>burst(3200,1800,.04,.2,'bandpass',6),i*70)}};

/* ---------- revving in the garage ---------- */
let shop=null;const SCRIPT=t=>t<.9?0:t<1.12?1:t<1.95?0:t<2.2?1:t<3.1?0:t<5.1?1:t<8.6?0:-1;
export function shopStop(){if(shop){try{shop.e.stop()}catch(e){}shop=null}}
export const revDemo=S=>{unlock();ready&&ready.then(()=>{shopStart(S);if(shop){shop.t=0;shop.demo=true}})};
function shopStart(S){if(!live||S.ev)return;if(shop&&shop.S.id===S.id&&shop.S.eng===S.eng&&shop.S.swap===S.swap){shop.quiet=0;return}shopStop();shop={S,e:liveEngine(S,()=>'shop'),t:0,quiet:0,demo:false,c:{rpm:S.red*.05,gear:0,cut:0,shT:0,in:{gas:0}}}}
export function shopTick(S,dt,pedal){if(!live||!S)return;if(pedal>.06&&!S.ev&&!shop)shopStart(S);if(!shop)return;if(shop.S!==S&&shop.S.id!==S.id){shopStop();return}
  const c=shop.c,R=shop.S.red,idle=Math.max(750,R*.13);let g=pedal>.06?pedal:0;if(pedal>.06)shop.demo=false;if(shop.demo){shop.t+=dt;g=SCRIPT(shop.t);if(g<0){shop.demo=false;g=0}}
  shop.quiet=g>.05||shop.demo?0:shop.quiet+dt;if(shop.quiet>5){shopStop();return}
  for(let i=0;i<8;i++){const h=dt/8;if(c.cut>0)c.cut-=h;c.rpm+=h*R*(c.cut>0?-.7:g*(.6+.4*Math.min(1,c.rpm/R*1.8))*2.6-(.10+.62*c.rpm/R)*(1-g*.8));if(c.rpm<idle)c.rpm+=(idle-c.rpm)*Math.min(1,h*14);if(c.rpm>=R){c.rpm=R*.997;if(c.cut<=0)c.cut=.07}}
  c.in.gas=g;setE(shop.e,c,shop.S,.8*Math.min(1,(5-shop.quiet)),false,'chase')}
export const shopRpm=()=>shop?shop.c.rpm/shop.S.red:0;
export const _io=()=>({AC,out,live,me});
