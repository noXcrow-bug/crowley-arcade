'use strict';
/* Ironvale — 8-bit music and sound */
let AC = null, master, musicGain, sfxGain, noiseBuf, pulse25, pulse125, pulse50, musicOn = true, musicMode = 'day';
function pulseWave(duty) { const n = 32, re = new Float32Array(n), im = new Float32Array(n); for (let k = 1; k < n; k++) re[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty); return AC.createPeriodicWave(re, im); }
function initAudio() {
  if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; return; }
  master = AC.createGain(); master.gain.value = .5; master.connect(AC.destination);
  musicGain = AC.createGain(); musicGain.gain.value = musicOn ? .3 : 0;
  const dl = AC.createDelay(1), fb = AC.createGain(); dl.delayTime.value = .3; fb.gain.value = .2; musicGain.connect(master); musicGain.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(master);
  sfxGain = AC.createGain(); sfxGain.gain.value = .55; sfxGain.connect(master);
  noiseBuf = AC.createBuffer(1, AC.sampleRate * .5, AC.sampleRate); const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  pulse25 = pulseWave(.25); pulse125 = pulseWave(.125); pulse50 = pulseWave(.5);
  nextT = AC.currentTime + .1; setInterval(sched, 40);
}
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function midi(s) { const m = s.match(/^([A-G])(#?)(-?\d)$/); return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] ? 1 : 0); }
const fq = m => 440 * Math.pow(2, (m - 69) / 12);
function tone(t, f, dur, vol, type, dest) { const o = AC.createOscillator(); if (typeof type === 'string') o.type = type; else o.setPeriodicWave(type); o.frequency.setValueAtTime(f, t);
  const g = AC.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.linearRampToValueAtTime(vol * .7, t + Math.max(.012, dur * .6)); g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(g); g.connect(dest || musicGain); o.start(t); o.stop(t + dur + .02); }
function slide(t, f0, f1, d, v, type) { const o = AC.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); const g = AC.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(sfxGain); o.start(t); o.stop(t + d + .02); }
function nz(t, ft, f, d, v, dest) { const s = AC.createBufferSource(); s.buffer = noiseBuf; const fl = AC.createBiquadFilter(); fl.type = ft; fl.frequency.value = f; const g = AC.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(fl); fl.connect(g); g.connect(dest || sfxGain); s.start(t); s.stop(t + d + .02); }
function drum(t, k) {
  if (k === 'k') { const o = AC.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + .12); const g = AC.createGain(); g.gain.setValueAtTime(.8, t); g.gain.exponentialRampToValueAtTime(.001, t + .15); o.connect(g); g.connect(musicGain); o.start(t); o.stop(t + .17); }
  else if (k === 's') nz(t, 'bandpass', 1800, .12, .45, musicGain);
  else if (k === 'h') nz(t, 'highpass', 7000, .04, .22, musicGain);
}
const CH = { Dm: ['D3', 'F3', 'A3'], C: ['C3', 'E3', 'G3'], F: ['F3', 'A3', 'C4'], G: ['G2', 'B2', 'D3'], Am: ['A2', 'C3', 'E3'], E: ['E2', 'G#2', 'B2'], D: ['D3', 'F#3', 'A3'], Em: ['E2', 'G2', 'B2'],
  B: ['B2', 'D#3', 'F#3'], A: ['A2', 'C#3', 'E3'], 'F#m': ['F#2', 'A2', 'C#3'], Cm: ['C3', 'D#3', 'G3'], Ab: ['G#2', 'C3', 'D#3'], Fm: ['F2', 'G#2', 'C3'] };
const L = s => s.trim().split(/\s+/);
/* All tracks are original compositions. Format: lead tokens per step (8th notes); '-' holds, '.' rests. spb = steps per bar. */
const SONGS = {
  title: { bpm: 120, spb: 8, lead: L(`C5 - G4 - C5 - E5 - D5 - - C5 B4 - G4 - A4 - C5 - F5 - E5 D5 E5 - - - - - - - F5 - E5 - D5 - C5 - B4 - C5 - D5 - G4 - A4 - B4 - C5 - D5 B4 C5 - - - - - - -`),
    chords: ['C', 'G', 'F', 'C', 'F', 'G', 'F', 'C'], bass: [0, null, 7, null, 12, null, 7, null], drums: 'k...s...', arp: true, lw: 'p25', lv: .09 },
  day: { bpm: 150, spb: 8, lead: L('A4 - D5 - E5 F5 E5 D5 C5 - A4 - G4 A4 C5 - D5 - F5 - G5 A5 G5 F5 E5 - C5 - D5 - - - A5 - G5 F5 E5 - D5 - C5 D5 E5 - A4 - - - D5 E5 F5 G5 A5 - C6 - B5 A5 G5 E5 D5 - - -'),
    chords: ['Dm', 'C', 'Dm', 'C', 'F', 'Am', 'Dm', 'G'], bass: [0, null, 7, null, 12, null, 7, null], drums: 'k.h.s.hh', arp: true, lw: 'p25', lv: .09 },
  // "Lantern Hill": a calm pentatonic town tune with a lilting, temple-town feel
  lantern: { bpm: 104, spb: 8, lead: L(`B4 - A4 - G4 A4 B4 - D5 - - B4 A4 - - - G4 - A4 B4 A4 - G4 E4 D4 - - - E4 - - -
      G4 - A4 - B4 - D5 - E5 - D5 B4 A4 - - - B4 - A4 G4 E4 - G4 A4 G4 - - - - - - -
      E5 - - D5 B4 - D5 - E5 - G5 - E5 D5 B4 - A4 - B4 D5 B4 - A4 G4 A4 - - - B4 - - -
      D5 - B4 - A4 - G4 - A4 - B4 A4 G4 - E4 - D4 - E4 G4 A4 - B4 A4 G4 - - - - - - -`),
    chords: ['G', 'Em', 'C', 'D', 'G', 'Em', 'C', 'G', 'Em', 'C', 'D', 'D', 'G', 'Am', 'D', 'G'], bass: [0, null, null, 7, null, null, 12, null], drums: 'k...h.h.', arp: true, lw: 'p125', lv: .1, kot: 1 },
  // "Shepherd's Road"
  meadow2: { bpm: 132, spb: 8, lead: L(`G4 B4 D5 - B4 - G4 - A4 - C5 - E5 D5 C5 - B4 D5 G5 - F#5 - E5 D5 C5 - A4 - D5 - - -
      G4 B4 D5 - E5 - D5 B4 C5 - E5 - G5 F#5 E5 C5 D5 - B4 - A4 G4 A4 - G4 - - - D4 - - -`),
    chords: ['G', 'C', 'G', 'D', 'G', 'C', 'D', 'G'], bass: [0, null, 7, null, 0, null, 7, null], drums: 'k.h.s.h.', arp: true, lw: 'p25', lv: .085 },
  night: { bpm: 92, spb: 8, lead: L('A4 - - - C5 - B4 - A4 - - - E4 - - - F4 - - - G4 - A4 - E4 - - - - - - - A4 - C5 - D5 - E5 - D5 - C5 - B4 - G4 - A4 - - - G4 - F4 - E4 - - - - - - -'),
    chords: ['Am', 'Am', 'F', 'E', 'Am', 'G', 'F', 'E'], bass: [0, null, null, null, 7, null, null, null], drums: 'k.......', arp: false, lw: 'p50', lv: .07, slow: 1 },
  // "Moonlit Watch"
  night2: { bpm: 84, spb: 8, lead: L(`E5 - - - D5 - B4 - A4 - - - G4 - - - A4 - B4 - D5 - - - E4 - - - - - - -
      G4 - - - A4 - B4 - D5 - E5 - D5 - B4 - A4 - - - G4 - E4 - D4 - - - - - - -`),
    chords: ['Em', 'C', 'G', 'D', 'Em', 'C', 'D', 'Em'], bass: [0, null, null, null, 7, null, null, null], drums: '....h...', arp: true, lw: 'p125', lv: .08, slow: 1, kot: 1 },
  // "Under the Pines"
  darkwood: { bpm: 98, spb: 8, lead: L(`E4 - - - G4 - F#4 - E4 - - - B3 - - - C4 - - - D4 - E4 - B3 - - - - - - -
      E4 - G4 - B4 - A4 - G4 - F#4 - E4 - D4 - C4 - E4 - B3 - D4 - E4 - - - - - - -`),
    chords: ['Em', 'Em', 'C', 'B', 'Em', 'Em', 'C', 'B'], bass: [0, null, null, 0, 7, null, null, 7], drums: 'k...k.h.', arp: false, lw: 'p50', lv: .08 },
  // "Bogwater"
  fen: { bpm: 76, spb: 8, lead: L(`D4 - - - F4 - E4 - D4 - - - - - A3 - C4 - - - D4 - - - A3 - - - - - - -
      F4 - - - G4 - A4 - G4 - F4 - E4 - D4 - C4 - - - E4 - - - D4 - - - - - - -`),
    chords: ['Dm', 'Dm', 'C', 'Am', 'F', 'C', 'Am', 'Dm'], bass: [0, null, null, null, 0, null, 7, null], drums: '......h.', arp: true, lw: 'p50', lv: .075, slow: 1, wob: 1 },
  // "Hoarfrost"
  frost: { bpm: 92, spb: 8, lead: L(`E5 - - A5 - - E5 - B5 - A5 - - - - - F#5 - - E5 - - C#5 - E5 - - - - - - -
      A5 - - B5 - - C#6 - E6 - - C#6 - B5 A5 - F#5 - E5 - C#5 - B4 - A4 - - - - - - -`),
    chords: ['A', 'E', 'F#m', 'E', 'A', 'D', 'E', 'A'], bass: [0, null, null, null, 7, null, null, null], drums: '....h...', arp: true, lw: 'p125', lv: .08, slow: 1, kot: 1 },
  // "Cinder March"
  ember: { bpm: 148, spb: 8, lead: L(`C4 C4 D#4 C4 G4 - F4 D#4 D4 - D#4 D4 C4 - G3 - C4 C4 D#4 C4 G4 - G#4 - G4 - F4 - D#4 - D4 -
      C5 - B4 - G#4 - G4 - F4 - G4 - G#4 - G4 F4 D#4 - D4 - C4 - B3 - C4 - - - G3 - - -`),
    chords: ['Cm', 'G', 'Cm', 'G', 'Ab', 'Fm', 'G', 'Cm'], bass: [0, 0, 12, 0, 0, 0, 12, 7], drums: 'kks.kks.', arp: true, lw: 'p25', lv: .08 },
  // "Deep Hollow"
  cave: { bpm: 64, spb: 8, lead: L(`A3 - - - - - - . . . . . E4 - - - D4 - - - C4 - - - B3 - - - - - - .
      . . A3 - - - . . F4 - - - E4 - - - D4 - - - B3 - - - A3 - - - - - - -`),
    chords: ['Am', 'Am', 'Dm', 'E', 'Am', 'F', 'Dm', 'E'], bass: [0, null, null, null, null, null, null, null], drums: '........', arp: false, lw: 'tri', lv: .12, slow: 1 },
  tavern: { bpm: 200, spb: 6, lead: L('D5 B4 G4 D5 B4 G4 E5 C5 A4 E5 C5 A4 D5 B4 G4 B4 D5 G5 F#5 D5 A4 D5 - - G5 F#5 E5 D5 C5 B4 C5 B4 A4 G4 A4 B4 A4 B4 C5 D5 E5 F#5 G5 - D5 G4 - -'),
    chords: ['G', 'C', 'G', 'D', 'G', 'Am', 'D', 'G'], bass: [0, null, 7, 12, null, 7], drums: 'k.hs.h', arp: false, lw: 'p25', lv: .085 },
  // "Market Day"
  festival: { bpm: 176, spb: 6, lead: L(`G4 A4 B4 D5 B4 G4 A4 B4 C5 E5 C5 A4 B4 C5 D5 G5 D5 B4 C5 B4 A4 D5 - - G4 A4 B4 D5 B4 G4 E5 D5 C5 B4 C5 E5 D5 B4 A4 F#4 A4 D5 G4 - - G5 - -`),
    chords: ['G', 'C', 'G', 'D', 'G', 'C', 'D', 'G'], bass: [0, null, 12, 7, null, 12], drums: 'kshksh', arp: true, lw: 'p25', lv: .085 },
  raid: { bpm: 168, spb: 8, lead: L('A4 A4 C5 A4 D5 A4 E5 D5 C5 C5 E5 C5 F5 E5 D5 C5 A4 A4 C5 A4 D5 A4 E5 G5 F5 E5 D5 C5 B4 - G#4 - A5 - E5 - C5 - A4 - F5 - C5 - A4 - F4 - G5 - D5 - B4 - G4 - E5 - G#4 - B4 - E5 -'),
    chords: ['Am', 'F', 'Am', 'E', 'Am', 'F', 'G', 'E'], bass: [0, 0, 12, 0, 7, 0, 12, 0], drums: 'kks.k.sh', arp: true, lw: 'p25', lv: .085 },
  boss: { bpm: 184, spb: 8, lead: L('E5 - E5 D5 E5 - G5 - F#5 - E5 - D5 - B4 - E5 - E5 D5 E5 - A5 - G5 F#5 E5 D5 B4 - - - C5 - C5 B4 C5 - E5 - D5 - C5 - B4 - G4 - A4 B4 C5 D5 E5 F#5 G5 A5 B5 - - - B4 - - -'),
    chords: ['Em', 'Em', 'Em', 'Em', 'C', 'C', 'D', 'E'], bass: [0, 12, 0, 12, 0, 12, 7, 12], drums: 'kskskssk', arp: true, lw: 'p25', lv: .09 },
  // "Wrath of the Deep" (later bosses)
  boss2: { bpm: 176, spb: 8, lead: L(`D5 D5 A4 D5 F5 E5 D5 C5 A4 - G4 A4 F4 - E4 - D5 D5 A4 D5 F5 G5 A5 G5 F5 - E5 - C#5 - A4 -
      D6 - C6 - A5 - F5 - G5 - F5 - E5 - D5 - E5 F5 G5 A5 G5 F5 E5 C#5 D5 - - - A4 - - -`),
    chords: ['Dm', 'Dm', 'Dm', 'A', 'Dm', 'C', 'A', 'Dm'], bass: [0, 12, 0, 12, 0, 12, 0, 12], drums: 'kskskksk', arp: true, lw: 'p25', lv: .09 }
};
/* playlists: what plays where; tracks rotate after a few minutes */
const PLAYLISTS = { title: ['title'], meadow: ['day', 'lantern', 'meadow2'], village: ['lantern', 'meadow2'], night: ['night', 'night2'], darkwood: ['darkwood', 'night2'],
  fen: ['fen'], frost: ['frost'], ember: ['ember'], cave: ['cave'], tavern: ['tavern', 'festival'], festival: ['festival', 'tavern'], raid: ['raid'], boss: ['boss'], boss2: ['boss2'] };
const ROTATE = 150, plIdx = {};
let nextT = 0, song = SONGS.title, sbar = -1, barStep = 0, songT = 0, curList = 'title', duckUntil = 0;
function sched() {
  if (!AC) return;
  if (!musicOn || AC.state !== 'running') { nextT = AC.currentTime + .05; return; }
  if (nextT < AC.currentTime) nextT = AC.currentTime + .02;
  musicGain.gain.value = AC.currentTime < duckUntil ? .06 : .3;
  while (nextT < AC.currentTime + .15) { const d = 60 / song.bpm / 2; playStep(nextT); nextT += d; songT += d; }
}
function pickSong() {
  const key = PLAYLISTS[musicMode] ? musicMode : 'meadow', list = PLAYLISTS[key];
  if (key !== curList) { curList = key; songT = 0; return SONGS[list[(plIdx[key] || 0) % list.length]]; }
  if (songT > ROTATE && list.length > 1) { plIdx[key] = ((plIdx[key] || 0) + 1) % list.length; songT = 0; return SONGS[list[plIdx[key]]]; }
  return song;
}
function playStep(t) {
  const s0 = song, bars0 = s0.lead.length / s0.spb;
  if (barStep === 0) { const want = (sbar + 1) % bars0 === 0 || curList !== musicMode ? pickSong() : song; if (want !== song) { song = want; sbar = 0; } else sbar++; }
  const s = song, bars = s.lead.length / s.spb, i = barStep, b = ((sbar % bars) + bars) % bars, spb = 60 / s.bpm / 2, li = b * s.spb + i, tk = s.lead[li];
  if (tk && tk !== '-' && tk !== '.') { let dur = 1; while (s.lead[li + dur] === '-') dur++;
    const w = s.lw === 'p25' ? pulse25 : s.lw === 'p125' ? pulse125 : s.lw === 'tri' ? 'triangle' : pulse50, f = fq(midi(tk));
    if (s.kot) { tone(t, f, Math.min(dur * spb * .95, .9), s.lv, w); tone(t, f * 2, .08, s.lv * .35, 'triangle'); }
    else if (s.wob) { const o = AC.createOscillator(), g = AC.createGain(), lfo = AC.createOscillator(), lg = AC.createGain(); o.setPeriodicWave(w); o.frequency.value = f; lfo.frequency.value = 5; lg.gain.value = f * .02; lfo.connect(lg); lg.connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(s.lv, t + .02); g.gain.linearRampToValueAtTime(0, t + dur * spb * .95); o.connect(g); g.connect(musicGain); o.start(t); lfo.start(t); o.stop(t + dur * spb); lfo.stop(t + dur * spb); }
    else tone(t, f, dur * spb * .92, s.lv, w); }
  const ch = CH[s.chords[b % s.chords.length]], root = midi(ch[0]) - 12, bo = s.bass[i];
  if (bo != null) tone(t, fq(root + bo), spb * (s.slow ? 3.6 : .9), .22, 'triangle');
  if (s.arp) tone(t, fq(midi(ch[i % 3]) + (s.kot ? 24 : 12)), spb * (s.kot ? .9 : .5), s.kot ? .03 : .035, pulse125);
  const dk = s.drums[i]; if (dk && dk !== '.') drum(t, dk);
  barStep = (barStep + 1) % s.spb;
}
/* short jingles over the music, which ducks while they play */
const JINGLES = {
  dawn: [['G4', 1], ['C5', 1], ['E5', 1], ['G5', 3]],
  found: [['C5', 1], ['E5', 1], ['G5', 1], ['C6', 2], ['G5', 1], ['C6', 4]],
  victory: [['G4', 1], ['G4', 1], ['G4', 1], ['C5', 3], ['A#4', 3], ['C5', 2], ['A#4', 1], ['C5', 6]],
  tier: [['E5', 1], ['G5', 1], ['B5', 1], ['E6', 4]],
  fall: [['E5', 2], ['D#5', 2], ['D5', 2], ['C#5', 6]],
  boss: [['E4', 1], ['G4', 1], ['A#4', 1], ['E5', 4]],
  raid: [['A3', 2], ['A3', 1], ['C4', 1], ['E4', 4]],
  win: [['C5', 1], ['E5', 1], ['G5', 1], ['C6', 2], ['B5', 1], ['C6', 1], ['D6', 2], ['E6', 6]]
};
function jingle(k) {
  if (!AC || !musicOn) { sfx('level'); return; }
  const J = JINGLES[k], st = .13; let t = AC.currentTime + .03;
  for (const [n, d] of J) { tone(t, fq(midi(n)), d * st * .95, .16, pulse25, sfxGain); tone(t, fq(midi(n)) / 2, d * st * .95, .1, 'triangle', sfxGain); t += d * st; }
  duckUntil = t + .3;
}
function startTitleMusic() { initAudio(); if (AC && AC.state !== 'running') AC.resume(); musicMode = 'title'; }
function sfx(k, vol) {
  if (!AC) return; const t = AC.currentTime, v = vol == null ? 1 : vol; if (v <= 0.02) return;
  switch (k) {
    case 'swing': nz(t, 'bandpass', 900, .09, .18 * v); break;
    case 'hit': tone(t, 220, .07, .22 * v, 'square', sfxGain); tone(t + .03, 110, .1, .2 * v, 'square', sfxGain); break;
    case 'dummy': nz(t, 'lowpass', 600, .12, .5 * v); tone(t, 160, .06, .15 * v, 'triangle', sfxGain); break;
    case 'break': nz(t, 'bandpass', 420, .16, .45 * v); tone(t, 90, .08, .2 * v, 'square', sfxGain); break;
    case 'place': tone(t, 170, .06, .25 * v, 'triangle', sfxGain); nz(t, 'lowpass', 800, .05, .2 * v); break;
    case 'bow': slide(t, 700, 180, .16, .25 * v, 'triangle'); nz(t, 'highpass', 3000, .06, .15 * v); break;
    case 'xbow': nz(t, 'lowpass', 1200, .1, .6 * v); slide(t, 240, 60, .14, .3 * v, 'square'); break;
    case 'load': tone(t, 330, .04, .18 * v, 'square', sfxGain); tone(t + .09, 494, .05, .18 * v, 'square', sfxGain); break;
    case 'thunk': tone(t, 120, .05, .2 * v, 'triangle', sfxGain); break;
    case 'clang': tone(t, 1318, .45, .12 * v, 'square', sfxGain); tone(t, 1975, .35, .06 * v, 'square', sfxGain); nz(t, 'highpass', 5000, .2, .25 * v); break;
    case 'craft': tone(t, 523, .07, .15 * v, 'square', sfxGain); tone(t + .08, 784, .1, .15 * v, 'square', sfxGain); break;
    case 'coin': tone(t, 988, .06, .15 * v, 'square', sfxGain); tone(t + .07, 1319, .12, .15 * v, 'square', sfxGain); break;
    case 'eat': for (let i = 0; i < 3; i++) nz(t + i * .09, 'bandpass', 1200, .05, .25 * v); break;
    case 'hurt': slide(t, 320, 110, .22, .3 * v, 'square'); break;
    case 'ghoul': slide(t, 180, 55, .45, .22 * v, 'sawtooth'); break;
    case 'groan': slide(t, 110, 80, .5, .08 * v, 'sawtooth'); break;
    case 'deny': tone(t, 140, .12, .15 * v, 'square', sfxGain); break;
    case 'horn': for (let i = 0; i < 2; i++) { tone(t + i * .7, 110, .6, .3 * v, 'sawtooth', sfxGain); tone(t + i * .7, 165, .6, .15 * v, 'square', sfxGain); } break;
    case 'roar': slide(t, 200, 40, 1.1, .45 * v, 'sawtooth'); nz(t, 'lowpass', 500, 1, .4 * v); break;
    case 'fanfare': ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => tone(t + i * .14, fq(midi(n)), i === 3 ? .6 : .14, .18 * v, pulse25, sfxGain)); break;
    case 'cheer': for (let i = 0; i < 6; i++) tone(t + i * .05, 600 + Math.random() * 500, .08, .05 * v, 'square', sfxGain); break;
    case 'animal': slide(t, 300 + Math.random() * 200, 200, .25, .1 * v, 'triangle'); break;
    case 'splash': nz(t, 'lowpass', 900, .3, .3 * v); break;
    case 'fire': nz(t, 'lowpass', 400, .5, .4 * v); slide(t, 160, 60, .4, .15 * v, 'sawtooth'); break;
    case 'ice': nz(t, 'highpass', 4000, .3, .3 * v); tone(t, 2000, .1, .05 * v, 'triangle', sfxGain); break;
    case 'level': ['G4', 'B4', 'D5', 'G5'].forEach((n, i) => tone(t + i * .1, fq(midi(n)), .2, .15 * v, pulse25, sfxGain)); break;
  }
}
