// Homestead Dynasty · bdraw.js
// Top-down drawing of buildings (yours and the town's), shared by the map and build-mode icons.
'use strict';
function drawBuildingAt(c, t, X, Y, w, h, S, b) {
  const W = w * S,
    H = h * S;
  const shadow = () => ((c.fillStyle = 'rgba(0,0,0,.32)'), c.fillRect(X + 4, Y + 5, W, H));
  const box = (wall, roof, ridge) => {
    shadow();
    c.fillStyle = wall;
    c.fillRect(X, Y, W, H);
    c.fillStyle = roof;
    c.fillRect(X, Y, W, H * 0.55);
    if (ridge) {
      c.fillStyle = 'rgba(255,255,255,.25)';
      c.fillRect(X, Y + H * 0.5 - 1, W, 2);
    }
    c.strokeStyle = 'rgba(0,0,0,.5)';
    c.lineWidth = 1;
    c.strokeRect(X + 0.5, Y + 0.5, W - 1, H - 1);
  };
  const door = (col = '#3b2a1a', dw = 0.9) => {
    c.fillStyle = col;
    c.fillRect(X + (Math.floor(w / 2) + 0.5 - dw / 2) * S, Y + H - S * 0.45, dw * S, S * 0.45);
  };
  const ribs = (n, col = 'rgba(0,0,0,.18)') => {
    c.strokeStyle = col;
    for (let k = 1; k < n; k++) {
      c.beginPath();
      c.moveTo(X + (k * W) / n, Y);
      c.lineTo(X + (k * W) / n, Y + H);
      c.stroke();
    }
  };
  const silo = (cx, cy, r, col) => {
    c.fillStyle = 'rgba(0,0,0,.3)';
    c.beginPath();
    c.arc(cx + 3, cy + 4, r, 0, 7);
    c.fill();
    const g = c.createRadialGradient(cx - r * 0.4, cy - r * 0.4, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#f4f6f7');
    g.addColorStop(1, col);
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, cy, r, 0, 7);
    c.fill();
    c.strokeStyle = 'rgba(0,0,0,.35)';
    for (const f of [0.35, 0.7]) {
      c.beginPath();
      c.arc(cx, cy, r * f, 0, 7);
      c.stroke();
    }
  };
  switch (t) {
    case 'house':
      box('#d8cbb0', '#8e3b2f', true);
      door();
      c.fillStyle = '#8fb8d8';
      c.fillRect(X + S * 0.4, Y + H * 0.62, S * 0.5, S * 0.4);
      c.fillRect(X + W - S * 0.9, Y + H * 0.62, S * 0.5, S * 0.4);
      break;
    case 'bunk':
      box('#c9b48c', '#5a6b4a', true);
      door();
      break;
    case 'cottage':
      box('#e2d6bc', '#6b4a8e', true);
      door();
      c.fillStyle = '#8fb8d8';
      c.fillRect(X + S * 0.25, Y + H * 0.62, S * 0.4, S * 0.35);
      break;
    case 'shedS':
    case 'shedM':
    case 'shedL':
      box('#8c979d', '#b8c2c8');
      ribs(w * 3);
      door('#4a5258', Math.min(w - 1, 3));
      break;
    case 'shopS':
    case 'shopL':
      box('#5d6d7e', '#34495e', true);
      door('#e8a33d', Math.min(w - 1.2, 2.4));
      c.fillStyle = '#f2c230';
      c.fillRect(X + S * 0.3, Y + S * 0.3, S * 0.5, S * 0.5);
      break;
    case 'fuel':
      shadow();
      c.fillStyle = '#9aa1a6';
      c.fillRect(X, Y, W, H);
      silo(X + W * 0.3, Y + H * 0.4, S * 0.5, '#c62828');
      silo(X + W * 0.72, Y + H * 0.4, S * 0.5, '#c62828');
      break;
    case 'binS':
    case 'binM':
    case 'binL':
      silo(X + W / 2, Y + H / 2 - 2, Math.min(W, H) * 0.48, '#a9b2b8');
      door('#555', 0.6);
      break;
    case 'dryer':
      shadow();
      c.fillStyle = '#6e7b85';
      c.fillRect(X, Y, W, H);
      c.fillStyle = '#c0392b';
      c.fillRect(X + W * 0.2, Y + S * 0.2, W * 0.6, H * 0.45);
      ribs(4, 'rgba(255,255,255,.3)');
      break;
    case 'barnS':
    case 'barnL':
      box('#a93226', '#7b241c', true);
      c.strokeStyle = '#f4f4f4';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(X + W * 0.35, Y + H * 0.6);
      c.lineTo(X + W * 0.65, Y + H * 0.95);
      c.moveTo(X + W * 0.65, Y + H * 0.6);
      c.lineTo(X + W * 0.35, Y + H * 0.95);
      c.stroke();
      c.lineWidth = 1;
      break;
    case 'sheepShed':
      // low open-front shed with a pale roof and a slatted wall
      box('#b9a27a', '#e2dccd', true);
      c.fillStyle = 'rgba(90,70,40,.55)';
      for (let k = 0; k < w * 2; k++) c.fillRect(X + (k + 0.25) * (W / (w * 2)), Y + H * 0.62, 2, H * 0.33);
      door('#5a4630', 1.2);
      break;
    case 'goatBarn':
      // little gambrel barn, grey-blue with a white trim cross
      box('#6f8796', '#4e6472', true);
      c.strokeStyle = '#f0f0f0';
      c.lineWidth = 1.5;
      c.strokeRect(X + W * 0.36, Y + H * 0.6, W * 0.28, H * 0.36);
      c.beginPath();
      c.moveTo(X + W * 0.36, Y + H * 0.6);
      c.lineTo(X + W * 0.64, Y + H * 0.96);
      c.stroke();
      c.lineWidth = 1;
      break;
    case 'hogBarn':
      // long low confinement barn: metal roof with vents down the ridge
      box('#d9d4c7', '#9aa4aa', true);
      ribs(w * 2, 'rgba(0,0,0,.12)');
      c.fillStyle = '#5f676c';
      for (let k = 0; k < w; k++) {
        c.beginPath();
        c.arc(X + (k + 0.5) * S, Y + H * 0.5, S * 0.16, 0, 7);
        c.fill();
      }
      c.fillStyle = '#f2a7a0';
      c.fillRect(X + S * 0.25, Y + H * 0.66, S * 0.5, S * 0.22);
      door('#4a4f52', 1.2);
      break;
    case 'henHouse':
      // small coop: red-brown roof, white walls, nest boxes on the side
      box('#f1ece0', '#a0522d', true);
      c.fillStyle = '#c96f3b';
      for (let k = 0; k < 3; k++) c.fillRect(X + W - S * 0.42, Y + H * 0.58 + k * S * 0.24, S * 0.32, S * 0.18);
      door('#5a3a24', 0.5);
      c.fillStyle = '#e8c96a';
      c.fillRect(X + S * 0.25, Y + H * 0.66, S * 0.35, S * 0.25);
      break;
    case 'hay':
      box('#7a8a8f', '#a9b4b8');
      for (let k = 0; k < Math.min(9, Math.ceil(((b && G.hs[b.hs] && G.hs[b.hs].hay) || 0) / 30)); k++) {
        c.fillStyle = '#d8b24a';
        c.beginPath();
        c.arc(X + S * 0.6 + (k % 3) * S * 0.9, Y + H * 0.55 + Math.floor(k / 3) * S * 0.35, S * 0.32, 0, 7);
        c.fill();
      }
      break;
    case 'landing': {
      shadow();
      c.fillStyle = '#8b7a5a';
      c.fillRect(X, Y, W, H);
      const n = b && G.hs[b.hs] ? Math.min(12, Math.ceil((G.hs[b.hs].logs || 0) / 30)) : 6;
      for (let k = 0; k < n; k++) {
        c.fillStyle = k % 2 ? '#8a5a2b' : '#7a4c22';
        c.fillRect(X + S * 0.3, Y + S * 0.3 + k * S * 0.28, W - S * 0.6, S * 0.24);
      }
      break;
    }
    case 'sawmill':
      box('#7d5c3a', '#5a3d22', true);
      c.fillStyle = '#d9a35b';
      for (let k = 0; k < 4; k++) c.fillRect(X + S * 0.4 + k * S * 1.3, Y + H * 0.65, S, S * 0.4);
      door('#2a1d10', 2);
      break;
    case 'buyer': {
      const B = BUYERS.find(q => q.id === b.buyer);
      if (B && B.id === 'elev') {
        shadow();
        c.fillStyle = '#b8bec3';
        c.fillRect(X, Y + H * 0.3, W, H * 0.7);
        for (let k = 0; k < 4; k++) silo(X + S + k * S * 2, Y + S * 1.4, S * 0.95, '#d5d9dc');
        c.fillStyle = '#7f8c8d';
        c.fillRect(X + W - S * 1.4, Y - S * 1.2, S * 1.2, H * 0.9);
      } else {
        box('#6d4c2e', '#4b3320', true);
        c.fillStyle = '#c58b4a';
        for (let k = 0; k < 5; k++) c.fillRect(X + S * 0.5 + k * S * 1.8, Y + H * 0.68, S * 1.4, S * 0.5);
      }
      break;
    }
    default:
      box('#999', '#777');
  }
}
// small icon images for build-mode cards
const _bIcon = {};
function buildingIcon(t) {
  if (_bIcon[t]) return _bIcon[t];
  const d = BTYPES[t],
    S = Math.floor(84 / Math.max(d.w, d.h + 0.6)),
    cv = document.createElement('canvas');
  cv.width = 96;
  cv.height = 80;
  const c = cv.getContext('2d');
  drawBuildingAt(c, t, (96 - d.w * S) / 2, (80 - d.h * S) / 2 - 3, d.w, d.h, S, null);
  return (_bIcon[t] = cv.toDataURL());
}
