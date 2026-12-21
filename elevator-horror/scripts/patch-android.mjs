// Post-processes the generated Capacitor Android project:
//  - landscape orientation, fullscreen immersive mode, keep-screen-on, vibration permission
//  - game icon + splash resources from resources/android/res
// Safe to run repeatedly (idempotent).
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const androidDir = path.join(root, 'android');
if (!fs.existsSync(androidDir)) {
  console.error('android/ not found. Run: npx cap add android');
  process.exit(1);
}
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'capacitor.config.json'), 'utf8'));
const appId = cfg.appId;
const main = path.join(androidDir, 'app', 'src', 'main');

// 1. Manifest ---------------------------------------------------------------------
const manifestPath = path.join(main, 'AndroidManifest.xml');
let m = fs.readFileSync(manifestPath, 'utf8');
if (!m.includes('android:screenOrientation')) {
  m = m.replace(/<activity\b/, '<activity\n            android:screenOrientation="sensorLandscape"');
}
if (!m.includes('android:hardwareAccelerated')) {
  m = m.replace(/<application\b/, '<application\n        android:hardwareAccelerated="true"');
}
if (!m.includes('android.permission.VIBRATE')) {
  m = m.replace('</manifest>', '    <uses-permission android:name="android.permission.VIBRATE" />\n</manifest>');
}
fs.writeFileSync(manifestPath, m);

// 2. MainActivity -----------------------------------------------------------------
const javaDir = path.join(main, 'java', ...appId.split('.'));
fs.mkdirSync(javaDir, { recursive: true });
fs.writeFileSync(path.join(javaDir, 'MainActivity.java'), `package ${appId};

import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import androidx.activity.EdgeToEdge;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            getWindow().getAttributes().layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        hideSystemBars();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    private void hideSystemBars() {
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        c.hide(WindowInsetsCompat.Type.systemBars());
    }
}
`);

// 3. Resources (icons, splash) ------------------------------------------------------
function copyDir(src, dst) {
  if (!fs.existsSync(src)) return 0;
  let n = 0;
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) { fs.mkdirSync(d, { recursive: true }); n += copyDir(s, d); }
    else { fs.copyFileSync(s, d); n++; }
  }
  return n;
}
const copied = copyDir(path.join(root, 'resources', 'android', 'res'), path.join(main, 'res'));
const bg = path.join(main, 'res', 'values', 'ic_launcher_background.xml');
if (fs.existsSync(bg)) fs.writeFileSync(bg, '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0D0505</color>\n</resources>\n');

console.log(`Android project patched (${copied} resource files, landscape + immersive).`);
