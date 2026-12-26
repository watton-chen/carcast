# JY Cast for HarmonyOS NEXT (`.hap`)

基于 **HarmonyOS NEXT API 12+ Stage Model（ArkTS + C++ NAPI）** 构建的原生极越车机座舱与 60fps 局域网投屏端，与 Android / iOS 共享同一套 `car-web` 极越 ROBO OS 2.0 车机页面。

## 核心能力

- **零配置车机座舱服务**：内置 `@kit.NetworkKit` HTTP/1.1 + WebSocket 服务器（`8889` 端口），自动托管 `rawfile/car-web` 全部静态资源与离线恢复壳。
- **双通道短 TTL mDNS**：同时注册系统 `_http._tcp` 服务与 `jycast.local` 组播响应（15s 短 TTL + 切网 `TTL=0` Goodbye 刷新），手机切换 Wi-Fi / 热点时车机自动无感恢复。
- **60fps 零拷贝硬件投屏**：原生 C++ NAPI 直连 `OH_AVScreenCapture` + `OH_VideoEncoder(H.264 Surface)`，经 `Fmp4Muxer` 封装 `JYF4` 片段流直送车机浏览器硬件解码。
- **后台保活与音控同步**：`BackgroundKeeper` 申请 `DATA_TRANSFER + AUDIO_RECORDING` 长时任务；`AvSessionBridge` 实时同步手机音乐封面/曲目与播放控制至车机黑胶卡片。
- **副屏隐私过滤与鸿蒙车联探测**：
  - 默认通过 `OH_AVScreenCapture_ContentFilter` 自动屏蔽系统敏感通知弹窗；当检测到多屏/扩展显示能力时自动识别。
  - `CarLinkBridge` 自动检测华为 HiCar / ICCOA CarLink 本地环回端口，支持系统唤起并透明提示当前系统权限边界。

## 本地编译打包

1. 先同步最新 `car-web` 构建产物到鸿蒙资源目录：
   ```bash
   cd car-web && pnpm build && pnpm sync
   ```
2. 使用 **DevEco Studio 5.0+（API 12+）** 打开 `apps/harmony` 目录，配置自动签名后直接运行或导出 `.hap`。
3. 如需在 GitHub Actions 云端自动打未签名 `.hap`，在仓库 Secrets 中配置 `HARMONY_CLT_URL`（华为官方 HarmonyOS Command Line Tools 下载地址），`.github/workflows/harmony-build.yml` 将自动完成 `ohpm install` 与 `hvigorw assembleHap`。
