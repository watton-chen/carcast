# 贡献指南 (Contributing to JY Cast)

欢迎一起共建 **JY Cast**！本指南帮助你快速搭建开发环境、了解仓库分支与提交规范，并避开智能车机浏览器与 Android 投屏的核心坑点。

---

## 1. 工程目录速览

```text
carcast/
├── VERSION                          # 全端统一版本号（发版必同步）
├── car-web/                         # 车机 Web 前端（Vite + TypeScript + Vitest + Three.js）
│   ├── src/
│   │   ├── portal/                  # 座舱主页、壁纸预览条、息屏相框、音乐/应用壳
│   │   ├── cast/                    # WebRTC 60fps 投屏页与磁吸浮条
│   │   ├── media/                   # 本地影院与无损音乐台
│   │   ├── sdk/                     # @watton-chen/carcast-sdk 源码
│   │   └── utils/                   # WebRTC 恢复、ADPCM 解码、磁吸算法、交互叠层
│   └── scripts/                     # sync-assets.sh & SDK 打包脚本
├── apps/android/                    # Android 手机端（Kotlin + Jetpack Compose + Ktor + WebRTC + LibADB）
│   └── app/src/main/
│       ├── assets/car-web/          # car-web 构建同步产物（勿手改）
│       └── java/com/carcast/
│           ├── rtc/                 # H.264 WebRTC 引擎 & 4:1 IMA-ADPCM 编码
│           ├── server/              # Ktor HTTP / Range / WS 服务端
│           ├── shell/               # 内置无线调试引擎 & UID 2000 守护进程
│           ├── ui/                  # 光场流体 Compose 组件、震动与长按 Tips
│           └── MainActivity.kt      # 三 Tab 渐进式主界面
├── docs/
│   └── PLUGIN_DESIGN_SPEC.md        # 座舱插件与扩展对外共创设计规范
├── protocol/api-spec.md             # HTTP / Range / WS / WebRTC 协议规范
├── examples/
│   ├── plugin-starter/              # 官方共创插件脚手架（含一键打包脚本）
│   ├── custom-site-demo/            # 自定义车机 HTML 站点示例
│   └── jiyue-*-plugin/              # 官方节日主题座舱插件示例
└── .github/workflows/               # PR 门禁、持续构建、Tag 自动 Release & Packages
```

---

## 2. 分支模型与提交规范

### 分支约定
- `main`：稳定主干，随时可发版；**禁止未验证代码直推，协作统一走 Pull Request**。
- `feat/<name>`：新功能分支（例如 `feat/car-weather-card`）。
- `fix/<name>`：缺陷修复分支（例如 `fix/webrtc-ice-timeout`）。
- `docs/<name>`：文档或示例更新分支。
- `ios`：独立实验性 iOS 客户端分支（与 `main` 互不干扰）。

### Commit Message 规范（Conventional Commits）
```text
feat(car-web): add custom bottom safe-area inset for fullscreen car browser
fix(android): queue early ICE candidates before setRemoteDescription
docs(readme): refresh architecture diagram and screenshots for v1.16.1
chore(release): bump version to v1.16.1
```

---

## 3. 本地开发与验证流程

### 前端车机 Web 开发（Node 22 + pnpm 10）
```bash
cd car-web
pnpm install
pnpm dev              # 本地开发预览
pnpm test             # 运行全部 Vitest 单元测试
pnpm build            # TypeScript 校验 + 生产构建 + SDK 构建
pnpm build:sdk-pkg    # 构建 @watton-chen/carcast-sdk 发布包（ESM + IIFE + .d.ts）
pnpm sync             # 同时同步 dist 到 Android 与 iOS 静态资源目录
```

> **重要**：只要修改了 `car-web/src/`，提交 PR 前必须执行 `pnpm sync`，PR CI 会校验 `apps/android/app/src/main/assets/car-web` 与 `apps/ios/JYCast/Resources/car-web` 与源码完全一致。

### 插件与扩展共创（免搭建 Android / iOS 环境）
如果你只想开发车机座舱插件、主题场景或智能家居面板，**无需安装 Android SDK 或 Xcode**：
1. 阅读 **[docs/PLUGIN_DESIGN_SPEC.md](docs/PLUGIN_DESIGN_SPEC.md)** 了解 `manifest.json` 协议、宿主同源 API 与车机双视口/触控规范。
2. 复制 **[examples/plugin-starter/](examples/plugin-starter/)** 为 `examples/<your-plugin-id>/`，改完后运行 `./pack.sh` 一键生成可导入 JY Cast 的 `.zip` 插件包。
3. 在手机端「座舱 → 扩展与插件 → 导入插件包」验证效果，并通过「提交座舱插件」Issue 或 PR 提交至仓库。

### Android 端开发与构建
- **本地有 Android SDK**：
  ```bash
  cd apps/android
  gradle testDebugUnitTest assembleDebug --no-daemon
  ```
- **免本地 SDK（推荐轻量协作）**：提交到特性分支并开 PR，GitHub Actions（`ci-pr.yml`）会自动运行全部单测并完成 Debug APK 编译校验；合并到 `main` 后 `android-apk.yml` 会自动产出带固定开发签名（支持无缝覆盖安装）的 Debug / Release APK。

---

## 4. 核心工程红线（Review 必查）

1. **投屏页 `/cast` 零黑屏红线**：
   - 严禁在 `.cast-shell`、`<video>` 或其祖先节点添加 `contain`、`backdrop-filter`、`will-change` 或带 `animation-fill-mode: both` 的 `transform` 动画，否则会导致 Android 12L+ 车机 WebView 硬件解码 `SurfaceView` 合成黑屏。
2. **双主题与实车视口视觉验收**：
   - 涉及车机 Web UI 改动时，需在 **`2032×960`** 分辨率下同时核查 **深色（曜夜/雾影）** 与 **浅色（冰透凝霜）** 两种模式，确保：
     - 底部贴边控件遵循 `--car-bottom-safe`，不被车机原生控制白条遮挡；
     - 严禁在 CSS `transition` 中对 `box-shadow` 做动画（统一只动 `transform` / `opacity`）；
     - 浅色模式严禁覆盖 `.active` 按钮态且保持 `color-scheme: light only !important`。
3. **LTPO OLED 防烧屏与低功耗**：
   - 待机状态下严禁 60fps 无限 CSS/Compose 呼吸动画，确保 LTPO 屏幕静置可降频至 1Hz。
4. **APK 体积与安全合规**：
   - 保持 `arm64-v8a` 单 ABI、`JiyueLineIcon` 自绘矢量图标（严禁引入 22MB 的 `material-icons-extended`）、`allowBackup="false"`、安全码常量时间校验与 Zip-Slip 防护；
   - `*.jks` 正式签名密钥严禁入库（已加入 `.gitignore`），开发侧载统一使用固定 `debug.keystore` 或 GitHub Secrets。
5. **Kotlin 局部函数顺序**：
   - 在 `@Composable` 或函数体内声明局部辅助函数时，必须写在调用点之前，避免编译 `Unresolved reference`。

---

## 5. 发版流程（Maintainers）

1. 同步版本号（保持完全一致）：
   - `VERSION`
   - `car-web/package.json`
   - `car-web/src/utils/auth.ts`（`WEB_APP_VERSION`）
   - `apps/android/app/build.gradle.kts`（`versionCode` / `versionName`）
   - `apps/android/app/src/main/java/com/carcast/model/Models.kt`（`HostInfo.version`）
   - `apps/ios/JYCast/Core/Models.swift`（`AppMeta.versionName` / `versionCode`）
   - `apps/ios/JYCast/Info.plist`、`apps/ios/JYCastBroadcast/Info.plist` 与 `apps/ios/JYCast.xcodeproj/project.pbxproj`
2. 运行 `cd car-web && pnpm test && pnpm build && pnpm sync` 并更新 `CHANGELOG.md`。
3. 合入 `main` 且 CI 全绿后，推送语义化 Tag 触发双端自动化发版（GitHub Release APK+IPA + GitHub Packages）：
   ```bash
   git tag -a v1.17.0 -m "Release v1.17.0"
   git push origin v1.17.0
   ```
