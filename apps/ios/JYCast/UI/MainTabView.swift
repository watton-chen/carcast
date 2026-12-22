import SwiftUI

public struct MainTabView: View {
    @EnvironmentObject private var appState: AppState
    @Environment(\.colorScheme) private var systemScheme
    @State private var selectedTab: Int = 0
    @State private var showTutorial: Bool = false

    public init() {}

    public var body: some View {
        let palette = JYPalette.resolve(appTheme: appState.prefs.appTheme, systemScheme: systemScheme)
        ZStack(alignment: .top) {
            LinearGradient(colors: [palette.bgTop, palette.bgBottom], startPoint: .topLeading, endPoint: .bottomTrailing)
                .ignoresSafeArea()

            VStack(spacing: 0) {
                // 对齐 Android v1.16.0+：精简 3-Tab（连接 / 座舱 / 设置），支持原生左右横划切页 + 震动反馈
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

                    SecurityAboutTab(palette: palette, onShowTutorial: { showTutorial = true })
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

            // 长按 Tips 浮层（点击空白自动关闭）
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
                Text(toast)
                    .font(.system(size: 13.5, weight: .semibold))
                    .foregroundColor(.white)
                    .padding(.horizontal, 18)
                    .padding(.vertical, 10)
                    .background(Capsule().fill(Color.black.opacity(0.84)))
                    .overlay(Capsule().strokeBorder(Color.white.opacity(0.20), lineWidth: 1))
                    .padding(.top, 12)
                    .transition(.move(edge: .top).combined(with: .opacity))
                    .zIndex(30)
            }
        }
        .preferredColorScheme(preferredScheme)
        .animation(.spring(response: 0.3, dampingFraction: 0.85), value: appState.toastMessage)
        .animation(.spring(response: 0.28, dampingFraction: 0.86), value: appState.activeTip)
        .sheet(isPresented: Binding(get: { appState.needsPrivacyConsent }, set: { _ in })) {
            privacyConsentSheet(palette: palette)
                .interactiveDismissDisabled(true)
        }
        .sheet(isPresented: $showTutorial) {
            TutorialSheetView(palette: palette)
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
            (2, "设置", "shield.lefthalf.filled")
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
                    .foregroundColor(active ? (palette.isDark && appState.prefs.appTheme == "frost" ? Color(red: 0.06, green: 0.09, blue: 0.16) : .white) : palette.textSecondary)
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
        .overlay(Capsule().strokeBorder(palette.border, lineWidth: 1.2))
        .shadow(color: Color.black.opacity(palette.isDark ? 0.35 : 0.10), radius: 18, y: 8)
        .padding(.horizontal, 16)
        .padding(.vertical, 8)
    }

    private func privacyConsentSheet(palette: JYPalette) -> some View {
        VStack(alignment: .leading, spacing: 18) {
            HStack(spacing: 12) {
                ZStack {
                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                        .fill(LinearGradient(colors: [Color(red: 0.22, green: 0.74, blue: 0.97), Color(red: 0.31, green: 0.27, blue: 0.90)], startPoint: .topLeading, endPoint: .bottomTrailing))
                        .frame(width: 48, height: 48)
                    BrandWingMark(size: 30)
                }
                VStack(alignment: .leading, spacing: 2) {
                    Text("欢迎使用 JY Cast")
                        .font(.system(size: 20, weight: .bold))
                        .foregroundColor(palette.textPrimary)
                    Text("纯局域网车机互联座舱 · v\(AppMeta.versionName)")
                        .font(.system(size: 12.5))
                        .foregroundColor(palette.textSecondary)
                }
            }

            VStack(alignment: .leading, spacing: 10) {
                Text("• 零云端纯局域网：所有投屏画面、照片/视频壁纸、本地影音文件与控制指令仅在 iPhone 与车机同一局域网内点对点直连，不上传任何云端服务器。")
                Text("• 固定网址与本地权限：使用 iPhone 个人热点时提供恒定网址 http://172.20.10.1:8889；同局域网 Wi-Fi 下通过官方 Bonjour 提供固定 .local 域名。")
                Text("• 行车安全红线：车辆行驶期间驾驶员严禁操作手机投屏、浏览网页或观看视频，请仅在安全驻车或由副驾/后排操作。")
                    .foregroundColor(palette.accentBright)
            }
            .font(.system(size: 13.5))
            .foregroundColor(palette.textSecondary)
            .lineSpacing(4)

            Spacer()

            Button {
                JYHaptics.confirm()
                appState.acceptPrivacy()
            } label: {
                Text("同意并开启车机互联")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundColor(.white)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 14)
                    .background(
                        Capsule().fill(
                            LinearGradient(colors: [Color(red: 0.22, green: 0.74, blue: 0.97), Color(red: 0.31, green: 0.27, blue: 0.90)], startPoint: .leading, endPoint: .trailing)
                        )
                    )
            }
            .buttonStyle(.plain)
        }
        .padding(24)
        .background(LinearGradient(colors: [palette.bgTop, palette.bgBottom], startPoint: .topLeading, endPoint: .bottomTrailing).ignoresSafeArea())
    }
}
