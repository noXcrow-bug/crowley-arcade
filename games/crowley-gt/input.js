// Keyboard, gamepad, wheel, pedals and shifter.
import {clamp,lerp} from './track.js';
import {ffb} from './ffb.js';
const jget=(k,d=null)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
export const K={};let kst=0,kg=0,kb=0;
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'&&e.target.type!=='range')return;if(!K[e.code])tap(e.code);K[e.code]=true;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)&&!(e.target.type==='range'))e.preventDefault()});
addEventListener('keyup',e=>{K[e.code]=false});addEventListener('blur',()=>{for(const k in K)K[k]=false});
const taps=[];const tap=c=>taps.push(c);
export const isWheel=g=>/wheel|g920|g923|g29|g27|driving force|c262|c24f|c26e/i.test(g.id)||g.mapping!=='standard';
export const padList=()=>{try{return[...navigator.getGamepads()].filter(g=>g&&g.connected!==false&&g.axes.length)}catch(e){return[]}};
const awake={};
export function unit(g,m){if(!m)return 0;if(m.b!=null){const b=g.buttons[m.b];return b?Math.max(b.value||0,b.pressed?1:0):0}
  const v=g.axes[m.a]||0,k=g.index+':'+m.a;if(v!==0)awake[k]=1;if(!awake[k])return 0;const t=(v-m.r)/(m.f-m.r);return t<.04?0:Math.min(1,(t-.04)/.9)}
export let WH=jget('ca.wheel.gt'),src=WH?'gt':'';
const BD={eng:{b:0},act:{b:1},view:{b:2},horn:{b:3},sigR:{b:4},sigL:{b:5},menu:{b:6}};
if(!WH){const t=jget('ca.wheel.truck');if(t&&t.steer){WH=t;src='truck'}else{const n=jget('ca.wheel');if(n&&n.steer){WH={...BD,steer:n.steer,gas:n.gas,brake:n.brake,clutch:n.slide&&n.slide.a!=null?n.slide:null};src='nitro'}}}
export const wheelSource=()=>src;
const hat=g=>{const v=g.axes.length>9?g.axes[9]:9;if(!(v>=-1.05&&v<=1.05)||v===0)return{};const i=Math.round((v+1)*3.5);return{up:i===0||i===1||i===7,right:i>=1&&i<=3,down:i>=3&&i<=5,left:i>=5&&i<=7}};
export const dev={wheel:null,pad:null,angle:0,gate:'N',raw:0};
let prev={},gprev='N',gT=0,idle=0;
export const opt={turn:540};
/* Read everything once per tick. out: steer gas brake clutch hb, and one-shot presses in out.hit */
export function poll(dt,car,o){
  const L=padList(),w=L.find(isWheel)||null,p=L.find(g=>!isWheel(g))||null;dev.wheel=w;dev.pad=p;const now={},out={steer:0,gas:0,brake:0,clutch:0,hb:0,hit:{},gearReq:o.gearReq||[],lever:null};
  /* keyboard: ramps so taps are gentle */
  const v=car?Math.abs(car.vx):0,kd=(K.KeyD||K.ArrowRight?1:0)-(K.KeyA||K.ArrowLeft?1:0);
  const lim=car?clamp((Math.atan(car.S.wb*car.S.mu*10.5/Math.max(20,v*v))+car.S.pk*1.05)/car.S.lock,.08,1):1,beta=car&&v>6?Math.atan2(car.vy,Math.max(5,car.vx))/car.S.lock:0;
  const aid=car?clamp(beta*.8,-.5,.5):0;
  kst+=clamp(kd*lim-kst,-dt*(kd?3.4:5),dt*(kd?3.4:5));kg+=clamp((K.KeyW||K.ArrowUp?1:0)-kg,-dt*8,dt*4);kb+=clamp((K.KeyS||K.ArrowDown?1:0)-kb,-dt*10,dt*4.5);
  out.steer=clamp(kst+(kst||kd||(!w&&!p)?aid*(Math.abs(kst)>.01||v>6?1:0):0),-1,1);out.gas=kg;out.brake=kb;out.hb=K.Space?1:0;out.clutch=K.ShiftLeft&&o.gear==='clutch'?1:0;
  for(const c of taps){const m={KeyE:'up',KeyQ:'down',KeyR:'rewind',KeyC:'cam',Escape:'pause',KeyP:'pause',KeyH:'horn',Enter:'ok',Backspace:'back',KeyT:'reset',ArrowUp:'nu',ArrowDown:'nd',ArrowLeft:'nl',ArrowRight:'nr'}[c];if(m)out.hit[m]=1}taps.length=0;
  if(p){const b=i=>{const q=p.buttons[i];return q?(q.value||(q.pressed?1:0)):0},x=p.axes[0]||0,s=Math.abs(x)>.1?(x-Math.sign(x)*.1)/.9:0,st=Math.sign(s)*Math.abs(s)**1.5*lim;
    if(Math.abs(s)>0||(!w&&!kd&&Math.abs(kst)<.02))out.steer=clamp(st+aid,-1,1);out.gas=Math.max(out.gas,b(7));out.brake=Math.max(out.brake,b(6));out.hb=Math.max(out.hb,b(0)>.5?1:0);if(o.gear==='clutch')out.clutch=Math.max(out.clutch,b(4)>.5?1:0);if(b(13)>.5)out.back=1;
    Object.assign(now,{pok:b(0)>.5,pback:b(1)>.5,pdown:b(2)>.5,pcam:b(3)>.5,pup:b(5)>.5||(o.gear!=='clutch'&&0),prw:b(8)>.5||(!o.menu&&b(1)>.5),ppause:b(9)>.5,pnu:b(12)>.5||p.axes[1]<-.6,pnd:b(13)>.5||p.axes[1]>.6,pnl:b(14)>.5||x<-.6,pnr:b(15)>.5||x>.6})}
  dev.lever=false;
  if(w){const c=WH;
    if(c){const s=c.steer,raw=(w.axes[s.a]||0),dir=Math.sign((s.r-s.c)||1);dev.raw=raw;
      if(o.turn){const deg=(raw-s.c)*dir*(ffb.ok?ffb.range:900)/2;dev.angle=deg/(o.turn/2)}
      else{const d=raw-s.c,R=s.r-s.c,l=s.l-s.c;dev.angle=d*R>0?d/R:-d/l}
      const a=clamp(dev.angle,-1,1);if(Math.abs(a)>.004||(!kd&&Math.abs(kst)<.02))out.steer=a;
      out.gas=Math.max(out.gas,unit(w,c.gas));out.brake=Math.max(out.brake,unit(w,c.brake)**1.25);out.clutch=Math.max(out.clutch,unit(w,c.clutch));
      const u=k=>unit(w,c[k])>.5;Object.assign(now,{wa:u('eng'),wb:u('act'),wcam:u('view'),whorn:u('horn'),wup:u('sigR'),wdown:u('sigL'),wpause:u('menu')});const h=hat(w);Object.assign(now,{wnu:h.up,wnd:h.down,wnl:h.left,wnr:h.right});
      if(w.mapping==='standard'){const q=i=>!!(w.buttons[i]&&w.buttons[i].pressed);now.wnu=q(12);now.wnd=q(13);now.wnl=q(14);now.wnr=q(15)}
      if(now.wa&&!o.menu)out.hb=1;if(now.wnd&&!o.menu)out.back=1;
      if(c.gears){let g='N';for(const k in c.gears)if(unit(w,c.gears[k])>.5)g=k;if(g!==gprev){gT+=dt;if(gT>(g==='N'?.07:.025)){gprev=dev.gate=g;gT=0;out.lever=g}}else gT=0;dev.lever=true}
    }else{dev.angle=(w.axes[0]||0)*1.7;out.steer=clamp(dev.angle,-1,1);if(w.buttons.some((b,i)=>b.pressed&&i<4))now.wa=true}
  }
  const pr=k=>now[k]&&!prev[k]&&!prev.all,H=out.hit;
  if(pr('wup')||pr('pup'))H.up=1;if(pr('wdown')||pr('pdown'))H.down=1;if(pr('wb')||pr('prw'))H.rewind=1;if(pr('wcam')||pr('pcam'))H.cam=1;if(pr('whorn'))H.horn=1;if(pr('wpause')||pr('ppause'))H.pause=1;
  if(pr('wa')||pr('pok'))H.ok=1;if(pr('wb')||pr('pback'))H.back=1;if(pr('wnu')||pr('pnu'))H.nu=1;if(pr('wnd')||pr('pnd'))H.nd=1;if(pr('wnl')||pr('pnl'))H.nl=1;if(pr('wnr')||pr('pnr'))H.nr=1;
  if(o.menu){if(H.up&&!K.KeyE)H.nx=1;if(H.down&&!K.KeyQ)H.pv=1}
  prev=now;
  // the arcade's play timer only notices mouse and keys
  idle+=dt;if(idle>15&&(out.gas>.1||out.brake>.1||Math.abs(out.steer)>.1)){idle=0;dispatchEvent(new Event('pointermove'))}
  return out}
export const swallow=()=>{prev={all:1};taps.length=0};

/* ---------- wheel setup: learns each control instead of guessing ---------- */
export const STEPS=[{k:'base',t:'Hold the wheel straight, feet off the pedals, then press any button on the wheel.',h:'Nothing happening? Unplug the wheel, plug it back in and press a button.'},
 {k:'left',t:'Turn the wheel LEFT and hold it.',h:'As far as feels comfortable.'},{k:'right',t:'Now turn it RIGHT the same amount and hold it.',h:'Hold it still for a moment.'},
 {k:'gas',t:'Press the GAS all the way down, then let go.',h:'The pedal on the right.'},{k:'brake',t:'Press the BRAKE as hard as you would in a real panic stop, then let go.',h:'The middle pedal. It is stiff on purpose.'},{k:'clutch',t:'Press the CLUTCH all the way down, then let go.',h:'The pedal on the left.',skip:'Skip the clutch'},
 ...['1','2','3','4','5','6'].map(g=>({k:'g'+g,g,t:`Put the shifter in ${g} and hold it there.`,h:'Shifter positions let you drive with the clutch.',skip:g==='1'?'I have no shifter':''})),{k:'gR',g:'R',t:'Push the shifter down and put it in REVERSE. Hold it there.',h:'Push down first, then pull into R.'},
 {k:'eng',t:'Shifter to the middle. Then press the button for SELECT and HANDBRAKE.',h:'Recommended: the A button.',bt:1},{k:'sigR',t:'Press the RIGHT paddle.',h:'Shift up.',bt:1},{k:'sigL',t:'Press the LEFT paddle.',h:'Shift down.',bt:1},
 {k:'act',t:'Press the button for BACK and REWIND.',h:'Recommended: the B button.',bt:1},{k:'view',t:'Press the button for CAMERA.',h:'Recommended: the X button.',bt:1,skip:'Skip'},{k:'horn',t:'Press the button for the HORN.',h:'Recommended: the Y button.',bt:1,skip:'Skip'},{k:'menu',t:'Press the button for PAUSE.',h:'Recommended: the menu button (three lines).',bt:1}];
export const wz={on:false,step:0};
export function wzStart(draw,done){Object.assign(wz,{on:true,step:0,idx:-1,cfg:{},base:[],cand:-1,full:0,hold:0,last:0,phase:0,wait:.4,bh:{},hit:-1,note:'',draw,done});draw()}
export function wzSkip(){const s=STEPS[wz.step];if(s.k==='g1')wz.step=STEPS.findIndex(x=>x.k==='eng')-1;next()}
function next(){wz.step++;Object.assign(wz,{cand:-1,phase:0,hold:0,wait:.3,hit:-1,note:''});if(wz.step>=STEPS.length){WH={...wz.cfg};src='gt';try{localStorage.setItem('ca.wheel.gt',JSON.stringify(WH))}catch(e){}wz.on=false;swallow();wz.done();return}wz.draw(1)}
export function wzTick(dt){
  const s=STEPS[wz.step],L=padList(),g=wz.idx>=0?L.find(p=>p.index===wz.idx):null;wz.wait-=dt;if(!s||wz.wait>0)return;const C=wz.cfg,note=t=>{if(wz.note!==t){wz.note=t;wz.draw()}};
  if(s.k==='base'){for(const p of L)if(p.buttons.some(b=>b.pressed)){wz.idx=p.index;wz.base=[...p.axes];p.buttons.forEach((b,i)=>wz.bh[i]=b.pressed);next();return}return}
  if(!g){note('The wheel was unplugged. Plug it back in and press a button.');return}
  if(s.g||s.bt){const used=i=>['eng','act','sigL','sigR','view','horn','menu'].some(k=>C[k]&&C[k].b===i)||C.gears&&Object.values(C.gears).some(m=>m.b===i);
    g.buttons.forEach((b,i)=>{const p=b.pressed||b.value>.6;if(p&&!wz.bh[i]){if(used(i)){if(!s.g)note('That button already has a job. Pick another.')}else{wz.hit=i;wz.hold=0}}wz.bh[i]=p});
    if(wz.hit<0)return;if(!wz.bh[wz.hit]&&s.g){wz.hit=-1;return}wz.hold+=dt;if(s.g&&wz.hold<.3)return;if(s.g)(C.gears=C.gears||{})[s.g]={b:wz.hit};else C[s.k]={b:wz.hit};next();return}
  const used=[C.steer,C.gas,C.brake].filter(Boolean).map(m=>m.a);
  if(s.k==='left'||s.k==='right'){let a=s.k==='right'?wz.sa:-1;if(a<0){let m=.06;g.axes.forEach((v,i)=>{const d=Math.abs(v-wz.base[i]);if(d>m&&i<9){m=d;a=i}})}if(a<0)return;const v=g.axes[a],d=v-wz.base[a];
    if(Math.abs(d)<.06||s.k==='right'&&d*wz.lv>0){wz.hold=0;return}if(Math.abs(v-wz.last)<.012)wz.hold+=dt;else wz.hold=0;wz.last=v;if(wz.hold>.6){if(s.k==='left'){wz.sa=a;wz.lv=d;C.steer={a,c:wz.base[a],l:v}}else C.steer.r=v;next()}return}
  if(wz.phase===0){g.axes.forEach((v,i)=>{if(used.includes(i)||i>8)return;if(Math.abs(v-wz.base[i])>.4&&wz.cand<0){wz.cand=i;wz.hold=0;wz.last=v}});if(wz.cand<0)return;const v=g.axes[wz.cand];if(Math.abs(v-wz.last)<.02)wz.hold+=dt;else wz.hold=0;wz.last=v;if(wz.hold>.25){wz.full=v;wz.phase=1;wz.hold=0;note('Good. Now let go of the pedal.')}}
  else{const v=g.axes[wz.cand];if(Math.abs(v-wz.full)<.35){wz.hold=0;return}if(Math.abs(v-wz.last)<.02)wz.hold+=dt;else wz.hold=0;wz.last=v;if(wz.hold>.3){C[s.k]={a:wz.cand,r:v,f:wz.full};awake[g.index+':'+wz.cand]=1;wz.base[wz.cand]=v;next()}}
}
