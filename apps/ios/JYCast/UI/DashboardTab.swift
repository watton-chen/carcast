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
                        Text(err)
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

    private var headerRow: some View {
        HStack {
            HStack(spacing: 9) {
                Text("JY Cast")
                    .font(JYBrandAssets.jiduFont(size: 27, weight: .bold))
                    .foregroundColor(palette.textPrimary)
                Circle()
                    .fill(appState.isCasting ? palette.accentBright : appState.isRunning ? palette.emerald : palette.border)
                    .frame(width: 8, height: 8)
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
                    appState.showToast("已刷新连接地址")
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
                        .fill(JYPalette.brandGradient)
                        .frame(width: 44, height: 44)
                    BrandWingMark(size: 28)
                }

                VStack(alignment: .leading, spacing: 3) {
                    Text(appState.fixedURL)
                        .font(.system(size: 15, weight: .bold, design: .monospaced))
                        .foregroundColor(palette.textPrimary)
                        .lineLimit(1)
                        .minimumScaleFactor(0.8)
                    Text(
                        appState.isCasting
                            ? "投屏中 · 已连 \(appState.clientCount) 台"
                            : appState.isRunning
                                ? "\(appState.fixedURLLabel) · 已连 \(appState.clientCount) 台"
                                : "未开启 · 点右侧启动"
                    )
                    .font(.system(size: 12))
                    .foregroundColor(palette.textSecondary)
                    .lineLimit(1)
                }
                .contentShape(Rectangle())
                .onTapGesture {
                    appState.copyCarURL(appState.fixedURL, label: "固定网址")
                }
                .onLongPressGesture(minimumDuration: 0.42) {
                    JYHaptics.heavy()
                    appState.showTip(
                        title: "收藏一次，不再换网址",
                        body: appState.hotspotActive
                            ? "已开启 iPhone 个人热点，在车机浏览器务必带 http:// 打开 http://172.20.10.1:\(appState.prefs.port) 并收藏，以后每次上车直接点书签即可。"
                            : "车机浏览器务必带 http:// 打开 \(appState.fixedURL)（不要用 https），收藏后可长期使用。连 iPhone 个人热点时地址永远固定为 http://172.20.10.1:\(appState.prefs.port)。"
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
                                    ? JYPalette.brandGradient
                                    : LinearGradient(colors: [Color.gray.opacity(0.45), Color.gray.opacity(0.38)], startPoint: .top, endPoint: .bottom)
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
                    ? "个人热点已连接 · 收藏上方网址永久有效"
                    : "备用直连地址：\(appState.directIPURL)"
            )
            .font(.system(size: 12))
            .foregroundColor(palette.textSecondary)
            .lineLimit(1)
            Spacer()
            Text(appState.hotspotActive ? "说明" : "复制")
                .font(.system(size: 11.5, weight: .semibold))
                .foregroundColor(palette.accentBright)
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 9)
        .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(palette.cardSubtle))
        .contentShape(Rectangle())
        .onTapGesture {
            if appState.hotspotActive {
                JYHaptics.tick()
                appState.showTip(
                    title: "个人热点固定网址",
                    body: "车机连接 iPhone 个人热点时，访问地址永远是 http://172.20.10.1:\(appState.prefs.port)。在车机浏览器收藏一次即可。"
                )
            } else {
                appState.copyCarURL(appState.directIPURL, label: "备用地址")
            }
        }
        .onLongPressGesture(minimumDuration: 0.42) {
            JYHaptics.heavy()
            appState.showTip(
                title: "打不开固定网址怎么办？",
                body: "1. 最省心的方式是打开 iPhone 个人热点让车机连接，地址永远是 http://172.20.10.1:\(appState.prefs.port)。\n2. 同 Wi-Fi 下如果车机打不开 .local 网址，轻触此处复制备用地址（\(appState.directIPURL)）即可。"
            )
        }
    }

    private var heroClockCard: some View {
        JYCard(palette: palette, cornerRadius: 26) {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text(nowText)
                        .font(JYBrandAssets.jiduFont(size: 48, weight: .light))
                        .monospacedDigit()
                        .foregroundColor(palette.textPrimary)
                    Text(dateText)
                        .font(.system(size: 13.5, weight: .medium))
                        .foregroundColor(palette.textSecondary)
                    HStack(spacing: 6) {
                        Circle()
                            .fill(appState.isCasting ? palette.accentBright : appState.isRunning ? palette.emerald : Color.orange)
                            .frame(width: 7, height: 7)
                        Text(appState.isCasting ? "正在向车机投屏" : appState.isRunning ? "车机打开上方网址即可连接" : "待机中")
                            .font(.system(size: 12))
                            .foregroundColor(palette.textSecondary)
                            .lineLimit(1)
                    }
                    .padding(.top, 2)
                }
                Spacer()
                VStack(alignment: .trailing, spacing: 4) {
                    Text("已连车机")
                        .font(.system(size: 11.5))
                        .foregroundColor(palette.textSecondary)
                    Text("\(appState.clientCount)")
                        .font(JYBrandAssets.jiduFont(size: 28, weight: .bold))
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
                                if appState.isCasting {
                                    Text("投屏中")
                                        .font(.system(size: 10.5, weight: .bold))
                                        .padding(.horizontal, 8)
                                        .padding(.vertical, 3)
                                        .background(Capsule().fill(Color.white.opacity(0.24)))
                                        .foregroundColor(.white)
                                }
                            }
                            Spacer(minLength: 10)
                            Text("全屏投屏")
                                .font(.system(size: 16, weight: .semibold))
                                .foregroundColor(appState.isCasting ? .white : palette.textPrimary)
                            Text(appState.isCasting ? "点击管理投屏" : "同步当前屏幕")
                                .font(.system(size: 12))
                                .foregroundColor(appState.isCasting ? .white.opacity(0.86) : palette.textSecondary)
                                .lineLimit(1)
                        }
                        .padding(14)
                        .frame(maxWidth: .infinity, minHeight: 112, alignment: .leading)
                        .background(
                            appState.isCasting
                                ? AnyView(
                                    RoundedRectangle(cornerRadius: 22, style: .continuous)
                                        .fill(JYPalette.brandGradient)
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
                                if !appState.prefs.wallpaperAlbum.isEmpty {
                                    Text("\(appState.prefs.wallpaperAlbum.count) 张")
                                        .font(.system(size: 10.5, weight: .bold))
                                        .padding(.horizontal, 8)
                                        .padding(.vertical, 3)
                                        .background(Capsule().fill(palette.cardSubtle))
                                        .foregroundColor(palette.textSecondary)
                                }
                            }
                            Spacer(minLength: 10)
                            Text("息屏相框")
                                .font(.system(size: 16, weight: .semibold))
                                .foregroundColor(palette.textPrimary)
                            Text("一键开启车机相框")
                                .font(.system(size: 12))
                                .foregroundColor(palette.textSecondary)
                                .lineLimit(1)
                        }
                        .padding(14)
                        .frame(maxWidth: .infinity, minHeight: 112, alignment: .leading)
                    }
                }
                .buttonStyle(.plain)
                .simultaneousGesture(
                    LongPressGesture(minimumDuration: 0.42).onEnded { _ in
                        JYHaptics.heavy()
                        appState.showTip(
                            title: "车机息屏相框",
                            body: "轻触立即让车机进入息屏相框，支持照片与视频轮播、黑胶音乐控制和防烧屏微移保护。"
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
                                Text(isCarAudio ? "车机出声" : "手机 / 蓝牙")
                                    .font(.system(size: 11.5))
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
                            title: "投屏声音切换",
                            body: "可在车机出声与手机/车载蓝牙之间一键切换，并与车机页面实时同步。"
                        )
                    }
                )

                Button {
                    JYHaptics.tick()
                    var next = appState.prefs
                    next.keepBackgroundAlive.toggle()
                    appState.updatePrefs(next)
                    appState.showToast(next.keepBackgroundAlive ? "已开启后台保活" : "已关闭后台保活")
                } label: {
                    JYCard(palette: palette, cornerRadius: 20) {
                        HStack(spacing: 10) {
                            Image(systemName: "bolt.shield.fill")
                                .foregroundColor(appState.prefs.keepBackgroundAlive ? palette.emerald : palette.textSecondary)
                            VStack(alignment: .leading, spacing: 2) {
                                Text("后台保活")
                                    .font(.system(size: 14, weight: .semibold))
                                    .foregroundColor(palette.textPrimary)
                                Text(appState.prefs.keepBackgroundAlive ? "已开启" : "已关闭")
                                    .font(.system(size: 11.5))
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
                            title: "后台保活",
                            body: "开启后切到导航、音乐或锁屏时，仍保持与车机连接不断开。"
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
                    title: "座舱主题与壁纸",
                    sub: "四套外观 · 壁纸相册 · 本地影音",
                    tip: "前往「座舱」页切换四套主题、上传照片和视频壁纸、开启交互特效，以及添加本地影音目录。"
                ) {
                    onJumpTab(1)
                }
                Divider().opacity(0.22).padding(.leading, 56)
                rowButton(
                    icon: "book.pages",
                    color: Color.orange,
                    title: "使用指南",
                    sub: "固定网址收藏 · 投屏步骤",
                    tip: "查看车机收藏固定网址与发起全屏投屏的简明步骤。"
                ) {
                    onShowTutorial()
                }
            }
            .padding(.vertical, 4)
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
                    .background(RoundedRectangle(cornerRadius: 11, style: .continuous).fill(color.opacity(0.14)))
                VStack(alignment: .leading, spacing: 2) {
                    Text(title)
                        .font(.system(size: 14.5, weight: .semibold))
                        .foregroundColor(palette.textPrimary)
                    Text(sub)
                        .font(.system(size: 12))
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
