package com.carcast.security

object LegalDocs {

    val PRIVACY_POLICY = """
JY Cast 隐私政策
生效日期：2026 年 12 月 19 日 ｜ 版本：${AppMeta.POLICY_VERSION}

感谢您使用 JY Cast（含 Android 端、macOS 端及内嵌车机 Web 端）。我们采用「100% 本地局域网直连、零云端采集」架构：

一、零个人数据上传承诺
1. 本应用不设账号体系，不向任何云端服务器上传您的个人身份信息、屏幕画面、音频内容或本地文件。
2. 不集成任何第三方统计、广告、推送或行为追踪 SDK。
3. 您的端口、主题、安全码与目录授权记录仅保存在设备私有沙盒内，卸载即彻底清除。

二、权限申请与最小必要说明
• 网络与局域网权限：用于在本地启动 HTTP / WebSocket / WebRTC 服务供车机浏览器直连。
• 屏幕录制（MediaProjection）：仅在您主动点击「主屏镜像」并经系统二次确认后启用，画面仅在局域网实时点对点传输，不保存录像。
• 音频内录（RECORD_AUDIO）：仅配合 Android AudioPlaybackCapture 采集系统媒体播放音，绝不用于麦克风通话录音。
• Shizuku / 无障碍服务（可选）：仅在您主动启用独立副屏或触摸反控时，将车机发回的坐标映射为本机点击与滑动，绝不读取文字内容或密码框。
• 通知权限：用于在通知栏清晰展示服务与投屏运行状态，保障您的知情权。
• 文件目录授权（SAF）：仅读取您主动选择的本地影音或自定义 HTML 目录，不扫描整机文件。

三、本地安全保障
• 支持开启「6 位局域网访问安全码」，内置常量时间比对与 5 次错误锁定 30 秒防爆破机制。
• 内置 WebSocket 同源防跨站劫持校验、HTTP 安全响应头与 ZIP 防越权/防解压炸弹保护。
• 禁用系统云备份（allowBackup="false"），保护本地配置隐私。

四、您的权利与反馈
您可随时在系统设置中撤回任意权限，或通过卸载彻底删除全部本地配置。如有问询，请访问：
${AppMeta.REPO_URL}
    """.trimIndent()

    val TERMS_OF_SERVICE = """
JY Cast 用户服务协议与行车安全须知
生效日期：2026 年 12 月 19 日 ｜ 版本：${AppMeta.POLICY_VERSION}

一、行车安全红线（重要提醒）
1. 车辆行驶期间，驾驶员严禁操作投屏、触摸反控、浏览网页或观看视频。
2. 本软件仅建议在车辆安全驻车（P 挡）状态下，或由副驾驶/后排乘客在不干扰驾驶的前提下使用。
3. 请始终严格遵守所在国家与地区的道路交通安全法规。因驾驶分心或违章操作导致的任何事故与损失，均由使用者自行承担。

二、网络安全使用建议
• 强烈推荐通过手机 5GHz 个人热点或可信局域网连接车机。
• 在公共 Wi-Fi 环境下，请务必在「设置 → 安全中心」开启 6 位局域网访问安全码，并在使用完毕后停止服务。

三、合法合规使用
• 请勿未经授权录制或传播受版权保护的音视频内容。
• 请勿使用自定义站点功能托管违法违规或恶意网页脚本。

四、免责声明
本软件按「现状（AS IS）」提供。受不同车机浏览器内核、系统版本与硬件解码能力影响，部分高级功能表现可能存在差异。
    """.trimIndent()

    val OPEN_SOURCE_NOTICES = """
第三方开源软件许可声明
JY Cast v${AppMeta.VERSION_NAME} (Build ${AppMeta.VERSION_CODE})

本应用使用了以下开源组件，谨致谢意并遵守各自许可条款：

1. WebRTC (stream-webrtc-android)
   License: BSD 3-Clause License
   https://webrtc.org

2. Ktor Server (CIO / WebSockets / PartialContent)
   License: Apache License 2.0
   https://ktor.io

3. Kotlin, kotlinx.coroutines, kotlinx.serialization
   License: Apache License 2.0
   https://kotlinlang.org

4. AndroidX, Jetpack Compose, Material3, DocumentFile
   License: Apache License 2.0
   https://developer.android.com/jetpack

5. Shizuku API & Provider
   License: Apache License 2.0
   https://github.com/RikkaApps/Shizuku-API

6. Vite & TypeScript (车机 Web 端构建)
   License: MIT / Apache-2.0
   https://vitejs.dev
    """.trimIndent()

    val QUICK_GUIDE = """
JY Cast 极速上手与常见问题
版本：v${AppMeta.VERSION_NAME} (Build ${AppMeta.VERSION_CODE})

一、3 步连接车机
1. 手机开启「5GHz 个人热点」（比 2.4GHz 更稳更快），车机连接该热点。
2. 在 JY Cast 首页点击顶部黑色流体云右侧的电源键启动局域网服务。
3. 在车机浏览器输入显示的局域网地址（如 http://192.168.43.1:8889），即可进入座舱桌面。

二、投屏模式选择
• 主屏镜像：同步手机当前屏幕与系统声音，适合任意手机直接使用。
• 独立副屏（需激活 Shizuku）：免录屏弹窗创建独立车载副屏，手机可息屏或正常干别的事。

三、流畅度优化技巧
• 默认启用 60fps 无 B 帧硬件 H.264 编码，可在首页点「画质帧率」在投屏中实时切换 1600×800@60 / 1920×960@60 / 1280×720@60 / 1920×1080@30。
• 投屏页左上/边缘紫色悬浮球可自由拖动并自动吸附屏幕四边，点击画面反控时面板自动收起不挡屏。

四、安全码使用说明
• 在「设置 → 安全中心」开启 6 位访问安全码后，车机端需输入安全码才可访问。
• 也可点击「复制直连安全链接」，在车机打开一次即可自动免输解锁。
    """.trimIndent()
}
