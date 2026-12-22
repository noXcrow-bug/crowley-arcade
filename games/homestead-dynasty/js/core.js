// Homestead Dynasty · core.js
// Shared helpers, the game state G and its accessors.
'use strict';
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const fmt = n => (n < 0 ? '-$' : '$') + Math.round(Math.abs(n)).toLocaleString('en-CA');
const esc = s =>
  String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pick = a => a[Math.floor(Math.random() * a.length)];
const newName = sx => {
  const used = new Set(G.people.filter(p => p.alive).map(p => p.name));
  const pool = (sx === 'm' ? MALE : FEMALE).filter(n => !used.has(n));
  return pick(pool.length ? pool : sx === 'm' ? MALE : FEMALE);
};
function hash2(x, y, s) {
  let n = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, y, sc, s) {
  const xi = Math.floor(x / sc),
    yi = Math.floor(y / sc),
    xf = x / sc - xi,
    yf = y / sc - yi,
    sm = t => t * t * (3 - 2 * t),
    u = sm(xf),
    v = sm(yf);
  const a = hash2(xi, yi, s),
    b = hash2(xi + 1, yi, s),
    c = hash2(xi, yi + 1, s),
    d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y, s) => vnoise(x, y, 9, s) * 0.65 + vnoise(x, y, 4, s + 7) * 0.35;

let G = null;
const year = () => Math.floor(G.day / YEAR_DAYS) + 1;
const doy = () => Math.floor(G.day) % YEAR_DAYS;
const season = () => Math.floor(doy() / SEASON_DAYS);
const plantingOpen = () => doy() < 22;
const ageOf = p => year() - p.born;
const person = id => G.people.find(p => p.id === id);
const vehById = id => G.vehicles.find(v => v.id === id);
const implById = id => G.impls.find(m => m.id === id);
const implOf = v => (v && v.impl ? implById(v.impl) : null);
const implOK = (v, m) => m && IMPL[m.type].cls === VEH[v.type].cls && VEH[v.type].hp >= IMPL[m.type].minHp;
const fullName = p => p.name + ' ' + G.family;
const idx = (x, y) => Math.floor(x) + Math.floor(y) * MW;
const inB = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH;
const tileAt = (x, y) => (inB(x, y) ? G.tiles[idx(x, y)] : T.WATER);
const activePl = () => G.pl.slice(0, G.players);
const controlled = pid => activePl().some(p => p.pid === pid);
function hsAt(x, y) {
  const p = G.parcel[idx(x, y)];
  return p >= 0 ? G.hs[p] : null;
}
function inParcel(o, h) {
  return o.x >= h.x0 && o.x <= h.x1 + 1 && o.y >= h.y0 && o.y <= h.y1 + 1;
}
