// DOM user interface: HUD API + all menus
import { DIFFICULTIES, DIFF_ORDER, MAPS, LEVELS, ENDINGS, ENDING_ORDER, TIPS, FINAL_LEVEL } from './data.js';
import * as store from './storage.js';
import { audio } from './audio.js';
import { jumpscareCanvas } from './textures.js';

const $ = (s, r = document) => r.querySelector(s);
const stars = (n) => '\u2605'.repeat(n) + '\u2606'.repeat(3 - n);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export class UI {
  constructor() {
    this.game = null;
    this.screens = $('#screens');
    this.diff = store.getData().lastDifficulty || 'normal';
    this.mapIdx = Math.min(4, store.getData().lastMap || 0);
    this.cur = null; this.lastPlay = null;
    const sc = $('#fx-scare'); sc.getContext('2d').drawImage(jumpscareCanvas(), 0, 0);
    this.scare = sc;
    this.screens.addEventListener('click', (e) => this.onClick(e));
    document.addEventListener('click', (e) => { if (e.target.closest('.btn,.chip,.card,.lvl,.choice,.tog')) audio.init(); }, true);
  }
  attach(game) { this.game = game; }

  // ------------------------------------------------------------------ HUD API
  showHud(v) { $('#hud').classList.toggle('hidden', !v); }
  toast(msg, kind = 'info', ms = 2600) {
    const el = document.createElement('div'); el.className = 'toast ' + kind; el.textContent = msg; $('#toasts').appendChild(el);
    while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
    setTimeout(() => el.remove(), ms);
  }
  subtitle(t, ms = 2500) { const e = $('#subtitle'); e.textContent = t; clearTimeout(this._st); this._st = setTimeout(() => (e.textContent = ''), ms); }
  setSanity(left, max, hit) {
    const e = $('#hud-sanity'); let h = '';
    for (let i = 0; i < max; i++) h += i < left ? '\u25C9' : '<span class="lost">\u25C9</span>';
    e.innerHTML = h; if (hit) { e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit'); }
  }
  setScoreHint() {}
  setFloor(label, prog, short) { $('#hud-floor').textContent = `${short} · ${label}`; $('#hud-prog').textContent = `Floor ${prog}`; }
  setLight(on) { $('#btn-light').classList.toggle('off', !on); }
  showDepart(v) { $('#btn-depart').classList.toggle('hidden', !v); }
  showUse(label) { const b = $('#btn-use'); b.classList.toggle('hidden', !label); if (label) b.textContent = label; }
  setVignette(v) { $('#fx-vignette').style.opacity = String(0.35 + v * 0.65); }
  fade(op, ms) { const f = $('#fx-fade'); f.style.transition = `opacity ${ms}ms`; f.style.opacity = String(op); }
  flashScreen(color, ms) {
    const f = $('#fx-flash'); f.style.background = color; f.style.transition = 'none'; f.style.opacity = '0.75';
    void f.offsetWidth; f.style.transition = `opacity ${ms}ms`; f.style.opacity = '0';
  }
  jumpscare() { this.scare.classList.add('on'); this.flashScreen('#fff', 150); setTimeout(() => this.scare.classList.remove('on'), 1400); }
  showPause(v) { if (v) this.pause(); else this.clear(); }

  // ------------------------------------------------------------------ screen helpers
  clear() { this.screens.innerHTML = ''; this.cur = null; }
  show(name, html, cls = '') {
    this.screens.innerHTML = `<div class="screen ${cls}" data-screen="${name}">${html}</div>`;
    this.cur = name;
  }
  modal(name, html) { // adds on top without clearing
    const d = document.createElement('div'); d.className = 'screen modal'; d.dataset.screen = name; d.style.zIndex = 40; d.innerHTML = html; this.screens.appendChild(d); return d;
  }
  closeModal(name) { const m = this.screens.querySelector(`[data-screen="${name}"]`); if (m) m.remove(); }

  onClick(e) {
    const t = e.target.closest('[data-act]'); if (!t) return;
    const act = t.dataset.act, v = t.dataset.v;
    if (act !== 'noop') audio.uiClick();
    const f = this['act_' + act]; if (f) f.call(this, v, t, e);
  }

  // ------------------------------------------------------------------ TITLE
  title() {
    audio.stopEnding();
    this.fade(1, 0); this.showHud(false);
    const p = store.getProfile(), done = store.levelsDone(this.diff);
    this.show('title', `
      <div class="title-doors"><i></i><i></i><b></b></div>
      <div class="title-wrap">
        <div class="title-l"><div class="sub">a first-person anomaly horror</div>
          <h1 class="flick">THE<br>ELEVATOR</h1>
          <div class="sub" style="margin-top:8px">unit 13 is waiting</div></div>
        <div class="title-r">
          <button class="btn primary" data-act="play">PLAY</button>
          <button class="btn" data-act="board">LEADERBOARD</button>
          <button class="btn" data-act="extras">ENDINGS &amp; JOURNAL</button>
          <button class="btn" data-act="settings">SETTINGS</button>
          <button class="btn" data-act="help">HOW TO PLAY</button>
          <div class="hint" style="margin-top:8px;text-align:center">Inspector: <b style="color:var(--acc)">${esc(p.name)}</b><span class="edit" data-act="nick">EDIT</span><br>${done}/15 levels · ${DIFFICULTIES[this.diff].name}</div>
        </div></div>`, 'title');
    if (!store.getData().seenHelp) { store.getData().seenHelp = true; store.save(); }
  }
  act_play() { this.playMenu(); }
  act_back() { this.title(); }
  act_nick() { this.nickModal(); }

  nickModal(after) {
    const m = this.modal('nick', `<div class="box"><h2>INSPECTOR NAME</h2><p class="hint">2–14 letters, numbers, _ - .  Your leaderboard entries follow your name.</p>
      <input id="nick-in" type="text" maxlength="14" value="${esc(store.getProfile().name)}" autocapitalize="characters" spellcheck="false" style="width:100%;text-align:center;letter-spacing:.2em;margin:10px 0">
      <div class="row"><button class="btn small primary" data-act="nick-save">SAVE</button><button class="btn small" data-act="nick-cancel">CANCEL</button></div><p class="hint" id="nick-err"></p></div>`);
    this._nickAfter = after; setTimeout(() => $('#nick-in', m) && $('#nick-in', m).select(), 50);
  }
  'act_nick-save'() {
    const v = $('#nick-in').value;
    if (!store.setNickname(v)) { $('#nick-err').textContent = 'Name too short.'; return; }
    this.closeModal('nick'); if (this._nickAfter) this._nickAfter(); else if (this.cur === 'title') this.title(); else if (this.cur === 'settings') this.settings();
  }
  'act_nick-cancel'() { this.closeModal('nick'); }

  // ------------------------------------------------------------------ PLAY MENU
  playMenu() {
    const d = this.diff, df = DIFFICULTIES[d];
    const chips = DIFF_ORDER.map((k) => `<button class="chip ${k === d ? 'on' : ''}" data-act="diff" data-v="${k}">${DIFFICULTIES[k].name}</button>`).join('');
    const cards = MAPS.map((m, i) => {
      const ms = store.mapStars(d, i);
      return `<button class="card ${i === this.mapIdx ? 'on' : ''}" data-act="map" data-v="${i}" style="background:${m.gradient}">
        <span class="st">${'\u2605'.repeat(ms.stars)}${'\u2606'.repeat(9 - ms.stars)}</span>
        ${store.hasMemento(m.id) ? '<span class="st" style="top:26px;color:#9fe">\u25C6 memento</span>' : ''}
        <b style="color:${m.accent}">${i + 1}. ${m.name}</b><small>${m.tagline}</small></button>`;
    }).join('');
    const map = MAPS[this.mapIdx];
    const lv = [0, 1, 2].map((k) => {
      const n = this.mapIdx * 3 + k + 1, rec = store.levelRec(d, n), un = store.isLevelUnlocked(d, n);
      return `<button class="lvl ${un ? '' : 'lock'}" data-act="level" data-v="${n}"><b>${un ? n : '\uD83D\uDD12'}</b><span class="stars">${rec ? stars(rec.stars) : '\u2606\u2606\u2606'}</span><small>${LEVELS[n - 1].name}<br>${LEVELS[n - 1].floors} floors${rec ? ' · ' + rec.score : ''}</small></button>`;
    }).join('');
    this.show('play', `
      <div class="top-bar"><button class="btn small" data-act="back">\u25C0 BACK</button><span class="sub">select map</span><span></span></div>
      <div class="chips" style="margin-top:36px">${chips}</div><div class="hint">${df.blurb} · score ×${df.mult}</div>
      <div class="cards">${cards}</div>
      <h2 style="margin-top:2px;font-size:18px;color:${map.accent}">${map.name}</h2>
      <p class="hint" style="margin:0 0 4px">${map.intro}</p>
      <div class="levels">${lv}</div>`, 'solid');
    const on = this.screens.querySelector('.card.on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
  act_diff(v) { this.diff = v; store.getData().lastDifficulty = v; store.save(); this.playMenu(); }
  act_map(v) { this.mapIdx = +v; store.getData().lastMap = this.mapIdx; store.save(); this.playMenu(); }
  act_level(v) { const n = +v; if (store.isLevelUnlocked(this.diff, n)) this.startFlow(this.diff, n); }

  // ------------------------------------------------------------------ LEVEL START
  startFlow(diff, n) {
    audio.init(); audio.stopEnding();
    this.lastPlay = { diff, n };
    const lv = LEVELS[n - 1], map = lv.map, tip = TIPS[(n * 3 + Math.floor(Math.random() * 4)) % TIPS.length];
    const memHint = lv.hasMemento && !store.hasMemento(map.id) ? '<p class="hint" style="color:#9fe">Something precious lies hidden on the second floor…</p>' : '';
    this.fade(1, 0);
    this.show('intro', `<div class="sub">${map.name} · level ${n}</div><h1 style="font-size:clamp(26px,6vw,52px)" class="flick">${lv.name.toUpperCase()}</h1>
      <p style="margin-top:16px">${map.intro}</p><p class="hint">${lv.floors} floors · ${DIFFICULTIES[diff].name}</p>${memHint}<p class="hint" style="margin-top:20px">TIP: ${tip}</p>`, 'solid');
    audio.setTheme(map.theme); audio.setTension(0.3);
    clearTimeout(this._introT);
    this._introT = setTimeout(() => { this.clear(); this.game.startLevel(diff, n); }, 3800);
    this._introSkip = () => { clearTimeout(this._introT); this.clear(); this.game.startLevel(diff, n); };
  }

  // ------------------------------------------------------------------ PAUSE
  pause() {
    const s = store.getSettings();
    this.show('pause', `<h2>PAUSED</h2>
      <div class="setrow"><span>Volume</span><input type="range" min="0" max="1" step="0.05" value="${s.master}" data-slider="master"></div>
      <div class="setrow"><span>Look sensitivity</span><input type="range" min="0.4" max="2.2" step="0.05" value="${s.sens}" data-slider="sens"></div>
      <button class="btn primary" data-act="resume" style="margin-top:18px">RESUME</button>
      <button class="btn" data-act="restart">RESTART LEVEL</button><button class="btn" data-act="quit">QUIT TO MENU</button>`);
    this.bindSliders();
  }
  act_resume() { this.clear(); this.game.togglePause(); }
  act_restart() { this.game.quit(); this.startFlow(this.lastPlay.diff, this.lastPlay.n); }
  act_quit() { this.game.quit(); this.playMenu(); }

  // ------------------------------------------------------------------ MEMENTO
  showMemento(m, done) {
    audio.setTension(0.1);
    this.modal('memento', `<div class="sub">memory recovered</div><h2 style="font-size:26px">\u25C6 ${esc(m.name)}</h2><p>${esc(m.text)}</p><button class="btn primary" data-act="memento-ok" style="margin-top:14px">CONTINUE</button>`);
    this._mementoDone = done;
  }
  'act_memento-ok'() { this.closeModal('memento'); const d = this._mementoDone; this._mementoDone = null; if (d) d(); }

  // ------------------------------------------------------------------ RESULT
  onComplete(res) {
    const { diff, n } = this.lastPlay, lv = LEVELS[n - 1];
    const was = store.campaignComplete(diff);
    const { rec, improved } = store.saveLevelResult(diff, n, res);
    store.pushOnline(diff);
    const now = store.campaignComplete(diff);
    const finale = now && (n === FINAL_LEVEL || !was);
    this._finale = finale;
    const next = n < 15 ? n + 1 : null;
    const outro = lv.idx === 2 ? `<p class="hint" style="font-style:italic;max-width:480px">${lv.map.outro}</p>` : '';
    this.fade(0.85, 600);
    this.show('result', `<div class="sub">${lv.map.name} · level ${n}</div><h2 style="font-size:30px">LEVEL COMPLETE</h2><div class="stars" style="font-size:36px">${stars(res.stars)}</div>
      <div class="kv"><span>Anomalies logged</span><b>${res.found}</b></div>
      <div class="kv"><span>Sanity lost</span><b>${res.strikes}</b></div>
      <div class="kv"><span>Times caught</span><b>${res.caught}</b></div>
      <div class="kv"><span>Time</span><b>${fmtTime(res.time)}</b></div>
      ${res.memento ? '<div class="kv"><span>Memento</span><b>+' + res.breakdown.memento + '</b></div>' : ''}
      <div class="kv"><span>SCORE</span><b style="font-size:20px">${res.score}</b></div>
      <div class="hint">${improved ? 'NEW BEST!' : 'Best: ' + rec.score}</div>${outro}
      <div style="margin-top:12px">
      ${finale ? '<button class="btn primary" data-act="finale">THE FINAL FLOOR \u25B6</button>' : next ? `<button class="btn primary" data-act="next" data-v="${next}">NEXT LEVEL \u25B6</button>` : ''}
      <button class="btn" data-act="retry">RETRY</button><button class="btn" data-act="leader-after">LEADERBOARD</button><button class="btn" data-act="menu">MENU</button></div>`);
  }
  onFail(reason, info) {
    const why = reason === 'caught' ? 'It caught you for the last time.' : reason === 'false' ? 'Too many false alarms. You stopped trusting your own eyes.' : 'You left something behind. The building never forgets.';
    this.show('fail', `<div class="sub">sanity depleted</div><h1 style="font-size:clamp(28px,7vw,56px);color:#a11" class="flick">YOU STAYED</h1><p>${why}</p>
      <p class="hint">Floor ${info.floor} · ${info.found} anomalies logged · caught ${info.caught}×</p>
      <button class="btn primary" data-act="retry">TRY AGAIN</button><button class="btn" data-act="menu">MENU</button>`, 'solid');
  }
  act_next(v) { this.startFlow(this.lastPlay.diff, +v); }
  act_retry() { this.game.quit(); this.startFlow(this.lastPlay.diff, this.lastPlay.n); }
  act_menu() { this.game.quit(); this.playMenu(); }
  'act_leader-after'() { this.board(this.lastPlay.diff, 'result'); }

  // ------------------------------------------------------------------ LEADERBOARD
  async board(diff = this.diff, from = 'title') {
    this.boardDiff = diff; this.boardFrom = from;
    const chips = DIFF_ORDER.map((k) => `<button class="chip ${k === diff ? 'on' : ''}" data-act="bdiff" data-v="${k}">${DIFFICULTIES[k].name}</button>`).join('');
    this.show('board', `<div class="top-bar"><button class="btn small" data-act="board-back">\u25C0 BACK</button><span class="sub">leaderboard</span><span></span></div>
      <div class="chips" style="margin-top:36px">${chips}</div><div class="scroll"><p class="hint">Loading…</p></div>`, 'solid');
    const { rows, me, online } = await store.getLeaderboard(diff);
    if (this.cur !== 'board' || this.boardDiff !== diff) return;
    const t = store.totals(diff);
    const body = rows.map((r) => `<tr class="${r.me ? 'me' : r.rival ? 'rival' : ''}"><td>${r.rank}</td><td>${esc(r.name)}${r.me ? '<span class="edit" data-act="nick-board">\u270E EDIT</span>' : ''}${r.rival ? ' <small style="color:#665">(rival)</small>' : ''}</td><td class="num">${r.levels}/15</td><td class="num">${r.score}</td></tr>`).join('');
    $('.scroll', this.screens).innerHTML = `<p class="hint">${online ? 'Online ranking' : 'Local ranking vs. built-in rivals'} · your total on ${DIFFICULTIES[diff].name}: <b style="color:var(--acc)">${t.score}</b> (${t.levels}/15 levels)${me ? ' · rank #' + me.rank : ''}</p>
      <table><tr><th>#</th><th>INSPECTOR</th><th class="num">LEVELS</th><th class="num">SCORE</th></tr>${body}</table>
      ${me ? '' : '<p class="hint">Finish a level to enter the board.</p>'}<p class="hint" style="margin-top:10px"><span class="edit" data-act="nick-board">\u270E CHANGE MY NICKNAME</span></p>`;
  }
  act_bdiff(v) { this.board(v, this.boardFrom); }
  'act_nick-board'() { this.nickModal(() => this.board(this.boardDiff, this.boardFrom)); }
  'act_board-back'() { this.boardFrom === 'result' ? this.title() : this.title(); }
  act_board() { this.board(this.diff, 'title'); }

  // ------------------------------------------------------------------ SETTINGS
  settings() {
    const s = store.getSettings(), tog = (k) => `<div class="tog ${s[k] ? 'on' : ''}" data-act="tog" data-v="${k}"></div>`;
    this.show('settings', `<div class="top-bar"><button class="btn small" data-act="back">\u25C0 BACK</button><span class="sub">settings</span><span></span></div>
      <div class="scroll" style="margin-top:40px;display:flex;flex-direction:column;align-items:center">
      <div class="setrow"><span>Nickname: <b style="color:var(--acc)">${esc(store.getProfile().name)}</b></span><span class="edit" data-act="nick">EDIT</span></div>
      <div class="setrow"><span>Master volume</span><input type="range" min="0" max="1" step="0.05" value="${s.master}" data-slider="master"></div>
      <div class="setrow"><span>Effects</span><input type="range" min="0" max="1" step="0.05" value="${s.sfx}" data-slider="sfx"></div>
      <div class="setrow"><span>Ambience / music</span><input type="range" min="0" max="1" step="0.05" value="${s.music}" data-slider="music"></div>
      <div class="setrow"><span>Look sensitivity</span><input type="range" min="0.4" max="2.2" step="0.05" value="${s.sens}" data-slider="sens"></div>
      <div class="setrow"><span>Joystick size</span><input type="range" min="0.7" max="1.6" step="0.05" value="${s.joy}" data-slider="joy"></div>
      <div class="setrow"><span>Invert look Y</span>${tog('invertY')}</div>
      <div class="setrow"><span>Vibration</span>${tog('vibration')}</div>
      <div class="setrow"><span>Graphics</span><select data-sel="quality">${['auto', 'low', 'medium', 'high'].map((q) => `<option ${s.quality === q ? 'selected' : ''}>${q}</option>`).join('')}</select></div>
      <button class="btn small" data-act="reset" style="margin-top:14px">RESET PROGRESS</button></div>`, 'solid');
    this.bindSliders();
    const sel = $('[data-sel="quality"]'); sel.onchange = () => { store.getSettings().quality = sel.value; store.save(); this.game.resize(); };
  }
  bindSliders() {
    this.screens.querySelectorAll('[data-slider]').forEach((el) => {
      el.addEventListener('input', () => {
        const k = el.dataset.slider, s = store.getSettings(); s[k] = parseFloat(el.value); store.save();
        audio.setVolumes({ master: s.master, sfx: s.sfx, music: s.music });
      });
    });
  }
  act_settings() { this.settings(); }
  act_tog(v, el) { const s = store.getSettings(); s[v] = !s[v]; store.save(); el.classList.toggle('on', s[v]); }
  act_reset() {
    this.modal('reset', `<div class="box"><h2>RESET PROGRESS?</h2><p>All levels, mementos, endings and scores will be erased.</p><div class="row"><button class="btn small primary" data-act="reset-yes">ERASE</button><button class="btn small" data-act="reset-no">CANCEL</button></div></div>`);
  }
  'act_reset-yes'() { store.resetAll(); this.closeModal('reset'); this.settings(); }
  'act_reset-no'() { this.closeModal('reset'); }

  // ------------------------------------------------------------------ ENDINGS & JOURNAL
  act_extras() {
    const d = store.getData();
    const ends = ENDING_ORDER.map((id) => {
      const e = ENDINGS[id], got = d.endings[id];
      return `<div class="ecard ${got ? '' : 'lock'}"><b style="color:${got ? e.color : '#777'}">${got ? e.title : '? ? ?'}</b><small>${got ? e.kind : 'LOCKED ENDING'}</small><small>${got ? e.slides[0] : 'Hint: ' + e.hint}</small></div>`;
    }).join('');
    const mem = MAPS.map((m) => {
      const got = store.hasMemento(m.id);
      return `<div class="ecard ${got ? '' : 'lock'}"><b style="color:${got ? m.accent : '#777'}">\u25C6 ${got ? m.memento.name : 'Unknown memory'}</b><small>${got ? m.memento.text : m.short + ' — level ' + (MAPS.indexOf(m) * 3 + 2) + ', second floor. Look in the rooms.'}</small></div>`;
    }).join('');
    this.show('extras', `<div class="top-bar"><button class="btn small" data-act="back">\u25C0 BACK</button><span class="sub">endings &amp; journal</span><span></span></div>
      <div class="scroll" style="margin-top:40px"><h2 style="font-size:16px">ENDINGS ${Object.keys(d.endings).length}/6</h2><div class="egrid">${ends}</div>
      <h2 style="font-size:16px;margin-top:18px">MEMENTOS ${store.mementoCount()}/5</h2><div class="egrid">${mem}</div></div>`, 'solid');
  }
  act_help() {
    this.show('help', `<div class="top-bar"><button class="btn small" data-act="back">\u25C0 BACK</button><span class="sub">how to play</span><span></span></div>
      <div class="scroll" style="margin-top:40px;text-align:left;line-height:1.6;font-size:14px">
      <p style="text-align:left"><b style="color:var(--acc)">GOAL</b> — You are the night inspector of Unit 13, an elevator that stops at strange versions of buildings. On every floor, find anything that is WRONG and report it. Then ride on.</p>
      <p style="text-align:left"><b style="color:var(--acc)">EXPLORE</b> — Step out of the elevator. Search the halls and the rooms. Anomalies can also be inside the elevator itself — turn around!</p>
      <p style="text-align:left"><b style="color:var(--acc)">REPORT</b> — Aim the centre dot at the anomaly and press the red camera button. A false report costs sanity.</p>
      <p style="text-align:left"><b style="color:var(--acc)">DEPART</b> — Return to the elevator and press ▼ DEPART. Leaving an anomaly unreported also costs sanity. No anomaly on the floor? Then just leave.</p>
      <p style="text-align:left"><b style="color:var(--acc)">THE STALKER</b> — If you linger, something will hunt you. It only moves when you are NOT looking at it. The elevator is safe.</p>
      <p style="text-align:left"><b style="color:var(--acc)">MEMENTOS</b> — On the second floor of each map's 2nd level, a glowing memory is hidden in a room. Find all five to reach the true ending.</p>
      <p style="text-align:left"><b style="color:var(--acc)">TOUCH</b> — Left thumb: move (push far to run). Right thumb: look. Buttons: camera = report, torch, INSPECT, DEPART.</p>
      <p style="text-align:left"><b style="color:var(--acc)">KEYBOARD</b> — WASD move · Shift run · Mouse look (click to capture) · Space/R/Click report · F torch · E inspect · Q depart · Esc pause.</p></div>`, 'solid');
  }

  // ------------------------------------------------------------------ FINALE & ENDINGS
  act_finale() {
    audio.endingMood('dark');
    this.show('finale', `<div class="sub">the final floor</div><h1 style="font-size:clamp(26px,6vw,50px)" class="flick">FLOOR 0</h1>
      <p>The elevator stops. The panel is dark except for one red button. In the wall opposite, a door of white light has appeared.</p>
      <p class="hint">Every memory, every mistake — all of it brought you here.</p>
      <div class="final-choice"><button class="choice light" data-act="ending" data-v="exit"><b>WALK INTO THE LIGHT</b><small>Leave the building.</small></button>
      <button class="choice red" data-act="ending" data-v="red"><b>PRESS THE RED BUTTON</b><small>Stay. Keep the doors closed.</small></button></div>`, 'solid');
    this.fade(1, 0);
  }
  act_ending(v) {
    const diff = this.lastPlay.diff, t = store.totals(diff), mem = store.mementoCount();
    const loopLimit = { easy: 30, normal: 22, hard: 13, nightmare: 999 }[diff];
    let id;
    if (v === 'red') id = mem >= 5 ? 'ascension' : 'operator';
    else if (t.caught >= 6) id = 'replacement';
    else if (t.strikes >= loopLimit) id = 'loop';
    else if (mem >= 5 && t.strikes <= 14) id = 'dawn';
    else id = 'daylight';
    store.unlockEnding(id);
    this.playEnding(id);
  }
  playEnding(id) {
    const e = ENDINGS[id]; let i = 0;
    audio.endingMood(id === 'dawn' || id === 'daylight' || id === 'ascension' ? 'light' : id === 'loop' ? 'mid' : 'dark');
    const render = () => {
      if (i < e.slides.length) {
        this.show('ending', `<div class="slide" style="color:${i === 0 ? e.color : ''}">${esc(e.slides[i])}</div><p class="hint" style="position:absolute;bottom:calc(24px + var(--padb))">tap to continue</p>`, 'solid');
        this.screens.firstChild.onclick = () => { i++; audio.uiClick(); render(); };
      } else {
        this.show('ending', `<div class="sub">${e.kind}</div><div class="big-title" style="color:${e.color};text-shadow:0 0 30px ${e.color}">${e.title}</div>
          <p class="hint">Ending unlocked · ${Object.keys(store.getData().endings).length}/6</p>
          <button class="btn primary" data-act="menu-end" style="margin-top:20px">MAIN MENU</button><button class="btn" data-act="extras">ENDINGS</button>`, 'solid');
      }
    };
    render();
  }
  'act_menu-end'() { audio.stopEnding(); this.game.quit(); this.title(); }
}
