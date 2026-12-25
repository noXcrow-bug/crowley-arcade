// How each car sounds. cyl/flat: engine layout. pipe: exhaust length in metres (longer is deeper). lope: lumpy idle. pop: bangs on lift-off
// and the limiter. bog: coughs when you stamp on it. race: shift bangs and gear whine. mix: how much of each recorded exhaust. vol: level.
const M={muscle:{deep:.75,body:.4,open:.9,dry:.85},truck:{deep:.95,body:.5,open:.6,dry:.6},small:{smooth:.7,body:.3,open:.4,dry:.55},hot:{smooth:.35,body:.4,deep:.25,open:.7,dry:.6},turbo:{deep:.5,body:.55,open:.7,dry:.65},six:{smooth:.5,deep:.35,open:.6,dry:.6},exotic:{smooth:.6,deep:.3,open:.45,dry:.55},race:{deep:.65,open:.6,body:.4,dry:.6}};
export const VOICE={
 beaver:{cyl:4,pipe:2.1,lope:.12,pop:.06,rasp:.35,mix:M.small,im:.6,vol:.72},
 loon:{cyl:4,pipe:1.9,lope:.12,pop:.14,rasp:.35,mix:M.small,im:.65,vol:.8},
 hauler:{cyl:8,pipe:3.1,lope:.6,pop:.6,bog:.7,rasp:.4,mix:M.truck,im:.5,vol:1.02},
 kestrel:{cyl:4,pipe:1.6,lope:.14,pop:.5,rasp:.3,mix:M.hot,im:.7,vol:.88},
 moraine:{cyl:4,pipe:2.3,lope:.2,pop:.85,rasp:.45,mix:M.turbo,im:.5,vol:.95},
 ironwood:{cyl:8,pipe:2.7,lope:.75,pop:1,bog:1,rasp:.5,mix:M.muscle,im:.6,vol:1.15},
 heron:{cyl:6,pipe:1.7,lope:.12,pop:.5,rasp:.22,tau:.0009,mix:M.six,im:.6,vol:.95},
 blackfly:{cyl:4,pipe:1.45,lope:.15,pop:.65,rasp:.3,mix:M.hot,im:.6,vol:.95},
 granite:{cyl:6,pipe:2.4,lope:.18,pop:.75,rasp:.35,mix:M.turbo,im:.45,vol:1},
 halcyon:{cyl:6,pipe:1.4,lope:.2,pop:.6,rasp:.2,tau:.0008,mix:M.six,im:.7,vol:1.02},
 noreaster:{cyl:6,pipe:1.9,lope:.15,pop:.8,rasp:.3,mix:M.turbo,im:.5,vol:1},
 gale:{cyl:10,flat:1,pipe:1.35,lope:.08,pop:.65,rasp:.16,tau:.0007,mix:M.exotic,im:.5,vol:1.05},
 meridian:{cyl:8,pipe:1.6,lope:.4,pop:.95,race:1,rasp:.3,tau:.0009,mix:M.race,im:.5,vol:1.12},
 polaris:{cyl:8,flat:1,pipe:1.15,lope:.2,pop:.8,race:1,rasp:.2,tau:.0007,mix:M.race,im:.55,vol:1.08},
 dusty:{cyl:4,pipe:1.5,lope:.4,pop:.8,bog:.5,rasp:.5,mix:M.hot,im:.6,vol:.95},
 rainmaker:{cyl:4,pipe:2.2,lope:.25,pop:.95,rasp:.45,mix:M.turbo,im:.5,vol:1},
 gemini:{cyl:4,pipe:1.4,lope:.18,pop:.8,rasp:.3,mix:M.hot,im:.6,vol:1},
 verdict:{cyl:10,flat:1,pipe:1.3,lope:.1,pop:.85,rasp:.18,tau:.0007,mix:M.exotic,im:.5,vol:1.1},
 crowleygt:{cyl:12,pipe:1.2,lope:.1,pop:.75,race:.8,rasp:.16,tau:.0006,mix:M.exotic,im:.55,vol:1.1}};
/* measured so every car reaches the same level at full throttle before vol is applied */
export const LEVEL={beaver:0.1203,loon:0.1194,hauler:0.0963,kestrel:0.095,moraine:0.0739,ironwood:0.0957,heron:0.1908,blackfly:0.0947,granite:0.1033,halcyon:0.1608,noreaster:0.1037,gale:0.1818,meridian:0.1732,polaris:0.1919,dusty:0.0949,rainmaker:0.0732,gemini:0.1029,verdict:0.2181,crowleygt:0.3175};
export function voiceOf(S){let id=S.id,v={...(VOICE[id]||VOICE.loon)};if(S.swap&&v.cyl<8){id='ironwood';v={...VOICE.ironwood,lope:.55,pop:.85,pipe:2.2,vol:1.08}}
  const e=S.eng||0;v.key=id;v.pop=Math.min(1,v.pop+e*.1*(v.pop>.1?1:.5));v.lope=Math.min(.9,v.lope*(1+e*.12));v.vol*=1+e*.05;v.red=S.red;v.mix={...v.mix,open:(v.mix.open||0)*(1+e*.14),dry:v.mix.dry*(1+e*.12)};return v}
