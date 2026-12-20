---
description: JY Cast monorepo guardrails (Android + car-web) for architecture, APK size, performance, and release hygiene.
---

# JY Cast Workspace Rules

- **Active Repository Only**: Work strictly inside `/Users/watton/.gemini/antigravity/scratch/carcast-v2`. Never modify `/Users/watton/.gemini/antigravity/scratch/carcast`.
- **Strict Brand Hygiene**: The product name is strictly **`JY Cast`**. Never introduce `OPPO`, `ColorOS`, `OPPOSans`, or `Car+` strings anywhere in source code, UI copy, comments, or docs.
- **Removed Features (Do Not Reintroduce)**: Legacy car-link probing (`com.heytap.*` / CarLife), `CarModeActivity`, and the macOS host app (`apps/macos/`) were intentionally removed — JY Cast is strictly Android Phone + Car Web.
- **Asset Sync**: After editing `car-web/`, run `npm run test && npm run build && npm run sync` to sync built assets into `apps/android/app/src/main/assets/car-web`.
- **Car Browser 60fps & Zero-Black-Screen Invariant**: On `/cast` (`.cast-shell`), strictly forbid `backdrop-filter`, CSS `transform` animations (`animation-fill-mode: both`), `.cos-wallpaper-layer`, and `#cosEdgeVignette` (they break Android 12L WebView hardware `<video>` SurfaceView compositing and cause a black screen). Never auto-open floating controls when tapping the video touch layer, and keep `PortalView.patchStatus()` incremental DOM patching for WebSocket status updates (never revert to full `root.innerHTML = ''` rebuilds).
- **Mobile-Unified Iconography & LTPO OLED Guardrails**:
  - Car Web must use the fine-line monoline SVG icon kit (`car-web/src/utils/icons.ts`, `24×24`, `stroke-width="1.92"`, rounded caps, dual-theme tinted squircles) matching Android `JiyueLineIcon` — zero raw Unicode emojis in rendered UI.
  - Keep the 3 themes (`光场深色` / `纯黑 OLED(LTPO)` / `凝光浅色`) synchronized across Car Web and Android. Avoid continuous 60fps idle CSS animations so LTPO screens drop to 1Hz VRR; use discrete timers for clock updates and burn-in pixel shifting.
- **APK Size & Security Invariants**:
  - Keep `abiFilters += "arm64-v8a"`, `resourceConfigurations += listOf("zh", "en")`, `jniLibs.useLegacyPackaging = true`, self-drawn Canvas icons (`JiyueLineIcon`), and fixed `apps/android/app/debug.keystore` (with `*.jks` gitignored); never re-add `material-icons-extended` (~22 MB debug bloat).
  - Keep `android:allowBackup="false"`, `proguard-rules.pro` (preserving Shizuku AIDL, WebRTC JNI, Ktor, and `kotlinx.serialization`), and LAN PIN / CSWSH / Zip-Slip / Zip-Bomb checks intact.
- **Unified Versioning**: Keep `VERSION`, `car-web/package.json`, `car-web/src/utils/auth.ts`, `apps/android/app/build.gradle.kts`, `apps/android/app/src/main/java/com/carcast/model/Models.kt`, and `.github/workflows/android-apk.yml` synchronized on release bumps.
