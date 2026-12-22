/* Counterweight: every sound, made on the spot. */
/* ---------------------------------------------------------------- sound: all made on the spot */
export const snd = { mute: false, ctx: null, last: 0,
  wake() { if (!this.ctx) try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); const n = this.ctx.sampleRate, b = this.buf = this.ctx.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; } catch (e) { return; } if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {}); },
  noise(len, f0, f1, vol, type = 'lowpass', at = 0) { const c = this.ctx; if (!c || this.mute) return; const t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.buf; s.loop = true; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f).connect(g).connect(c.destination); s.start(t, Math.random() * .5); s.stop(t + len); },
  tone(f0, f1, len, vol, type = 'sine', at = 0) { const c = this.ctx; if (!c || this.mute) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(c.destination); o.start(t); o.stop(t + len); },
  creak() { for (let i = 0; i < 5; i++) this.tone(90 + i * 22, 70 + i * 26, .16, .05, 'sawtooth', i * .15); },
  whoosh() { this.noise(.7, 300, 1800, .3, 'bandpass'); this.tone(120, 50, .3, .4); },
  thud(j) { const n = performance.now(); if (n - this.last < 45) return; this.last = n; const v = Math.min(.7, Math.max(.04, j / 40)); this.noise(.12 + v * .5, 900, 80, v * .8); this.tone(95, 35, .16 + v * .2, v * .8); },
  crack(m) { if (m === 'stone') { this.noise(.35, 2600, 200, .35); this.tone(140, 40, .3, .4); } else { this.noise(.12, 4000, 700, .4, 'bandpass'); this.tone(320, 110, .09, .2, 'square'); } },
  ko() { this.tone(520, 900, .1, .16, 'triangle'); this.tone(900, 260, .3, .16, 'triangle', .1); },
  bang() { this.noise(1.1, 1400, 50, .9); this.tone(90, 25, .6, .8); },
  twang() { this.tone(260, 90, .3, .25, 'sawtooth'); this.noise(.25, 900, 2400, .2, 'bandpass'); },
  buzz() { for (let i = 0; i < 6; i++) this.tone(190 + i * 13, 230 - i * 9, .3, .05, 'sawtooth', i * .12); },
  fizz() { this.noise(.9, 1200, 500, .25, 'bandpass'); },
  splat() { this.noise(.22, 700, 120, .5); this.tone(180, 60, .2, .3); },
  clang() { this.tone(1250, 1180, .4, .12, 'triangle'); this.tone(1880, 1800, .25, .08, 'triangle'); },
  coin() { this.tone(980, 980, .07, .1, 'square'); this.tone(1320, 1320, .16, .1, 'square', .07); },
  squawk() { this.tone(900, 420, .18, .2, 'sawtooth'); },
  tick() { this.tone(700, 600, .03, .05, 'square'); },
  win() { [392, 392, 523, 659, 784].forEach((f, i) => { this.tone(f, f, .32, .12, 'sawtooth', i * .15); this.tone(f / 2, f / 2, .32, .1, 'triangle', i * .15); }); },
  lose() { [330, 294, 247].forEach((f, i) => this.tone(f, f * .97, .4, .12, 'sawtooth', i * .28)); }
};

