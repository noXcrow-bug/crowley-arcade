// Homestead Dynasty · vdraw.js
// Top-down drawing of every machine and implement on the map. Each `shape` from catalog.js
// gets its own silhouette (wheel layout, cab, hood, tank, boom...) in its brand's colours,
// so a tractor, a combine, a skidder or a grain truck can be told apart at a glance.
// Local coordinates: the machine's front points along +x.
'use strict';

const VD = (() => {
  let c = null; // canvas context for the current draw
  const rr = (x, y, w, h, r, fill) => {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
  };
  const lighten = (hex, a) => {
    const n = parseInt(hex.slice(1), 16),
      f = v => Math.max(0, Math.min(255, v + a));
    return '#' + ((1 << 24) | (f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).slice(1);
  };
  const isLight = hex => {
    const n = parseInt(hex.slice(1), 16);
    return (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 150;
  };
  // a tyre seen from above: dark block with tread bars
  const tyre = (cx, cy, len, wid) => {
    rr(cx - len / 2, cy - wid / 2, len, wid, Math.min(wid, len) * 0.3, '#151515');
    c.fillStyle = '#3a3a3a';
    const n = Math.max(2, Math.round(len / 3.2));
    for (let k = 0; k < n; k++) c.fillRect(cx - len / 2 + ((k + 0.3) * len) / n, cy - wid / 2 + 0.8, Math.max(0.8, len / n / 2.6), wid - 1.6);
  };
  const track = (cx, cy, len, wid) => {
    rr(cx - len / 2, cy - wid / 2, len, wid, wid * 0.45, '#141414');
    c.fillStyle = '#444';
    const n = Math.max(3, Math.round(len / 2.6));
    for (let k = 0; k < n; k++) c.fillRect(cx - len / 2 + ((k + 0.2) * len) / n, cy - wid / 2 + 0.6, 1, wid - 1.2);
  };
  // a cab: tinted glass with a roof panel; `mark` puts the player's colour on the roof
  const cab = (cx, cy, len, wid, roof, mark) => {
    rr(cx - len / 2, cy - wid / 2, len, wid, 2.5, '#22303a');
    c.fillStyle = 'rgba(150,205,240,.55)';
    c.fillRect(cx + len / 2 - Math.max(1.6, len * 0.2), cy - wid / 2 + 1, Math.max(1.6, len * 0.2) - 0.8, wid - 2);
    rr(cx - len / 2 + len * 0.14, cy - wid / 2 + wid * 0.14, len * 0.64, wid * 0.72, 2, roof);
    c.fillStyle = 'rgba(255,255,255,.35)';
    c.fillRect(cx - len / 2 + len * 0.14, cy - wid / 2 + wid * 0.14, len * 0.64, Math.max(1, wid * 0.12));
    if (mark) {
      c.fillStyle = mark;
      c.beginPath();
      c.arc(cx - len * 0.06, cy, Math.max(2.6, Math.min(len, wid) * 0.2), 0, 7);
      c.fill();
      c.strokeStyle = 'rgba(0,0,0,.6)';
      c.lineWidth = 1;
      c.stroke();
    }
  };
  // a painted body panel with a light top edge so it reads as a solid shape
  const panel = (x, y, w, h, col, r = 3) => {
    rr(x, y, w, h, r, col);
    c.fillStyle = 'rgba(255,255,255,.22)';
    c.fillRect(x + r * 0.5, y + 0.6, w - r, Math.max(1, h * 0.16));
    c.strokeStyle = 'rgba(0,0,0,.45)';
    c.lineWidth = 0.8;
    rr(x, y, w, h, r);
    c.stroke();
  };
  const stripe = (x, y, w, h, col) => {
    c.fillStyle = col;
    c.fillRect(x, y, w, h);
  };
  const dot = (x, y, r, col) => {
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  };
  const goodCol = (g, crop) =>
    g === 'logs' ? '#8a5a2b' : g === 'lumber' ? '#d9a35b' : crop ? CROPS[crop].ripe : GOODS[g] && GOODS[g].crop ? CROPS[GOODS[g].crop].ripe : '#c8a24a';
  // a row of logs lying along x
  const logs = (x, y, w, h, n) => {
    for (let k = 0; k < n; k++) {
      const yy = y + (k + 0.5) * (h / n);
      rr(x, yy - h / n / 2 + 0.3, w, h / n - 0.6, h / n / 2, k % 2 ? '#8a5a2b' : '#7a4c22');
      dot(x + w - 0.8, yy, h / n / 2 - 0.4, '#d9b27a');
    }
  };

  // ---------- machines ----------
  // each takes (L, W, B, s) where s carries the state that changes the picture
  const M = {
    tractor(L, W, B, s) {
      const w2 = W / 2;
      tyre(-0.22 * L, -(w2 - 0.13 * W), 0.36 * L, 0.26 * W);
      tyre(-0.22 * L, w2 - 0.13 * W, 0.36 * L, 0.26 * W);
      tyre(0.3 * L, -(w2 - 0.14 * W), 0.2 * L, 0.17 * W);
      tyre(0.3 * L, w2 - 0.14 * W, 0.2 * L, 0.17 * W);
      stripe(-0.5 * L, -1.2, 0.14 * L, 2.4, '#333'); // drawbar
      panel(-0.12 * L, -0.2 * W, 0.62 * L, 0.4 * W, B.c1, 3); // hood
      stripe(-0.1 * L, -0.05 * W, 0.58 * L, 0.1 * W, B.c2);
      // fenders over the rear tyres
      panel(-0.38 * L, -(w2 - 0.02 * W), 0.32 * L, 0.18 * W, B.c1, 2);
      panel(-0.38 * L, w2 - 0.2 * W, 0.32 * L, 0.18 * W, B.c1, 2);
      cab(-0.2 * L, 0, 0.36 * L, 0.6 * W, isLight(B.c2) && B.c2 !== '#ececec' ? B.c1 : '#eef0f1', s.mark);
      dot(0.2 * L, -0.12 * W, 1.4, '#222'); // exhaust
      stripe(0.47 * L, -0.15 * W, 0.04 * L, 0.3 * W, '#2a2a2a'); // grille
    },
    fourwd(L, W, B, s) {
      const w2 = W / 2,
        tl = 0.26 * L,
        tw = 0.17 * W;
      for (const x of [-0.3 * L, 0.29 * L])
        for (const y of [w2 - tw / 2, w2 - tw * 1.55]) {
          tyre(x, -y, tl, tw);
          tyre(x, y, tl, tw);
        }
      panel(-0.5 * L, -0.25 * W, 0.44 * L, 0.5 * W, B.c1, 3);
      panel(0.04 * L, -0.23 * W, 0.46 * L, 0.46 * W, B.c1, 3);
      stripe(-0.07 * L, -0.08 * W, 0.12 * L, 0.16 * W, '#2a2a2a'); // pivot
      stripe(0.18 * L, -0.05 * W, 0.3 * L, 0.1 * W, B.c2);
      cab(-0.06 * L - 0.11 * L, 0, 0.26 * L, 0.56 * W, '#eef0f1', s.mark);
      dot(0.18 * L, -0.14 * W, 1.6, '#222');
      stripe(-0.56 * L, -1.4, 0.08 * L, 2.8, '#333');
    },
    quad(L, W, B, s) {
      const w2 = W / 2;
      for (const x of [-0.29 * L, 0.27 * L]) {
        track(x, -(w2 - 0.1 * W), 0.36 * L, 0.2 * W);
        track(x, w2 - 0.1 * W, 0.36 * L, 0.2 * W);
      }
      panel(-0.5 * L, -0.26 * W, 0.98 * L, 0.52 * W, B.c1, 4);
      stripe(-0.06 * L, -0.27 * W, 0.04 * L, 0.54 * W, '#2a2a2a');
      stripe(0.15 * L, -0.05 * W, 0.32 * L, 0.1 * W, B.c2 === '#ececec' ? '#f5f5f5' : B.c2);
      cab(-0.16 * L, 0, 0.26 * L, 0.56 * W, '#f1f1f1', s.mark);
      dot(0.18 * L, -0.15 * W, 1.6, '#222');
      stripe(-0.56 * L, -1.4, 0.08 * L, 2.8, '#333');
    },
    combine(L, W, B, s) {
      const w2 = W / 2;
      tyre(0.2 * L, -(w2 - 0.11 * W), 0.3 * L, 0.22 * W);
      tyre(0.2 * L, w2 - 0.11 * W, 0.3 * L, 0.22 * W);
      tyre(-0.36 * L, -(w2 - 0.16 * W), 0.18 * L, 0.15 * W);
      tyre(-0.36 * L, w2 - 0.16 * W, 0.18 * L, 0.15 * W);
      panel(-0.5 * L, -0.3 * W, 0.8 * L, 0.6 * W, B.c1, 4);
      stripe(-0.52 * L, -0.2 * W, 0.06 * L, 0.4 * W, '#2b2b2b'); // straw spreader
      // grain tank, open-topped: shows how full it is
      const tx = -0.3 * L,
        tw = 0.44 * L,
        th = 0.46 * W;
      rr(tx, -th / 2, tw, th, 2, '#2b2b2b');
      if (s.fill > 0) {
        rr(tx + 1, -th / 2 + 1, Math.max(1, (tw - 2) * Math.min(1, s.fill)), th - 2, 1.5, s.fillCol);
        c.fillStyle = 'rgba(0,0,0,.18)';
        for (let k = 1; k < 4; k++) c.fillRect(tx + 1, -th / 2 + (k * th) / 4, (tw - 2) * Math.min(1, s.fill), 0.6);
      }
      c.strokeStyle = lighten(B.c1, 40);
      c.lineWidth = 1.2;
      rr(tx, -th / 2, tw, th, 2);
      c.stroke();
      // folded unloading auger along the left side
      stripe(-0.44 * L, -w2 + 0.04 * W, 0.6 * L, 0.09 * W, '#5c6166');
      dot(0.16 * L, -w2 + 0.085 * W, 1.6, '#2b2b2b');
      // feeder house and cab at the front
      stripe(0.3 * L, -0.17 * W, 0.2 * L, 0.34 * W, lighten(B.c1, -30));
      cab(0.27 * L, 0.05 * W, 0.2 * L, 0.36 * W, '#f1f1f1', s.mark);
    },
    skid(L, W, B, s) {
      const w2 = W / 2;
      for (const x of [-0.27 * L, 0.24 * L]) {
        tyre(x, -(w2 - 0.12 * W), 0.3 * L, 0.24 * W);
        tyre(x, w2 - 0.12 * W, 0.3 * L, 0.24 * W);
      }
      panel(-0.46 * L, -0.27 * W, 0.86 * L, 0.54 * W, B.c1, 3);
      // loader arms down both sides
      stripe(-0.4 * L, -0.33 * W, 0.92 * L, 0.08 * W, lighten(B.c1, -35));
      stripe(-0.4 * L, 0.25 * W, 0.92 * L, 0.08 * W, lighten(B.c1, -35));
      cab(0.02 * L, 0, 0.42 * L, 0.42 * W, '#2b2b2b', s.mark);
    },
    carrier(L, W, B, s) {
      const w2 = W / 2;
      track(0, -(w2 - 0.13 * W), 0.96 * L, 0.26 * W);
      track(0, w2 - 0.13 * W, 0.96 * L, 0.26 * W);
      panel(-0.44 * L, -0.28 * W, 0.86 * L, 0.56 * W, B.c1, 3);
      stripe(-0.4 * L, -0.06 * W, 0.4 * L, 0.12 * W, B.c2);
      cab(0.2 * L, -0.08 * W, 0.34 * L, 0.36 * W, '#2b2b2b', s.mark);
      dot(-0.2 * L, 0.16 * W, 1.6, '#222');
    },
    skidder(L, W, B, s) {
      const w2 = W / 2;
      for (const x of [-0.27 * L, 0.24 * L]) {
        tyre(x, -(w2 - 0.13 * W), 0.28 * L, 0.26 * W);
        tyre(x, w2 - 0.13 * W, 0.28 * L, 0.26 * W);
      }
      // blade up front, engine, articulation, rear frame with the grapple arch
      stripe(0.44 * L, -0.48 * W, 0.08 * L, 0.96 * W, '#3d3d3d');
      panel(0.06 * L, -0.24 * W, 0.4 * L, 0.48 * W, B.c1, 3);
      stripe(-0.06 * L, -0.08 * W, 0.12 * L, 0.16 * W, '#2a2a2a');
      panel(-0.48 * L, -0.24 * W, 0.42 * L, 0.48 * W, B.c1, 3);
      stripe(-0.5 * L, -0.4 * W, 0.08 * L, 0.8 * W, B.c2 === '#1d1d1d' ? '#262626' : B.c2); // arch
      dot(-0.53 * L, -0.18 * W, 1.6, '#555');
      dot(-0.53 * L, 0.18 * W, 1.6, '#555');
      cab(-0.02 * L, 0, 0.22 * L, 0.46 * W, '#2b2b2b', s.mark);
      if (s.logs) logs(-0.5 * L - TS * 0.9, -0.3 * W, TS * 1.05, 0.6 * W, Math.min(4, Math.ceil(s.logs / 3)));
    },
    forwarder(L, W, B, s) {
      const w2 = W / 2;
      tyre(0.3 * L, -(w2 - 0.12 * W), 0.2 * L, 0.24 * W);
      tyre(0.3 * L, w2 - 0.12 * W, 0.2 * L, 0.24 * W);
      for (const x of [-0.18 * L, -0.38 * L]) {
        tyre(x, -(w2 - 0.12 * W), 0.17 * L, 0.24 * W);
        tyre(x, w2 - 0.12 * W, 0.17 * L, 0.24 * W);
      }
      panel(0.12 * L, -0.24 * W, 0.38 * L, 0.48 * W, B.c1, 3);
      stripe(0.04 * L, -0.07 * W, 0.08 * L, 0.14 * W, '#2a2a2a');
      // the bunk: frame, stakes, logs when loaded
      rr(-0.5 * L, -0.34 * W, 0.54 * L, 0.68 * W, 2, '#3a3a3a');
      if (s.logs) logs(-0.48 * L, -0.3 * W, 0.5 * L, 0.6 * W, Math.max(1, Math.min(5, Math.ceil(s.logs / 5))));
      for (const x of [-0.46 * L, -0.3 * L, -0.12 * L, 0.0 * L]) {
        dot(x, -0.36 * W, 1.3, B.c2 === '#1d1d1d' ? '#777' : B.c2);
        dot(x, 0.36 * W, 1.3, B.c2 === '#1d1d1d' ? '#777' : B.c2);
      }
      // crane folded over the bunk
      c.strokeStyle = lighten(B.c1, -40);
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(0.06 * L, 0.1 * W);
      c.lineTo(-0.2 * L, 0.18 * W);
      c.lineTo(-0.38 * L, -0.05 * W);
      c.stroke();
      cab(0.32 * L, 0, 0.26 * L, 0.42 * W, '#2b2b2b', s.mark);
    },
    truck(L, W, B, s) {
      const w2 = W / 2;
      for (const x of [0.36 * L, -0.18 * L, -0.33 * L]) {
        tyre(x, -(w2 - 0.06 * W), 0.12 * L, 0.14 * W);
        tyre(x, w2 - 0.06 * W, 0.12 * L, 0.14 * W);
      }
      // grain box
      rr(-0.5 * L, -0.44 * W, 0.74 * L, 0.88 * W, 1.5, '#4d5357');
      rr(-0.48 * L, -0.38 * W, 0.7 * L, 0.76 * W, 1, '#2b2e30');
      if (s.fill > 0) rr(-0.48 * L, -0.38 * W, 0.7 * L * Math.min(1, s.fill), 0.76 * W, 1, s.fillCol);
      stripe(-0.5 * L, -0.44 * W, 0.74 * L, 0.06 * W, B.c2);
      // cab
      panel(0.25 * L, -0.42 * W, 0.25 * L, 0.84 * W, B.c1, 3);
      cab(0.34 * L, 0, 0.12 * L, 0.7 * W, lighten(B.c1, 20), s.mark);
      stripe(0.46 * L, -0.38 * W, 0.03 * L, 0.76 * W, '#d8d8d8');
    },
    pickup(L, W, B, s) {
      const w2 = W / 2;
      for (const x of [-0.3 * L, 0.3 * L]) {
        tyre(x, -(w2 - 0.08 * W), 0.18 * L, 0.16 * W);
        tyre(x, w2 - 0.08 * W, 0.18 * L, 0.16 * W);
      }
      panel(-0.5 * L, -0.42 * W, L, 0.84 * W, B.c1, 4);
      rr(-0.46 * L, -0.32 * W, 0.36 * L, 0.64 * W, 1.5, lighten(B.c1, -45)); // bed
      cab(0.04 * L, 0, 0.3 * L, 0.7 * W, lighten(B.c1, 18), s.mark);
      stripe(0.42 * L, -0.4 * W, 0.06 * L, 0.8 * W, lighten(B.c1, 30)); // hood
      dot(0.48 * L, -0.32 * W, 1.2, '#fff6c0');
      dot(0.48 * L, 0.32 * W, 1.2, '#fff6c0');
    },
    semi(L, W, B, s) {
      const w2 = W / 2;
      for (const x of [0.4 * L, 0.2 * L, -0.3 * L, -0.42 * L]) {
        tyre(x, -(w2 - 0.06 * W), 0.08 * L, 0.14 * W);
        tyre(x, w2 - 0.06 * W, 0.08 * L, 0.14 * W);
      }
      // hopper trailer: two hopper bays and a roll tarp
      rr(-0.5 * L, -0.44 * W, 0.66 * L, 0.88 * W, 2, '#c3c9cd');
      rr(-0.47 * L, -0.36 * W, 0.6 * L, 0.72 * W, 1.5, '#2e3134');
      if (s.fill > 0) rr(-0.47 * L, -0.36 * W, 0.6 * L * Math.min(1, s.fill), 0.72 * W, 1.5, s.fillCol);
      stripe(-0.18 * L, -0.42 * W, 0.02 * L, 0.84 * W, '#9aa1a6');
      stripe(-0.5 * L, -0.06 * W, 0.66 * L, 0.04 * W, 'rgba(0,0,0,.25)');
      // tractor unit
      stripe(0.14 * L, -0.08 * W, 0.08 * L, 0.16 * W, '#2a2a2a');
      panel(0.22 * L, -0.42 * W, 0.28 * L, 0.84 * W, B.c1, 3);
      cab(0.3 * L, 0, 0.12 * L, 0.72 * W, B.c2 === '#ececec' ? '#f3f3f3' : lighten(B.c1, 20), s.mark);
      dot(0.24 * L, -0.4 * W, 1.3, '#bbb');
      dot(0.24 * L, 0.4 * W, 1.3, '#bbb');
    },
    logtruck(L, W, B, s) {
      const w2 = W / 2;
      for (const x of [0.4 * L, 0.2 * L, -0.28 * L, -0.4 * L]) {
        tyre(x, -(w2 - 0.06 * W), 0.08 * L, 0.14 * W);
        tyre(x, w2 - 0.06 * W, 0.08 * L, 0.14 * W);
      }
      // frame and bunks with stakes; logs or lumber when loaded
      stripe(-0.5 * L, -0.12 * W, 0.68 * L, 0.24 * W, '#3a3a3a');
      if (s.fill > 0) {
        if (s.cargo === 'lumber') {
          rr(-0.48 * L, -0.4 * W, 0.62 * L * Math.min(1, 0.4 + s.fill), 0.8 * W, 1, '#d9a35b');
          c.fillStyle = 'rgba(0,0,0,.15)';
          for (let k = 1; k < 4; k++) c.fillRect(-0.48 * L, -0.4 * W + (k * 0.8 * W) / 4, 0.62 * L * Math.min(1, 0.4 + s.fill), 0.6);
        } else logs(-0.5 * L, -0.4 * W, 0.66 * L, 0.8 * W, Math.max(2, Math.min(5, Math.ceil(s.fill * 5))));
      }
      for (const x of [-0.44 * L, -0.2 * L, 0.05 * L]) {
        stripe(x, -0.46 * W, 0.03 * L, 0.92 * W, '#2a2a2a');
        dot(x + 0.015 * L, -0.46 * W, 1.4, '#555');
        dot(x + 0.015 * L, 0.46 * W, 1.4, '#555');
      }
      panel(0.22 * L, -0.42 * W, 0.28 * L, 0.84 * W, B.c1, 3);
      cab(0.3 * L, 0, 0.12 * L, 0.72 * W, lighten(B.c1, 25), s.mark);
      stripe(0.46 * L, -0.4 * W, 0.03 * L, 0.8 * W, '#cfcfcf');
    },
    lowboy(L, W, B, s) {
      const w2 = W / 2;
      for (const x of [0.4 * L, 0.22 * L, -0.38 * L, -0.46 * L]) {
        tyre(x, -(w2 - 0.06 * W), 0.07 * L, 0.14 * W);
        tyre(x, w2 - 0.06 * W, 0.07 * L, 0.14 * W);
      }
      // low deck with yellow-and-black edges, gooseneck at the front
      rr(-0.5 * L, -0.42 * W, 0.64 * L, 0.84 * W, 1.5, '#2f3336');
      c.fillStyle = '#f2c230';
      for (let x = -0.5 * L; x < 0.14 * L; x += 6) {
        c.fillRect(x, -0.42 * W, 3, 1.4);
        c.fillRect(x, 0.42 * W - 1.4, 3, 1.4);
      }
      stripe(0.12 * L, -0.3 * W, 0.1 * L, 0.6 * W, '#3a3e41');
      panel(0.22 * L, -0.42 * W, 0.28 * L, 0.84 * W, B.c1, 3);
      cab(0.3 * L, 0, 0.12 * L, 0.72 * W, lighten(B.c1, 25), s.mark);
      if (s.carried) {
        // the machine riding on the deck, scaled to fit
        const d2 = VEH[s.carried.type],
          L2 = d2.len * TS,
          W2 = d2.wid * TS,
          k = Math.min(1, (0.6 * L) / L2, (0.84 * W) / W2);
        c.save();
        c.translate(-0.18 * L, 0);
        c.scale(k, k);
        drawBody(s.carried, null, {});
        c.restore();
      }
    },
    tele(L, W, B, s) {
      const w2 = W / 2;
      for (const x of [-0.27 * L, 0.27 * L]) {
        tyre(x, -(w2 - 0.12 * W), 0.24 * L, 0.24 * W);
        tyre(x, w2 - 0.12 * W, 0.24 * L, 0.24 * W);
      }
      panel(-0.46 * L, -0.3 * W, 0.92 * L, 0.6 * W, B.c1, 3);
      cab(0.02 * L, -0.15 * W, 0.34 * L, 0.3 * W, '#2b2b2b', s.mark);
      // boom down the right side, forks out front
      panel(-0.44 * L, 0.04 * W, 0.98 * L, 0.18 * W, B.c2 === '#f2c230' ? '#f2c230' : lighten(B.c1, -30), 2);
      stripe(0.54 * L, -0.26 * W, 0.04 * L, 0.6 * W, '#333');
      stripe(0.58 * L, -0.22 * W, 0.18 * L, 0.06 * W, '#555');
      stripe(0.58 * L, 0.2 * W, 0.18 * L, 0.06 * W, '#555');
    },
  };

  // ---------- implements ----------
  // rear-mounted tools trail back from x0; front tools (headers, forestry heads) push forward from x0
  const I = {
    disc(iw, B, dir) {
      const D = TS * 0.75;
      stripe(0, -1.2, dir * TS * 0.2, 2.4, '#333');
      const x0 = dir * TS * 0.2;
      rr(Math.min(x0, x0 + dir * D) + D * 0.42, -iw / 2, D * 0.16, iw, 1, B.c1);
      for (const [f, off] of [
        [0.22, 0],
        [0.76, 2.2],
      ]) {
        const x = x0 + dir * D * f;
        for (let y = -iw / 2 + 2 + off; y < iw / 2 - 1; y += 4.4) dot(x, y, 1.9, '#aeb5ba');
      }
    },
    cult(iw, B, dir) {
      const D = TS * 0.85,
        x0 = dir * TS * 0.18;
      stripe(0, -1.2, x0, 2.4, '#333');
      for (const f of [0.15, 0.5, 0.85]) stripe(Math.min(x0 + dir * D * f, x0 + dir * D * f) - 1, -iw / 2, 2.2, iw, B.c1);
      for (const [f, off] of [
        [0.3, 0],
        [0.65, 2.5],
        [0.98, 1.2],
      ])
        for (let y = -iw / 2 + 1.5 + off; y < iw / 2; y += 5) dot(x0 + dir * D * f, y, 1, '#222');
      tyre(x0 + dir * D * 0.5, -iw * 0.22, 4, 3);
      tyre(x0 + dir * D * 0.5, iw * 0.22, 4, 3);
    },
    seeder(iw, B, dir) {
      const D = TS * 0.62,
        x0 = dir * TS * 0.16;
      stripe(0, -1.2, x0, 2.4, '#333');
      const x = Math.min(x0, x0 + dir * D);
      panel(x + D * 0.1, -iw / 2 + 1, D * 0.6, iw - 2, B.c1, 2);
      stripe(x + D * 0.18, -iw / 2 + 2, D * 0.12, iw - 4, B.c2);
      for (let y = -iw / 2 + 2; y < iw / 2 - 1; y += 3) stripe(x0 + dir * D * 0.92, y, 1.6 * dir, 1, '#222');
    },
    planter(iw, B, dir) {
      const D = TS * 0.75,
        x0 = dir * TS * 0.16;
      stripe(0, -1.2, x0, 2.4, '#333');
      stripe(x0 - 1, -iw / 2, 2.4, iw, '#333');
      const n = Math.max(4, Math.round(iw / 6));
      for (let k = 0; k < n; k++) {
        const y = -iw / 2 + ((k + 0.5) * iw) / n;
        rr(Math.min(x0, x0 + dir * D * 0.9), y - 1.8, D * 0.9, 3.6, 1.2, B.c1);
        dot(x0 + dir * D * 0.35, y, 1.4, B.c2 === '#ececec' ? '#f4f4f4' : B.c2);
      }
    },
    air(iw, B, dir) {
      const x0 = dir * TS * 0.16,
        D = TS * 0.6;
      stripe(0, -1.2, x0, 2.4, '#333');
      stripe(x0 - 1, -iw / 2, 2.4, iw, B.c1);
      for (let y = -iw / 2 + 1.5; y < iw / 2; y += 3.5) stripe(x0 + dir * D * 0.3, y, 1.6 * dir, 1, '#222');
      stripe(x0 + dir * D * 0.55 - 1, -iw / 2, 2, iw, B.c1);
      // the air cart behind
      const cx = x0 + dir * (D + TS * 0.55);
      stripe(x0 + dir * D * 0.55, -1, dir * TS * 0.6, 2, '#333');
      tyre(cx, -TS * 0.42, 6, 3.4);
      tyre(cx, TS * 0.42, 6, 3.4);
      panel(cx - TS * 0.42, -TS * 0.34, TS * 0.84, TS * 0.68, B.c1, 6);
      dot(cx - TS * 0.17, 0, TS * 0.16, lighten(B.c1, 35));
      dot(cx + TS * 0.17, 0, TS * 0.16, lighten(B.c1, 35));
    },
    rock(iw, B, dir) {
      const x0 = dir * TS * 0.16,
        D = TS * 0.8;
      stripe(0, -1.2, x0, 2.4, '#333');
      const bw = Math.min(iw, TS * 1.1);
      if (iw > TS * 1.5) {
        // windrower: an angled rake that pushes rocks into a row
        c.strokeStyle = B.c1;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(x0 + dir * D * 0.1, -iw / 2);
        c.lineTo(x0 + dir * D * 0.9, iw / 2);
        c.stroke();
        for (let k = 0; k < 7; k++) {
          const f = k / 6;
          dot(x0 + dir * D * (0.1 + 0.8 * f), -iw / 2 + iw * f, 1.6, '#555');
        }
      } else {
        tyre(x0 + dir * D * 0.6, -bw / 2 - 1, 6, 3);
        tyre(x0 + dir * D * 0.6, bw / 2 + 1, 6, 3);
        panel(Math.min(x0, x0 + dir * D), -bw / 2, D, bw, B.c1, 2);
        rr(Math.min(x0, x0 + dir * D) + 2, -bw / 2 + 2, D - 4, bw - 4, 1, '#6b6358');
        for (let k = 0; k < 4; k++) dot(x0 + dir * D * (0.25 + k * 0.17), (k % 2 ? 1 : -1) * bw * 0.15, 1.6, '#b5b4ac');
      }
    },
    spreader(iw, B, dir) {
      const x0 = dir * TS * 0.16,
        D = TS * 0.62;
      stripe(0, -1.2, x0, 2.4, '#333');
      const cx = x0 + dir * D * 0.45;
      if (iw > TS * 3.5) {
        // air boom spreader
        stripe(x0 + dir * D * 0.85, -iw / 2, 1.6 * dir, iw, B.c1);
        for (let y = -iw / 2; y <= iw / 2; y += 5) dot(x0 + dir * D * 0.85, y, 1, '#222');
      }
      tyre(cx, -TS * 0.36, 5, 3);
      tyre(cx, TS * 0.36, 5, 3);
      c.fillStyle = B.c1;
      c.beginPath();
      c.moveTo(cx - D * 0.45, -TS * 0.3);
      c.lineTo(cx + D * 0.45, -TS * 0.3);
      c.lineTo(cx + D * 0.3, TS * 0.3);
      c.lineTo(cx - D * 0.3, TS * 0.3);
      c.closePath();
      c.fill();
      rr(cx - D * 0.3, -TS * 0.2, D * 0.6, TS * 0.4, 2, '#d9d4c8'); // fertilizer inside
      if (iw <= TS * 3.5) {
        dot(x0 + dir * D * 0.95, -TS * 0.14, 2.6, '#8a9096');
        dot(x0 + dir * D * 0.95, TS * 0.14, 2.6, '#8a9096');
      }
    },
    sprayer(iw, B, dir) {
      const x0 = dir * TS * 0.16,
        D = TS * 0.7;
      stripe(0, -1.2, x0, 2.4, '#333');
      const cx = x0 + dir * D * 0.45;
      tyre(cx, -TS * 0.4, 6, 3.2);
      tyre(cx, TS * 0.4, 6, 3.2);
      // long thin boom with nozzles, white tank
      stripe(x0 + dir * D * 0.9 - 0.8, -iw / 2, 1.6, iw, B.c1);
      for (let y = -iw / 2 + 1; y < iw / 2; y += 3) dot(x0 + dir * D * 0.9, y, 0.7, '#222');
      c.fillStyle = '#f1f1ef';
      c.beginPath();
      c.ellipse(cx, 0, D * 0.42, TS * 0.3, 0, 0, 7);
      c.fill();
      c.strokeStyle = B.c1;
      c.lineWidth = 1.4;
      c.stroke();
    },
    swather(iw, B, dir) {
      const x0 = dir * TS * 0.14,
        D = TS * 0.72;
      // pull-type: offset hitch angles out to one side
      c.strokeStyle = '#333';
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(x0 + dir * D * 0.2, iw * 0.25);
      c.stroke();
      const x = Math.min(x0, x0 + dir * D);
      panel(x, -iw / 2, D, iw, B.c1, 2);
      // reel bats across the full width
      c.fillStyle = '#e9d36a';
      for (let k = 0; k < 4; k++) c.fillRect(x + D * (0.18 + k * 0.17), -iw / 2 + 1, 1.4, iw - 2);
      stripe(x + (dir > 0 ? D - 1.6 : 0), -iw / 2, 1.6, iw, '#222'); // knife
      tyre(x0 + dir * D * 0.2, -iw / 2 + 3, 5, 3);
      tyre(x0 + dir * D * 0.2, iw / 2 - 3, 5, 3);
    },
    mower(iw, B, dir) {
      const x0 = dir * TS * 0.12,
        D = TS * 0.5;
      stripe(0, -1.2, x0, 2.4, '#333');
      const x = Math.min(x0, x0 + dir * D);
      const decks = iw > TS * 2.5 ? 3 : 1,
        gw = (iw - (decks - 1) * 3) / decks;
      for (let k = 0; k < decks; k++) {
        const y = -iw / 2 + k * (gw + 3);
        panel(x, y, D, gw, B.c1, 3);
        for (let yy = y + 2.5; yy < y + gw - 1; yy += 4) dot(x + D * 0.75, yy, 1.6, '#555');
      }
    },
    baler(iw, B, dir) {
      const x0 = dir * TS * 0.18,
        D = TS * 0.82,
        bw = Math.min(iw, TS * 1.2);
      stripe(0, -1.2, x0, 2.4, '#333');
      const x = Math.min(x0, x0 + dir * D);
      // wide pickup at the front, the bale chamber behind
      stripe(x0 - (dir > 0 ? 0 : 2.4), -iw / 2, 2.4, iw, '#3a3a3a');
      tyre(x0 + dir * D * 0.55, -bw / 2 - 1.5, 6, 3);
      tyre(x0 + dir * D * 0.55, bw / 2 + 1.5, 6, 3);
      panel(x + D * 0.15, -bw / 2, D * 0.85, bw, B.c1, 6);
      c.strokeStyle = 'rgba(0,0,0,.3)';
      c.lineWidth = 1;
      for (let k = 1; k < 4; k++) {
        c.beginPath();
        c.moveTo(x + D * 0.15 + (k * D * 0.85) / 4, -bw / 2 + 2);
        c.lineTo(x + D * 0.15 + (k * D * 0.85) / 4, bw / 2 - 2);
        c.stroke();
      }
    },
    cart(iw, B, dir, s) {
      const x0 = dir * TS * 0.16,
        D = TS * 0.95,
        bw = TS * 0.95;
      stripe(0, -1.2, x0, 2.4, '#333');
      const x = Math.min(x0, x0 + dir * D);
      track(x0 + dir * D * 0.5, -bw / 2 - 2, D * 0.8, 4);
      track(x0 + dir * D * 0.5, bw / 2 + 2, D * 0.8, 4);
      panel(x, -bw / 2, D, bw, B.c1, 3);
      rr(x + 2, -bw / 2 + 2, D - 4, bw - 4, 2, '#2b2b2b');
      if (s.fill > 0) rr(x + 2, -bw / 2 + 2, (D - 4) * Math.min(1, s.fill), bw - 4, 2, s.fillCol);
      // the unloading auger folded across the front corner
      c.strokeStyle = '#5c6166';
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(x0 + dir * D * 0.1, -bw / 2);
      c.lineTo(x0 + dir * D * 0.02, -bw / 2 - TS * 0.35);
      c.stroke();
    },
    header(iw, B, dir) {
      const D = TS * 0.58,
        x = 0;
      panel(x, -iw / 2, D, iw, B.c1, 2);
      c.fillStyle = '#e9d36a';
      for (let k = 0; k < 3; k++) c.fillRect(x + D * (0.25 + k * 0.22), -iw / 2 + 2, 1.2, iw - 4);
      stripe(x + D - 1.5, -iw / 2, 1.5, iw, '#222');
      // crop dividers at the ends
      for (const y of [-iw / 2, iw / 2]) {
        c.fillStyle = lighten(B.c1, -40);
        c.beginPath();
        c.moveTo(x + D * 0.2, y);
        c.lineTo(x + D + 3, y);
        c.lineTo(x + D * 0.2, y + (y < 0 ? 3 : -3));
        c.closePath();
        c.fill();
      }
    },
    cornhead(iw, B, dir) {
      const D = TS * 0.66;
      stripe(0, -iw / 2, D * 0.35, iw, lighten(B.c1, -25));
      const n = Math.max(4, Math.round(iw / 5));
      for (let k = 0; k < n; k++) {
        const y = -iw / 2 + ((k + 0.5) * iw) / n,
          hw = iw / n / 2 - 0.4;
        c.fillStyle = B.c1;
        c.beginPath();
        c.moveTo(D * 0.25, y - hw);
        c.lineTo(D + 2, y);
        c.lineTo(D * 0.25, y + hw);
        c.closePath();
        c.fill();
        c.strokeStyle = 'rgba(0,0,0,.4)';
        c.lineWidth = 0.6;
        c.stroke();
      }
    },
    mulcher(iw, B, dir) {
      const D = TS * 0.46;
      stripe(-2, -iw * 0.3, 3, iw * 0.6, '#333');
      panel(0, -iw / 2, D, iw, B.c1, 3);
      stripe(D - 3, -iw / 2 + 1, 3, iw - 2, '#3a3a3a');
      c.fillStyle = '#9aa1a6';
      for (let y = -iw / 2 + 2; y < iw / 2 - 1; y += 3) c.fillRect(D - 1, y, 2, 1.2);
    },
    feller(iw, B, dir) {
      const D = TS * 0.5;
      stripe(-2, -2, D * 0.4, 4, '#333');
      panel(0, -Math.min(iw, TS) * 0.3, D * 0.6, Math.min(iw, TS) * 0.6, B.c1, 3);
      dot(D * 0.62, 0, Math.min(iw, TS * 1.3) * 0.34, '#aeb5ba');
      c.strokeStyle = '#555';
      c.lineWidth = 1;
      c.beginPath();
      c.arc(D * 0.62, 0, Math.min(iw, TS * 1.3) * 0.34, 0, 7);
      c.stroke();
      // grab arms
      c.strokeStyle = lighten(B.c1, -40);
      c.lineWidth = 1.8;
      c.beginPath();
      c.arc(D * 0.4, 0, Math.min(iw, TS) * 0.3, -1.2, 1.2);
      c.stroke();
    },
    grinder(iw, B, dir) {
      const D = TS * 0.4;
      stripe(-2, -1.6, D * 0.5, 3.2, '#333');
      panel(0, -TS * 0.16, D * 0.5, TS * 0.32, B.c1, 2);
      dot(D * 0.65, 0, TS * 0.2, '#aeb5ba');
      c.fillStyle = '#333';
      for (let a = 0; a < 6.28; a += 0.8) c.fillRect(D * 0.65 + Math.cos(a) * TS * 0.2 - 0.6, Math.sin(a) * TS * 0.2 - 0.6, 1.2, 1.2);
    },
  };

  // state that changes the picture: loads, tank fill, carried machine
  function stateOf(v, mark) {
    const d = VEH[v.type],
      s = { mark };
    if (typeof tankCap === 'function' && tankCap(v)) {
      s.fill = (v.load ? v.load.n : 0) / tankCap(v);
      s.fillCol = v.load ? CROPS[v.load.c].ripe : '#c8a24a';
    }
    if (d.cargo === 'grain' || d.cargo === 'logs') {
      s.fill = (v.cargoN || 0) / d.cap;
      s.cargo = v.cargo;
      s.fillCol = v.cargoN ? goodCol(v.cargo) : null;
    }
    if (d.cls === 'skidder') s.logs = v.logs || 0;
    if (d.cargo === 'machine' && G) s.carried = G.vehicles.find(o => o.transit && o.transit.carried === v.id) || null;
    return s;
  }
  function drawBody(v, mark, s0) {
    const d = VEH[v.type],
      B = BRANDS[d.brand],
      L = d.len * TS,
      W = d.wid * TS,
      s = s0 || stateOf(v, mark);
    // ground shadow
    c.fillStyle = 'rgba(0,0,0,.28)';
    rr(-L / 2 + 2.5, -W / 2 + 3, L, W, 4, 'rgba(0,0,0,.28)');
    (M[d.shape] || M.tractor)(L, W, B, s);
  }
  // the hitched implement, behind a tractor or in front of a combine or carrier
  function drawTool(v, m, up) {
    const d = VEH[v.type],
      Im = IMPL[m.type],
      B = BRANDS[Im.brand],
      L = d.len * TS,
      iw = Im.w * TS * 0.95,
      front = d.cls !== 'tractor';
    const s = {};
    if (Im.job === 'cart' && v.load) {
      s.fill = v.load.n / (Im.cap || 1);
      s.fillCol = CROPS[v.load.c].ripe;
    }
    c.save();
    c.translate(front ? L / 2 - 1 : -L / 2 + 1, 0);
    if (up) {
      // raised: lifted a little (offset, see-through) with its shadow on the ground
      c.save();
      c.globalAlpha = 0.25;
      c.translate(front ? 3 : -3, 3);
      (I[Im.shape] || I.disc)(iw, { c1: '#000', c2: '#000' }, front ? 1 : -1, s);
      c.restore();
      c.translate(front ? -2 : 2, -2);
      c.globalAlpha = 0.9;
    }
    (I[Im.shape] || I.disc)(iw, B, front ? 1 : -1, s);
    c.restore();
  }
  return {
    // draw a whole machine (and its tool) at the current transform
    machine(ctx2, v, mark) {
      c = ctx2;
      const m = implOf(v);
      if (m) drawTool(v, m, v.raised && (v.ai || v.driver !== null));
      drawBody(v, mark);
    },
    drawBody: (ctx2, v, mark) => ((c = ctx2), drawBody(v, mark)),
  };
})();

// short type names for map tags
const SHAPE_TAG = {
  tractor: 'Tractor',
  fourwd: '4WD tractor',
  quad: 'Track tractor',
  combine: 'Combine',
  skid: 'Skid steer',
  carrier: 'Forestry carrier',
  skidder: 'Skidder',
  forwarder: 'Forwarder',
  truck: 'Grain truck',
  pickup: 'Pickup',
  semi: 'Grain semi',
  logtruck: 'Log truck',
  lowboy: 'Lowboy',
  tele: 'Telehandler',
};
function vehTag(v) {
  const m = implOf(v);
  return SHAPE_TAG[VEH[v.type].shape] + (m ? ' · ' + IMPL[m.type].name.replace(/ \d+(ft|-row)$/, '') : '');
}
// MAP_TAGS: show a type tag over every machine (toggle with L or the Tags button)
let MAP_TAGS = (() => {
  try {
    return localStorage.getItem('hd-tags') === '1';
  } catch (e) {
    return false;
  }
})();
function toggleTags() {
  MAP_TAGS = !MAP_TAGS;
  try {
    localStorage.setItem('hd-tags', MAP_TAGS ? '1' : '0');
  } catch (e) {}
  const b = $('tbTags');
  if (b) b.classList.toggle('on', MAP_TAGS);
  toast(MAP_TAGS ? 'Machine tags on (L to hide)' : 'Machine tags off (L to show)');
}
function drawVeh(v, label, col) {
  const d = VEH[v.type];
  ctx.save();
  ctx.translate(v.x * TS, v.y * TS);
  ctx.rotate(v.a);
  VD.machine(ctx, v, col);
  ctx.restore();
  const tag = MAP_TAGS ? vehTag(v) : null;
  if (!label && !tag) return;
  const lines = [label, tag].filter(Boolean);
  let y = v.y * TS - Math.max(d.len, d.wid) * TS * 0.62 - 4;
  for (let k = lines.length - 1; k >= 0; k--) {
    const isName = lines[k] === label;
    ctx.font = isName ? '600 11px Barlow' : '600 10px Barlow';
    const tw = ctx.measureText(lines[k]).width;
    ctx.fillStyle = isName ? 'rgba(12,14,16,.72)' : 'rgba(236,239,241,.9)';
    rrPath(v.x * TS - tw / 2 - 4, y - 12, tw + 8, 14, 4);
    ctx.fill();
    if (!isName) {
      ctx.fillStyle = BRANDS[d.brand].c1;
      ctx.fillRect(v.x * TS - tw / 2 - 4, y - 12, 3, 14);
    }
    ctx.fillStyle = isName ? '#fff' : '#16191c';
    ctx.fillText(lines[k], v.x * TS - tw / 2 + (isName ? 0 : 1), y - 1.5);
    y -= 16;
  }
}
function rrPath(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
