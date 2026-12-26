/* Smash Summit: sound effects and the built-in band are made on the spot; the songs are Noah Crowley's own, in songs/. */
(function () {
'use strict';
/* The songs, timed to the game. Seconds into the song: start = where it begins, go = when riders are let loose, drops = where the
   breakdowns hit (the first one brings the avalanche dash, the surge or a wild Grumble), loop = where to carry on from if the song runs out.
   Each new match takes the next song on its list. An empty list uses the built-in band. */
const VOL = .42, SONGS = {
  menu:  [{ f: 'stay-strong', t: 'Stay Strong and You Will Get Through This' }],
  smash: [{ f: 'when-in-rome', t: 'When In Rome', start: 0, go: 3, drops: [110.41], loop: 66.7 }, { f: 'all-the-weight', t: 'All the Weight', start: 54.03, go: 57.03, drops: [175.33], loop: 110.5 },
    { f: 'shocked', t: 'Shocked', start: 0, go: 3, drops: [146.31], loop: 103.8 }, { f: 'progressive-thinking', t: 'Progressive Thinking', start: 0, go: 3, drops: [98.62], loop: 98.62 }, { f: 'dopamine-state-of-mind', t: 'Dopamine State of Mind', start: 0, go: 3, drops: [105.84], loop: 84.4 }],
  race:  [{ f: 'shadow-of-my-hands', t: 'Shadow of My Hands', start: 115.3, go: 119.9, drops: [162.49], loop: 90.5 }, { f: 'the-space-between', t: 'The Space Between', start: 0, go: 4.6, drops: [57.7], loop: 57.7 }],
  boss:  [{ f: 'polyrhythmic-bones', t: 'Polyrhythmic Bones', start: 47.53, go: 50.53, drops: [108.02, 151.02], loop: 50.53 }]
};
const M = Math, A = {}; let ac, out, mus, fx, noiseB, on = { music: true, voice: true }, cur = null, timer = 0, nextT = 0, stepN = 0, carve, carveG, rumb, rumbG, tagEl;
A.on = on;
A.start = () => {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -15; comp.ratio.value = 5; out = ac.createGain(); out.gain.value = .85; out.connect(comp); comp.connect(ac.destination); mus = ac.createGain(); mus.gain.value = on.music ? .3 : 0; mus.connect(out); fx = ac.createGain(); fx.gain.value = .8; fx.connect(out);
  noiseB = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = M.random() * 2 - 1;
  const loop = (type, f, q) => { const s = ac.createBufferSource(); s.buffer = noiseB; s.loop = true; const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(b); b.connect(g); g.connect(fx); s.start(); return [b, g]; }; [carve, carveG] = loop('bandpass', 1500, .7); [rumb, rumbG] = loop('lowpass', 130, .6);
  if (cur) { const k = cur; cur = null; A.music(k); }
};
const env = (g, t, a, v, d) => { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
function tone(f0, f1, d, v, type, when, to, a) { if (!ac) return; const t = when || ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(M.max(20, f1), t + d); env(g, t, a || .005, v, d); o.connect(g); g.connect(to || fx); o.start(t); o.stop(t + d + .1); return o; }
function hiss(f0, f1, d, v, type, q, when, to) { if (!ac) return; const t = when || ac.currentTime, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseB; b.type = type || 'bandpass'; b.Q.value = q || .8; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(M.max(30, f1), t + d); env(g, t, .004, v, d); s.connect(b); b.connect(g); g.connect(to || fx); s.start(t, M.random()); s.stop(t + d + .1); }
const now = () => ac ? ac.currentTime : 0, arp = (n, gap, d, v, type) => n.forEach((f, i) => tone(f, f, d, v, type || 'triangle', now() + i * gap));
const F = {
  move: () => { tone(520, 620, .07, .22, 'triangle'); }, pick: () => arp([523, 784, 1047], .05, .16, .26), back: () => arp([520, 390], .06, .12, .2), join: () => { arp([392, 523, 659, 784], .06, .2, .3); hiss(900, 3000, .25, .12); }, ready: () => arp([659, 988, 1319], .07, .25, .28), no: () => { tone(190, 150, .16, .3, 'square'); },
  jump: () => { hiss(700, 2600, .16, .2); tone(260, 560, .16, .2, 'sine'); }, land: e => { hiss(1200, 300, .14, e.hard ? .4 : .2, 'lowpass'); if (e.hard) tone(110, 50, .18, .5); }, dash: e => { hiss(400 + e.c * 500, 3200, .3, .32 + e.c * .2); tone(120 + e.c * 60, 320, .22, .25, 'sawtooth'); if (e.per) arp([1047, 1568], .04, .2, .22); },
  gold: () => { tone(1568, 1568, .12, .3, 'triangle'); tone(2349, 2349, .16, .16, 'sine', now() + .03); },
  hit: e => { const k = M.min(1, e.pow / 28); tone(210 - k * 60, 42, .2 + k * .2, .75 + k * .25); hiss(1700, 260, .14 + k * .12, .6, 'lowpass'); tone(620 + M.random() * 200, 180, .16, .18, 'square'); if (k > .7) { tone(880, 200, .5, .16, 'sawtooth'); } }, perfect: () => arp([1047, 1319, 1568, 2093], .035, .3, .26), clash: () => { tone(1250, 900, .3, .25, 'square'); hiss(3000, 1200, .2, .4); },
  trick: e => arp([[523, 659], [587, 784], [659, 880], [784, 1047]][M.min(3, e.n - 1)], .05, .16, .26), combo: e => { arp([784, 988, 1175, 1568].slice(0, 2 + M.min(2, e.n)), .05, .22, .24); if (e.full) arp([1047, 1319, 1568, 2093, 2637], .07, .4, .24); }, bail: () => { tone(420, 90, .5, .3, 'sawtooth'); hiss(900, 200, .4, .4, 'lowpass'); }, ramp: () => { hiss(500, 2600, .3, .3); }, pad: () => { tone(170, 640, .3, .55, 'sine'); tone(340, 1100, .25, .2, 'triangle'); }, grab: () => tone(330, 700, .15, .3, 'triangle'), leap: () => { hiss(300, 5200, 1.6, .6); arp([392, 523, 659, 784, 1047], .09, .4, .26); }, firework: () => { hiss(900, 3000, .35, .1); tone(190, 60, .35, .28); hiss(2600, 700, .5, .16, 'bandpass', 1, now() + .05); }, roll: () => { for (let i = 0; i < 34; i++) hiss(1500, 1100, .05, .12 + i * .012, 'bandpass', .7, now() + i * .052); }, tada: () => { [[523, 659, 784], [523, 659, 784], [698, 880, 1047], [784, 988, 1175, 1568]].forEach((c, i) => c.forEach(f => { const t = now() + [0, .16, .32, .62][i], d = i === 3 ? 1.5 : .2; tone(f, f, d, .2, 'square', t); tone(f / 2, f / 2, d, .2, 'triangle', t); })); tone(80, 30, 1, .9); A.cheer(1.4); setTimeout(() => A.cheer(1.3), 700); setTimeout(() => A.cheer(1.2), 1500); }, star: e => { const f = 660 * M.pow(1.0595, M.min(20, e.n) * 1.5); tone(f, f, .3, .34, 'triangle'); tone(f * 2, f * 2, .25, .16); }, climb: () => arp([392, 440, 494, 587, 659], .08, .16, .2), touch: () => { tone(120, 32, .6, .9); hiss(1500, 140, .5, .7, 'lowpass'); }, boost: () => { hiss(500, 4200, .5, .4); tone(180, 620, .4, .2, 'sawtooth'); }, bonk: () => { tone(300, 110, .16, .6, 'square'); hiss(700, 250, .2, .4, 'lowpass'); },
  ko: () => { tone(1100, 110, .75, .34, 'sawtooth'); hiss(2600, 160, .9, .6, 'lowpass'); tone(90, 34, .7, .9, 'sine', now() + .08); A.cheer(.6); }, back: null, gift: () => arp([880, 1109, 1319, 1760], .045, .18, .24), giftdrop: () => arp([1319, 988], .12, .3, .1, 'sine'), use: e => { const k = e.item; if (k === 'snow') hiss(500, 1800, .16, .4); if (k === 'glove') { tone(120, 900, .16, .5, 'square'); tone(900, 200, .25, .3, 'triangle', now() + .15); } if (k === 'magnet') { const o = tone(90, 180, 1.4, .3, 'sawtooth'); } if (k === 'yeti') { tone(2100, 2500, .12, .3); tone(2500, 2100, .5, .3, 'sine', now() + .14); F.roar(); } if (k === 'bubble') tone(300, 1200, .35, .35); if (k === 'giant') { tone(130, 520, .6, .4, 'sawtooth'); arp([262, 330, 392, 523], .1, .2, .25); } }, pop: () => { tone(900, 1700, .08, .4); hiss(2500, 4000, .1, .3); }, splat: e => { hiss(1300, 250, e.big ? .3 : .16, e.big ? .8 : .45, 'lowpass'); if (e.big) tone(120, 45, .25, .7); },
  special: () => { arp([523, 659, 784, 1047, 1319], .04, .3, .28); hiss(300, 5000, .6, .4); }, stomp: () => { tone(120, 26, .9, 1); hiss(1500, 90, .8, .9, 'lowpass'); }, disco: () => arp([440, 554, 659, 880, 659, 880, 1109, 1319], .07, .18, .22, 'square'), freeze: () => { arp([2093, 1760, 1568, 1319, 1047], .035, .5, .2, 'sine'); hiss(6000, 2000, .6, .3); }, dance: null, ice: () => hiss(5000, 2500, .25, .25),
  crack: () => { for (let i = 0; i < 5; i++) hiss(1600, 500, .08, .6, 'lowpass', 1, now() + i * .07 * (1 + M.random())); }, crumble: () => { tone(80, 28, 1.2, .8); hiss(900, 80, 1.4, .8, 'lowpass'); }, drop: () => { tone(95, 24, 1.6, 1); hiss(2600, 120, 1.3, .8, 'lowpass'); A.cheer(.7); }, siren: () => { for (let i = 0; i < 3; i++) { tone(440, 700, .45, .22, 'triangle', now() + i * 1); tone(700, 440, .45, .22, 'triangle', now() + .5 + i * 1); } }, cut: () => { hiss(200, 4000, 1.4, .9); tone(60, 30, 2, .9); }, count: () => { tone(440, 440, .2, .5, 'triangle'); tone(220, 220, .22, .3, 'square'); }, go: () => { arp([523, 659, 784], .0, .6, .32); tone(1047, 1047, .7, .35, 'triangle'); A.cheer(.5); }, swallow: () => { hiss(1200, 150, .7, .8, 'lowpass'); tone(400, 120, .5, .3); }, finish: e => { arp([523, 659, 784, 1047], .08, .35, .3); A.cheer(1); }, end: () => A.cheer(1),
  atk: e => { if (e.a === 'slam') tone(70, 130, .9, .5, 'sawtooth'); if (e.a === 'sweep') tone(90, 60, 1, .5, 'sawtooth'); if (e.a === 'rain') arp([330, 311, 294], .15, .3, .25, 'square'); if (e.a === 'blow') hiss(300, 1600, 1.2, .5); }, slam: () => { tone(110, 26, .9, 1); hiss(1300, 90, .7, .9, 'lowpass'); }, sweep: () => hiss(250, 1800, 1.3, .7), blow: () => { hiss(700, 1300, 2.4, .7, 'bandpass', .5); }, bosshit: e => { tone(260, 60, .25, .8); tone(1200, 500, .12, .3, 'square'); hiss(2500, 400, .2, .6, 'lowpass'); }, dizzy: () => { F.roar(); arp([1319, 1175, 1047, 988, 880, 784], .09, .25, .25); }, bosswin: () => { F.roar(); tone(90, 24, 2.4, 1); A.cheer(1.2); A.win(); }, bosslose: () => arp([392, 370, 349, 294], .22, .5, .3), roar: () => { if (!ac) return; const o = tone(150, 62, 1, .55, 'sawtooth'), l = ac.createOscillator(), g = ac.createGain(); l.frequency.value = 27; g.gain.value = 26; l.connect(g); g.connect(o.frequency); l.start(); l.stop(now() + 1.2); hiss(500, 200, .9, .5, 'lowpass'); }, unlock: () => arp([523, 659, 784, 1047, 1319, 1568], .08, .4, .28)
};
delete F.back; F.back = () => arp([520, 390], .06, .12, .2);
A.fx = (k, e) => { if (ac && F[k]) F[k](e || {}); };
A.event = e => { if (e.k === 'back') return; A.fx(e.k, e); };
A.cheer = v => { if (!ac) return; for (let i = 0; i < 5; i++) { const t = now() + M.random() * .25, f = 500 + M.random() * 700; hiss(f, f * 1.5, .5 + M.random() * .6, .09 * v, 'bandpass', 3, t); tone(f * .8, f * 1.2, .35 + M.random() * .3, .035 * v, 'sawtooth', t, fx, .06); } };
A.win = () => { if (!tagEl) [[523, 0, .16], [523, .16, .16], [523, .32, .16], [659, .48, .4], [587, .88, .2], [659, 1.08, .2], [784, 1.28, .8]].forEach(n => { tone(n[0], n[0], n[2] + .1, .3, 'square', now() + n[1]); tone(n[0] / 2, n[0] / 2, n[2] + .1, .3, 'triangle', now() + n[1]); }); };
/* how loud the boards carve, and the avalanche behind you */
A.ride = (v, danger) => { if (!ac) return; const t = now(); carveG.gain.setTargetAtTime(M.min(.16, v * .006), t, .08); carve.frequency.setTargetAtTime(900 + v * 60, t, .1); rumbG.gain.setTargetAtTime(danger * .9, t, .2); };

/* ---------- music: a small band that never gets tired ---------- */
const N = n => 440 * M.pow(2, (n - 69) / 12);
const TUNE = {
  menu:  { bpm: 104, ch: [[62, 'M'], [67, 'M'], [59, 'm'], [69, 'M']], mel: ['a...c...d.f.....', 'd...f...a.c.....', 'f...d...c.a.....', 'c.a.c.d.c.......'], dr: 'k...s...k.k.s...', bs: 'x..x..x.x..x..x.', bell: 1 },
  smash: { bpm: 132, ch: [[57, 'm'], [65, 'M'], [60, 'M'], [67, 'M'], [57, 'm'], [65, 'M'], [62, 'm'], [64, 'M']], mel: ['a.ac.d..f.dc.a..', 'c.cd.f..a.fd.c..', 'd.df.a..c.af.d..', 'f..d..c.d.c.a...', 'a.ac.d..f.dc.a..', 'c.cd.f..a.fd.c..', '..f.a.c.d.c.a.f.', 'd.d.d.c.d...f...'], dr: 'k..ks..kk.k.s.ks', bs: 'x.xx..x.x.xx..xx' },
  race:  { bpm: 152, ch: [[62, 'm'], [58, 'M'], [65, 'M'], [60, 'M']], mel: ['a.a.c.a.d.c.a.f.', 'd.d.f.d.a.f.d.c.', 'c.c.d.c.f.d.c.a.', 'f.d.c.d.f.a.c.d.'], dr: 'k.hks.hkk.hks.ks', bs: 'xxxxxxxxxxxxxxxx' },
  boss:  { bpm: 122, ch: [[52, 'm'], [52, 'm'], [48, 'M'], [50, 'M']], mel: ['a...a.c.a...f...', 'a...a.c.d...c...', 'c...c.d.c...a...', 'd.d.d.f.a.......'], dr: 'k.k.s..kk.k.s.s.', bs: 'x.x.xx..x.x.xxx.' }
};
const DEG = { a: 0, c: 1, d: 2, f: 3 };
function tick() {
  const T = TUNE[cur]; if (!T || !ac) return; const st = 60 / T.bpm / 4;
  while (nextT < ac.currentTime + .18) {
    const i = stepN % 16, bar = M.floor(stepN / 16), [root, q] = T.ch[bar % T.ch.length], t = nextT + (i % 2 ? st * .14 : 0), tr = q === 'M' ? [0, 4, 7, 12] : [0, 3, 7, 12], D = T.dr[i];
    if (D === 'k') { tone(150, 42, .22, .95, 'sine', t, mus); hiss(2000, 500, .02, .3, 'lowpass', 1, t, mus); } if (D === 's') { hiss(1900, 1200, .15, .55, 'bandpass', .6, t, mus); tone(220, 150, .1, .4, 'triangle', t, mus); } if (i % 2 === 0) hiss(8500, 7500, i % 4 === 2 ? .09 : .035, .2, 'highpass', .7, t, mus);
    if (T.bs[i] === 'x') { const f = N(root - 24 + (i % 8 === 6 ? 12 : i % 16 === 11 ? 7 : 0)); tone(f, f, st * 1.7, .5, 'triangle', t, mus); tone(f, f, st * 1.1, .13, 'sawtooth', t, mus); }
    if (i === 0 || i === 6 || i === 10 && !T.bell) tr.slice(0, 3).forEach(k => { const f = N(root + k + (root > 62 ? -12 : 0)); tone(f, f, st * (i ? 1.6 : 3), .1, 'square', t, mus, .01); });
    const quiet = bar % 16 >= 12 && !T.bell, m = T.mel[bar % T.mel.length][i]; if (m !== '.' && !quiet) { const f = N(root + 12 + tr[DEG[m]] + (root > 64 ? -12 : 0)); if (T.bell) { tone(f * 2, f * 2, .7, .2, 'sine', t, mus); tone(f * 6, f * 6, .2, .045, 'sine', t, mus); } else { tone(f, f, st * 1.7, .16, 'square', t, mus); tone(f * 1.006, f * 1.006, st * 1.7, .1, 'sawtooth', t, mus); } }
    nextT += st; stepN++;
  }
}
/* real songs, from SONGS. If one can't play, the built-in band takes over. */
const url = {}, src = f => { if (!window.SS_SONGS) return 'smash-summit/songs/' + f + '.mp3?v=1'; if (!url[f]) { const b = atob(SS_SONGS[f]), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); url[f] = URL.createObjectURL(new Blob([a], { type: 'audio/mpeg' })); } return url[f]; };
const turn = {}; let dk = 1, q = null, rolled = 0; const lvl = () => on.music ? VOL * dk : 0;
const band = () => { stepN = 0; nextT = ac.currentTime + .08; clearInterval(timer); timer = setInterval(tick, 45); };
const fade = el => { let v = el.volume; const t = setInterval(() => { v -= .05; if (v <= 0) { clearInterval(t); el.pause(); el.removeAttribute('src'); el.load(); } else el.volume = v; }, 40); };
function load(k) { const L = SONGS[k] || []; q = null; if (!L.length) return null; if (turn[k] == null) turn[k] = 0; q = L[turn[k]++ % L.length]; const el = tagEl = new Audio(); el.preload = 'auto'; el.volume = lvl(); el.src = src(q.f); if (q.start) el.currentTime = q.start; const s = q; el.addEventListener('ended', () => { if (tagEl === el) { el.currentTime = s.loop || 0; el.play().catch(() => {}); } }); return q; }
function roll(k) { const el = tagEl, s = q; let bad = 0; const no = () => { if (!bad && tagEl === el) { bad = 1; tagEl = null; q = null; band(); } }; el.onerror = no; el.play().then(() => { if (tagEl === el && A.onsong && k !== 'menu') A.onsong(s.t); }).catch(e => { if (e.name !== 'AbortError') no(); }); }
const drop = () => { clearInterval(timer); if (tagEl) { const o = tagEl; tagEl = null; fade(o); } };
A.music = k => { if (cur === k) return; cur = k; drop(); if (!k || !ac) return; if (load(k)) roll(k); else band(); };
/* a match: cue() picks the next song and gives its timing, roll() starts it, clock() is where it is now (null = no song, keep your own time) */
A.cue = k => { drop(); cur = k; return ac ? load(k) : null; };
A.roll = () => { rolled = performance.now(); if (!ac) return; if (tagEl) roll(cur); else band(); };
A.clock = () => { if (!tagEl || !q || !q.drops) return null; if (tagEl.currentTime <= q.start + .02 || tagEl.readyState < 2) return performance.now() - rolled < 4000 ? q.start : null; return tagEl.currentTime; };
A.hold = v => { if (tagEl) { if (v) tagEl.pause(); else { rolled = performance.now(); tagEl.play().catch(() => {}); } } else if (v) clearInterval(timer); else if (ac && cur) band(); };
A.duck = v => { dk = v; if (ac) mus.gain.setTargetAtTime(on.music ? .3 * v : 0, now(), .1); if (tagEl) tagEl.volume = lvl(); };
A.setMusic = v => { on.music = v; if (ac) mus.gain.setTargetAtTime(v ? .3 * dk : 0, now(), .05); if (tagEl) tagEl.volume = lvl(); };

/* ---------- reads the menus out loud, for kids who can't read yet ---------- */
let voice = null; const pickV = () => { try { const l = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang) && v.localService !== false); voice = l.find(v => /en-CA/i.test(v.lang) && /clara|linda/i.test(v.name)) || l.find(v => /aria|jenny|zira|samantha|linda/i.test(v.name)) || l[0] || null; } catch (e) {} }; if (window.speechSynthesis) { pickV(); try { speechSynthesis.onvoiceschanged = pickV; } catch (e) {} }
let last = '', lastT = 0; A.say = (t, soft) => { if (!on.voice || !window.speechSynthesis || !ac) return; const n = Date.now(); if (t === last && n - lastT < 900) return; last = t; lastT = n; try { if (!soft) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); if (voice) u.voice = voice; u.rate = 1.05; u.pitch = 1.25; u.volume = .95; speechSynthesis.speak(u); } catch (e) {} };
A.hush = () => { try { speechSynthesis.cancel(); } catch (e) {} };
window.SND = A;
})();
