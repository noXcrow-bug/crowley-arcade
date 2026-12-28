/* Smash Stars: every sound is made here, from struck metal, wood and bursts of noise. Nothing plays when nothing happens. */
(function () {
'use strict';
let C = null, out = null, NB = null; const Z = window.SND = { on: true, ear: null };
const r = (a, b) => a + Math.random() * (b - a);
Z.wake = () => {
  if (!C) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; try { C = new A(); } catch (e) { return; } out = C.createGain(); out.gain.value = Z.on ? .85 : 0; const k = C.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 5; k.release.value = .18; out.connect(k); k.connect(C.destination); NB = C.createBuffer(1, C.sampleRate, C.sampleRate); const d = NB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  if (C.state !== 'running') C.resume().catch(() => {});
};
Z.set = v => { Z.on = v; if (out) out.gain.setTargetAtTime(v ? .85 : 0, C.currentTime, .03); };
Z.rest = () => { if (C && C.state === 'running') C.suspend().catch(() => {}); };
function bus(v, p) { const g = C.createGain(); g.gain.value = v; if (C.createStereoPanner && p) { const s = C.createStereoPanner(); s.pan.value = p; g.connect(s); s.connect(out); } else g.connect(out); return g; }
function nz(b, t, len, type, f0, f1, q, g, at) { const s = C.createBufferSource(); s.buffer = NB; s.loop = true; const f = C.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + len); const a = C.createGain(); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + (at || .002)); a.gain.exponentialRampToValueAtTime(.0006, t + len); a.gain.linearRampToValueAtTime(0, t + len + .01); s.connect(f); f.connect(a); a.connect(b); s.start(t, Math.random() * .8); s.stop(t + len + .02); }
function tn(b, t, len, type, f0, f1, g, at) { const o = C.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); const a = C.createGain(); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + (at || .002)); a.gain.exponentialRampToValueAtTime(.0006, t + len); a.gain.linearRampToValueAtTime(0, t + len + .01); o.connect(a); a.connect(b); o.start(t); o.stop(t + len + .02); }
/* something struck: a few tones that die away at their own speed */
const hit = (b, t, base, parts, len, g) => parts.forEach((p, i) => tn(b, t, len / (1 + i * .55), 'sine', base * p, base * p * .996, g / (1 + i * .7)));
const METAL = [1, 2.76, 5.4, 8.9], POT = [1, 1.51, 2.3, 3.9], WOODY = [1, 2.4, 4.1];
const D = {
  draw(b, t) { for (let i = 0; i < 6; i++) nz(b, t + i * .055 + r(0, .02), .03, 'bandpass', 420 + i * 60 + r(-40, 40), 380 + i * 50, 9, .32); },
  bow(b, t, q) { tn(b, t, .16, 'triangle', 210 + q * 50, 92, .5); hit(b, t, 330, WOODY, .1, .22); nz(b, t + .01, .2, 'bandpass', 2600, 700, 1.4, .24 + q * .16, .02); },
  cross(b, t) { hit(b, t, 180, WOODY, .14, .7); nz(b, t, .05, 'highpass', 1800, 900, .7, .6); tn(b, t, .12, 'triangle', 300, 70, .7); nz(b, t + .02, .25, 'bandpass', 3400, 900, 1.6, .3, .02); hit(b, t + .5, 900, METAL, .05, .1); hit(b, t + .95, 620, WOODY, .05, .22); },
  cannon(b, t) { tn(b, t, .42, 'sine', 150, 34, 1.1); nz(b, t, .34, 'lowpass', 2600, 160, .8, .95); nz(b, t, .03, 'highpass', 1200, 900, .7, .5); },
  staff(b, t) { [660, 990, 1480].forEach((f, i) => tn(b, t + i * .035, .32, 'sine', f, f * 1.5, .2, .01)); nz(b, t, .3, 'bandpass', 900, 4200, 5, .22, .05); },
  boom(b, t) { tn(b, t, .6, 'sine', 120, 28, 1.2); nz(b, t, .6, 'lowpass', 1800, 90, .7, 1); for (let i = 0; i < 7; i++) hit(b, t + .06 + i * r(.03, .07), r(160, 420), WOODY, .07, .26); },
  slam(b, t) { tn(b, t, .7, 'sine', 95, 26, 1.3); nz(b, t, .4, 'lowpass', 1400, 80, .7, .9); [523, 784, 1047, 1568].forEach((f, i) => tn(b, t + .03 + i * .045, .4, 'triangle', f, f, .16)); },
  leap(b, t) { tn(b, t, .34, 'triangle', 240, 900, .35, .02); nz(b, t, .4, 'bandpass', 500, 2600, 1.6, .35, .08); },
  block(b, t, k) { hit(b, t, k === 5 || k === 6 ? r(190, 260) : k === 12 ? r(1100, 1500) : r(110, 170), k === 12 ? METAL : WOODY, .13, .55); nz(b, t, .16, 'lowpass', k === 12 ? 5200 : 1500, 240, .8, .55); for (let i = 0; i < 3; i++) hit(b, t + .06 + i * .05, r(240, 520), WOODY, .04, .14); },
  fall(b, t) { for (let i = 0; i < 12; i++) hit(b, t + i * r(.03, .06), r(90, 280), WOODY, .12, .4); nz(b, t, .7, 'lowpass', 700, 90, .8, .7, .06); },
  sword(b, t, q) { nz(b, t, .2, 'bandpass', 900, 3200 + q * 1500, 1.8, .55, .05); hit(b, t + .02, 1500, METAL, .16, .12); },
  guard(b, t) { hit(b, t, r(380, 460), METAL, .3, .6); nz(b, t, .04, 'highpass', 2200, 1400, .7, .5); },
  broken(b, t) { hit(b, t, 240, POT, .5, .8); nz(b, t, .2, 'lowpass', 1800, 300, .8, .6); },
  swap(b, t) { nz(b, t, .1, 'bandpass', 900, 2600, 1.4, .35, .03); hit(b, t + .07, 1180, METAL, .16, .3); },
  ready(b, t) { hit(b, t, 1040, WOODY, .06, .4); }, bonk(b, t) { hit(b, t, 300, POT, .5, .8); hit(b, t + .01, 610, METAL, .3, .4); },
  stick(b, t) { hit(b, t, r(230, 290), WOODY, .07, .5); nz(b, t, .03, 'bandpass', 1500, 900, 1, .4); },
  clank(b, t) { hit(b, t, r(520, 640), POT, .22, .5); nz(b, t, .03, 'highpass', 2400, 1500, .7, .4); },
  ding(b, t) { hit(b, t, 1250, METAL, .14, .3); hit(b, t + .05, 1870, METAL, .1, .16); },
  smash(b, t) { hit(b, t, 330, POT, .5, .7); hit(b, t + .02, 495, POT, .4, .4); for (let i = 0; i < 9; i++) hit(b, t + .08 + i * r(.03, .06), r(420, 1500), POT, .08, .2); nz(b, t, .12, 'lowpass', 2600, 300, .8, .7); },
  win1(b, t) { [784, 1175].forEach((f, i) => tn(b, t + i * .07, .26, 'triangle', f, f, .34)); },
  ouch(b, t) { tn(b, t, .16, 'triangle', 190, 90, .7); hit(b, t, 410, POT, .16, .4); },
  pick(b, t) { hit(b, t, r(1500, 1800), METAL, .1, .4); nz(b, t, .03, 'highpass', 3000, 2000, .7, .3); },
  ore(b, t) { [988, 1319, 1976].forEach((f, i) => tn(b, t + i * .06, .3, 'sine', f, f, .3)); },
  star(b, t) { [1047, 1319, 1568, 2093].forEach((f, i) => tn(b, t + i * .05, .24, 'triangle', f, f, .22)); },
  full(b, t) { [523, 659, 784, 1047, 1319].forEach((f, i) => tn(b, t + i * .06, .5, 'triangle', f, f, .22)); },
  forge(b, t) { for (const o of [0, .2, .4]) { hit(b, t + o, 440 + o * 220, METAL, .5, .6); nz(b, t + o, .03, 'highpass', 2600, 1600, .7, .5); } nz(b, t + .5, .5, 'highpass', 5200, 2600, .7, .22, .05); },
  jump(b, t) { nz(b, t, .09, 'bandpass', 500, 900, 1, .25, .02); }, land(b, t) { tn(b, t, .08, 'sine', 130, 60, .5); nz(b, t, .05, 'lowpass', 700, 200, .8, .3); },
  spawn(b, t) { [392, 587, 784].forEach((f, i) => tn(b, t + i * .06, .25, 'sine', f, f, .26)); },
  tick(b, t) { hit(b, t, 880, WOODY, .08, .5); }, go(b, t) { [392, 523, 784].forEach(f => { tn(b, t, .7, 'sawtooth', f, f, .13, .03); tn(b, t, .7, 'triangle', f * 1.003, f * 1.003, .2, .03); }); },
  win(b, t) { [[523, 0], [659, .13], [784, .26], [1047, .42], [784, .6], [1047, .72]].forEach(([f, o]) => { tn(b, t + o, .45, 'sawtooth', f, f, .13, .02); tn(b, t + o, .5, 'triangle', f / 2, f / 2, .3, .02); }); },
  lose(b, t) { [[523, 0], [494, .18], [440, .36], [349, .56]].forEach(([f, o]) => tn(b, t + o, .4, 'triangle', f, f * .985, .34, .02)); },
  tap(b, t) { hit(b, t, 520, WOODY, .05, .4); }, buy(b, t) { D.forge(b, t); D.star(b, t + .5); }, no(b, t) { tn(b, t, .16, 'triangle', 220, 180, .4); }
};
let lastAt = {};
Z.play = (n, v, p, a) => { if (!C || !Z.on || C.state !== 'running' || !D[n]) return; const t = C.currentTime; if (lastAt[n] && t - lastAt[n] < (n === 'block' ? .045 : .025)) return; lastAt[n] = t; const b = bus((v == null ? 1 : v) * .8, p || 0); D[n](b, t + .001, a); setTimeout(() => b.disconnect(), 2600); };
/* quieter with distance, and to the side it came from. ear(x, z) gives [distance, left-right] */
Z.at = (n, x, z, v, a) => { const e = Z.ear ? Z.ear(x, z) : [0, 0], g = v / (1 + Math.max(0, e[0] - 3) * .17); if (g > .03) Z.play(n, g, e[1], a); };
})();
