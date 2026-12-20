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
                    appState.refreshNetwork()
                    appState.showToast("已刷新局域网 IP")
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
                    Text(appState.primaryURL)
                        .font(.system(size: 15.5, weight: .bold, design: .monospaced))
                        .foregroundColor(palette.textPrimary)
                        .lineLimit(1)
                    Text(
                        appState.isCasting
                            ? "60fps 镜像推流中 · 已连 \(appState.clientCount) 台（点此复制）"
                            : appState.isRunning
                                ? "服务在线 · 已连 \(appState.clientCount) 台（点此复制网址）"
                                : "服务未开启 · 点右侧开关启动车机互联"
                    )
                    .font(.system(size: 11.5))
                    .foregroundColor(palette.textSecondary)
                    .lineLimit(1)
                }
                .onTapGesture {
                    appState.copyToClipboard(appState.primaryURL, tip: "已复制车机访问地址：\(appState.primaryURL)")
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
                        Text(appState.isCasting ? "ReplayKit 60fps 硬件直推中" : appState.isRunning ? "车机浏览器打开上方地址即可直连" : "待机中")
                            .font(.system(size: 12))
                            .foregroundColor(palette.textSecondary)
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
                // System-wide ReplayKit Broadcast Picker wrapped in our sleek card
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
                            Text(appState.isCasting ? "正在推流 · 点此管理广播" : "ReplayKit 60fps 硬编镜像")
                                .font(.system(size: 11.5))
                                .foregroundColor(appState.isCasting ? .white.opacity(0.84) : palette.textSecondary)
                        }
                        .padding(15)
                        .frame(maxWidth: .infinity, minHeight: 118, alignment: .leading)
                        .background(
                            appState.isCasting
                                ? AnyView(
                                    RoundedRectangle(cornerRadius: 22, style: .continuous)
                                        .fill(LinearGradient(colors: [Color(red: 0.22, green: 0.74, blue: 0.97), Color(red: 0.31, green: 0.27, blue: 0.90)], startPoint: .topLeading, endPoint: .bottomTrailing))
                                )
                                : AnyView(Color.clear)
                        )
                    }
                    SystemBroadcastPickerOverlay()
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .contentShape(Rectangle())
                }
                .frame(maxWidth: .infinity, minHeight: 118)

                // Quick Photo Frame Remote Tile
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
                                Text("LTPO")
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
                            Text("一键切换车机为电子相框")
                                .font(.system(size: 11.5))
                                .foregroundColor(palette.textSecondary)
                        }
                        .padding(15)
                        .frame(maxWidth: .infinity, minHeight: 118, alignment: .leading)
                    }
                }
                .buttonStyle(.plain)
            }

            HStack(spacing: 12) {
                Button {
                    var next = appState.prefs
                    next.audioEnabled.toggle()
                    appState.updatePrefs(next)
                    appState.showToast(next.audioEnabled ? "已开启投屏网页出声（ReplayKit 内录）" : "已设为静音（推荐走车载蓝牙）")
                } label: {
                    JYCard(palette: palette, cornerRadius: 20) {
                        HStack(spacing: 10) {
                            Image(systemName: appState.prefs.audioEnabled ? "speaker.wave.2.fill" : "speaker.slash.fill")
                                .foregroundColor(appState.prefs.audioEnabled ? palette.accentBright : palette.textSecondary)
                            VStack(alignment: .leading, spacing: 2) {
                                Text("投屏声音")
                                    .font(.system(size: 14, weight: .semibold))
                                    .foregroundColor(palette.textPrimary)
                                Text(appState.prefs.audioEnabled ? "网页出声 · 系统内录" : "静音 · 推荐走蓝牙")
                                    .font(.system(size: 11))
                                    .foregroundColor(palette.textSecondary)
                            }
                            Spacer()
                        }
                        .padding(13)
                    }
                }
                .buttonStyle(.plain)

                Button {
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
                                Text(appState.prefs.keepBackgroundAlive ? "已开启 · 切 App 不掉线" : "已关闭")
                                    .font(.system(size: 11))
                                    .foregroundColor(palette.textSecondary)
                            }
                            Spacer()
                        }
                        .padding(13)
                    }
                }
                .buttonStyle(.plain)
            }
        }
    }

    private var extensionsCard: some View {
        JYCard(palette: palette, cornerRadius: 24) {
            VStack(spacing: 0) {
                rowButton(icon: "sparkles.rectangle.stack", color: palette.accentBright, title: "座舱主题与视频壁纸", sub: "雾影琉璃 / 冰透凝霜 · 照片/MP4/GIF 最多 30 个") {
                    onJumpTab(1)
                }
                Divider().opacity(0.25).padding(.leading, 56)
                rowButton(icon: "film.stack", color: palette.emerald, title: "本地影音媒体库", sub: "授权「文件」App 影音文件夹，车机 60fps 直放") {
                    onJumpTab(2)
                }
                Divider().opacity(0.25).padding(.leading, 56)
                rowButton(icon: "book.pages", color: Color.orange, title: "详细使用教程与上手指南", sub: "个人热点直连 · ReplayKit 投屏 · 常见问题") {
                    onShowTutorial()
                }
            }
            .padding(.vertical, 6)
        }
    }

    private func rowButton(icon: String, color: Color, title: String, sub: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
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
        }
        .buttonStyle(.plain)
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
