import SwiftUI

public struct DashboardTab: View {
    @EnvironmentObject private var appState: AppState
    @Environment(\.colorScheme) private var systemScheme
    public let palette: JYPalette
    public let onJumpTab: (Int) -> Void
    public let onShowTutorial: () -> Void

    @State private var nowText: String = Self.formatTime()
    @State private var dateText: String = Self.formatDate()
    private let clockTimer = Timer.publish(every: 5, on: .main, in: .common).autoconnect()

    public init(palette: JYPalette, onJumpTab: @escaping (Int) -> Void, onShowTutorial: @escaping () -> Void) {
        self.palette = palette
        self.onJumpTab = onJumpTab
        self.onShowTutorial = onShowTutorial
    }

    public var body: some View {
        ScrollView(showsIndicators: false) {
            VStack(spacing: 14) {
                headerRow
                fluidBanner
                directIPFallbackRow
                heroClockCard
                castAndFrameTiles
                if let err = appState.lastError, !err.isEmpty {
                    JYCard(palette: palette, cornerRadius: 18) {
                        Text("⚠️ \(err)")
                            .font(.system(size: 12.5))
                            .foregroundColor(palette.danger)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(14)
                    }
                }
                extensionsCard
            }
            .padding(.horizontal, 16)
            .padding(.top, 10)
            .padding(.bottom, 18)
        }
        .onReceive(clockTimer) { _ in
            nowText = Self.formatTime()
            dateText = Self.formatDate()
        }
    }

    private var themeLabel: String {
        switch appState.prefs.appTheme {
        case "frost": return "雾影琉璃"
        case "light": return "冰透凝霜"
        case "amoled": return "纯黑 LTPO"
        case "system": return "跟随系统"
        default: return "曜夜光场"
        }
    }

    private var headerRow: some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text("JY Cast")
                    .font(.system(size: 27, weight: .bold))
                    .foregroundColor(palette.textPrimary)
                Text("iOS · \(themeLabel) · H.264 60fps")
                    .font(.system(size: 12))
                    .foregroundColor(palette.textSecondary)
            }
            Spacer()
            HStack(spacing: 10) {
                Button {
                    appState.cycleAppTheme(systemIsDark: systemScheme == .dark)
                } label: {
                    Image(systemName: palette.isDark ? "sun.max.fill" : "moon.stars.fill")
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundColor(palette.isDark ? Color(red: 0.99, green: 0.90, blue: 0.54) : palette.accent)
                        .frame(width: 40, height: 40)
                        .background(Circle().fill(palette.cardBg))
                        .overlay(Circle().strokeBorder(palette.border, lineWidth: 1))
                }
                Button {
                    JYHaptics.tick()
                    appState.refreshNetwork()
                    appState.showToast("已刷新局域网与热点地址")
                } label: {
                    Image(systemName: "arrow.clockwise")
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundColor(palette.textPrimary)
                        .frame(width: 40, height: 40)
                        .background(Circle().fill(palette.cardBg))
                        .overlay(Circle().strokeBorder(palette.border, lineWidth: 1))
                }
            }
        }
    }

    private var fluidBanner: some View {
        JYCard(palette: palette, cornerRadius: 24) {
            HStack(spacing: 12) {
                ZStack {
                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                        .fill(LinearGradient(colors: [Color(red: 0.22, green: 0.74, blue: 0.97), Color(red: 0.31, green: 0.27, blue: 0.90)], startPoint: .topLeading, endPoint: .bottomTrailing))
                        .frame(width: 44, height: 44)
                    BrandWingMark(size: 28)
                }

                VStack(alignment: .leading, spacing: 3) {
                    HStack(spacing: 6) {
                        Text(appState.fixedURL)
                            .font(.system(size: 15, weight: .bold, design: .monospaced))
                            .foregroundColor(palette.textPrimary)
                            .lineLimit(1)
                            .minimumScaleFactor(0.8)
                    }
                    Text(
                        appState.isCasting
                            ? "60fps 镜像中 · 已连 \(appState.clientCount) 台（\(appState.fixedURLLabel)）"
                            : appState.isRunning
                                ? "\(appState.fixedURLLabel) · 已连 \(appState.clientCount) 台"
                                : "服务未开启 · 点右侧开关启动互联"
                    )
                    .font(.system(size: 11.5))
                    .foregroundColor(palette.textSecondary)
                    .lineLimit(1)
                }
                .contentShape(Rectangle())
                .onTapGesture {
                    appState.copyCarURL(appState.fixedURL, label: "固定收藏网址")
                }
                .onLongPressGesture(minimumDuration: 0.42) {
                    JYHaptics.heavy()
                    appState.showTip(
                        title: "为什么网址不再变化？",
                        body: appState.hotspotActive
                            ? "当前已开启 iPhone 个人热点，苹果系统恒定分配固定网关 http://172.20.10.1:\(appState.prefs.port)，车机浏览器收藏一次永久有效。"
                            : "当前通过官方 Bonjour 广播固定域名 \(appState.fixedURL)，车机收藏一次即可复用。更推荐开启 iPhone 个人热点让车机直连，使用硬件固定地址 http://172.20.10.1:\(appState.prefs.port) 100% 不受车机 DNS 限制。"
                    )
                }

                Spacer(minLength: 4)

                Button {
                    appState.toggleServer()
                } label: {
                    Image(systemName: "power")
                        .font(.system(size: 17, weight: .bold))
                        .foregroundColor(.white)
                        .frame(width: 44, height: 44)
                        .background(
                            Circle().fill(
                                appState.isRunning
                                    ? LinearGradient(colors: [Color(red: 0.22, green: 0.74, blue: 0.97), Color(red: 0.31, green: 0.27, blue: 0.90)], startPoint: .topLeading, endPoint: .bottomTrailing)
                                    : LinearGradient(colors: [Color.gray.opacity(0.5), Color.gray.opacity(0.4)], startPoint: .top, endPoint: .bottom)
                            )
                        )
                }
                .buttonStyle(.plain)
            }
            .padding(14)
        }
    }

    private var directIPFallbackRow: some View {
        HStack(spacing: 8) {
            Image(systemName: appState.hotspotActive ? "personalhotspot" : "network")
                .font(.system(size: 12.5, weight: .semibold))
                .foregroundColor(appState.hotspotActive ? palette.emerald : palette.accentBright)
            Text(
                appState.hotspotActive
                    ? "热点固定网关已激活 · 收藏一次永久有效"
                    : "备选直连 IP：\(appState.directIPURL)"
            )
            .font(.system(size: 11.5))
            .foregroundColor(palette.textSecondary)
            .lineLimit(1)
            Spacer()
            Text(appState.hotspotActive ? "说明" : "复制 IP")
                .font(.system(size: 11, weight: .semibold))
                .foregroundColor(palette.accentBright)
        }
        .padding(.horizontal, 13)
        .padding(.vertical, 9)
        .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(palette.cardSubtle))
        .contentShape(Rectangle())
        .onTapGesture {
            if appState.hotspotActive {
                JYHaptics.tick()
                appState.showTip(
                    title: "iPhone 个人热点固定网址",
                    body: "苹果 iOS 个人热点始终使用固定网关 http://172.20.10.1:\(appState.prefs.port)。以后每次上车只要车机自动连上 iPhone 热点，直接点车机浏览器书签即可秒开座舱，永无需重输 IP。"
                )
            } else {
                appState.copyCarURL(appState.directIPURL, label: "当前直连 IP")
            }
        }
        .onLongPressGesture(minimumDuration: 0.42) {
            JYHaptics.heavy()
            appState.showTip(
                title: "固定网址 vs 直连 IP（长按说明）",
                body: "1. 最稳方案：开启 iPhone 个人热点让车机连接，使用永久固定地址 http://172.20.10.1:\(appState.prefs.port)。\n2. 同 Wi-Fi 方案：收藏上方 Bonjour 域名 \(appState.fixedURL)；如车机暂不支持 .local 解析，可轻触此处复制当前直连 IP（\(appState.directIPURL)）。\n小技巧：在 iPhone「设置 → 通用 → 关于本机 → 名称」改为 jycast，即可获得 http://jycast.local:\(appState.prefs.port)。"
            )
        }
    }

    private var heroClockCard: some View {
        JYCard(palette: palette, cornerRadius: 26) {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text(nowText)
                        .font(.system(size: 46, weight: .light, design: .rounded))
                        .monospacedDigit()
                        .foregroundColor(palette.textPrimary)
                    Text(dateText)
                        .font(.system(size: 13.5, weight: .medium))
                        .foregroundColor(palette.textSecondary)
                    HStack(spacing: 6) {
                        Circle()
                            .fill(appState.isCasting ? Color(red: 0.22, green: 0.74, blue: 0.97) : appState.isRunning ? palette.emerald : Color.orange)
                            .frame(width: 7, height: 7)
                        Text(appState.isCasting ? "ReplayKit 60fps 硬编推流中" : appState.isRunning ? "车机收藏固定网址即可秒连" : "待机中")
                            .font(.system(size: 12))
                            .foregroundColor(palette.textSecondary)
                            .lineLimit(1)
                    }
                    .padding(.top, 2)
                }
                Spacer()
                VStack(alignment: .trailing, spacing: 6) {
                    Text("已连车机")
                        .font(.system(size: 11))
                        .foregroundColor(palette.textSecondary)
                    Text("\(appState.clientCount)")
                        .font(.system(size: 28, weight: .bold, design: .rounded))
                        .foregroundColor(palette.accentBright)
                }
                .padding(.horizontal, 14)
                .padding(.vertical, 10)
                .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(palette.cardSubtle))
            }
            .padding(18)
        }
    }

    private var castAndFrameTiles: some View {
        VStack(spacing: 12) {
            HStack(spacing: 12) {
                ZStack {
                    JYCard(palette: palette, cornerRadius: 22) {
                        VStack(alignment: .leading, spacing: 8) {
                            HStack {
                                Image(systemName: "rectangle.inset.filled.and.person.filled")
                                    .font(.system(size: 20, weight: .semibold))
                                    .foregroundColor(appState.isCasting ? .white : palette.accentBright)
                                Spacer()
                                Text(appState.isCasting ? "LIVE" : "60fps")
                                    .font(.system(size: 10.5, weight: .bold))
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 3)
                                    .background(Capsule().fill(appState.isCasting ? Color.white.opacity(0.24) : palette.cardSubtle))
                                    .foregroundColor(appState.isCasting ? .white : palette.textSecondary)
                            }
                            Spacer(minLength: 10)
                            Text("全屏镜像投屏")
                                .font(.system(size: 16, weight: .semibold))
                                .foregroundColor(appState.isCasting ? .white : palette.textPrimary)
                            Text(appState.isCasting ? "推流中 · 点此管理" : "ReplayKit 硬编")
                                .font(.system(size: 11.5))
                                .foregroundColor(appState.isCasting ? .white.opacity(0.85) : palette.textSecondary)
                                .lineLimit(1)
                        }
                        .padding(14)
                        .frame(maxWidth: .infinity, minHeight: 116, alignment: .leading)
                        .background(
                            appState.isCasting
                                ? AnyView(
                                    RoundedRectangle(cornerRadius: 22, style: .continuous)
                                        .fill(LinearGradient(colors: [Color(red: 0.22, green: 0.74, blue: 0.97), Color(red: 0.31, green: 0.27, blue: 0.90)], startPoint: .topLeading, endPoint: .bottomTrailing))
                                )
                                : AnyView(Color.clear)
                        )
                    }

                    SystemBroadcastPickerOverlay(preferredExtension: AppMeta.broadcastBundleId)
                }

                Button {
                    appState.sendPhotoFrameCommand("enter")
                } label: {
                    JYCard(palette: palette, cornerRadius: 22) {
                        VStack(alignment: .leading, spacing: 8) {
                            HStack {
                                Image(systemName: "photo.on.rectangle.angled")
                                    .font(.system(size: 20, weight: .semibold))
                                    .foregroundColor(palette.emerald)
                                Spacer()
                                Text("\(appState.prefs.wallpaperAlbum.count) 张")
                                    .font(.system(size: 10.5, weight: .bold))
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 3)
                                    .background(Capsule().fill(palette.cardSubtle))
                                    .foregroundColor(palette.textSecondary)
                            }
                            Spacer(minLength: 10)
                            Text("车机息屏相框")
                                .font(.system(size: 16, weight: .semibold))
                                .foregroundColor(palette.textPrimary)
                            Text("一键遥控 · 防烧屏")
                                .font(.system(size: 11.5))
                                .foregroundColor(palette.textSecondary)
                                .lineLimit(1)
                        }
                        .padding(14)
                        .frame(maxWidth: .infinity, minHeight: 116, alignment: .leading)
                    }
                }
                .buttonStyle(.plain)
                .simultaneousGesture(
                    LongPressGesture(minimumDuration: 0.42).onEnded { _ in
                        JYHaptics.heavy()
                        appState.showTip(
                            title: "车机息屏相框遥控",
                            body: "轻触立即让车机进入经典冰透毛玻璃息屏相框，支持照片/视频轮播、黑胶音乐控件及 LTPO 防烧屏像素微移。"
                        )
                    }
                )
            }

            HStack(spacing: 12) {
                Button {
                    appState.toggleAudioRoute()
                } label: {
                    let isCarAudio = (appState.audioRoute == "car")
                    JYCard(palette: palette, cornerRadius: 20) {
                        HStack(spacing: 10) {
                            Image(systemName: isCarAudio ? "speaker.wave.2.fill" : "speaker.slash.fill")
                                .foregroundColor(isCarAudio ? palette.accentBright : palette.textSecondary)
                            VStack(alignment: .leading, spacing: 2) {
                                Text("投屏声音")
                                    .font(.system(size: 14, weight: .semibold))
                                    .foregroundColor(palette.textPrimary)
                                Text(isCarAudio ? "车机网页出声" : "手机 / 车载蓝牙")
                                    .font(.system(size: 11))
                                    .foregroundColor(palette.textSecondary)
                                    .lineLimit(1)
                            }
                            Spacer()
                        }
                        .padding(13)
                    }
                }
                .buttonStyle(.plain)
                .simultaneousGesture(
                    LongPressGesture(minimumDuration: 0.42).onEnded { _ in
                        JYHaptics.heavy()
                        appState.showTip(
                            title: "投屏声音路由（双向同步）",
                            body: "可在「车机网页出声（48kHz 系统内录）」与「手机 / 车载蓝牙」之间一键秒切，并与车机座舱及投屏页实时双向同步，离开投屏页播歌不断流。"
                        )
                    }
                )

                Button {
                    JYHaptics.tick()
                    var next = appState.prefs
                    next.keepBackgroundAlive.toggle()
                    appState.updatePrefs(next)
                    appState.showToast(next.keepBackgroundAlive ? "已开启后台保活，切导航不掉线" : "已关闭后台保活")
                } label: {
                    JYCard(palette: palette, cornerRadius: 20) {
                        HStack(spacing: 10) {
                            Image(systemName: "bolt.shield.fill")
                                .foregroundColor(appState.prefs.keepBackgroundAlive ? palette.emerald : palette.textSecondary)
                            VStack(alignment: .leading, spacing: 2) {
                                Text("后台保活")
                                    .font(.system(size: 14, weight: .semibold))
                                    .foregroundColor(palette.textPrimary)
                                Text(appState.prefs.keepBackgroundAlive ? "已开启 · 切屏不断" : "已关闭")
                                    .font(.system(size: 11))
                                    .foregroundColor(palette.textSecondary)
                                    .lineLimit(1)
                            }
                            Spacer()
                        }
                        .padding(13)
                    }
                }
                .buttonStyle(.plain)
                .simultaneousGesture(
                    LongPressGesture(minimumDuration: 0.42).onEnded { _ in
                        JYHaptics.heavy()
                        appState.showTip(
                            title: "iOS 局域网后台保活",
                            body: "开启后切到高德地图、Apple Music 或锁屏时仍保持局域网 HTTP/WebSocket 与车机不断连（零外放静音保活，耗电微乎其微）。"
                        )
                    }
                )
            }
        }
    }

    private var extensionsCard: some View {
        JYCard(palette: palette, cornerRadius: 24) {
            VStack(spacing: 0) {
                rowButton(
                    icon: "sparkles.rectangle.stack",
                    color: palette.accentBright,
                    title: "座舱主题、壁纸与影音库",
                    sub: "四主题 · 照片/视频/3D 车模 · 本地影院",
                    tip: "前往「座舱」页（或直接向左滑动）定制四套主题、上传最多 30 个照片/视频/GIF 壁纸、导入 3D 极越车模 (.glb) 与授权本地影音目录。"
                ) {
                    onJumpTab(1)
                }
                Divider().opacity(0.25).padding(.leading, 56)
                rowButton(
                    icon: "book.pages",
                    color: Color.orange,
                    title: "固定网址与上手教程",
                    sub: "热点永不变 · Bonjour · 常见问题",
                    tip: "查看车机浏览器如何收藏永久固定网址、开启 ReplayKit 60fps 镜像投屏与常见连接排查。"
                ) {
                    onShowTutorial()
                }
            }
            .padding(.vertical, 6)
        }
    }

    private func rowButton(icon: String, color: Color, title: String, sub: String, tip: String, action: @escaping () -> Void) -> some View {
        Button {
            JYHaptics.tick()
            action()
        } label: {
            HStack(spacing: 12) {
                Image(systemName: icon)
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundColor(color)
                    .frame(width: 36, height: 36)
                    .background(RoundedRectangle(cornerRadius: 11, style: .continuous).fill(color.opacity(0.15)))
                VStack(alignment: .leading, spacing: 2) {
                    Text(title)
                        .font(.system(size: 14.5, weight: .semibold))
                        .foregroundColor(palette.textPrimary)
                    Text(sub)
                        .font(.system(size: 11.5))
                        .foregroundColor(palette.textSecondary)
                        .lineLimit(1)
                }
                Spacer()
                Image(systemName: "chevron.right")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundColor(palette.textSecondary)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 10)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .simultaneousGesture(
            LongPressGesture(minimumDuration: 0.42).onEnded { _ in
                JYHaptics.heavy()
                appState.showTip(title: title, body: tip)
            }
        )
    }

    private static func formatTime() -> String {
        let f = DateFormatter()
        f.dateFormat = "HH:mm"
        return f.string(from: Date())
    }

    private static func formatDate() -> String {
        let f = DateFormatter()
        f.locale = Locale(identifier: "zh_CN")
        f.dateFormat = "M月d日 · EEEE"
        return f.string(from: Date())
    }
}
