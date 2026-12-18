---
description: CarCast monorepo guardrails (car-web, Android, macOS) for architecture, APK size, performance, and release hygiene.
---

# CarCast Workspace Rules

- **Active Repository Only**: Work strictly inside `/Users/watton/.gemini/antigravity/scratch/carcast-v2`. Never modify `/Users/watton/.gemini/antigravity/scratch/carcast`.
- **Removed Features (Do Not Reintroduce)**: OPPO Car+ (`com.heytap.opluscarlink`), CarLife probing, and `CarModeActivity` ("车联桌面") were intentionally removed.
- **Asset Sync & Testing**: After editing `car-web/`, always run `pnpm test && pnpm build && bash scripts/sync-assets.sh` to sync built assets into both `apps/android` and `apps/macos`.
- **Car Browser 60fps Invariant**: Keep zero `backdrop-filter` on `/cast` video overlays (Jiyue TBS X5 Chrome 109 drops frames with blur over video), and never auto-open floating controls when tapping the video touch layer.
- **APK Size & Security Invariants**:
  - Keep `abiFilters += "arm64-v8a"`, `jniLibs.useLegacyPackaging = true`, and self-drawn Canvas icons (`JiyueLineIcon`); never re-add `material-icons-extended` (~22 MB debug bloat).
  - Keep `android:allowBackup="false"`, `proguard-rules.pro` (preserving Shizuku AIDL, WebRTC JNI, Ktor, and `kotlinx.serialization`), and LAN PIN / CSWSH / Zip-Slip / Zip-Bomb checks intact.
- **Unified Versioning**: Keep `VERSION`, `car-web/package.json`, `apps/android/app/build.gradle.kts`, `apps/macos/Sources/CarCastCore/AppMeta.swift`, and `apps/macos/scripts/build-app.sh` synchronized on release bumps.
