// Every number worth changing lives here: cars, parts, prices, events, rivals.
import {makeTrack,clamp,lerp} from './track.js';
import {buildSpec,speedProfile,newCar,placeCar,stepCar} from './phys.js';
export const CLASSES=['D','C','B','A','S'],CAP={D:399,C:549,B:699,A:849,S:999},LOW={D:200,C:400,B:550,A:700,S:850};
/* m kg, kw power, red redline, top km/h, fd weight on the front, h centre of gravity, mu grip, pk slip angle at peak grip, ts how much of the power is turbo */
export const CARS=[
 {id:'beaver',name:'Beaver 1.6',type:'Hatchback',cls:'D',drv:'fwd',price:8000,m:985,kw:82,red:6800,top:185,g:5,cyl:4,wb:2.40,tw:1.42,fd:.61,h:.50,mu:.98,pk:.150,cda:.66,cla:.02,len:3.8,wid:1.66,body:'hatch',col:'#c8402c',about:'Cheap, light and cheerful. It pushes wide if you rush the corner.'},
 {id:'loon',name:'Loon Roadster',type:'Convertible',cls:'D',drv:'rwd',price:11000,m:960,kw:94,red:7200,top:195,g:5,cyl:4,wb:2.27,tw:1.42,fd:.51,h:.44,mu:1.0,pk:.145,cda:.68,cla:.02,len:3.9,wid:1.67,body:'roadster',col:'#2d6da8',about:'Perfectly balanced. The best car to learn on, because it tells you everything.'},
 {id:'hauler',name:'Tamarack Hauler',type:'Pickup',cls:'D',drv:'rwd',price:14000,m:1620,kw:172,red:5200,top:180,g:5,cyl:8,wb:3.0,tw:1.6,fd:.58,h:.62,mu:.96,pk:.165,cda:1.05,cla:-.05,len:5.1,wid:1.92,body:'pickup',col:'#4d6b4a',about:'A big V8 and an empty bed. Leans, slides and makes you laugh.'},
 {id:'kestrel',name:'Kestrel S',type:'Hot hatch',cls:'C',drv:'fwd',price:22000,m:1190,kw:158,red:7600,top:240,g:6,cyl:4,wb:2.58,tw:1.52,fd:.62,h:.47,mu:1.10,pk:.135,cda:.68,cla:.06,len:4.1,wid:1.76,body:'hatch',col:'#f0b323',about:'Revs forever and turns in hard. Lift off to tuck the nose in.'},
 {id:'moraine',name:'Moraine Turbo',type:'Rally sedan',cls:'C',drv:'awd',price:27000,m:1390,kw:196,red:6800,top:235,g:6,cyl:4,ts:.32,wb:2.62,tw:1.53,fd:.58,h:.48,mu:1.08,pk:.140,cda:.72,cla:.08,len:4.4,wid:1.78,body:'sedan',col:'#1f4fa3',about:'All-wheel drive and a big turbo. Unbeatable on gravel and snow.'},
 {id:'ironwood',name:'Ironwood 5.0',type:'Muscle car',cls:'C',drv:'rwd',price:32000,m:1590,kw:262,red:6500,top:250,g:6,cyl:8,wb:2.74,tw:1.6,fd:.55,h:.50,mu:1.06,pk:.150,cda:.76,cla:.02,len:4.75,wid:1.9,body:'muscle',col:'#1c1d20',about:'Thunder in a straight line. Be gentle with the gas out of corners.'},
 {id:'heron',name:'Heron R',type:'Sports coupe',cls:'B',drv:'rwd',price:48000,m:1370,kw:268,red:8000,top:275,g:6,cyl:6,wb:2.58,tw:1.58,fd:.52,h:.45,mu:1.18,pk:.122,cda:.68,cla:.22,len:4.4,wid:1.85,body:'coupe',col:'#b9bec4',about:'The all-rounder. Fast everywhere and hard to upset.'},
 {id:'blackfly',name:'Blackfly GT',type:'Mid-engine',cls:'B',drv:'rwd',price:58000,m:1090,kw:228,red:8200,top:265,g:6,cyl:4,ts:.15,wb:2.42,tw:1.55,fd:.41,h:.40,mu:1.22,pk:.114,cda:.62,cla:.3,len:4.1,wid:1.82,body:'mid',col:'#d8e021',about:'Light and quick on its feet. Brake in a straight line, or it bites.'},
 {id:'granite',name:'Granite Six',type:'Super sedan',cls:'B',drv:'awd',price:70000,m:1730,kw:372,red:7000,top:290,g:7,cyl:6,ts:.28,wb:2.86,tw:1.62,fd:.55,h:.49,mu:1.18,pk:.128,cda:.74,cla:.15,len:4.85,wid:1.9,body:'sedan',col:'#4a5058',about:'Four doors, four driven wheels and far too much power.'},
 {id:'halcyon',name:'Halcyon RS',type:'Track coupe',cls:'A',drv:'rwd',price:95000,m:1330,kw:356,red:8800,top:300,g:7,cyl:6,wb:2.46,tw:1.62,fd:.42,h:.41,mu:1.34,pk:.106,cda:.78,cla:.95,len:4.5,wid:1.9,body:'coupe',wing:1,col:'#e8e6df',about:'A race car with number plates. The steering is the star.'},
 {id:'noreaster',name:"Nor'easter",type:'All-weather supercar',cls:'A',drv:'awd',price:115000,m:1560,kw:448,red:7200,top:315,g:7,cyl:6,ts:.3,wb:2.72,tw:1.66,fd:.53,h:.43,mu:1.32,pk:.112,cda:.76,cla:.7,len:4.7,wid:1.95,body:'super',col:'#5b1f7a',about:'Launches like a slingshot, rain or shine.'},
 {id:'gale',name:'Gale V10',type:'Supercar',cls:'A',drv:'rwd',price:140000,m:1430,kw:486,red:8700,top:330,g:7,cyl:10,wb:2.62,tw:1.68,fd:.43,h:.40,mu:1.33,pk:.106,cda:.76,cla:.75,len:4.5,wid:1.96,body:'super',col:'#ff6a13',about:'Ten cylinders screaming behind your head.'},
 {id:'meridian',name:'Meridian GT',type:'GT race car',cls:'S',drv:'rwd',price:180000,m:1255,kw:425,red:8500,top:300,g:6,cyl:8,g1:90,sh:.09,wb:2.72,tw:1.7,fd:.47,h:.36,mu:1.56,pk:.096,cda:1.0,cla:2.7,len:4.65,wid:2.02,body:'gt',wing:2,col:'#0c7c59',about:'Slicks and a huge wing. The faster you go, the harder it grips.'},
 {id:'aurora',name:'Aurora Hyper',type:'Electric hypercar',cls:'S',drv:'awd',price:240000,m:1890,kw:1100,red:18000,top:390,g:1,ev:1,cyl:0,wb:2.75,tw:1.72,fd:.48,h:.34,mu:1.50,pk:.100,cda:.72,cla:1.2,len:4.7,wid:2.02,body:'hyper',col:'#19c3c9',about:'No gears, no noise, no mercy. Heavy, so brake early.'},
 {id:'polaris',name:'Polaris LM',type:'Le Mans prototype',cls:'S',drv:'rwd',price:320000,m:935,kw:520,red:9000,top:335,g:7,cyl:8,g1:95,sh:.06,wb:3.0,tw:1.62,fd:.46,h:.29,mu:1.66,pk:.088,cda:.88,cla:4.1,len:4.9,wid:1.98,body:'lmp',wing:2,col:'#f4f5f7',about:'The fastest thing you can buy. Corners at speeds that feel wrong.'},
 /* rival cars: won, never sold */
 {id:'dusty',name:"Dusty's Beaver",type:'Rival car',cls:'D',drv:'fwd',rival:0,price:15000,m:915,kw:102,red:7600,top:200,g:5,cyl:4,wb:2.40,tw:1.46,fd:.6,h:.46,mu:1.04,pk:.140,cda:.68,cla:.12,len:3.8,wid:1.7,body:'hatch',wing:1,col:'#d9b38c',about:'A farm-shed special with a wing off something else.'},
 {id:'rainmaker',name:'Rainmaker',type:'Rival car',cls:'C',drv:'awd',rival:1,price:40000,m:1310,kw:208,red:7200,top:245,g:6,cyl:4,ts:.3,wb:2.62,tw:1.55,fd:.57,h:.45,mu:1.12,pk:.132,cda:.74,cla:.35,len:4.4,wid:1.82,body:'sedan',wing:1,col:'#0f7f8c',about:"June's storm chaser."},
 {id:'gemini',name:'Gemini',type:'Rival car',cls:'B',drv:'rwd',rival:2,price:85000,m:1060,kw:250,red:8600,top:275,g:6,cyl:4,ts:.15,wb:2.42,tw:1.58,fd:.42,h:.38,mu:1.26,pk:.108,cda:.66,cla:.6,len:4.1,wid:1.86,body:'mid',wing:1,col:'#e23b6b',about:'One of a matching pair.'},
 {id:'verdict',name:'Verdict',type:'Rival car',cls:'A',drv:'rwd',rival:3,price:180000,m:1340,kw:492,red:9000,top:330,g:7,cyl:10,wb:2.62,tw:1.7,fd:.44,h:.38,mu:1.40,pk:.100,cda:.8,cla:1.3,len:4.5,wid:1.98,body:'super',wing:1,col:'#17191d',about:"Viktor's car. It doesn't make mistakes either."},
 {id:'crowleygt',name:'Crowley GT',type:'Champion car',cls:'S',drv:'rwd',rival:4,price:500000,m:925,kw:565,red:9400,top:345,g:7,cyl:12,g1:95,sh:.05,wb:2.9,tw:1.66,fd:.46,h:.28,mu:1.68,pk:.088,cda:.88,cla:4.3,len:4.8,wid:2.0,body:'lmp',wing:2,col:'#b51d2a',about:'The car they named the championship after.'}
];
export const CAR=Object.fromEntries(CARS.map(c=>[c.id,c]));
/* price share of the car at each level */
export const PARTS={
 engine:{name:'Engine',cost:[0,.035,.08,.14],feel:'More pull and a louder note'},
 turbo:{name:'Turbo',cost:[0,.03,.065,.12],feel:'A big shove after a moment of lag'},
 trans:{name:'Transmission',cost:[0,.015,.035,.06],feel:'Faster shifts and closer gears'},
 tires:{name:'Tires',cost:[0,.025,.055,.10],feel:'Heavier steering and later braking'},
 brakes:{name:'Brakes',cost:[0,.015,.03,.05],feel:'Shorter stops that stay strong'},
 susp:{name:'Suspension',cost:[0,.02,.045,.08],feel:'Less lean and sharper turn-in'},
 weight:{name:'Weight reduction',cost:[0,.02,.045,.08],feel:'Everything gets quicker'},
 aero:{name:'Aero',cost:[0,.02,.04,.07],feel:'High-speed grip, a little less top speed'}};
export const LV=['Stock','Street','Sport','Race'];
export const partCost=(car,k,l)=>Math.round(CAR[car].price*PARTS[k].cost[l]/10)*10;
export const carValue=g=>Math.round((CAR[g.id].price+Object.keys(PARTS).reduce((s,k)=>s+partCost(g.id,k,g.parts[k]||0),0)+(g.parts.swap?CAR[g.id].price*.4:0))*.6);
const rc={};
export function lapFor(id,parts={},tune={},track='escarpment',layout='full',wet=0){const S=buildSpec(CAR[id],parts,tune);return speedProfile(makeTrack(track,layout),S,{wet}).time}
export function rating(id,parts={},tune={}){const k=id+JSON.stringify(parts)+JSON.stringify(tune);if(rc[k])return rc[k];const t=lapFor(id,parts,tune);let r=RA-RB*t;if(r>850)r=850+149*(1-Math.exp((850-r)/300));return rc[k]=Math.round(clamp(r,100,999))}
const pc={};
/* 0 to 100 and stopping distance, measured by driving the car down the strip */
export function perf(id,parts,tune){const k=id+JSON.stringify(parts)+JSON.stringify(tune||{});if(pc[k])return pc[k];const T=makeTrack('strip'),S=buildSpec(CAR[id],parts,tune),c=newCar(S),e={wet:0};placeCar(c,T,90,0);c.in.gas=1;let t=0;while(c.vx<27.78&&t<25){stepCar(c,T,e,1/240);t+=1/240}placeCar(c,T,90,0,27.78);c.in.gas=0;c.in.brake=1;let d=0,u=0;while(c.vx>.4&&u<9){stepCar(c,T,e,1/240);d+=c.vx/240;u+=1/240}return pc[k]={t,d}}
export const RA=2380,RB=21.4;
export const classOf=r=>r<=399?'D':r<=549?'C':r<=699?'B':r<=849?'A':'S';
/* Build a computer car near a target rating */
export function buildTo(id,target,rnd=Math.random){const parts={},ks=Object.keys(PARTS);let r=rating(id,parts),guard=0;while(r<target-6&&guard++<30){const k=ks[Math.floor(rnd()*ks.length)];if((parts[k]||0)>=3)continue;parts[k]=(parts[k]||0)+1;const q=rating(id,parts);if(q>target+14){parts[k]--;continue}r=q}return{parts,r}}

export const LEAGUES=[
 {id:'street',name:'Street League',cls:'D',purse:2500,opens:'Buy your first car and learn the basics',rival:{name:'Dusty Malone',car:'dusty',line:'Nice car. Mine came out of a barn.',n:1},title:['erie','short',3,{}]},
 {id:'club',name:'Club League',cls:'C',purse:5000,opens:'Tuning, rain races and rally stages',rival:{name:'June Okafor',car:'rainmaker',line:"I hope it pours.",n:1},title:['huron','short',2,{wet:1}]},
 {id:'sport',name:'Sport League',cls:'B',purse:9000,opens:'Body kits, wings and night races',rival:{name:'The Tran Twins',car:'gemini',line:"You're not racing one of us. You're racing both.",n:2},title:['riverside','full',3,{tod:'night'}]},
 {id:'pro',name:'Pro League',cls:'A',purse:16000,opens:'Engine swaps and longer races',rival:{name:'Viktor Hale',car:'verdict',line:'I have already seen how this ends.',n:1},title:['escarpment','full',3,{tod:'sunset'}]},
 {id:'legend',name:'Legend League',cls:'S',purse:28000,opens:'The fastest cars on every track',rival:{name:'Crowley GT Championship',car:'crowleygt',line:'Every rival you beat is back.',n:4,all:1},title:['escarpment','full',3,{}]}
];
/* [name, type, track, layout, laps, options]  options: wet, shower, tod, drv, body, max price, noturbo, one (everyone in this car) */
export const EVENTS={street:[
 ['First Lap','race','erie','short',2,{}],['Ring Taster','time','escarpment','short',2,{}],['Riverside Rookie Cup','race','riverside','short',2,{}],['Christmas Tree','drag','strip','full',1,{}],['Pines Sprint','race','huron','short',2,{}],
 ['Beaver Cup','one','erie','full',2,{one:'beaver'}],['Hauler Hustle','hauler','quarry','short',2,{one:'hauler'}],['Shoestring','budget','riverside','full',2,{max:14000}],['Sideways School','drift','erie','full',1,{}],['Escarpment Trophy','race','escarpment','short',3,{}]],
club:[
 ['Club Opener','race','huron','full',2,{}],['Wet Feet','race','erie','full',3,{wet:1}],['Gravel Run','rally','quarry','full',2,{}],['Hatch Battle','race','riverside','full',2,{drv:'fwd'}],['Ring Clock','time','escarpment','full',2,{}],['Quarter Mile Club','drag','strip','full',1,{}],
 ['Loon Cup','one','huron','rev',2,{one:'loon'}],['June Shower','race','escarpment','short',3,{shower:1}],['Snow Day','rally','frostline','short',2,{}],['Smoke Show','drift','quarry','short',1,{}],['No Turbos','race','riverside','rev',3,{noturbo:1}],['Pines 20','endure','huron','full',4,{}]],
sport:[
 ['City Lights','race','riverside','full',3,{tod:'night'}],['Sunset Ring','race','escarpment','full',2,{tod:'sunset'}],['Oval Draft','race','erie','short',5,{}],['Rear Drive Classic','race','huron','full',3,{drv:'rwd'}],['Frozen Clock','rally','frostline','full',2,{}],['Night Strip','drag','strip','full',1,{tod:'night'}],
 ['Kestrel Cup','one','riverside','short',3,{one:'kestrel'}],['Storm Front','race','huron','rev',2,{shower:1}],['Tail Out','drift','escarpment','short',1,{}],['Smart Money','budget','erie','full',3,{max:62000}],['Reverse Ring','time','escarpment','rev',2,{}],['Two Tire Test','endure','erie','full',6,{}]],
pro:[
 ['Pro Opener','race','escarpment','full',3,{}],['Riverfront Grand Prix','race','riverside','full',4,{tod:'sunset'}],['Midnight Pines','race','huron','full',3,{tod:'night'}],['Ice Breaker','rally','frostline','full',2,{tod:'sunset'}],['Heron Cup','one','escarpment','short',3,{one:'heron'}],['Ten Second Club','drag','strip','full',1,{}],
 ['Slip Angle','drift','huron','short',1,{}],['Big Hauler Energy','hauler','frostline','short',2,{one:'hauler'}],['Downpour','race','escarpment','rev',2,{wet:1}],['Built Not Bought','budget','riverside','rev',3,{max:120000}],['Perfect Lap','time','huron','full',2,{}],['Ring Marathon','endure','escarpment','full',5,{}]],
legend:[
 ['Legend Opener','race','huron','full',3,{}],['Night Ring','race','escarpment','full',3,{tod:'night'}],['Top Speed Oval','race','erie','short',6,{}],['Halcyon Cup','one','huron','rev',3,{one:'halcyon'}],['Glass Road','rally','frostline','rev',2,{tod:'night'}],['Eight Hundred Horses','drag','strip','full',1,{tod:'sunset'}],
 ['River Storm','race','riverside','full',4,{shower:1,tod:'night'}],['Art of the Slide','drift','riverside','short',1,{}],['Lap of the Gods','time','escarpment','full',2,{}],['The Long One','endure','huron','full',7,{tod:'sunset'}]]};
export const KIND={race:['Circuit race','Beat the field.'],time:['Time attack','You against the clock. Set one fast lap.'],drag:['Drag race','Launch hard and shift at the red. First to the quarter mile.'],one:['One-make race','Everyone gets the same car. We lend you one.'],hauler:['Hauler challenge','Pickups only. We lend you one.'],budget:['Budget build','Car and parts must stay under the limit.'],drift:['Drift trial','Hold long, smooth slides to score.'],rally:['Rally stage','Alone against the clock on a loose surface.'],endure:['Endurance','Tires wear out three times faster. Look after them.'],title:['Title race','Beat the rival to open the next league.']};
export const PAY=[1,.7,.5,.35];
export const DRIVERS=['A. Belanger','R. Singh','M. Kowalski','T. Nguyen','L. Moreau','C. Osei','D. Fraser','S. Haddad','P. Lavoie','K. Petrov','J. Whitefeather','E. Rossi','B. Santos','N. Ito'];
export const SKILL=['Learner','Easy','Relaxed','Medium','Quick','Hard','Expert','Alien'];
export const skillK=l=>({k:[.74,.80,.85,.89,.925,.95,.97,.985][l],err:[1.6,1.3,1.1,.9,.7,.5,.3,.12][l]});
export const PRESET={
 rookie:{name:'Rookie',gear:'auto',abs:1,tc:2,stab:.9,line:2,brakeHelp:1,steerHelp:.4,rewind:99,damage:0},
 club:{name:'Club',gear:'auto',abs:1,tc:1,stab:.4,line:1,brakeHelp:0,steerHelp:0,rewind:3,damage:0},
 pro:{name:'Pro',gear:'manual',abs:0,tc:0,stab:0,line:0,brakeHelp:0,steerHelp:0,rewind:0,damage:1}};
export const bonusOf=a=>Math.round(((a.brakeHelp?0:4)+(a.steerHelp?0:3)+(a.gear==='auto'?0:a.gear==='clutch'?8:5)+(a.abs?0:4)+[5,3,0][a.tc]+(a.stab?(a.stab<.6?2:0):4)+[3,2,0][a.line]+(a.rewind>9?0:a.rewind?1:3)));
export const PAINTS=['#c8102e','#ff6a13','#f0b323','#d8e021','#3aa655','#0c7c59','#19c3c9','#2d6da8','#1f3fa3','#5b1f7a','#e23b6b','#7a4a2a','#f4f5f7','#b9bec4','#5a6068','#17191d'];
export const FINISH=['Gloss','Metallic','Pearl','Matte','Chrome','Brushed metal'];

/* Opponents for an event. o: {league, ev, skill, mine} */
export function field(o){
  const L=LEAGUES[o.league],E=o.opt||{},K=skillK(o.skill),out=[],nm=[...DRIVERS].sort(()=>Math.random()-.5),kind=o.kind;
  const add=(id,parts,name,k=K.k,rival)=>out.push({id,parts,name,S:buildSpec(CAR[id],parts),k:k*(rival?1:lerp(1.004,.945,(out.length+.5)/8)),err:K.err,rival,look:{paint:PAINTS[Math.floor(Math.random()*16)],finish:Math.random()<.5?1:0,rim:Math.floor(Math.random()*6),num:String(2+Math.floor(Math.random()*97)),stripe:Math.floor(Math.random()*4)}});
  if(kind==='title'){const R=L.rival;if(R.all){[['meridian','Dusty Malone'],['aurora','June Okafor'],['meridian','Linh Tran'],['polaris','Minh Tran'],['crowleygt','Viktor Hale']].forEach(([id,n],i)=>{const b=buildTo(id,935+i*5);add(id,b.parts,n,Math.min(1,K.k+i*.004),1);out.at(-1).look={...rivalLook(['dusty','rainmaker','gemini','gemini','crowleygt'][i],i===3?1:0)}});return out}else for(let i=0;i<R.n;i++)add(R.car,{},R.n>1?['Linh Tran','Minh Tran'][i]:R.name,Math.min(1,K.k+.01+i*-.01),1);out.forEach((c,i)=>{c.look=rivalLook(c.id,i)});return out}
  const n=kind==='drag'?1:7,lo=LOW[L.cls],cap=CAP[L.cls]===999?960:CAP[L.cls];
  if(E.one){for(let i=0;i<n;i++)add(E.one,{},nm[i]);return out}
  let pool=CARS.filter(c=>c.rival==null&&(CLASSES.indexOf(c.cls)===o.league||(kind==='budget'&&CLASSES.indexOf(c.cls)<=o.league))&&(!E.drv||c.drv===E.drv)&&(!E.noturbo||!c.ts)&&(!E.max||c.price<=E.max));if(!pool.length)pool=CARS.filter(c=>c.rival==null&&CLASSES.indexOf(c.cls)<=o.league&&(!E.drv||c.drv===E.drv)).slice(-2);
  const mid=lerp(lo+(cap-lo)*.38,cap-12,Math.pow(o.frac||0,.9)),aim=clamp(lerp(mid,o.mine||mid,.45),lo,cap);
  const near=pool.filter(c=>rating(c.id)<=aim+45);if(near.length)pool=near;
  for(let i=n-1;i>=0;i--){const c=pool[(i+Math.floor(Math.random()*pool.length))%pool.length],b=buildTo(c.id,Math.min(cap,aim+(n===1?0:lerp(-34,16,i/6))));add(c.id,b.parts,nm[i])}
  return out}
export const rivalLook=(id,i=0)=>({paint:CAR[id].col,finish:id==='crowleygt'?2:1,rim:3,num:({dusty:'7',rainmaker:'52',gemini:i?'2':'1',verdict:'0',crowleygt:'1'})[id]||'9',stripe:({dusty:3,rainmaker:1,gemini:2,verdict:1,crowleygt:2})[id]||0,stripeCol:({verdict:'#c8102e',crowleygt:'#f0d9a0',gemini:'#ffffff'})[id]||'#ffffff'});
