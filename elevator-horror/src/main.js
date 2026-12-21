import './style.css';
import { UI } from './ui.js';
import { Game } from './game.js';
import { audio } from './audio.js';
import * as store from './storage.js';

const ui = new UI();
const game = new Game(document.getElementById('game-host'), document.body, ui);
ui.attach(game);
const s = store.getSettings();
// volumes are applied once the audio context exists
const origInit = audio.init.bind(audio);
audio.init = function () { origInit(); audio.setVolumes({ master: s.master, sfx: s.sfx, music: s.music }); };

// tap-to-skip the level intro
document.getElementById('screens').addEventListener('click', (e) => {
  if (ui.cur === 'intro' && ui._introSkip) { const f = ui._introSkip; ui._introSkip = null; f(); }
});

// Android hardware back button / app lifecycle (Capacitor)
(async () => {
  try {
    const { Capacitor } = await import('@capacitor/core');
    if (!Capacitor.isNativePlatform()) return;
    const { App } = await import('@capacitor/app');
    App.addListener('backButton', () => {
      if (game.state === 'play') game.togglePause();
      else if (ui.cur === 'pause') ui.act_resume();
      else if (ui.cur && ui.cur !== 'title' && ui.cur !== 'intro' && ui.cur !== 'ending' && ui.cur !== 'result' && ui.cur !== 'fail') ui.title();
    });
    App.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) { if (game.state === 'play') game.togglePause(true); audio.suspend(); }
      else if (game.state !== 'paused') audio.resume();
    });
  } catch (e) { /* running in a plain browser */ }
})();

ui.title();
window.__game = game; window.__ui = ui; // debugging helpers
