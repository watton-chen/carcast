import SwiftUI

public struct DashboardTab: View {
    @EnvironmentObject private var appState: AppState
    @Environment(\.colorScheme) private var systemScheme
    @State private var showBillboard: Bool = false
    public let palette: JYPalette
    public let onJumpTab: (Int) -> Void
    public let onShowTutorial: () -> Void

    public init(palette: JYPalette, onJumpTab: @escaping (Int) -> Void, onShowTutorial: @escaping () -> Void) {
        self.palette = palette
        self.onJumpTab = onJumpTab
        self.onShowTutorial = onShowTutorial
    }

    public var body: some View {
        ScrollView(showsIndicators: false) {
            VStack(spacing: 14) {
                headerRow
                connectionHubCard
                primaryCastTiles
                quickControlStrip
                if let err = appState.lastError, !err.isEmpty {
                    JYCard(palette: palette, cornerRadius: 18) {
                        Text(err)
                            .font(.system(size: 12.5))
                            .foregroundColor(palette.danger)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(14)
                    }
                }
                quickLinksCard
            }
            .padding(.horizontal, 16)
            .padding(.top, 10)
            .padding(.bottom, 18)
        }
        .fullScreenCover(isPresented: $showBillboard) {
            JYUrlBillboardSheet(
                url: appState.fixedURL,
                backupURL: appState.directIPURL,
                pin: appState.prefs.pinEnabled ? appState.prefs.accessPin : nil,
                palette: palette,
                onCopy: { url in appState.copyCarURL(url, label: "车机网址") }
            )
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
                        .overlay(Circle().strokeBorder(palette.border, lineWidth: 0.9))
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
                        .overlay(Circle().strokeBorder(palette.border, lineWidth: 0.9))
                }
            }
        }
    }

    /// 黄金三段式 · 第一段：智能连接中枢卡（融合原网址条 + 备用地址 + 车机连接数）
    private var connectionHubCard: some View {
        let statusText: String = {
            if appState.isCasting { return "投屏中 · 已连 \(appState.clientCount) 台" }
            if appState.isRunning && appState.clientCount > 0 { return "已连 \(appState.clientCount) 台车机" }
            if appState.isRunning { return "等待车机连接 · 点网址复制" }
            return "点右侧电源开启车机座舱"
        }()

        return JYCard(palette: palette, cornerRadius: 28) {
            VStack(spacing: 14) {
                HStack(spacing: 12) {
                    if palette.isPixel3d {
                        JYPixel3DIcon(asset: "icon-3d-carlink.webp", size: 48)
                    } else {
                        JYBrandLiquidGlassBadge(size: 44)
                    }

                    VStack(alignment: .leading, spacing: 3) {
                        HStack(spacing: 6) {
                            Circle()
                                .fill(appState.isCasting ? palette.accentBright : appState.isRunning ? palette.emerald : palette.textSecondary.opacity(0.45))
                                .frame(width: 7, height: 7)
                            Text(statusText)
                                .font(.system(size: 12, weight: .medium))
                                .foregroundColor(palette.textSecondary)
                                .lineLimit(1)
                        }
                        HStack(spacing: 6) {
                            Text(appState.fixedURL)
                                .font(.system(size: 14, weight: .bold, design: .monospaced))
                                .foregroundColor(palette.textPrimary)
                                .lineLimit(1)
                                .minimumScaleFactor(0.72)
                            Button {
                                JYHaptics.tick()
                                showBillboard = true
                            } label: {
                                Text("大字")
                                    .font(.system(size: 10.5, weight: .semibold))
                                    .foregroundColor(palette.accentBright)
                                    .padding(.horizontal, 7)
                                    .padding(.vertical, 2)
                                    .background(Capsule().fill(palette.cardSubtle))
                                    .overlay(Capsule().strokeBorder(palette.border, lineWidth: 0.6))
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    .contentShape(Rectangle())
                    .onTapGesture {
                        appState.copyCarURL(appState.fixedURL, label: "车机网址")
                    }
                    .onLongPressGesture(minimumDuration: 0.42) {
                        JYHaptics.heavy()
                        appState.showTip(
                            title: "收藏一次，长期直连",
                            body: "车机首次输入请带 http://（不要用 https）。开启 iPhone 个人热点时地址永远固定为 http://172.20.10.1:\(appState.prefs.port)。"
                        )
                    }

                    Spacer(minLength: 4)

                    Button {
                        JYHaptics.heavy()
                        appState.toggleServer()
                    } label: {
                        Image(systemName: "power")
                            .font(.system(size: 18, weight: .bold))
                            .foregroundColor(appState.isRunning ? .white : palette.textPrimary)
                            .frame(width: 48, height: 48)
                            .background(
                                Circle().fill(
                                    appState.isRunning
                                        ? AnyShapeStyle(JYPalette.brandGradient)
                                        : AnyShapeStyle(palette.cardSubtle)
                                )
                            )
                            .overlay(
                                Circle().strokeBorder(
                                    appState.isRunning ? Color.white.opacity(0.28) : palette.border,
                                    lineWidth: 1
                                )
                            )
                    }
                    .buttonStyle(.plain)
                }

                Divider().opacity(0.18)

                HStack(spacing: 8) {
                    HStack(spacing: 6) {
                        Image(systemName: appState.hotspotActive ? "personalhotspot" : "network")
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundColor(appState.hotspotActive ? palette.emerald : palette.accentBright)
                        Text(appState.hotspotActive ? "热点直连 · 永久固定" : "备用 \(appState.directIPURL)")
                            .font(.system(size: 12, weight: .medium))
                            .foregroundColor(palette.textPrimary)
                            .lineLimit(1)
                        Spacer(minLength: 4)
                        Text(appState.hotspotActive ? "已就绪" : "复制")
                            .font(.system(size: 11.5, weight: .semibold))
                            .foregroundColor(appState.hotspotActive ? palette.emerald : palette.accentBright)
                    }
                    .padding(.horizontal, 12)
                    .padding(.vertical, 9)
                    .frame(maxWidth: .infinity)
                    .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(palette.cardSubtle))
                    .contentShape(Rectangle())
                    .onTapGesture {
                        if appState.hotspotActive {
                            appState.copyCarURL(appState.fixedURL, label: "热点固定网址")
                        } else {
                            appState.copyCarURL(appState.directIPURL, label: "备用直连地址")
                        }
                    }
                }
            }
            .padding(16)
        }
    }

    /// 黄金三段式 · 第二段：首屏双核心大磁贴（无多余图标方框，一屏直达）
    private var primaryCastTiles: some View {
        HStack(spacing: 12) {
            ZStack {
                JYCard(palette: palette, cornerRadius: 24) {
                    VStack(alignment: .leading, spacing: 8) {
                        HStack {
                            if palette.isPixel3d {
                                JYPixel3DIcon(asset: "icon-3d-cast.webp", size: 42)
                            } else {
                                Image(systemName: "rectangle.inset.filled.and.person.filled")
                                    .font(.system(size: 24, weight: .semibold))
                                    .foregroundColor(appState.isCasting ? .white : palette.accentBright)
                            }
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
                        Spacer(minLength: 14)
                        Text("全屏投屏")
                            .font(.system(size: 16.5, weight: .semibold))
                            .foregroundColor(appState.isCasting ? .white : palette.textPrimary)
                        Text(appState.isCasting ? "点此停止或管理" : "60fps 同步当前屏幕")
                            .font(.system(size: 12))
                            .foregroundColor(appState.isCasting ? .white.opacity(0.86) : palette.textSecondary)
                            .lineLimit(1)
                    }
                    .padding(16)
                    .frame(maxWidth: .infinity, minHeight: 124, alignment: .leading)
                    .background(
                        appState.isCasting
                            ? AnyView(RoundedRectangle(cornerRadius: 24, style: .continuous).fill(JYPalette.brandGradient))
                            : AnyView(Color.clear)
                    )
                }

                SystemBroadcastPickerOverlay(preferredExtension: AppMeta.broadcastBundleId)
            }

            Button {
                JYHaptics.confirm()
                appState.sendPhotoFrameCommand("enter")
            } label: {
                JYCard(palette: palette, cornerRadius: 24) {
                    VStack(alignment: .leading, spacing: 8) {
                        HStack {
                            if palette.isPixel3d {
                                JYPixel3DIcon(asset: "icon-3d-frame.webp", size: 42)
                            } else {
                                Image(systemName: "photo.on.rectangle.angled")
                                    .font(.system(size: 24, weight: .semibold))
                                    .foregroundColor(palette.emerald)
                            }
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
                        Spacer(minLength: 14)
                        Text("息屏相框")
                            .font(.system(size: 16.5, weight: .semibold))
                            .foregroundColor(palette.textPrimary)
                        Text("一键开启车机相框")
                            .font(.system(size: 12))
                            .foregroundColor(palette.textSecondary)
                            .lineLimit(1)
                    }
                    .padding(16)
                    .frame(maxWidth: .infinity, minHeight: 124, alignment: .leading)
                }
            }
            .buttonStyle(.plain)
            .simultaneousGesture(
                LongPressGesture(minimumDuration: 0.42).onEnded { _ in
                    JYHaptics.heavy()
                    appState.showTip(
                        title: "车机息屏相框",
                        body: "轻触立即让车机进入大时钟相框模式，支持照片与视频轮播、黑胶音乐控制和防烧屏保护。"
                    )
                }
            )
        }
    }

    /// 黄金三段式 · 第三段：单手 4 格高频遥控条（声音 / 保活 / 下一张相框 / 帮助）
    private var quickControlStrip: some View {
        let isCarAudio = (appState.audioRoute == "car")
        let keepAlive = appState.prefs.keepBackgroundAlive

        return HStack(spacing: 8) {
            quickTile(
                icon: isCarAudio ? "speaker.wave.2.fill" : "airpodspro",
                pixel3dAsset: "icon-3d-speaker.webp",
                title: "声音",
                value: isCarAudio ? "车机出声" : "手机蓝牙",
                active: isCarAudio,
                tip: "在车机出声与手机/车载蓝牙之间一键切换，并与车机页面实时同步。"
            ) {
                appState.toggleAudioRoute()
            }

            quickTile(
                icon: "bolt.shield.fill",
                pixel3dAsset: "icon-3d-screenoff.webp",
                title: "保活",
                value: keepAlive ? "已开启" : "已关闭",
                active: keepAlive,
                tip: "开启后切导航、听音乐或锁屏时，保持与车机连接不断开。"
            ) {
                JYHaptics.tick()
                var next = appState.prefs
                next.keepBackgroundAlive.toggle()
                appState.updatePrefs(next)
                appState.showToast(next.keepBackgroundAlive ? "已开启后台保活" : "已关闭后台保活")
            }

            quickTile(
                icon: "forward.frame.fill",
                pixel3dAsset: "icon-3d-quality.webp",
                title: "切壁纸",
                value: "下一张",
                active: false,
                tip: "远程切换车机相框与座舱的下一张壁纸。"
            ) {
                JYHaptics.tick()
                appState.sendPhotoFrameCommand("next")
            }

            quickTile(
                icon: "questionmark.circle",
                pixel3dAsset: "icon-3d-compass.webp",
                title: "帮助",
                value: "自救指南",
                active: false,
                tip: "打开场景化帮助中心，快速定位连车、声音与画质问题。"
            ) {
                JYHaptics.tick()
                onShowTutorial()
            }
        }
    }

    private func quickTile(icon: String, pixel3dAsset: String, title: String, value: String, active: Bool, tip: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            JYCard(palette: palette, cornerRadius: 20) {
                VStack(spacing: 5) {
                    if palette.isPixel3d {
                        JYPixel3DIcon(asset: pixel3dAsset, size: 32)
                    } else {
                        Image(systemName: icon)
                            .font(.system(size: 19, weight: .semibold))
                            .foregroundColor(active ? palette.accentBright : palette.textPrimary)
                    }
                    Text(title)
                        .font(.system(size: 12.5, weight: .semibold))
                        .foregroundColor(palette.textPrimary)
                        .lineLimit(1)
                    Text(value)
                        .font(.system(size: 10.5))
                        .foregroundColor(active ? palette.accentBright : palette.textSecondary)
                        .lineLimit(1)
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, 11)
                .padding(.horizontal, 4)
                .background(
                    RoundedRectangle(cornerRadius: 20, style: .continuous)
                        .fill(active ? palette.accent.opacity(palette.isDark ? 0.22 : 0.12) : Color.clear)
                )
            }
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

    private var quickLinksCard: some View {
        JYCard(palette: palette, cornerRadius: 24) {
            Button {
                JYHaptics.tick()
                onJumpTab(1)
            } label: {
                HStack(spacing: 14) {
                    Image(systemName: "sparkles.rectangle.stack")
                        .font(.system(size: 21, weight: .semibold))
                        .foregroundColor(palette.accentBright)
                    VStack(alignment: .leading, spacing: 2) {
                        Text("定制座舱主题与影音")
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundColor(palette.textPrimary)
                        Text("五套外观 · 壁纸相册 · 本地影音与扩展")
                            .font(.system(size: 12))
                            .foregroundColor(palette.textSecondary)
                            .lineLimit(1)
                    }
                    Spacer()
                    Image(systemName: "chevron.right")
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundColor(palette.textSecondary)
                }
                .padding(.horizontal, 16)
                .padding(.vertical, 14)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
        }
    }
}
