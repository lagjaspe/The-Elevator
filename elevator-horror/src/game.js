// Core game session: renders, runs a level, handles anomalies / strikes / entity
import * as THREE from 'three';
import { DIFFICULTIES, LEVELS } from './data.js';
import { buildFloor, CS } from './world.js';
import { pickAnomalies, centerAndRadius } from './anomalies.js';
import { Entity } from './entity.js';
import { Controls } from './controls.js';
import { audio } from './audio.js';
import { mulberry32 } from './textures.js';
import * as store from './storage.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = (a, b) => a + Math.random() * (b - a);

export class Game {
  constructor(host, uiRoot, ui) {
    this.ui = ui; this.host = host;
    const touch = matchMedia('(pointer:coarse)').matches;
    this.renderer = new THREE.WebGLRenderer({ antialias: !touch, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.1;
    host.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(75, 1, 0.05, 70);
    this.scene.add(this.camera);
    this.flash = new THREE.SpotLight(0xfff0d8, 17, 24, 0.5, 0.6, 1.6);
    this.flash.position.set(0.12, -0.12, 0); this.flash.target.position.set(0, 0, -3);
    this.camera.add(this.flash); this.camera.add(this.flash.target);
    this.lightOn = true;
    this.raycaster = new THREE.Raycaster();
    this.controls = new Controls(uiRoot, () => store.getSettings());
    this.controls.cb = { report: () => this.report(), light: () => this.toggleLight(), use: () => this.useAction(), depart: () => this.depart(), pause: () => this.togglePause() };
    this.player = { pos: new THREE.Vector3(), yaw: 0, pitch: 0, bob: 0, step: 0 };
    this.state = 'idle'; // idle | loading | play | riding | caught | paused | memento | ended
    this.world = null; this.entity = null; this.anoms = [];
    this.t = 0; this.token = 0; this.tension = 0.2; this.shake = 0;
    this.last = performance.now();
    this.resize(); window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'play') this.togglePause(true); });
    this.loop = this.loop.bind(this); requestAnimationFrame(this.loop);
  }

  resize() {
    const s = store.getSettings(), dpr = window.devicePixelRatio || 1;
    const q = s.quality === 'low' ? 0.7 : s.quality === 'high' ? Math.min(dpr, 2) : s.quality === 'medium' ? Math.min(dpr, 1.25) : Math.min(dpr, matchMedia('(pointer:coarse)').matches ? 1.1 : 1.5);
    this.renderer.setPixelRatio(q);
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h); this.camera.aspect = w / h;
    this.camera.fov = w / h < 1 ? 85 : 74; this.camera.updateProjectionMatrix();
  }
  get quality() { const q = store.getSettings().quality; return q === 'auto' ? (matchMedia('(pointer:coarse)').matches ? 'low' : 'medium') : q; }

  // ---------------------------------------------------------------------- level flow
  async startLevel(diffId, n) {
    this.token++;
    this.diff = DIFFICULTIES[diffId]; this.level = LEVELS[n - 1]; this.map = this.level.map;
    this.s = { floorIdx: 0, strikes: 0, caught: 0, found: 0, floorsCleared: 0, missed: 0, falseReports: 0, time: 0, memento: false, seed: Math.floor(Math.random() * 1e9), lastIds: [], outTime: 0, cooldown: 0 };
    audio.init(); audio.setTheme(this.map.theme); audio.setMusic(true); audio.setTension(0.15);
    this.ui.setSanity(this.diff.strikes, this.diff.strikes);
    this.ui.setScoreHint(0);
    await this.enterFloor(true);
  }

  async enterFloor(first) {
    const tk = this.token, s = this.s, lv = this.level;
    this.state = 'loading'; this.controls.setEnabled(false);
    this.disposeWorld();
    const i = s.floorIdx, floorNo = 2 + i + lv.idx * 3;
    const rng = mulberry32((s.seed ^ (lv.n * 7919) ^ (i * 104729)) >>> 0);
    const theme = this.map.theme;
    const world = this.world = buildFloor({
      map: this.map, floorLabel: String(floorNo), floorNo, rng, quality: this.quality,
      wantMemento: lv.hasMemento && i === 1 && !store.hasMemento(this.map.id),
    });
    this.scene.add(world.group);
    this.scene.background = new THREE.Color(theme.fog);
    this.scene.fog = new THREE.FogExp2(theme.fog, theme.fogDensity);
    this.anoms = pickAnomalies({ world, level: lv, diff: this.diff, rng, first: lv.n === 1 && i === 0, avoid: s.lastIds });
    s.lastIds = this.anoms.map((a) => a.id);
    this.anoms.forEach((a) => { a.hintT = rnd(1, 4); });
    this.entity = new Entity(world, this.diff); s.outTime = 0; s.cooldown = 0; this.entityOn = false;
    audio.stopEntity();
    this.floorNo = floorNo;
    const p = this.player; p.pos.set(world.spawn.x, 1.62, world.spawn.z); p.yaw = world.spawn.yaw; p.pitch = 0;
    world.doorsClosed = true; world.elevator.setDoors(0);
    this.applyCamera(); this.updateFloorHud();
    world.update(0.016, 0, this.camera, 0);
    this.ui.fade(0, 900);
    audio.setMuffled(false);
    await sleep(700); if (tk !== this.token) return;
    audio.ding(); await sleep(450); if (tk !== this.token) return;
    audio.doorSlide(true, 1.4);
    await this.animateDoors(0, 1, 1400, tk); if (tk !== this.token) return;
    world.doorsClosed = false;
    this.state = 'play'; this.controls.setEnabled(true); this.ui.showHud(true);
    if (first && lv.n === 1) this.tutorial();
    else this.ui.toast(`${this.map.floorWord} ${this.floorNo}`, 'info');
  }

  tutorial() {
    this.ui.toast('Look around. Something here is WRONG.', 'info', 4500);
    setTimeout(() => this.state === 'play' && this.ui.toast('Aim at it and press the CAMERA button to report.', 'info', 4500), 5200);
    setTimeout(() => this.state === 'play' && this.ui.toast('When done, return to the elevator and press DEPART.', 'info', 4500), 10500);
  }

  async animateDoors(from, to, ms, tk) {
    const t0 = performance.now();
    return new Promise((res) => {
      const step = () => {
        if (tk !== this.token) return res();
        const k = Math.min(1, (performance.now() - t0) / ms), e = k * k * (3 - 2 * k);
        this.world.elevator.setDoors(from + (to - from) * e);
        k < 1 ? requestAnimationFrame(step) : res();
      };
      step();
    });
  }

  disposeWorld() {
    if (this.world) { this.scene.remove(this.world.group); this.world.dispose(); this.world = null; }
    this.entity = null; this.anoms = [];
  }

  updateFloorHud() {
    this.ui.setFloor(`${this.map.floorWord} ${this.floorNo}`, `${this.s.floorIdx + 1}/${this.level.floors}`, this.map.short);
  }

  // ---------------------------------------------------------------------- actions
  toggleLight() {
    if (this.state !== 'play') return;
    this.lightOn = !this.lightOn; this.flash.visible = this.lightOn; audio.flashlight(this.lightOn); this.ui.setLight(this.lightOn);
  }

  los(from, to) {
    const dir = to.clone().sub(from), dist = dir.length(); dir.normalize();
    this.raycaster.set(from, dir); this.raycaster.far = Math.max(0.1, dist - 0.35);
    return this.raycaster.intersectObject(this.world.wallMesh, false).length === 0;
  }

  report() {
    if (this.state !== 'play') return;
    audio.report(); this.ui.flashScreen('#ffffff', 160); this.vibrate(15);
    const cam = this.camera, fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
    const inEl = this.world.inElevator(this.player.pos.x, this.player.pos.z);
    let best = null, bestAng = 9; const c = new THREE.Vector3();
    for (const rec of this.anoms) {
      if (rec.found) continue;
      if (rec.anywhere) { if (inEl) { best = rec; bestAng = 0; } continue; }
      const r = centerAndRadius(rec, c);
      const to = c.clone().sub(cam.position), dist = to.length();
      if (dist > 20) continue;
      const ang = to.angleTo(fwd), tol = Math.atan2(r, Math.max(dist, 0.4)) + 0.09;
      if (ang < tol && ang < bestAng && this.los(cam.position, c)) { best = rec; bestAng = ang; }
    }
    if (best) {
      best.found = true; this.s.found++;
      setTimeout(() => { audio.success(); }, 120);
      this.ui.toast(`ANOMALY CONFIRMED — ${best.name.toUpperCase()}`, 'good', 3200);
      this.ui.flashScreen('#2a6', 400);
      const left = this.anoms.filter((a) => !a.found).length;
      if (!left) this.ui.subtitle('All anomalies logged. Return to the elevator.', 3000);
    } else {
      this.s.falseReports++;
      this.ui.toast('NOTHING THERE. The building notices.', 'bad', 2600);
      this.s.outTime += 14;
      this.loseSanity('false');
    }
  }

  loseSanity(reason) {
    const s = this.s; s.strikes++;
    this.ui.setSanity(this.diff.strikes - s.strikes, this.diff.strikes, true);
    audio.strike(); this.ui.flashScreen('#a00', 700); this.shake = 0.6; this.vibrate([80, 40, 120]);
    if (s.strikes >= this.diff.strikes) { this.fail(reason); return true; }
    return false;
  }

  useAction() {
    if (this.state !== 'play') return;
    const m = this.world.memento;
    if (m && !m.taken && Math.hypot(m.x - this.player.pos.x, m.z - this.player.pos.z) < 1.9) {
      m.taken = true; m.obj.visible = false; this.s.memento = true;
      store.addMemento(this.map.id); audio.pickup(); this.vibrate(40);
      this.state = 'memento'; this.controls.setEnabled(false);
      this.ui.showMemento(this.map.memento, () => { this.state = 'play'; this.controls.setEnabled(true); });
    }
  }

  async depart() {
    if (this.state !== 'play') return;
    const w = this.world;
    if (!w.inElevator(this.player.pos.x, this.player.pos.z)) return;
    const tk = this.token, s = this.s;
    this.state = 'riding'; this.controls.setEnabled(false); this.ui.showHud(false);
    audio.buttonPress();
    // stop entity
    if (this.entity && this.entity.active) { this.entity.despawn(); audio.stopEntity(); }
    // face the door
    await sleep(350); if (tk !== this.token) return;
    w.doorsClosed = true; audio.doorSlide(false, 1.3);
    await this.animateDoors(1, 0, 1300, tk); if (tk !== this.token) return;
    const missed = this.anoms.filter((a) => !a.found);
    audio.setMuffled(true); audio.rideStart(4.4);
    if (missed.length) {
      s.missed += missed.length;
      this.ui.toast(`MISSED: ${missed.map((m) => m.name.toUpperCase()).join(', ')}`, 'bad', 4000);
      if (this.loseSanity('missed')) return;
    } else {
      s.floorsCleared++;
      if (!this.anoms.length) this.ui.toast('ALL CLEAR', 'good', 2000);
    }
    this.ui.fade(1, 900); this.shake = 0.5; audio.rideShake();
    await sleep(1100); if (tk !== this.token) return;
    // ride events
    if (Math.random() < 0.35 + (this.diff.mult - 1) * 0.15) {
      audio.blackout(); w.elevator.parts.light.intensity = 0; w.elevator.parts.lampMat.color.setHex(0x050505);
      await sleep(900); if (tk !== this.token) return;
      audio.whisper({ x: this.player.pos.x + 0.4, y: 1.5, z: this.player.pos.z - 0.4 });
      await sleep(1100); if (tk !== this.token) return;
    }
    s.floorIdx++;
    if (s.floorIdx >= this.level.floors) { await sleep(600); if (tk !== this.token) return; this.complete(); return; }
    await sleep(900); if (tk !== this.token) return;
    audio.powerUp();
    await this.enterFloor(false);
  }

  complete() {
    const s = this.s, d = this.diff, m = d.mult, lv = this.level;
    this.state = 'ended'; this.controls.setEnabled(false); this.ui.showHud(false); audio.stopEntity(); audio.setMuffled(false);
    const base = s.found * 300 + s.floorsCleared * 100, timeB = Math.max(0, lv.floors * 80 - s.time) * 2, sanB = (d.strikes - s.strikes) * 250;
    const perfect = s.strikes === 0 ? 500 : 0, mem = s.memento ? 400 : 0;
    const score = Math.round((base + timeB + sanB + perfect + mem) * m);
    const stars = s.strikes === 0 ? 3 : s.strikes <= Math.floor(d.strikes / 2) ? 2 : 1;
    audio.levelComplete();
    const res = { score, stars, strikes: s.strikes, caught: s.caught, time: Math.round(s.time), found: s.found, memento: s.memento, breakdown: { base: Math.round(base * m), time: Math.round(timeB * m), sanity: Math.round(sanB * m), perfect: perfect * m, memento: mem * m } };
    this.ui.onComplete(res);
  }

  fail(reason) {
    this.token++; // cancel pending flows
    this.state = 'ended'; this.controls.setEnabled(false); this.ui.showHud(false);
    audio.stopEntity(); audio.levelFail(); audio.setMuffled(false);
    this.ui.fade(1, 1400);
    setTimeout(() => this.ui.onFail(reason, { floor: this.s.floorIdx + 1, found: this.s.found, caught: this.s.caught }), 1500);
  }

  quit() {
    this.token++; this.state = 'idle'; this.controls.setEnabled(false); this.ui.showHud(false);
    audio.stopEntity(); audio.setMusic(false); audio.setTension(0.1); audio.setHeartbeat(0, 0); audio.setMuffled(false);
    this.disposeWorld();
  }

  togglePause(force) {
    if (this.state === 'play') {
      this.state = 'paused'; this.controls.setEnabled(false); audio.suspend(); this.ui.showPause(true);
    } else if (this.state === 'paused' && !force) {
      this.state = 'play'; this.controls.setEnabled(true); audio.resume(); this.ui.showPause(false);
    }
  }
  resumeFromPause() { this.state = 'paused'; this.togglePause(); }

  // dev/test helper: stand near an anomaly and look straight at it
  debugAim(rec) {
    const c = new THREE.Vector3(); centerAndRadius(rec, c); const p = this.player, w = this.world;
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2, x = c.x + Math.cos(a) * 2.2, z = c.z + Math.sin(a) * 2.2;
      if (!w.walkable(x, z) || !w.walkable(c.x + Math.cos(a) * 1.0, c.z + Math.sin(a) * 1.0)) continue;
      const from = new THREE.Vector3(x, 1.62, z); if (!this.los(from, c)) continue;
      p.pos.set(x, 1.62, z); const dx = c.x - x, dz = c.z - z, h = Math.hypot(dx, dz);
      p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(c.y - 1.62, h); this.applyCamera(); return true;
    }
    return false;
  }

  vibrate(p) { if (store.getSettings().vibration && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) { /* */ } } }

  // ---------------------------------------------------------------------- entity events
  async caughtByEntity() {
    const tk = this.token, s = this.s;
    this.state = 'caught'; this.controls.setEnabled(false);
    s.caught++;
    audio.jumpscare(1); this.ui.jumpscare(); this.vibrate([200, 60, 300]); this.shake = 1.2;
    audio.stopEntity(); this.entity.despawn();
    await sleep(1500); if (tk !== this.token) return;
    this.ui.fade(1, 200);
    await sleep(500); if (tk !== this.token) return;
    const dead = this.loseSanity('caught');
    if (dead) return;
    const p = this.player, w = this.world;
    p.pos.set(w.spawn.x, 1.62, w.spawn.z); p.yaw = w.spawn.yaw; p.pitch = 0;
    s.cooldown = 30; s.outTime = 0;
    this.ui.fade(0, 900); await sleep(700); if (tk !== this.token) return;
    this.state = 'play'; this.controls.setEnabled(true);
  }

  // ---------------------------------------------------------------------- main loop
  applyCamera() {
    const p = this.player, c = this.camera;
    c.position.set(p.pos.x, p.pos.y + Math.sin(p.bob) * 0.03, p.pos.z);
    c.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
    if (this.shake > 0) { c.position.x += (Math.random() - 0.5) * 0.06 * this.shake; c.position.y += (Math.random() - 0.5) * 0.05 * this.shake; c.rotation.z = (Math.random() - 0.5) * 0.05 * this.shake; }
    else c.rotation.z = 0;
  }

  loop(now) {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    if (this.world && this.state !== 'paused' && this.state !== 'idle') this.update(dt);
    if (this.world && this.state !== 'idle') this.renderer.render(this.scene, this.camera);
  }

  update(dt) {
    this.t += dt;
    const st = this.state, p = this.player, w = this.world, s = this.s, cam = this.camera;
    this.shake = Math.max(0, this.shake - dt * 1.2);
    const settings = store.getSettings();
    let moving = 0;
    if (st === 'play') {
      s.time += dt;
      const look = this.controls.consumeLook(), sens = 0.0042 * settings.sens;
      p.yaw -= look.dx * sens; p.pitch -= look.dy * sens * (settings.invertY ? -1 : 1);
      p.pitch = Math.max(-1.35, Math.min(1.35, p.pitch));
      const mv = this.controls.getMove();
      if (mv.mag > 0) {
        const run = mv.mag > 0.9, speed = run ? 3.5 : 2.3 * Math.min(1, mv.mag / 0.8);
        const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
        const dx = (fx * mv.z + rx * mv.x) * speed * dt, dz = (fz * mv.z + rz * mv.x) * speed * dt;
        const ox = p.pos.x, oz = p.pos.z;
        w.move(p.pos, dx, dz);
        const moved = Math.hypot(p.pos.x - ox, p.pos.z - oz); moving = moved / dt / 3.5;
        p.step += moved; p.bob += moved * 4.2;
        if (p.step > (run ? 1.8 : 1.4)) { p.step = 0; audio.footstep(w.inElevator(p.pos.x, p.pos.z) ? 'metal' : this.map.theme.step, run); }
      }
    }
    this.applyCamera();

    // ----- world & anomalies
    const inEl = w.inElevator(p.pos.x, p.pos.z);
    w.update(dt, this.t, cam, this.tension);
    for (const a of this.anoms) {
      if (a.update) a.update(dt, this.t, cam);
      // audio hint
      if (st === 'play' && this.diff.hint > 0 && !a.found && !(a.scope === 'elevator' && !inEl && false)) {
        a.hintT -= dt;
        const c = a.__c || (a.__c = new THREE.Vector3()); centerAndRadius(a, c);
        const d = Math.hypot(c.x - p.pos.x, c.z - p.pos.z);
        if (a.hintT <= 0 && d < 15) { audio.anomalyPulse(c, this.diff.hint * (1 - d / 17)); a.hintT = 2.6 + d * 0.35; }
      }
    }

    // ----- entity logic
    let eDist = 99, eFrozen = false, ePos = null;
    if (st === 'play') {
      const e = this.entity;
      if (!inEl) s.outTime += dt;
      s.cooldown -= dt;
      const delay = this.diff.entityDelay * (1 - 0.015 * (this.level.n - 1));
      if (e && !e.active && s.outTime > delay && s.cooldown <= 0 && !inEl) {
        if (e.spawn(p.pos)) { audio.startEntity(); this.ui.subtitle('Something is walking toward you…', 2500); }
      }
      if (e && e.active) {
        const r = e.update(dt, cam, p.pos, inEl);
        eDist = e.dist; eFrozen = e.frozen; ePos = { x: e.pos.x, y: 1.2, z: e.pos.z };
        if (r.spotted) { audio.stinger(); this.ui.flashScreen('#fff', 90); this.vibrate(40); }
        if (inEl) {
          e.retreat = (e.retreat || 0) + dt;
          if (e.retreat > 3) { e.despawn(); audio.stopEntity(); e.retreat = 0; s.cooldown = 25; s.outTime = 0; audio.staticBurst(); this.ui.subtitle('It lost interest… for now.', 2500); }
        } else e.retreat = 0;
        if (r.caught) this.caughtByEntity();
      }
      // contextual buttons
      this.ui.showDepart(inEl && w.elevator.open > 0.9);
      const m = w.memento;
      this.ui.showUse(m && !m.taken && Math.hypot(m.x - p.pos.x, m.z - p.pos.z) < 1.9 ? 'INSPECT' : null);
    } else { this.ui.showDepart(false); this.ui.showUse(null); }

    // ----- tension & audio
    let target = 0.1 + this.level.n * 0.015 + (s.strikes / this.diff.strikes) * 0.25 + (inEl ? -0.08 : 0.08);
    if (eDist < 22) target += (1 - eDist / 22) * 0.6;
    this.tension += (Math.max(0, Math.min(1, target)) - this.tension) * Math.min(1, dt * 0.8);
    audio.setTension(this.tension);
    if (eDist < 13) audio.setHeartbeat(66 + (1 - eDist / 13) * 100, Math.min(1, (1 - eDist / 13) * 1.2)); else audio.setHeartbeat(0, 0);
    this.ui.setVignette(Math.min(1, this.tension * 0.9 + (eDist < 10 ? 0.3 : 0)));
    const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
    audio.setListener(cam.position, fwd);
    audio.update(dt, { playing: st === 'play' || st === 'riding', playerPos: p.pos, inElevator: inEl, entityPos: ePos, entityDist: eDist, entityFrozen: eFrozen });
    if (Math.random() < dt * (0.05 + this.tension * 0.15)) { w.fixtures[Math.floor(Math.random() * w.fixtures.length)].glitch = 0.2; audio.flicker(); }
  }
}
