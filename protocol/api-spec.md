# CarCast 统一协议规范 (v1.0)

本文档定义 `car-web`（车机浏览器前端）与宿主端（`apps/macos` / `apps/android`）之间的全部 HTTP、WebSocket 与 WebRTC DataChannel 契约。

- 默认监听端口：`8889`（绑定 `0.0.0.0`）
- HTTP 路由：`/`、`/portal`、`/cast`、`/media`、`/carcast-sdk.js`、`/custom/*`、`/api/info`、`/api/config`（GET/PUT）、`/api/media/roots`、`/api/media/list`、`/api/media/stream`（支持 HTTP 206 Range）
- WebSocket 路由：`/ws`（状态推送 `status`、配置热更新 `config_updated`、WebRTC 信令 `rtc_join`/`rtc_offer`/`rtc_answer`/`rtc_ice`/`rtc_closed`、备用反控 `control`、macOS 48kHz 立体声 Int16LE PCM 二进制帧）
- WebRTC DataChannel：`label = "control"`（有序可靠，归一化 `[0,1]` 坐标触摸 `down/move/up`、`wheel` 与 `key` 虚拟键）
