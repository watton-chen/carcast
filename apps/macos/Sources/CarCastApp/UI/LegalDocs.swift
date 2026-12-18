import CarCastCore
import Foundation

enum MacLegalDocs {
    static let privacyPolicy = """
    CarCast 隐私政策
    生效日期：2026 年 12 月 19 日 ｜ 版本：\(AppMeta.policyVersion)

    一、100% 本地局域网直连、零云端采集
    1. 本应用不设云端账号体系，不向任何外部服务器上传您的屏幕画面、系统音频、本地文件或个人身份信息。
    2. 不集成任何第三方统计、广告、推送或崩溃上报 SDK。
    3. 您的端口、外观主题、6 位访问安全码与本地目录偏好仅保存于本机 ~/Library/Application Support/CarCast/preferences.json。

    二、macOS 权限说明（最小必要原则）
    • 本地网络（Local Network）：在局域网启动 HTTP / WebSocket / WebRTC 服务供车机浏览器连接。
    • 屏幕录制与系统音频（ScreenCaptureKit）：仅在您主动点击「开始投屏」时采集选定屏幕或窗口画面与音频，点对点实时发往车机，不落盘、不上传。
    • 辅助功能（Accessibility，可选）：仅在您启用车机远程反控 Mac 时，将车机触控坐标转换为鼠标与键盘事件，绝不记录输入密码。
    • 文件夹访问（NSOpenPanel）：仅访问您手动选择的本地影音目录或自定义 HTML 站点目录。

    三、安全保护
    • 支持开启「6 位局域网访问安全码」，内置常量时间比对与 5 次错误锁 30 秒防爆破机制。
    • 内置 WebSocket 同源防跨站劫持校验（CSWSH）、HTTP 安全响应头与路径穿越拦截。
    """

    static let termsOfService = """
    CarCast 用户服务协议与行车安全须知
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

    static let quickGuide = """
    CarCast macOS 极速上手指南
    版本：v\(AppMeta.versionName) (Build \(AppMeta.versionCode))

    1. 将 Mac 与车机连入同一局域网（推荐使用手机 5GHz 热点或 Mac 互联网共享）。
    2. 打开 CarCast 后，自动在 8889 端口启动局域网服务，顶部显示车机访问地址。
    3. 选择要投屏的整个显示器或单个应用窗口，点击「开始投屏」（首次请在系统设置授予录屏权限）。
    4. 在车机浏览器输入该地址即可进入 ColorOS 17 座舱桌面；如需车机反向点控 Mac，请在「辅助功能」中勾选 CarCast。
    5. 如需在公共 Wi-Fi 防止他人访问，可在「安全与关于」一键开启 6 位访问安全码并复制直连安全链接。
    """

    static let openSourceNotices = """
    第三方开源软件许可声明
    CarCast macOS v\(AppMeta.versionName) (Build \(AppMeta.versionCode))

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
