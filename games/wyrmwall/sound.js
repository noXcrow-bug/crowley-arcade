/* Wyrmwall sound: effects are cut from audio/sfx.mp3 (see clips.js), music is four loops that cross-fade with the fight. */
const Snd = {
  ctx: null, bank: null, mus: {}, want: 'camp', heat: 0, last: {}, sets: {}, n: 0, v: { sfx: .8, mus: .6 },
  async init() {
    if (this.ctx) { this.ctx.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const c = this.ctx = new AC();
    for (const k in CLIPS) { const s = k.replace(/\d$/, ''); (this.sets[s] = this.sets[s] || []).push(k); }
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 7; lim.attack.value = .004; lim.release.value = .16; lim.connect(c.destination);
    this.sb = c.createGain(); this.mb = c.createGain(); this.sb.connect(lim); this.duck = c.createGain(); this.mb.connect(this.duck); this.duck.connect(lim); this.levels();
    const get = async f => { const r = await fetch((window.WW || '') + 'audio/' + f + '.mp3?v=2'); return await c.decodeAudioData(await r.arrayBuffer()); };
    get('sfx').then(b => this.bank = b).catch(() => { });
    for (const k of ['camp', 'battle-low', 'battle-high', 'boss', 'win', 'lose']) get(k).then(b => { this.mus[k] = { b }; if (k === 'camp') this.loop('camp'); if (this.mus['battle-low'] && this.mus['battle-high'] && !this.mus['battle-low'].s) { const t = c.currentTime + .05; this.loop('battle-low', t); this.loop('battle-high', t); } if (k === 'boss') this.loop('boss'); }).catch(() => { });
  },
  levels() { if (!this.ctx) return; this.sb.gain.value = this.v.sfx; this.mb.gain.value = this.v.mus; },
  /* every loop file has .1 s of its own end in front and .25 s of its start behind, so the seam never shows */
  loop(k, t) { const m = this.mus[k], c = this.ctx; if (m.s) return; m.g = c.createGain(); m.g.gain.value = 0; m.s = c.createBufferSource(); m.s.buffer = m.b; m.s.loop = true; m.s.loopStart = .1; m.s.loopEnd = .1 + LOOPS[k]; m.s.connect(m.g); m.g.connect(this.mb); m.s.start(t || 0, .1); },
  tick(dt) {
    if (!this.ctx) return; const w = this.want, g = { camp: w === 'camp' ? .85 : 0, 'battle-low': w === 'battle' ? 1 : 0, 'battle-high': w === 'battle' ? clamp(this.heat, 0, 1) : 0, boss: w === 'boss' ? .9 : 0 };
    for (const k in g) { const m = this.mus[k]; if (m && m.g) m.g.gain.value = damp(m.g.gain.value, g[k], g[k] > m.g.gain.value ? 1.6 : .9, dt); } this.duck.gain.value = damp(this.duck.gain.value, 1, 1.4, dt);
  },
  restart(k) { const m = this.mus[k]; if (!m || !m.s) return; try { m.s.stop(); } catch (e) { } m.s = null; this.loop(k); },
  sting(k) { const m = this.mus[k]; if (!m) return; this.want = 'none'; const s = this.ctx.createBufferSource(); s.buffer = m.b; s.connect(this.mb); s.start(); },
  /* name, then: at = where, v = loudness, r = pitch, ref = how far it carries. Returns a stop function */
  play(name, o = {}) {
    if (!this.bank || this.n > 42) return null; const set = this.sets[name]; if (!set) return null; const c = this.ctx, now = c.currentTime; if (o.gap && now - (this.last[name + 't'] || 0) < o.gap) return null; this.last[name + 't'] = now;
    let i = Math.floor(Math.random() * set.length); if (set.length > 1 && i === this.last[name]) i = (i + 1) % set.length; this.last[name] = i; const [a, l] = CLIPS[set[i]], s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); let v = o.v ?? 1, out = g;
    s.buffer = this.bank; s.playbackRate.value = (o.r || 1) * rnd(.96, 1.04); f.type = 'lowpass'; f.frequency.value = 18000;
    if (o.at) { let best = null; for (const p of PL) { const e = p.ear || p.pos, d = Math.hypot(o.at.x - e.x, o.at.y - e.y, o.at.z - e.z); if (!best || d < best.d) best = { d, p, e }; } if (best) { const ref = o.ref || 14; v *= ref / (ref + best.d); f.frequency.value = clamp(16000 / (1 + best.d * .025), 900, 18000); const x = o.at.x - best.e.x, z = o.at.z - best.e.z, y = best.p.yaw; if (c.createStereoPanner) { out = c.createStereoPanner(); out.pan.value = clamp((x * Math.cos(y) - z * Math.sin(y)) / (best.d + 2) * .8, -.9, .9); g.connect(out); } } }
    if (v < .012) return null; g.gain.value = v; s.connect(f); f.connect(g); out.connect(this.sb); this.n++; s.onended = () => this.n--; s.start(now + (o.delay || 0), a, l); if (o.duck) this.duck.gain.value = 1 - o.duck;
    return () => { try { g.gain.setTargetAtTime(0, c.currentTime, .08); s.stop(c.currentTime + .4); } catch (e) { } };
  } };
const LOOPS = { 'battle-low': 55.65218, 'battle-high': 55.65218, boss: 58.53658, camp: 50.52633 };
