import SwiftUI

public struct MainTabView: View {
    @EnvironmentObject private var appState: AppState
    @Environment(\.colorScheme) private var systemScheme
    @State private var selectedTab: Int = 0
    @State private var showTutorial: Bool = false
    @State private var showOnboardingReplay: Bool = false

    public init() {}

    public var body: some View {
        let palette = JYPalette.resolve(appTheme: appState.prefs.appTheme, systemScheme: systemScheme)
        ZStack(alignment: .top) {
            if palette.isPixel3d {
                JYPixel3DBackdrop(isDark: palette.isDark)
            } else {
                LinearGradient(colors: [palette.bgTop, palette.bgBottom], startPoint: .topLeading, endPoint: .bottomTrailing)
                    .ignoresSafeArea()
            }

            VStack(spacing: 0) {
                TabView(selection: $selectedTab) {
                    DashboardTab(
                        palette: palette,
                        onJumpTab: { target in
                            withAnimation(.spring(response: 0.32, dampingFraction: 0.86)) {
                                selectedTab = target
                            }
                        },
                        onShowTutorial: { showTutorial = true }
                    )
                    .tag(0)

                    PortalThemeTab(palette: palette)
                        .tag(1)

                    SecurityAboutTab(
                        palette: palette,
                        onShowTutorial: { showTutorial = true },
                        onReplayOnboarding: { showOnboardingReplay = true }
                    )
                    .tag(2)
                }
                .tabViewStyle(.page(indexDisplayMode: .never))
                .onChange(of: selectedTab) { _ in
                    JYHaptics.tick()
                    if appState.activeTip != nil {
                        appState.dismissTip()
                    }
                }

                floatingTabBar(palette: palette)
            }

            if let tip = appState.activeTip {
                Color.black.opacity(0.001)
                    .ignoresSafeArea()
                    .onTapGesture {
                        appState.dismissTip()
                    }
                JYTipFloatingCard(tip: tip, palette: palette) {
                    appState.dismissTip()
                }
                .padding(.top, 14)
                .transition(.move(edge: .top).combined(with: .opacity))
                .zIndex(20)
            }

            if let toast = appState.toastMessage {
                let dotColor: Color = appState.toastTone == "warn"
                    ? palette.danger
                    : appState.toastTone == "success"
                        ? palette.emerald
                        : palette.accentBright
                HStack(spacing: 8) {
                    Circle()
                        .fill(dotColor)
                        .frame(width: 8, height: 8)
                        .shadow(color: dotColor.opacity(0.65), radius: 5)
                    Text(toast)
                        .font(.system(size: 13.5, weight: .semibold))
                        .foregroundColor(palette.textPrimary)
                        .lineLimit(2)
                }
                .padding(.horizontal, 18)
                .padding(.vertical, 10)
                .background(
                    Capsule()
                        .fill(palette.isDark ? Color(red: 0.08, green: 0.10, blue: 0.17).opacity(0.94) : Color.white.opacity(0.96))
                )
                .overlay(Capsule().strokeBorder(palette.border, lineWidth: 1))
                .shadow(color: Color.black.opacity(palette.isDark ? 0.42 : 0.14), radius: 18, y: 8)
                .padding(.top, 12)
                .onTapGesture {
                    appState.dismissToast()
                }
                .transition(.move(edge: .top).combined(with: .opacity))
                .zIndex(30)
            }
        }
        .preferredColorScheme(preferredScheme)
        .animation(.spring(response: 0.3, dampingFraction: 0.85), value: appState.toastMessage)
        .animation(.spring(response: 0.28, dampingFraction: 0.86), value: appState.activeTip)
        .fullScreenCover(
            isPresented: Binding(
                get: { appState.needsPrivacyConsent || showOnboardingReplay },
                set: { presented in
                    if !presented { showOnboardingReplay = false }
                }
            )
        ) {
            JYOnboardingView(
                isReplay: showOnboardingReplay && !appState.needsPrivacyConsent,
                onComplete: {
                    showOnboardingReplay = false
                    if appState.needsPrivacyConsent {
                        appState.acceptPrivacy()
                    }
                }
            )
            .environmentObject(appState)
            .interactiveDismissDisabled(appState.needsPrivacyConsent)
        }
        .sheet(isPresented: $showTutorial) {
            TutorialSheetView(palette: palette)
                .environmentObject(appState)
                .presentationDetents([.large])
                .presentationDragIndicator(.visible)
        }
    }

    private var preferredScheme: ColorScheme? {
        switch appState.prefs.appTheme {
        case "light": return .light
        case "dark", "amoled", "frost": return .dark
        default: return nil
        }
    }

    private func floatingTabBar(palette: JYPalette) -> some View {
        let items: [(Int, String, String)] = [
            (0, "连接", "dot.radiowaves.left.and.right"),
            (1, "座舱", "square.grid.2x2"),
            (2, "设置", "slider.horizontal.3")
        ]
        return HStack(spacing: 6) {
            ForEach(items, id: \.0) { idx, title, icon in
                let active = selectedTab == idx
                Button {
                    withAnimation(.spring(response: 0.32, dampingFraction: 0.86)) {
                        selectedTab = idx
                    }
                } label: {
                    HStack(spacing: 6) {
                        Image(systemName: icon)
                            .font(.system(size: 15, weight: .semibold))
                        Text(title)
                            .font(.system(size: 13.5, weight: .semibold))
                    }
                    .foregroundColor(active ? .white : palette.textSecondary)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 10)
                    .background(
                        Capsule()
                            .fill(active ? palette.accent : Color.clear)
                    )
                }
                .buttonStyle(.plain)
            }
        }
        .padding(6)
        .background(Capsule().fill(palette.cardBg))
        .overlay(Capsule().strokeBorder(palette.border, lineWidth: 1.0))
        .shadow(color: Color.black.opacity(palette.isDark ? 0.30 : 0.08), radius: 16, y: 6)
        .padding(.horizontal, 16)
        .padding(.vertical, 8)
    }
}

// MARK: - 4-Step Interactive Flagship Onboarding (Parity with Android v2.0.0)

private struct JYOnboardingView: View {
    @EnvironmentObject private var appState: AppState
    @Environment(\.colorScheme) private var systemScheme

    let isReplay: Bool
    let onComplete: () -> Void

    @State private var step: Int = 0
    @State private var preferHotspot: Bool = true
    @State private var copiedHint: Bool = false

    private let totalSteps = 4

    var body: some View {
        let palette = JYPalette.resolve(appTheme: appState.prefs.appTheme, systemScheme: systemScheme)
        ZStack {
            LinearGradient(colors: [palette.bgTop, palette.bgBottom], startPoint: .topLeading, endPoint: .bottomTrailing)
                .ignoresSafeArea()

            VStack(spacing: 0) {
                // Top progress & skip (replay only)
                HStack(spacing: 8) {
                    ForEach(0..<totalSteps, id: \.self) { idx in
                        Capsule()
                            .fill(idx <= step ? palette.accentBright : palette.border)
                            .frame(height: 4)
                    }
                    if isReplay {
                        Button("跳过") {
                            JYHaptics.tick()
                            onComplete()
                        }
                        .font(.system(size: 13, weight: .medium))
                        .foregroundColor(palette.textSecondary)
                        .padding(.leading, 8)
                    }
                }
                .padding(.horizontal, 24)
                .padding(.top, 16)
                .padding(.bottom, 12)

                // Interactive step stage
                TabView(selection: $step) {
                    welcomeStep(palette: palette).tag(0)
                    connectStep(palette: palette).tag(1)
                    themeStep(palette: palette).tag(2)
                    readyStep(palette: palette).tag(3)
                }
                .tabViewStyle(.page(indexDisplayMode: .never))
                .animation(.spring(response: 0.36, dampingFraction: 0.86), value: step)

                // Bottom CTA bar
                HStack(spacing: 12) {
                    if step > 0 {
                        Button {
                            JYHaptics.tick()
                            withAnimation(.spring(response: 0.34, dampingFraction: 0.86)) {
                                step -= 1
                            }
                        } label: {
                            Text("上一步")
                                .font(.system(size: 15, weight: .semibold))
                                .foregroundColor(palette.textPrimary)
                                .padding(.horizontal, 20)
                                .padding(.vertical, 14)
                                .background(Capsule().fill(palette.cardSubtle))
                        }
                        .buttonStyle(.plain)
                    }

                    Button {
                        if step < totalSteps - 1 {
                            JYHaptics.tick()
                            withAnimation(.spring(response: 0.34, dampingFraction: 0.86)) {
                                step += 1
                            }
                        } else {
                            JYHaptics.confirm()
                            onComplete()
                        }
                    } label: {
                        Text(primaryButtonTitle)
                            .font(.system(size: 16, weight: .semibold))
                            .foregroundColor(.white)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 14)
                            .background(Capsule().fill(JYPalette.brandGradient))
                    }
                    .buttonStyle(.plain)
                }
                .padding(.horizontal, 24)
                .padding(.top, 8)
                .padding(.bottom, 22)
            }
        }
    }

    private var primaryButtonTitle: String {
        switch step {
        case 0: return "开始体验"
        case 1, 2: return "继续"
        default: return isReplay ? "完成引导" : "开启互联座舱"
        }
    }

    private func welcomeStep(palette: JYPalette) -> some View {
        VStack(spacing: 18) {
            Spacer()
            JYBrandLiquidGlassBadge(size: 72)

            if let hero = JYBrandAssets.jiyue07HeroImage() {
                Image(uiImage: hero)
                    .resizable()
                    .scaledToFit()
                    .frame(maxWidth: 290, maxHeight: 124)
                    .shadow(color: JYPalette.brandPurple.opacity(0.30), radius: 18, y: 10)
            }

            VStack(spacing: 6) {
                Text("JY Cast")
                    .font(JYBrandAssets.jiduFont(size: 32, weight: .bold))
                    .foregroundColor(palette.textPrimary)
                Text("手机与车机，从此融为一体")
                    .font(.system(size: 16))
                    .foregroundColor(palette.textSecondary)
            }

            HStack(spacing: 8) {
                ForEach(["本地直连", "60fps 流畅", "免费开源"], id: \.self) { tag in
                    Text(tag)
                        .font(.system(size: 12.5, weight: .semibold))
                        .foregroundColor(palette.textPrimary)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 9)
                        .background(Capsule().fill(palette.cardBg))
                        .overlay(Capsule().strokeBorder(palette.border, lineWidth: 0.9))
                }
            }
            .padding(.horizontal, 24)

            Text("画面与文件仅在本地传输 · 请在驻车或由副驾操作")
                .font(.system(size: 12))
                .foregroundColor(palette.textSecondary)
                .multilineTextAlignment(.center)
                .padding(.horizontal, 24)
            Spacer()
        }
    }

    private func connectStep(palette: JYPalette) -> some View {
        let hotspotURL = "http://172.20.10.1:\(appState.prefs.port)"
        let wifiURL = "http://\(appState.network.bonjourHost):\(appState.prefs.port)"
        let activeURL = preferHotspot ? hotspotURL : wifiURL

        return VStack(alignment: .leading, spacing: 18) {
            Spacer(minLength: 10)
            VStack(alignment: .leading, spacing: 6) {
                Text("收藏一次，永不换网址")
                    .font(.system(size: 24, weight: .bold))
                    .foregroundColor(palette.textPrimary)
                Text("选择你最常用的连接方式，车机浏览器收藏后下次直接打开。")
                    .font(.system(size: 14))
                    .foregroundColor(palette.textSecondary)
            }

            VStack(spacing: 10) {
                modeCard(
                    title: "个人热点直连（推荐）",
                    subtitle: "打开 iPhone 个人热点让车机连接，地址永远不变",
                    url: hotspotURL,
                    selected: preferHotspot,
                    palette: palette
                ) {
                    JYHaptics.tick()
                    preferHotspot = true
                    copiedHint = false
                }

                modeCard(
                    title: "连接同一 Wi-Fi",
                    subtitle: "车机和手机连同一无线网，直接用固定名称访问",
                    url: wifiURL,
                    selected: !preferHotspot,
                    palette: palette
                ) {
                    JYHaptics.tick()
                    preferHotspot = false
                    copiedHint = false
                }
            }

            Button {
                appState.copyCarURL(activeURL, label: "固定网址")
                copiedHint = true
            } label: {
                HStack(spacing: 8) {
                    Image(systemName: copiedHint ? "checkmark.circle.fill" : "doc.on.doc")
                    Text(copiedHint ? "已复制 \(activeURL)" : "复制当前推荐网址")
                        .font(.system(size: 14, weight: .semibold))
                        .lineLimit(1)
                }
                .foregroundColor(copiedHint ? palette.emerald : palette.accentBright)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 12)
                .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(palette.cardSubtle))
            }
            .buttonStyle(.plain)

            Spacer()
        }
        .padding(.horizontal, 24)
    }

    private func themeStep(palette: JYPalette) -> some View {
        let themes: [(String, String, Color, Color, Bool)] = [
            ("frost", "雾影琉璃", Color(red: 0.14, green: 0.13, blue: 0.28), Color(red: 0.08, green: 0.10, blue: 0.19), true),
            ("light", "冰透凝霜", Color(red: 0.94, green: 0.96, blue: 0.99), Color(red: 0.87, green: 0.90, blue: 0.97), false),
            ("dark", "曜夜光场", Color(red: 0.09, green: 0.07, blue: 0.20), Color(red: 0.04, green: 0.05, blue: 0.10), true),
            ("amoled", "纯黑省电", .black, Color(red: 0.05, green: 0.05, blue: 0.08), true),
            ("pixel3d", "奇境像素", Color(red: 0.36, green: 0.62, blue: 0.92), Color(red: 0.85, green: 0.88, blue: 0.95), false)
        ]
        let currentKey = themes.contains(where: { $0.0 == appState.prefs.appTheme }) ? appState.prefs.appTheme : "frost"
        let currentTheme = themes.first(where: { $0.0 == currentKey }) ?? themes[0]

        return VStack(alignment: .leading, spacing: 18) {
            Spacer(minLength: 10)
            VStack(alignment: .leading, spacing: 6) {
                Text("挑选座舱氛围")
                    .font(.system(size: 24, weight: .bold))
                    .foregroundColor(palette.textPrimary)
                Text("手机与车机实时同步，随时可以切换。")
                    .font(.system(size: 14))
                    .foregroundColor(palette.textSecondary)
            }

            // 复用高保真 ROBO OS 2.0 实时迷你车机预览窗
            JYMiniCockpitPreview(
                themeKey: currentKey,
                systemIsDark: systemScheme == .dark,
                wallpaperLabel: "默认光场",
                overlayLabel: "纯净底图",
                showClock: appState.prefs.portalConfig.showClock
            )

            LazyVGrid(columns: [GridItem(.flexible(), spacing: 10), GridItem(.flexible(), spacing: 10)], spacing: 10) {
                ForEach(themes, id: \.0) { key, label, top, _, _ in
                    let selected = currentKey == key
                    Button {
                        JYHaptics.tick()
                        var next = appState.prefs
                        next.appTheme = key
                        next.portalConfig.theme = key
                        appState.updatePrefs(next)
                    } label: {
                        HStack(spacing: 8) {
                            Circle()
                                .fill(top)
                                .frame(width: 16, height: 16)
                                .overlay(Circle().strokeBorder(Color.white.opacity(0.35), lineWidth: 1))
                            Text(label)
                                .font(.system(size: 13.5, weight: .semibold))
                                .foregroundColor(selected ? .white : palette.textPrimary)
                            Spacer()
                        }
                        .padding(.horizontal, 14)
                        .padding(.vertical, 12)
                        .background(
                            RoundedRectangle(cornerRadius: 16, style: .continuous)
                                .fill(selected ? palette.accent : palette.cardBg)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: 16, style: .continuous)
                                .strokeBorder(selected ? palette.accentBright : palette.border, lineWidth: 1)
                        )
                    }
                    .buttonStyle(.plain)
                }
            }

            Spacer()
        }
        .padding(.horizontal, 24)
    }

    private func readyStep(palette: JYPalette) -> some View {
        let themeName: String
        switch appState.prefs.appTheme {
        case "light": themeName = "冰透凝霜"
        case "dark": themeName = "曜夜光场"
        case "amoled": themeName = "纯黑省电"
        case "pixel3d": themeName = "奇境像素 3D"
        default: themeName = "雾影琉璃"
        }

        return VStack(spacing: 22) {
            Spacer()
            JYBrandLiquidGlassBadge(size: 76)

            VStack(spacing: 8) {
                Text("一切就绪")
                    .font(JYBrandAssets.jiduFont(size: 28, weight: .bold))
                    .foregroundColor(palette.textPrimary)
                Text("开启座舱后，在车机浏览器打开下方网址即可。")
                    .font(.system(size: 14))
                    .foregroundColor(palette.textSecondary)
                    .multilineTextAlignment(.center)
                    .padding(.horizontal, 12)
            }

            VStack(spacing: 12) {
                summaryRow(label: "推荐网址", value: preferHotspot ? "http://172.20.10.1:\(appState.prefs.port)" : appState.fixedURL, palette: palette)
                Divider().opacity(0.22)
                summaryRow(label: "座舱主题", value: themeName, palette: palette)
            }
            .padding(16)
            .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(palette.cardBg))
            .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(palette.border, lineWidth: 1))
            .padding(.horizontal, 24)

            Spacer()
        }
    }

    private func featureLine(icon: String, color: Color, text: String, palette: JYPalette) -> some View {
        HStack(spacing: 10) {
            Image(systemName: icon)
                .font(.system(size: 14, weight: .semibold))
                .foregroundColor(color)
                .frame(width: 24)
            Text(text)
                .font(.system(size: 13.5))
                .foregroundColor(palette.textPrimary)
        }
    }

    private func modeCard(title: String, subtitle: String, url: String, selected: Bool, palette: JYPalette, onTap: @escaping () -> Void) -> some View {
        Button(action: onTap) {
            VStack(alignment: .leading, spacing: 6) {
                HStack {
                    Text(title)
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundColor(palette.textPrimary)
                    Spacer()
                    Image(systemName: selected ? "checkmark.circle.fill" : "circle")
                        .foregroundColor(selected ? palette.accentBright : palette.textSecondary)
                }
                Text(subtitle)
                    .font(.system(size: 12.5))
                    .foregroundColor(palette.textSecondary)
                Text(url)
                    .font(.system(size: 13, weight: .semibold, design: .monospaced))
                    .foregroundColor(palette.accentBright)
                    .padding(.top, 2)
            }
            .padding(15)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(palette.cardBg))
            .overlay(
                RoundedRectangle(cornerRadius: 20, style: .continuous)
                    .strokeBorder(selected ? palette.accentBright : palette.border, lineWidth: selected ? 1.5 : 1)
            )
        }
        .buttonStyle(.plain)
    }

    private func miniTile(title: String, dark: Bool, highlight: Bool) -> some View {
        RoundedRectangle(cornerRadius: 12, style: .continuous)
            .fill(highlight ? AnyShapeStyle(JYPalette.brandGradient) : AnyShapeStyle(dark ? Color.white.opacity(0.11) : Color.white.opacity(0.86)))
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .overlay(
                Text(title)
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundColor(highlight ? .white : (dark ? .white : Color(red: 0.08, green: 0.09, blue: 0.12)))
            )
    }

    private func summaryRow(label: String, value: String, palette: JYPalette) -> some View {
        HStack {
            Text(label)
                .font(.system(size: 13))
                .foregroundColor(palette.textSecondary)
            Spacer()
            Text(value)
                .font(.system(size: 13.5, weight: .semibold, design: .monospaced))
                .foregroundColor(palette.textPrimary)
                .lineLimit(1)
        }
    }
}
