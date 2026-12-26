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

enum class HelpQuickAction {
    NONE,
    COPY_FALLBACK_URL,
    OPEN_NETWORK_PICKER,
    TOGGLE_AUDIO_ROUTE,
    OPEN_BATTERY_OPT,
    OPEN_VIRTUAL_ENGINE,
    TOGGLE_TEST_STREAM,
    COPY_COMPAT_URL,
    SHARE_DIAG_LOG
}

data class HelpFaqItem(
    val id: String,
    val question: String,
    val answer: String,
    val keywords: String,
    val actionLabel: String? = null,
    val action: HelpQuickAction = HelpQuickAction.NONE
)

object LegalDocs {

    val PRIVACY_POLICY = """
JY Cast 隐私政策
生效日期：2026 年 12 月 27 日 ｜ 版本：${AppMeta.POLICY_VERSION}

JY Cast 采用「100% 本地局域网直连、零云端采集」设计：

一、零数据上传承诺
1. 无需注册账号，不向任何云端服务器上传您的画面、音频、照片或本地文件。
2. 不集成任何广告、统计或行为追踪组件。
3. 主题、安全码与目录授权仅保存在本机，卸载即彻底清除。

二、权限最小化说明
• 网络权限：用于在本机与车机浏览器之间建立局域网直连。
• 录屏权限：仅在您主动开启投屏并确认后使用，画面实时传输不留存录像。
• 声音权限：仅用于将媒体播放声传给车机音响，不录制通话与麦克风。
• 触控权限（可选）：仅将车机屏幕的点击与滑动同步给手机，不读取文字或密码。
• 文件目录授权：仅读取您手动挑选的影音或壁纸目录，不扫描整机。

三、本地安全保护
• 可随时在「设置」开启 6 位访问安全码，连续输错 5 次自动锁定 30 秒。
• 项目开源透明：${AppMeta.REPO_URL}
    """.trimIndent()

    val TERMS_OF_SERVICE = """
JY Cast 用户服务协议与行车安全须知
生效日期：2026 年 12 月 27 日 ｜ 版本：${AppMeta.POLICY_VERSION}

一、行车安全红线
1. 行驶期间驾驶员严禁操作投屏、浏览网页或观看视频。
2. 请仅在安全驻车（P 挡）状态下，或由副驾驶/后排乘客在不影响驾驶的前提下使用。
3. 请始终遵守当地道路交通安全法规。

二、安全使用建议
• 推荐通过手机 5GHz 个人热点或可信车机 Wi-Fi 直连。
• 在公共网络下，请在「设置」开启 6 位访问安全码，用完及时关闭服务。

三、合法合规
• 请勿传播受版权保护的音视频内容，或托管违规网页。
    """.trimIndent()

    val OPEN_SOURCE_NOTICES = """
第三方开源软件许可声明
JY Cast v${AppMeta.VERSION_NAME} (Build ${AppMeta.VERSION_CODE})

1. WebRTC (stream-webrtc-android) — BSD 3-Clause
2. libdatachannel — MPL 2.0
3. Ktor Server — Apache License 2.0
4. Kotlin & Jetpack Compose — Apache License 2.0
5. libadb-android & BouncyCastle — Apache License 2.0 / MIT
6. Vite & TypeScript — MIT / Apache 2.0
    """.trimIndent()

    /**
     * v2.4 全新人话版 4 大高频场景速查（同步最新 ROBO OS 2.0 座舱、切网自动恢复、息屏副屏与原厂手车互联）
     */
    fun tutorialChapters(includeAdvanced: Boolean = true): List<TutorialChapter> {
        val chapters = mutableListOf(
            TutorialChapter(
                id = "connect",
                shortTitle = "3 步连车",
                title = "3 步连上车机大屏",
                summary = "车机不用装 App，自带浏览器打开网址就能用。",
                steps = listOf(
                    TutorialStep(
                        "让车机和手机连在同一网络",
                        "最稳方式是打开手机 5GHz 个人热点让车机连接；也可以让手机直接连车机 Wi-Fi。"
                    ),
                    TutorialStep(
                        "点亮首页电源按钮",
                        "回到「连接」页，点顶部卡片右侧的电源键启动服务，轻触网址即可复制。"
                    ),
                    TutorialStep(
                        "车机浏览器打开并收藏",
                        "首次输入请带 http://（例如 http://jycast.local:8889）。收藏书签后，以后上车一点就进；切换网络时车机还会自动寻找新地址恢复连接。"
                    )
                ),
                tip = "个别车机热点如果拦截域名，在首页点「切换」直接选直连 IP 地址即可。"
            ),
            TutorialChapter(
                id = "cast_virtual",
                shortTitle = "投屏与副屏",
                title = "手机投屏与独立副屏",
                summary = "日常导航听歌推荐「独立副屏」，需要同步手机画面时用「手机投屏」。",
                steps = listOf(
                    TutorialStep(
                        "手机投屏（实时镜像）",
                        "点首页「手机投屏」并同意系统确认，车机立刻显示手机画面。在「设置 → 权限与副屏」开启车机触控后，可直接在大屏上点滑操作手机。"
                    ),
                    TutorialStep(
                        "独立副屏（手机照常用、锁屏不受影响）",
                        "在首页点「开启副屏」按向导完成一次配对即可。车机独立横屏运行高德、汽水音乐等应用，手机锁屏或放口袋完全不打断车机画面。"
                    ),
                    TutorialStep(
                        "投屏熄屏省电",
                        "投屏时点首页底部「熄屏」，手机屏幕立刻关闭降温防烧屏，车机画面和触控继续正常运行，按电源键随时点亮。"
                    )
                ),
                tip = "车机投屏页的悬浮条可以按住把手拖到屏幕任意边缘，不挡按键。"
            ),
            TutorialChapter(
                id = "carlink",
                shortTitle = "原厂手车互联",
                title = "原厂手车互联（Car+ / CarWith / AA）",
                summary = "直接把手机自带的原厂车联系统投到极越大屏，全屏导航与控歌。",
                steps = listOf(
                    TutorialStep(
                        "支持的手机品牌",
                        "自动识别 OPPO / 一加 Car+、小米 CarWith、vivo Jovi InCar、荣耀 CarLink、三星 CarLife+ 以及 Android Auto。"
                    ),
                    TutorialStep(
                        "一键进入全屏互联",
                        "在手机首页或车机座舱点击「原厂手车互联」即可自动唤起并全屏上屏，画面与声音同步到达车机。"
                    ),
                    TutorialStep(
                        "Android Auto 首次开启",
                        "在手机打开 Android Auto 设置，滑到底部连点版本号 10 次开启开发者模式，再点右上角菜单「启动主控端服务器」后切回即可。"
                    )
                ),
                tip = "互联时悬浮条会自动贴边收起，轻点边缘紫条即可展开调音量或返回座舱。"
            ),
            TutorialChapter(
                id = "cockpit_media",
                shortTitle = "相框与影音",
                title = "壁纸相框、本地影音与扩展",
                summary = "无需投屏，车机座舱就能直接听歌、看电影、当息屏相框。",
                steps = listOf(
                    TutorialStep(
                        "自定义壁纸与息屏相框",
                        "在「座舱 → 壁纸与息屏相框」上传手机里的照片或视频，叠加雨雾、音乐灯或 3D 效果；点「相框」一键让车机进入大时钟相框模式。"
                    ),
                    TutorialStep(
                        "本地影院与无损音乐",
                        "在「座舱 → 本地影音库」添加存放电影或音乐的子文件夹，车机原画流畅直放、不耗流量。"
                    ),
                    TutorialStep(
                        "按需安装扩展与插件",
                        "在「座舱 → 扩展与插件」可自由添加网易云、B 站、Jellyfin 等网页，或导入极越节日主题等离线插件包。"
                    )
                ),
                tip = "在「座舱」页切换四套外观主题时，顶部的迷你车机预览窗与车机大屏会同步变化。"
            )
        )
        return chapters
    }

    /**
     * 症状自诊 FAQ：每条控制在 2 句话内，并关联一键直达修复动作
     */
    fun helpFaqItems(): List<HelpFaqItem> = listOf(
        HelpFaqItem(
            id = "cannot_open",
            question = "车机浏览器打不开网址？",
            answer = "请确认已点亮首页电源键、手机与车机在同一网络，且首次输入带 http://（不要用 https）。如域名打不开，直接点下方复制直连 IP 或切换网络。",
            keywords = "打不开 无法访问 域名 dns 105 连接不上 热点",
            actionLabel = "切换网络与地址",
            action = HelpQuickAction.OPEN_NETWORK_PICKER
        ),
        HelpFaqItem(
            id = "no_audio_or_echo",
            question = "没有声音，或出现双声回音？",
            answer = "已连车载蓝牙时推荐设为「手机/蓝牙」，延迟最低且无回音；未连蓝牙时切为「车机出声」，声音会直接从车机浏览器播放。",
            keywords = "声音 没声 无声 回音 蓝牙 静音 音频",
            actionLabel = "切换声音通道",
            action = HelpQuickAction.TOGGLE_AUDIO_ROUTE
        ),
        HelpFaqItem(
            id = "bg_disconnect",
            question = "切到其他 App 或锁屏就断连？",
            answer = "这是手机系统省电策略限制了后台联网。允许 JY Cast 不受省电限制后，切微信、导航或锁屏都能稳定保持在线。",
            keywords = "断连 后台 杀后台 锁屏 息屏 掉线",
            actionLabel = "去开启后台无限制",
            action = HelpQuickAction.OPEN_BATTERY_OPT
        ),
        HelpFaqItem(
            id = "virtual_lockscreen",
            question = "手机熄屏后，车机副屏变成锁屏？",
            answer = "请先确保「副屏能力」已处于就绪状态；v2.3 起副屏会自动与手机锁屏解耦，若旧版本缓存未刷新，重启一次副屏引擎即可生效。",
            keywords = "锁屏 熄屏 副屏 黑屏 解锁",
            actionLabel = "检查副屏能力",
            action = HelpQuickAction.OPEN_VIRTUAL_ENGINE
        ),
        HelpFaqItem(
            id = "black_screen_lag",
            question = "老款车机投屏黑屏或卡顿？",
            answer = "优先把手机热点频段切到 5GHz。您也可以先发一段 60fps 测试画面排查，或在车机打开兼容模式地址稳定播放。",
            keywords = "黑屏 卡顿 掉帧 流畅 兼容 老车机",
            actionLabel = "发送测试画面",
            action = HelpQuickAction.TOGGLE_TEST_STREAM
        ),
        HelpFaqItem(
            id = "compat_url",
            question = "需要兼容模式地址或反馈日志？",
            answer = "若车机浏览器内核较老，可复制兼容模式地址直达；遇到疑难问题可一键导出已隐藏隐私信息的诊断日志。",
            keywords = "日志 反馈 兼容 排查 报错",
            actionLabel = "导出问题日志",
            action = HelpQuickAction.SHARE_DIAG_LOG
        )
    )

    val QUICK_GUIDE: String
        get() = tutorialChapters(includeAdvanced = true).joinToString("\n\n") { ch ->
            buildString {
                append("【${ch.title}】\n${ch.summary}\n")
                ch.steps.forEachIndexed { i, st ->
                    append("${i + 1}. ${st.title}：${st.detail}\n")
                }
                if (!ch.tip.isNullOrBlank()) append("提示：${ch.tip}")
            }.trimEnd()
        }
}
