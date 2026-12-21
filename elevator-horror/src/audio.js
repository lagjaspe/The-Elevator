// ---------------------------------------------------------------------------
// Fully procedural horror audio engine (WebAudio). No audio assets needed.
// ---------------------------------------------------------------------------

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.vol = { master: 0.9, sfx: 1, music: 0.8 };
    this.tension = 0.2;
    this.theme = { drone: 52 };
    this.nextEvent = 0;
    this.nextBox = 0;
    this.boxStep = 0;
    this.heart = { rate: 0, vol: 0, next: 0 };
    this.buzzOn = true;
    this.entity = null;
    this.musicOn = false;
    this.ending = null;
  }

  // -------------------------------------------------------------------------
  init() {
    if (this.ctx) { this.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = this.vol.master;
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -14; this.comp.ratio.value = 6; this.comp.attack.value = 0.003; this.comp.release.value = 0.25;
    this.master.connect(this.comp); this.comp.connect(ctx.destination);

    this.sfx = ctx.createGain(); this.sfx.gain.value = this.vol.sfx; this.sfx.connect(this.master);
    this.music = ctx.createGain(); this.music.gain.value = this.vol.music; this.music.connect(this.master);
    this.amb = ctx.createGain(); this.amb.gain.value = 1; this.amb.connect(this.music);

    // reverb
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this._impulse(2.8, 3.0);
    this.reverbOut = ctx.createGain(); this.reverbOut.gain.value = 0.6;
    this.reverb.connect(this.reverbOut); this.reverbOut.connect(this.sfx);

    // noise buffers
    this.white = this._noise('white', 3);
    this.brown = this._noise('brown', 4);
    this.pink = this._noise('pink', 4);

    this._buildAmbience();
    this.ready = true;
    this.resume();
  }
  resume() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); }
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }

  setVolumes(v) {
    Object.assign(this.vol, v);
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.vol.master, t, 0.05);
    this.sfx.gain.setTargetAtTime(this.vol.sfx, t, 0.05);
    this.music.gain.setTargetAtTime(this.vol.music, t, 0.05);
  }

  // helpers -----------------------------------------------------------------
  _impulse(seconds, decay) {
    const ctx = this.ctx, rate = ctx.sampleRate, len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }
  _noise(type, seconds) {
    const ctx = this.ctx, len = ctx.sampleRate * seconds;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    if (type === 'white') for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    else if (type === 'brown') {
      let last = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    } else {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
      }
    }
    return buf;
  }
  _src(buf, loop = false) {
    const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = loop;
    if (loop) s.loopStart = Math.random() * 0.5;
    return s;
  }
  _filter(type, f, q = 1) {
    const n = this.ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n;
  }
  _gain(v = 1) { const g = this.ctx.createGain(); g.gain.value = v; return g; }
  _setPos(p, pos) {
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; }
    else p.setPosition(pos.x, pos.y, pos.z);
  }
  _route(node, { pan = 0, wet = 0.25, vol = 1, pos = null, bus = 'sfx' } = {}) {
    const ctx = this.ctx;
    const g = this._gain(vol); node.connect(g);
    let out = g;
    if (pos) {
      const p = ctx.createPanner();
      p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 2.5; p.rolloffFactor = 1.3; p.maxDistance = 60;
      this._setPos(p, pos); out.connect(p); out = p;
    } else if (pan && ctx.createStereoPanner) {
      const sp = ctx.createStereoPanner(); sp.pan.value = pan; out.connect(sp); out = sp;
    }
    out.connect(this[bus]);
    if (wet > 0) { const w = this._gain(wet); out.connect(w); w.connect(this.reverb); }
    return g;
  }
  // oscillator tone with AD envelope
  _tone({ type = 'sine', f = 440, f2 = null, dur = 0.5, a = 0.005, vol = 0.3, detune = 0, filter = null, ...route }) {
    if (!this.ready) return null;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t + dur);
    const g = this._gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o.connect(g);
    if (filter) { const fl = this._filter(filter.type, filter.f, filter.q || 1); g.connect(fl); node = fl; }
    this._route(node, route);
    o.start(t); o.stop(t + dur + 0.05);
    return o;
  }
  _burst({ dur = 0.2, vol = 0.3, type = 'bandpass', f = 1000, f2 = null, q = 1, a = 0.002, buf = null, ...route }) {
    if (!this.ready) return null;
    const ctx = this.ctx, t = ctx.currentTime;
    const s = this._src(buf || this.white, true);
    const fl = this._filter(type, f, q); if (f2) fl.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    const g = this._gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); this._route(g, route);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
    return s;
  }

  // -------------------------------------------------------------------------
  // Continuous ambience
  // -------------------------------------------------------------------------
  _buildAmbience() {
    const ctx = this.ctx;
    // 1. room tone / ventilation
    const rt = this._src(this.brown, true), rtf = this._filter('lowpass', 220), rtg = this._gain(0.55);
    rt.connect(rtf); rtf.connect(rtg); rtg.connect(this.amb); rt.start();
    const air = this._src(this.pink, true), airf = this._filter('bandpass', 420, 0.7), airg = this._gain(0.05);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lfg = this._gain(220);
    lfo.connect(lfg); lfg.connect(airf.frequency); lfo.start();
    air.connect(airf); airf.connect(airg); airg.connect(this.amb); air.start();

    // 2. dissonant drone (tension)
    this.droneGain = this._gain(0.0);
    const df = this._filter('lowpass', 240, 2);
    const mk = (type, mul, det) => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = this.theme.drone * mul; o.detune.value = det;
      o.connect(df); o.start(); return o;
    };
    this.droneOsc = [mk('sawtooth', 1, 0), mk('sawtooth', 1.0595, 4), mk('triangle', 1.4142, -6), mk('sine', 0.5, 0)];
    const dl = ctx.createOscillator(); dl.frequency.value = 0.09; const dlg = this._gain(120);
    dl.connect(dlg); dlg.connect(df.frequency); dl.start();
    df.connect(this.droneGain); this.droneGain.connect(this.amb);

    // 3. tinnitus-like shimmer
    this.shimGain = this._gain(0);
    [1760, 1796].forEach((fr) => { const o = ctx.createOscillator(); o.frequency.value = fr; o.connect(this.shimGain); o.start(); });
    this.shimGain.connect(this.amb);

    // 4. fluorescent buzz
    this.buzzGain = this._gain(0.0);
    const bz = ctx.createOscillator(); bz.type = 'sawtooth'; bz.frequency.value = 100;
    const bz2 = ctx.createOscillator(); bz2.type = 'square'; bz2.frequency.value = 200.6;
    const bf = this._filter('bandpass', 1200, 4);
    bz.connect(bf); bz2.connect(bf); bf.connect(this.buzzGain); this.buzzGain.connect(this.amb); bz.start(); bz2.start();
    this.buzzBase = 0.018;

    // 5. heartbeat bus
    this.heartBus = this._gain(1); this.heartBus.connect(this.sfx);
  }

  setTheme(theme) {
    this.theme = theme || this.theme;
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.droneOsc.forEach((o, i) => o.frequency.setTargetAtTime(this.theme.drone * [1, 1.0595, 1.4142, 0.5][i], t, 0.5));
    this.buzzGain.gain.setTargetAtTime(this.buzzOn ? this.buzzBase : 0, t, 0.3);
  }
  setBuzz(on) { this.buzzOn = on; if (this.ready) this.buzzGain.gain.setTargetAtTime(on ? this.buzzBase : 0, this.ctx.currentTime, 0.2); }

  // tension 0..1 drives drone + shimmer
  setTension(t) {
    this.tension = t;
    if (!this.ready) return;
    const now = this.ctx.currentTime;
    this.droneGain.gain.setTargetAtTime(0.03 + t * 0.2, now, 0.6);
    this.shimGain.gain.setTargetAtTime(Math.max(0, t - 0.55) * 0.012, now, 0.6);
  }
  setMuffled(on) { // inside moving elevator etc.
    if (!this.ready) return;
    this.amb.gain.setTargetAtTime(on ? 0.6 : 1, this.ctx.currentTime, 0.3);
  }

  // listener ---------------------------------------------------------------
  setListener(p, fwd) {
    if (!this.ready) return;
    const l = this.ctx.listener;
    if (l.positionX) {
      l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z;
      l.forwardX.value = fwd.x; l.forwardY.value = fwd.y; l.forwardZ.value = fwd.z;
      l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
    } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(fwd.x, fwd.y, fwd.z, 0, 1, 0); }
  }

  // -------------------------------------------------------------------------
  // Per-frame update: random scares, music box, heartbeat, entity sound
  // -------------------------------------------------------------------------
  update(dt, st) {
    if (!this.ready || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const T = this.tension;

    // random horror one-shots
    if (st.playing && now > this.nextEvent) {
      this.nextEvent = now + rand(5, 13) * (1.25 - T * 0.7);
      this.randomScare(st.playerPos, st.inElevator);
    }
    // music box
    if (st.playing && this.musicOn && now > this.nextBox) {
      const scale = [659.25, 783.99, 987.77, 880, 739.99, 622.25, 587.33, 523.25];
      const seq = [0, 2, 1, 3, 0, 4, 2, 5, 1, 6, 3, 7];
      const f = scale[seq[this.boxStep++ % seq.length]] * (this.boxStep % 7 === 0 ? 0.5 : 1);
      this.musicBox(f, 0.05 + T * 0.04, rand(-0.5, 0.5));
      this.nextBox = now + rand(0.55, 1.6) * (this.boxStep % 5 === 0 ? 3 : 1);
      if (Math.random() < 0.04) this.nextBox = now + rand(10, 25); // long silence
    }
    // heartbeat
    this._heart(now, dt);
    // entity growl
    if (this.entity) {
      const e = this.entity;
      if (st.entityPos) {
        this._setPos(e.panner, st.entityPos);
        const d = st.entityDist;
        e.gain.gain.setTargetAtTime(st.entityFrozen ? 0.3 : 0.9, now, 0.2);
        e.hiss.gain.setTargetAtTime(Math.max(0, 1 - d / 14) * 0.5, now, 0.2);
        e.filter.frequency.setTargetAtTime(160 + Math.max(0, 1 - d / 20) * 260, now, 0.3);
      }
    }
  }

  setHeartbeat(rate, vol) { this.heart.rate = rate; this.heart.vol = vol; }
  _heart(now) {
    if (this.heart.rate <= 0 || this.heart.vol <= 0.01) return;
    if (now < this.heart.next) return;
    const period = 60 / this.heart.rate;
    this.heart.next = now + period;
    const v = this.heart.vol;
    this._tone({ type: 'sine', f: 62, f2: 38, dur: 0.17, a: 0.004, vol: 0.9 * v, wet: 0.05, bus: 'sfx' });
    setTimeout(() => this._tone({ type: 'sine', f: 52, f2: 34, dur: 0.15, a: 0.004, vol: 0.6 * v, wet: 0.05 }), 150);
  }

  randomScare(playerPos, inElevator) {
    const r = Math.random();
    const around = (min, max) => {
      const a = Math.random() * Math.PI * 2, d = rand(min, max);
      return { x: playerPos.x + Math.cos(a) * d, y: 1.4, z: playerPos.z + Math.sin(a) * d };
    };
    const T = this.tension;
    if (r < 0.2) this.whisper(around(1.2, 3.5));
    else if (r < 0.36) this.knock(around(4, 9));
    else if (r < 0.5) this.creak(around(3, 10));
    else if (r < 0.6) this.drip(around(2, 7));
    else if (r < 0.7) this.metalClang(around(8, 16));
    else if (r < 0.78) this.distantWail(around(14, 24));
    else if (r < 0.86) this.footstepsBehind(playerPos);
    else if (r < 0.92) this.breath(around(0.6, 1.4));
    else if (r < 0.96) this.doorSlam(around(8, 16));
    else if (T > 0.3) this.staticBurst();
    else this.creak(around(3, 10));
    if (inElevator && Math.random() < 0.25) this.cableCreak();
  }

  // -------------------------------------------------------------------------
  // SFX
  // -------------------------------------------------------------------------
  uiClick() { this._tone({ type: 'square', f: 300, f2: 140, dur: 0.07, vol: 0.06, wet: 0.05 }); this._burst({ dur: 0.04, vol: 0.08, f: 3000, q: 1, wet: 0 }); }
  uiBack() { this._tone({ type: 'square', f: 200, f2: 90, dur: 0.09, vol: 0.06, wet: 0.05 }); }
  uiHover() { this._tone({ type: 'sine', f: 900, dur: 0.04, vol: 0.02, wet: 0 }); }
  buttonPress() {
    this._burst({ dur: 0.05, vol: 0.18, f: 2200, q: 2, wet: 0.05 });
    this._tone({ type: 'sine', f: 1180, dur: 0.12, vol: 0.07, wet: 0.2 });
  }

  footstep(surface = 'carpet', run = false) {
    const v = run ? 1.25 : 1, j = rand(0.85, 1.15);
    switch (surface) {
      case 'tile':
        this._burst({ dur: 0.07, vol: 0.24 * v, f: 2400 * j, q: 1.2, wet: 0.35 });
        this._tone({ type: 'sine', f: 140 * j, f2: 70, dur: 0.1, vol: 0.2 * v, wet: 0.2 });
        break;
      case 'metal':
        this._burst({ dur: 0.1, vol: 0.2 * v, f: 1700 * j, q: 5, wet: 0.35 });
        this._tone({ type: 'sine', f: 480 * j, dur: 0.18, vol: 0.05, wet: 0.3 });
        this._tone({ type: 'sine', f: 110 * j, f2: 60, dur: 0.1, vol: 0.18 * v, wet: 0.1 });
        break;
      case 'wood':
        this._burst({ dur: 0.09, vol: 0.2 * v, f: 700 * j, q: 2.5, wet: 0.25 });
        this._tone({ type: 'triangle', f: 150 * j, f2: 80, dur: 0.1, vol: 0.18 * v, wet: 0.15 });
        break;
      default:
        this._burst({ dur: 0.1, vol: 0.2 * v, type: 'lowpass', f: 500 * j, q: 0.7, wet: 0.12, buf: this.brown });
        this._tone({ type: 'sine', f: 90 * j, f2: 50, dur: 0.1, vol: 0.12 * v, wet: 0.05 });
    }
  }

  ding() {
    this._tone({ type: 'sine', f: 1046.5, dur: 1.8, vol: 0.22, a: 0.004, wet: 0.5 });
    this._tone({ type: 'sine', f: 2093, dur: 1.2, vol: 0.06, wet: 0.5 });
    setTimeout(() => this._tone({ type: 'sine', f: 784, dur: 2.2, vol: 0.2, a: 0.004, wet: 0.55 }), 330);
  }
  doorSlide(open = true, dur = 1.4) {
    this._burst({ dur, vol: 0.28, type: 'lowpass', f: open ? 180 : 600, f2: open ? 700 : 160, q: 1.4, buf: this.brown, a: 0.15, wet: 0.2 });
    this._burst({ dur: dur * 0.9, vol: 0.05, type: 'bandpass', f: 2400, f2: 1400, q: 3, a: 0.2, wet: 0.2 });
    setTimeout(() => {
      this._tone({ type: 'sine', f: 95, f2: 45, dur: 0.25, vol: 0.4, wet: 0.2 });
      this._burst({ dur: 0.08, vol: 0.25, f: 1500, q: 3, wet: 0.3 });
    }, dur * 1000 - 80);
  }
  rideStart(dur = 4) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(38, t); o.frequency.linearRampToValueAtTime(70, t + 1.2); o.frequency.setValueAtTime(70, t + dur - 1.2); o.frequency.linearRampToValueAtTime(30, t + dur);
    const f = this._filter('lowpass', 150, 3);
    const g = this._gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22, t + 0.6); g.gain.setValueAtTime(0.22, t + dur - 0.8); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(f); f.connect(g); this._route(g, { wet: 0.1 });
    o.start(t); o.stop(t + dur + 0.1);
    this._burst({ dur, vol: 0.22, type: 'lowpass', f: 160, q: 1, buf: this.brown, a: 0.6, wet: 0.1 });
    this._burst({ dur: dur * 0.9, vol: 0.035, type: 'bandpass', f: 1800, f2: 900, q: 6, a: 0.8, wet: 0.3 });
  }
  rideShake() {
    this._burst({ dur: 0.9, vol: 0.5, type: 'lowpass', f: 120, q: 1, buf: this.brown, a: 0.02, wet: 0.2 });
    this._tone({ type: 'sawtooth', f: 90, f2: 40, dur: 0.7, vol: 0.14, filter: { type: 'bandpass', f: 400, q: 4 }, wet: 0.4 });
  }
  cableCreak() {
    this._tone({ type: 'sawtooth', f: rand(180, 320), f2: rand(80, 150), dur: rand(1, 2), a: 0.3, vol: 0.05, filter: { type: 'bandpass', f: rand(500, 1100), q: 8 }, pan: rand(-0.4, 0.4), wet: 0.5 });
  }
  blackout() {
    this._tone({ type: 'sine', f: 400, f2: 40, dur: 1.0, vol: 0.2, wet: 0.2 });
    this._burst({ dur: 0.15, vol: 0.3, f: 800, q: 1, wet: 0.3 });
    this.setBuzz(false);
  }
  powerUp() { this.setBuzz(true); this._tone({ type: 'sine', f: 60, f2: 200, dur: 0.6, vol: 0.15, wet: 0.2 }); this._burst({ dur: 0.12, vol: 0.2, f: 2500, q: 2, wet: 0.2 }); }
  flicker() {
    if (!this.ready) return;
    this._burst({ dur: 0.06, vol: 0.1, f: 4000, q: 1, wet: 0 });
    if (this.buzzOn) {
      const g = this.buzzGain.gain, t = this.ctx.currentTime;
      g.cancelScheduledValues(t); g.setValueAtTime(this.buzzBase * 3, t); g.linearRampToValueAtTime(this.buzzBase * 0.2, t + 0.08); g.linearRampToValueAtTime(this.buzzBase, t + 0.2);
    }
  }
  flashlight(on) { this._burst({ dur: 0.04, vol: 0.14, f: on ? 3500 : 2200, q: 3, wet: 0 }); this._tone({ type: 'square', f: on ? 900 : 600, dur: 0.03, vol: 0.04, wet: 0 }); }

  report() {
    // camera shutter + blip
    this._burst({ dur: 0.05, vol: 0.35, f: 4500, q: 1, wet: 0.1 });
    setTimeout(() => this._burst({ dur: 0.06, vol: 0.3, f: 2500, q: 1.5, wet: 0.2 }), 65);
    this._tone({ type: 'sine', f: 1800, f2: 2600, dur: 0.12, vol: 0.05, wet: 0.3 });
  }
  success() {
    [329.63, 392, 493.88].forEach((f, i) => setTimeout(() => this._tone({ type: 'sine', f, dur: 2.4, a: 0.01, vol: 0.12, wet: 0.65 }), i * 110));
    setTimeout(() => this._tone({ type: 'triangle', f: 987.77, dur: 1.4, vol: 0.05, wet: 0.7 }), 380);
    this._tone({ type: 'square', f: 1320, dur: 0.1, vol: 0.04, wet: 0.2 });
  }
  strike() {
    this._tone({ type: 'sine', f: 70, f2: 28, dur: 1.2, vol: 0.7, wet: 0.3 });
    this._tone({ type: 'sawtooth', f: 440, dur: 0.8, vol: 0.07, wet: 0.5, filter: { type: 'lowpass', f: 1500 } });
    this._tone({ type: 'sawtooth', f: 466.16, dur: 0.8, vol: 0.07, wet: 0.5, filter: { type: 'lowpass', f: 1500 } });
    this._burst({ dur: 0.3, vol: 0.3, type: 'lowpass', f: 900, q: 1, wet: 0.4 });
    this.ringing(1.8);
  }
  ringing(dur = 2) { this._tone({ type: 'sine', f: 4100, dur, a: 0.05, vol: 0.025, wet: 0 }); }
  pickup() {
    [880, 1318.5, 1760].forEach((f, i) => setTimeout(() => this._tone({ type: 'sine', f, dur: 1.4, vol: 0.09, detune: (i - 1) * 8, wet: 0.7 }), i * 90));
  }
  levelComplete() {
    [261.63, 329.63, 392, 523.25].forEach((f, i) => setTimeout(() => this._tone({ type: 'sine', f, dur: 3, a: 0.05, vol: 0.12, wet: 0.7 }), i * 220));
  }
  levelFail() {
    this._tone({ type: 'sawtooth', f: 110, f2: 30, dur: 3, vol: 0.18, filter: { type: 'lowpass', f: 400 }, wet: 0.5 });
    this._tone({ type: 'sine', f: 55, f2: 20, dur: 3.5, vol: 0.5, wet: 0.3 });
  }

  jumpscare(power = 1) {
    if (!this.ready) return;
    this._burst({ dur: 0.9, vol: 0.85 * power, type: 'highpass', f: 400, f2: 3500, q: 0.5, wet: 0.2 });
    this._tone({ type: 'sawtooth', f: 700, f2: 2400, dur: 1.0, vol: 0.28 * power, detune: 0, wet: 0.25 });
    this._tone({ type: 'sawtooth', f: 760, f2: 2200, dur: 1.0, vol: 0.28 * power, detune: 35, wet: 0.25 });
    this._tone({ type: 'square', f: 180, f2: 60, dur: 0.9, vol: 0.18 * power, wet: 0.2 });
    this._tone({ type: 'sine', f: 55, f2: 25, dur: 1.6, vol: 1.0 * power, wet: 0.2 });
    setTimeout(() => this.ringing(3), 500);
  }
  stinger() { // entity spotted
    this._tone({ type: 'sawtooth', f: 260, f2: 520, dur: 0.6, vol: 0.12, filter: { type: 'bandpass', f: 800, q: 3 }, wet: 0.4 });
    this._tone({ type: 'sine', f: 60, f2: 30, dur: 0.8, vol: 0.45, wet: 0.2 });
    this._burst({ dur: 0.4, vol: 0.2, type: 'highpass', f: 1500, q: 1, wet: 0.3 });
  }
  anomalyPulse(pos, strength) {
    this._tone({ type: 'sine', f: 70, f2: 50, dur: 0.6, vol: 0.18 * strength, pos, wet: 0.2 });
    this._tone({ type: 'sine', f: 1210, dur: 1.2, a: 0.2, vol: 0.02 * strength, detune: 20, pos, wet: 0.5 });
    this._tone({ type: 'sine', f: 1250, dur: 1.2, a: 0.2, vol: 0.02 * strength, pos, wet: 0.5 });
  }

  whisper(pos) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime, dur = rand(1.3, 2.4);
    const s = this._src(this.white, true);
    const f1 = this._filter('bandpass', rand(500, 900), 7), f2 = this._filter('bandpass', rand(1700, 2600), 6);
    const mix = this._gain(0);
    // syllable-like amplitude modulation
    const steps = Math.floor(dur * rand(5, 8));
    mix.gain.setValueAtTime(0, t);
    for (let i = 0; i < steps; i++) {
      const tt = t + (i / steps) * dur;
      mix.gain.linearRampToValueAtTime(rand(0.12, 0.5), tt + 0.03);
      mix.gain.linearRampToValueAtTime(rand(0.0, 0.08), tt + (dur / steps) * 0.8);
    }
    mix.gain.linearRampToValueAtTime(0, t + dur);
    const a = this._gain(1), b = this._gain(0.7);
    s.connect(f1); s.connect(f2); f1.connect(a); f2.connect(b); a.connect(mix); b.connect(mix);
    this._route(mix, { pos, wet: 0.5, vol: 1.2 });
    s.start(t, Math.random()); s.stop(t + dur + 0.1);
  }
  breath(pos) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const s = this._src(this.pink, true), f = this._filter('bandpass', 700, 1.2), g = this._gain(0);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.35, t + 0.8); g.gain.linearRampToValueAtTime(0, t + 1.7);
    g.gain.linearRampToValueAtTime(0.28, t + 2.5); g.gain.linearRampToValueAtTime(0, t + 3.4);
    s.connect(f); f.connect(g); this._route(g, { pos, wet: 0.2 });
    s.start(t); s.stop(t + 3.6);
  }
  knock(pos) {
    const n = pick([3, 3, 4]);
    let t = 0;
    for (let i = 0; i < n; i++) {
      setTimeout(() => {
        this._tone({ type: 'sine', f: 150, f2: 70, dur: 0.14, vol: 0.5, pos, wet: 0.3 });
        this._burst({ dur: 0.05, vol: 0.4, type: 'lowpass', f: 1200, q: 1, pos, wet: 0.3 });
      }, t);
      t += rand(220, 520);
    }
  }
  creak(pos) {
    this._tone({ type: 'sawtooth', f: rand(70, 130), f2: rand(150, 300), dur: rand(1.1, 2.3), a: 0.4, vol: 0.09, filter: { type: 'bandpass', f: rand(300, 800), q: 10 }, pos, wet: 0.5 });
  }
  drip(pos) {
    this._tone({ type: 'sine', f: rand(1000, 1400), f2: 500, dur: 0.12, vol: 0.2, pos, wet: 0.7 });
    setTimeout(() => this._tone({ type: 'sine', f: rand(900, 1300), f2: 450, dur: 0.1, vol: 0.12, pos, wet: 0.8 }), 90);
  }
  metalClang(pos) {
    [523, 1169, 1873, 2713].forEach((f, i) => this._tone({ type: 'sine', f: f * rand(0.98, 1.02), dur: 1.6 - i * 0.25, vol: 0.12 / (i + 1), pos, wet: 0.7 }));
    this._burst({ dur: 0.05, vol: 0.4, f: 3000, q: 1, pos, wet: 0.5 });
  }
  distantWail(pos) {
    const f = rand(300, 460);
    this._tone({ type: 'sawtooth', f, f2: f * 0.6, dur: 3.2, a: 1.0, vol: 0.07, filter: { type: 'lowpass', f: 900, q: 3 }, pos, wet: 0.8 });
    this._tone({ type: 'sine', f: f * 2.01, f2: f * 1.3, dur: 3.2, a: 1.2, vol: 0.03, pos, wet: 0.8 });
  }
  doorSlam(pos) {
    this._burst({ dur: 0.5, vol: 0.7, type: 'lowpass', f: 700, f2: 90, q: 1, pos, wet: 0.6 });
    this._tone({ type: 'sine', f: 80, f2: 30, dur: 0.5, vol: 0.8, pos, wet: 0.5 });
  }
  footstepsBehind(playerPos) {
    const a = Math.random() * Math.PI * 2;
    let d = 7;
    const n = 6 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      setTimeout(() => {
        d -= 0.9;
        const pos = { x: playerPos.x + Math.cos(a) * d, y: 0.2, z: playerPos.z + Math.sin(a) * d };
        this._burst({ dur: 0.09, vol: 0.3, type: 'lowpass', f: 600, q: 1, pos, wet: 0.4, buf: this.brown });
        this._tone({ type: 'sine', f: 100, f2: 50, dur: 0.1, vol: 0.22, pos, wet: 0.2 });
      }, i * 430);
    }
  }
  staticBurst() { this._burst({ dur: 0.7, vol: 0.12, type: 'bandpass', f: 2800, f2: 1000, q: 0.8, wet: 0.2 }); }
  musicBox(f, vol = 0.06, pan = 0) {
    if (!this.ready) return;
    const wob = rand(-14, 14);
    this._tone({ type: 'sine', f, dur: 2.4, a: 0.003, vol, detune: wob, pan, wet: 0.8, bus: 'amb' });
    this._tone({ type: 'triangle', f: f * 3.0, dur: 0.5, a: 0.002, vol: vol * 0.25, detune: wob, pan, wet: 0.7, bus: 'amb' });
    this._tone({ type: 'sine', f: f * 2.0, dur: 1.2, a: 0.002, vol: vol * 0.3, detune: -wob, pan, wet: 0.7, bus: 'amb' });
  }
  setMusic(on) { this.musicOn = on; }

  // looping entity voice -------------------------------------------------------
  startEntity() {
    if (!this.ready || this.entity) return;
    const ctx = this.ctx;
    const gain = this._gain(0.0);
    const filter = this._filter('lowpass', 200, 4);
    const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 41;
    const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = 43.3;
    const trem = ctx.createOscillator(); trem.frequency.value = 6.5; const tg = this._gain(0.4);
    const tgg = this._gain(0.6); trem.connect(tg); tg.connect(tgg.gain);
    o1.connect(filter); o2.connect(filter); filter.connect(tgg); tgg.connect(gain);
    const hiss = this._gain(0);
    const ns = this._src(this.white, true), nf = this._filter('bandpass', 3200, 1.5);
    ns.connect(nf); nf.connect(hiss); hiss.connect(gain);
    const panner = ctx.createPanner(); panner.panningModel = 'HRTF'; panner.distanceModel = 'inverse'; panner.refDistance = 3; panner.rolloffFactor = 1.4; panner.maxDistance = 80;
    gain.connect(panner); panner.connect(this.sfx);
    const w = this._gain(0.25); panner.connect(w); w.connect(this.reverb);
    o1.start(); o2.start(); trem.start(); ns.start();
    this.entity = { gain, hiss, filter, panner, nodes: [o1, o2, trem, ns] };
  }
  stopEntity() {
    if (!this.entity) return;
    const e = this.entity; this.entity = null;
    e.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
    setTimeout(() => { e.nodes.forEach((n) => { try { n.stop(); } catch (er) { /* */ } }); e.gain.disconnect(); }, 800);
  }

  // ending pads -----------------------------------------------------------------
  endingMood(kind) {
    this.stopEnding();
    if (!this.ready) return;
    const ctx = this.ctx, g = this._gain(0), nodes = [];
    const chord = kind === 'light' ? [220, 277.18, 329.63, 440, 554.37] : kind === 'dark' ? [55, 58.27, 82.41, 110, 116.5] : [110, 130.81, 164.81, 196, 233.08];
    chord.forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = kind === 'light' ? 'sine' : 'sawtooth'; o.frequency.value = f; o.detune.value = (i - 2) * 5;
      const fl = this._filter('lowpass', kind === 'light' ? 1800 : 400, 1); o.connect(fl); fl.connect(g); o.start(); nodes.push(o);
    });
    g.gain.linearRampToValueAtTime(kind === 'light' ? 0.09 : 0.1, ctx.currentTime + 3);
    this._route(g, { wet: 0.7, bus: 'music' });
    this.ending = { g, nodes };
  }
  stopEnding() {
    if (!this.ending || !this.ready) return;
    const e = this.ending; this.ending = null;
    e.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4);
    setTimeout(() => e.nodes.forEach((n) => { try { n.stop(); } catch (er) { /* */ } }), 2000);
  }
}

export const audio = new AudioEngine();
