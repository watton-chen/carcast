<div align="center">

<img src="assets/brand/carcast-logo.svg" alt="JY Cast Logo" width="88" height="88" />

# JY Cast

**面向智能车机浏览器的零 Root · 纯局域网 · 60fps 硬件编解码手机投屏与自定义光场座舱**

[![Release](https://img.shields.io/github/v/release/watton-chen/carcast?color=6B21D9&label=Release)](https://github.com/watton-chen/carcast/releases/latest)
[![Build Android APK](https://github.com/watton-chen/carcast/actions/workflows/android-apk.yml/badge.svg)](https://github.com/watton-chen/carcast/actions/workflows/android-apk.yml)
[![Build iOS IPA](https://github.com/watton-chen/carcast/actions/workflows/ios-ipa.yml/badge.svg)](https://github.com/watton-chen/carcast/actions/workflows/ios-ipa.yml)
[![SDK Package](https://img.shields.io/badge/GitHub%20Packages-@watton--chen%2Fcarcast--sdk-8B46F7)](https://github.com/watton-chen/carcast/packages)
[![License: MIT](https://img.shields.io/badge/License-MIT-10B981.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Android%2010%2B%20%7C%20iOS%2016%2B%20%7C%20Car%20Web-38BDF8.svg)](#快速上手)

[下载最新 Release (APK / IPA)](https://github.com/watton-chen/carcast/releases/latest) · [核心特性](#核心特性) · [架构概览](#架构概览) · [快速上手](#快速上手) · [插件共创](docs/PLUGIN_DESIGN_SPEC.md) · [参与协作](CONTRIBUTING.md) · [更新日志](CHANGELOG.md)

</div>

---

> **隐私承诺**：100% 本地局域网点对点直连，**零云端服务器、零账号体系、零第三方统计 SDK、零数据外传**。

## 实景界面预览（`2032×960` 车机宽屏实测 · v2.0.1）

| 曜夜光场 · 扁平化透明舞台 | 冰透凝霜 · 透视极越 07 壁纸与 `Jidu Sans` 时钟 |
| :---: | :---: |
| ![深色座舱](docs/screenshots/portal-dark.png) | ![浅色冰透凝霜座舱](docs/screenshots/portal-light.png) |

<div align="center">
  <img src="docs/screenshots/photoframe-controls.png" alt="息屏相框与底部控制栏" width="82%" />
  <br />
  <sub>息屏相框与自定义 3D 车模展厅（`studio.hdr` 真实环境光 + 底部控制栏主动避让车机原生白条）</sub>
</div>

---

## 核心特性（v2.0.1）

### 0. 纯局域网固定访问网址（Android + iOS 收藏一次不再变）
- **Android 端**：内置轻量级纯 Kotlin mDNS 应答器（`jycast.local`），切热点或重连车机 Wi-Fi 自动刷新，车机浏览器永久收藏 **`http://jycast.local:8889`**。
- **iOS 端**：个人热点自动置顶系统恒定网关 **`http://172.20.10.1:8889`**（永不变化）；同 Wi-Fi 下通过官方 Bonjour 广播固定域名 `http://<设备名>.local:8889`。

### 1. 60fps 硬件级低延迟投屏（Android WebRTC + iOS ReplayKit fMP4 MSE）
- **无 B 帧硬件 H.264 WebRTC**：优先 Baseline `42e0`，支持 2.5–12 Mbps 局域网高码率与 `playoutDelayHint = 0` 零缓冲直出，全面修复手机热点 + 蜂窝双栈多网卡 ICE 握手竞态。
- **4:1 IMA-ADPCM 极低延迟音频**：自研纯代码 `JYA1` 立体声 4:1 音频编码（带宽下降 75%、`<0.2ms` 延迟），支持一键切换「车机出声 / 手机蓝牙」。
- **老旧车机兜底**：内置零 ES6 / 零 WebRTC 依赖的纯 ES5 `/compat` 兼容入口，自动降级保障可用性。

### 2. 原生内置 UID 2000 高阶引擎（彻底免装 Shizuku）
- **开箱即用无线调试**：内置 `libadb-android`（mDNS + SPAKE2 + TLS 1.3）与前台通知栏快捷配对，无需安装任何第三方管理器，激活后关闭无线调试与断网依然可用。
- **一机双屏专属副屏**：按车机真实视口（如 `2032×960` / `4064×1920`）16px 对齐零黑边输出独立横屏虚拟副屏，车机运行导航/车载应用时手机照常独立使用。
- **真·物理熄屏防烧屏 & 零回音内录**：投屏期间可关闭手机屏幕供电降发热，并支持 Display 级触控注入、免重复录屏弹窗与 48kHz `REMOTE_SUBMIX` 系统音频直采。

### 3. 光场流体座舱、交互叠层壁纸与息屏相框
- **4 套双端实时同步主题**：`雾影琉璃`、`冰透凝霜`、`曜夜光场`、`纯黑省电`，三端统一极越紫设计语言与扁平化清透光场舞台，针对车机 WebView 强制反色与底部手势白条做专项适配。
- **独立交互叠层 + 3D 车模**：静态图 / MP4 / GIF 动态底图之上可自由叠加 **WebGL 雨雾擦屏**、**流体极光**、**5 风格 RGB 音乐律动灯条**、**Three.js PBR 极越 07 / 01 3D 车模（支持自定义 `.glb` 导入）** 与 **沙箱 HTML 活壁纸**。
- **本地影院 & 无损音乐台**：内置 HTTP `206 Partial Content` Range 流媒体直解引擎，拖动秒开 MP4/MKV/FLAC，支持方向盘切歌与无边框保活网页音乐壳。

### 4. 旗舰级手机端体验
- **4 步交互式新手引导**：首次启动即可在热点/Wi-Fi 固定网址与四套车机座舱实时缩略预览中完成配置；
- **3-Tab 渐进式交互**：`连接 ↔ 座舱 ↔ 设置` 支持 1:1 跟手横划、触觉反馈、折叠屏自适应，低频项按需展开，长按任意开关可查看完整 Tips。

---

## 架构概览

```mermaid
flowchart LR
    subgraph Phone["Android 手机端（Kotlin + Jetpack Compose）"]
        UI["3-Tab 光场 UI\n横划 · 震动 · 长按 Tips"]
        Ktor["Ktor 局域网服务端\nHTTP / Range / WS / 安全码"]
        RTC["硬件 H.264 WebRTC\n+ 4:1 IMA-ADPCM 音频"]
        Daemon["内置 UID 2000 守护引擎\n虚拟副屏 · 触控 · 物理熄屏"]
        UI --> Ktor
        UI --> RTC
        UI --> Daemon
    end

    subgraph LAN["5GHz 个人热点 / 同局域网（零公网传输）"]
        Net["HTTP · WebSocket · WebRTC (UDP/TCP)"]
    end

    subgraph Car["车机浏览器（Vite + TypeScript）"]
        Store["Mount-Once CockpitStore"]
        Portal["光场座舱 · 底部壁纸条 · 息屏相框"]
        Cast["60fps 投屏页 · 四边磁吸浮条"]
        Media["本地影院 & 网页音乐壳"]
        Store --> Portal
        Store --> Cast
        Store --> Media
    end

    Ktor <--> Net
    RTC <--> Net
    Net <--> Store
```

---

## 快速上手

### 终端用户（3 步开用）
1. 前往 **[Releases](https://github.com/watton-chen/carcast/releases/latest)** 下载对应安装包：
   - **Android（Android 10+，`arm64-v8a`）**：直接安装 `JYCast-v2.0.1-release.apk`。
   - **iOS（iOS 16+）**：下载 `JYCast-v2.0.1-ios-unsigned.ipa`，通过 AltStore / SideStore / TrollStore / Xcode 签名安装。
2. 手机开启 **个人热点** 让车机连接（或手机与车机连入同一 Wi-Fi）。
3. 打开 **JY Cast** 启动服务，在车机浏览器收藏固定地址即可永久复用：
   - **Android**：`http://jycast.local:8889`（老车机若不支持 `.local` 可用手机端显示的直连 IP）。
   - **iOS 热点**：`http://172.20.10.1:8889`（恒定不变）；同 Wi-Fi 可用 `http://<设备名>.local:8889`。

### 使用 CarCast SDK（GitHub Packages）
如果你正在开发自托管车机 HTML 站点或自定义交互活壁纸，可通过 **GitHub Packages** 安装官方 TypeScript SDK：

```ini
# .npmrc
@watton-chen:registry=https://npm.pkg.github.com
```

```bash
npm install @watton-chen/carcast-sdk
```

```ts
import { getInfo, listMediaRoots, openCast } from '@watton-chen/carcast-sdk';

const host = await getInfo();
const roots = await listMediaRoots();
console.log(host.version, roots.length);
```

---

## 本地开发与协作

详细协作规范、分支策略、工程红线与 PR 检查清单请先阅读 **[CONTRIBUTING.md](CONTRIBUTING.md)**。

```bash
# 1. 车机前端测试、构建与同步至 Android assets
cd car-web
pnpm install
pnpm test
pnpm build
pnpm sync

# 2. 构建 @watton-chen/carcast-sdk 发布包（含 ESM / IIFE / .d.ts）
pnpm build:sdk-pkg

# 3. Android 单元测试与 APK 构建（支持本地 Gradle 或提交 PR 由 GitHub Actions 自动验证）
cd ../apps/android
gradle testDebugUnitTest assembleDebug --no-daemon
```

---

## 插件与扩展共创

欢迎开发者、设计师与车友一起为 JY Cast 座舱共创离线插件、节日场景、智能家居面板与车机 Web 工具：

- **普通人零代码共创 Skill**：直接把 **[skills/jycast-plugin-creator/SKILL.md](skills/jycast-plugin-creator/SKILL.md)** 发给 AI 助手，用大白话描述你的想法即可生成符合极越车机标准的离线 ZIP 插件包。
- **完整设计规范与协议**：阅读 **[插件与扩展设计规范 (docs/PLUGIN_DESIGN_SPEC.md)](docs/PLUGIN_DESIGN_SPEC.md)**，涵盖 `.jyplugin.json` / `.html` / `.zip` 三种形态、`manifest.json` 字段、同源宿主 API、双视口（`2032×960` / `1564×666`）安全区与 60fps 触控红线。
- **一键打包全部插件**：运行 `./scripts/pack-all-plugins.sh`，即可将全部官方插件、交互活壁纸、共创 Skill 与高清图解说明书整理打包至本地 `plugins-pack/` 目录。
- **全系官方标杆插件**（总览见 **[examples/README.md](examples/README.md)**）：[极越秘境塔罗 3.0](examples/jiyue-tarot-plugin/) · [极越态势仪 Hyper](examples/jiyue-telemetry-plugin/) · [圣诞奇境](examples/jiyue-christmas-plugin/) · [元旦星河 2027](examples/jiyue-newyear-2027-plugin/) · [羊年新春 2027](examples/jiyue-cny-2027-plugin/) · [光场仪表共创模板](examples/plugin-starter/)。
- **高清图解说明书**：查看 **[docs/manual/](docs/manual/)**（5 张 1800×2400 高清画报，可直接转发给车友）。

---

## 安全与合规文档

- [插件与扩展设计规范 (docs/PLUGIN_DESIGN_SPEC.md)](docs/PLUGIN_DESIGN_SPEC.md)
- [贡献指南 (CONTRIBUTING.md)](CONTRIBUTING.md)
- [版本更新日志 (CHANGELOG.md)](CHANGELOG.md)
- [隐私政策 (PRIVACY_POLICY.md)](PRIVACY_POLICY.md)
- [用户服务协议与行车安全 (TERMS_OF_SERVICE.md)](TERMS_OF_SERVICE.md)
- [安全架构与漏洞披露 (SECURITY.md)](SECURITY.md)
- [第三方开源软件许可 (THIRD_PARTY_NOTICES.md)](THIRD_PARTY_NOTICES.md)
- [开源协议 (LICENSE - MIT)](LICENSE)
