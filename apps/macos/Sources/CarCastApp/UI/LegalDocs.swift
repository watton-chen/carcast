import CarCastCore
import Foundation

struct MacTutorialStep: Identifiable {
    let id = UUID()
    let title: String
    let detail: String
}

struct MacTutorialChapter: Identifiable {
    let id: String
    let shortTitle: String
    let title: String
    let summary: String
    let steps: [MacTutorialStep]
    let tip: String?
}

enum MacLegalDocs {
    static let privacyPolicy = """
    JY Cast 隐私政策
    生效日期：2026 年 12 月 19 日 ｜ 版本：\(AppMeta.policyVersion)

    一、100% 本地局域网直连、零云端采集
    1. 本应用不设云端账号体系，不向任何外部服务器上传您的屏幕画面、系统音频、本地文件或个人身份信息。
    2. 不集成任何第三方统计、广告、推送或崩溃上报 SDK。
    3. 您的端口、外观主题、6 位访问安全码与本地目录偏好仅保存于本机 ~/Library/Application Support/CarCast/preferences.json。

    二、macOS 权限说明（最小必要原则）
    • 本地网络（Local Network）：在局域网启动 HTTP / WebSocket / WebRTC 服务供车机浏览器连接。
    • 屏幕录制与系统音频（ScreenCaptureKit）：仅在您主动点击「开始投屏」时采集选定屏幕或窗口画面与音频，点对点实时发往车机，不落盘、不上传。
    • 辅助功能（Accessibility，可选）：仅在您启用车机远程操控 Mac 时，将车机触控坐标转换为鼠标与键盘事件，绝不记录输入密码。
    • 文件夹访问（NSOpenPanel）：仅访问您手动选择的本地影音目录或自定义 HTML 站点目录。

    三、安全保护
    • 支持开启「6 位局域网访问安全码」，内置常量时间比对与 5 次错误锁 30 秒防爆破机制。
    • 内置 WebSocket 同源防跨站劫持校验（CSWSH）、HTTP 安全响应头与路径穿越拦截。
    """

    static let termsOfService = """
    JY Cast 用户服务协议与行车安全须知
    生效日期：2026 年 12 月 19 日 ｜ 版本：\(AppMeta.policyVersion)

    一、行车安全红线（请务必遵守）
    1. 车辆行驶期间，驾驶员严禁操作投屏、反控、浏览网页或观看视频。
    2. 仅建议在车辆安全驻车（P 挡）状态下，或由副驾驶/后排乘客在不干扰驾驶的前提下使用。
    3. 请严格遵守所在地区的道路交通安全法律法规；因驾驶分心或违章操作导致的任何事故与损失，由使用者自行承担。

    二、公共网络安全提醒
    • 推荐在本人手机 5GHz 热点或可信局域网下使用。
    • 若在公共 Wi-Fi 环境使用，请务必开启「6 位局域网访问安全码」并在离车后关闭服务。

    三、责任限制
    本软件按「现状（AS IS）」提供。受不同车机浏览器内核及网络环境影响，具体解码表现可能存在差异。
    """

    static let tutorialChapters: [MacTutorialChapter] = [
        MacTutorialChapter(
            id: "connect",
            shortTitle: "1. 快速连接车机",
            title: "3 步将 Mac 接入车机大屏",
            summary: "车机无需安装软件，Mac 与车机处于同一热点或局域网即可直连。",
            steps: [
                MacTutorialStep(
                    title: "连入同一 5GHz 热点或局域网",
                    detail: "推荐手机开启 5GHz 热点，让 Mac 与车机同时连入该热点；也可使用 Mac「系统设置 → 通用 → 共享 → 互联网共享」开热点给车机。"
                ),
                MacTutorialStep(
                    title: "确认顶部访问地址",
                    detail: "打开 JY Cast 后会自动在 8889 端口启动本地服务，左上角会显示车机访问地址（如 http://192.168.43.10:8889）。可先点「本机预览」在 Mac 浏览器体验车机座舱界面。"
                ),
                MacTutorialStep(
                    title: "车机浏览器打开并收藏书签",
                    detail: "在车机浏览器地址栏输入上述地址即可进入 JY Cast 宽屏座舱，建议添加到车机浏览器书签方便日后一键进入。"
                )
            ],
            tip: "如果改了网络环境导致 IP 变化，点击「刷新状态」即可立即看到最新局域网地址。"
        ),
        MacTutorialChapter(
            id: "cockpit",
            shortTitle: "2. 车机座舱与影音",
            title: "日常零投屏：车机影院、音乐与自定义站点",
            summary: "无需开投屏，直接在车机主屏享受 60fps 本地电影、无损音乐和音乐网页版。",
            steps: [
                MacTutorialStep(
                    title: "添加 Mac 本地电影 / 无损音乐文件夹",
                    detail: "切到顶部「本地影音库」页签，点击「添加目录」选择 Mac 里的电影或音乐文件夹。车机主屏进入「本地车机影院」即可原画直放，支持自动断点续播、倍速（1.0x~2.0x）、±15 秒快进和大封面连播。"
                ),
                MacTutorialStep(
                    title: "音乐网页版专区",
                    detail: "车机主屏「♫ 音乐网页版」内置网易云音乐网页版、QQ音乐网页版、酷狗与喜马拉雅；网易云与 QQ音乐默认支持座舱内嵌全屏壳，左上角一键返回座舱。"
                ),
                MacTutorialStep(
                    title: "自定义车机页面与 HTML 静态站点",
                    detail: "在「车机页面与主题」页签可实时切换深色/浅色主题（双端联动）、增删自定义快捷卡片，或挂载任意本地 HTML 站点文件夹。"
                )
            ],
            tip: "所有桌面配置修改后会实时推送到车机浏览器，无需刷新车机网页。"
        ),
        MacTutorialChapter(
            id: "cast",
            shortTitle: "3. 屏幕投屏与操控",
            title: "60fps 屏幕/窗口投屏与车机操控 Mac",
            summary: "基于 macOS ScreenCaptureKit 硬件编码，支持整屏或单个窗口投屏及触摸反向操控。",
            steps: [
                MacTutorialStep(
                    title: "选择投屏画面源并启动",
                    detail: "在「智联主控」的「投屏画面源选择」下拉框中，选择整个显示器或某个应用窗口，点击「开始投屏」。首次使用请在 macOS 系统设置「隐私与安全性 → 录屏与系统录音」允许 JY Cast。"
                ),
                MacTutorialStep(
                    title: "开启车机远程操控 Mac（可选）",
                    detail: "点击「车机操控 Mac」卡片，前往 macOS「辅助功能」勾选 JY Cast 后，即可直接在车机大屏触控点击与滚轮滑动操作 Mac。"
                ),
                MacTutorialStep(
                    title: "声音与悬浮条技巧",
                    detail: "车机投屏页的 4 键胶囊悬浮条支持自由拖动并磁吸屏幕四边；若声音已通过蓝牙连车机，可关闭顶部「投屏声音」避免双重回音。"
                )
            ],
            tip: "在「智联主控」点击「画质与帧率」可在 1080P·60fps / 720P·60fps / 1080P·30fps 之间切换（重新开始投屏后生效）。"
        ),
        MacTutorialChapter(
            id: "security",
            shortTitle: "4. 安全码与 FAQ",
            title: "访问安全码与常见问题排查",
            summary: "100% 本地局域网直连，公共 Wi-Fi 可开启 6 位访问安全码保护。",
            steps: [
                MacTutorialStep(
                    title: "开启 6 位局域网访问安全码",
                    detail: "进入「安全与关于」打开 6 位安全码，连续输错 5 次自动锁 30 秒。点击「复制免输直连链接」发给车机打开一次即可免重复输入。"
                ),
                MacTutorialStep(
                    title: "车机连不上 8889 端口？",
                    detail: "① 检查 macOS「系统设置 → 网络 → 防火墙」是否拦截了 JY Cast；② 确认 Mac 与车机在同一 Wi-Fi/热点且未开客户端隔离；③ 关闭 VPN 或代理软件后点击「刷新状态」。"
                ),
                MacTutorialStep(
                    title: "授权录屏或辅助功能后仍提示无权限？",
                    detail: "macOS 更新 App 签名后有时需要重新勾选权限：在系统设置中先取消勾选 JY Cast（或点减号移除），再重新添加并重启 JY Cast 即可生效。"
                )
            ],
            tip: "行车安全红线：车辆行驶期间驾驶员严禁操作投屏或观看视频，请仅在安全驻车或由副驾/后排操作。"
        )
    ]

    static let quickGuide: String = tutorialChapters.map { ch in
        let body = ch.steps.enumerated().map { "\($0.offset + 1). \($0.element.title)：\($0.element.detail)" }.joined(separator: "\n")
        return "【\(ch.title)】\n\(ch.summary)\n\(body)"
    }.joined(separator: "\n\n")

    static let openSourceNotices = """
    第三方开源软件许可声明
    JY Cast macOS v\(AppMeta.versionName) (Build \(AppMeta.versionCode))

    1. WebRTC (WebRTC-M159.xcframework)
       License: BSD 3-Clause License
       https://webrtc.org

    2. Vite & TypeScript（内嵌车机 Web 座舱前端）
       License: MIT / Apache-2.0
       https://vitejs.dev

    3. Apple System Frameworks
       SwiftUI, Network.framework, ScreenCaptureKit, CoreGraphics, AppKit
    """
}
