// Homestead Dynasty · art.js
// Side-view SVG illustrations for the dealership, fleet and workshop: drawn from each model's
// shape and its brand colours (body, accent, decal), so new models get art for free.
// Every class has its own silhouette: the wheel layout, cab, tank or boom is what tells a
// tractor from a combine, a skidder or a truck at a glance.
'use strict';

const ART = (() => {
  // shared shading: a light top edge and a darker bottom over any colour
  const DEFS =
    '<defs><linearGradient id="hdShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".22" stop-color="#fff" stop-opacity=".06"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>' +
    '<linearGradient id="hdGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9f0ff"/><stop offset=".45" stop-color="#8cc4e6"/><stop offset=".46" stop-color="#6fa9cf"/><stop offset="1" stop-color="#4c7fa3"/></linearGradient>' +
    '<radialGradient id="hdRim" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></radialGradient></defs>';
  const shade = (hex, a) => {
    const n = parseInt(hex.slice(1), 16),
      f = v => clamp(v + a, 0, 255);
    return '#' + ((1 << 24) | (f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).slice(1);
  };
  const light = hex => {
    const n = parseInt(hex.slice(1), 16);
    return (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 150;
  };
  // a painted panel with shading and an outline
  const P = (x, y, w, h, col, rx = 4) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${col}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="url(#hdShade)" stroke="rgba(0,0,0,.45)" stroke-width="1"/>`;
  const path = (d, col) => `<path d="${d}" fill="${col}"/><path d="${d}" fill="url(#hdShade)" stroke="rgba(0,0,0,.45)" stroke-width="1"/>`;
  // a tyre with lugs, a painted rim, hub and bolts
  const wheel = (cx, cy, r, rim) => {
    const lugs = Math.max(10, Math.round(r * 0.9));
    let t = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#1a1a1a"/><circle cx="${cx}" cy="${cy}" r="${r - 1.5}" fill="none" stroke="#2e2e2e" stroke-width="3" stroke-dasharray="${((2 * Math.PI * (r - 1.5)) / lugs) * 0.5} ${((2 * Math.PI * (r - 1.5)) / lugs) * 0.5}"/>`;
    t += `<circle cx="${cx}" cy="${cy}" r="${r * 0.58}" fill="${rim}"/><circle cx="${cx}" cy="${cy}" r="${r * 0.58}" fill="url(#hdRim)"/><circle cx="${cx}" cy="${cy}" r="${r * 0.58}" fill="none" stroke="rgba(0,0,0,.35)"/>`;
    t += `<circle cx="${cx}" cy="${cy}" r="${r * 0.22}" fill="#3a3a3a"/>`;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      t += `<circle cx="${(cx + Math.cos(a) * r * 0.36).toFixed(1)}" cy="${(cy + Math.sin(a) * r * 0.36).toFixed(1)}" r="${Math.max(0.9, r * 0.05)}" fill="#555"/>`;
    }
    return t;
  };
  const track = (x, y, w, h) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="#161616"/><rect x="${x + 2}" y="${y + 2}" width="${w - 4}" height="${h - 4}" rx="${h / 2 - 2}" fill="none" stroke="#333" stroke-width="3" stroke-dasharray="3 3"/>` +
    `<circle cx="${x + h / 2}" cy="${y + h / 2}" r="${h * 0.36}" fill="#4a4a4a"/><circle cx="${x + w - h / 2}" cy="${y + h / 2}" r="${h * 0.36}" fill="#4a4a4a"/>` +
    [0.33, 0.5, 0.67].map(f => `<circle cx="${x + w * f}" cy="${y + h * 0.6}" r="${h * 0.2}" fill="#5a5a5a"/>`).join('');
  const glass = pts =>
    `<polygon points="${pts}" fill="url(#hdGlass)" stroke="#1d2a33" stroke-width="2.5" stroke-linejoin="round"/>`;
  const stack = (x, y, h) =>
    `<rect x="${x}" y="${y}" width="5" height="${h}" fill="#2e2e2e"/><rect x="${x - 1}" y="${y - 3}" width="7" height="4" rx="1" fill="#555"/>`;
  const lamp = (x, y) => `<rect x="${x}" y="${y}" width="6" height="4" rx="1.5" fill="#fff6c0" stroke="#7a6a20"/>`;
  const decal = (x, y, text, col, size = 11) =>
    `<text x="${x}" y="${y}" font-family="'Barlow Condensed',sans-serif" font-weight="700" font-size="${size}" letter-spacing=".6" fill="${col}">${text.toUpperCase()}</text>`;
  const hitch = (x1, y, x2) => `<path d="M${x1} ${y} L${x2} ${y}" stroke="#3a3a3a" stroke-width="5" stroke-linecap="round"/>`;
  const ghostTractor = x =>
    `<g opacity=".18"><rect x="${x}" y="58" width="40" height="30" rx="4" fill="#222"/><circle cx="${x + 14}" cy="98" r="22" fill="#222"/></g>`;
  const ground =
    '<ellipse cx="120" cy="126" rx="104" ry="6" fill="rgba(0,0,0,.28)"/>';

  // ---------- machines: (c1 body, c2 accent, B brand, d model) ----------
  const V = {
    tractor: (a, b, B, d) => {
      const rim = light(b) ? b : '#d9d9d9';
      return (
        stack(150, 34, 30) +
        P(110, 60, 92, 30, a, 7) + // hood
        `<rect x="198" y="64" width="6" height="22" rx="2" fill="#262626"/>` +
        `<rect x="112" y="72" width="88" height="5" fill="${b}"/>` +
        decal(136, 70, B.name, light(a) ? '#222' : '#fff', 10) +
        P(64, 70, 56, 24, shade(a, -15), 5) + // rear body
        `<path d="M60 78 Q96 50 130 78" fill="none" stroke="${shade(a, -25)}" stroke-width="9"/>` + // fender
        P(66, 20, 58, 52, a, 5) + // cab frame
        glass('72,26 118,26 120,66 74,66') +
        `<rect x="62" y="16" width="66" height="8" rx="3" fill="${light(b) && b !== '#ececec' ? a : '#f1f1f1'}" stroke="rgba(0,0,0,.4)"/>` +
        lamp(64, 26) +
        lamp(196, 60) +
        wheel(96, 98, 28, rim) +
        wheel(178, 106, 18, rim) +
        `<path d="M40 92 L66 92" stroke="#333" stroke-width="5"/>`
      );
    },
    fourwd: (a, b, B) => {
      const rim = light(b) ? b : '#d9d9d9';
      return (
        stack(176, 30, 28) +
        P(36, 62, 84, 32, a, 6) +
        P(124, 58, 84, 34, a, 6) +
        `<rect x="114" y="70" width="16" height="18" fill="#2a2a2a"/>` +
        `<rect x="126" y="70" width="80" height="5" fill="${b}"/>` +
        decal(44, 86, B.name, light(a) ? '#222' : '#fff', 11) +
        P(104, 16, 62, 48, a, 5) +
        glass('110,22 160,22 162,58 112,58') +
        `<rect x="100" y="12" width="70" height="8" rx="3" fill="#f1f1f1" stroke="rgba(0,0,0,.4)"/>` +
        lamp(204, 62) +
        wheel(60, 100, 25, rim) +
        wheel(80, 102, 25, shade(rim, -25)) +
        wheel(164, 100, 25, rim) +
        wheel(184, 102, 25, shade(rim, -25))
      );
    },
    quad: (a, b, B) =>
      stack(178, 28, 28) +
      P(34, 54, 174, 38, a, 7) +
      `<rect x="36" y="66" width="170" height="5" fill="${b === '#ececec' ? '#f5f5f5' : b}"/>` +
      decal(140, 64, B.name, '#fff', 12) +
      P(70, 12, 64, 46, a, 5) +
      glass('76,18 128,18 130,52 78,52') +
      `<rect x="66" y="8" width="72" height="8" rx="3" fill="#f1f1f1" stroke="rgba(0,0,0,.4)"/>` +
      lamp(204, 58) +
      track(30, 90, 82, 32) +
      track(128, 90, 82, 32),
    combine: (a, b, B) =>
      P(40, 38, 152, 64, a, 8) +
      `<rect x="44" y="60" width="144" height="5" fill="${b === '#ececec' ? '#f2f2f2' : b}"/>` +
      decal(66, 88, B.name, light(a) ? '#222' : '#fff', 13) +
      // grain tank with its extension
      path('M64 40 L72 16 H146 L152 40Z', shade(a, -12)) +
      `<rect x="72" y="14" width="74" height="4" fill="#d8b24a"/>` +
      // unloading auger folded along the side
      `<path d="M50 30 L28 30 L18 42" stroke="#585e63" stroke-width="7" fill="none" stroke-linecap="round"/>` +
      // cab out front
      P(152, 12, 46, 44, a, 5) +
      glass('157,17 193,17 196,50 160,50') +
      `<rect x="150" y="8" width="50" height="7" rx="3" fill="#f1f1f1" stroke="rgba(0,0,0,.4)"/>` +
      // feeder house
      path('M192 64 L230 72 L230 92 L192 92Z', shade(a, -30)) +
      stack(60, 22, 18) +
      wheel(170, 100, 26, light(b) ? b : '#d0d0d0') +
      wheel(66, 108, 16, light(b) ? b : '#d0d0d0'),
    skid: (a, b) =>
      P(70, 56, 92, 44, a, 8) +
      `<rect x="82" y="28" width="56" height="38" rx="4" fill="#2b2b2b"/>` +
      glass('88,34 132,34 132,62 88,62') +
      // loader arms reaching forward to a bucket
      path('M78 50 L150 50 L170 76 L160 80 L144 60 L78 60Z', shade(a, -25)) +
      `<path d="M168 70 L196 70 L200 96 L170 96Z" fill="#3a3a3a" stroke="#222"/>` +
      wheel(94, 104, 17, '#777') +
      wheel(140, 104, 17, '#777'),
    carrier: (a, b, B) =>
      P(52, 52, 136, 42, a, 6) +
      decal(104, 86, B.name, light(a) ? '#222' : '#fff', 12) +
      `<rect x="62" y="18" width="62" height="40" rx="4" fill="#2b2b2b"/>` +
      glass('68,24 118,24 118,52 68,52') +
      `<path d="M62 18 L124 18" stroke="${b === '#1d1d1d' ? '#444' : b}" stroke-width="5"/>` +
      // boom ready for a head
      path('M150 50 L200 30 L206 40 L158 60Z', shade(a, -20)) +
      stack(160, 30, 24) +
      track(44, 90, 152, 32),
    skidder: (a, b, B) =>
      // blade, engine, articulation, cab, rear frame with the grapple
      `<rect x="200" y="62" width="10" height="40" rx="2" fill="#3a3a3a"/>` +
      P(140, 56, 62, 36, a, 5) +
      `<rect x="128" y="70" width="16" height="14" fill="#2a2a2a"/>` +
      P(40, 58, 90, 34, a, 5) +
      decal(146, 84, B.name, light(a) ? '#222' : '#fff', 10) +
      `<rect x="90" y="18" width="50" height="44" rx="4" fill="#2b2b2b"/>` +
      glass('95,24 135,24 135,56 95,56') +
      `<path d="M50 60 L30 26 L14 28 L10 44 M30 26 L46 20" stroke="${b === '#1d1d1d' ? '#2b2b2b' : b}" stroke-width="7" fill="none" stroke-linejoin="round"/>` +
      `<path d="M4 44 Q10 64 20 50 M14 44 Q22 62 28 48" stroke="#3a3a3a" stroke-width="4" fill="none"/>` +
      stack(176, 34, 22) +
      wheel(70, 100, 24, '#7a7a7a') +
      wheel(176, 100, 24, '#7a7a7a'),
    forwarder: (a, b, B) =>
      `<rect x="20" y="70" width="114" height="10" fill="#333"/>` +
      [0, 1, 2]
        .map(k => `<rect x="${26 + k * 4}" y="${44 + k * 9}" width="${102 - k * 6}" height="9" rx="4.5" fill="${k % 2 ? '#7a4c22' : '#8a5a2b'}" stroke="#5b3a1a"/>`)
        .join('') +
      [24, 58, 92, 126].map(x => `<rect x="${x}" y="36" width="4" height="40" fill="#444"/>`).join('') +
      `<path d="M140 52 L120 22 L78 22" stroke="${shade(a, -40)}" stroke-width="5" fill="none"/>` +
      P(140, 56, 72, 36, a, 5) +
      decal(150, 86, B.name, light(a) ? '#222' : '#fff', 11) +
      `<rect x="150" y="16" width="50" height="44" rx="4" fill="#2b2b2b"/>` +
      glass('155,22 195,22 195,54 155,54') +
      wheel(40, 100, 19, '#7a7a7a') +
      wheel(84, 100, 19, '#7a7a7a') +
      wheel(122, 100, 19, '#7a7a7a') +
      wheel(190, 100, 20, '#7a7a7a'),
    truck: (a, b, B) =>
      // grain box with a roll tarp, then the cab
      `<rect x="20" y="86" width="150" height="8" fill="#2f2f2f"/>` +
      P(22, 40, 140, 48, '#9aa1a6', 3) +
      `<rect x="22" y="40" width="140" height="6" fill="${b}"/>` +
      `<path d="M22 54 H162 M22 68 H162" stroke="rgba(0,0,0,.18)"/>` +
      P(166, 34, 56, 58, a, 8) +
      glass('176,40 212,40 216,64 176,64') +
      decal(178, 80, B.name, light(a) ? '#222' : '#fff', 10) +
      stack(166, 14, 22) +
      lamp(214, 72) +
      wheel(54, 104, 15, '#c8c8c8') +
      wheel(88, 104, 15, '#c8c8c8') +
      wheel(196, 104, 15, '#c8c8c8'),
    pickup: (a, b, B) =>
      path('M28 70 H120 V56 Q122 42 138 40 H168 Q180 40 190 56 L208 64 Q216 66 216 78 V92 H28Z', a) +
      `<rect x="30" y="58" width="88" height="10" fill="${shade(a, -25)}"/>` +
      glass('140,46 168,46 182,62 140,62') +
      `<rect x="28" y="86" width="188" height="6" fill="#2b2b2b"/>` +
      decal(150, 80, B.name, light(a) ? '#222' : '#fff', 10) +
      lamp(208, 68) +
      wheel(66, 100, 17, '#c8c8c8') +
      wheel(178, 100, 17, '#c8c8c8'),
    semi: (a, b, B) =>
      // hopper trailer with two hopper bays
      path('M6 46 H158 L150 74 L132 96 H108 L96 74 L70 74 L58 96 H34 L18 74Z', '#c3c9cd') +
      `<rect x="6" y="42" width="152" height="6" fill="${b === '#ececec' ? '#8c949a' : b}"/>` +
      `<path d="M6 58 H158" stroke="rgba(0,0,0,.15)"/>` +
      P(166, 34, 60, 60, a, 10) +
      glass('176,42 214,42 218,64 176,64') +
      decal(176, 82, B.name, light(a) ? '#222' : '#fff', 10) +
      stack(166, 12, 24) +
      lamp(218, 72) +
      wheel(26, 106, 13, '#c8c8c8') +
      wheel(54, 106, 13, '#c8c8c8') +
      wheel(184, 106, 14, '#c8c8c8') +
      wheel(212, 106, 14, '#c8c8c8'),
    logtruck: (a, b, B) =>
      [0, 1, 2]
        .map(k => `<rect x="12" y="${46 + k * 13}" width="142" height="12" rx="6" fill="${k % 2 ? '#7a4c22' : '#8a5a2b'}" stroke="#5b3a1a"/><circle cx="151" cy="${52 + k * 13}" r="5" fill="#d9b27a" stroke="#8a5a2b"/>`)
        .join('') +
      [18, 82, 140].map(x => `<rect x="${x}" y="36" width="5" height="62" fill="#2f2f2f"/>`).join('') +
      `<rect x="10" y="88" width="150" height="7" fill="#2f2f2f"/>` +
      P(164, 34, 60, 60, a, 10) +
      glass('174,42 212,42 216,64 174,64') +
      decal(174, 82, B.name, light(a) ? '#222' : '#fff', 10) +
      `<rect x="160" y="24" width="4" height="70" fill="#444"/>` +
      lamp(216, 72) +
      wheel(36, 106, 13, '#c8c8c8') +
      wheel(64, 106, 13, '#c8c8c8') +
      wheel(194, 106, 14, '#c8c8c8'),
    lowboy: (a, b, B) =>
      `<rect x="8" y="82" width="140" height="10" fill="#2f3336"/>` +
      `<path d="M8 82 H148" stroke="#f2c230" stroke-width="3" stroke-dasharray="8 6"/>` +
      `<path d="M146 92 L160 66 H172 V80 L160 92Z" fill="#2f3336"/>` +
      P(168, 34, 58, 60, a, 10) +
      glass('178,42 216,42 220,64 178,64') +
      decal(178, 82, B.name, light(a) ? '#222' : '#fff', 10) +
      lamp(220, 72) +
      wheel(22, 104, 11, '#c8c8c8') +
      wheel(46, 104, 11, '#c8c8c8') +
      wheel(186, 104, 14, '#c8c8c8') +
      wheel(212, 104, 14, '#c8c8c8'),
    tele: (a, b, B) =>
      P(64, 62, 128, 34, a, 6) +
      decal(132, 90, B.name, light(a) ? '#222' : '#fff', 11) +
      `<rect x="76" y="26" width="46" height="44" rx="4" fill="#2b2b2b"/>` +
      glass('81,32 117,32 117,64 81,64') +
      // telescopic boom with forks
      `<g transform="rotate(-16 120 60)">${P(110, 50, 110, 14, b === '#f2c230' ? '#f2c230' : shade(a, -20), 4)}<rect x="196" y="53" width="24" height="8" fill="${shade(a, -40)}"/></g>` +
      `<path d="M222 24 L222 50 L236 50" stroke="#333" stroke-width="4" fill="none"/>` +
      wheel(92, 102, 20, '#c8c8c8') +
      wheel(168, 102, 20, '#c8c8c8'),
  };

  // ---------- implements: (c1 body, c2 accent, B brand, d model) ----------
  const I = {
    disc: a =>
      hitch(200, 70, 232) +
      P(30, 58, 172, 14, a, 3) +
      [...Array(8)]
        .map((_, k) => `<ellipse cx="${42 + k * 22}" cy="96" rx="7" ry="17" fill="#b6bdc2" stroke="#59616a" stroke-width="2"/><ellipse cx="${44 + k * 22}" cy="96" rx="3" ry="12" fill="#8d959b"/>`)
        .join('') +
      `<path d="M36 72 V82 M206 72 V82" stroke="#444" stroke-width="4"/>` +
      wheel(118, 100, 14, '#c8c8c8'),
    cult: a =>
      hitch(204, 64, 232) +
      P(20, 56, 186, 12, a, 3) +
      P(20, 40, 12, 22, a, 2) +
      [...Array(10)]
        .map((_, k) => `<path d="M${30 + k * 18} 68 C${30 + k * 18} 86 ${38 + k * 18} 92 ${30 + k * 18} 108 l10 4" stroke="#333" stroke-width="4" fill="none"/>`)
        .join('') +
      `<rect x="24" y="106" width="182" height="8" rx="4" fill="none" stroke="#555" stroke-width="2" stroke-dasharray="4 3"/>` +
      wheel(112, 94, 12, '#c8c8c8'),
    seeder: (a, b) =>
      hitch(200, 76, 232) +
      P(40, 36, 160, 44, a, 6) +
      `<rect x="40" y="36" width="160" height="8" rx="4" fill="${b === '#27323d' ? '#44505c' : b}"/>` +
      [...Array(9)].map((_, k) => `<circle cx="${50 + k * 18}" cy="104" r="7" fill="#9aa1a6" stroke="#555"/>`).join('') +
      `<rect x="44" y="80" width="152" height="6" fill="#333"/>` +
      wheel(68, 98, 15, '#c8c8c8') +
      wheel(172, 98, 15, '#c8c8c8'),
    planter: (a, b) =>
      hitch(214, 60, 234) +
      `<rect x="16" y="54" width="200" height="10" fill="#333"/>` +
      [...Array(6)]
        .map(
          (_, k) =>
            `${P(24 + k * 32, 30, 22, 24, a, 4)}<rect x="${26 + k * 32}" y="30" width="18" height="5" fill="${b === '#ececec' ? '#f4f4f4' : b}"/><path d="M${35 + k * 32} 64 v20" stroke="#444" stroke-width="5"/><circle cx="${35 + k * 32}" cy="100" r="10" fill="#2b2b2b"/><circle cx="${35 + k * 32}" cy="100" r="4" fill="#888"/>`,
        )
        .join(''),
    air: (a, b) =>
      // the toolbar up front, the air cart with two tanks behind it
      hitch(220, 82, 236) +
      `<rect x="150" y="76" width="74" height="8" fill="${a}"/>` +
      [...Array(5)].map((_, k) => `<path d="M${156 + k * 14} 84 v20 l6 3" stroke="#333" stroke-width="3.5" fill="none"/>`).join('') +
      `<path d="M150 80 L120 80" stroke="#333" stroke-width="4"/>` +
      P(14, 26, 112, 62, a, 14) +
      `<path d="M70 28 V86" stroke="rgba(0,0,0,.35)" stroke-width="2"/>` +
      `<rect x="26" y="20" width="30" height="8" rx="3" fill="#444"/><rect x="82" y="20" width="30" height="8" rx="3" fill="#444"/>` +
      wheel(40, 100, 18, '#c8c8c8') +
      wheel(100, 100, 18, '#c8c8c8'),
    rock: a =>
      hitch(196, 74, 232) +
      path('M36 46 H190 V96 H54 L36 76Z', a) +
      `<rect x="42" y="52" width="140" height="34" rx="3" fill="#6b6358"/>` +
      [56, 80, 104, 128, 152].map(x => `<circle cx="${x}" cy="${70 + (x % 3) * 4}" r="${6 + (x % 4)}" fill="#b5b4ac" stroke="#7d7b73"/>`).join('') +
      `<path d="M20 106 L50 92 L70 106Z" fill="#555"/>` +
      [...Array(6)].map((_, k) => `<path d="M${24 + k * 8} 100 l4 10" stroke="#333" stroke-width="2"/>`).join('') +
      wheel(150, 104, 15, '#c8c8c8'),
    spreader: a =>
      hitch(184, 72, 232) +
      path('M52 26 H188 L160 78 H80Z', a) +
      `<path d="M60 30 H180" stroke="rgba(255,255,255,.4)" stroke-width="3"/>` +
      `<rect x="96" y="78" width="48" height="10" fill="#444"/>` +
      `<ellipse cx="106" cy="92" rx="16" ry="4" fill="#8a9096" stroke="#444"/><ellipse cx="134" cy="92" rx="16" ry="4" fill="#8a9096" stroke="#444"/>` +
      wheel(76, 102, 16, '#c8c8c8') +
      wheel(166, 102, 16, '#c8c8c8'),
    sprayer: a =>
      hitch(190, 80, 232) +
      `<ellipse cx="116" cy="58" rx="62" ry="28" fill="#f1f1ef" stroke="${a}" stroke-width="6"/>` +
      `<path d="M70 44 Q116 34 162 44" stroke="rgba(255,255,255,.9)" stroke-width="4" fill="none"/>` +
      `<rect x="40" y="82" width="152" height="8" fill="#3a3a3a"/>` +
      // folded boom at the back
      `<path d="M30 30 V96 M18 30 V96" stroke="${a}" stroke-width="5"/>` +
      [40, 52, 64, 76, 88].map(y => `<path d="M14 ${y} H34" stroke="#555" stroke-width="2"/>`).join('') +
      wheel(84, 102, 17, '#c8c8c8') +
      wheel(150, 102, 17, '#c8c8c8'),
    swather: a =>
      // pull-type swather: wide platform with a reel, tongue to the tractor
      `<path d="M150 60 L232 70" stroke="#3a3a3a" stroke-width="6" stroke-linecap="round"/>` +
      P(14, 68, 156, 32, a, 3) +
      `<circle cx="70" cy="62" r="24" fill="none" stroke="#e9d36a" stroke-width="3"/>` +
      [0, 1, 2, 3, 4, 5].map(k => { const an = (k / 6) * Math.PI * 2; return `<path d="M70 62 L${(70 + Math.cos(an) * 24).toFixed(1)} ${(62 + Math.sin(an) * 24).toFixed(1)}" stroke="#e9d36a" stroke-width="2.5"/>`; }).join('') +
      `<rect x="14" y="98" width="156" height="5" fill="#222"/>` +
      P(140, 42, 48, 40, a, 5) +
      wheel(164, 102, 17, '#c8c8c8'),
    mower: a =>
      hitch(200, 62, 232) +
      path('M24 64 Q40 46 70 50 H196 V80 H24Z', a) +
      `<rect x="24" y="80" width="174" height="8" fill="#333"/>` +
      [...Array(6)].map((_, k) => `<ellipse cx="${40 + k * 28}" cy="96" rx="12" ry="4" fill="#8a9096" stroke="#444"/>`).join('') +
      `<path d="M150 50 L200 36" stroke="#555" stroke-width="5"/>`,
    baler: a =>
      hitch(178, 90, 232) +
      path('M54 26 Q54 18 62 18 H156 Q176 18 176 44 V96 H54Z', a) +
      `<path d="M110 20 V96" stroke="rgba(0,0,0,.35)" stroke-width="2"/>` +
      `<circle cx="84" cy="62" r="24" fill="rgba(0,0,0,.12)" stroke="rgba(0,0,0,.25)"/>` +
      `<path d="M150 96 Q176 112 196 100" stroke="#333" stroke-width="5" fill="none"/>` +
      [...Array(7)].map((_, k) => `<path d="M${156 + k * 6} 102 l2 8" stroke="#222" stroke-width="2"/>`).join('') +
      wheel(96, 104, 16, '#c8c8c8'),
    cart: a =>
      hitch(198, 80, 232) +
      path('M40 26 H198 L176 84 H62Z', a) +
      `<rect x="44" y="26" width="150" height="7" fill="#d8b24a"/>` +
      // auger tube folded up the front corner
      `<path d="M188 84 L206 12 L190 8" stroke="#585e63" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
      track(50, 88, 142, 30),
    mulcher: a =>
      `<path d="M200 66 L234 56" stroke="#3a3a3a" stroke-width="7" stroke-linecap="round"/>` +
      P(32, 44, 172, 56, a, 10) +
      `<rect x="40" y="88" width="156" height="14" rx="7" fill="#3a3a3a"/>` +
      [...Array(10)].map((_, k) => `<path d="M${46 + k * 16} 100 l5 9 l5 -9" fill="#9aa1a6" stroke="#555"/>`).join('') +
      `<path d="M30 104 H50 M186 104 H206" stroke="#555" stroke-width="5"/>`,
    feller: a =>
      `<path d="M170 46 L234 34" stroke="#3a3a3a" stroke-width="7" stroke-linecap="round"/>` +
      P(84, 26, 84, 72, a, 8) +
      `<path d="M86 42 Q48 30 58 12 M166 42 Q204 30 194 12" stroke="#2f2f2f" stroke-width="9" fill="none" stroke-linecap="round"/>` +
      `<ellipse cx="126" cy="106" rx="54" ry="10" fill="#b6bdc2" stroke="#444" stroke-width="2"/>` +
      `<ellipse cx="126" cy="106" rx="54" ry="10" fill="none" stroke="#555" stroke-width="2" stroke-dasharray="4 4"/>`,
    grinder: a =>
      `<path d="M160 56 L234 46" stroke="#3a3a3a" stroke-width="6" stroke-linecap="round"/>` +
      P(70, 40, 100, 50, a, 6) +
      `<circle cx="112" cy="98" r="22" fill="#b6bdc2" stroke="#444" stroke-width="3"/>` +
      [...Array(10)].map((_, k) => { const an = (k / 10) * Math.PI * 2; return `<rect x="${(112 + Math.cos(an) * 22 - 2.5).toFixed(1)}" y="${(98 + Math.sin(an) * 22 - 2.5).toFixed(1)}" width="5" height="5" fill="#333"/>`; }).join(''),
    header: (a, b) =>
      // reel with bats and tines over the cutterbar and auger
      P(8, 64, 224, 36, a, 4) +
      `<rect x="8" y="64" width="224" height="6" fill="${shade(a, 30)}"/>` +
      `<circle cx="70" cy="56" r="22" fill="none" stroke="#e9d36a" stroke-width="3"/><circle cx="170" cy="56" r="22" fill="none" stroke="#e9d36a" stroke-width="3"/>` +
      `<path d="M48 56 H192 M70 34 H170 M70 78 H170" stroke="#e9d36a" stroke-width="3"/>` +
      `<rect x="16" y="78" width="208" height="12" rx="6" fill="${shade(a, -25)}"/>` +
      `<path d="M24 84 H216" stroke="rgba(255,255,255,.35)" stroke-width="2" stroke-dasharray="10 8"/>` +
      `<path d="M8 100 L232 100" stroke="#222" stroke-width="4"/>` +
      [...Array(14)].map((_, k) => `<path d="M${14 + k * 16} 100 l3 7" stroke="#333" stroke-width="2"/>`).join(''),
    cornhead: a =>
      `<rect x="14" y="62" width="212" height="24" fill="${shade(a, -25)}"/>` +
      [...Array(8)]
        .map(
          (_, k) =>
            `<path d="M${16 + k * 27} 102 L${30 + k * 27} 54 L${42 + k * 27} 102Z" fill="${a}"/><path d="M${16 + k * 27} 102 L${30 + k * 27} 54 L${42 + k * 27} 102Z" fill="url(#hdShade)" stroke="${shade(a, -50)}"/>`,
        )
        .join('') +
      '<rect x="14" y="100" width="214" height="6" fill="#333"/>',
  };
  // gradient ids are made unique per picture: a url(#id) pointing into a hidden panel's copy renders nothing
  let uid = 0;
  const svg = inner => {
    const k = 'a' + (++uid).toString(36);
    return `<svg viewBox="0 0 240 140" xmlns="http://www.w3.org/2000/svg">${DEFS}${ground}${inner}</svg>`.replace(/hd(Shade|Glass|Rim)/g, 'hd$1' + k);
  };
  return {
    veh(type) {
      const d = VEH[type],
        B = BRANDS[d.brand];
      return svg((V[d.shape] || V.tractor)(B.c1, B.c2, B, d));
    },
    impl(type) {
      const d = IMPL[type],
        B = BRANDS[d.brand];
      return svg((I[d.shape] || I.disc)(B.c1, B.c2, B, d));
    },
  };
})();
