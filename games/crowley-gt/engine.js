// A live engine, one combustion at a time. Runs inside the browser's audio thread, and in Node for tests.
// Each cylinder pushes a pressure pulse into its own bank's pipe; the pipe echoes; the game adds a recorded exhaust afterwards.
const V8X=[0,1,1,0,1,0,0,1];                                   // cross-plane V8: the uneven left/right order is the muscle car burble
export const layout=(n,flat)=>n===8?(flat?[0,1,0,1,0,1,0,1]:V8X):n===4?[0,0,0,0]:Array.from({length:n},(_,i)=>i%2);
let seed=12345;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296},gau=()=>(rnd()+rnd()+rnd()+rnd()-2)*1.0;
export class Engine{
  /* p: cyl, flat, red, pipe (metres), lope, pop, race, bog, rasp, turbo */
  constructor(sr,p){this.sr=sr;Object.assign(this,{cyl:4,flat:false,red:7000,pipe:2.2,lope:.1,pop:.3,race:0,bog:0,rasp:.4,drone:.5},p);const n=this.cyl;this.bank=layout(n,this.flat);
    this.rpm=900;this.tr=900;this.gas=0;this.tg=0;this.cut=0;this.shift=0;this.ph=0;this.fuel=0;this.heat=0;this.rich=0;this.next=0;this.cough=0;this.lastG=0;this.wob=0;this.evts=[];this.burst=0;this.over=0;
    this.t=new Float32Array(n).fill(9);this.a=new Float32Array(n);this.w=new Float32Array(n);this.trim=Array.from({length:n},()=>1+gau()*.07);this.lag=Array.from({length:n},(_,i)=>((i*37%11)/11)*(this.flat||this.race?.12:.95)/1000);
    this.B=[0,1].map(b=>({d:new Float32Array(4096),i:0,lp:0,len:Math.floor(2*this.pipe*(1+b*.045)/520*sr),hp:0,x:0,pop:0,pe:0,pd:0,pn:0,crack:0,cd:0}));this.nz=0;this.nz2=0;this.in1=0;this.in2=0;this.gp=0;this.dc=0;this.dcx=0;this.lvl=0}
  set(o){if(o.rpm!=null)this.tr=Math.max(60,o.rpm);if(o.gas!=null)this.tg=o.gas;if(o.cut&&!(this.ct>0))this.ct=.115;if(o.shift)this.shift=1;if(o.whine!=null)this.wh=o.whine}
  bang(b,a){a*=1.15;const k=this.B[b];k.pe=Math.max(k.pe,a);k.pd=Math.exp(-1/(this.sr*(.003+rnd()*.004+a*.0016)));k.crack=Math.max(k.crack,a);k.cd=Math.exp(-1/(this.sr*(.0012+rnd()*.0016+a*.0006)));this.evts.push(a,b)}
  /* a cylinder opens its exhaust valve */
  fire(c){const f=this.rpm/this.red,b=this.bank[c],load=this.fuel,idle=Math.max(0,1-Math.abs(this.rpm-this.red*.13)/(this.red*.13));let amp;
    if(this.cut||this.off){amp=this.cut?.05+.05*rnd():(.15+.10*rnd()+.10*this.pop*rnd()*rnd())*(.6+.4*f);this.rich=Math.min(1,this.rich+(this.cut?.34:.03)*(this.pop>0?1:0))}
    else{const spread=.05+this.lope*(.75*Math.max(idle,0)+.12*(1-load));amp=(.42+.58*Math.pow(load,.8))*this.trim[c]*(1+gau()*spread);
      if(this.lope>.3&&load<.2&&f<.24&&rnd()<this.lope*.2)amp*=.25;                                     // a missed beat at idle
      if(this.cough>0){this.cough--;amp*=.12+rnd()*.25;this.rich=Math.min(1,this.rich+.3);if(!this.cough&&rnd()<.9)this.bang(b,1.1+rnd()*.9)}
      if(this.relight){this.relight=0;if(this.pop>.05&&rnd()<.55+.45*this.pop)this.bang(b,(1.1+rnd()*1.7)*this.pop*(.5+.5*this.rich)+.35);this.rich*=.4}}
    // unburnt fuel lighting in the hot pipe when you lift
    if(this.off&&this.pop>.04&&this.over>=this.np){const age=this.over,hot=this.heat*Math.min(1,Math.max(0,(f-.22)/.5));
      if(rnd()<Math.min(1,hot*1.3)*(.6+.4*this.pop)){const big=this.first||rnd()<.2*this.pop+.02;this.bang(b,((big?2.5+rnd()*1.9:.5+rnd()*rnd()*1.7)+(this.first?.6:0))*(.35+.65*this.pop)*(.55+.45*hot));this.first=0;
        if(this.burst>0)this.burst--;else if(rnd()<.62)this.burst=1+Math.floor(rnd()*5)}
      this.np=age+(this.burst>0?.016+rnd()*.05:(.03+rnd()*.12)*(1+age*1.15)/(.3+.7*this.pop))}
    this.a[c]=Math.max(.03,amp);this.t[c]=-this.lag[c];this.w[c]=(this.tau||.0011)*(.9+.2*rnd())*(1+.35*(1-f))}
  /* fills out[0] exhaust, out[1] intake and mechanical */
  run(ex,im,N){const sr=this.sr,dt=1/sr,n=this.cyl,kR=1-Math.exp(-dt/.012),kG=1-Math.exp(-dt/.018),B=this.B;
    for(let s=0;s<N;s++){
      this.rpm+=(this.tr-this.rpm)*kR;const jump=this.tg-this.lastG;this.lastG+=(this.tg-this.lastG)*(1-Math.exp(-dt/.09));
      if(this.bog&&jump>.55&&this.rpm<this.red*.42&&!(this.bt>0)){this.bt=1.2;this.cough=2+Math.floor(rnd()*4*this.bog)}if(this.bt>0)this.bt-=dt;
      this.gas+=(this.tg-this.gas)*kG;const f=this.rpm/this.red;this.fuel=this.gas;const off=this.gas<.07&&f>.27;if(off&&!this.off){this.over=0;this.np=.03+rnd()*.06;this.first=this.heat>.5&&f>.5&&this.pop>.3}if(off)this.over+=dt;this.off=off;
      // rev limiter: 70 ms of nothing, then it catches with a bang, for as long as you hold it there
      if(this.ct>0){this.ct-=dt;const k=this.ct>.045?1:0;if(this.cut&&!k)this.relight=1;this.cut=k;if(this.ct<=0&&this.gas>.6&&this.tr>this.red*.93)this.ct=.108+rnd()*.016}else this.cut=0;
      this.heat+=((this.gas*(.25+.75*f)*1.25)-this.heat)*dt/(this.gas*f>this.heat?.55:2.6);if(this.heat>1)this.heat=1;
      if(this.shift){this.shift=0;if(this.race>0&&this.heat>.4&&rnd()<.55+.45*this.race)this.bang(rnd()<.5?0:1,1.0+rnd()*1.3*this.race);else if(this.pop>.55&&this.heat>.5&&rnd()<.6)this.bang(0,.7+rnd()*.8)}
      // crank: two turns per cycle, with the slight surge between firings
      const lo=this.lope*.035*Math.max(0,1-f*4);if(lo&&rnd()<dt*22)this.wt=gau()*lo;this.wob+=((this.wt||0)-this.wob)*dt*14;
      this.ph+=this.rpm*(1+this.wob)/120*dt*n;if(this.ph>=1){this.ph-=1;this.fire(this.next);this.next=(this.next+1)%n}
      let p0=0,p1=0,flow=0;for(let c=0;c<n;c++){let t=this.t[c]+=dt;if(t<0||t>.03)continue;const w=this.w[c],x=t/w;let v=0;if(x<9)v=(Math.exp(-x)-Math.exp(-x*7))*1.55*this.a[c];const h=this.rpm/60*t*2;if(h<1){const q=Math.sin(Math.PI*h);v+=q*q*.16*this.a[c]*(.4+.6*this.gas)}if(this.bank[c])p1+=v;else p0+=v;flow+=v}
      const wn=rnd()*2-1;this.nz+=(wn-this.nz)*.34;this.nz2+=(this.nz-this.nz2)*.07;const hiss=(wn*.35+this.nz)*this.rasp;
      let out=0,cr=0;for(let b=0;b<2;b++){const k=B[b];if(b&&n===4)break;let p=b?p1:p0;
        // flame-front noise rides on each pulse
        p*=1+hiss*(.34+.3*f);if(k.pe>.002){k.pe*=k.pd;p+=k.pe*(1.5+1.5*this.nz*2.2)}
        const j=(k.i-k.len+8192)&4095,e=k.d[j];k.lp+=(e-k.lp)*(.30+.3*f);const x=p-.52*k.lp;k.d[k.i]=x;k.i=(k.i+1)&4095;
        let y=x+.55*e;const h=y-k.x;k.x=y;k.hp=k.hp*.9955+h;                                              // the open end only radiates changes
        let o=k.hp;if(k.crack>.004){k.crack*=k.cd;cr+=k.crack*(wn*.8+.6*(this.nz*1.6)+.35)}out+=o*(b?.92:1)}
      // hard pressure waves steepen: this is the snarl at full throttle
      const dr=1.0+1.5*this.gas+.35*f;let y=out*dr/(n===4?1.05:n>=10?1.75:1.45);y=y>0?y/(1+.42*y):y/(1-.62*y);
      ex[s]=y*(.86+.05*this.gas+.16*f)+cr*.62;
      // intake roar and valve gear
      const ig=this.gas*(.35+.65*f);this.in1+=(flow*ig-this.in1)*.09;this.in2+=(this.in1-this.in2)*.012;let m=(this.in1-this.in2)*1.15+(this.nz-this.nz2)*ig*.2+this.nz2*ig*.5;
      const tk=Math.abs(this.ph-.5);m+=wn*Math.max(0,.02-tk)*1.3*(1-.5*f);if(this.race&&this.wh){this.gp=(this.gp+this.wh*dt)%1;m+=(Math.sin(6.2832*this.gp)+.45*Math.sin(12.566*this.gp+.4))*.055*this.race*(.45+.55*this.gas)}
      im[s]=m}
  }}
if(typeof registerProcessor==='function')registerProcessor('crowley-engine',class extends AudioWorkletProcessor{
  constructor(o){super();this.e=new Engine(sampleRate,o.processorOptions);this.live=true;this.port.onmessage=m=>{if(m.data==='stop')this.live=false;else this.e.set(m.data)}}
  process(_,o){this.e.run(o[0][0],o[1][0],o[0][0].length);if(this.e.evts.length){this.port.postMessage(this.e.evts.splice(0))}return this.live}});
