// The stalker: moves only while you are not looking at it.
import * as THREE from 'three';
import * as P from './props.js';
import { CS } from './world.js';

export function gridLOS(world, x0, z0, x1, z1) {
  const dist = Math.hypot(x1 - x0, z1 - z0), steps = Math.ceil(dist / 0.4);
  for (let k = 1; k < steps; k++) {
    const t = k / steps;
    if (!world.walkable(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)) return false;
  }
  return true;
}

export class Entity {
  constructor(world, diff) {
    this.world = world;
    this.mesh = P.makeFigure({ kind: 'entity' });
    this.mesh.visible = false;
    world.group.add(this.mesh);
    this.speed = 2.0 * diff.entitySpeed;
    this.pos = new THREE.Vector3();
    this.path = null; this.pathT = 0;
    this.frozen = false; this.wasSeen = false; this.spotCd = 0;
    this.active = false; this.t = 0;
    this.dist = 99;
  }
  spawn(playerPos) {
    const w = this.world, cands = [];
    for (let j = 0; j < w.d; j++) for (let i = 0; i < w.w; i++) {
      const k = w.grid.k[j * w.w + i]; if (k !== '.' && k !== 'L' && k !== 'R') continue;
      const x = (i + 0.5) * CS, z = (j + 0.5) * CS, d = Math.hypot(x - playerPos.x, z - playerPos.z);
      if (d < 12) continue;
      cands.push({ x, z, d, los: gridLOS(w, playerPos.x, playerPos.z, x, z) });
    }
    if (!cands.length) return false;
    const hidden = cands.filter((c) => !c.los);
    const list = hidden.length ? hidden : cands;
    const c = list[Math.floor(Math.random() * list.length)];
    this.pos.set(c.x, 0, c.z); this.mesh.position.copy(this.pos); this.mesh.visible = true; this.active = true; this.path = null;
    return true;
  }
  despawn() { this.active = false; this.mesh.visible = false; }
  // returns { caught, spotted }
  update(dt, cam, playerPos, inElevator) {
    const out = { caught: false, spotted: false };
    if (!this.active) return out;
    this.t += dt; this.spotCd -= dt;
    const dx = playerPos.x - this.pos.x, dz = playerPos.z - this.pos.z;
    const dist = Math.hypot(dx, dz); this.dist = dist;
    // seen?
    const to = new THREE.Vector3(this.pos.x - cam.position.x, 1.2 - cam.position.y, this.pos.z - cam.position.z);
    const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
    const dot = to.clone().normalize().dot(fwd);
    const seen = dot > 0.5 && dist < 40 && gridLOS(this.world, cam.position.x, cam.position.z, this.pos.x, this.pos.z);
    if (seen && !this.wasSeen && this.spotCd <= 0) { out.spotted = true; this.spotCd = 6; }
    this.wasSeen = seen; this.frozen = seen;
    this.mesh.rotation.y = Math.atan2(dx, dz);
    this.mesh.userData.eyes.forEach((e) => e.scale.setScalar(seen ? 1.8 : 1));
    if (seen) {
      this.mesh.rotation.z = Math.sin(this.t * 40) * 0.01; // faint tremble
      return out;
    }
    this.mesh.rotation.z = 0;
    // movement
    const w = this.world;
    this.pathT -= dt;
    if (this.pathT <= 0 || !this.path) {
      this.pathT = 0.35;
      const [si, sj] = w.cellAt(this.pos.x, this.pos.z);
      let [ti, tj] = w.cellAt(playerPos.x, playerPos.z);
      if (inElevator) { ti = Math.floor((w.elevRect.x0 + 1.2) / CS); tj = Math.floor(w.doorLineZ / CS) + 0; }
      this.path = w.bfs(si, sj, ti, tj);
    }
    let tx = playerPos.x, tz = playerPos.z;
    if (this.path && this.path.length > 1) { tx = (this.path[1][0] + 0.5) * CS; tz = (this.path[1][1] + 0.5) * CS; }
    else if (inElevator) { tx = this.pos.x; tz = this.pos.z; }
    const mx = tx - this.pos.x, mz = tz - this.pos.z, md = Math.hypot(mx, mz);
    if (md > 0.05) {
      const sp = this.speed * (dist < 5 ? 1.15 : 1);
      this.pos.x += (mx / md) * Math.min(md, sp * dt); this.pos.z += (mz / md) * Math.min(md, sp * dt);
    }
    this.mesh.position.set(this.pos.x, Math.abs(Math.sin(this.t * 7)) * 0.04, this.pos.z);
    if (!inElevator && dist < 0.95) out.caught = true;
    return out;
  }
}
