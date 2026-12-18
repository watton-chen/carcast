# CarCast — 车机浏览器投屏 & 自定义本地服务器（Android + macOS）

免 Root、免在车机安装软件：只要手机/Mac 与车机处于同一局域网（手机连车机热点、车机连手机热点、或车机连 Mac 热点），用**车机自带浏览器**打开 App 显示的局域网地址，即可获得：

- **低延迟音画同步投屏 + 车机触摸反控**（WebRTC 硬件编码 H.264 + DataChannel 反控）
- **本地影音 60fps 硬解直连播放**（HTTP `206 Partial Content` Range 流，支持方向盘 MediaSession 切歌）
- **双模式自定义车机页面**（可视化卡片编排 + 自定义 HTML/JS/CSS 静态站点托管 + `window.CarCast` SDK）

## 目录结构

- `protocol/api-spec.md` — 统一 HTTP / WebSocket / WebRTC DataChannel 协议规范
- `car-web/` — 共享极简车机浏览器前端（针对极越 8295 / TBS X5 等车机 WebView 零卡顿优化）
- `apps/macos/` — macOS 原生 Swift + SwiftUI 应用（ScreenCaptureKit + WebRTC + CGEvent 反控 + 原生 HTTP/WS 服务）
- `apps/android/` — Android 原生 Kotlin + Jetpack Compose 应用（MediaProjection + AudioPlaybackCapture + AccessibilityService + Ktor 服务）
- `.github/workflows/android-apk.yml` — GitHub Actions 云端自动构建 Android APK 工作流

## 快速开始

### 1. 构建并同步共享车机前端 (`car-web`)
```bash
cd car-web
pnpm install
pnpm test
pnpm build
./scripts/sync-assets.sh
```

### 2. 构建并运行 macOS 原生 App (`apps/macos`)
```bash
cd apps/macos
swift test
./scripts/build-app.sh
open dist/CarCast.app
```

### 3. 构建 Android APK (`apps/android`)
- **方式 A（免本机装 SDK）**：推送到 GitHub 后自动触发 `.github/workflows/android-apk.yml`，在 Actions Artifacts 中直接下载 `CarCast-debug.apk`。
- **方式 B（本地 Android Studio）**：使用 Android Studio 打开 `apps/android` 或运行 `./gradlew assembleDebug`。
