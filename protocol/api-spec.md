# JY Cast 统一协议规范 (v1.9.0)

本文档定义 `car-web`（车机浏览器前端）与 Android 手机宿主端（`apps/android`）之间的全部 HTTP、安全鉴权、WebSocket 与 WebRTC DataChannel 契约。

## 1. 传输与安全头
- 默认监听端口：`8889`（绑定 `0.0.0.0`，纯局域网通信）
- 所有 HTTP 响应附带安全头：
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: SAMEORIGIN`
  - `Referrer-Policy: no-referrer`

## 2. 安全码鉴权（可选 6 位 PIN）
- `GET /api/auth/status`：免鉴权，返回 `{"pinRequired": bool, "authenticated": bool, "lockedSeconds": int, "version": "1.9.0", "platform": "android"}`。
- `POST /api/auth/verify`：请求体 `{"pin": "123456"}`，服务端常量时间比对 + 按客户端 IP 防爆破限流（连续 5 次错误锁定 30 秒，返回 `429 Too Many Requests`）；通过后下发 `Set-Cookie: carcast_pin=...; Path=/; SameSite=Strict`。
- 开启 `pinRequired` 时，所有敏感接口（`/api/info`、`/api/config`、`/api/media/*`、`/custom/*`、`/ws`）支持以下任一方式鉴权：
  1. HTTP Header `X-CarCast-Pin: <6位安全码>`
  2. Query 参数 `?pin=<6位安全码>`（车机首次访问 `/?pin=...` 后前端自动写入 `sessionStorage` 并清除 URL 参数）
  3. Cookie `carcast_pin=<6位安全码>`
- `/ws` 握手同时校验 `Origin` 与 `Host` 同源，拒绝跨站 WebSocket 劫持（CSWSH）。

## 3. HTTP 路由
- 页面路由：`/`、`/portal`、`/cast`、`/media`、`/compat`（纯 ES5 老旧车机兼容模式）、`/carcast-sdk.js`、`/custom/*`
- 数据路由：`/api/info`（GET）、`/api/config`（GET / PUT）、`/api/wallpapers`（GET）、`/api/wallpaper`（GET）、`/api/cast/release`（POST）、`/api/compat/frame`（GET）、`/api/compat/audio`（GET）、`/api/compat/touch`（POST）、`/api/media/roots`（GET）、`/api/media/list`（GET）、`/api/media/stream`（GET / HEAD，支持 HTTP `206 Partial Content` Range 流式跳转）

## 4. WebSocket (`/ws`) 与 WebRTC
- JSON 信令与状态：`status`、`config_updated`、`client_viewport`（车机视口自适应上报）、`rtc_join`、`rtc_leave`、`rtc_preempted`、`rtc_recover_video`（卡画 4.5s 自动 IDR 关键帧恢复）、`rtc_audio`、`rtc_offer`、`rtc_answer`、`rtc_ice`、`rtc_closed`、备用反控 `control`。
- 二进制帧：`JYA1` 48kHz 立体声 4:1 IMA-ADPCM 压缩帧（~388 kbps，省 75% 带宽，兼容旧版 Int16LE PCM）。
- WebRTC DataChannel：`label = "control"`（有序可靠，归一化 `[0,1]` 坐标触摸 `down/move/up`、`wheel` 与 `key` 虚拟键）。
