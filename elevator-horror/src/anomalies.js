// Anomaly catalogue. Each apply(ctx) mutates the floor/elevator and returns a record
// { target, radius, update?, anywhere? } or null when it cannot be placed.
import * as THREE from 'three';
import * as T from './textures.js';
import * as P from './props.js';
import { H } from './world.js';

const pick = (rg, arr) => arr[Math.floor(rg() * arr.length)];
const BLOOD_TEXTS = ['GET OUT', 'TURN\nBACK', 'IT SEES\nYOU', "DON'T\nLOOK", 'HE IS\nBEHIND\nYOU', 'LEAVE'];

function decalMesh(texKind, w, h, { color = 0xffffff, additive = false } = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({
    map: T.decalTexture(texKind), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, color,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  }));
  return m;
}
function faceToward(obj, x, z) { obj.rotation.y = Math.atan2(x - obj.position.x, z - obj.position.z); }

export const ANOMALIES = [
  // ------------------------------------------------------------- TIER 1
  {
    id: 'shadow', name: 'Shadow Figure', tier: 1, scope: 'floor',
    apply({ world, rng }) {
      const variant = pick(rng, ['stand', 'stand', 'corner', 'crouch']);
      const s = world.takeSpot(rng, { regions: variant === 'corner' ? ['room'] : ['hall'], minDist: 8 }) || world.takeSpot(rng, { regions: ['hall', 'room'], minDist: 6 });
      if (!s) return null;
      const f = P.makeFigure({ kind: 'shadow' }); f.position.set(s.x, 0, s.z); world.group.add(f);
      if (variant === 'corner') f.rotation.y = rng() * Math.PI * 2; else faceToward(f, world.spawn.x, world.spawn.z);
      if (variant === 'crouch') { f.scale.y = 0.55; f.userData.crouch = true; }
      const base = f.rotation.y;
      return { target: f, radius: 1.1, update: (dt, t) => { f.rotation.y = base + Math.sin(t * 0.7) * 0.08; } };
    },
  },
  {
    id: 'bloodtext', name: 'Blood Writing', tier: 1, scope: 'floor',
    apply({ world, rng }) {
      const s = world.takeWall(rng, { gap: 2.5 }); if (!s) return null;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.0), new THREE.MeshBasicMaterial({ map: T.bloodTextTexture(pick(rng, BLOOD_TEXTS)), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, color: 0xaa6666 }));
      world.placeWallProp(m, s, 1.6, 0.015); return { target: m, radius: 1.0 };
    },
  },
  {
    id: 'bloodpool', name: 'Pool of Blood', tier: 1, scope: 'floor',
    apply({ world, rng }) {
      const s = world.takeSpot(rng, { regions: ['hall', 'room'], minDist: 6 }); if (!s) return null;
      const m = decalMesh('pool', 2.0, 2.0); m.rotation.x = -Math.PI / 2; m.rotation.z = rng() * 6; m.position.set(s.x, 0.012, s.z); world.group.add(m);
      return { target: m, radius: 1.1 };
    },
  },
  {
    id: 'redlight', name: 'Red Light', tier: 1, scope: 'floor',
    apply({ world, rng }) {
      const c = world.fixtures.filter((f) => !f.dead && f.x !== undefined); if (!c.length) return null;
      const f = pick(rng, c); f.base.setHex(0xff1010); f.mat.color.setHex(0xff1010); f.flickerRate = 0.5; f.redBoost = 1.0;
      return { target: f.obj, radius: 0.9 };
    },
  },
  {
    id: 'hangingdoll', name: 'Hanging Doll', tier: 1, scope: 'floor',
    apply({ world, rng }) {
      const s = world.takeSpot(rng, { regions: ['hall', 'room'], minDist: 6 }); if (!s) return null;
      const g = new THREE.Group(); g.position.set(s.x, H, s.z);
      g.add(P.cyl(0.012, 0.012, 1.0, '#2a1a10', 0, -0.5, 0, 5));
      const doll = P.makeFigure({ kind: 'mannequin' }); doll.scale.setScalar(0.3); doll.position.y = -1.6; g.add(doll);
      world.group.add(g);
      const body = new THREE.Object3D(); body.position.set(s.x, H - 1.3, s.z);
      return { target: g, radius: 0.8, centerOverride: new THREE.Vector3(s.x, H - 1.3, s.z), update: (dt, t) => { g.rotation.z = Math.sin(t * 1.2) * 0.08; g.rotation.y += dt * 0.4; } };
    },
  },
  {
    id: 'floatchair', name: 'Levitating Chair', tier: 1, scope: 'floor',
    apply({ world, rng }) {
      const seats = world.props.seats.filter((x) => !x.userData.used); if (!seats.length) return null;
      const c = pick(rng, seats); c.userData.used = true;
      const y0 = 1.25 + rng() * 0.3, base = c.rotation.y;
      c.rotation.x = 0.35; c.rotation.z = 0.25;
      return { target: c, radius: 0.9, update: (dt, t) => { c.position.y = y0 + Math.sin(t * 1.3) * 0.08; c.rotation.y = base + t * 0.35; } };
    },
  },
  {
    id: 'portraiteyes', name: 'Watching Portrait', tier: 1, scope: 'floor',
    apply({ world, rng }) {
      const c = world.props.paintings.filter((p) => p.userData.kind === 'portrait' && !p.userData.used); if (!c.length) return null;
      const p = pick(rng, c); p.userData.used = true; p.userData.plane.material.map = T.paintingTexture('eyes', p.userData.seed); p.userData.plane.material.needsUpdate = true;
      return { target: p, radius: 0.7 };
    },
  },
  {
    id: 'extradoor', name: 'Door That Should Not Exist', tier: 1, scope: 'floor',
    apply({ world, rng }) {
      const s = world.takeWall(rng, { regions: ['hall', 'lobby'], gap: 3.2 }); if (!s) return null;
      const d = P.closedDoor('#2a0808', '13'); world.placeWallProp(d, s, 0, 0);
      const hands = decalMesh('hands', 1.2, 1.2); hands.position.set(0, 1.3, 0.1); d.add(hands);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.1), new THREE.MeshBasicMaterial({ color: 0xff2200, transparent: true, opacity: 0.8 })); glow.position.set(0, 0.06, 0.1); d.add(glow);
      return { target: d, radius: 1.2, update: (dt, t) => { glow.material.opacity = 0.5 + Math.sin(t * 6) * 0.3; } };
    },
  },
  {
    id: 'mannequin', name: 'Moving Mannequin', tier: 1, scope: 'floor',
    apply({ world, rng }) {
      const s = world.takeSpot(rng, { regions: ['hall', 'room'], minDist: 8 }) || world.takeSpot(rng, { regions: ['hall'], minDist: 5 }); if (!s) return null;
      const f = P.makeFigure({ kind: 'mannequin' }); f.position.set(s.x, 0, s.z); f.rotation.y = rng() * 6; world.group.add(f);
      return {
        target: f, radius: 1.0,
        update: (dt, t, cam) => {
          const dx = cam.position.x - f.position.x, dz = cam.position.z - f.position.z;
          const dist = Math.hypot(dx, dz); if (dist < 1.2) return;
          const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
          const dot = (-dx * fwd.x - dz * fwd.z) / dist; // how much the camera looks at it
          if (dot < 0.55) { // not looking: creep around to face the player
            const want = Math.atan2(dx, dz); let diff = want - f.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); f.rotation.y += diff * Math.min(1, dt * 3);
          }
        },
      };
    },
  },
  {
    id: 'wallface', name: 'Face in the Wall', tier: 1, scope: 'floor',
    apply({ world, rng }) {
      const s = world.takeWall(rng, { gap: 2.6 }); if (!s) return null;
      const g = new THREE.Group();
      const head = P.sph(0.24, 0, 0, 0, 0.0, new THREE.MeshLambertMaterial({ color: '#cfd2c2' })); head.scale.set(1, 1.3, 0.55); g.add(head);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.52), new THREE.MeshBasicMaterial({ map: T.faceTexture('pale'), transparent: false })); face.position.z = 0.135; g.add(face);
      world.placeWallProp(g, s, 1.65, 0.02); return { target: g, radius: 0.6, update: (dt, t) => { g.position.x += 0; face.material.color.setScalar(0.85 + Math.sin(t * 2) * 0.1); } };
    },
  },
  // ------------------------------------------------------------- TIER 2
  {
    id: 'clockback', name: 'Backwards Clock', tier: 2, scope: 'floor',
    apply({ world, rng }) {
      const c = world.props.clocks.filter((x) => !x.userData.override); if (!c.length) return null;
      const k = pick(rng, c); k.userData.override = true;
      return { target: k, radius: 0.5, update: (dt) => { k.userData.min.rotation.z += dt * 2.2; k.userData.hour.rotation.z += dt * 0.18; k.userData.sec.rotation.z += dt * 9; } };
    },
  },
  {
    id: 'tilted', name: 'Upside-Down Painting', tier: 2, scope: 'floor',
    apply({ world, rng }) {
      const c = world.props.paintings.filter((p) => !p.userData.used); if (!c.length) return null;
      const p = pick(rng, c); p.userData.used = true; p.rotation.z = rng() < 0.5 ? Math.PI : 0.45;
      return { target: p, radius: 0.7 };
    },
  },
  {
    id: 'doornum', name: 'Wrong Room Number', tier: 2, scope: 'floor',
    apply({ world, rng }) {
      const c = world.props.plates.filter((p) => !p.userData.used); if (!c.length) return null;
      const p = pick(rng, c); p.userData.used = true;
      const txt = pick(rng, ['666', '13', '000', 'ERR', '404', '???']);
      p.userData.plane.material.map = T.labelTexture(txt, { w: 128, h: 64, font: 'bold 38px monospace', color: '#1a1408', bg: '#c9b27a' }); p.userData.plane.material.needsUpdate = true;
      return { target: p, radius: 0.55 };
    },
  },
  {
    id: 'windowface', name: 'Face at the Window', tier: 2, scope: 'floor',
    apply({ world, rng }) {
      const c = world.props.windows.filter((p) => !p.userData.used); if (!c.length) return null;
      const w = pick(rng, c); w.userData.used = true; w.userData.glass.material.map = T.windowTexture(true); w.userData.glass.material.needsUpdate = true;
      return { target: w, radius: 0.9 };
    },
  },
  {
    id: 'drip', name: 'Dripping Ceiling', tier: 2, scope: 'floor',
    apply({ world, rng }) {
      const s = world.takeSpot(rng, { regions: ['hall', 'room'], minDist: 5 }); if (!s) return null;
      const pud = decalMesh('pool', 1.0, 1.0); pud.rotation.x = -Math.PI / 2; pud.position.set(s.x, 0.012, s.z); world.group.add(pud);
      const drops = [0, 1, 2].map((i) => { const d = P.sph(0.03, 0, s.x, H, s.z, P.basic(0x7a0808)); world.group.add(d); d.userData.off = i * 0.37; return d; });
      return { target: pud, radius: 1.3, update: (dt, t) => { drops.forEach((d) => { const ph = ((t * 0.9 + d.userData.off) % 1); d.position.y = H - ph * ph * H; d.visible = d.position.y > 0.05; }); } };
    },
  },
  {
    id: 'footprints', name: 'Bloody Footprints', tier: 2, scope: 'floor',
    apply({ world, rng }) {
      const s = world.takeSpot(rng, { regions: ['hall', 'room'], minDist: 5 }); if (!s) return null;
      const m = decalMesh('feet', 1.2, 2.4); m.rotation.x = -Math.PI / 2; m.rotation.z = rng() * 6.28; m.position.set(s.x, 0.012, s.z); world.group.add(m);
      return { target: m, radius: 1.6 };
    },
  },
  {
    id: 'flipseat', name: 'Overturned Chair', tier: 2, scope: 'floor',
    apply({ world, rng }) {
      const seats = world.props.seats.filter((x) => !x.userData.used && x.userData.size && x.userData.size.w < 1); if (!seats.length) return null;
      const c = pick(rng, seats); c.userData.used = true; c.rotation.x = Math.PI; c.position.y = 0.58; c.rotation.z = 0.15;
      return { target: c, radius: 0.7 };
    },
  },
  {
    id: 'eyeswall', name: 'Eyes on the Wall', tier: 2, scope: 'floor',
    apply({ world, rng }) {
      const s = world.takeWall(rng, { gap: 2.6 }); if (!s) return null;
      const m = decalMesh('eyes', 1.7, 1.7); world.placeWallProp(m, s, 1.5, 0.02);
      return { target: m, radius: 1.0, update: (dt, t) => { m.material.opacity = Math.sin(t * 3.1) > 0.92 ? 0.2 : 1; } };
    },
  },
  {
    id: 'handprints', name: 'Bloody Handprints', tier: 2, scope: 'floor',
    apply({ world, rng }) {
      const s = world.takeWall(rng, { gap: 2.6 }); if (!s) return null;
      const m = decalMesh('hands', 1.7, 1.7); world.placeWallProp(m, s, 1.45, 0.02); return { target: m, radius: 1.0 };
    },
  },
  // ------------------------------------------------------------- TIER 3
  {
    id: 'doornum_sub', name: 'Out-of-Sequence Room Number', tier: 3, scope: 'floor',
    apply({ world, rng }) {
      const c = world.props.plates.filter((p) => !p.userData.used && p.userData.text.length === 3); if (!c.length) return null;
      const p = pick(rng, c); p.userData.used = true; const t0 = p.userData.text;
      let txt = t0.split('').reverse().join(''); if (txt === t0) txt = t0[0] + '9' + t0[2];
      p.userData.plane.material.map = T.labelTexture(txt, { w: 128, h: 64, font: 'bold 38px monospace', color: '#1a1408', bg: '#c9b27a' }); p.userData.plane.material.needsUpdate = true;
      return { target: p, radius: 0.5 };
    },
  },
  {
    id: 'deadplant', name: 'Withered Plant', tier: 3, scope: 'floor',
    apply({ world, rng }) {
      const c = world.props.plants.filter((p) => !p.userData.used); if (!c.length) return null;
      const p = pick(rng, c); p.userData.used = true; p.userData.leafMat.color.set('#17110a');
      p.userData.leaves.forEach((l) => { l.rotation.z *= 2.5; l.rotation.x *= 2.5; l.position.y -= 0.12; });
      return { target: p, radius: 0.6 };
    },
  },
  {
    id: 'grin', name: 'Grinning Portrait', tier: 3, scope: 'floor',
    apply({ world, rng }) {
      const c = world.props.paintings.filter((p) => p.userData.kind === 'portrait' && !p.userData.used); if (!c.length) return null;
      const p = pick(rng, c); p.userData.used = true; p.userData.plane.material.map = T.paintingTexture('grin', p.userData.seed); p.userData.plane.material.needsUpdate = true;
      return { target: p, radius: 0.7 };
    },
  },
  {
    id: 'lightdangle', name: 'Dangling Light', tier: 3, scope: 'floor',
    apply({ world, rng }) {
      const c = world.fixtures.filter((f) => !f.dead && f.obj.rotation.z === 0); if (!c.length) return null;
      const f = pick(rng, c); f.obj.rotation.z = 0.55; f.obj.position.y -= 0.3; f.flickerRate = 0.4; f.y -= 0.3;
      return { target: f.obj, radius: 0.9, update: (dt, t) => { f.obj.rotation.z = 0.55 + Math.sin(t * 2) * 0.04; if (Math.random() < 0.01) f.glitch = 0.15; } };
    },
  },
  {
    id: 'exitsign', name: 'Wrong Exit Sign', tier: 3, scope: 'floor',
    apply({ world, rng }) {
      const c = world.props.exits.filter((p) => !p.userData.used); if (!c.length) return null;
      const e = pick(rng, c); e.userData.used = true; const txt = pick(rng, ['NO EXIT', 'EXTT', 'TIXE', 'EXIT?', 'STAY']);
      e.userData.plane.material.map = T.labelTexture(txt, { w: 256, h: 96, font: `bold ${txt.length > 5 ? 46 : 64}px monospace`, color: '#caffd2', bg: '#0a6a22', glow: '#6f6', key: 'exit_' + txt }); e.userData.plane.material.needsUpdate = true;
      return { target: e, radius: 0.5 };
    },
  },
  {
    id: 'doorajar', name: 'Door Ajar', tier: 3, scope: 'floor',
    apply({ world, rng }) {
      const c = world.props.doors.filter((d) => !d.userData.used); if (!c.length) return null;
      const d = pick(rng, c); d.userData.used = true; d.userData.pivot.rotation.y = -0.75;
      d.userData.hole.material = P.basic(0x180000);
      [-0.05, 0.08].forEach((x) => { const e = P.sph(0.018, 0, x + 0.05, 1.55, 0.02, P.basic(0xff2200)); d.add(e); });
      return { target: d, radius: 1.0 };
    },
  },

  // ------------------------------------------------------------- ELEVATOR
  {
    id: 'e_shadow', name: 'Figure in the Elevator', tier: 1, scope: 'elevator',
    apply({ world }) {
      const el = world.elevator, f = P.makeFigure({ kind: 'shadow' }); f.position.set(0.82, 0, -0.85); f.rotation.y = Math.atan2(-0.82, 0.85); el.group.add(f);
      return { target: f, radius: 1.0 };
    },
  },
  {
    id: 'e_red', name: 'Emergency Lighting', tier: 1, scope: 'elevator', anywhere: true,
    apply({ world }) {
      const el = world.elevator; el.setLampColor(0xff1010, 5);
      return { target: el.parts.lamp, radius: 1.5, anywhere: true, update: (dt, t) => { el.parts.light.intensity = 3 + Math.abs(Math.sin(t * 7)) * 5 * (Math.sin(t * 2.3) > -0.6 ? 1 : 0.1); } };
    },
  },
  {
    id: 'e_hands', name: 'Handprints on the Mirror', tier: 1, scope: 'elevator',
    apply({ world }) {
      const el = world.elevator, m = decalMesh('hands', 1.3, 1.3); m.position.set(0, 1.5, -1.178); el.group.add(m);
      return { target: m, radius: 0.9 };
    },
  },
  {
    id: 'e_blood', name: 'Blood on the Floor', tier: 1, scope: 'elevator',
    apply({ world }) {
      const el = world.elevator, m = decalMesh('pool', 1.7, 1.7); m.rotation.x = -Math.PI / 2; m.position.set(0.1, 0.012, 0.1); el.group.add(m);
      return { target: m, radius: 1.0 };
    },
  },
  {
    id: 'e_buttons', name: 'Corrupted Button Panel', tier: 2, scope: 'elevator',
    apply({ world }) {
      const p = world.elevator.parts.panel; p.material.map = T.panelTexture('red'); p.material.needsUpdate = true;
      return { target: p, radius: 0.6 };
    },
  },
  {
    id: 'e_mirror', name: 'Someone in the Mirror', tier: 2, scope: 'elevator',
    apply({ world }) {
      const m = world.elevator.parts.mirror; m.material.map = T.mirrorTexture(true); m.material.needsUpdate = true;
      return { target: m, radius: 0.9 };
    },
  },
  {
    id: 'e_hatch', name: 'Open Ceiling Hatch', tier: 2, scope: 'elevator',
    apply({ world }) {
      const el = world.elevator, h = el.parts.hatch; h.rotation.x = 0.95; h.position.y -= 0.14;
      const dark = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ color: 0x000000 })); dark.rotation.x = Math.PI / 2; dark.position.set(0.45, 2.405, -0.5); el.group.add(dark);
      [-0.08, 0.08].forEach((x) => { const e = P.sph(0.022, 0, 0.45 + x, 2.4, -0.5, P.basic(0xff2200)); el.group.add(e); });
      return { target: dark, radius: 0.7 };
    },
  },
  {
    id: 'e_display', name: 'Wrong Floor Display', tier: 3, scope: 'elevator',
    apply({ world }) {
      const el = world.elevator, txt = String(el.floorText), n = parseInt(txt, 10);
      let w = ['ERR', '13', '??'][Math.floor(Math.random() * 3)];
      if (!isNaN(n)) w = String(n + (Math.random() < 0.5 ? 2 : -2) || 9); if (w === txt) w = '13';
      el.setDisplay(w);
      return { target: el.parts.display, radius: 0.5 };
    },
  },
  {
    id: 'e_cert', name: 'Falsified Inspection Certificate', tier: 3, scope: 'elevator',
    apply({ world }) {
      const c = world.elevator.parts.cert; c.material.map = T.labelTexture('NOT\nINSPECTED\nDO NOT RIDE', { w: 128, h: 160, font: 'bold 20px monospace', color: '#7a0000', bg: '#e8e2c8', border: '#554', key: 'cert_bad' }); c.material.needsUpdate = true;
      return { target: c, radius: 0.45 };
    },
  },
];

export function centerAndRadius(rec, out = new THREE.Vector3()) {
  if (rec.centerOverride) { out.copy(rec.centerOverride); return rec.radius; }
  const b = new THREE.Box3().setFromObject(rec.target);
  b.getCenter(out);
  const s = b.getSize(new THREE.Vector3());
  return Math.min(1.8, Math.max(rec.radius * 0.8, Math.max(s.x, s.y, s.z) / 2));
}

// ---------------------------------------------------------------------------
export function pickAnomalies({ world, level, diff, rng, first, avoid = [] }) {
  const out = [];
  const pool = ANOMALIES.filter((a) => a.tier <= level.tierMax && !avoid.includes(a.id));
  const weighted = (scope) => {
    const l = pool.filter((a) => a.scope === scope), arr = [];
    l.forEach((a) => { const wgt = a.tier === level.tierMax && level.tierMax > 1 ? 3 : a.tier === 1 && level.tierMax > 2 ? 1 : 2; for (let i = 0; i < wgt; i++) arr.push(a); });
    return arr;
  };
  const tryApply = (scope, n) => {
    const arr = weighted(scope);
    for (let k = 0; k < n; k++) {
      for (let tries = 0; tries < 14; tries++) {
        const a = arr[Math.floor(rng() * arr.length)]; if (!a || out.some((o) => o.id === a.id)) continue;
        const r = a.apply({ world, rng });
        if (r) { out.push({ id: a.id, name: a.name, tier: a.tier, scope: a.scope, found: false, ...r }); break; }
      }
    }
  };
  const wantFloor = first ? true : rng() < diff.anomalyChance;
  if (wantFloor) tryApply('floor', rng() < diff.doubleChance && level.n >= 4 ? 2 : 1);
  if (!first && rng() < diff.elevChance && level.n >= 2) tryApply('elevator', 1);
  return out;
}
