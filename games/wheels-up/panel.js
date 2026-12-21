// Wheels Up: the instrument panel. Classic six-pack in its standard positions, plus tachometer and levers.
const TAU=Math.PI*2,rad=d=>(d-90)*Math.PI/180,cl=(v,a,b)=>Math.min(b,Math.max(a,v));
const FONT='"B612",Arial,sans-serif';
const asiA=v=>v<40?v*.75:30+(v-40)/140*300; // knots -> dial degrees
export function createPanel(cv){
  const g=cv.getContext('2d');let W=0,H=0,dpr=1,bg=null,L=null;
  function face(c,x,y,r){let q=c.createRadialGradient(x,y,r*.9,x,y,r*1.09);q.addColorStop(0,'#0c0d0e');q.addColorStop(.5,'#5d6166');q.addColorStop(.75,'#2a2c2f');q.addColorStop(1,'#141516');c.fillStyle=q;c.beginPath();c.arc(x,y,r*1.09,0,TAU);c.fill();c.fillStyle='#101214';c.beginPath();c.arc(x,y,r*.98,0,TAU);c.fill()}
  const tick=(c,x,y,r,a,l,w,col='#f2f2ee')=>{const k=rad(a);c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x+Math.cos(k)*r*.94,y+Math.sin(k)*r*.94);c.lineTo(x+Math.cos(k)*r*(.94-l),y+Math.sin(k)*r*(.94-l));c.stroke()};
  const txt=(c,s,x,y,z,col='#f2f2ee',al='center',b='')=>{c.fillStyle=col;c.font=`${b} ${z}px ${FONT}`;c.textAlign=al;c.textBaseline='middle';c.fillText(s,x,y)};
  const at=(c,s,x,y,r,a,k,z)=>txt(c,s,x+Math.cos(rad(a))*r*k,y+Math.sin(rad(a))*r*k,z);
  const arc=(c,x,y,r,a,b,col,w)=>{c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.arc(x,y,r,rad(a),rad(b));c.stroke()};
  const needle=(x,y,r,a,l,w,col='#fff')=>{g.save();g.translate(x,y);g.rotate(a*Math.PI/180);g.fillStyle=col;g.beginPath();g.moveTo(-w,r*.16);g.lineTo(-w*.8,-r*l*.8);g.lineTo(0,-r*l);g.lineTo(w*.8,-r*l*.8);g.lineTo(w,r*.16);g.fill();g.fillStyle='#2a2c2f';g.beginPath();g.arc(0,0,r*.09,0,TAU);g.fill();g.restore()};
  function layout(){const pad=8,rowH=(H-pad*2)/2,narrow=W<620;const side=narrow?Math.max(78,W*.22):Math.min(260,W*.22);const s=Math.min(rowH,(W-pad*2-side*(narrow?1:2))/3),r=s*.44;
    const cx=narrow?(W-side)/2:W/2,p=(i,j)=>[cx+(i-1)*s,H/2+(j-.5)*Math.min(rowH,s*1.02)];
    L={r,asi:p(0,0),ai:p(1,0),alt:p(2,0),tc:p(0,1),hi:p(1,1),vsi:p(2,1),narrow,side,rx:narrow?W-side/2-4:cx+1.5*s+Math.min(rowH*.5,side*.45)+10,rr:narrow?Math.min(side*.42,rowH*.4):Math.min(rowH*.46,side*.42),lx:narrow?0:cx-1.5*s-side*.5-6,rowH}}
  function statics(){bg=document.createElement('canvas');bg.width=W*dpr;bg.height=H*dpr;const c=bg.getContext('2d');c.scale(dpr,dpr);
    let q=c.createLinearGradient(0,0,0,H);q.addColorStop(0,'#8e9499');q.addColorStop(.06,'#b9bec2');q.addColorStop(.5,'#9da3a8');q.addColorStop(1,'#73797e');c.fillStyle=q;c.fillRect(0,0,W,H);
    let s=7;const rn=()=>(s=s*16807%2147483647)/2147483647;for(let y=0;y<H;y+=.8){c.fillStyle=`rgba(${rn()<.5?'255,255,255':'20,24,28'},${rn()*.085})`;c.fillRect(rn()*W*.4-W*.2,y,W*(.6+rn()*.8),.8)}
    c.fillStyle='#1c1e20';c.fillRect(0,0,W,4);
    for(const [x,y] of[[12,14],[W-12,14],[12,H-12],[W-12,H-12]]){c.fillStyle='#6b7075';c.beginPath();c.arc(x,y,4.5,0,TAU);c.fill();c.strokeStyle='#33373a';c.lineWidth=1.2;c.beginPath();c.moveTo(x-3,y-2);c.lineTo(x+3,y+2);c.stroke()}
    const r=L.r,f=Math.max(8,r*.17);let x,y;
    [x,y]=L.asi;face(c,x,y,r);arc(c,x,y,r*.90,asiA(48),asiA(129),'#2fa84f',r*.07);arc(c,x,y,r*.90,asiA(129),asiA(163),'#f0c419',r*.07);arc(c,x,y,r*.82,asiA(40),asiA(85),'#fff',r*.06);for(let v=40;v<=180;v+=10){tick(c,x,y,r,asiA(v),v%20?.09:.15,1.4);if(v%20==0)at(c,v,x,y,r,asiA(v),.60,f)}tick(c,x,y,r,asiA(163),.2,3,'#e5342b');txt(c,'knots',x,y-r*.28,f*.8,'#c9ccce');
    [x,y]=L.alt;face(c,x,y,r);for(let i=0;i<50;i++)tick(c,x,y,r,i*7.2,i%5?.07:.14,i%5?1:1.6);for(let i=0;i<10;i++)at(c,i,x,y,r,i*36,.66,f*1.15);txt(c,'altitude',x,y+r*.36,f*.75,'#c9ccce');
    [x,y]=L.vsi;face(c,x,y,r);for(let i=-20;i<=20;i+=1)if(i%5==0||Math.abs(i)<10)tick(c,x,y,r,270+i*8.6,i%5?.07:.14,i%5?1:1.6);for(const n of[0,5,10,15,20])for(const sg of n?[-1,1]:[1])at(c,n,x,y,r,270+sg*n*8.6,.64,f);txt(c,'100 ft/min',x+r*.12,y-r*.22,f*.72,'#c9ccce');
    [x,y]=L.tc;face(c,x,y,r);for(const a of[-20,0,20])for(const o of[90,270])tick(c,x,y,r,o+a,.13,2.4);txt(c,'turn',x,y+r*.72,f*.72,'#c9ccce');txt(c,'L',x-r*.72,y+r*.52,f*.8);txt(c,'R',x+r*.72,y+r*.52,f*.8);c.fillStyle='#e9e7df';c.beginPath();c.roundRect(x-r*.5,y+r*.34,r,r*.2,r*.1);c.fill();c.fillStyle='#111';c.fillRect(x-r*.12,y+r*.34,1.5,r*.2);c.fillRect(x+r*.12-1.5,y+r*.34,1.5,r*.2);
    [x,y]=L.ai;face(c,x,y,r);[x,y]=L.hi;face(c,x,y,r);
    {const R=L.rr,X=L.rx,Y=H/2-L.rowH*.5;face(c,X,Y,R);const a=v=>-120+v/35*240;arc(c,X,Y,R*.88,a(21),a(27),'#2fa84f',R*.09);for(let i=0;i<=35;i+=1)if(i%5==0)tick(c,X,Y,R,a(i),.15,1.5);for(const i of[0,10,20,30])at(c,i,X,Y,R,a(i),.58,Math.max(8,R*.2));tick(c,X,Y,R,a(27),.2,3,'#e5342b');txt(c,'RPM ×100',X,Y+R*.62,Math.max(7,R*.16),'#c9ccce')}}
  return{resize(w,h){W=w;H=h;dpr=Math.min(devicePixelRatio||1,2);cv.width=w*dpr;cv.height=h*dpr;layout();statics()},redraw(){if(W)statics()},
   draw(s){if(!bg)return;g.setTransform(1,0,0,1,0,0);g.drawImage(bg,0,0);g.setTransform(dpr,0,0,dpr,0,0);const r=L.r,f=Math.max(8,r*.17);let x,y;
    [x,y]=L.asi;needle(x,y,r,asiA(cl(s.ias,0,185)),.84,r*.055);
    [x,y]=L.alt;needle(x,y,r,s.alt/10000*360,.50,r*.085);needle(x,y,r,s.alt%1000/1000*360,.86,r*.05);
    [x,y]=L.vsi;needle(x,y,r,270+cl(s.vs/100,-20,20)*8.6,.84,r*.05);
    // attitude
    [x,y]=L.ai;g.save();g.beginPath();g.arc(x,y,r*.96,0,TAU);g.clip();g.translate(x,y);g.rotate(-s.phi);const pp=r/26,o=s.theta*57.3*pp;g.fillStyle='#3d86c6';g.fillRect(-r*2,-r*3,r*4,r*3+o);g.fillStyle='#7a5230';g.fillRect(-r*2,o,r*4,r*4);g.strokeStyle='#fff';g.lineWidth=1.8;g.beginPath();g.moveTo(-r*2,o);g.lineTo(r*2,o);g.stroke();g.lineWidth=1.3;for(const d of[-20,-10,10,20]){const Y=o-d*pp;if(Math.abs(Y)<r*.72){g.beginPath();g.moveTo(-r*.24,Y);g.lineTo(r*.24,Y);g.stroke()}}
      g.fillStyle='#fff';for(const a of[-60,-30,-20,-10,0,10,20,30,60]){g.save();g.rotate(a*Math.PI/180);g.fillRect(-1,-r*.95,2,r*(a%30?.07:.13));g.restore()}g.restore();
      g.fillStyle='#f59a23';g.fillRect(x-r*.55,y-1.8,r*.36,3.6);g.fillRect(x+r*.19,y-1.8,r*.36,3.6);g.beginPath();g.arc(x,y,2.6,0,TAU);g.fill();g.beginPath();g.moveTo(x,y-r*.80);g.lineTo(x-r*.06,y-r*.68);g.lineTo(x+r*.06,y-r*.68);g.fill();
    // turn coordinator
    [x,y]=L.tc;g.save();g.translate(x,y);g.rotate(cl((s.r*.8+s.p*.35)*57.3/3*20,-38,38)*Math.PI/180);g.fillStyle='#fff';g.fillRect(-r*.68,-2,r*1.36,4);g.fillRect(-r*.2,-r*.17,r*.4,3);g.beginPath();g.arc(0,0,r*.12,0,TAU);g.fill();g.restore();g.fillStyle='#141414';g.beginPath();g.arc(x+cl(s.ball,-1,1)*r*.38,y+r*.44,r*.09,0,TAU);g.fill();
    // heading
    [x,y]=L.hi;g.save();g.translate(x,y);g.rotate(-s.hdg*Math.PI/180);for(let a=0;a<360;a+=10){g.save();g.rotate(a*Math.PI/180);g.fillStyle='#f2f2ee';g.fillRect(-.8,-r*.94,1.6,r*(a%30?.08:.14));if(a%30==0)txt(g,['N',3,6,'E',12,15,'S',21,24,'W',30,33][a/30],0,-r*.67,f);g.restore()}g.restore();g.fillStyle='#f59a23';g.beginPath();g.moveTo(x,y-r*.44);g.lineTo(x-r*.05,y-r*.1);g.lineTo(x-r*.32,y+r*.06);g.lineTo(x-r*.05,y+r*.08);g.lineTo(x-r*.12,y+r*.36);g.lineTo(x+r*.12,y+r*.36);g.lineTo(x+r*.05,y+r*.08);g.lineTo(x+r*.32,y+r*.06);g.lineTo(x+r*.05,y-r*.1);g.fill();
    needle(L.rx,H/2-L.rowH*.5,L.rr,-120+cl(s.rpm/100,0,35)/35*240,.82,L.rr*.05);
    // levers
    const lever=(X,Y,h,v,name,val,col)=>{g.fillStyle='#17191b';g.beginPath();g.roundRect(X-4,Y,8,h,4);g.fill();const ky=Y+h*(1-v);g.fillStyle=col;g.strokeStyle='#0d0e0f';g.lineWidth=1.2;g.beginPath();g.roundRect(X-12,ky-6,24,12,4);g.fill();g.stroke();const z=L.narrow?9:12;txt(g,val,X,Y+h+z*1.1,z,'#101214','center','bold');txt(g,name,X,Y+h+z*2.2,z*.95,'#24282b')};
    const n=L.narrow,Y=H/2+(n?8:14),h=H/2-(n?48:58),X=L.rx,dx=n?25:Math.min(58,L.side*.27);
    lever(X-dx,Y,h,s.thr,'power',Math.round(s.thr*100)+'%','#e8e8e4');lever(X,Y,h,1-s.flap/30,'flaps',Math.round(s.flap)+'°','#e8e8e4');lever(X+dx,Y,h,.5+s.trim*.5,'trim',(Math.abs(s.trim)<.005?'0':(s.trim>0?'▲':'▼')+Math.round(Math.abs(s.trim)*100)),'#c98a2b');
    if(!n){const z=13,lx=L.lx-L.side*.42;let yy=H*.17;const row=(a,b,c='#101214')=>{txt(g,a,lx,yy,z,'#33383c','left');txt(g,b,lx+L.side*.84,yy,z+1,c,'right','bold');yy+=H*.125};
      row('Wind',s.wind);row('Height above ground',Math.round(s.agl)+' ft');row('Fuel',Math.round(s.fuel/6)+' US gal');row('Load',s.g.toFixed(1)+' g');row('Steady hands',s.autoRudder?'on':'off');row('Brakes',s.brake>.05?'on':'off',s.brake>.05?'#a11f17':'#101214')}
    if(s.horn){const w=n?70:120;g.fillStyle='#c4261d';const [ax,ay]=L.ai;g.beginPath();g.roundRect(ax-w/2,H/2-9,w,18,4);g.fill();txt(g,'STALL',ax,H/2+.5,12,'#fff','center','bold')}}}
}
