// Automated test pilot: flies the Cessna 172S test card on the real physics engine.
import {iasToCas,DT} from './fdm.js?v=2';
const cl=(x,a,b)=>Math.min(b,Math.max(a,x)),R=57.29578;
export class Pilot{ // simple autopilot used only for tests
  constructor(p){this.p=p;this.i=0;this.th=null}
  wings(){const p=this.p,b=p.g('aero/beta-rad');
    p.s('fcs/aileron-cmd-norm',cl(-p.g('attitude/phi-rad')*2-p.g('velocities/p-rad_sec')*.6,-1,1));
    this.ri=cl((this.ri||0)-b*DT*3,-1,1);p.s('fcs/rudder-cmd-norm',cl(-b*2+this.ri+p.g('velocities/r-rad_sec')*1.5,-1,1))}
  pitch(t){const p=this.p,e=t-p.g('attitude/theta-rad');this.i=cl(this.i+e*DT*1.5,-1,1);p.s('fcs/elevator-cmd-norm',cl(-(e*3.5+this.i*1.6)+p.g('velocities/q-rad_sec')*1.4,-1,1))}
  speed(ias){const p=this.p,v=p.ias;if(this.th==null){this.th=p.g('attitude/theta-rad');this.v=v}
    const dv=(v-this.v)/DT;this.v=v;this.dv=(this.dv||0)*.98+dv*.02;
    this.th=cl(this.th+((v-ias)*.006+this.dv*.02)*DT,-.35,.35);this.pitch(this.th+(v-ias)*.008)}
  alt(h){const p=this.p,vs=cl((h-p.g('position/h-sl-ft'))*.12,-12,12)-p.g('velocities/h-dot-fps');
    this.th=cl((this.th??p.g('attitude/theta-rad'))+vs*.0025*DT*4,-.2,.2);this.pitch(this.th+vs*.004)}
}
const air=(p,ias,h,o={})=>{p.reset({elev:0,agl:h,kcas:iasToCas(ias,0),theta:o.theta??3,...o});return new Pilot(p)};
export function stall(p,flap){const a=air(p,flap?65:70,3000);p.s('fcs/flap-cmd-norm',flap/30);p.s('fcs/throttle-cmd-norm',0);
  let v=flap?62:68,min=99,h=0,t=0;const h0=()=>p.g('position/h-sl-ft');let q0;
  for(let i=0;i<120*90;i++){t+=DT;if(t<8)a.speed(v);else{v-=DT;a.speed(v)}a.wings();p.step();
    if(t>8){min=Math.min(min,p.ias);if(p.g('aero/stall-hyst-norm')>.5||(p.g('aero/alpha-rad')>.285))break}}
  return p.ias}
export function climb(p,ias){const a=air(p,ias,200,{theta:8});p.s('fcs/throttle-cmd-norm',1);let h,t0;
  for(let i=0;i<120*50;i++){a.speed(ias);a.wings();p.step();if(i==120*25)h=p.g('position/h-sl-ft')}
  return (p.g('position/h-sl-ft')-h)/25*60*1.0}
export function glide(p,ias){const a=air(p,ias,4500,{theta:-2});p.s('propulsion/magneto_cmd',0);p.s('fcs/mixture-cmd-norm',0);let h,x=0;
  for(let i=0;i<120*60;i++){a.speed(ias);a.wings();p.step();if(i==120*30)h=p.g('position/h-sl-ft');if(i>120*30)x+=p.g('velocities/vg-fps')*DT}
  return x/(h-p.g('position/h-sl-ft'))}
export function cruise(p,h,hp){const a=air(p,105,h,{theta:1});let th=.8;
  for(let i=0;i<120*150;i++){if(hp){th=cl(th+(hp-p.g('propulsion/engine/power-hp'))*.004*DT,.1,1);p.s('fcs/mixture-cmd-norm',.75)}else th=1;p.s('fcs/throttle-cmd-norm',th);a.alt(h);a.wings();p.step()}
  return {kt:p.g('velocities/vt-fps')/1.68781,rpm:p.g('propulsion/engine/engine-rpm'),hp:p.g('propulsion/engine/power-hp')}}
const wow=p=>p.g('gear/unit[1]/WOW')||p.g('gear/unit[2]/WOW');
export function takeoff(p){p.reset({agl:3.6,hdg:0});const a=new Pilot(p);p.s('fcs/flap-cmd-norm',1/3);p.brakes(1);let x=0,rpm=0;
  for(let i=0;i<120*60;i++){if(i>120*5)p.s('fcs/throttle-cmd-norm',cl((i-600)/120,0,1));if(i==120*9){p.brakes(0);rpm=p.g('propulsion/engine/engine-rpm')}
    const r=i>=120*9;p.s('fcs/rudder-cmd-norm',cl((p.g('attitude/psi-rad')>Math.PI?p.g('attitude/psi-rad')-2*Math.PI:p.g('attitude/psi-rad'))*6+p.g('velocities/r-rad_sec')*3,-1,1));p.s('fcs/steer-cmd-norm',-p.g('fcs/rudder-cmd-norm')*.3);
    if(p.ias>45)a.pitch(10.5/R);else p.s('fcs/elevator-cmd-norm',-.15);
    p.s('fcs/aileron-cmd-norm',cl(-p.g('attitude/phi-rad')*2,-1,1));
    p.step();if(r){x+=p.g('velocities/vg-fps')*DT;if(!wow(p)&&p.ias>48)return{ft:x,ias:p.ias,rpm}}}
  return{ft:x,ias:p.ias,rpm}}
export function landing(p){p.reset({agl:3.7,hdg:0,kcas:iasToCas(42,30),theta:4});p.s('fcs/flap-cmd-norm',1);p.s('fcs/flap-pos-deg',30);let x=0,down=0,v0;
  for(let i=0;i<120*40;i++){p.s('fcs/aileron-cmd-norm',cl(-p.g('attitude/phi-rad')*2,-1,1));
    const psi=p.g('attitude/psi-rad');p.s('fcs/rudder-cmd-norm',cl((psi>Math.PI?psi-2*Math.PI:psi)*6+p.g('velocities/r-rad_sec')*3,-1,1));
    p.step();if(!down&&wow(p)){down=1;v0=p.ias}if(down){p.brakes(1);p.s('fcs/elevator-cmd-norm',-.8);p.s('fcs/flap-cmd-norm',0);const v=p.g('velocities/vg-fps');x+=v*DT;if(v<1)break}}
  return{ft:x,ias:v0}}
const peak=(f,xs)=>{const y=xs.map(f);let i=y.indexOf(Math.max(...y));i=cl(i,1,xs.length-2);const[a,b,c]=[y[i-1],y[i],y[i+1]],h=xs[i+1]-xs[i];
  return{x:xs[i]+h*(a-c)/(2*(a-2*b+c)),y:Math.max(...y)}};
export const CARD=[
 ['stall0','Stall, flaps up',48,2,'KIAS'],['stall30','Stall, full flaps',40,2,'KIAS'],['vy','Best climb speed',74,3,'KIAS'],
 ['roc','Climb rate, sea level',730,50,'ft/min'],['vg','Best glide speed',68,3,'KIAS'],['cruise','Cruise, 75% power, 8,500 ft',124,4,'KTAS'],
 ['to','Takeoff ground roll',960,96,'ft'],['ldg','Landing ground roll',575,57.5,'ft'],
 // extra honesty checks: not on the plan's card, but they stop the fit from cheating
 ['ld','Engine-out glide ratio',9.1,1,'to 1'],['vmax','Top speed, sea level',126,5,'KTAS']];
export const RUN={stall0:p=>stall(p,0),stall30:p=>stall(p,30),vy:p=>peak(v=>climb(p,v),[60,67,74,81,88]).x,roc:p=>climb(p,74),
 vg:p=>peak(v=>glide(p,v),[56,62,68,74,80]).x,cruise:p=>cruise(p,8500,135).kt,to:p=>takeoff(p).ft,ldg:p=>landing(p).ft,ld:p=>glide(p,68),vmax:p=>cruise(p,100,0).kt};
