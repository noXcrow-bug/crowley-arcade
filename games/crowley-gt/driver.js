// Computer drivers. They push the same pedals and turn the same wheel as you do.
import {clamp,lerp,wrapA} from './track.js';
export function think(c,T,V,cars,dt,env){
  const S=c.S,n=T.n,L=c.loc,v=Math.max(0,c.vx),d=c.ai;d.t=(d.t||0)+dt;
  const at=k=>((L.i+Math.round(k/T.ds))%n+n)%n;
  /* traffic: pick a side to pass on, and leave room */
  let off=d.off||0,want=0,cap=1e9;
  for(const o of cars){if(o===c||o.gone)continue;let ds=(o.loc.i-L.i)*T.ds;if(ds>T.L/2)ds-=T.L;if(ds<-T.L/2)ds+=T.L;const dl=o.loc.lat-L.lat,w=(S.wid+o.S.wid)/2;
    if(ds>0&&ds<6+v*.7){const cl=v-o.vx;if(Math.abs(dl)<w+.5){if(ds>5.2||cl>1){const room=T.w-1.2,side=o.loc.lat>0?-1:1,tl=clamp(o.loc.lat+side*(w+.8),-room,room);want=tl-T.O[at(ds*.7+4)]}if(ds<S.len+1.8+Math.max(0,cl)*.5)cap=Math.min(cap,o.vx+Math.max(-1,(ds-S.len-.6)*.8))}}
    else if(Math.abs(ds)<=S.len+.6&&Math.abs(dl)<w+1.1)want+=-Math.sign(dl||1)*(w+1.1-Math.abs(dl))*1.6}
  off+=clamp(want-off,-dt*(want?5.5:1.6),dt*(want?5.5:1.6));d.off=off;
  /* mistakes: weaker drivers run a little wide now and then */
  if(d.err>0){if(!(d.next>d.t)){d.next=d.t+6+Math.random()*16/d.err;d.w=(Math.random()-.5)*2*d.err}off+=(d.w||0)*Math.max(0,1-(d.next-d.t)/4)}
  const ld=5+v*.42,j=at(ld),lim=T.w-1.05,lat=clamp(T.O[j]+off,-lim,lim),tx=T.X[j]-Math.sin(T.H[j])*lat,tz=T.Z[j]+Math.cos(T.H[j])*lat;
  const al=wrapA(Math.atan2(tz-c.z,tx-c.x)-c.h),dist=Math.hypot(tx-c.x,tz-c.z);
  let st=Math.atan(2*S.wb*Math.sin(al)/dist)*(1+v*v*.00042)+al*.12;const beta=Math.atan2(c.vy,Math.max(4,c.vx));st+=beta*.75-(c.r-2*v*Math.sin(al)/dist)*.05;
  /* do not ask the front tires for more than they have */
  const pk=S.pk*(T.base[L.i]?1.9:1.12),fa=Math.atan2(c.vy+c.r*S.a,Math.max(4,v));st=clamp(st,fa-pk,fa+pk);
  c.in.steer+=clamp(st/S.lock-c.in.steer,-dt*7,dt*7);c.in.steer=clamp(c.in.steer,-1,1);
  /* speed */
  const pw=clamp(1-(S.kw/S.m*1000-260)/900,.45,1);const k=d.k,vt=Math.min(cap,V[at(v*.06)]*k,V[at(v*.28+2)]*k+ (v>8?1.4:3)),e=vt-v;let gas=0,brake=0;
  if(e>-.25)gas=clamp(.35+e*.55,0,Math.abs(st)>.05&&S.drv!=='fwd'?clamp(pw+v*.006,0,1):1);else if(e<-.6)brake=clamp((-e-.4)*.32,0,1);
  const sl=Math.abs(fa-st)/S.pk;if(sl>1.25&&!T.base[L.i])gas*=.45;if(Math.abs(beta)>.2&&!T.base[L.i])gas*=.4;
  c.in.gas+=clamp(gas-c.in.gas,-dt*9,dt*5);c.in.brake+=clamp(brake-c.in.brake,-dt*12,dt*9);if(c.in.brake>.02)c.in.gas=0;c.in.clutch=0;c.in.hb=0;
  /* stuck? back out */
  if(v<1.2&&env.go){d.st=(d.st||0)+dt;if(d.st>2.5){d.rev=1.4;d.st=0}}else if(v>3)d.st=0;
  if(d.rev>0){d.rev-=dt;c.gear=-1;c.as.auto=false;c.in.gas=.6;c.in.brake=0;c.in.steer=-clamp(wrapA(T.H[L.i]-c.h)*2,-1,1);if(d.rev<=0){c.as.auto=true;c.gear=1}}
}
