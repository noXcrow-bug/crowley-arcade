// Wheels Up: thin wrapper around JSBSim (WebAssembly). Runs the same in the browser and in Node tests.
export const BRAKE=.42; // full pedal = handbook maximum-effort stop
export const DT=1/120;
export async function loadJSBSim(factory,wasmBinary){
  return factory({wasmBinary,print(){},printErr(){}});
}
// Indicated vs calibrated airspeed. Anchored to the handbook stall figures (48 KIAS = 53 KCAS clean, 40 KIAS = 48 KCAS full flap).
const CAL=[[0,[[0,0],[30,42],[48,53],[60,62],[70,70],[80,78.5],[100,98],[126,122],[163,157],[250,241]]],
           [30,[[0,0],[30,42],[40,48],[50,56],[60,63.5],[70,72],[85,86],[250,253]]]];
const interp=(t,x,a,b)=>{let i=1;while(i<t.length-1&&t[i][a]<x)i++;const p=t[i-1],q=t[i];return p[b]+(q[b]-p[b])*(x-p[a])/(q[a]-p[a])};
export const casToIas=(cas,flap)=>{const k=Math.min(1,flap/30),c=Math.max(0,cas);return interp(CAL[0][1],c,1,0)*(1-k)+interp(CAL[1][1],c,1,0)*k};
export const iasToCas=(ias,flap)=>{const k=Math.min(1,flap/30);return interp(CAL[0][1],ias,0,1)*(1-k)+interp(CAL[1][1],ias,0,1)*k};

export class Plane{
  constructor(mod,files,name){
    const fs=mod.FS,mk=p=>{let c='';for(const s of p.split('/').filter(Boolean)){c+='/'+s;if(!fs.analyzePath(c).exists)fs.mkdir(c)}};
    for(const [f,t] of Object.entries(files)){mk('/run/'+f.slice(0,f.lastIndexOf('/')));fs.writeFile('/run/'+f,t)}
    mk('/run/systems');mk('/run/output');
    const e=this.e=new mod.FGFDMExec();
    e.SetRootDir('/run');e.SetAircraftPath('aircraft');e.SetEnginePath('engine');e.SetSystemsPath('systems');e.SetOutputPath('output');
    if(!e.LoadModel(name,true))throw Error('Aircraft model failed to load');
    e.Setdt(DT);
    this.s('wheelsup/engine-pull',0); // must exist before the first step: 0 = no propeller pull, 1 = the real thing
  }
  g(p){return this.e.GetPropertyValue(p)}
  s(p,v){this.e.SetPropertyValue(p,v)}
  // o: lat, lon, hdg, elev (ft), agl (ft), kcas, theta, running, lbs (total weight), fuel (lb per tank)
  reset(o){
    const s=(p,v)=>this.s(p,v);
    const fuel=o.fuel??159,load=Math.max(0,(o.lbs??2550)-1663-2*fuel);
    // seats fill front first
    const seat=[Math.min(load,190)];seat.push(Math.min(load-seat[0],190));const rest=load-seat[0]-seat[1];
    seat.forEach((w,i)=>s(`inertia/pointmass-weight-lbs[${i}]`,w));s('inertia/pointmass-weight-lbs[2]',rest/2);s('inertia/pointmass-weight-lbs[3]',rest/2);s('inertia/pointmass-weight-lbs[4]',0);
    s('ic/lat-geod-deg',o.lat??42.27);s('ic/long-gc-deg',o.lon??-82.95);s('ic/terrain-elevation-ft',o.elev??0);
    s('ic/h-agl-ft',o.agl??4);s('ic/psi-true-deg',o.hdg??90);s('ic/phi-deg',0);s('ic/theta-deg',o.theta??0);
    s('ic/vc-kts',o.kcas??0);s('ic/gamma-deg',0);s('ic/p-rad_sec',0);s('ic/q-rad_sec',0);s('ic/r-rad_sec',0);
    if(o.theta!=null)s('ic/theta-deg',o.theta);
    this.e.RunIC();
    s('propulsion/tank[0]/contents-lbs',fuel);s('propulsion/tank[1]/contents-lbs',fuel);
    s('fcs/mixture-cmd-norm',1);s('fcs/throttle-cmd-norm',0);s('propulsion/magneto_cmd',3);
    if(o.running!==false)s('propulsion/set-running',-1);
    for(const p of['elevator','aileron','rudder','flap'])s(`fcs/${p}-cmd-norm`,0);
    s('fcs/pitch-trim-cmd-norm',0);s('fcs/steer-cmd-norm',0);this.brakes(0);
  }
  brakes(l,r=l){this.s('fcs/left-brake-cmd-norm',l*BRAKE);this.s('fcs/right-brake-cmd-norm',r*BRAKE);}
  step(){return this.e.Run()}
  get flap(){return this.g('fcs/flap-pos-deg')}
  get ias(){return casToIas(this.g('velocities/vc-kts'),this.flap)}
}
