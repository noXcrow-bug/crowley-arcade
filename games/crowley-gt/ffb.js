// Real force feedback for the Logitech G920 (and G923 for Xbox) from Chrome or Edge.
// The wheel speaks Logitech's HID++ protocol; feature 0x8123 is "force feedback".
// Safety: every force is sent as a short pulse that runs out by itself, so if the page freezes the wheel goes loose.
const VID=0x046d,PIDS=[0xc262,0xc26e,0xc26d,0xc272],SW=0x0b,FEAT=0x8123;
const F={info:0,reset:1,upload:2,state:3,destroy:4,getRange:5,setRange:6,getGain:7,setGain:8};
export const ffb={ok:false,status:'off',err:'',strength:.6,invert:false,hold:false,range:900,range0:0,rate:0,last:0,supported:typeof navigator!=='undefined'&&'hid' in navigator,_dev:null,_idx:0,_slot:0,_want:0,_busy:false,_wait:null,_n:0};
let onChange=()=>{};export const ffbOnChange=f=>onChange=f;
const set=(st,err='')=>{ffb.status=st;ffb.err=err;ffb.ok=st==='on';onChange()};
const hasPP=d=>d.collections.some(c=>c.outputReports&&c.outputReports.some(r=>r.reportId===0x11));
async function call(fn,params=[],idx=ffb._idx,ms=350){                    // one question, one answer
  const long=params.length>16,id=long?0x12:0x11,buf=new Uint8Array(long?63:19);buf[0]=0xff;buf[1]=idx;buf[2]=(fn<<4)|SW;buf.set(params,3);
  const ans=new Promise((res,rej)=>{const t=setTimeout(()=>{ffb._wait=null;rej(new Error('The wheel did not answer'))},ms);ffb._wait={idx,fn,done:(r,e)=>{clearTimeout(t);ffb._wait=null;e?rej(e):res(r)}}});
  ans.catch(()=>{});await ffb._dev.sendReport(id,buf);return ans}
function heard(e){const d=new Uint8Array(e.data.buffer,e.data.byteOffset,e.data.byteLength),w=ffb._wait;if(!w||d[0]!==0xff&&d[0]!==0)return;
  if(d[1]===0xff&&d[2]===w.idx){w.done(null,new Error('The wheel refused a command (code '+d[4]+')'));return}
  if(d[1]===w.idx&&(d[2]>>4)===w.fn&&(d[2]&15)===SW)w.done(d.slice(3))}
const be=v=>{v=Math.max(-32767,Math.min(32767,Math.round(v)))&0xffff;return[v>>8,v&255]};
const pulse=(slot,v,ms)=>[slot,0x80,...be(ms),0,0,...be(v),0,0,0,0,0,0];  // constant force, starts at once
const spring=(slot,k)=>{const s=be(k*32767),c=be(k*8000);return[slot,0x86,0,0,0,0,...s,...c,0,0,0,0,...c,...s]};
export async function connect(ask=true){
  if(!ffb.supported){set('none','This browser cannot drive the wheel. Use Chrome or Edge on a computer.');return false}
  try{
    let L=(await navigator.hid.getDevices()).filter(d=>d.vendorId===VID);
    if(!L.some(hasPP)&&ask)L=await navigator.hid.requestDevice({filters:PIDS.map(productId=>({vendorId:VID,productId}))});
    const d=L.find(hasPP);
    if(!d){set(L.length?'none':'off',L.length?'Found the wheel, but not its force feedback channel. In Logitech G HUB, switch the wheel to PC mode and try again.':ask?'No wheel was picked. If the list was empty, switch the wheel to PC mode in Logitech G HUB.':'');return false}
    set('wait');ffb._dev=d;if(!d.opened)await d.open();d.oninputreport=heard;
    const f=await call(0,[FEAT>>8,FEAT&255],0,900);ffb._idx=f[0];if(!f[0])throw new Error('This wheel does not report force feedback');
    const info=await call(F.info);ffb.slots=info[0];await call(F.reset);
    try{const r=await call(F.getRange);ffb.range=ffb.range0=(r[0]<<8)|r[1]||900}catch(e){}
    try{await call(F.setGain,[0xff,0xff])}catch(e){}
    try{const s=await call(F.upload,spring(0,0));ffb._spring=s[0]}catch(e){}         // turn off the built-in centering
    ffb._slot=0;ffb._want=0;await useRange();set('on');loop();return true;
  }catch(e){set('fail',e&&e.name==='NotAllowedError'?'Chrome was not allowed to open the wheel. Close other games or tabs using it and try again.':(e&&e.message)||'Could not start force feedback');try{ffb._dev&&ffb._dev.close()}catch(x){}return false}
}
/* v: -1 full pull left, +1 full pull right */
export function force(v){ffb._want=Math.max(-1,Math.min(1,v||0));ffb.last=ffb._want;ffb._at=performance.now()}
async function loop(){
  if(ffb._busy)return;ffb._busy=true;let bad=0,ramp=0,t0=performance.now(),n=0;
  while(ffb.ok){const t=performance.now();if(rq){rq=null;await useRange()}
    if(t-(ffb._at||0)>180)ffb._want=0;                                            // the game went quiet
    ramp=ffb._want===0&&ramp<.02?0:Math.min(1,ramp+.03);const v=ffb._want*(ffb.invert?-1:1)*32767*ramp;
    try{const r=await call(F.upload,pulse(ffb._slot,v,ffb.hold?0:260),ffb._idx,160);if(!ffb._slot&&r[0])ffb._slot=r[0];bad=0}catch(e){if(++bad>5){set('fail','Lost touch with the wheel. Press Connect to try again.');break}}
    n++;if(t-t0>1000){ffb.rate=Math.round(n*1000/(t-t0));n=0;t0=t}
    const w=3-(performance.now()-t);await new Promise(r=>w>0?setTimeout(r,w):queueMicrotask(r));
  }ffb._busy=false}
/* full travel while a set steering angle is chosen, otherwise whatever the person had in G HUB */
ffb.full=true;let rq=null;
async function useRange(){const w=ffb.full?900:ffb.range0;if(ffb.range===w)return;try{await call(F.setRange,be(w));ffb.range=w}catch(e){}}
export function setFull(f){ffb.full=f;rq=ffb.ok}
/* Let go at once: used when the page closes or loses focus */
export function letGo(){ffb._want=0;const d=ffb._dev;if(!d||!d.opened||!ffb.ok)return;const b=new Uint8Array(19);b[0]=0xff;b[1]=ffb._idx;b[2]=(F.upload<<4)|SW;b.set(pulse(ffb._slot,0,50),3);try{d.sendReport(0x11,b)}catch(e){}}
export function bye(){const d=ffb._dev;if(!d||!d.opened)return;letGo();const b=new Uint8Array(19);b[0]=0xff;b[1]=ffb._idx;b[2]=(F.reset<<4)|SW;ffb.ok=false;try{d.sendReport(0x11,b);if(ffb.range!==ffb.range0){const r=new Uint8Array(19);r[0]=0xff;r[1]=ffb._idx;r[2]=(F.setRange<<4)|SW;r.set(be(ffb.range0),3);d.sendReport(0x11,r)}}catch(e){}}
if(typeof window!=='undefined'){addEventListener('pagehide',bye);if(ffb.supported){navigator.hid.addEventListener('disconnect',e=>{if(e.device===ffb._dev)set('off','The wheel was unplugged.')})}}

/* Turn what the car is doing into one force */
let ph=0,thump=0,lastA=0,vel=0,lastHit=0;
export function carForce(c,dt,o){
  const v=Math.hypot(c.vx,c.vy);ph+=dt;
  let f=.46*c.mz/(1+.26*Math.abs(c.mz));
  vel+=((o.angle-lastA)/Math.max(dt,.002)-vel)*Math.min(1,dt*40);lastA=o.angle;
  f-=Math.max(-.28,Math.min(.28,vel*(.028+.03/(1+v*.15))));                       // friction, so it never wobbles by itself
  if(v<4)f-=o.angle*.22*(1-v/4);                                                   // light centering when parked
  const cl=c.sf[0]==='curb',cr=c.sf[1]==='curb';
  if((cl||cr)&&v>4)f+=Math.sin(ph*Math.PI*2*Math.min(34,8+v*.8))*.2+(cr?.05:0)-(cl?.05:0);
  else if(c.rough>.1&&v>2)f+=(Math.sin(ph*61)+Math.sin(ph*97.3)+Math.sin(ph*143.7))*.055*c.rough*Math.min(1,v/12);
  if(c.absOn&&v>4)f+=Math.sign(Math.sin(ph*Math.PI*2*17))*.07;else if(c.lockd>1.4)f+=Math.sin(ph*Math.PI*2*24)*.09;
  if(c.grind>0)f+=Math.sin(ph*Math.PI*2*30)*.12;
  if(c.hit>lastHit+.15)thump=.16;lastHit=c.hit;if(thump>0){thump-=dt;f+=(c.hitSide||1)*-.45*Math.min(1,c.hit)}
  if(c.gas>.9&&0)f+=0;
  const lim=o.limit||.95;return Math.max(-lim,Math.min(lim,f*o.strength*1.5));
}
