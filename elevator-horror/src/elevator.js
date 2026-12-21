// The elevator car. Local origin = centre of the car, door on the +z side.
import * as THREE from 'three';
import * as T from './textures.js';
import { box, cyl, plane, mat, basic } from './props.js';

export const EL = { half: 1.2, h: 2.4 };

let steelTex = null;
function steel() {
  if (steelTex) return steelTex;
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#8f9599'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 128; i++) { x.fillStyle = `rgba(${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},0.05)`; x.fillRect(i * 2, 0, 1, 256); }
  x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 3; x.strokeRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; steelTex = t; return t;
}
let floorTex = null;
function elevFloor() {
  if (floorTex) return floorTex;
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#2a2d2f'; x.fillRect(0, 0, 256, 256);
  x.fillStyle = '#3a3f42'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) x.fillRect(i * 32, j * 32, 32, 32);
  x.strokeStyle = '#111'; x.lineWidth = 2; x.strokeRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; floorTex = t; return t;
}
export function displayTexture(text) {
  return T.labelTexture(String(text), { w: 128, h: 64, font: 'bold 46px monospace', color: '#ff8a2a', bg: '#120600', glow: '#f50', key: 'disp_' + text });
}

export function buildElevator(floorText) {
  const g = new THREE.Group();
  const H = EL.half, h = EL.h;
  const st = steel(); st.repeat.set(1, 1);
  const wallMat = new THREE.MeshLambertMaterial({ map: st });
  const parts = {};

  // shell
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.5, h, 0.06), wallMat); back.position.set(0, h / 2, -H - 0.03); g.add(back);
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 2.5), wallMat); left.position.set(-H - 0.03, h / 2, 0); g.add(left);
  const right = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 2.5), wallMat); right.position.set(H + 0.03, h / 2, 0); g.add(right);
  const ceil = box(2.5, 0.06, 2.5, '#6a6f72', 0, h + 0.03, 0); g.add(ceil);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 2.4), new THREE.MeshLambertMaterial({ map: elevFloor() })); floor.position.set(0, -0.03, 0); g.add(floor);
  parts.floor = floor;
  // wood trim band
  g.add(box(2.4, 0.08, 0.02, '#2a1a10', 0, 0.9, -H + 0.01)); g.add(box(0.02, 0.08, 2.4, '#2a1a10', -H + 0.01, 0.9, 0)); g.add(box(0.02, 0.08, 2.4, '#2a1a10', H - 0.01, 0.9, 0));
  g.add(box(2.4, 0.12, 0.03, '#1a1a1a', 0, 0.06, -H + 0.015));

  // ceiling lamp
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff1d0 });
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.03, 1.2), lampMat); lamp.position.set(0, h - 0.015, 0); g.add(lamp);
  g.add(box(1.3, 0.02, 1.3, '#222', 0, h - 0.005, 0));
  parts.lamp = lamp; parts.lampMat = lampMat;
  const light = new THREE.PointLight(0xffeccc, 7, 8, 2); light.position.set(0, h - 0.25, 0.1); g.add(light);
  parts.light = light;

  // handrail on left wall
  const rail = cyl(0.025, 0.025, 2.0, '#c9ced0', -H + 0.07, 1.0, 0, 8); rail.rotation.x = Math.PI / 2; g.add(rail);
  [-0.8, 0, 0.8].forEach((z) => g.add(box(0.05, 0.03, 0.03, '#999', -H + 0.04, 1.0, z)));
  // handrail on back wall
  const rail2 = cyl(0.025, 0.025, 1.7, '#c9ced0', 0, 1.0, -H + 0.07, 8); rail2.rotation.z = Math.PI / 2; g.add(rail2);

  // mirror
  const mirror = plane(T.mirrorTexture(false), 1.3, 1.1, { emissive: true }); mirror.position.set(0, 1.5, -H + 0.014); g.add(mirror);
  g.add(box(1.38, 1.18, 0.008, '#aaa', 0, 1.5, -H + 0.004));
  parts.mirror = mirror;

  // panel (right wall near door)
  const panel = plane(T.panelTexture('normal'), 0.3, 0.6); panel.rotation.y = -Math.PI / 2; panel.position.set(H - 0.012, 1.2, 0.72); g.add(panel);
  parts.panel = panel;

  // inspection certificate (left wall near door)
  const cert = plane(T.labelTexture('INSPECTED\n11/2019\nUNIT 13', { w: 128, h: 160, font: 'bold 20px monospace', color: '#1a1a1a', bg: '#e8e2c8', border: '#554', key: 'cert_ok' }), 0.24, 0.3); cert.rotation.y = Math.PI / 2; cert.position.set(-H + 0.012, 1.45, 0.62); g.add(cert);
  parts.cert = cert;

  // display above the door (inside)
  g.add(box(0.5, 0.22, 0.04, '#0a0a0a', 0, 2.2, H - 0.05));
  const display = plane(displayTexture(floorText), 0.44, 0.16, { emissive: true }); display.rotation.y = Math.PI; display.position.set(0, 2.2, H - 0.075); g.add(display);
  parts.display = display;

  // ceiling hatch
  const hatch = new THREE.Group(); hatch.position.set(0.45, h - 0.01, -0.5);
  hatch.add(box(0.5, 0.02, 0.5, '#555a5e', 0, 0, 0));
  g.add(hatch); parts.hatch = hatch;

  // door frame + lintel (outside)
  g.add(box(0.12, h, 0.14, '#777c80', -H - 0.06, h / 2, H)); g.add(box(0.12, h, 0.14, '#777c80', H + 0.06, h / 2, H));
  g.add(box(2.5, 0.6, 0.12, '#6a6f72', 0, h + 0.3, H));
  g.add(box(2.5, 0.06, 0.14, '#777c80', 0, h, H));
  const arrow = plane(T.labelTexture('\u25BC', { w: 128, h: 64, font: 'bold 44px monospace', color: '#ff8a2a', bg: '#120600', glow: '#f50', key: 'arrow_dn' }), 0.4, 0.2, { emissive: true }); arrow.position.set(0, h + 0.3, H + 0.07); g.add(arrow);

  // doors
  const doorMat = new THREE.MeshLambertMaterial({ map: st, color: '#c8ccce' });
  const dL = new THREE.Mesh(new THREE.BoxGeometry(1.2, h, 0.05), doorMat), dR = new THREE.Mesh(new THREE.BoxGeometry(1.2, h, 0.05), doorMat);
  dL.position.set(-0.6, h / 2, H - 0.035); dR.position.set(0.6, h / 2, H - 0.035); g.add(dL); g.add(dR);
  const out = new THREE.Group(); g.add(out); // decal parent

  const api = {
    group: g, parts, decals: out, doorL: dL, doorR: dR, open: 0, floorText,
    setDoors(a) { // 0 closed .. 1 open
      api.open = a;
      dL.position.x = -0.6 - a * 1.15; dR.position.x = 0.6 + a * 1.15;
    },
    setDisplay(text) { display.material.map = displayTexture(text); display.material.needsUpdate = true; },
    setLampColor(hex, intensity) { lampMat.color.setHex(hex); light.color.setHex(hex); if (intensity != null) light.intensity = intensity; },
    baseIntensity: 7,
  };
  api.setDoors(0);
  return api;
}
