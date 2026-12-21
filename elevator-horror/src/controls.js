// Touch + keyboard + mouse controls
export class Controls {
  constructor(root, getSettings) {
    this.root = root; this.getSettings = getSettings;
    this.enabled = false;
    this.move = { x: 0, z: 0, mag: 0 };
    this.look = { dx: 0, dy: 0 };
    this.keys = {};
    this.joy = { id: null, ox: 0, oy: 0 };
    this.lookId = null; this.lastX = 0; this.lastY = 0;
    this.cb = { report() {}, light() {}, use() {}, depart() {}, pause() {} };
    this.touch = root.querySelector('#touch-layer');
    this.base = root.querySelector('#joy-base'); this.knob = root.querySelector('#joy-knob');
    this._bind();
  }
  _bind() {
    const t = this.touch;
    t.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      if (e.pointerType === 'mouse') {
        if (document.pointerLockElement !== t && t.requestPointerLock) { try { t.requestPointerLock(); } catch (er) { /* */ } }
        else this.cb.report();
        return;
      }
      e.preventDefault();
      const half = window.innerWidth * 0.5;
      if (e.clientX < half && this.joy.id === null) {
        this.joy.id = e.pointerId; this.joy.ox = e.clientX; this.joy.oy = e.clientY;
        const s = this.getSettings().joy;
        this.radius = 58 * s;
        this.base.style.display = 'block'; this.knob.style.display = 'block';
        this.base.style.width = this.base.style.height = this.radius * 2.2 + 'px';
        this.base.style.left = e.clientX - this.radius * 1.1 + 'px'; this.base.style.top = e.clientY - this.radius * 1.1 + 'px';
        this.knob.style.left = e.clientX - 26 + 'px'; this.knob.style.top = e.clientY - 26 + 'px';
      } else if (e.clientX >= half && this.lookId === null) {
        this.lookId = e.pointerId; this.lastX = e.clientX; this.lastY = e.clientY;
      }
      try { t.setPointerCapture(e.pointerId); } catch (er) { /* */ }
    });
    t.addEventListener('pointermove', (e) => {
      if (!this.enabled) return;
      if (e.pointerType === 'mouse') return;
      if (e.pointerId === this.joy.id) {
        let dx = e.clientX - this.joy.ox, dy = e.clientY - this.joy.oy;
        const len = Math.hypot(dx, dy), R = this.radius;
        if (len > R) { dx = (dx / len) * R; dy = (dy / len) * R; }
        this.knob.style.left = this.joy.ox + dx - 26 + 'px'; this.knob.style.top = this.joy.oy + dy - 26 + 'px';
        let mx = dx / R, mz = -dy / R; const m = Math.hypot(mx, mz);
        if (m < 0.12) { mx = 0; mz = 0; }
        this.move.x = mx; this.move.z = mz; this.move.mag = Math.min(1, m);
      } else if (e.pointerId === this.lookId) {
        this.look.dx += e.clientX - this.lastX; this.look.dy += e.clientY - this.lastY; this.lastX = e.clientX; this.lastY = e.clientY;
      }
    });
    const end = (e) => {
      if (e.pointerId === this.joy.id) { this.joy.id = null; this.move.x = this.move.z = this.move.mag = 0; this.base.style.display = 'none'; this.knob.style.display = 'none'; }
      if (e.pointerId === this.lookId) this.lookId = null;
    };
    t.addEventListener('pointerup', end); t.addEventListener('pointercancel', end);
    t.addEventListener('contextmenu', (e) => e.preventDefault());

    document.addEventListener('mousemove', (e) => {
      if (this.enabled && document.pointerLockElement === t) { this.look.dx += e.movementX * 1.6; this.look.dy += e.movementY * 1.6; }
    });
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys[e.code] = true;
      if (!this.enabled) { if (e.code === 'Escape') this.cb.pause(); return; }
      if (e.code === 'KeyE') this.cb.use();
      if (e.code === 'KeyF') this.cb.light();
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyR') this.cb.report();
      if (e.code === 'KeyQ' || e.code === 'KeyG') this.cb.depart();
      if (e.code === 'Escape' || e.code === 'KeyP') this.cb.pause();
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    window.addEventListener('blur', () => { this.keys = {}; });

    // buttons
    const bind = (id, fn) => {
      const el = this.root.querySelector(id); if (!el) return;
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (this.enabled || id === '#btn-pause') fn(); });
    };
    bind('#btn-report', () => this.cb.report()); bind('#btn-light', () => this.cb.light());
    bind('#btn-use', () => this.cb.use()); bind('#btn-depart', () => this.cb.depart()); bind('#btn-pause', () => this.cb.pause());
  }
  setEnabled(v) {
    this.enabled = v;
    if (!v) {
      this.move.x = this.move.z = this.move.mag = 0; this.joy.id = null; this.lookId = null;
      this.base.style.display = 'none'; this.knob.style.display = 'none';
      if (document.pointerLockElement) document.exitPointerLock();
    }
  }
  // returns movement vector from joystick or keyboard
  getMove() {
    const k = this.keys; let x = this.move.x, z = this.move.z, mag = this.move.mag;
    const kx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    const kz = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
    if (kx || kz) { const l = Math.hypot(kx, kz); x = kx / l; z = kz / l; mag = (k.ShiftLeft || k.ShiftRight) ? 1 : 0.8; }
    return { x, z, mag };
  }
  consumeLook() { const l = { dx: this.look.dx, dy: this.look.dy }; this.look.dx = this.look.dy = 0; return l; }
}
