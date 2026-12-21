# THE ELEVATOR — first-person anomaly horror

You are the night inspector of **Unit 13**, an elevator that stops at strange versions of buildings.
Step out, explore the facility, **spot what is wrong**, report it with your camera, ride on — and don't let
the thing that stalks the halls catch you. Built with **Three.js + WebAudio** and wrapped with **Capacitor**
so GitHub Actions can produce an **Android APK** for you.

## Features
* **5 maps / 15 levels** (3 per map): Hollow Grand Hotel · St. Mercy Hospital · Vertex Tower (office) · Maple Court Apartments · Site-9 Research Lab. Choose any map from the menu; levels inside a map unlock in order.
* **4 difficulties** — Rookie, Inspector, Night Shift, Nightmare (sanity, anomaly frequency, subtlety, stalker speed/delay, audio hints, score multiplier).
* **Real buildings, real elevator** — procedurally generated floors (rings, crosses, double-corridors, rooms, doors, plates, paintings, clocks, windows, furniture per theme) with a fully modelled elevator car (mirror, handrails, panel, floor display, sliding doors, inspection certificate, ceiling hatch).
* **~30 anomalies** in 3 tiers (blatant → subtle): shadow figures, moving mannequin, blood writing, watching/grinning portraits, backwards clock, wrong room numbers, face in the wall/window, dangling lights, wrong EXIT signs, ajar doors… plus **elevator-only anomalies** (figure behind you, mirror, hatch, corrupted button panel, wrong floor display, forged certificate, red emergency lights).
* **The Stalker** — only moves when you are *not* looking at it. The elevator is a safe zone.
* **Sound design (100 % procedural, zero audio files)** — dissonant drone, 3D spatial whispers/knocks/creaks/wails/footsteps behind you, music box, fluorescent buzz, heartbeat, elevator motor/cables/ding/doors, jump-scare, tinnitus. Tension rises with danger.
* **6 endings** (Dawn – true, Daylight – good, The Loop – neutral, Replacement – bad, The Operator – dark, Ascension – secret) driven by your choices, mistakes, times caught and the **5 hidden mementos**.
* **Leaderboard** with an **editable nickname** (tap EDIT anywhere). Local board vs. built-in rivals by default; optional online backend (see below).
* **Mobile-first controls** — floating left-thumb joystick (push far to run), right-side look-drag, big REPORT button, torch, INSPECT, DEPART; adjustable sensitivity/joystick/vibration. Keyboard + mouse also supported on desktop.

## Run on desktop / phone browser
```bash
npm install
npm run dev        # http://localhost:5173  (also reachable from your phone on the same Wi-Fi)
npm run build      # production build in dist/
```
Desktop keys: **WASD** move · **Shift** run · **mouse** look (click to capture) · **Space / R / click** report · **F** torch · **E** inspect · **Q** depart · **Esc** pause.

## Build the Android APK with GitHub (no Android Studio needed)
1. Create a GitHub repository and push this folder to the `main` branch.
2. Open the **Actions** tab → **Build Android APK** (it also runs on every push).
3. When the run finishes, download the **TheElevator-apk** artifact → unzip → install `TheElevator-debug.apk` on your phone (allow "install unknown apps").
4. Tag a release (`git tag v1.0 && git push --tags`) to have the APK attached to a GitHub Release automatically.

The workflow creates the native project with `npx cap add android`, applies `scripts/patch-android.mjs`
(landscape, fullscreen, keep-screen-on, vibration, icon + splash) and builds with Gradle (Node 24, JDK 21).

**Signed release APK (optional, for Play Store / sharing):** add repository secrets
`ANDROID_KEYSTORE_BASE64` (base64 of your `.jks`), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`
and the workflow will also output `TheElevator-release.apk`.

### Build locally instead
Requirements: Node 24+, JDK 21, Android SDK.
```bash
npm install
npm run android:add     # once: creates android/ and patches it
npm run android:apk     # builds android/app/build/outputs/apk/debug/app-debug.apk
npm run android:open    # or open in Android Studio
```

## Online leaderboard (optional)
Set the repository **variable** `LEADERBOARD_URL` (Settings → Secrets and variables → Actions → Variables) or `VITE_LEADERBOARD_URL` in a local `.env`.
The game then calls your endpoint:
* `GET  {url}?difficulty=normal` → `[{ "id": "...", "name": "MARA_K", "score": 12345, "levels": 9 }, ...]`
* `POST {url}` with JSON `{ id, name, difficulty, score, levels }` (upsert by `id`; renaming updates the same row).

Any small serverless function (Cloudflare Worker, Firebase, Supabase edge function…) works. Without it, the leaderboard stays local.

## Project layout
```
src/data.js        difficulties, maps, levels, story, endings
src/world.js       procedural floor generator, collision, slots, lighting rig
src/props.js       furniture / props / figure builders
src/elevator.js    the elevator car
src/anomalies.js   anomaly catalogue + picker
src/entity.js      the stalker AI
src/game.js        level flow, reporting, sanity, scoring, render loop
src/audio.js       procedural sound engine
src/ui.js          menus, HUD, leaderboard, endings
src/controls.js    touch / keyboard / mouse input
scripts/           Android patching + icon generation (python3 + Pillow)
resources/android  generated icon & splash resources
.github/workflows  APK build
```
Tweak difficulty numbers in `src/data.js`, add anomalies in `src/anomalies.js` (each is a small `apply()` function), add maps by appending to `MAPS`.
