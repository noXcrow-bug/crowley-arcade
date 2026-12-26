/* Whiteout Station: the whole screen, who holds the mouse, and what Esc does.
   Esc always takes you one step back: out of the bench or the ration cards, out of a pause into the fight, out of the Locker or Medals to the menu. */
const canFull = !!(document.documentElement.requestFullscreen && document.fullscreenEnabled), isFull = () => !!document.fullscreenElement;
let fullT = -1e9, escT = -1e9, lockT = -1e9, grabT = 0, overT = 0, fsOut = false, loose = false;
/* in fullscreen the game gets first claim on its own keys, so Esc comes to us and Ctrl with W doesn't close the tab */
const OWN = ['Escape', 'Tab', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'KeyG', 'KeyV', 'KeyN', 'KeyP', 'Digit1', 'Digit2', 'Digit3', 'Digit4'];
function goFull(on = true) { if (!canFull || on === isFull()) return; if (on) fullT = performance.now(); try { const q = on ? document.documentElement.requestFullscreen({ navigationUI: 'hide' }) : document.exitFullscreen(); if (q && q.catch) q.catch(() => { }); } catch (e) { } }
/* a browser only allows fullscreen on a click or key press and now and then turns the first one down, so every press asks again until it is full. The Leave button counts until the next night; the box in the settings is what turns it off */
for (const ev of ['pointerup', 'keydown']) addEventListener(ev, e => { if (e.code === 'Escape' || e.code === 'F11' || e.ctrlKey || e.altKey || e.metaKey) return; if (save.set.full && !fsOut && G.mode === 'play' && !manual && !isFull() && performance.now() - fullT > 1200) goFull(); }, { capture: true });
/* switching to fullscreen can shake the mouse loose. Take it back, one try at a time */
function grab(k = 0) { clearTimeout(grabT); setLoose(true); grabT = setTimeout(() => { if (G.mode !== 'play' || manual || document.pointerLockElement) return; lock(); if (k < 3) grab(k + 1); }, k ? 700 : 250); }
document.addEventListener('fullscreenchange', () => { const k = navigator.keyboard; if (k && k.lock) { if (isFull()) k.lock(OWN).catch(() => { }); else k.unlock(); } if (isFull()) { fullT = performance.now(); if (G.mode === 'play' && !document.pointerLockElement) grab(); } size(); fsLabel(); });
const fsLabel = () => document.querySelectorAll('.fsb').forEach(e => { e.hidden = !canFull; e.textContent = isFull() ? 'Leave fullscreen' : 'Fullscreen'; });
document.querySelectorAll('.fsb').forEach(e => e.onclick = () => { const on = !isFull(); fsOut = !on; goFull(on); }); fsLabel();

/* loose: still playing, but the browser won't hand the mouse back until the next key or click. Looking around works in the meantime */
function setLoose(on) { loose = on; document.body.classList.toggle('loose', on); }
function retake() { if (!loose || document.pointerLockElement || G.mode !== 'play' || performance.now() - lockT < 300) return; lockT = performance.now(); lock(); }
addEventListener('keydown', e => { if (e.code !== 'Escape') retake(); }); addEventListener('mousedown', retake);

/* close whatever player 1 has open. True if there was something to close */
const leave = () => P.offer ? tuck() : closeShop();
function backOut() { as(players[0]); if (!P.shop) return false; leave(); return true; }
function esc() {
  if (!$('controls').hidden) return CT.close();
  if (G.mode === 'play') { if (!backOut()) pause(); }
  else if (G.mode === 'pause') resume();
  else if (G.mode === 'over') { if (performance.now() - overT > 800) toMenu(); }
  else if (!$('locker').hidden) $('lback').click(); else if (!$('medals').hidden) $('mback').click();
}
addEventListener('keydown', e => { if (e.code !== 'Escape' || e.repeat) return; e.preventDefault(); const t = performance.now(); if (t - escT < 300) return; escT = t; esc(); });
/* outside fullscreen the browser keeps Esc for itself and only lets go of the mouse, so losing the mouse is how we hear it */
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement) { if (G.mode !== 'play') document.exitPointerLock(); else setLoose(false); return; }
  if (G.mode !== 'play' || manual) return setLoose(false); const t = performance.now(); if (t - fullT < 2500) return grab();
  if (t - escT < 300) return setLoose(true); escT = t; backOut() ? setLoose(true) : pause();
});
addEventListener('blur', () => { if (G.mode === 'play' && !manual && !(performance.now() - fullT < 1500 && !document.hidden)) pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'play' && !manual) pause(); });
