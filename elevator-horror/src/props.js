// Prop / furniture / figure builders (all procedural geometry)
import * as THREE from 'three';
import * as T from './textures.js';

const mats = new Map();
export function mat(color, { emissive = 0x000000, ei = 1, transparent = false, opacity = 1 } = {}) {
  const key = `${color}|${emissive}|${ei}|${transparent}|${opacity}`;
  if (!mats.has(key)) {
    const m = new THREE.MeshLambertMaterial({ color, emissive, emissiveIntensity: ei, transparent, opacity });
    m.userData.shared = true;
    mats.set(key, m);
  }
  return mats.get(key);
}
const basics = new Map();
export function basic(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!basics.has(key)) { const m = new THREE.MeshBasicMaterial({ color, ...opts }); m.userData.shared = true; basics.set(key, m); }
  return basics.get(key);
}
export function box(w, h, d, color, x = 0, y = 0, z = 0, m = null) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m || mat(color));
  mesh.position.set(x, y, z); return mesh;
}
export function cyl(rt, rb, h, color, x = 0, y = 0, z = 0, seg = 14, m = null) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m || mat(color));
  mesh.position.set(x, y, z); return mesh;
}
export function sph(r, color, x = 0, y = 0, z = 0, m = null) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m || mat(color));
  mesh.position.set(x, y, z); return mesh;
}
export function plane(tex, w, h, { lit = true, transparent = false, emissive = false } = {}) {
  const m = lit && !emissive
    ? new THREE.MeshLambertMaterial({ map: tex, transparent })
    : new THREE.MeshBasicMaterial({ map: tex, transparent });
  if (transparent) { m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -2; }
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
}
export function disposeTree(root) {
  root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const arr = Array.isArray(o.material) ? o.material : [o.material];
      arr.forEach((m) => { if (!m.userData.shared) m.dispose(); });
    }
  });
}

// ---------------------------------------------------------------------------
// Wall dressing (origin on the wall surface, +z points into the room)
// ---------------------------------------------------------------------------
export function painting(kind, seed, w = 0.9, h = 0.9) {
  const g = new THREE.Group();
  g.add(box(w + 0.12, h + 0.12, 0.05, '#2a1a0e', 0, 0, 0.025));
  const p = plane(T.paintingTexture(kind, seed), w, h); p.position.z = 0.053; g.add(p);
  g.userData = { type: 'painting', plane: p, kind, seed, w, h };
  return g;
}
export function clock() {
  const g = new THREE.Group();
  const body = cyl(0.34, 0.34, 0.05, '#1c1c1c', 0, 0, 0.025, 24); body.rotation.x = Math.PI / 2; g.add(body);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.3, 28), new THREE.MeshLambertMaterial({ map: T.clockTexture() })); face.position.z = 0.052; g.add(face);
  const mk = (len, wd, col) => { const p = new THREE.Group(); p.position.z = 0.06; p.add(box(wd, len, 0.008, col, 0, len / 2 - 0.02, 0)); g.add(p); return p; };
  const hour = mk(0.17, 0.025, '#111'), min = mk(0.25, 0.018, '#111'), sec = mk(0.27, 0.007, '#a01010');
  hour.rotation.z = -(10 / 12) * Math.PI * 2 - 0.15; min.rotation.z = -(8 / 60) * Math.PI * 2;
  g.userData = { type: 'clock', hour, min, sec };
  return g;
}
export function plate(text) {
  const g = new THREE.Group();
  g.add(box(0.36, 0.19, 0.02, '#c9b27a', 0, 0, 0.01));
  const p = plane(T.labelTexture(text, { w: 128, h: 64, font: 'bold 38px monospace', color: '#1a1408', bg: '#c9b27a' }), 0.32, 0.16);
  p.position.z = 0.022; g.add(p);
  g.userData = { type: 'plate', plane: p, text };
  return g;
}
export function exitSign(text = 'EXIT') {
  const g = new THREE.Group();
  g.add(box(0.62, 0.24, 0.05, '#0c2410', 0, 0, 0.025));
  const p = plane(T.labelTexture(text, { w: 256, h: 96, font: 'bold 64px monospace', color: '#caffd2', bg: '#0a6a22', glow: '#6f6', key: 'exit_' + text }), 0.58, 0.2, { emissive: true });
  p.position.z = 0.052; g.add(p);
  g.userData = { type: 'exit', plane: p, text };
  return g;
}
export function windowProp(face = false) {
  const g = new THREE.Group();
  g.add(box(1.3, 1.1, 0.08, '#1a1612', 0, 0, 0.04));
  const glass = plane(T.windowTexture(face), 1.16, 0.96, { emissive: true }); glass.position.z = 0.085; g.add(glass);
  g.add(box(0.04, 1.1, 0.04, '#1a1612', 0, 0, 0.1)); g.add(box(1.3, 0.04, 0.04, '#1a1612', 0, 0, 0.1));
  g.userData = { type: 'window', glass };
  return g;
}
export function extinguisher() {
  const g = new THREE.Group();
  g.add(box(0.3, 0.55, 0.12, '#8a1212', 0, 0, 0.06));
  g.add(cyl(0.08, 0.08, 0.38, '#c0141a', 0, 0, 0.14, 12));
  g.userData = { type: 'extinguisher' };
  return g;
}
export function closedDoor(color, plateText) {
  const g = new THREE.Group();
  g.add(box(0.1, 2.2, 0.12, '#1a1008', -0.55, 1.1, 0.06)); g.add(box(0.1, 2.2, 0.12, '#1a1008', 0.55, 1.1, 0.06)); g.add(box(1.2, 0.1, 0.12, '#1a1008', 0, 2.15, 0.06));
  const hole = box(1.0, 2.1, 0.01, '#000000', 0, 1.05, 0.012, basic(0x020202)); g.add(hole);
  const pivot = new THREE.Group(); pivot.position.set(-0.5, 0, 0.05); g.add(pivot);
  const leaf = box(1.0, 2.1, 0.05, color, 0.5, 1.05, 0.0); pivot.add(leaf);
  pivot.add(sph(0.035, '#c9b27a', 0.86, 1.0, 0.045));
  const pl = plate(plateText); pl.position.set(0.0, 2.38, 0.0); g.add(pl);
  g.userData = { type: 'door', pivot, hole, plate: pl, plateText };
  return g;
}

// ---------------------------------------------------------------------------
// Ceiling fixtures
// ---------------------------------------------------------------------------
export function fixture(shape, colorHex) {
  const g = new THREE.Group();
  const bulbMat = new THREE.MeshBasicMaterial({ color: colorHex });
  let bulb;
  if (shape === 'panel') {
    g.add(box(1.1, 0.06, 0.45, '#2a2a2a', 0, -0.03, 0));
    bulb = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.02, 0.36), bulbMat); bulb.position.y = -0.065;
  } else {
    g.add(cyl(0.32, 0.32, 0.05, '#2a1c10', 0, -0.025, 0, 18));
    bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 18), bulbMat); bulb.position.y = -0.07;
  }
  g.add(bulb);
  g.userData = { type: 'fixture', bulb, bulbMat, color: new THREE.Color(colorHex), shape };
  return g;
}

// ---------------------------------------------------------------------------
// Small floor props (origin on floor, +z faces into room)
// ---------------------------------------------------------------------------
export function plant() {
  const g = new THREE.Group();
  g.add(cyl(0.2, 0.15, 0.4, '#6b3a22', 0, 0.2, 0, 12));
  const leafMat = new THREE.MeshLambertMaterial({ color: '#2f6b2a' });
  const leaves = [];
  for (let i = 0; i < 7; i++) {
    const l = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.7, 6), leafMat);
    const a = (i / 7) * Math.PI * 2; l.position.set(Math.cos(a) * 0.12, 0.75, Math.sin(a) * 0.12);
    l.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); g.add(l); leaves.push(l);
  }
  g.userData = { type: 'plant', leaves, leafMat, size: { w: 0.5, d: 0.5 } };
  return g;
}
export function bench() {
  const g = new THREE.Group();
  g.add(box(1.4, 0.08, 0.5, '#4a3626', 0, 0.45, 0)); g.add(box(1.4, 0.4, 0.06, '#4a3626', 0, 0.7, -0.22));
  [-0.6, 0.6].forEach((x) => g.add(box(0.06, 0.45, 0.4, '#1c1c1c', x, 0.22, 0)));
  g.userData = { type: 'seat', size: { w: 1.4, d: 0.5 } };
  return g;
}
export function chair(color = '#5a4a3a') {
  const g = new THREE.Group();
  g.add(box(0.5, 0.06, 0.5, color, 0, 0.46, 0)); g.add(box(0.5, 0.55, 0.05, color, 0, 0.75, -0.22));
  [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].forEach(([x, z]) => g.add(box(0.04, 0.45, 0.04, '#222', x, 0.22, z)));
  g.userData = { type: 'seat', size: { w: 0.55, d: 0.55 } };
  return g;
}
export function trash() {
  const g = new THREE.Group(); g.add(cyl(0.2, 0.17, 0.55, '#333a3d', 0, 0.28, 0, 12));
  g.userData = { type: 'trash', size: { w: 0.45, d: 0.45 } }; return g;
}

export const FURN = {
  bed() {
    const g = new THREE.Group();
    g.add(box(1.6, 0.3, 2.1, '#3a2a20', 0, 0.15, 0)); g.add(box(1.5, 0.2, 2.0, '#d9d3c3', 0, 0.4, 0));
    g.add(box(1.2, 0.12, 0.4, '#eeeeee', 0, 0.56, -0.75)); g.add(box(1.6, 0.95, 0.08, '#2a1a10', 0, 0.6, -1.05));
    g.add(box(1.52, 0.04, 1.2, '#7a1a1a', 0, 0.51, 0.35));
    g.userData = { type: 'furn', size: { w: 1.6, d: 2.1 } }; return g;
  },
  armchair() {
    const g = new THREE.Group();
    g.add(box(0.85, 0.4, 0.85, '#6b2a2a', 0, 0.3, 0)); g.add(box(0.85, 0.6, 0.18, '#6b2a2a', 0, 0.7, -0.33));
    g.add(box(0.15, 0.3, 0.85, '#5a2222', -0.35, 0.6, 0)); g.add(box(0.15, 0.3, 0.85, '#5a2222', 0.35, 0.6, 0));
    g.userData = { type: 'furn', size: { w: 0.9, d: 0.9 } }; return g;
  },
  cart() {
    const g = new THREE.Group();
    g.add(box(1.0, 0.04, 0.55, '#c9a24a', 0, 0.9, 0)); g.add(box(1.0, 0.04, 0.55, '#c9a24a', 0, 0.2, 0));
    [[-0.48, -0.25], [0.48, -0.25], [-0.48, 0.25], [0.48, 0.25]].forEach(([x, z]) => g.add(box(0.03, 0.7, 0.03, '#c9a24a', x, 0.55, z)));
    g.add(box(0.5, 0.3, 0.3, '#3a2418', -0.15, 1.06, 0)); g.add(box(0.35, 0.25, 0.25, '#222831', 0.25, 1.04, 0.05));
    g.userData = { type: 'furn', size: { w: 1.05, d: 0.6 } }; return g;
  },
  table() {
    const g = new THREE.Group();
    g.add(cyl(0.4, 0.4, 0.05, '#4a2c1c', 0, 0.75, 0, 18)); g.add(cyl(0.05, 0.08, 0.72, '#2a1a10', 0, 0.37, 0, 8));
    g.add(cyl(0.07, 0.09, 0.22, '#9bb8c4', 0, 0.9, 0, 10));
    g.userData = { type: 'furn', size: { w: 0.85, d: 0.85 } }; return g;
  },
  gurney() {
    const g = new THREE.Group();
    g.add(box(0.8, 0.12, 1.9, '#d8ded6', 0, 0.85, 0)); g.add(box(0.7, 0.08, 1.8, '#a9bfb0', 0, 0.78, 0));
    g.add(box(0.78, 0.1, 0.5, '#ffffff', 0, 0.97, -0.6));
    [[-0.35, -0.8], [0.35, -0.8], [-0.35, 0.8], [0.35, 0.8]].forEach(([x, z]) => { g.add(box(0.04, 0.7, 0.04, '#8a9490', x, 0.4, z)); g.add(cyl(0.06, 0.06, 0.05, '#222', x, 0.06, z, 10)); });
    g.userData = { type: 'furn', size: { w: 0.85, d: 1.95 } }; return g;
  },
  wheelchair() {
    const g = new THREE.Group();
    g.add(box(0.5, 0.06, 0.5, '#222', 0, 0.5, 0)); g.add(box(0.5, 0.5, 0.05, '#222', 0, 0.78, -0.22));
    [-0.3, 0.3].forEach((x) => { const w = cyl(0.3, 0.3, 0.04, '#111', x, 0.3, 0.0, 18); w.rotation.z = Math.PI / 2; g.add(w); });
    g.userData = { type: 'seat', size: { w: 0.75, d: 0.6 } }; return g;
  },
  ivstand() {
    const g = new THREE.Group();
    g.add(cyl(0.02, 0.02, 1.9, '#a9b0b3', 0, 0.95, 0, 6)); g.add(cyl(0.25, 0.25, 0.03, '#555', 0, 0.02, 0, 12));
    g.add(box(0.18, 0.28, 0.06, '#cfe3e8', 0.1, 1.65, 0)); g.add(cyl(0.005, 0.005, 0.6, '#cfe3e8', 0.1, 1.2, 0, 4));
    g.userData = { type: 'furn', size: { w: 0.5, d: 0.5 } }; return g;
  },
  cabinet() {
    const g = new THREE.Group();
    g.add(box(1.0, 1.8, 0.5, '#7b8a84', 0, 0.9, 0)); g.add(box(0.48, 1.7, 0.02, '#5d6b66', -0.25, 0.9, 0.26)); g.add(box(0.48, 1.7, 0.02, '#5d6b66', 0.25, 0.9, 0.26));
    g.add(box(0.03, 0.2, 0.03, '#ddd', -0.04, 0.95, 0.29)); g.add(box(0.03, 0.2, 0.03, '#ddd', 0.04, 0.95, 0.29));
    g.userData = { type: 'furn', size: { w: 1.0, d: 0.5 } }; return g;
  },
  desk() {
    const g = new THREE.Group();
    g.add(box(1.4, 0.05, 0.7, '#8a7a62', 0, 0.75, 0)); g.add(box(0.05, 0.72, 0.65, '#6a5c48', -0.65, 0.36, 0)); g.add(box(0.05, 0.72, 0.65, '#6a5c48', 0.65, 0.36, 0));
    g.add(box(0.5, 0.35, 0.04, '#111', 0, 1.0, -0.15));
    const scr = plane(T.labelTexture('...', { w: 128, h: 64, font: '28px monospace', color: '#5cf', bg: '#0a1a2a', key: 'scr' }), 0.46, 0.3, { emissive: true }); scr.position.set(0, 1.0, -0.128); g.add(scr);
    g.add(box(0.1, 0.25, 0.08, '#111', 0, 0.9, -0.2));
    g.userData = { type: 'furn', size: { w: 1.4, d: 0.7 } }; return g;
  },
  cooler() {
    const g = new THREE.Group();
    g.add(box(0.35, 1.0, 0.35, '#d8dcdd', 0, 0.5, 0)); g.add(cyl(0.16, 0.16, 0.45, '#78c4ff', 0, 1.2, 0, 12, mat('#78c4ff', { transparent: true, opacity: 0.6 })));
    g.userData = { type: 'furn', size: { w: 0.4, d: 0.4 } }; return g;
  },
  sofa() {
    const g = new THREE.Group();
    g.add(box(1.9, 0.4, 0.85, '#5a4a38', 0, 0.3, 0)); g.add(box(1.9, 0.55, 0.2, '#5a4a38', 0, 0.75, -0.33));
    g.add(box(0.2, 0.3, 0.85, '#4a3c2c', -0.85, 0.6, 0)); g.add(box(0.2, 0.3, 0.85, '#4a3c2c', 0.85, 0.6, 0));
    g.userData = { type: 'furn', size: { w: 1.95, d: 0.9 } }; return g;
  },
  shelf() {
    const g = new THREE.Group();
    g.add(box(1.1, 2.0, 0.35, '#4a3222', 0, 1.0, 0));
    for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) g.add(box(0.1, 0.3, 0.2, ['#6a2a2a', '#2a4a6a', '#3a5a2a', '#8a7a3a'][(i + k) % 4], -0.42 + k * 0.17, 0.35 + i * 0.45, 0.1));
    g.userData = { type: 'furn', size: { w: 1.1, d: 0.4 } }; return g;
  },
  tv() {
    const g = new THREE.Group();
    g.add(box(1.0, 0.5, 0.4, '#2a2018', 0, 0.25, 0)); g.add(box(0.8, 0.55, 0.3, '#1a1a1a', 0, 0.8, 0));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.42), new THREE.MeshBasicMaterial({ color: '#07090c' })); scr.position.set(0, 0.8, 0.152); g.add(scr);
    g.userData = { type: 'furn', size: { w: 1.0, d: 0.45 }, screen: scr }; return g;
  },
  labtable() {
    const g = new THREE.Group();
    g.add(box(1.6, 0.06, 0.8, '#aeb8ba', 0, 0.9, 0)); g.add(box(1.5, 0.85, 0.7, '#4c5a5e', 0, 0.43, 0));
    g.add(cyl(0.07, 0.07, 0.2, '#9fe6ff', -0.4, 1.04, 0, 8, mat('#9fe6ff', { transparent: true, opacity: 0.55 }))); g.add(cyl(0.05, 0.05, 0.28, '#9fff9f', 0.0, 1.07, 0.1, 8, mat('#9fff9f', { transparent: true, opacity: 0.55 })));
    g.add(box(0.3, 0.02, 0.25, '#222', 0.5, 0.94, 0));
    g.userData = { type: 'furn', size: { w: 1.6, d: 0.8 } }; return g;
  },
  tank() {
    const g = new THREE.Group();
    g.add(cyl(0.55, 0.55, 0.15, '#2a3236', 0, 0.08, 0, 16)); g.add(cyl(0.55, 0.55, 0.15, '#2a3236', 0, 2.2, 0, 16));
    const glass = cyl(0.48, 0.48, 2.05, '#58ffb0', 0, 1.15, 0, 16, new THREE.MeshBasicMaterial({ color: '#2fd68a', transparent: true, opacity: 0.35, depthWrite: false }));
    g.add(glass);
    g.add(box(0.2, 0.5, 0.15, '#000', 0.0, 1.0, 0, new THREE.MeshBasicMaterial({ color: '#031a10', transparent: true, opacity: 0.9 })));
    g.userData = { type: 'furn', size: { w: 1.1, d: 1.1 }, glass }; return g;
  },
  rack() {
    const g = new THREE.Group();
    g.add(box(0.8, 2.0, 0.8, '#15191b', 0, 1.0, 0));
    for (let i = 0; i < 10; i++) g.add(box(0.05, 0.03, 0.02, i % 3 === 0 ? '#ff3030' : '#30ff60', -0.3 + (i % 5) * 0.14, 0.5 + Math.floor(i / 5) * 0.4, 0.405, basic(i % 3 === 0 ? 0xff3030 : 0x30ff60)));
    g.userData = { type: 'furn', size: { w: 0.85, d: 0.85 } }; return g;
  },
};

// ---------------------------------------------------------------------------
// Figures
// ---------------------------------------------------------------------------
export function makeFigure({ kind = 'shadow' } = {}) {
  const g = new THREE.Group();
  const pale = kind === 'mannequin';
  const body = pale ? mat('#cfcac0') : new THREE.MeshLambertMaterial({ color: '#040405', emissive: 0x0b0b10 });
  if (!pale) body.userData.shared = false;
  const add = (m) => { g.add(m); return m; };
  add(cyl(0.09, 0.07, 0.9, 0, -0.0, 0, 0, 8, body)).position.set(-0.11, 0.45, 0);
  add(cyl(0.09, 0.07, 0.9, 0, 0, 0, 0, 8, body)).position.set(0.11, 0.45, 0);
  add(cyl(0.2, 0.15, 0.85, 0, 0, 0, 0, 10, body)).position.set(0, 1.3, 0);
  const armL = add(cyl(0.05, 0.04, 0.95, 0, 0, 0, 0, 6, body)); armL.position.set(-0.3, 1.2, 0); armL.rotation.z = 0.08;
  const armR = add(cyl(0.05, 0.04, 0.95, 0, 0, 0, 0, 6, body)); armR.position.set(0.3, 1.2, 0); armR.rotation.z = -0.08;
  const head = add(sph(0.16, 0, 0, 1.9, 0, body)); head.scale.set(0.9, 1.15, 0.95);
  const eyes = [];
  if (kind === 'shadow') {
    [-0.06, 0.06].forEach((x) => { const e = sph(0.022, 0, x, 1.93, 0.14, basic(0xffffff)); g.add(e); eyes.push(e); });
  } else if (kind === 'entity') {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.36), new THREE.MeshBasicMaterial({ map: T.entityFaceTexture() }));
    f.position.set(0, 1.9, 0.152); g.add(f);
    [-1, 1].forEach((s) => { const e = sph(0.02, 0, s * 0.075, 1.93, 0.16, basic(0xff2200)); g.add(e); eyes.push(e); });
    armL.scale.y = armR.scale.y = 1.35; armL.position.y = armR.position.y = 1.05;
    g.scale.setScalar(1.08);
  }
  g.userData = { type: 'figure', head, eyes, arms: [armL, armR] };
  return g;
}
