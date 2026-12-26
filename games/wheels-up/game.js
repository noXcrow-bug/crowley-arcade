// Wheels Up, phase 1: Cessna 172S. Flight physics by JSBSim (120 steps a second); this file is input, rules and glue.
import factory from './jsbsim.js';
import wasm64 from './jsbsim-wasm.js';
import files from './aircraft.js?v=3';
import {loadJSBSim,Plane,DT,iasToCas} from './fdm.js?v=3';
import {CARD,RUN} from './testcard.js?v=3';
import {createScene,RUNWAYS,onRunway,height,groundClass,toXZ,toLL,AIM} from './scene.js?v=3';
import {createPanel} from './panel.js?v=3';
import {createControls} from './controls.js?v=3';

const $=i=>document.getElementById(i),cl=(v,a,b)=>Math.min(b,Math.max(a,v)),M=.3048,DEG=180/Math.PI;
const store={get(k,d){try{return JSON.parse(localStorage.getItem('wheelsup.'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('wheelsup.'+k,JSON.stringify(v))}catch{}}};
const touch=matchMedia('(pointer:coarse)').matches;
const opt=Object.assign({wind:'calm',autoRudder:true,pull:false,hints:true,sound:true},store.get('opt',{}));
const WINDS={calm:[0,0,0,'calm'],breeze:[330,8,0,'330° at 8'],gusty:[330,12,6,'330° at 12, gusts 18'],cross:[332,13,2,'332° at 13']};
const rw=(icao,id)=>RUNWAYS.find(r=>r.icao===icao&&r.id===id);
const W25=rw('CYQG','25');
// city circuit: x and z in metres from the airport, height in feet above sea level
const TOUR=[[-3300,900,1500],[-7600,-1900,1900],[-10400,-5200,2000],[-8700,-8900,2100],[-5000,-8400,2100],[-2700,-5600,2000],[-5000,-3400,1550],[-4307,-1204,1250]].map(([x,z,f])=>[x,f*.3048,z]);
const FLIGHTS=[
 {id:'takeoff',n:'Take off from Windsor',d:'Runway 25, 9,000 ft long',r:W25,ground:true},
 {id:'final',n:'Land at Windsor',d:'Lined up 3 miles out at 1,000 ft',r:W25,dist:3*1852,agl:1000,ias:70,flap:10,thr:.40},
 {id:'city',n:'Detroit River sightseeing',d:'2,000 ft over the river, downtown ahead',at:[42.292,-83.092,38],agl:1500,ias:95,thr:.68},
 {id:'tour',n:'Circle the city',d:'Take off, fly eight gates around downtown Detroit and land. About 13 minutes',r:W25,ground:true,tour:true},
 {id:'stall',n:'Stall practice',d:'4,000 ft over open farmland',at:[42.20,-82.80,90],agl:3500,ias:80,thr:.55},
 {id:'cross',n:'Crosswind landing',d:'13 knots straight across the runway',r:W25,dist:3*1852,agl:1000,ias:70,flap:10,thr:.40,wind:'cross'},
 {id:'out',n:'Engine failure',d:'No power, 1,800 ft up beside the runway',xz:[1533,255,62],agl:1800,ias:75,thr:.5,out:true},
 {id:'dtw',n:'Take off from Detroit Metro',d:'Runway 22L, 12,000 ft long',r:rw('KDTW','22L'),ground:true}];

let mod,p=null,scene,panel,view='cockpit',mode='menu',flight=FLIGHTS[0];
let last0=null,acc=0,last=0,S={},prev=null,cur=null,air=0,vsPrev=0,touchInfo=null,crash='',gust=0,gustT=0,msgT=0,time=0,ctrl,view0=null,gateN=0,fps=[0,0],ri=0,shown=0;
let keysFly=true;
const C={pitch:0,roll:0,yaw:0,thr:0,flap:0,trim:0,brake:0,look:[0,0]},keys={},pad={},tch={x:0,y:0,on:false,brake:false};

const curWind=()=>WINDS[flight.wind||opt.wind];
function wind(k=0){const [d,v]=curWind(),a=(d+180)/DEG,q=(v+k)*1.68781;p.s('atmosphere/wind-north-fps',Math.cos(a)*q);p.s('atmosphere/wind-east-fps',Math.sin(a)*q);p.s('atmosphere/wind-down-fps',k*.12)}
function start(f){
  if(view0){view=view0;view0=null}scene.crash(null);
  flight=f;try{p?.e.delete()}catch{}p=new Plane(mod,files,'c172s');
  let x,z,hdg,agl=f.agl||0;
  if(f.r){hdg=f.r.hdg;const a=f.ground?25:AIM-f.dist;x=f.r.x+f.r.ux*a;z=f.r.z+f.r.uz*a}else if(f.xz)[x,z,hdg]=f.xz;else{[x,z]=toXZ(f.at[0],f.at[1]);hdg=f.at[2]}
  const el=height(x,z)/M,[lat,lon]=toLL(x,z);
  p.s('wheelsup/engine-pull',opt.pull?.6:0);
  p.reset({lat,lon,hdg,elev:el,agl:f.ground?4.15:agl,kcas:f.ground?0:iasToCas(f.ias,f.flap||0),theta:f.ground?2.7:2,lbs:2300,fuel:140});
  C.thr=f.thr||0;C.flap=f.flap||0;C.trim=f.ground?.05:0;C.pitch=C.roll=C.yaw=0;C.look=[0,0];ri=rt=0;tch.x=tch.y=0;S.agl=agl;for(const k of['vs','rpm','flap','alpha','alt'])S[k]=0;S.ias=f.ias||0;S.gz=1;S.gk=0;S.wow=!!f.ground;S.stall=S.horn=false;air=f.ground?0:9;touchInfo=null;crash='';time=0;gust=0;shown=0;
  p.s('fcs/throttle-cmd-norm',C.thr);p.s('fcs/flap-cmd-norm',C.flap/30);p.s('fcs/flap-pos-deg',C.flap);wind();
  if(!f.ground)settle(f);else for(let i=0;i<720;i++){p.brakes(1);p.step()}
  if(f.out){C.thr=0;p.s('fcs/throttle-cmd-norm',0);p.s('propulsion/magneto_cmd',0)}
  gateN=0;scene.gates(f.tour?TOUR:null);scene.gate(0);scene.wind(curWind()[0],curWind()[1]);fps=[0,0];
  prev=cur=pose();acc=0;scene.snap();mode='fly';$('menu').hidden=$('over').hidden=true;$('hud').hidden=false;document.body.classList.add('flying');say(f.out?'Engine failure! Hold 68 knots':f.ground?'Full power when you are ready':f.dist?'Aim for the big white blocks':'You have control',4);sound.start();
}
// quietly fly the first seconds on autopilot and leave the airplane trimmed
function settle(f){const h=p.g('position/h-sl-ft'),x=[p.g('position/lat-geod-deg'),p.g('position/long-gc-deg')];let i1=0;
  const app=!!f.dist,vs=app?-5.5:0;for(let i=0;i<120*12;i++){const e=(vs-p.g('velocities/h-dot-fps'))*.004+(f.ias-p.ias)*-.004*(app?1:0),t=cl(e*4+.03,-.2,.2);i1=cl(i1+(t-p.g('attitude/theta-rad'))*DT*1.2,-1,1);const el=cl(-((t-p.g('attitude/theta-rad'))*2.4+i1*1.4)+p.g('velocities/q-rad_sec')*1.3,-1,1);p.s('fcs/elevator-cmd-norm',el);
    p.s('fcs/aileron-cmd-norm',cl(-p.g('attitude/phi-rad')*2-p.g('velocities/p-rad_sec')*.6,-1,1));autoRudder(0);p.step();C.trim=-el}
  C.trim=cl(C.trim,-1,1);p.s('fcs/elevator-cmd-norm',0);p.s('fcs/pitch-trim-cmd-norm',-C.trim);
  p.s('position/lat-geod-deg',x[0]);p.s('position/long-gc-deg',x[1]);p.s('position/h-sl-ft',h)}
function autoRudder(cmd){const b=p.g('aero/beta-rad');ri=cl(ri-b*DT*2.4,-1,1);p.s('fcs/rudder-cmd-norm',cl(-b*1.8+ri+p.g('velocities/r-rad_sec')*1.2-cmd,-1,1))}
function pose(){const [x,z]=toXZ(p.g('position/lat-geod-deg'),p.g('position/long-gc-deg'));return{x,z,y:p.g('position/h-sl-ft')*M,psi:p.g('attitude/psi-rad'),theta:p.g('attitude/theta-rad'),phi:p.g('attitude/phi-rad')}}
const lerpA=(a,b,t)=>a+(((b-a+Math.PI*3)%(Math.PI*2))-Math.PI)*t;

/* ---------- input ---------- */
const KEY={ArrowUp:'down',KeyW:'down',ArrowDown:'up',KeyS:'up',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',KeyQ:'yl',KeyE:'yr',PageUp:'tu',ShiftLeft:'tu',ShiftRight:'tu',Equal:'tu',NumpadAdd:'tu',PageDown:'td',ControlLeft:'td',Minus:'td',NumpadSubtract:'td',KeyB:'brake',Space:'brake',BracketRight:'trimU',BracketLeft:'trimD'};
addEventListener('keydown',e=>{if(e.target.tagName==='SELECT')return;if(mode==='fly'&&(KEY[e.code]||e.code==='Tab')){if(!e.metaKey){e.preventDefault()}keys[KEY[e.code]]=1}
  if(e.repeat)return;if(mode==='fly'){if(e.code==='KeyF')flap(10);if(e.code==='KeyV')flap(-10);if(e.code==='KeyC')nextView();if(e.code==='KeyR')start(flight);if(e.code==='KeyT')autoTrim=1}
  if((e.code==='KeyP'||e.code==='Escape')&&mode!=='menu'&&mode!=='over')pause()});
addEventListener('keyup',e=>{delete keys[KEY[e.code]];if(e.code==='KeyT')autoTrim=0});addEventListener('blur',()=>{for(const k in keys)delete keys[k];autoTrim=0;if(mode==='fly')pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='fly')pause()});
let autoTrim=0,drag=null;
const flap=d=>{const n=cl(C.flap+d,0,30);if(n!==C.flap){C.flap=n;if(d>0&&S.ias>(n>10?85:110))say('Too fast for flaps: limit is '+(n>10?85:110)+' knots',3);sound.click()}};
const nextView=()=>{view=view==='cockpit'?'chase':'cockpit';C.look=[0,0];scene.snap()};
function pause(){if(mode==='fly'){mode='paused';showOver('Paused','',true);sound.mute()}else if(mode==='paused'){mode='fly';$('over').hidden=true;last=0;sound.start()}}
const curve=v=>{const a=Math.abs(v)<.06?0:(Math.abs(v)-.06)/.94;return Math.sign(v)*(a*.45+a*a*a*.55)};
function input(dt){
  let pt=0,rl=0,yw=0,br=0,analog=false;
  const ap=(k,t,rate)=>C[k]+=cl(t-C[k],-rate*dt,rate*dt);
  const P=ctrl.read();if(P){rl=P.roll;pt=P.pitch;yw=P.yaw;br=P.brake;if(rl||pt)analog=true;if(P.thr!==null)C.thr=P.thr;C.thr=cl(C.thr+P.thrRate*dt*.6,0,1);if(P.flap)flap(P.flap*10);if(P.view)nextView();if(P.pause)pause();C.look[0]+=(P.look*1.6-C.look[0])*Math.min(1,dt*(P.look?6:3))*(P.look||!drag?1:0)}
  if(tch.on){rl=curve(tch.x);pt=curve(tch.y);analog=true}
  keysFly=!analog;
  if(analog){C.roll=rl;C.pitch=pt}
  else{const k=(keys.up?1:0)-(keys.down?1:0),fast=cl((S.ias-60)/60,0,1); // a tap is gentle; a long hold still reaches a full stall
    ap('pitch',k*(.95-.55*fast),k?(Math.abs(C.pitch)<.16||k*C.pitch<0?.7:.17-.07*fast):2);const j=(keys.right?1:0)-(keys.left?1:0);ap('roll',j*.6,!j||j*C.roll<0?3.5:Math.abs(C.roll)<.2?1.1:.35)}
  const ky=(keys.yr?1:0)-(keys.yl?1:0);if(Math.abs(yw)>.001||P?.rudderPedals)C.yaw=yw;else ap('yaw',ky*.8,2.2);
  C.thr=cl(C.thr+((keys.tu?1:0)-(keys.td?1:0))*dt*.5,0,1);C.trim=cl(C.trim+((keys.trimU?1:0)-(keys.trimD?1:0)+(P?P.trim:0))*dt*.12,-1,1);
  if(autoTrim||tch.trim){const d=C.pitch*dt*1.2;C.trim=cl(C.trim+d,-1,1)}
  C.brake=Math.max(br,keys.brake||tch.brake?1:0);if(window.WU.bot)WU.bot(C,S,cur);
}
function controls(){
  const steady=S.wow||window.WU.bot?0:p.g('velocities/q-rad_sec')*(opt.autoRudder?2.2:keysFly?1.8:0); // keys can't be eased like a real yoke, so sudden pitching is softened
  p.s('fcs/elevator-cmd-norm',cl(-C.pitch+steady,-1,1));p.s('fcs/pitch-trim-cmd-norm',-C.trim);p.s('fcs/aileron-cmd-norm',cl(C.roll+level(),-1,1));p.s('fcs/throttle-cmd-norm',C.thr);p.s('fcs/flap-cmd-norm',C.flap/30);
  const h=S.agl||0;p.s('fcs/mixture-cmd-norm',flight.out?0:cl(1-(p.g('position/h-sl-ft')-3000)/24000,.7,1));p.brakes(C.brake);
  const v=p.g('velocities/vg-fps'),gnd=S.wow;
  if(gnd){const want=cl(C.yaw+(opt.autoRudder||!(ctrl.map.pedL||ctrl.map.pedR||ctrl.map.yaw)?C.roll*1.4:0),-1,1); /* no pedals: stick or arrow keys steer on the ground */ let ped=want;if(opt.autoRudder){const r=p.g('velocities/r-rad_sec');ped=cl(want*(v>60?.35:1)+(want*.25-r)*(v>25?3.2:0)*Math.min(1,v/40),-1,1)}
    p.s('fcs/rudder-cmd-norm',-ped);p.s('fcs/steer-cmd-norm',ped*cl(1.1-v/95,.12,1));ri=0}
  else{p.s('fcs/steer-cmd-norm',0);if(opt.autoRudder)autoRudder(C.yaw);else p.s('fcs/rudder-cmd-norm',-C.yaw)}
}

// beginner assist: with hands off, cancel engine torque and ease small banks back to level
let rt=0;function level(){if(!opt.autoRudder||S.wow){rt=0;return 0}const w=p.g('velocities/p-rad_sec'),f=p.g('attitude/phi-rad');if(Math.abs(C.roll)>.04)return rt*.8;rt=cl(rt-w*DT*1.2-(Math.abs(f)<.2?f*DT*.12:0),-.2,.2);return rt-w*.25-(Math.abs(f)<.2?f*.35:0)}

/* ---------- one physics step and the rules around it ---------- */
const wow=i=>p.g(`${i>2?'contact':'gear'}/unit[${i}]/WOW`)>0; // 0-2 wheels, 3 propeller, 4 tail, 5-6 wingtips
function step(){
  controls();p.s('position/terrain-elevation-asl-ft',height(cur.x,cur.z)/M);
  vsPrev=p.g('velocities/h-dot-fps')*60;p.step();time+=DT;
  const main=wow(1)||wow(2);S.wow=main||wow(0);
  if(!S.wow)air+=DT;else{if(air>1.5&&main){const c=pose();land(c)}air=0}
  // whatever touches first, an airplane on its side, its nose or its back is a crash
  const ph=Math.abs(p.g('attitude/phi-rad'))*DEG,th=p.g('attitude/theta-rad')*DEG,low=p.g('position/h-sl-ft')*M-height(cur.x,cur.z)<3.2,hit=S.wow||wow(3)||wow(4)||wow(5)||wow(6);
  if((hit||low)&&(ph>40||th<-20||th>40))boom(ph>110?'The airplane hit the ground upside down.':ph>40?'A wing dug into the ground.':th<0?'The nose hit the ground.':'The tail hit the ground.');
  else if((main||wow(0))&&vsPrev<-900)boom('The landing gear collapsed. Touchdown was '+Math.round(-vsPrev)+' ft a minute; aim for under 200.');
  else if(wow(3)||wow(5)||wow(6))boom(wow(3)?'The propeller hit the ground.':'A wingtip hit the ground.');
}
function boom(t){if(crash)return;crash=t;mode='over';prev=cur=pose();S.rpm=0;view0=view;view='chase';scene.snap();scene.crash(cur.x,cur.y,cur.z,groundClass(cur.x,cur.z)>1);$('hint').textContent='';sound.crash();setTimeout(()=>{if(mode==='over'&&crash===t)showOver('Crashed',t)},1900)}
function land(c){const list=RUNWAYS.map(r=>({r,...onRunway(r,c.x,c.z)})).filter(o=>o.along>-50&&o.along<o.r.len&&Math.abs(o.side)<o.r.w&&Math.cos((c.psi*DEG-o.r.hdg)/DEG)>.8);const o=list.sort((a,b)=>Math.abs(a.side)-Math.abs(b.side))[0],vs=Math.round(-vsPrev);
  if(vs>900)return;sound.chirp();if(touchInfo&&time-touchInfo.t<6){touchInfo.bounce++;touchInfo.vs=Math.max(touchInfo.vs,vs);return}
  touchInfo={t:time,vs,bounce:0,o,ias:S.ias,done:false};say(vs<150?'Smooth touchdown':vs<350?'Down safely':'Firm landing',3)}
function report(){const t=touchInfo;t.done=true;if(!t.o){showOver('Off-field landing',`Touchdown at ${t.vs} ft a minute, not on a runway.`);mode='over';return}
  const off=Math.abs(t.o.side)/M,past=(t.o.along-AIM)/M,okL=off<=15,okP=past<=400&&past>=-100,okV=t.vs<=350&&!t.bounce;
  const best=store.get('best',{}),pts=(okL?1:0)+(okP?1:0)+(okV?1:0);best.land=Math.max(best.land||0,pts);best.n=(best.n||0)+1;store.set('best',best);
  const extra=[];if(flight.tour){const all=gateN>=TOUR.length,m=Math.floor(time/60)+':'+String(Math.floor(time%60)).padStart(2,'0');extra.push(['City circuit',`${gateN} of ${TOUR.length} gates, ${m}`,all]);if(all){best.tours=(best.tours||0)+1;store.set('best',best)}}if(flight.out){best.out=(best.out||0)+1;store.set('best',best)}
  mode='over';showOver(flight.out?'You saved the airplane':pts===3?'A test-standard landing':'Landed safely',null,false,[...extra,['Touchdown rate',t.vs+' ft/min'+(t.bounce?`, ${t.bounce} bounce${t.bounce>1?'s':''}`:''),okV],['From centreline',Math.round(off)+' ft (limit 15)',okL],['From the aiming marks',Math.abs(Math.round(past))+' ft '+(past<0?'short (limit 100)':'past (limit 400)'),okP]])}

/* ---------- messages ---------- */
function say(t,s=2.5){$('msg').textContent=t;$('msg').hidden=false;msgT=s}
function hint(){if(!opt.hints)return'';if(flight.out&&!S.wow&&!S.stall){if(S.agl<35)return'Raise the nose slowly and hold it just off the runway';if(S.ias<61)return'Lower the nose: hold 68 knots or you will stall';const n=near();if(!n){const o=onRunway(W25,cur.x,cur.z),al=Math.cos((cur.psi*DEG-W25.hdg)/DEG);if(al>.8&&o.along>0&&o.along<W25.len&&Math.abs(o.side)<250)return S.agl>250?'High: full flaps, and land further down the runway':'Land straight ahead';return o.along>-700&&S.agl>1200?'Hold 68 knots. The runway is on your left':'Turn left toward the runway now. Hold 68 knots'}const gs=Math.atan2(S.agl*M,Math.max(50,AIM+150-n.along))*DEG;return gs>9?'High: add flaps':gs<5?'Low: flaps up, hold 68 knots, aim for the near end':'You can make it. Hold 68 knots'}
  if(!opt.autoRudder&&S.wow&&!touchInfo&&S.ias>8){const r=flight.r?Math.sin((cur.psi*DEG-flight.r.hdg)/DEG):0;if(r<-.045)return ctrl.map.pedR?'Drifting left: press the right pedal':'Drifting left: tap the right arrow';if(r>.045)return ctrl.map.pedL?'Drifting right: press the left pedal':'Drifting right: tap the left arrow'}
  if(!opt.autoRudder&&!S.wow&&Math.abs(S.ball||0)>.45&&S.agl>60&&!S.stall)return S.ball>0?'Step on the ball: add right rudder':'Step on the ball: add left rudder';const f=S.flap,K=touch?{pull:'pull the stick back',thr:'slide power to the top'}:{pull:'hold ↓ or S',thr:'hold Shift'};
  if(S.stall)return'Stalled: release the back pressure, then add full power';if(S.horn&&S.agl>60)return'Stall warning: lower the nose';
  if(S.ias>163)return'Over the red line: reduce power and ease the nose up';if(C.flap>0&&S.ias>(C.flap>10?86:111))return'Too fast for flaps: raise them or slow down';
  if(S.wow&&!touchInfo){if(C.thr<.9&&S.ias<40)return`To take off, ${K.thr} for full power`;if(S.ias<53)return'Stay on the centreline. Lift the nose at 55 knots';return`55 knots: gently ${K.pull}`}
  if(S.wow&&touchInfo)return C.thr>.15?'Close the throttle':'Hold the brakes to stop'+(touch?'':' (B)');
  if(S.agl<700&&S.vs>0&&C.thr>.85){return S.ias<68?'Climb at 74 knots: lower the nose a little':S.ias>82?'Climb at 74 knots: raise the nose a little':'Good climb. Hold 74 knots'}
  const n=near();if(n){if(S.agl<25)return'Power off. Raise the nose slowly and hold it just off the runway';const gs=Math.atan2(S.agl*M,Math.max(50,AIM-n.along))*DEG;if(C.flap<30&&n.along>-3500&&S.ias<85)return'Add flaps, then hold 65 knots';if(gs>3.7)return'High: reduce power';if(gs<2.4)return'Low: add power';return S.ias>74?'On the glide path. Slow to 65 knots':S.ias<58?'Too slow: add power':'On the glide path. Hold 65 knots'}
  return''}
function near(){let b=null;for(const r of RUNWAYS){const o=onRunway(r,cur.x,cur.z);if(o.along<AIM&&o.along>-9000&&Math.abs(o.side)<90+(AIM-o.along)*.14&&Math.cos((cur.psi*DEG-r.hdg)/DEG)>.9&&S.agl<2200&&(!b||Math.abs(o.along)<Math.abs(b.along)))b={r,...o}}return b}
function nav(){if(flight.tour&&gateN<TOUR.length){const t=TOUR[gateN],h=(Math.atan2(t[0]-cur.x,-(t[2]-cur.z))*DEG-cur.psi*DEG+900)%360-180,u=Math.round(t[1]/M/100)*100;return`Gate ${gateN+1} of ${TOUR.length}: ${(Math.hypot(t[0]-cur.x,t[2]-cur.z)/1852).toFixed(1)} nm, ${Math.abs(h)<6?'straight ahead':(h<0?'left ':'right ')+Math.round(Math.abs(h)/5)*5+'°'}, ${u.toLocaleString()} ft`}const n=near();if(n)return`${n.r.name} runway ${n.r.id}: ${((AIM-n.along)/1852).toFixed(1)} nm`;let b=null;for(const r of RUNWAYS){const d=Math.hypot(r.x-cur.x,r.z-cur.z);if(!b||d<b.d)b={d,r}}const h=(Math.atan2(b.r.x-cur.x,-(b.r.z-cur.z))*DEG+360)%360;return S.wow?`${b.r.name} airport`:`${b.r.name} airport: ${(b.d/1852).toFixed(1)} nm, heading ${String(Math.round(h/5)*5%360).padStart(3,'0')}°`}
function showOver(t,d,paused,rows){logFps();$('hint').textContent='';$('ot').textContent=t;$('od').textContent=d||'';$('od').hidden=!d;$('or').replaceChildren(...(rows||[]).map(([a,b,ok])=>{const l=document.createElement('li');l.className=ok?'ok':'no';const s=document.createElement('span'),q=document.createElement('b');s.textContent=a;q.textContent=b;l.append(s,q);return l}));$('resume').hidden=!paused;$('over').hidden=false;(paused?$('resume'):$('again')).focus()}

/* ---------- sound: all synthesised ---------- */
const sound=(()=>{let a,m,eng,eng2,eg,lp,wn,wg,ng,h1,hg;const noise=()=>{const b=a.createBuffer(1,a.sampleRate*2,a.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;const s=a.createBufferSource();s.buffer=b;s.loop=true;s.start();return s};
  const init=()=>{a=new(window.AudioContext||webkitAudioContext)();m=a.createGain();m.gain.value=0;m.connect(a.destination);lp=a.createBiquadFilter();lp.type='lowpass';eg=a.createGain();eg.gain.value=0;lp.connect(eg).connect(m);eng=a.createOscillator();eng.type='sawtooth';eng2=a.createOscillator();eng2.type='square';const e2=a.createGain();e2.gain.value=.35;eng.connect(lp);eng2.connect(e2).connect(lp);eng.start();eng2.start();
    const n=noise(),bp=a.createBiquadFilter();bp.type='bandpass';bp.frequency.value=170;bp.Q.value=.7;ng=a.createGain();ng.gain.value=0;n.connect(bp).connect(ng).connect(m);wn=a.createBiquadFilter();wn.type='bandpass';wn.Q.value=.5;wg=a.createGain();wg.gain.value=0;n.connect(wn).connect(wg).connect(m);
    h1=a.createOscillator();h1.type='sawtooth';h1.frequency.value=520;const hf=a.createBiquadFilter();hf.type='bandpass';hf.frequency.value=1150;hf.Q.value=3;hg=a.createGain();hg.gain.value=0;h1.connect(hf).connect(hg).connect(m);h1.start()};
  const burst=(f,d,v)=>{if(!a||!opt.sound)return;const s=noise(),b=a.createBiquadFilter(),g=a.createGain();b.type='bandpass';b.frequency.value=f;b.Q.value=.8;g.gain.setValueAtTime(v,a.currentTime);g.gain.exponentialRampToValueAtTime(.001,a.currentTime+d);s.connect(b).connect(g).connect(m);s.stop(a.currentTime+d)};
  return{start(){if(!opt.sound)return;try{if(!a)init();a.resume();m.gain.setTargetAtTime(.5,a.currentTime,.1)}catch{}},mute(){if(a)m.gain.setTargetAtTime(0,a.currentTime,.05)},gate(){if(!a||!opt.sound)return;[660,990].forEach((f,i)=>{const o=a.createOscillator(),g=a.createGain(),t=a.currentTime+i*.12;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.25,t+.02);g.gain.exponentialRampToValueAtTime(.001,t+.4);o.connect(g).connect(m);o.start(t);o.stop(t+.42)})},click(){burst(900,.07,.5)},chirp(){burst(2100,.22,.9);burst(120,.3,.9)},crash(){burst(200,1.4,2.2);burst(1400,.6,1);if(a)setTimeout(()=>this.mute(),1300)},
   update(s){if(!a)return;const t=a.currentTime,f=Math.max(8,s.rpm/60*2),q=v=>Math.max(0,v);const set=(x,v)=>x.setTargetAtTime(v,t,.05);set(eng.frequency,f);set(eng2.frequency,f*.5);set(lp.frequency,130+s.rpm*.16+s.thr*420);set(eg.gain,s.rpm>300?(.10+s.thr*.20)*(view==='cockpit'?.8:1):0);set(ng.gain,s.rpm>300?.10+s.rpm/2700*.35*(.4+s.thr*.6):0);set(wn.frequency,350+s.ias*7);set(wg.gain,q(s.ias/163)**2*.55);set(hg.gain,s.horn?.32:0);set(h1.frequency,480+q(s.alpha-.2)*700)}}})();

/* ---------- frame ---------- */
function frame(t){requestAnimationFrame(frame);if(mode==='fly'&&last&&t-last<500){fps[0]++;fps[1]+=t-last}tick(Math.min(.1,last?(t-last)/1000:.016));last=t}
function tick(dt){
  if(mode==='fly'){input(dt);acc+=dt;const w=curWind();if(w[2]){gustT-=dt;if(gustT<0){gust=(Math.random()*2-1)*w[2];gustT=1+Math.random()*3}S.gk=(S.gk||0)+(gust-(S.gk||0))*Math.min(1,dt*1.4);wind(S.gk)}
    let n=0;while(acc>=DT&&n++<14&&mode==='fly'){prev=cur;step();cur=pose();acc-=DT}if(n>13)acc=0;
    if(![cur.x,cur.y,cur.theta].every(Number.isFinite)){cur=prev=last0||cur;crash='x';mode='over';sound.crash();setTimeout(()=>showOver('Crashed','The airplane broke up.'),900);return}last0=cur;
    const g=x=>p.g(x),gy=height(cur.x,cur.z);S.ias=p.ias;S.alt=cur.y/M;S.agl=Math.max(0,(cur.y-gy)/M-4.2);S.vs=g('velocities/h-dot-fps')*60;S.rpm=g('propulsion/engine/engine-rpm');S.flap=p.flap;S.alpha=g('aero/alpha-rad');S.stall=g('aero/stall-hyst-norm')>.5&&S.agl>20;S.horn=S.ias>25&&!S.wow&&(S.alpha>.232||S.stall);S.g=-g('accelerations/Nz')||0;S.gz=g('accelerations/Nz');S.ball=-g('accelerations/Ny')*5;
    if(flight.tour&&gateN<TOUR.length){const t=TOUR[gateN];if(Math.hypot(t[0]-cur.x,t[1]-cur.y,t[2]-cur.z)<185){gateN++;scene.gate(gateN);sound.gate();say(gateN<TOUR.length?`Gate ${gateN} of ${TOUR.length}`:'Last gate. Land on runway 12, just to your left',3)}}
    if(!S.wow&&groundClass(cur.x,cur.z)>1&&S.agl<3)boom('You went into the water.');
    if(touchInfo&&!touchInfo.done&&g('velocities/vg-fps')<8&&S.wow)report();
    if(Math.abs(cur.x)>56000||Math.abs(cur.z)>31500){if(time-shown>20){say('Edge of the map: turn back',4);shown=time}}
    if((msgT-=dt)<0)$('msg').hidden=true;const hn=hint();if($('hint').textContent!==hn)$('hint').textContent=hn;$('nav').textContent=nav();
    if(touch){$('thk').style.bottom=C.thr*100+'%';$('thv').textContent=Math.round(C.thr*100)+'%'}
    sound.update({rpm:S.rpm,thr:C.thr,ias:S.ias,horn:S.horn,alpha:S.alpha})}
  if(!cur)return;const k=mode==='fly'?acc/DT:1,s={x:prev.x+(cur.x-prev.x)*k,y:prev.y+(cur.y-prev.y)*k,z:prev.z+(cur.z-prev.z)*k,psi:lerpA(prev.psi,cur.psi,k),theta:lerpA(prev.theta,cur.theta,k),phi:lerpA(prev.phi,cur.phi,k),rpm:S.rpm||0,flap:S.flap||0,ail:C.roll,el:C.pitch};
  if(mode==='menu')C.look[0]+=dt*.05;scene.draw(s,mode==='menu'?'chase':view,C.look,dt);
  if(mode!=='menu')panel.draw({...S,theta:s.theta,phi:s.phi,hdg:s.psi*DEG,r:p.g('velocities/r-rad_sec'),p:p.g('velocities/p-rad_sec'),ball:S.ball,thr:C.thr,trim:C.trim,wind:curWind()[3],fuel:p.g('propulsion/total-fuel-lbs'),g:Math.abs(S.gz||1),autoRudder:opt.autoRudder,brake:C.brake});
}
function size(){const h=innerHeight,w=innerWidth,menu=mode==='menu';const ph=Math.round(w<620?Math.min(h*.36,w*.62):cl(h*.40,150,350));document.documentElement.style.setProperty('--ph',ph+'px');panel.resize(w,ph);scene.resize(w,h-ph)}

/* ---------- menu, settings, test card ---------- */
function logFps(){if(fps[1]>8000)store.set('perf',Math.round(fps[0]/fps[1]*1000))}
function menu(){mode='menu';scene.gates(null);const pf=store.get('perf',0);$('perf').textContent=pf?`Last flight ran at ${pf} frames a second on this device${pf<45?'. Closing other tabs and programs helps':''}.`:'';sound.mute();$('menu').hidden=false;$('over').hidden=true;$('hud').hidden=true;document.body.classList.remove('flying');const b=store.get('best',{});$('rec').textContent=b.n?`${b.n} landing${b.n>1?'s':''} logged. Best: ${b.land||0} of 3 test standards met.`:''}
function ui(){
  $('flights').replaceChildren(...FLIGHTS.map((f,i)=>{const b=document.createElement('button');b.className=i?'':'main';const n=document.createElement('b'),d=document.createElement('span');n.textContent=f.n;d.textContent=f.d;b.append(n,d);b.onclick=()=>start(f);return b}));
  $('wind').value=opt.wind;for(const k of['autoRudder','pull','hints','sound'])$(k).checked=opt[k];
  $('wind').onchange=e=>{opt.wind=e.target.value;store.set('opt',opt)};for(const k of['autoRudder','pull','hints','sound'])$(k).onchange=e=>{opt[k]=e.target.checked;store.set('opt',opt)};
  $('again').onclick=()=>start(flight);$('tomenu').onclick=menu;$('resume').onclick=pause;$('pause').onclick=pause;$('vw').onclick=nextView;$('ctlb').onclick=()=>{$('menu').hidden=true;ctrl.open()};
  $('runcard').onclick=runCard;
  // touch
  const st=$('stick'),kn=$('knob');let id=null;const mv=e=>{const r=st.getBoundingClientRect(),R=r.width/2;let x=(e.clientX-r.left-R)/R,y=(e.clientY-r.top-R)/R;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}tch.x=x;tch.y=y;kn.style.transform=`translate(${x*R*.62}px,${y*R*.62}px)`};
  st.onpointerdown=e=>{id=e.pointerId;st.setPointerCapture(id);tch.on=true;mv(e)};st.onpointermove=e=>{if(e.pointerId===id)mv(e)};st.onpointerup=st.onpointercancel=()=>{id=null;tch.x=tch.y=0;kn.style.transform='';C.pitch=C.roll=0;tch.on=false};
  const th=$('thr'),tm=e=>{const r=th.getBoundingClientRect();C.thr=cl(1-(e.clientY-r.top)/r.height,0,1)};th.onpointerdown=e=>{th.setPointerCapture(e.pointerId);tm(e)};th.onpointermove=e=>{if(th.hasPointerCapture(e.pointerId))tm(e)};
  const hold=(i,k)=>{const b=$(i);b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);tch[k]=true;b.classList.add('on')};b.onpointerup=b.onpointercancel=()=>{tch[k]=false;b.classList.remove('on')}};hold('brk','brake');
  $('trU').onclick=()=>C.trim=cl(C.trim+.02,-1,1);$('trD').onclick=()=>C.trim=cl(C.trim-.02,-1,1);$('fd').onclick=()=>flap(10);$('fu').onclick=()=>flap(-10);
  if(touch)document.body.classList.add('touch');
  $('gl').onpointerdown=e=>{drag=[e.clientX,e.clientY,...C.look]};addEventListener('pointermove',e=>{if(drag&&mode==='fly'){C.look=[cl(drag[2]+(e.clientX-drag[0])*.005,-2.6,2.6),cl(drag[3]-(e.clientY-drag[1])*.004,-.8,.6)]}});addEventListener('pointerup',()=>{if(drag){drag=null;if(view==='cockpit')C.look=[0,0]}});
}
async function runCard(){const b=$('runcard'),tb=$('card');b.disabled=true;b.textContent='Flying the tests…';let ok=0;tb.replaceChildren();
  for(const [k,n,t,tol,u] of CARD){const tr=tb.insertRow(),cell=(v,c)=>{const d=tr.insertCell();d.textContent=v;if(c)d.className=c;return d};cell(n);const got=cell('…');cell(`${t.toLocaleString()} ±${Math.round(tol*10)/10} ${u}`);const r=cell('');
    await new Promise(q=>setTimeout(q,30));const q=new Plane(mod,files,'c172s'),v=RUN[k](q);q.e.delete();const pass=Math.abs(v-t)<=tol;ok+=pass;got.textContent=(v<20?v.toFixed(1):Math.round(v).toLocaleString());r.textContent=pass?'Pass':'Miss';r.className=pass?'ok':'no'}
  b.disabled=false;b.textContent='Fly the tests again';$('cardsum').textContent=`${ok} of ${CARD.length} passed, flown just now on this device.`;return ok}

(async()=>{try{
  const bin=Uint8Array.from(atob(wasm64),c=>c.charCodeAt(0));mod=await loadJSBSim(factory,bin);
  const low=touch||(navigator.hardwareConcurrency||4)<3;scene=createScene($('gl'),{low});panel=createPanel($('panel'));ctrl=createControls(store,{onClose(){$('menu').hidden=false;$('ctlb').focus()}});document.fonts?.ready.then(()=>panel.redraw());
  ui();const [x,z]=toXZ(42.3135,-83.066),y=height(x,z)+190;prev=cur={x,z,y,psi:.9,theta:.03,phi:-.12};S={rpm:2300,flap:0};C.look=[-.7,0];addEventListener('resize',size);menu();size();$('load').hidden=true;requestAnimationFrame(frame);
  window.WU={ctrl,TOUR,get gateN(){return gateN},input,start,FLIGHTS,C,S,opt,tick,runCard,get mode(){return mode},get p(){return p},get cur(){return cur},get info(){return touchInfo},set view(v){view=v},scene,stop(){frame=()=>{}},keys};
}catch(e){console.error(e);$('load').textContent='Wheels Up could not start: '+(e.message||e)+'. Try a current version of Chrome, Edge, Firefox or Safari.'}})();
