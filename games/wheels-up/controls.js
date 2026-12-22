// Wheels Up: controllers. Any mix of gamepad, joystick, throttle and pedals, set up by moving the real thing.
// A saved axis is {id, a, rest, full}: which device, which axis, its value let go, and its value pushed all the way.
const $=i=>document.getElementById(i),cl=(v,a,b)=>Math.min(b,Math.max(a,v)),WHEEL=/G920|G923|G29|G27|G25|Racing Wheel|Driving Force|Wheel/i;
export const AXES={roll:['Roll','Push the stick all the way right, then let go',1],pitch:['Pitch','Pull the stick all the way back, then let go',1],yaw:['Rudder twist','Twist the stick all the way right, then let go',1],
  pedL:['Left rudder pedal','Press the pedal for left rudder all the way, then let go'],pedR:['Right rudder pedal','Press the pedal for right rudder all the way, then let go'],brk:['Brake pedal','Press the brake pedal all the way, then let go'],thr:['Power lever','Push the lever to full, pause, then pull it all the way back']};
export const BTNS={bFd:'Flaps down',bFu:'Flaps up',bBrk:'Brakes',bTu:'Trim nose up',bTd:'Trim nose down',bView:'Change view',bPause:'Pause'};
const PEDALS=['pedL','brk','pedR'],STICK=['roll','pitch','yaw','thr'];
export function createControls(store,{onClose}){
  let map=store.get('ctl',{}),awake={},edge={},lastThr=null,cap=null,queue=[],timer=0;
  const pads=()=>[...(navigator.getGamepads?.()||[])].filter(g=>g&&g.connected),find=id=>pads().find(g=>g.id===id),isWheel=g=>WHEEL.test(g.id);
  const raw=(g,a)=>{const v=g.axes[a]||0,k=g.id+a;if(v!==0)awake[k]=1;return awake[k]?v:null}; // some pedals report 0 until first touched
  const lever=m=>{const g=m&&find(m.id);if(!g)return null;const v=raw(g,m.a);return v===null?0:(v-m.rest)/(m.full-m.rest)};
  const dz=(v,d=.05)=>Math.abs(v)<d?0:Math.sign(v)*(Math.min(1,Math.abs(v))-d)/(1-d),curve=v=>{const x=dz(v,.06),a=Math.abs(x);return Math.sign(x)*(a*.45+a*a*a*.55)};
  const btn=(k)=>{const m=map[k],g=m&&find(m.id);return !!g&&(g.buttons[m.b]?.value||0)>.5},hit=(k,d)=>{const h=d&&!edge[k];edge[k]=d;return h};
  function read(){ // -> null when nothing is plugged in; otherwise -1..1 values and button presses
    const all=pads();if(!all.length)return null;const std=all.find(g=>g.mapping==='standard'&&!isWheel(g)),joy=std||all.find(g=>!isWheel(g)&&g.axes.length>1),b=i=>std?.buttons[i]?.value||0,o={thr:null,thrRate:0,trim:0,look:0};
    const own=k=>!!(map[k]&&find(map[k].id));
    o.roll=own('roll')?curve(lever(map.roll)):joy?curve(joy.axes[0]||0):0;o.pitch=own('pitch')?curve(lever(map.pitch)):joy?curve(joy.axes[1]||0):0;
    o.yaw=own('pedL')||own('pedR')?dz(cl(lever(map.pedR)||0,0,1)-cl(lever(map.pedL)||0,0,1),.04):own('yaw')?curve(lever(map.yaw)):b(7)-b(6);
    o.brake=Math.max(own('brk')?dz(cl(lever(map.brk),0,1),.08):0,btn('bBrk')?1:0,b(0));
    if(own('thr')){const v=cl(lever(map.thr)*1.04-.02,0,1);if(lastThr===null||Math.abs(v-lastThr)>.012){if(lastThr!==null)o.thr=v;lastThr=v}}
    else if(std&&Math.abs(std.axes[3]||0)>.15)o.thrRate=-std.axes[3];
    if(std&&!own('yaw'))o.look=Math.abs(std.axes[2]||0)>.2?std.axes[2]:0;
    o.trim=(btn('bTu')||b(13)>.5?1:0)-(btn('bTd')||b(12)>.5?1:0);
    o.flap=(hit('fd',btn('bFd')||b(5)>.5)?1:0)-(hit('fu',btn('bFu')||b(4)>.5)?1:0);o.view=hit('vw',btn('bView')||b(3)>.5);o.pause=hit('pz',btn('bPause')||b(9)>.5);
    o.rudderPedals=own('pedL')||own('pedR');return o}

  /* ---- learning an axis or button by watching it move ---- */
  function begin(k){cap={k,base:{},t:0,phase:0,btn0:{}};for(const g of pads())g.buttons.forEach((b,i)=>cap.btn0[g.id+i]=b.value>.5);$('cprompt').hidden=false;$('cask').textContent=AXES[k]?AXES[k][1]:'Press the button for: '+BTNS[k];$('cnote').textContent=queue.length?`${queue.length} more after this`:''}
  function next(){cap=null;const k=queue.shift();if(k)begin(k);else{$('cprompt').hidden=true;rows()}}
  function save(k,v){map[k]=v;if(k==='pedL'||k==='pedR')delete map.yaw;if(k==='yaw'){delete map.pedL;delete map.pedR}if(k==='thr')lastThr=null;store.set('ctl',map);next()}
  function watch(dt){const all=pads(),k=cap.k;
    if(BTNS[k]){for(const g of all)g.buttons.forEach((b,i)=>{const on=b.value>.5;if(!on)cap.btn0[g.id+i]=false;else if(cap&&!cap.btn0[g.id+i])save(k,{id:g.id,b:i})});return}
    const fly=k==='roll'||k==='pitch'||k==='yaw';
    if(cap.phase===0){for(const g of all)for(let a=0;a<g.axes.length;a++){const v=raw(g,a),q=g.id+'|'+a;if(v===null)continue;if(cap.base[q]===undefined){cap.base[q]=v;continue}
        if(isWheel(g)&&(fly||a===0)){if(fly&&Math.abs(v-cap.base[q])>.4)$('cnote').textContent='That is the driving wheel. A wheel can\'t push or pull, so use a joystick or gamepad for this.';continue}
        if(PEDALS.includes(k)||k==='thr'){const used=Object.entries(map).find(([n,m])=>n!==k&&m.id===g.id&&m.a===a&&(PEDALS.includes(n)||STICK.includes(n)));if(used&&Math.abs(v-cap.base[q])>.5){$('cnote').textContent=`That one is already the ${AXES[used[0]][0].toLowerCase()}. Try another.`;continue}}
        if(Math.abs(v-cap.base[q])>.5){Object.assign(cap,{phase:1,g:g.id,a,last:v,full:v,hold:0});return}}}
    else{const g=find(cap.g);if(!g)return begin(k);const v=raw(g,cap.a)??0,b=cap.base[cap.g+'|'+cap.a];cap.hold=Math.abs(v-cap.last)<.02?cap.hold+dt:0;cap.last=v;
      if(cap.phase===1){if(Math.abs(v-b)>Math.abs(cap.full-b))cap.full=v;if(cap.hold>.18||Math.abs(v-cap.full)>.4){cap.phase=2;cap.hold=0;$('cnote').textContent=k==='thr'?'Good. Now pull it all the way back.':'Good. Now let go.'}}
      else{if(Math.abs(v-cap.full)<.35){if(Math.abs(v-b)>Math.abs(cap.full-b))cap.full=v;cap.hold=0;return}if(cap.hold>.25)save(k,{id:cap.g,a:cap.a,rest:v,full:cap.full})}}}

  /* ---- the screen ---- */
  const name=id=>id.replace(/\s*\(.*$/,'').slice(0,44)||'Controller';
  function rows(){const mk=(k,label,axis)=>{const d=document.createElement('div');d.className='cr';const n=document.createElement('span');n.textContent=label;const m=document.createElement('i');m.className=axis?'mt':'lt';m.id='m_'+k;const f=document.createElement('u');m.append(f);const s=document.createElement('button');s.className='go';s.textContent=map[k]?'Change':'Set';s.onclick=()=>{queue=[];begin(k)};const x=document.createElement('button');x.className='go';x.textContent='Clear';x.disabled=!map[k];x.setAttribute('aria-label','Clear '+label);x.onclick=()=>{delete map[k];store.set('ctl',map);rows()};d.append(n,m,s,x);return d};
    $('crows').replaceChildren(...Object.entries(AXES).map(([k,v])=>mk(k,v[0],1)));$('cbtns').replaceChildren(...Object.entries(BTNS).map(([k,v])=>mk(k,v,0)))}
  function live(){const all=pads();$('cdev').textContent=all.length?'Connected: '+all.map(g=>name(g.id)).join(', '):'Nothing connected yet. Plug it in, then press any button or pedal on it.';$('cped').disabled=$('cstk').disabled=!all.length;
    if(cap)watch(.016);for(const k in AXES){const u=$('m_'+k)?.firstChild;if(!u)continue;const v=map[k]?lever(map[k]):null,s=AXES[k][2];if(v===null||v===undefined){u.style.width='0';continue}const c=cl(v,s?-1:0,1);u.style.left=s?(c<0?50+c*50:50)+'%':'0';u.style.width=Math.abs(c)*(s?50:100)+'%'}for(const k in BTNS)$('m_'+k)?.classList.toggle('on',btn(k))}
  $('cped').onclick=()=>{queue=[...PEDALS];next()};$('cstk').onclick=()=>{queue=STICK.filter(k=>k!=='yaw'||!(map.pedL||map.pedR));next()};$('cskip').onclick=next;$('ccancel').onclick=()=>{queue=[];next()};
  $('creset').onclick=()=>{map={};lastThr=null;store.set('ctl',map);rows()};$('cdone').onclick=()=>{clearInterval(timer);queue=[];cap=null;$('cprompt').hidden=true;$('ctl').hidden=true;onClose?.()};
  return{read,open(){rows();$('ctl').hidden=false;clearInterval(timer);timer=setInterval(live,16);live();$('cdone').focus()},get map(){return map},get open_(){return !$('ctl').hidden}}
}
