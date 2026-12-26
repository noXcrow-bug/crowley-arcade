/* Whiteout Station controls: every action can go on another key, mouse button or controller button.
   The rest of the game never knows. It keeps reading its own keys (E to use, R to reload), and this file turns whatever you really pressed into those. */
const ACTS = [ // id, name, the game's own key, the game's own controller button
  ['fwd', 'Move forward', 'KeyW'], ['back', 'Move back', 'KeyS'], ['left', 'Move left', 'KeyA'], ['right', 'Move right', 'KeyD'], ['jump', 'Jump, or dash on the move', 'Space', 0], ['sprint', 'Sprint', 'ShiftLeft', 10],
  ['fire', 'Shoot', 'Mouse0', 7], ['aim', 'Aim', 'Mouse2', 6], ['reload', 'Reload', 'KeyR', 'use'], ['use', 'Use, hold to repair', 'KeyE', 2], ['swap', 'Swap weapons', 'KeyQ', 3],
  ['melee', 'Hatchet', 'KeyF', 5], ['flare', 'Throw a flare', 'KeyG', 4], ['eat', 'Eat to heal', 'KeyH', 14], ['drop', 'Drop your gun', 'KeyX', 13], ['wave', 'Start the wave early', 'KeyN', 12],
  ['g1', 'First gun', 'Digit1'], ['g2', 'Second gun', 'Digit2'], ['g3', 'Chainsaw', 'Digit3'], ['g4', 'Torch', 'Digit4'], ['g5', 'Boilermaker', 'Digit5'], ['pause', 'Pause', 'KeyP']];
const ACT = Object.fromEntries(ACTS.map(a => [a[0], a])), PADN = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Back', 'Start', 'Left stick click', 'Right stick click', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'];
const MOUSEN = ['Left click', 'Middle click', 'Right click', 'Mouse back', 'Mouse forward'], CODEN = { Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', CapsLock: 'Caps Lock', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: '\'', Comma: ',', Period: '.', Slash: '/', PageUp: 'Page Up', PageDown: 'Page Down' };
if (!save.keys || typeof save.keys !== 'object') save.keys = {}; if (!save.pads || typeof save.pads !== 'object') save.pads = {};
let LAY = null; try { navigator.keyboard && navigator.keyboard.getLayoutMap && navigator.keyboard.getLayoutMap().then(m => { LAY = m; keysText(); }).catch(() => { }); } catch (e) { }
const bindOf = id => save.keys[id] || ACT[id][2], padOf = id => typeof ACT[id][3] === 'string' ? padOf(ACT[id][3]) : save.pads[id] ?? ACT[id][3];
function codeName(c) { if (/^Mouse/.test(c)) return MOUSEN[+c[5]] || c; if (CODEN[c]) return CODEN[c]; const l = LAY && LAY.get(c); if (l && l.trim()) return l.toUpperCase(); return c.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num '); }
/* what to call an action on screen: the controller's button if this player holds one, otherwise the key */
const K = (id, key) => pad && !key ? PADN[padOf(id)] : codeName(bindOf(id));

/* ---------- turning what you pressed into what the game listens for ---------- */
function toGame(tok) { const a = ACTS.find(q => bindOf(q[0]) === tok); if (a) return a[2]; if (tok === 'KeyV' && bindOf('melee') === 'KeyF') return 'KeyF'; /* V was always a second hatchet key */ return ACTS.some(q => q[2] === tok) || tok === 'KeyV' ? 'None' : tok; }
const HELD = new Map(), setV = (e, k, v) => Object.defineProperty(e, k, { value: v, configurable: true }), sendKey = (type, code) => { const e = new KeyboardEvent(type, { code, bubbles: true, cancelable: true }); e.mapped = true; dispatchEvent(e); }, sendMouse = (type, button) => { const e = new MouseEvent(type, { button, bubbles: true, cancelable: true }); e.mapped = true; dispatchEvent(e); };
addEventListener('keydown', e => {
  if (e.mapped) return; if (CT.wait) return CT.key(e); if (G.mode !== 'play' || e.code === 'Escape') return; if (P.offer && /^Digit[123]$/.test(e.code)) return; const c = toGame(e.code); if (c !== e.code || ACTS.some(a => a[2] === c)) { if (!e.ctrlKey && !e.metaKey) e.preventDefault(); } if (!e.repeat) HELD.set(e.code, c); if (c === e.code) return; if (/^Mouse/.test(c)) { setV(e, 'code', 'None'); if (!e.repeat) sendMouse('mousedown', +c[5]); } else setV(e, 'code', c);
}, { capture: true });
addEventListener('keyup', e => { if (e.mapped) return; const c = HELD.get(e.code) || (e.code === 'Escape' ? e.code : toGame(e.code)); HELD.delete(e.code); if (c === e.code) return; if (/^Mouse/.test(c)) { setV(e, 'code', 'None'); sendMouse('mouseup', +c[5]); } else setV(e, 'code', c); }, { capture: true });
addEventListener('mousedown', e => {
  if (e.mapped) return; if (CT.wait) return CT.mouse(e); if (G.mode !== 'play') return; if (e.button > 2) e.preventDefault(); if (!document.pointerLockElement && !loose) return; const tok = 'Mouse' + e.button, c = toGame(tok); HELD.set(tok, c); if (c === tok) return; if (/^Mouse/.test(c)) setV(e, 'button', +c[5]); else { setV(e, 'button', 9); if (c !== 'None') sendKey('keydown', c); }
}, { capture: true });
addEventListener('mouseup', e => { if (e.mapped) return; if (e.button > 2 && (G.mode === 'play' || CT.wait || performance.now() < CT.quiet)) e.preventDefault(); const tok = 'Mouse' + e.button, c = HELD.get(tok); if (!c) return; HELD.delete(tok); if (c === tok) return; if (/^Mouse/.test(c)) setV(e, 'button', +c[5]); else { setV(e, 'button', 9); if (c !== 'None') sendKey('keyup', c); } }, { capture: true });
/* the wheel click must not start the browser's own scrolling */
addEventListener('auxclick', e => { if (G.mode === 'play' || !$('controls').hidden) e.preventDefault(); });
/* controller: game button i is really button padMap(i). In a shop or a menu every button means what it always did */
function padMap(i) { if (P.shop || G.mode !== 'play') return i; const a = ACTS.find(q => q[3] === i); if (a) return padOf(a[0]); return ACTS.some(q => typeof q[3] === 'number' && padOf(q[0]) === i) ? -1 : i; }

/* ---------- the screen ---------- */
document.head.insertAdjacentHTML('beforeend', `<style>
#controls{align-items:center;justify-content:center;gap:0}.cpan{--steel:repeating-linear-gradient(90deg,rgba(255,255,255,.028) 0 1px,rgba(0,0,0,.05) 1px 2px,transparent 2px 5px);box-sizing:border-box;width:min(1060px,94vw);padding:16px 26px 16px;color:#eef2f5;text-shadow:0 1px 1px rgba(0,0,0,.75);background:var(--steel),linear-gradient(103deg,#363c42 0,#4d555c 22%,#3b4248 41%,#5a636b 58%,#3d444a 76%,#31373c);border:1px solid #14181b;border-radius:7px;box-shadow:inset 0 1px 0 rgba(255,255,255,.34),inset 0 -2px 3px rgba(0,0,0,.5),0 22px 60px rgba(0,0,0,.7)}
.chead{display:flex;align-items:center;gap:12px;margin-bottom:10px}.chead h2{font-size:30px;margin-right:auto}.chead button,.cgrid button{text-shadow:none}.chead button{font-size:17px;padding:8px 18px}#controls .cmsg{max-width:none;min-height:24px;margin:10px 0 0;font-size:16px;color:#ffd9a0}
.cgrid{display:grid;grid-template-columns:1fr 1fr;gap:0 14px}.ccol{padding:6px 12px 8px;background:linear-gradient(180deg,#11151a,#191e24);border:1px solid #0a0d10;border-radius:5px;box-shadow:inset 0 3px 9px rgba(0,0,0,.75),0 1px 0 rgba(255,255,255,.2)}.crow{display:grid;grid-template-columns:minmax(0,1fr) 124px 138px;gap:8px;align-items:center;min-height:39px;font-size:16px}.crow.top{min-height:26px;font-size:14px;font-weight:700;color:#ffb765;text-align:center}.crow i{font-style:normal;font-size:14px;color:#aab6c0;text-align:center}
.cgrid button{width:100%;padding:5px 6px;font-size:15px;line-height:1.3;color:#f4f7f9;background:linear-gradient(180deg,#3a4249,#20262b);border:1px solid #0f1316;border-radius:4px;box-shadow:inset 0 1px 0 rgba(255,255,255,.28)}.cgrid button.own{color:#ffd28a}.cgrid button.on{color:#1b1208;background:linear-gradient(180deg,#ffc06a,#e88a2c)}
@media (max-width:900px){.cgrid{grid-template-columns:1fr;gap:10px}}@media (max-height:640px){.cpan{zoom:.84}}</style>`);
const CT = { wait: null, from: 'menu', undo: null, quiet: 0, was: null,
  msg(t) { document.querySelector('.cmsg').textContent = t || 'Click a button to change it. Esc always backs out or pauses, and the sticks and Start stay put.'; },
  open(from) { CT.from = from; CT.undo = null; CT.stop(); CT.msg(); CT.draw(); show('controls'); $('cdone').focus({ preventScroll: true }); CT.poll(); },
  close() { CT.stop(); show(CT.from); },
  stop() { CT.wait = null; CT.was = null; },
  draw() {
    const cell = (id, p) => { const w = CT.wait && CT.wait.id === id && CT.wait.p === p, d = ACT[id][3]; if (p && d === undefined) return id === 'pause' ? '<i>Start</i>' : /^g\d/.test(id) ? '<i></i>' : '<i>Left stick</i>'; if (p && typeof d === 'string') return '<i>Same as Use</i>'; return `<button data-id="${id}" data-p="${+p}" class="${w ? 'on' : (p ? padOf(id) !== d : bindOf(id) !== ACT[id][2]) ? 'own' : ''}" aria-label="${ACT[id][1]}, ${p ? 'controller' : 'keyboard'}">${w ? 'Press one…' : p ? PADN[padOf(id)] : codeName(bindOf(id)).replace(/</g, '&lt;')}</button>`; };
    const n = Math.ceil(ACTS.length / 2), top = '<div class="crow top"><span></span><span>Key or mouse</span><span>Controller</span></div>'; document.querySelector('.cgrid').innerHTML = [ACTS.slice(0, n), ACTS.slice(n)].map(L => `<div class="ccol">${top}${L.map(([id, name]) => `<div class="crow"><span>${name}</span>${cell(id, false)}${cell(id, true)}</div>`).join('')}</div>`).join(''); $('creset').textContent = CT.undo ? 'Undo reset' : 'Reset to defaults';
  },
  start(id, p) { CT.wait = { id, p }; CT.was = null; CT.msg(p ? `Press a controller button for "${ACT[id][1]}", or Esc to cancel. If nothing happens, plug the controller in and press any button to wake it.` : `Press a key or mouse button for "${ACT[id][1]}", or Esc to cancel.`); CT.draw(); },
  /* a button can only do one thing, so whatever had it takes the one you are giving up. Nothing is ever left without a button */
  set(id, v, p) {
    const get = p ? padOf : bindOf, put = (q, x) => { const o = p ? save.pads : save.keys, d = p ? ACT[q][3] : ACT[q][2]; if (x === d) delete o[q]; else o[q] = x; }, old = get(id), hit = ACTS.find(a => a[0] !== id && (!p || typeof a[3] === 'number') && get(a[0]) === v), nm = p ? PADN[v] : codeName(v); put(id, v); if (hit) put(hit[0], old);
    CT.undo = null; CT.stop(); store(); ownKeys(); keysText(); CT.msg(hit ? `${nm} is now "${ACT[id][1]}". "${hit[1]}" moved to ${p ? PADN[old] : codeName(old)}.` : `${nm} is now "${ACT[id][1]}".`); CT.draw(); const b = document.querySelector(`.cgrid [data-id="${id}"][data-p="${+p}"]`); if (b) b.focus({ preventScroll: true });
  },
  cancel() { CT.stop(); CT.msg(); CT.draw(); },
  key(e) { e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; if (e.code === 'Escape') { escT = performance.now(); return CT.cancel(); } if (CT.wait.p) return; if (!e.code || /^(Control|Meta|Alt|OS|F\d|Enter|Tab|Context|Browser|Audio|Media)/.test(e.code)) return CT.msg(`That key is taken by the browser or the menus. Press a different one for "${ACT[CT.wait.id][1]}".`); CT.set(CT.wait.id, e.code, false); },
  mouse(e) { const b = e.target.closest && e.target.closest('button'), w = CT.wait; if (b && !(b.dataset.id === w.id && +b.dataset.p === +w.p)) return CT.cancel(); e.preventDefault(); e.stopImmediatePropagation(); if (w.p) return CT.cancel(); if (e.button > 4) return; CT.quiet = performance.now() + 500; CT.set(w.id, 'Mouse' + e.button, false); },
  poll() {
    if ($('controls').hidden) return; requestAnimationFrame(CT.poll); if (!CT.wait || !CT.wait.p) return; const now = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(q => q && q.connected && q.mapping === 'standard').map(q => q.buttons.map(b => b.value > 0.5)); const w = CT.was; CT.was = now; if (!w) return;
    for (let g = 0; g < now.length; g++) for (let i = 0; i < now[g].length; i++) if (now[g][i] && !(w[g] && w[g][i])) { if (i === 9 || i > 15) { CT.msg('That one always pauses. Press a different button.'); return; } return CT.set(CT.wait.id, i, true); }
  } };
$('controls').addEventListener('click', e => {
  if (performance.now() < CT.quiet) return; const b = e.target.closest('button'); if (!b) return; if (b.id === 'cdone') return CT.close(); if (b.id === 'creset') { if (CT.undo) { [save.keys, save.pads] = CT.undo; CT.undo = null; CT.msg('Your own controls are back.'); } else { CT.undo = [save.keys, save.pads]; save.keys = {}; save.pads = {}; CT.msg('Everything is back to how it came.'); } CT.stop(); store(); ownKeys(); keysText(); return CT.draw(); } if (b.dataset.id) CT.start(b.dataset.id, b.dataset.p === '1');
});
document.querySelectorAll('.copen').forEach(b => b.onclick = () => CT.open(b.dataset.from));

/* ---------- the key lists on the menu and the pause screen, and the keys fullscreen holds on to ---------- */
function keysText() {
  const k = id => codeName(bindOf(id)).replace(/</g, '&lt;'), li = (a, b) => `<span><b>${a}</b>${b}</span>`, mv = ['fwd', 'left', 'back', 'right'].map(k).join(' '), H = [li(mv, 'Move'), li('Mouse', 'Look'), li(k('fire'), 'Shoot'), li(k('aim'), 'Aim'), li(k('jump'), 'Jump, or dash on the move'), li(k('sprint'), 'Sprint'), li(k('reload'), 'Reload'), li(k('use'), 'Use, hold to repair'), li(k('swap'), 'Swap weapons'), li(k('melee'), 'Hatchet'), li(k('flare'), 'Throw a flare'), li(k('eat'), 'Eat to heal'), li(k('drop'), 'Drop your gun'), li(k('wave'), 'Start wave early'), li('Esc', 'Back out, or pause')].join(''); $('mkeys').innerHTML = $('pkeys').innerHTML = H;
  const p = id => PADN[padOf(id)]; $('padtext').textContent = `On a controller: ${p('jump')} jump or dash, ${p('use')} use and reload, ${p('swap')} swap, ${p('flare')} flare, ${p('melee')} hatchet, ${p('eat')} eat, ${p('drop')} drop your gun, ${p('sprint')} sprint.`;
}
function ownKeys() { ACTS.forEach(a => { const c = bindOf(a[0]); if (!/^Mouse/.test(c) && !OWN.includes(c)) OWN.push(c); }); try { if (isFull() && navigator.keyboard && navigator.keyboard.lock) navigator.keyboard.lock(OWN).catch(() => { }); } catch (e) { } }
ownKeys(); keysText();
