# 安全架构与漏洞披露政策 (SECURITY)

## 一、核心安全设计

CarCast 遵循 **「最小权限、默认隔离、防越权、防滥用」** 的本地安全模型：

1. **100% 局域网本地化**：不连接任何远程控制服务器，音视频流通过局域网 WebRTC DTLS-SRTP 加密传输。
2. **可选 6 位安全码鉴权（PIN Auth）**：
   - 支持在 Android / macOS 端一键开启 6 位随机访问安全码。
   - 服务端使用 **常量时间字符串比对**（防时序侧信道攻击），保护 `/api/*`、`/ws`、`/custom/*` 等全部敏感端点。
   - 内置 **按客户端 IP 防爆破限流**：同一来源连续输错 5 次后自动锁定 30 秒。
3. **跨站 WebSocket 劫持（CSWSH）防护**：
   - `/ws` 握手阶段校验 `Origin` 请求头，仅放行与当前 `Host` 同源或空 `Origin`（原生客户端）的连接，阻断恶意网页在后台偷偷连入本机控制接口。
4. **HTTP 安全响应头**：
   - 所有 HTTP 响应统一附加 `X-Content-Type-Options: nosniff`、`X-Frame-Options: SAMEORIGIN`、`Referrer-Policy: no-referrer`。
5. **文件系统沙盒与 Zip-Slip / Zip-Bomb 防护**：
   - 所有静态文件、自定义站点与本地影音流均经过规范路径校验（`canonicalPath` / `standardizedFileURL`），拦截 `../` 路径穿越。
   - Android ZIP 静态站点导入同时校验 **Zip-Slip** 路径越权与 **Zip-Bomb**（单包上限 50MB、最多 500 个条目）。
6. **Android 系统级安全配置**：
   - 禁用 `android:allowBackup="false"`，避免应用本地安全码与目录配置被 adb backup 导出。
   - 仅保留最小必要 `<queries>`（仅 `moe.shizuku.privileged.api`）。

---

## 二、安全使用建议

- 推荐在**本人手机 5GHz 个人热点**或可信家庭局域网下使用。
- 若连接至公共 Wi-Fi，请务必开启 **「6 位局域网访问安全码」**，并在离车后关闭本地服务。

---

## 三、漏洞报告方式

如您发现任何安全隐患或漏洞，请勿在公开渠道直接公布利用细节，欢迎通过 GitHub Security Advisory 或仓库私信渠道反馈：
- 仓库地址：https://github.com/watton-chen/carcast
- 我们将在收到报告后的 **72 小时内** 响应并评估修复计划。
