// Procedural canvas textures (no image assets)
import * as THREE from 'three';

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const cache = new Map();
function canvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')];
}
function tex(c, { repeat = false, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = aniso;
  return t;
}
function memo(key, fn) {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key);
}

function grime(ctx, w, h, rng, amount = 1) {
  for (let i = 0; i < 400 * amount; i++) {
    ctx.fillStyle = `rgba(0,0,0,${rng() * 0.07})`;
    ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 6, 1 + rng() * 6);
  }
  for (let i = 0; i < 7 * amount; i++) { // water stains / streaks
    const x = rng() * w, y = rng() * h * 0.6, r = 20 + rng() * 60;
    const g = ctx.createLinearGradient(x, y, x, y + r * 3);
    g.addColorStop(0, 'rgba(20,10,0,0.0)'); g.addColorStop(0.3, `rgba(20,10,0,${0.05 + rng() * 0.08})`); g.addColorStop(1, 'rgba(20,10,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x, y, 4 + rng() * 10, r * 3);
  }
}

// WALL: 512x640 covers 2.4m x 3.0m ------------------------------------------------
export function wallTexture(kind) {
  return memo('wall_' + kind, () => {
    const W = 512, H = 640, [c, x] = canvas(W, H), rng = mulberry32(kind.length * 977);
    const dadoTop = H * 0.62; // below this = dado
    if (kind === 'hotel') {
      x.fillStyle = '#6a2a24'; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#5a2320' : '#74302a'; x.fillRect(i * 64, 0, 32, dadoTop); }
      x.fillStyle = '#c9a24a';
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const cx = 64 + i * 128, cy = 50 + j * 100; x.globalAlpha = 0.35;
        x.beginPath(); x.moveTo(cx, cy - 14); x.lineTo(cx + 9, cy); x.lineTo(cx, cy + 14); x.lineTo(cx - 9, cy); x.fill();
      }
      x.globalAlpha = 1;
      x.fillStyle = '#2c1a12'; x.fillRect(0, dadoTop, W, H - dadoTop);
      x.strokeStyle = '#4a2c1c'; x.lineWidth = 3;
      for (let i = 0; i < 2; i++) x.strokeRect(14 + i * 256, dadoTop + 22, 228, H - dadoTop - 60);
      x.fillStyle = '#c9a24a'; x.fillRect(0, dadoTop - 4, W, 5); x.fillStyle = '#1c0f09'; x.fillRect(0, H - 22, W, 22);
    } else if (kind === 'hospital') {
      x.fillStyle = '#c8d6cc'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#7fa593'; x.fillRect(0, dadoTop, W, H - dadoTop);
      x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 2;
      for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * 64, dadoTop); x.lineTo(i * 64, H); x.stroke(); }
      for (let j = 0; j <= 4; j++) { x.beginPath(); x.moveTo(0, dadoTop + j * 50); x.lineTo(W, dadoTop + j * 50); x.stroke(); }
      x.fillStyle = '#b79a6a'; x.fillRect(0, dadoTop - 40, W, 12); // handrail
      x.fillStyle = '#31463c'; x.fillRect(0, H - 18, W, 18);
    } else if (kind === 'office') {
      x.fillStyle = '#c9c6bd'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#6d727c'; x.fillRect(0, dadoTop + 60, W, H);
      x.fillStyle = '#4a4e57'; x.fillRect(0, dadoTop + 55, W, 6);
      x.fillStyle = 'rgba(0,0,0,0.08)'; for (let i = 0; i < 4; i++) x.fillRect(i * 128 - 1, 0, 2, H);
    } else if (kind === 'apartment') {
      x.fillStyle = '#b79a64'; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? 'rgba(120,80,30,0.25)' : 'rgba(255,230,160,0.12)'; x.fillRect(i * 32, 0, 16, H); }
      x.fillStyle = 'rgba(90,60,20,0.35)';
      for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) { x.beginPath(); x.arc(50 + i * 100 + (j % 2) * 50, 40 + j * 80, 9, 0, 7); x.fill(); }
      x.fillStyle = '#4a3320'; x.fillRect(0, H - 40, W, 40); x.fillStyle = '#6a4a2c'; x.fillRect(0, H - 44, W, 5);
    } else { // lab
      x.fillStyle = '#8a9ba0'; x.fillRect(0, 0, W, H);
      x.strokeStyle = '#4f5f64'; x.lineWidth = 4;
      for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, H); x.stroke(); }
      for (let j = 0; j <= 3; j++) { x.beginPath(); x.moveTo(0, j * 213); x.lineTo(W, j * 213); x.stroke(); }
      x.fillStyle = '#c9d4d6'; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) [[10, 10], [112, 10], [10, 200], [112, 200]].forEach(([a, b]) => { x.beginPath(); x.arc(i * 128 + a, j * 213 + b + 4, 3, 0, 7); x.fill(); });
      x.fillStyle = '#34e0e0'; x.fillRect(0, H * 0.42, W, 6);
      x.fillStyle = '#d4b012'; for (let i = 0; i < 16; i++) { x.beginPath(); x.moveTo(i * 36, H - 36); x.lineTo(i * 36 + 18, H - 36); x.lineTo(i * 36 + 4, H); x.lineTo(i * 36 - 14, H); x.fill(); }
    }
    grime(x, W, H, rng);
    return tex(c, { repeat: true });
  });
}

// FLOOR: 512x512 = 2.4m x 2.4m -------------------------------------------------
export function floorTexture(kind) {
  return memo('floor_' + kind, () => {
    const S = 512, [c, x] = canvas(S, S), rng = mulberry32(kind.length * 313);
    if (kind === 'hotel') {
      x.fillStyle = '#4a1414'; x.fillRect(0, 0, S, S);
      x.strokeStyle = '#8a6a28'; x.lineWidth = 6; x.strokeRect(24, 24, S - 48, S - 48);
      x.lineWidth = 2; x.strokeRect(48, 48, S - 96, S - 96);
      x.fillStyle = '#6b1f1f';
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.beginPath(); x.arc(64 + i * 128, 64 + j * 128, 28, 0, 7); x.fill(); }
      for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(0,0,0,${rng() * 0.15})`; x.fillRect(rng() * S, rng() * S, 2, 2); }
    } else if (kind === 'hospital') {
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? '#c9d0bd' : '#95a894'; x.fillRect(i * 64, j * 64, 64, 64); }
      x.fillStyle = 'rgba(40,10,10,0.18)'; for (let i = 0; i < 6; i++) { x.beginPath(); x.ellipse(rng() * S, rng() * S, 20 + rng() * 40, 8 + rng() * 14, rng() * 3, 0, 7); x.fill(); }
    } else if (kind === 'office') {
      x.fillStyle = '#4b4e55'; x.fillRect(0, 0, S, S);
      for (let i = 0; i < 40000; i++) { const v = 60 + rng() * 40; x.fillStyle = `rgb(${v},${v},${v + 6})`; x.fillRect(rng() * S, rng() * S, 2, 2); }
      x.strokeStyle = 'rgba(0,0,0,0.4)'; x.lineWidth = 2; x.strokeRect(0, 0, S, S); x.strokeRect(S / 2, 0, 1, S); x.strokeRect(0, S / 2, S, 1);
    } else if (kind === 'apartment') {
      for (let i = 0; i < 8; i++) { x.fillStyle = `hsl(28,${35 + rng() * 10}%,${22 + rng() * 10}%)`; x.fillRect(0, i * 64, S, 64); x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(0, i * 64, S, 2); for (let k = 0; k < 2; k++) x.fillRect(rng() * S, i * 64, 2, 64); }
    } else {
      x.fillStyle = '#2d3a3f'; x.fillRect(0, 0, S, S);
      x.strokeStyle = '#4b5d63'; x.lineWidth = 3;
      for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, S); x.moveTo(0, i * 128); x.lineTo(S, i * 128); x.stroke(); }
      x.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { for (let k = 0; k < 6; k++) x.fillRect(i * 128 + 20 + k * 16, j * 128 + 20, 6, 88); }
      x.fillStyle = '#c9a812'; x.fillRect(0, S / 2 - 5, S, 10);
    }
    grime(x, S, S, rng, 0.6);
    return tex(c, { repeat: true });
  });
}

export function ceilTexture(kind) {
  return memo('ceil_' + kind, () => {
    const S = 256, [c, x] = canvas(S, S), rng = mulberry32(kind.length * 71);
    if (kind === 'tile' || kind === 'steel') {
      x.fillStyle = kind === 'tile' ? '#a9a99c' : '#7a8a90'; x.fillRect(0, 0, S, S);
      x.strokeStyle = kind === 'tile' ? '#6b6b60' : '#3e4c52'; x.lineWidth = 4; x.strokeRect(0, 0, S, S); x.strokeRect(S / 2, 0, 1, S); x.strokeRect(0, S / 2, S, 1);
      if (kind === 'tile') for (let i = 0; i < 600; i++) { x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(rng() * S, rng() * S, 2, 2); }
    } else {
      x.fillStyle = kind === 'stained' ? '#9c8d6a' : '#9a9080'; x.fillRect(0, 0, S, S);
      x.strokeStyle = 'rgba(0,0,0,0.15)'; x.lineWidth = 2; x.strokeRect(6, 6, S - 12, S - 12);
      if (kind === 'stained') for (let i = 0; i < 5; i++) { const g = x.createRadialGradient(rng() * S, rng() * S, 2, rng() * S, rng() * S, 70); g.addColorStop(0, 'rgba(70,40,10,0.35)'); g.addColorStop(1, 'rgba(70,40,10,0)'); x.fillStyle = g; x.fillRect(0, 0, S, S); }
    }
    grime(x, S, S, rng, 0.4);
    return tex(c, { repeat: true });
  });
}

// Generic label --------------------------------------------------------------------
export function labelTexture(text, { w = 256, h = 128, font = 'bold 64px monospace', color = '#e8e0c8', bg = '#1d1a16', border = null, glow = null, key = null } = {}) {
  return memo(key || `label_${text}_${w}_${h}_${color}_${bg}_${font}`, () => {
    const [c, x] = canvas(w, h);
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    if (border) { x.strokeStyle = border; x.lineWidth = 6; x.strokeRect(4, 4, w - 8, h - 8); }
    x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (glow) { x.shadowColor = glow; x.shadowBlur = 14; }
    x.fillStyle = color;
    const lines = String(text).split('\n');
    lines.forEach((l, i) => x.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * (h / (lines.length + 0.6))));
    return tex(c);
  });
}

export function bloodTextTexture(text) {
  return memo('blood_' + text, () => {
    const [c, x] = canvas(512, 256);
    x.clearRect(0, 0, 512, 256);
    x.font = 'bold 84px "Courier New", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#7a0707'; x.shadowColor = '#300'; x.shadowBlur = 6;
    const lines = text.split('\n');
    lines.forEach((l, i) => x.fillText(l, 256, 128 + (i - (lines.length - 1) / 2) * 90));
    const rng = mulberry32(text.length * 17);
    x.shadowBlur = 0;
    for (let i = 0; i < 26; i++) { const px = 40 + rng() * 430, py = 90 + rng() * 80; x.fillRect(px, py, 3 + rng() * 3, 20 + rng() * 80); x.beginPath(); x.arc(px + 2, py + 20 + rng() * 80, 4, 0, 7); x.fill(); }
    return tex(c);
  });
}

// Paintings ----------------------------------------------------------------------------
function drawFace(x, S, { eyes = 'normal', mouth = 'flat', skin = '#d8b99a', hair = '#2a1a10' }) {
  x.fillStyle = hair; x.beginPath(); x.ellipse(S / 2, S * 0.42, S * 0.27, S * 0.32, 0, 0, 7); x.fill();
  x.fillStyle = skin; x.beginPath(); x.ellipse(S / 2, S * 0.48, S * 0.2, S * 0.27, 0, 0, 7); x.fill();
  const ey = S * 0.44, dx = S * 0.08;
  [-1, 1].forEach((s) => {
    if (eyes === 'normal') {
      x.fillStyle = '#f4f0e6'; x.beginPath(); x.ellipse(S / 2 + s * dx, ey, S * 0.04, S * 0.022, 0, 0, 7); x.fill();
      x.fillStyle = '#35241a'; x.beginPath(); x.arc(S / 2 + s * dx, ey, S * 0.016, 0, 7); x.fill();
    } else {
      x.fillStyle = '#000'; x.beginPath(); x.ellipse(S / 2 + s * dx, ey, S * 0.05, S * 0.04, 0, 0, 7); x.fill();
      x.fillStyle = '#ff1a1a'; x.shadowColor = '#f00'; x.shadowBlur = 16; x.beginPath(); x.arc(S / 2 + s * dx, ey, S * 0.017, 0, 7); x.fill(); x.shadowBlur = 0;
      x.fillStyle = '#7a0707'; x.fillRect(S / 2 + s * dx - 2, ey + S * 0.03, 4, S * 0.15);
    }
  });
  x.strokeStyle = '#6a2a2a'; x.lineWidth = 3;
  if (mouth === 'flat') { x.beginPath(); x.moveTo(S * 0.44, S * 0.62); x.lineTo(S * 0.56, S * 0.62); x.stroke(); }
  else {
    x.fillStyle = '#220000'; x.beginPath(); x.moveTo(S * 0.36, S * 0.58); x.quadraticCurveTo(S / 2, S * 0.78, S * 0.64, S * 0.58); x.quadraticCurveTo(S / 2, S * 0.64, S * 0.36, S * 0.58); x.fill();
    x.fillStyle = '#f4f0e6'; for (let i = 0; i < 7; i++) x.fillRect(S * (0.39 + i * 0.037), S * 0.6, S * 0.02, S * 0.025);
  }
  x.strokeStyle = '#8a5a4a'; x.beginPath(); x.moveTo(S / 2, S * 0.46); x.lineTo(S / 2 - 4, S * 0.55); x.stroke();
}
export function paintingTexture(kind, seed = 0) {
  return memo(`paint_${kind}_${seed}`, () => {
    const S = 256, [c, x] = canvas(S, S), rng = mulberry32(seed * 131 + 7);
    if (kind === 'landscape') {
      const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, `hsl(${200 + seed * 25},35%,35%)`); g.addColorStop(1, '#d6b58a');
      x.fillStyle = g; x.fillRect(0, 0, S, S);
      x.fillStyle = '#e8d9a0'; x.beginPath(); x.arc(60 + rng() * 140, 60, 20, 0, 7); x.fill();
      for (let i = 0; i < 3; i++) { x.fillStyle = `hsl(${110 + i * 10},${25 - i * 4}%,${22 + i * 6}%)`; x.beginPath(); x.moveTo(0, 150 + i * 30); for (let k = 0; k <= 8; k++) x.lineTo(k * 32, 130 + i * 28 + rng() * 40); x.lineTo(S, S); x.lineTo(0, S); x.fill(); }
    } else if (kind === 'abstract') {
      x.fillStyle = '#d9d2c2'; x.fillRect(0, 0, S, S);
      for (let i = 0; i < 6; i++) { x.fillStyle = `hsl(${rng() * 360},40%,40%)`; x.fillRect(rng() * 160, rng() * 160, 40 + rng() * 90, 40 + rng() * 90); }
    } else {
      x.fillStyle = '#2b2318'; x.fillRect(0, 0, S, S);
      x.fillStyle = '#4a3a2a'; x.fillRect(S * 0.2, S * 0.72, S * 0.6, S * 0.3);
      drawFace(x, S, {
        eyes: kind === 'eyes' ? 'red' : 'normal', mouth: kind === 'grin' ? 'grin' : 'flat',
        hair: ['#2a1a10', '#6a4a2a', '#1a1a1a', '#8a8a8a'][seed % 4], skin: ['#d8b99a', '#c89c78', '#e6c8aa'][seed % 3],
      });
    }
    grime(x, S, S, rng, 0.3);
    return tex(c);
  });
}

export function clockTexture() {
  return memo('clock', () => {
    const S = 256, [c, x] = canvas(S, S);
    x.fillStyle = '#e6e0cf'; x.beginPath(); x.arc(128, 128, 124, 0, 7); x.fill();
    x.strokeStyle = '#222'; x.lineWidth = 8; x.stroke();
    x.fillStyle = '#222'; x.font = 'bold 28px serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) { const a = (i / 12) * Math.PI * 2; x.fillText(String(i), 128 + Math.sin(a) * 98, 128 - Math.cos(a) * 98); }
    return tex(c);
  });
}

export function windowTexture(face = false) {
  return memo('window_' + face, () => {
    const S = 256, [c, x] = canvas(S, S), rng = mulberry32(5);
    const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#05060f'); g.addColorStop(1, '#16182a');
    x.fillStyle = g; x.fillRect(0, 0, S, S);
    x.fillStyle = '#c9c28a'; x.beginPath(); x.arc(190, 50, 14, 0, 7); x.fill();
    for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,220,120,${0.2 + rng() * 0.5})`; x.fillRect(rng() * S, 150 + rng() * 100, 3, 3); }
    x.fillStyle = '#0a0b12'; for (let i = 0; i < 9; i++) x.fillRect(i * 30, 170 + rng() * 40, 26, 90);
    if (face) {
      x.fillStyle = '#d9dccd'; x.beginPath(); x.ellipse(128, 120, 46, 64, 0, 0, 7); x.fill();
      x.fillStyle = '#000'; x.beginPath(); x.ellipse(108, 105, 11, 15, 0, 0, 7); x.ellipse(148, 105, 11, 15, 0, 0, 7); x.fill();
      x.beginPath(); x.ellipse(128, 156, 14, 24, 0, 0, 7); x.fill();
      x.fillStyle = 'rgba(210,220,205,0.7)'; for (let i = 0; i < 5; i++) { x.beginPath(); x.ellipse(60 + i * 8, 170 - i * 4, 7, 18, 0.4, 0, 7); x.ellipse(196 - i * 8, 170 - i * 4, 7, 18, -0.4, 0, 7); x.fill(); }
    }
    return tex(c);
  });
}

export function faceTexture(kind = 'pale') {
  return memo('face_' + kind, () => {
    const S = 256, [c, x] = canvas(S, S);
    x.fillStyle = kind === 'pale' ? '#d9dccd' : '#171717'; x.fillRect(0, 0, S, S);
    x.fillStyle = '#000'; x.beginPath(); x.ellipse(80, 100, 24, 34, 0.1, 0, 7); x.ellipse(176, 100, 24, 34, -0.1, 0, 7); x.fill();
    x.beginPath(); x.ellipse(128, 190, 28, 46, 0, 0, 7); x.fill();
    x.fillStyle = '#ff2020'; x.shadowColor = '#f00'; x.shadowBlur = 12; x.beginPath(); x.arc(80, 104, 5, 0, 7); x.arc(176, 104, 5, 0, 7); x.fill();
    return tex(c);
  });
}

export function entityFaceTexture() {
  return memo('entityface', () => {
    const S = 256, [c, x] = canvas(S, S);
    x.fillStyle = '#cfd2c4'; x.fillRect(0, 0, S, S);
    x.fillStyle = '#050505'; x.beginPath(); x.ellipse(82, 100, 26, 36, 0.15, 0, 7); x.ellipse(174, 100, 26, 36, -0.15, 0, 7); x.fill();
    x.fillStyle = '#ff2a1a'; x.shadowColor = '#f20'; x.shadowBlur = 18; x.beginPath(); x.arc(82, 106, 7, 0, 7); x.arc(174, 106, 7, 0, 7); x.fill(); x.shadowBlur = 0;
    x.strokeStyle = '#111'; x.lineWidth = 6; x.beginPath(); x.moveTo(50, 190); x.quadraticCurveTo(128, 250, 206, 190); x.stroke();
    x.lineWidth = 3; for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(62 + i * 12, 196 + Math.sin(i / 11 * 3.14) * 18); x.lineTo(62 + i * 12, 212 + Math.sin(i / 11 * 3.14) * 18); x.stroke(); }
    return tex(c);
  });
}

export function decalTexture(kind) {
  return memo('decal_' + kind, () => {
    const S = 256, [c, x] = canvas(S, S), rng = mulberry32(kind.length * 9 + 3);
    if (kind === 'pool') {
      for (let i = 0; i < 9; i++) {
        const cx = 128 + (rng() - 0.5) * 90, cy = 128 + (rng() - 0.5) * 90, r = 40 + rng() * 50;
        const g = x.createRadialGradient(cx, cy, 2, cx, cy, r); g.addColorStop(0, 'rgba(70,0,0,0.95)'); g.addColorStop(0.8, 'rgba(60,0,0,0.9)'); g.addColorStop(1, 'rgba(60,0,0,0)');
        x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
      }
    } else if (kind === 'hands') {
      x.fillStyle = 'rgba(100,5,5,0.9)';
      for (let k = 0; k < 6; k++) {
        const px = 40 + (k % 3) * 80, py = 60 + Math.floor(k / 3) * 120 + rng() * 20, rot = (rng() - 0.5) * 0.7;
        x.save(); x.translate(px, py); x.rotate(rot);
        x.beginPath(); x.ellipse(0, 0, 18, 22, 0, 0, 7); x.fill();
        [-17, -8, 1, 10, 19].forEach((fx, i) => { x.beginPath(); x.ellipse(fx * 0.9, -30 - (i === 2 ? 6 : i === 0 ? -8 : 0), 4.5, 15, (fx / 19) * 0.25, 0, 7); x.fill(); });
        x.beginPath(); x.ellipse(-24, 6, 5, 13, -1, 0, 7); x.fill();
        for (let d = 0; d < 3; d++) x.fillRect(-12 + d * 10, 20, 3, 18 + rng() * 40);
        x.restore();
      }
    } else if (kind === 'feet') {
      x.fillStyle = 'rgba(80,5,5,0.85)';
      for (let i = 0; i < 8; i++) {
        const left = i % 2 === 0, px = (left ? 100 : 150) + (rng() - 0.5) * 6, py = 230 - i * 30;
        x.beginPath(); x.ellipse(px, py, 11, 20, 0, 0, 7); x.fill();
        x.beginPath(); x.ellipse(px, py - 22, 8, 8, 0, 0, 7); x.fill();
      }
    } else if (kind === 'eyes') {
      for (let i = 0; i < 16; i++) {
        const px = 30 + rng() * 196, py = 30 + rng() * 196, r = 10 + rng() * 14;
        x.fillStyle = '#e8e4d4'; x.beginPath(); x.ellipse(px, py, r * 1.5, r, 0, 0, 7); x.fill();
        x.fillStyle = rng() > 0.5 ? '#aa0a0a' : '#101010'; x.beginPath(); x.arc(px + (rng() - 0.5) * 6, py, r * 0.55, 0, 7); x.fill();
        x.fillStyle = '#000'; x.beginPath(); x.arc(px, py, r * 0.25, 0, 7); x.fill();
      }
    } else if (kind === 'glow') {
      const g = x.createRadialGradient(128, 128, 2, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, S, S);
    }
    return tex(c);
  });
}

export function mirrorTexture(withFigure = false) {
  return memo('mirror_' + withFigure, () => {
    const W = 256, H = 384, [c, x] = canvas(W, H);
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#6b7378'); g.addColorStop(0.5, '#3f4549'); g.addColorStop(1, '#5c6468');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(255,255,255,0.08)'; x.beginPath(); x.moveTo(40, 0); x.lineTo(110, 0); x.lineTo(30, H); x.lineTo(0, H); x.fill();
    if (withFigure) {
      x.fillStyle = 'rgba(8,8,10,0.9)'; x.beginPath(); x.ellipse(W / 2 + 40, 130, 30, 40, 0, 0, 7); x.fill(); x.fillRect(W / 2 + 6, 160, 68, 240);
      x.fillStyle = '#e8e8e0'; x.shadowColor = '#fff'; x.shadowBlur = 8; x.beginPath(); x.ellipse(W / 2 + 28, 124, 4, 6, 0, 0, 7); x.ellipse(W / 2 + 52, 124, 4, 6, 0, 0, 7); x.fill();
    }
    return tex(c);
  });
}

export function panelTexture(mode = 'normal') {
  return memo('panel_' + mode, () => {
    const W = 128, H = 256, [c, x] = canvas(W, H);
    x.fillStyle = '#9aa0a3'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#1a1c1e'; x.fillRect(8, 8, W - 16, H - 16);
    const nums = ['6', '5', '4', '3', '2', '1'];
    nums.forEach((n, i) => {
      const cx = 36 + (i % 2) * 56, cy = 44 + Math.floor(i / 2) * 52;
      x.fillStyle = mode === 'red' ? '#d01010' : '#3c3f40'; x.shadowColor = mode === 'red' ? '#f00' : '#000'; x.shadowBlur = mode === 'red' ? 12 : 0;
      x.beginPath(); x.arc(cx, cy, 18, 0, 7); x.fill(); x.shadowBlur = 0;
      x.strokeStyle = '#c8c8c0'; x.lineWidth = 3; x.stroke();
      x.fillStyle = '#e8e8e0'; x.font = 'bold 20px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, cx, cy + 1);
    });
    if (mode === 'red') { x.fillStyle = '#d01010'; x.shadowColor = '#f00'; x.shadowBlur = 12; x.beginPath(); x.arc(64, 206, 20, 0, 7); x.fill(); x.shadowBlur = 0; x.fillStyle = '#fff'; x.font = 'bold 18px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('13', 64, 207); }
    else { x.fillStyle = '#c9a812'; x.beginPath(); x.arc(64, 206, 14, 0, 7); x.fill(); x.fillStyle = '#111'; x.font = 'bold 14px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ALM', 64, 206); }
    return tex(c);
  });
}

export function jumpscareCanvas() {
  const S = 512, [c, x] = canvas(S, S);
  const g = x.createRadialGradient(256, 256, 20, 256, 256, 360); g.addColorStop(0, '#2a0000'); g.addColorStop(1, '#000');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  x.fillStyle = '#cfd2c2'; x.beginPath(); x.ellipse(256, 250, 150, 215, 0, 0, 7); x.fill();
  x.fillStyle = '#000'; x.beginPath(); x.ellipse(196, 200, 44, 62, 0.2, 0, 7); x.ellipse(316, 200, 44, 62, -0.2, 0, 7); x.fill();
  x.fillStyle = '#ff1a0a'; x.shadowColor = '#f00'; x.shadowBlur = 40; x.beginPath(); x.arc(196, 210, 15, 0, 7); x.arc(316, 210, 15, 0, 7); x.fill(); x.shadowBlur = 0;
  x.fillStyle = '#000'; x.beginPath(); x.ellipse(256, 370, 70, 100, 0, 0, 7); x.fill();
  x.fillStyle = '#e8e8d8'; for (let i = 0; i < 12; i++) { x.fillRect(196 + i * 10, 300, 6, 20); x.fillRect(196 + i * 10, 420, 6, 20); }
  x.strokeStyle = '#300'; x.lineWidth = 3; for (let i = 0; i < 20; i++) { x.beginPath(); x.moveTo(256 + (Math.random() - 0.5) * 300, 40 + Math.random() * 400); x.lineTo(256 + (Math.random() - 0.5) * 300, 40 + Math.random() * 400); x.stroke(); }
  return c;
}

export function disposeCache() { /* textures are intentionally kept for reuse */ }
