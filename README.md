# CarCast 智联座舱

> 面向智能车机浏览器的 **零 Root · 纯局域网 · 60fps 硬件编解码** 跨端投屏与自定义座舱服务（支持 **Android 手机 + macOS + 车机 Web**）。

- **当前版本**：`v1.0.0`（Build `100`）
- **设计语言**：ColorOS 17 光场美学（凝光视效 + 流体云 + 深色/浅色双模式，极越紫 `#6B21D9` 强调色）
- **隐私承诺**：100% 本地局域网点对点直连，**零云端服务器、零账号体系、零第三方统计 SDK、零数据外传**

---

## 核心特性

1. **60fps 硬件级低延迟投屏 + 双向触摸反控**
   - 强制置顶无 B 帧硬件 H.264（Constrained Baseline `42e0`），解锁 2.5–12 Mbps 局域网高码率与 `MAINTAIN_FRAMERATE` 策略。
   - 车机浏览器端零缓冲直出（`playoutDelayHint = 0`）+ GPU 独立合成层；WebRTC DataChannel 毫秒级精准回传点击、拖拽、滚轮与系统导航键。
   - Android 支持 **主屏镜像（含系统声音内录）** 与 **Shizuku UID 2000 独立虚拟副屏（一机双屏、免录屏弹窗）**；macOS 基于 `ScreenCaptureKit` 支持整屏或单窗口投屏。
2. **本地影音库 60fps 硬件直解**
   - 内置高性能 HTTP `206 Partial Content` Range 流媒体服务器，支持 MP4 / MKV / WEBM / MP3 / FLAC 拖动秒开，接入车机 `MediaSession` 方向盘切歌。
3. **可定制座舱桌面与自有 HTML 站点托管**
   - 针对 `2032×960` 等车载宽屏精细校准的三栏黄金比例座舱桌面，支持在手机/Mac 端实时增删快捷卡片、导入自定义 HTML/ZIP 站点并通过 WebSocket 毫秒热更新。
   - 投屏页面配备可自由拖动、**四边自动磁吸**的悬浮球与两级功能控制面板，绝不遮挡画面。
4. **上架级安全与合规体系**
   - 可选 **6 位局域网访问安全码（PIN）**，带常量时间比对与防爆破限流（连续 5 次错误锁定 30 秒），支持复制直连授权链接。
   - 内置 WebSocket 同源（CSWSH）校验、HTTP 安全响应头、路径穿越拦截、ZIP 解压 Zip-Slip 与体积上限保护。
   - 全端内置《隐私政策》《用户服务协议》《开源软件许可》与首次启动合规确认机制。

---

## 快速上手

### 1. 连接同一网络
- **推荐**：手机开启 **5GHz 个人热点**，车机连接该热点；或手机/Mac 与车机接入同一局域网 Wi-Fi。

### 2. 启动宿主机服务
- **Android 端**：安装 `CarCast` APK，阅读并同意隐私政策后点击顶部流体云电源键开启服务，记录访问地址（如 `http://192.168.43.1:8889`）。
- **macOS 端**：打开 `/Applications/CarCast.app`（首次需在「系统设置 → 隐私与安全性」授予录屏与辅助功能权限）。

### 3. 车机浏览器打开
- 在车机浏览器地址栏输入上述局域网地址即可进入 ColorOS 17 座舱桌面；如开启了安全码保护，输入 6 位安全码或直接访问带 `?pin=` 参数的链接。

---

## 工程结构

```text
carcast-v2/
├── VERSION                         # 全端统一版本号（1.0.0 / 100）
├── car-web/                        # 车机 Web 前端（Vite + TypeScript，gzip ~18KB）
├── apps/android/                   # Android 原生工程（Kotlin + Jetpack Compose + Ktor + WebRTC + Shizuku）
├── apps/macos/                     # macOS 原生工程（SwiftUI + Network.framework + ScreenCaptureKit + WebRTC）
├── protocol/api-spec.md            # HTTP / Range / WS / WebRTC 统一协议规范
├── examples/custom-site-demo/      # 自定义车机 HTML 站点示例
├── PRIVACY_POLICY.md               # 隐私政策
├── TERMS_OF_SERVICE.md             # 用户服务协议与行车安全免责声明
├── SECURITY.md                     # 安全架构与漏洞披露说明
├── THIRD_PARTY_NOTICES.md          # 第三方开源组件许可声明
└── docs/STORE_SUBMISSION_CHECKLIST.md # 各应用商店上架检查清单
```

---

## 本地构建与测试

```bash
# 1. 车机前端测试、构建并同步到 Android 与 macOS
cd car-web && pnpm test && pnpm build && bash scripts/sync-assets.sh

# 2. macOS 核心测试与 .app 打包
cd apps/macos && swift test && ./scripts/build-app.sh

# 3. Android 云端自动测试与双包构建（Debug + R8 压缩 Release）
# 推送至 GitHub main 分支，在 GitHub Actions 下载 CarCast-debug-apk / CarCast-release-apk
```

---

## 安全与合规文档

- [隐私政策 (PRIVACY_POLICY.md)](PRIVACY_POLICY.md)
- [用户服务协议 (TERMS_OF_SERVICE.md)](TERMS_OF_SERVICE.md)
- [安全说明 (SECURITY.md)](SECURITY.md)
- [开源软件许可 (THIRD_PARTY_NOTICES.md)](THIRD_PARTY_NOTICES.md)
- [版本更新日志 (CHANGELOG.md)](CHANGELOG.md)
- [应用商店上架检查清单 (docs/STORE_SUBMISSION_CHECKLIST.md)](docs/STORE_SUBMISSION_CHECKLIST.md)
