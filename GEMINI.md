---
description: JY Cast 1.0 稳定维护分支（v1.9.x）工作区规范与隔离约束。
---

# JY Cast Workspace Rules — Branch `1.0` (v1.9.x Stable)

- **Branch & Worktree Isolation**:
  - This worktree (`/Users/watton/.gemini/antigravity/scratch/carcast-1.0`) is strictly dedicated to branch **`1.0`** (`v1.9.x` stable maintenance line).
  - Never modify `/Users/watton/.gemini/antigravity/scratch/carcast-v2` (branch `v2.0`) or `/Users/watton/.gemini/antigravity/scratch/carcast` from this workspace.
- **Design Docs & Plans**:
  - Authoritative branch design documents live in `docs/plans/` (see `docs/README.md`).
  - Keep `/plan` drafts and screenshots in Antigravity Artifacts during review; archive finalized `1.x` plans into `docs/plans/v1.x-*.md` with code commits.
- **Branch Scope (`1.0` Maintenance Line)**:
  - Strictly maintains the Android Phone + Car Web v1.9.x architecture (Web-First cockpit, Main Screen Mirror, Shizuku Virtual Display, `/compat` ES5 fallback).
  - Do NOT backport `v2.0` CarLife 4.0 OEM loopback engines, Apple Music UI redesign, or macOS host (`apps/macos/`) into `1.0` unless explicitly requested.
- **Strict Brand Hygiene**: Product name is strictly **`JY Cast`**. Never introduce `OPPO`, `ColorOS`, `OPPOSans`, or `Car+` strings anywhere in source code, UI copy, comments, or docs on branch `1.0`.
- **Asset Sync**: After editing `car-web/`, run `npm run test && npm run build && npm run sync` to sync built assets into `apps/android/app/src/main/assets/car-web`.
- **Car Browser 60fps & Zero-Black-Screen Invariant**: On `/cast` (`.cast-shell`), strictly forbid `backdrop-filter`, CSS `transform` animations (`animation-fill-mode: both`), `.cos-wallpaper-layer`, and `#cosEdgeVignette` (they break Android 12L WebView hardware `<video>` SurfaceView compositing and cause a black screen). Never auto-open floating controls when tapping the video touch layer, and keep `PortalView.patchStatus()` incremental DOM patching for WebSocket status updates.
- **Mobile-Unified Iconography & LTPO OLED Guardrails**:
  - Car Web uses the fine-line monoline SVG icon kit (`car-web/src/utils/icons.ts`, `24×24`, `stroke-width="1.92"`, rounded caps, dual-theme tinted squircles) matching Android `JiyueLineIcon` — zero raw Unicode emojis in rendered UI.
  - Keep the 3 themes (`光场深色` / `纯黑 OLED(LTPO)` / `凝光浅色`) synchronized across Car Web and Android. Avoid continuous 60fps idle CSS animations so LTPO screens drop to 1Hz VRR.
- **APK Size & Security Invariants**:
  - Keep `abiFilters += "arm64-v8a"`, `resourceConfigurations += listOf("zh", "en")`, `jniLibs.useLegacyPackaging = true`, self-drawn Canvas icons (`JiyueLineIcon`), and fixed `apps/android/app/debug.keystore` (with `*.jks` gitignored).
  - Keep `android:allowBackup="false"`, `proguard-rules.pro`, and LAN PIN / CSWSH / Zip-Slip / Zip-Bomb checks intact.
- **Unified Versioning**: Keep `VERSION`, `car-web/package.json`, `car-web/src/utils/auth.ts`, `apps/android/app/build.gradle.kts`, `apps/android/app/src/main/java/com/carcast/model/Models.kt`, and `.github/workflows/android-apk.yml` synchronized on release bumps.
