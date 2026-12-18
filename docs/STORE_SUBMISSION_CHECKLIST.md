# CarCast 应用商店上架检查清单

本文档面向 **国内安卓应用市场（OPPO 软件商店 / 华为应用市场 / 小米 / vivo / 应用宝）**、**Google Play** 及 **macOS 分发（Developer ID 公证 / Mac App Store）**，逐项对照当前工程准备状态与发布前人工步骤。

---

## 一、全端通用上架项

- [x] **统一版本号**：`VERSION` 文件定义 `1.0.0`（Build `100`），Android `build.gradle.kts`、macOS `Info.plist` / `AppMeta.swift`、Car Web `package.json` 及内置关于页四处完全一致。
- [x] **合规法律文档**：仓库根目录及三端 App 内置均可直接阅读《隐私政策》《用户服务协议（含行车安全免责）》《第三方开源软件许可》。
- [x] **隐私最小化**：零云端数据收集、零第三方统计 SDK、首次启动合规同意弹窗（同意前不自动启动后台服务）。
- [x] **安全加固**：6 位局域网访问安全码 + 常量时间校验 + 5 次错误锁 30 秒防爆破 + WebSocket Origin 防 CSWSH + HTTP 安全头 + Zip-Slip/Zip-Bomb 防护 + `allowBackup="false"`。
- [ ] **应用图标与商店宣传图**：已提供高分辨率矢量品牌图标（`assets/brand/carcast-logo.svg`、`AppIcon.icns`、Android Adaptive Icon）；提交商店前建议导出 512×512 PNG 与 4–5 张真机/车机 2032×960 宣传截图。

---

## 二、Android 上架特别事项

- [x] **ABI 与包体积**：仅打包 `arm64-v8a`（国内工信部/主流应用商店已强制 64 位），Debug 包 ~15MB，Release R8 混淆压缩包更小。
- [x] **Release 混淆规则**：已提供 [proguard-rules.pro](../apps/android/app/proguard-rules.pro)，显式保留 `ShizukuBridgeService`、AIDL Stub、Ktor、`kotlinx.serialization` 与 WebRTC JNI 类。
- [x] **权限审核说明模板**（提交审核备注时可直接粘贴）：
  - `FOREGROUND_SERVICE_MEDIA_PROJECTION`：仅在用户点击「主屏镜像」并经系统录屏弹窗二次确认后启动，用于局域网实时投屏到车机浏览器，通知栏全程常驻提示。
  - `RECORD_AUDIO`：仅配合 Android `AudioPlaybackCapture` 采集系统媒体播放音，绝不用于麦克风录音。
  - `BIND_ACCESSIBILITY_SERVICE`：完全可选功能，仅在用户主动前往系统无障碍开启后，用于将车机端发回的触摸坐标映射为屏幕点击/滑动，不读取任何界面文本或密码框内容。
- [ ] **正式签名密钥配置**：
  1. 生成正式发布签名 Keystore（妥善离线备份，勿提交到仓库）：
     ```bash
     keytool -genkey -v -keystore carcast-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias carcast
     ```
  2. 在 GitHub 仓库 `Settings → Secrets and variables → Actions` 配置以下 4 个 Secret，CI 将自动产出正式签名 Release APK：
     - `ANDROID_KEYSTORE_BASE64`（`base64 -i carcast-release.jks`）
     - `ANDROID_KEYSTORE_PASSWORD`
     - `ANDROID_KEY_ALIAS`
     - `ANDROID_KEY_PASSWORD`
- [ ] **国内应用市场备案**：上线国内安卓应用商店需提前完成 **ICP 移动互联网应用程序（App）备案** 及软著/电子版权认证。

---

## 三、macOS 上架 / 独立分发特别事项

- [x] **`Info.plist` 完整度**：已补齐 `CFBundleShortVersionString` (`1.0.0`)、`CFBundleVersion` (`100`)、`LSApplicationCategoryType` (`public.app-category.utilities`)、`NSHumanReadableCopyright`、`NSScreenCaptureUsageDescription`、`NSLocalNetworkUsageDescription`、`NSAppleEventsUsageDescription`。
- [ ] **Developer ID 签名与 Apple 公证（推荐，因辅助功能反控需非沙盒权限）**：
  1. 准备 Apple Developer ID Application 证书；
  2. 启用 Hardened Runtime 签名并提交 `notarytool` 公证 + `stapler` 装订后打包为 `.dmg` 发布。
  - *注*：Mac App Store 强制 App Sandbox，会拦截全局 `CGEvent` 鼠标键盘反控；若上架 Mac App Store，建议将反控能力设为仅独立公证版提供，或上架纯投屏+影音版。
