---
description: JY Cast monorepo guardrails (Android + iOS + car-web) for architecture, design system, 60fps casting, fixed LAN URLs, APK/IPA builds, and release hygiene.
---

# JY Cast Workspace Rules

- **Active Repository Only**: Work strictly inside `/Users/watton/.gemini/antigravity/scratch/carcast-v2` (SSH remote `git@github.com:watton-chen/carcast.git`, branch `main`). Never modify `/Users/watton/.gemini/antigravity/scratch/carcast`.
- **Strict Brand Hygiene**: The product name is strictly **`JY Cast`**. Never introduce `OPPO`, `ColorOS`, `OPPOSans`, or `Car+` strings anywhere in user-facing UI, source identifiers, or docs.
- **Removed Features (Do Not Reintroduce)**: Legacy car-link probing (`com.heytap.*` / CarLife), `CarModeActivity`, Shizuku manager dependency, and the macOS host app (`apps/macos/`) were intentionally removed — JY Cast is **Android + iOS + Car Web**.
- **Asset Sync (Dual-Platform)**: After editing `car-web/`, run `cd car-web && pnpm test && pnpm build && pnpm run build:sdk-pkg && pnpm sync` so built assets stay synchronized in both `apps/android/app/src/main/assets/car-web` and `apps/ios/JYCast/Resources/car-web`.
- **Unified Design System (Clear Lightfield 2.0) & Copywriting**:
  - Keep all 4 themes (`雾影琉璃` / `冰透凝霜` / `曜夜光场` / `纯黑省电`) and brand Jiyue Purple (`#6B21D9` / `#8B46F7`) unified across Car Web, Android, and iOS — never reintroduce legacy iOS cyan-blue gradients or container-in-container nesting on `.cos-app-stage`.
  - Keep Car Web fine-line monoline SVG icons (`car-web/src/utils/icons.ts`, `24×24`, `stroke-width="1.92"`) matching Android `JiyueLineIcon` — zero raw Unicode emojis in rendered UI.
  - Primary user-facing UI copy must use plain human language: never expose `UID 2000`, `DPI`, `LTPO`, `mDNS`, `Bonjour`, `ReplayKit`, `VideoToolbox`, `fMP4`, `MSE`, `HTTP 206`, or `ES5` in main cards/buttons/toasts, and avoid decorative micro-copy or idle badges.
- **Car Browser 60fps, Mount-Once & Safe-Area Invariants**:
  - On `/cast` (`.cast-shell`), strictly forbid `backdrop-filter`, CSS `transform` animations (`animation-fill-mode: both`), `.cos-wallpaper-layer`, and `#cosEdgeVignette` (breaks Android 12L WebView hardware `<video>` SurfaceView compositing and causes black screens). Never auto-open floating controls on video tap.
  - Keep Mount-Once `CockpitStore` incremental DOM patching (never revert to full `root.innerHTML = ''` rebuilds on theme/wallpaper/route switches so returning from `/cast` never flashes the default theme).
  - Keep `--car-bottom-safe: max(36px, env(safe-area-inset-bottom, 0px))` and `floatingSnap.ts` `bottomInset` intact so photo-frame controls, wallpaper strip, and floating cast bar clear native car gesture white bars.
  - Avoid continuous 60fps idle CSS animations in static states; use discrete timers for clock updates and burn-in pixel shifting.
- **Casting, Built-In Wireless ADB & Pure-LAN Fixed URLs**:
  - **Android WebRTC Hotspot Dual-Stack**: Keep `networkIgnoreMask = 0`, `TcpCandidatePolicy.ENABLED`, LAN-only candidate filtering, `pendingRemoteIceCandidates`, Answer SDP `.local` patching, `CastRecoveryTracker`, and `DisplayManager.DisplayListener` debouncing intact.
  - **Built-In Wireless ADB & Android 17 Audio**: Use embedded `libadb-android` + foreground `AdbPairingService` (`RemoteInput` inline reply, probing both mDNS host IP and `127.0.0.1`). For Android 17 `REMOTE_SUBMIX` capture, stream via Binder `ParcelFileDescriptor` + spoofed `AttributionSource(2000, "com.android.shell")` into bounded `Channel(8, DROP_OLDEST)` 4:1 `JYA1` IMA-ADPCM.
  - **iOS Casting (`ws_fmp4`)**: Keep `JYF4` video frames cleanly isolated from audio inside `CarAudioBridge`, and preserve `/compat` pure-ES5 fallback.
  - **Fixed LAN URLs**: Preserve Android pure-Kotlin RFC 6762 mDNS responder (`http://jycast.local:8889`, subnet-matched) + `NetworkCallback`, and iOS hotspot-first `http://172.20.10.1:8889` + official `NWListener.Service(_http._tcp)` Bonjour + `NWPathMonitor`.
- **Android & iOS Build, Size & CI Release Hygiene**:
  - **Android**: Keep `abiFilters += "arm64-v8a"`, `resourceConfigurations += listOf("zh", "en")`, `jniLibs.useLegacyPackaging = true`, self-drawn Canvas icons (`JiyueLineIcon`), fixed `apps/android/app/debug.keystore` (`*.jks` gitignored), `android:allowBackup="false"`, and `proguard-rules.pro` keeps; never re-add `material-icons-extended`.
  - **iOS Local Build (Xcode 26+)**: Compile via `-project JYCast.xcodeproj -target JYCast -configuration Release -sdk iphoneos` and `-target JYCastTests -configuration Debug -sdk iphonesimulator` with `CODE_SIGNING_ALLOWED=NO` (avoid `-destination 'generic/platform=iOS'` when simulator runtime is absent), and `rm -rf apps/ios/build` before committing.
  - **GitHub Actions Release**: Use `macos-latest` (`macos-14` is retired, `macos-15` starves in queue). Avoid pushing `main` and a `v*.*.*` tag at the same moment when `main` triggers `ios-ipa.yml` (prevents macOS runner slot contention during release); keep `if: always() && needs.build-android.result == 'success' && needs.publish-release.result == 'success'` on `publish-sdk-package`.
- **Unified Versioning (All 3 Platforms)**: Synchronize `VERSION`, `car-web/package.json`, `car-web/src/utils/auth.ts`, `apps/android/app/build.gradle.kts`, `apps/android/app/src/main/java/com/carcast/model/Models.kt`, `apps/ios/JYCast/Core/Models.swift`, `apps/ios/JYCast/Info.plist`, `apps/ios/JYCastBroadcast/Info.plist`, `apps/ios/JYCast.xcodeproj/project.pbxproj`, and `apps/ios/JYCastTests/JYCastCoreTests.swift` on every release bump.
