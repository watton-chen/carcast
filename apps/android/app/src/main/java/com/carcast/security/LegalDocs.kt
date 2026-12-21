package com.carcast.security

data class TutorialStep(
    val title: String,
    val detail: String
)

data class TutorialChapter(
    val id: String,
    val shortTitle: String,
    val title: String,
    val summary: String,
    val steps: List<TutorialStep>,
    val tip: String? = null
)

object LegalDocs {

    val PRIVACY_POLICY = """
JY Cast 隐私政策
生效日期：2026 年 12 月 19 日 ｜ 版本：${AppMeta.POLICY_VERSION}

感谢您使用 JY Cast（含 Android 手机端及内嵌车机 Web 端）。我们采用「100% 本地局域网直连、零云端采集」架构：

一、零个人数据上传承诺
1. 本应用不设账号体系，不向任何云端服务器上传您的个人身份信息、屏幕画面、音频内容或本地文件。
2. 不集成任何第三方统计、广告、推送或行为追踪 SDK。
3. 您的端口、主题、安全码与目录授权记录仅保存在设备私有沙盒内，卸载即彻底清除。

二、权限申请与最小必要说明
• 网络与局域网权限：用于在本地启动 HTTP / WebSocket / WebRTC 服务供车机浏览器直连。
• 屏幕录制（MediaProjection）：仅在您主动点击「主屏镜像」并经系统二次确认后启用，画面仅在局域网实时点对点传输，不保存录像。
• 音频内录（RECORD_AUDIO）：仅配合 Android AudioPlaybackCapture 采集系统媒体播放音，绝不用于麦克风通话录音。
• 无障碍服务（可选）：仅在您主动启用触摸反控时，将车机发回的坐标映射为本机点击与滑动，绝不读取文字内容或密码框。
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
• 在公共 Wi-Fi 环境下，请务必在「我的」开启 6 位局域网访问安全码，并在使用完毕后停止服务。

三、合法合规使用
• 请勿未经授权录制或传播受版权保护的音视频内容。
• 请勿使用自定义站点功能托管违法违规或恶意网页脚本。

四、免责声明
本软件按「现状（AS IS）」提供。受不同车机浏览器内核、系统版本与硬件解码能力影响，部分功能表现可能存在差异。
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

5. libadb-android, BouncyCastle, Conscrypt (内置无线调试引擎)
   License: Apache License 2.0 / MIT
   https://github.com/MuntashirAkon/libadb-android

6. Vite & TypeScript (车机 Web 端构建)
   License: MIT / Apache-2.0
   https://vitejs.dev
    """.trimIndent()

    fun tutorialChapters(includeAdvanced: Boolean): List<TutorialChapter> {
        val base = mutableListOf(
            TutorialChapter(
                id = "connect",
                shortTitle = "1. 快速连接",
                title = "3 步连接车机大屏（新手必看）",
                summary = "车机无需安装任何软件，打开自带浏览器即可直连使用。",
                steps = listOf(
                    TutorialStep(
                        "开启 5GHz 手机热点",
                        "在手机系统设置开启个人热点（强烈建议频段选 5GHz，延迟比 2.4GHz 低一半且更稳定），然后让车机连上这个热点。"
                    ),
                    TutorialStep(
                        "启动 JY Cast 互联服务",
                        "回到 JY Cast「首页」，点击顶部深色胶囊右侧的电源按钮启动服务。顶部会显示车机访问地址（如 http://192.168.43.1:8889）。"
                    ),
                    TutorialStep(
                        "车机浏览器输入网址进入座舱",
                        "在车机浏览器地址栏输入上述网址即可进入 JY Cast 宽屏座舱。建议在车机浏览器里「收藏/设为书签」，以后上车点一下就能打开。"
                    )
                ),
                tip = "如手机已连接车载蓝牙播放音乐/导航语音，建议在首页把「投屏声音」点为「已静音 · 推荐走蓝牙」，避免车机浏览器和蓝牙同时出声产生回音。"
            ),
            TutorialChapter(
                id = "cockpit",
                shortTitle = "2. 车机座舱",
                title = "日常车机 Web 座舱怎么玩（无需投屏）",
                summary = "日常听歌、看本地电影、用自建站点，直接操作车机主屏即可，完全不需要先开投屏。",
                steps = listOf(
                    TutorialStep(
                        "音乐网页版专区",
                        "在车机主屏点「♫ 音乐网页版」，可直接打开网易云音乐网页版（带完整底部播控条）、QQ音乐网页版、酷狗、喜马拉雅。网易云与 QQ音乐默认在座舱内嵌打开，左上角点「← 返回座舱」随时回桌面。"
                    ),
                    TutorialStep(
                        "本地车机影院 & 无损音乐台",
                        "在手机 App 底部「影音」页添加存放电影或无损音乐的文件夹。车机主屏进入「本地车机影院 / 本地音乐台」，支持 60fps 原画直放、自动断点续播、倍速（1.0x~2.0x）、±15 秒快进与大封面无损连播。"
                    ),
                    TutorialStep(
                        "自定义车机桌面与本地 HTML",
                        "在手机 App「桌面」页可随时切换深色/浅色主题（双端联动）、添加自定义网址卡片（支持自建 Emby / Jellyfin / AList / B站），或导入自己的 HTML / ZIP 静态页面。"
                    )
                ),
                tip = "免激活 UID 2000 引擎也能直接调起手机里的「汽水音乐车载版 / 高德车机版 / QQ音乐车机版 / B站 HD」：在首页开启「后台拉起车机应用（悬浮窗）」或无障碍权限后，即可从车机主屏直接拉起与控歌，配合「主屏镜像」即可在车机大屏观看与操控。"
            ),
            TutorialChapter(
                id = "cast",
                shortTitle = "3. 投屏反控",
                title = "主屏投屏与车机触摸操控",
                summary = "当需要在车机上操作手机界面时，一键开启 60fps 硬件级低延迟镜像投屏。",
                steps = listOf(
                    TutorialStep(
                        "开启主屏镜像",
                        "在手机「首页」点击「主屏镜像」，按系统弹窗确认录屏授权即可开始推流。车机端点击顶部或左下角「实时投屏」立即观看。"
                    ),
                    TutorialStep(
                        "开启车机触控手机（无障碍）",
                        "若想直接在车机大屏手指点控手机：点击「首页 → 权限与反控引擎 → 无障碍触摸反控」，在系统无障碍列表中找到并开启 JY Cast 即可。我们仅注入点击坐标，绝不读取文字或密码。"
                    ),
                    TutorialStep(
                        "4 键磁吸悬浮条操控",
                        "车机投屏页侧边有 4 键胶囊条（◀ 返回 / ○ 桌面 / ▢ 多任务 / ⋯ 更多）：按住拖动可自由停靠屏幕四边并记住位置；点「⋯ 更多」可开关车机出声、触控手机、铺满画面、全屏与帧率码率显示。"
                    )
                ),
                tip = "点击投屏视频画面操控手机时，「⋯ 更多」面板会自动收起，绝不遮挡手机底部导航栏。"
            ),
            TutorialChapter(
                id = "smooth",
                shortTitle = "4. 流畅调优",
                title = "画质、帧率与流畅度优化",
                summary = "根据不同车机芯片与热点信号，随时切换最跟手的清晰度档位。",
                steps = listOf(
                    TutorialStep(
                        "4 档画质实时切换",
                        "在手机「首页」点击「画质与帧率」可循环切换：流畅宽屏（1600×800·60fps，日常首推）、高清宽屏（1920×960·60fps）、标准 720P（60fps）、超清 1080P（30fps），投屏过程中即可热切换。"
                    ),
                    TutorialStep(
                        "排查画面卡顿 3 招",
                        "① 确认手机热点频段为 5GHz（勿用 2.4GHz）；② 在车机投屏页「⋯ 更多」进入浏览器全屏；③ 车机已连蓝牙时关闭「车机出声」，减少音频解码负载。"
                    ),
                    TutorialStep(
                        "查看实时帧率与码率",
                        "可在车机投屏页「⋯ 更多 → 帧率与码率显示」开启实时指标浮层，确认硬件 H.264 60fps 与低丢帧状态。"
                    )
                )
            ),
            TutorialChapter(
                id = "security",
                shortTitle = "5. 安全隐私",
                title = "局域网安全码与隐私保护",
                summary = "纯局域网点对点架构，无云端服务器、无账号体系、无统计追踪。",
                steps = listOf(
                    TutorialStep(
                        "开启 6 位访问安全码",
                        "在公共 Wi-Fi 或多人共享热点时，建议前往「我的」开启「6 位局域网访问安全码」。车机首次访问需输入安全码，连续输错 5 次将自动锁定 30 秒。"
                    ),
                    TutorialStep(
                        "免输直连安全链接",
                        "开启安全码后点击「复制直连」，链接自带安全校验参数，在车机浏览器打开一次并存书签即可免重复输入。"
                    ),
                    TutorialStep(
                        "随时一键禁止触控",
                        "在「我的」可随时关闭「允许车机大屏触控手机」，关闭后车机仅能观看画面，无法点击手机。"
                    )
                ),
                tip = "行车安全红线：行驶途中驾驶员严禁操作投屏、浏览网页或观看视频，请仅在安全驻车或由副驾/后排操作。"
            ),
            TutorialChapter(
                id = "faq",
                shortTitle = "6. 常见问题",
                title = "常见问题快速排查（FAQ）",
                summary = "遇到连接不上、无声、回音或网页登录异常时，按以下清单 10 秒定位。",
                steps = listOf(
                    TutorialStep(
                        "车机打不开网址 / 显示无法访问？",
                        "① 确认手机顶部服务电源键已点亮；② 确认车机和手机连的是同一个热点/Wi-Fi；③ 关闭手机上的 VPN/代理软件；④ 点击手机首页右上角「刷新」图标核对最新 IP 地址。"
                    ),
                    TutorialStep(
                        "投屏声音有重音或回音？",
                        "这是因为手机蓝牙和车机浏览器同时在出声。请点击手机首页「投屏声音」设为「已静音 · 推荐走蓝牙」，或在车机「⋯ 更多」关闭「车机出声」。"
                    ),
                    TutorialStep(
                        "车机网页版音乐扫码登录没反应？",
                        "内嵌壳顶部右侧提供「独立打开 ↗」按钮，点击后以独立网页打开即可正常弹出微信/QQ 扫码登录窗口。"
                    ),
                    TutorialStep(
                        "本地影音库里看不到电影或歌？",
                        "请在手机「影音」页点击「添加本地电影 / 无损音乐目录」并授予具体子文件夹权限（不要只选手机根目录）。"
                    )
                )
            )
        )

        if (includeAdvanced) {
            base += TutorialChapter(
                id = "advanced",
                shortTitle = "7. 高级玩法",
                title = "高级实验模式全攻略（内置无线调试引擎 · 免装 Shizuku）",
                summary = "无需安装 Shizuku 等任何第三方管理器！JY Cast 原生内置无线调试与 UID 2000 守护引擎，解锁独立副屏、免手动投屏直达原生导航与物理熄屏防烧屏。",
                steps = listOf(
                    TutorialStep(
                        "开启高级模式并配对内置无线调试（仅首次）",
                        "在「我的」页最底部连点版本号 5 次即可开启高级实验模式。点击「内置无线调试引擎」→「通知栏快捷配对」，在系统「开发者选项 → 无线调试 → 使用配对码配对设备」中，下拉通知栏直接输入 6 位配对码即可自动完成配对与激活！"
                    ),
                    TutorialStep(
                        "同开机周期离线秒连，重启手机一键激活",
                        "激活后守护进程脱离无线调试常驻后台，即使关闭无线调试或切换手机热点仍可持续工作；只有重启手机后，连一下 Wi-Fi 点「一键无线激活」即可恢复（无需再配对）。"
                    ),
                    TutorialStep(
                        "车机主屏一键原生导航（免手动开投屏）",
                        "授权就绪后，车机主屏左侧会自动出现「🧭 原生车机导航」卡：点「⚙ 地址」保存家与公司地址，以后上车直接点「🏠 导航回家」或输入目的地，手机后台零弹窗自动开启横屏副屏并直达高德/百度导航算路！"
                    ),
                    TutorialStep(
                        "主屏直接控手机音乐（无需投屏）",
                        "车机主屏左侧「🎵 正在播放」卡片会实时同步手机当前歌名与播放状态，不开投屏就能直接大键暂停、切歌、调音量。"
                    ),
                    TutorialStep(
                        "推荐安装车机版 / HD 版 APK",
                        "为保证原生横屏观感，「📱 车机/HD 原生」仅显示原生大屏版 App。推荐在手机安装：汽水音乐车载版（com.luna.music.car）、高德地图车机版、QQ音乐车机/HD版、网易云音乐车机版、哔哩哔哩 HD、喜马拉雅车机版。"
                    ),
                    TutorialStep(
                        "物理熄屏防烧屏 & 界面大小调节",
                        "投屏时可在手机或车机「⋯ 更多」一键开启「物理熄屏」，手机屏幕完全断电省电防烧屏，车机画面与触控照常运行（按电源键或停止投屏自动唤醒）。若觉得副屏字太大，把「车机副屏界面大小」调为「平板 180」即可触发更宽的平板布局。"
                    )
                ),
                tip = "若某款车机版 App 原本已在手机主屏打开过，JY Cast 切换时会自动将其无感迁入车机副屏；如仍异常，可点击车机左下角「⏹」关闭副屏后重新点击应用图标。"
            )
        }
        return base
    }

    val QUICK_GUIDE: String
        get() = tutorialChapters(includeAdvanced = false).joinToString("\n\n") { ch ->
            buildString {
                append("【${ch.title}】\n${ch.summary}\n")
                ch.steps.forEachIndexed { i, st ->
                    append("${i + 1}. ${st.title}：${st.detail}\n")
                }
                if (!ch.tip.isNullOrBlank()) append("小贴士：${ch.tip}")
            }.trimEnd()
        }
}
