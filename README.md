# STRAIT OF FIRE — DDG Survival

> *"Six guns. Eight missiles. One way out."*

A complete, playable, install-ready **3D offline Android naval survival shooter** built with **Three.js (WebGL)**, custom GLSL ocean & sky shaders, procedural Web Audio synthesis, and a hardware-accelerated native Android Java shell (`targetSdk 35`, `minSdk 26`).

## Features

- **Fictional Guided-Missile Destroyer (DDG)**: Continuously sailing through animated Gerstner waves with Kelvin wake foam, spinning radar arrays, comms radomes, night searchlights (soft volumetric fade shader), helipad, forward VLS hatch deck, 2 flanking friendly escort ships, and scrolling Strait of Hormuz mountain coastlines.
- **Six .50-Caliber Gun Turrets**: Control any surviving turret station (`M-1` through `M-6`) while friendly AI sailors operate the remaining five. Switch stations between campaign levels.
- **First-Person Turret Combat**: Press-and-hold firing, unlimited reserve ammo with mandatory reloads, animated linked brass ammunition belt, visible AI ammunition loader sailor, recoil, muzzle flash, glowing tracers, barrel overheating glow & steam cooldown, optics zoom, optional soft aiming assistance, hit markers, water splashes, and explosions.
- **Eight Non-Replenishing Defensive Missiles**: Strictly 8 VLS interceptor missiles for the entire campaign, reserved for automatic interception of incoming supersonic missile threats with dramatic launch glow, smoke trails, shockwave rings, and audio.
- **12 Fictional Enemy Units**: Pirate Skiff, Fast Attack Boat, Armored Gunboat, Ghost USV, Scout Drone, Combat UCAV, Kamikaze Drone, Strike Helicopter, Incoming Rocket, Supersonic Threat, Unknown Craft (UFO), and Command Frigate Boss.
- **Ship Health & Damage Control**: 10,000 HP base (upgradable to 15,000 HP), all 6 exact hull status tiers (`Fully operational` → `Ship lost`), animated Damage Control sailors patrolling with red extinguishers, escalating deck smoke & fires, and passive HP restoration.
- **15 Campaign Levels × Exactly 300 Seconds (5:00 each = 75 min total)**: Dawn, day, sunset, starry night with searchlights, dense fog, storm with rain & lightning, burning skies, damaged escorts (Levels 11–15), Boss Vessels (Levels 14–15), and the Escape from Hormuz finale. Hull damage and remaining missiles persist between levels.
- **4 Game Modes**: Campaign Mode, Endless Survival, Training Mode, Hardcore Mode.
- **9 Friendly Crew Roles & All 12 Voice Lines**: Contextual radio comms subtitle strip, radio squelch beeps, and speech synthesis.
- **10 Credit-Only Upgrades & 7 Achievements**: Zero real-money purchases, zero ads, zero tracking, zero account registration.
- **Mobile-First Landscape Controls**: Multitouch simultaneous aim (left drag) & fire (right large button), reload, zoom, pause, optional gyroscope aiming (native Android `SensorManager`), sensitivity slider, left/right control swap, button scale & opacity, `Low/Medium/High/Ultra` graphics, and `60 FPS / 30 FPS` cap.

## Installation Instructions (Android / Samsung Galaxy)

1. Download **`StraitOfFire-DDGSurvival-v1.0.apk`** from the GitHub Releases link.
2. Open the downloaded `.apk` file on your Android phone (Android 8.0 / API 26 or newer).
3. If prompted, allow **Install unknown apps** for your browser/Files app.
4. Tap **Install**, then launch **Strait of Fire** in landscape orientation.
5. Play 100% offline — the app requests only `VIBRATE` for haptic feedback.

## Project Structure

```
strait-of-fire/
├── web/                        # Standalone offline 3D WebGL game bundle
│   ├── index.html              # Menus, tactical HUD, radar, modals
│   ├── styles.css              # Responsive landscape safe-area CSS
│   ├── vendor/three.min.js     # Bundled offline Three.js r170
│   └── js/
│       ├── data.js             # 15×300s levels, 12 enemies, 10 upgrades, 7 achievements, 6 turrets, 12 voice lines
│       ├── storage.js          # localStorage + Android SharedPreferences save persistence
│       ├── shaders.js          # Custom GLSL ocean Gerstner waves & dynamic sky dome
│       ├── audio.js            # Procedural Web Audio synthesizer & voice comms
│       ├── models.js           # DDG destroyer, turrets, ammo belt, loader, DC sailors, escorts, coastlines, enemies
│       ├── engine.js           # Core 3D loop, physics, AI, VLS intercept, damage control, spawner
│       └── ui.js               # Touch/gyro/keyboard controls, HUD, radar, upgrades, stats, settings
├── android/                    # Native Android shell (Java + direct SDK build script)
│   ├── AndroidManifest.xml
│   ├── build.sh                # Builds, aligns, signs & verifies APK via aapt2/javac/d8/zipalign/apksigner
│   ├── gen_icons.py            # Generates crisp mipmap launcher icons
│   └── src/com/straitoffire/ddg/MainActivity.java
├── tests/
│   ├── sim_test.js             # Automated Node.js logic & data verification suite
│   └── visual_test.py          # Playwright headless Chromium WebGL visual & smoke test
└── build/
    └── StraitOfFire-DDGSurvival-v1.0.apk
```

## Build from Source

Requires Android SDK build-tools 35.0.0, platform `android-35`, JDK 21 (with `--source/--target 11`), Python 3 + Pillow, and Node.js.

```bash
bash android/build.sh
```

## Testing Results

- **APK Build & Signature**: Verified with `apksigner verify --verbose` (APK Signature Scheme v2 + v3, `targetSdk 35`, `minSdk 26`, 938 KB universal APK).
- **Automated Verification (`tests/sim_test.js`)**: **9 / 9 passed** — verified all 15 campaign levels equal strictly 300s (4,500s total), all 12 enemies, 6 turrets, exact hull HP condition bands, 8 starting defensive missiles, 10 upgrades, 7 achievements, 9 crew roles, all 12 exact voice lines, and save/load round-trip.
- **Headless Chromium WebGL Test (`tests/visual_test.py`)**: **0 console/page errors** — verified Main Menu, Level 1 combat firing burst (11 rounds fired), manual reload with AI loader animation, Night Watch Level 4 with volumetric searchlights, Level 14 Command Frigate Boss + Storm + supersonic missile VLS auto-intercept (8 → 7 missiles left), Victory/Intermission turret switcher, and Upgrades shop UI.

## Known Notes

- Physical Android emulator/device testing was not available inside the remote build container; gameplay, WebGL rendering, controls, timers, and state transitions were verified via headless Chromium (SwiftShader WebGL) and Node.js automated checks, and the APK signature was verified with `apksigner`.
- Voice announcements use the device's built-in Android/WebView Text-to-Speech engine alongside crisp on-screen radio comms subtitles and procedural radio beeps; if a device has no TTS voice pack installed, audio SFX, alarms, and subtitles continue working normally.
- Signed with a self-signed keystore (`android/release-debug.jks`) for direct sideloading outside the Play Store.
