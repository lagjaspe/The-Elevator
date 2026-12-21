// Save data, profile and leaderboard (local + optional online backend)
import { DIFF_ORDER, LEVELS } from './data.js';

const KEY = 'the_elevator_save_v1';

function uid() {
  return 'p' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}
function randomName() {
  const a = ['PALE', 'LOST', 'QUIET', 'NIGHT', 'GRIM', 'DEAD', 'LAST', 'COLD'];
  return a[Math.floor(Math.random() * a.length)] + '_INSPECTOR_' + Math.floor(10 + Math.random() * 90);
}

function defaults() {
  const progress = {};
  DIFF_ORDER.forEach((d) => (progress[d] = {}));
  return {
    profile: { id: uid(), name: randomName() },
    settings: {
      master: 0.9, sfx: 1, music: 0.8, sens: 1, invertY: false,
      vibration: true, joy: 1, quality: 'auto', captions: true,
    },
    progress, // progress[diff][levelNo] = {stars, score, strikes, caught, time}
    mementos: {}, // mapId -> true
    endings: {},
    lastDifficulty: 'normal',
    lastMap: 0,
    seenHelp: false,
  };
}

let data = null;
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw);
      const def = defaults();
      data = { ...def, ...d, profile: { ...def.profile, ...d.profile }, settings: { ...def.settings, ...d.settings } };
      DIFF_ORDER.forEach((k) => { if (!data.progress[k]) data.progress[k] = {}; });
      return;
    }
  } catch (e) { /* ignore */ }
  data = defaults();
}
load();

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
}
export const getData = () => data;
export const getSettings = () => data.settings;
export const getProfile = () => data.profile;

export function setNickname(name) {
  const clean = String(name || '').replace(/[^\w \-.]/g, '').trim().slice(0, 14).toUpperCase();
  if (clean.length < 2) return false;
  data.profile.name = clean;
  save();
  pushOnlineAll();
  return true;
}

// Progress -------------------------------------------------------------------
export function levelRec(diff, n) { return data.progress[diff][n] || null; }
export function isLevelUnlocked(diff, n) {
  const lv = LEVELS[n - 1];
  return lv.idx === 0 || !!levelRec(diff, n - 1);
}
export function mapStars(diff, mapIndex) {
  let s = 0, done = 0;
  for (let i = 0; i < 3; i++) {
    const r = levelRec(diff, mapIndex * 3 + i + 1);
    if (r) { s += r.stars; done++; }
  }
  return { stars: s, done };
}
export function levelsDone(diff) {
  return Object.keys(data.progress[diff]).length;
}
export function campaignComplete(diff) { return levelsDone(diff) >= 15; }

export function saveLevelResult(diff, n, res) {
  const old = data.progress[diff][n];
  const rec = old
    ? {
        stars: Math.max(old.stars, res.stars),
        score: Math.max(old.score, res.score),
        strikes: Math.min(old.strikes, res.strikes),
        caught: Math.min(old.caught, res.caught),
        time: Math.min(old.time, res.time),
      }
    : { stars: res.stars, score: res.score, strikes: res.strikes, caught: res.caught, time: res.time };
  data.progress[diff][n] = rec;
  data.lastDifficulty = diff;
  save();
  return { rec, improved: !old || res.score > old.score };
}
export function totals(diff) {
  let score = 0, strikes = 0, caught = 0, levels = 0;
  Object.values(data.progress[diff]).forEach((r) => {
    score += r.score; strikes += r.strikes; caught += r.caught; levels++;
  });
  return { score, strikes, caught, levels };
}
export function mementoCount() { return Object.keys(data.mementos).length; }
export function addMemento(mapId) { data.mementos[mapId] = true; save(); }
export function hasMemento(mapId) { return !!data.mementos[mapId]; }
export function unlockEnding(id) { data.endings[id] = true; save(); }

export function resetAll() {
  const keep = data.profile;
  const keepSet = data.settings;
  data = defaults();
  data.profile = keep;
  data.settings = keepSet;
  save();
}

// Leaderboard -----------------------------------------------------------------
const RIVALS = [
  ['MARA_K', 1.0], ['DEADBOLT', 0.9], ['NIGHTSHIFT_J', 0.82], ['LOBBY_GHOST', 0.74], ['ELIAS_13', 0.66],
  ['SIXTH_FLOOR', 0.58], ['PALE_RIDER', 0.5], ['QUIET_ONE', 0.42], ['MR_DING', 0.34], ['LOST_KEYS', 0.26],
  ['TRIAGE_TOM', 0.19], ['NEW_HIRE', 0.12],
];
const RIVAL_BASE = { easy: 36000, normal: 54000, hard: 76000, nightmare: 108000 };

function rivalEntries(diff) {
  return RIVALS.map(([name, k], i) => ({
    id: 'rival' + i, name, score: Math.round((RIVAL_BASE[diff] * k) / 50) * 50,
    levels: Math.max(3, Math.round(15 * Math.min(1, k + 0.15))), rival: true,
  }));
}

const ONLINE_URL = (import.meta.env && import.meta.env.VITE_LEADERBOARD_URL) || '';
const onlineCache = {};

export function onlineEnabled() { return !!ONLINE_URL; }

export async function fetchOnline(diff) {
  if (!ONLINE_URL) return null;
  try {
    const r = await fetch(`${ONLINE_URL}?difficulty=${encodeURIComponent(diff)}`);
    if (!r.ok) throw new Error('bad');
    const arr = await r.json();
    onlineCache[diff] = arr;
    return arr;
  } catch (e) { return onlineCache[diff] || null; }
}
export function pushOnline(diff) {
  if (!ONLINE_URL) return;
  const t = totals(diff);
  if (!t.levels) return;
  try {
    fetch(ONLINE_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: data.profile.id, name: data.profile.name, difficulty: diff, score: t.score, levels: t.levels }),
    }).catch(() => {});
  } catch (e) { /* ignore */ }
}
function pushOnlineAll() { DIFF_ORDER.forEach(pushOnline); }

// Returns sorted rows. The player row always reflects the CURRENT nickname.
export async function getLeaderboard(diff) {
  const t = totals(diff);
  let rows = [];
  const online = await fetchOnline(diff);
  if (online && online.length) {
    rows = online.filter((r) => r.id !== data.profile.id).map((r) => ({ ...r, online: true }));
  } else {
    rows = rivalEntries(diff);
  }
  if (t.levels > 0) rows.push({ id: data.profile.id, name: data.profile.name, score: t.score, levels: t.levels, me: true });
  rows.sort((a, b) => b.score - a.score);
  rows = rows.map((r, i) => ({ ...r, rank: i + 1 }));
  const me = rows.find((r) => r.me) || null;
  return { rows: rows.slice(0, 25), me, online: !!(online && online.length) };
}
