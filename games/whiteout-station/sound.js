/* Whiteout Station sound: every noise is made here in code, there are no audio files.
   A shot = crack (muzzle snap) + body (blast) + thump (the push in your chest) + action (metal) + room echo. */
const Snd = {
  ctx: null, vol: 0.8,
  init(ctx) {
    if (this.ctx) return; const c = this.ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    this.master = c.createGain(); this.master.gain.value = this.vol;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -8; comp.knee.value = 6; comp.ratio.value = 2.5; comp.attack.value = 0.014; comp.release.value = 0.12;
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 12; lim.attack.value = 0.004; lim.release.value = 0.05;
    this.bus = c.createGain(); this.bus.gain.value = 0.95; this.bus.connect(comp); comp.connect(lim); lim.connect(this.master); this.master.connect(c.destination);
    const n = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.room = this.reverb(0.55, 5200, 0.5); this.storm = this.reverb(2.4, 1500, 0.55);
    const k = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; k[i] = Math.tanh(x * 3.2); } this.curve = k;
  },
  reverb(len, cut, lvl) {
    const c = this.ctx, b = c.createBuffer(2, c.sampleRate * len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0; const a = Math.min(1, cut / c.sampleRate * 5);
      for (let i = 0; i < d.length; i++) { const t = i / d.length; lp += ((Math.random() * 2 - 1) - lp) * a * (1 - t * 0.7); d[i] = lp * Math.pow(1 - t, 3.2); } }
    const v = c.createConvolver(), g = c.createGain(); v.buffer = b; g.gain.value = lvl; v.connect(g); g.connect(this.bus); return v;
  },
  env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); },
  hiss(t, type, f0, f1, q, peak, dec, out, drive) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dec);
    this.env(g, t, 0.001, peak, dec); s.connect(f);
    if (drive) { const w = c.createWaveShaper(); w.curve = this.curve; f.connect(w); w.connect(g); } else f.connect(g);
    out.forEach(o => g.connect(o)); s.start(t, Math.random() * 1.5); s.stop(t + dec + 0.05);
  },
  tone(t, type, f0, f1, peak, dec, out, a) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dec);
    this.env(g, t, a || 0.001, peak, dec); o.connect(g); out.forEach(x => g.connect(x)); o.start(t); o.stop(t + dec + 0.05);
  },
  /* struck metal: a few clashing partials with a short scrape on top */
  metal(pitch, lvl, dec, delay) {
    if (!this.ctx) return; const t = this.ctx.currentTime + (delay || 0), o = [this.bus, this.room], j = 0.97 + Math.random() * 0.06;
    [1, 1.47, 2.09, 2.86].forEach((m, i) => this.tone(t, i ? 'sine' : 'triangle', pitch * m * j, pitch * m * j * 0.985, lvl * 0.22 / (i + 1), dec / (1 + i * 0.4), o));
    this.hiss(t, 'bandpass', pitch * 2.2, pitch * 1.4, 1.4, lvl * 0.6, 0.028, o);
  },
  wood(lvl, delay) { if (!this.ctx) return; const t = this.ctx.currentTime + (delay || 0), o = [this.bus, this.room]; this.tone(t, 'triangle', 210 + Math.random() * 60, 90, lvl, 0.09, o); this.hiss(t, 'bandpass', 900, 380, 1, lvl, 0.07, o); },
  shot(s, tuned, low) {
    if (!this.ctx) return; const t = this.ctx.currentTime, j = 0.96 + Math.random() * 0.08, o = [this.bus, this.room], far = [this.storm];
    this.hiss(t, 'highpass', s.crack * j, s.crack * 0.6, 0.7, 0.95 * s.snap, 0.045, o, 1);
    this.hiss(t, 'lowpass', s.body * 7 * j, s.body, 0.8, 1.15 * s.power, s.len, o, 1);
    this.hiss(t + 0.012, 'bandpass', s.body * 3, s.body * 0.9, 0.9, 0.7 * s.power, s.len * 1.5, far, 1);
    this.tone(t, 'sine', s.thump * 2.6 * j, s.thump * 0.55, 1.25 * s.power, 0.13 + s.len * 0.4, [this.bus]);
    this.metal(s.ring * j, 0.35, 0.07, 0.02);
    if (tuned) { this.tone(t, 'sawtooth', 620 * j, 70, 0.22, 0.2, o); this.tone(t + 0.01, 'sine', 1900, 950, 0.1, 0.3, far); }
    if (low) this.metal(1500 + (3 - low) * 420, 0.5, 0.12, 0.015);   // the last three rounds ring sharper, so you hear empty coming
  },
  hit(kind) {
    if (!this.ctx) return; const t = this.ctx.currentTime, o = [this.bus];
    if (kind === 'head') { this.hiss(t, 'highpass', 3800, 2400, 1, 0.5, 0.07, [this.bus, this.room]); [2300, 3150, 4400].forEach((f, i) => this.tone(t + i * 0.012, 'sine', f, f * 0.96, 0.16, 0.16, [this.bus, this.room])); this.tone(t, 'sine', 210, 60, 0.6, 0.1, o); }
    else if (kind === 'plate') this.metal(1750, 0.7, 0.2);
    else { this.hiss(t, 'bandpass', 1500, 500, 1.1, 0.5, 0.05, o); this.tone(t, 'sine', 170, 70, 0.4, 0.07, o); }
  },
  shatter(big) { if (!this.ctx) return; const t = this.ctx.currentTime, o = [this.bus, this.room]; this.hiss(t, 'bandpass', 2600, 700, 0.8, big ? 0.9 : 0.55, big ? 0.4 : 0.2, o);
    for (let i = 0; i < (big ? 12 : 6); i++) { const f = 1700 + Math.random() * 3600; this.tone(t + Math.random() * 0.22, 'sine', f, f * 0.97, 0.06, 0.09 + Math.random() * 0.1, o); } },
  casing(shell) { if (!this.ctx) return; const f = shell ? 900 : 3300 + Math.random() * 900; for (let i = 0; i < 3; i++) this.tone(this.ctx.currentTime + i * (0.075 - i * 0.012), shell ? 'triangle' : 'sine', f * (1 + i * 0.03), f, 0.07 / (i + 1), shell ? 0.03 : 0.09, [this.bus, this.room]); },
  ping() { if (!this.ctx) return; const t = this.ctx.currentTime + 0.03; [2480, 3710, 5290].forEach((f, i) => this.tone(t, 'sine', f, f * 0.995, 0.2 / (i + 1), 0.55, [this.bus, this.room])); },
  step(snow) { if (!this.ctx) return; const t = this.ctx.currentTime; this.hiss(t, 'lowpass', snow ? 1800 : 520, 160, 0.7, 0.16, 0.08, [this.bus]); },
  dash() { if (!this.ctx) return; const t = this.ctx.currentTime; this.hiss(t, 'bandpass', 500, 1500, 0.9, 0.4, 0.2, [this.bus]); this.hiss(t, 'lowpass', 700, 200, 0.7, 0.3, 0.09, [this.bus]); },
  /* the tell before a blow: ice creaking as the arms go back, then a rising rasp. Louder and sharper from behind, and it comes from that side */
  strike(pan, behind, pitch) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, out = c.createGain(), v = behind ? 1.15 : 0.4, L = behind ? 0.6 : 0.4; out.gain.value = v; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan * 0.9)); out.connect(p); p.connect(this.bus); p.connect(this.room); } else out.connect(this.bus);
    for (let i = 0; i < (behind ? 5 : 3); i++) { const k = t + i * 0.045 + Math.random() * 0.02; this.hiss(k, 'bandpass', 2600 + Math.random() * 1800, 1500, 5, 0.75, 0.035, [out]); this.tone(k, 'triangle', 1100 + Math.random() * 700, 700, 0.16, 0.04, [out]); }
    this.hiss(t + 0.05, 'bandpass', 420, 2100, 2.2, 0.7, L, [out]); const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(pitch * 0.9, t); o.frequency.exponentialRampToValueAtTime(pitch * 2.3, t + L); f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(1700, t + L); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.9, t + L * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + L + 0.06); o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + L + 0.1);
  },
  groan(dist, pitch) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, v = 0.34 / (1 + dist * 0.28), o = c.createOscillator(), g = c.createGain(), L = 0.7 + Math.random() * 0.7;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(pitch * (0.9 + Math.random() * 0.3), t); o.frequency.linearRampToValueAtTime(pitch * 1.25, t + L * 0.4); o.frequency.linearRampToValueAtTime(pitch * 0.6, t + L);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + L * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + L);
    [[430, 7], [1080, 9], [2900, 14]].forEach(([f, q], i) => { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.linearRampToValueAtTime(f * (i ? 0.75 : 1.4), t + L); o.connect(b); b.connect(g); });
    g.connect(this.bus); g.connect(this.storm); o.start(t); o.stop(t + L + 0.05);
  },
  hurt() { if (!this.ctx) return; const t = this.ctx.currentTime; this.tone(t, 'sine', 130, 40, 0.9, 0.2, [this.bus]); this.hiss(t, 'lowpass', 900, 200, 1, 0.6, 0.12, [this.bus]); },
  beat() { if (!this.ctx) return; const t = this.ctx.currentTime; this.tone(t, 'sine', 70, 38, 0.6, 0.12, [this.bus]); this.tone(t + 0.17, 'sine', 60, 34, 0.45, 0.12, [this.bus]); },
  sting(up) { if (!this.ctx) return; const t = this.ctx.currentTime; (up ? [73.4, 110, 146.8, 174.6] : [146.8, 138.6, 98, 69.3]).forEach((f, i) => { this.tone(t + i * 0.28, 'sawtooth', f, f * 0.99, 0.13, 1.5, [this.storm], 0.06); this.tone(t + i * 0.28, 'triangle', f, f, 0.2, 1.2, [this.bus, this.storm], 0.04); }); },
  steam() { if (!this.ctx) return; const t = this.ctx.currentTime; this.hiss(t, 'highpass', 2600, 1200, 0.7, 0.8, 1.8, [this.bus, this.room]); this.tone(t, 'sine', 90, 34, 0.9, 0.6, [this.bus]); },
  tuning(len, n) { if (!this.ctx) return; const t = this.ctx.currentTime, o = [this.bus, this.room]; for (let i = 0; i < 14; i++) { const k = t + i * len / 14; this.hiss(k, 'bandpass', 600 + Math.random() * 2400, 500 + Math.random() * 1800, 4, 0.3, len / 11, o); if (i % 3 === 1) this.tone(k, 'sine', 500 + n * 160 + Math.random() * 900, 300 + Math.random() * 1500, 0.09, 0.2, o, 0.02); } },
  answer(n) { if (!this.ctx) return; const t = this.ctx.currentTime; [0, 1, 2, 3].slice(0, n + 2).forEach((k, i) => { this.tone(t + i * 0.13, 'triangle', 392 * Math.pow(1.26, i), 392 * Math.pow(1.26, i), 0.22, 0.4, [this.bus, this.room]); }); },
  buy() { this.metal(620, 0.7, 0.12); this.metal(930, 0.6, 0.2, 0.09); },
  no() { if (this.ctx) this.tone(this.ctx.currentTime, 'square', 130, 95, 0.12, 0.13, [this.bus]); },
  ambient() {
    if (!this.ctx || this.amb) return; const c = this.ctx, mk = (f, q, lvl, rate, depth) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); s.buffer = this.noise; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = lvl; l.frequency.value = rate; lg.gain.value = depth; l.connect(lg); lg.connect(b.frequency); s.connect(b); b.connect(g); g.connect(this.bus); s.start(); l.start(); return g; };
    this.amb = [mk(340, 2.6, 0.16, 0.09, 150), mk(780, 7, 0.07, 0.057, 260), mk(110, 1, 0.16, 0.13, 30)];
  },
  crackle(v) { if (!this.ctx) return; this.hiss(this.ctx.currentTime, 'bandpass', 1400 + Math.random() * 2500, 900, 3, v, 0.012, [this.bus]); }
};
