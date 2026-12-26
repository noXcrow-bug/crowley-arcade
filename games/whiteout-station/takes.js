/* Whiteout Station gun sounds: recordings of real guns (Free Firearm Sound Library, public domain, CC0), cut and mastered into takes.mp3.
   TAKE says where each clip sits in that file: [start, length] in seconds. Numbered clips are different takes of the same thing.
   Shell casings are the exception: those are built, since the library has none. If the file cannot load, the old sounds in sound.js play. */
const TAKE = {"warden0":[0.1,1.3],"warden1":[1.47,1.3],"warden2":[2.84,1.3],"coach0":[4.21,1.9],"coach1":[6.18,1.9],"trapline0":[8.15,1.6],"trapline1":[9.82,1.6],"trapline2":[11.49,1.6],"harrow0":[13.16,1.9],"harrow1":[15.13,1.9],"harrow2":[17.1,1.9],"moosejaw0":[19.07,1.7],"moosejaw1":[20.84,1.7],"moosejaw2":[22.61,1.7],"tinsmith0":[24.38,0.85],"tinsmith1":[25.3,0.85],"tinsmith2":[26.22,0.85],"tinsmith3":[27.14,0.85],"garrison0":[28.06,1.5],"garrison1":[29.63,1.5],"garrison2":[31.2,1.5],"longhaul0":[32.77,1.1],"longhaul1":[33.94,1.1],"longhaul2":[35.11,1.1],"longhaul3":[36.28,1.1],"kodiak0":[37.45,2.4],"kodiak1":[39.92,2.4],"kingfisher0":[42.39,2.2],"kingfisher1":[44.66,2.2],"foxfire0":[46.93,1.0],"revOpen":[48.0,0.16],"revEject":[48.23,0.12],"revLoad0":[48.42,0.2],"revLoad1":[48.69,0.14],"revShut":[48.9,0.16],"revDry":[49.13,0.1],"brkOpen":[49.3,0.14],"shell0":[49.51,0.2],"shell1":[49.78,0.32],"brkShut":[50.17,0.2],"brkDry":[50.44,0.1],"levDown":[50.61,0.24],"levUp":[50.92,0.22],"levDry":[51.21,0.12],"gate0":[51.4,0.2],"gate1":[51.67,0.24],"gate2":[51.98,0.2],"gate3":[52.25,0.2],"mUp":[52.52,0.24],"mBack":[52.83,0.22],"mFwd":[53.12,0.26],"mDown":[53.45,0.2],"clip0":[53.72,0.3],"clip1":[54.09,0.24],"bUp":[54.4,0.13],"bBack":[54.6,0.16],"bFwd":[54.83,0.22],"bDown":[55.12,0.14],"bDry":[55.33,0.1],"bOut":[55.5,0.26],"bIn":[55.83,0.18],"pumpBack":[56.08,0.2],"pumpFwd":[56.35,0.26],"pumpDry":[56.68,0.12],"tube0":[56.87,0.22],"tube1":[57.16,0.18],"tube2":[57.41,0.2],"smgOut":[57.68,0.14],"smgIn":[57.89,0.16],"smgBolt":[58.12,0.3],"smgDry":[58.49,0.12],"garClip":[58.68,0.16],"garBolt":[58.91,0.16],"garDry":[59.14,0.12],"garBack":[59.33,0.28],"lmgOut":[59.68,0.3],"lmgIn":[60.05,0.18],"lmgBolt":[60.3,0.38],"lift0":[60.75,0.25],"lift1":[61.07,0.14],"brassWood0":[61.28,0.5],"brassWood1":[61.85,0.5],"brassWood2":[62.42,0.5],"brassWood3":[62.99,0.5],"brassStone0":[63.56,0.75],"brassStone1":[64.38,0.75],"brassStone2":[65.2,0.75],"brassStone3":[66.02,0.75],"brassSnow0":[66.84,0.16],"brassSnow1":[67.07,0.16],"brassSnow2":[67.3,0.16],"hullWood0":[67.53,0.42],"hullWood1":[68.02,0.42],"hullWood2":[68.51,0.42],"hullSnow0":[69.0,0.16],"hullSnow1":[69.23,0.16],"ping":[69.46,0.9]};
/* which recordings each gun uses. shot: volume. mech: the moving parts heard under the shot. r: playback speed */
const VOICE = {
  warden: { shot: 0.8, dry: 'revDry', out: 'revOpen', eject: 'revEject', in: 'revLoad*', shut: 'revShut' },
  coach: { shot: 0.98, dry: 'brkDry', out: 'brkOpen', in: 'shell*', shut: 'brkShut' },
  trapline: { shot: 0.9, dry: 'levDry', a: 'levDown', b: 'levUp', in: 'gate*', end: 'lift1' },
  harrow: { shot: 0.98, dry: 'bDry', a: 'mUp', c: 'mBack', d: 'mFwd', f: 'mDown', in: 'clip*', end: 'mDown' },
  kodiak: { shot: 1.12, dry: 'bDry', a: 'bUp', c: 'bBack', d: 'bFwd', f: 'bDown', out: 'bOut', in: 'bIn', shut: 'bDown', r: 0.88 },
  moosejaw: { shot: 0.98, dry: 'pumpDry', a: 'pumpBack', b: 'pumpFwd', in: 'tube*', end: 'pumpFwd' },
  tinsmith: { shot: 0.72, mech: ['smgIn', 0.16, 1.5], dry: 'smgDry', out: 'smgOut', in: 'smgIn', shut: 'smgBolt' },
  garrison: { shot: 0.9, mech: ['garBolt', 0.2, 1.35], dry: 'garDry', in: 'garClip', shut: 'garBolt' },
  longhaul: { shot: 0.82, mech: ['garBolt', 0.2, 1], dry: 'garDry', out: 'lmgOut', in: 'lmgIn', shut: 'lmgBolt' },
  foxfire: { shot: 0.85, dry: 'brkDry', out: 'brkOpen', in: 'shell*', shut: 'brkShut', r: 1.2 },
  kingfisher: { shot: 1.1, dry: 'brkDry', out: 'brkOpen', in: 'shell*', shut: 'brkShut', r: 0.88 }
};
const Takes = { bank: null, at: {}, last: {}, sets: {} };
for (const k in TAKE) { const m = k.match(/^(.*?)(\d)$/); if (m) (Takes.sets[m[1]] = Takes.sets[m[1]] || []).push(k); }
Takes.ready = (async () => {
  try {
    const q = await fetch('whiteout-station/takes.mp3?v=1'); if (!q.ok) return; const d = await q.arrayBuffer(), O = window.OfflineAudioContext || window.webkitOfflineAudioContext, c = new O(2, 1, 44100);
    const b = await new Promise((y, n) => c.decodeAudioData(d, y, n)), x = b.getChannelData(0), z = b.getChannelData(1), sr = b.sampleRate, pk = i => Math.max(Math.abs(x[i]), Math.abs(z[i]));
    // browsers pad the start of an mp3 by different amounts, so find where each clip really begins
    for (const k in TAKE) { const [o, l] = TAKE[k], i0 = Math.max(0, Math.floor((o - 0.045) * sr)), i1 = Math.floor((o + Math.min(l, 0.09)) * sr); let m = 0; for (let i = i0; i < i1; i++) m = Math.max(m, pk(i)); let i = i0; while (i < i1 && pk(i) < m * 0.06) i++; Takes.at[k] = Math.max(0, i / sr - 0.0008); }
    Takes.bank = b;
  } catch (e) { }
})();
/* play one clip. 'name*' picks a take that differs from the last one. wet: how much the room answers */
Snd.take = function (k, { v = 1, r = 1, delay = 0, wet = 0.12, cut = 0 } = {}) {
  if (!this.ctx || !Takes.bank) return null; if (k.endsWith('*')) { const L = Takes.sets[k.slice(0, -1)]; let i = Math.floor(Math.random() * L.length); if (L[i] === Takes.last[k]) i = (i + 1) % L.length; k = Takes.last[k] = L[i]; }
  const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), g = c.createGain(); s.buffer = Takes.bank; s.playbackRate.value = r; g.gain.setValueAtTime(v, t); let n = s; if (cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; s.connect(f); n = f; }
  n.connect(g); g.connect(this.bus); if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w); w.connect(this.room); } s.start(t, Takes.at[k], TAKE[k][1]); return g;
};
/* a shot. The echo of this gun's previous shot ducks, so automatic fire stays crisp instead of turning to mush */
Snd.gun = function (g, low, indoors) {
  const d = g.def, w = VOICE[g.id]; if (!this.ctx) return; if (!Takes.bank || !w) return this.shot(d.snd, g.tuned, low); const t = this.ctx.currentTime;
  if (g.tail) { const q = g.tail.gain; q.cancelScheduledValues(t); q.setValueAtTime(q.value, t); q.setTargetAtTime(g.tailV * 0.15, t, 0.035); }
  g.tailV = w.shot; g.tail = this.take(g.id + '*', { v: w.shot, r: (g.tuned && g.id !== 'kodiak' ? 0.94 : 1) * (0.985 + Math.random() * 0.03), wet: indoors ? 0.3 : 0.06 });
  if (w.mech) this.take(w.mech[0], { v: w.mech[1], r: w.mech[2] * (0.96 + Math.random() * 0.08), delay: 0.03, wet: 0 });
  if (low) this.take('bDry', { v: 0.34 + (3 - low) * 0.12, r: 1.1 + (3 - low) * 0.16, delay: 0.02, wet: 0.2 });   // the last rounds rattle in an emptying magazine
};
/* handling: a, c, d, f and b are the action working; out, eject, in, shut and end are the reload; dry is an empty gun */
Snd.act = function (g, part, v = 1, delay = 0) {
  const w = VOICE[g.id]; if (!w || !w[part]) return; if (!Takes.bank) return this.metal({ dry: 1700, out: 660, in: 560, shut: 980, a: 880, b: 1080, c: 820, d: 980, f: 1420 }[part] || 760, 0.85 * v, 0.06, delay);
  this.take(w[part], { v: v * 0.55, r: (w.r || 1) * (0.97 + Math.random() * 0.06), delay });
};
/* brass on the floor: a dull patter on boards, a ring on stone, next to nothing in snow */
{ const old = Snd.casing; let t0 = 0; Snd.casing = function (shell, p) {
  if (!this.ctx || !Takes.bank) return old.call(this, shell); const t = this.ctx.currentTime; if (t - t0 < 0.045) return; t0 = t;
  const r = p && roomAt(p.x, p.z), out = !r || r.open || onRoof(p.x, p.z, p.y), k = out ? 'Snow' : !shell && r.w === 'stone' ? 'Stone' : 'Wood', far = p ? Math.min(...players.map(q => Math.hypot(q.pos.x - p.x, q.pos.z - p.z))) : 1;
  this.take((shell ? 'hull' : 'brass') + k + '*', { v: (out ? 0.2 : shell ? 0.3 : 0.24) * (0.7 + Math.random() * 0.5) / (1 + far * 0.25), r: 0.92 + Math.random() * 0.16, wet: out ? 0 : 0.22 });
}; }
{ const old = Snd.ping; Snd.ping = function () { if (!Takes.bank) return old.call(this); this.take('ping', { v: 0.42, delay: 0.03, wet: 0.35 }); }; }
