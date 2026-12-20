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
                Group {
                    switch selectedTab {
                    case 0:
                        DashboardTab(palette: palette, onJumpTab: { selectedTab = $0 }, onShowTutorial: { showTutorial = true })
                    case 1:
                        PortalThemeTab(palette: palette)
                    case 2:
                        MediaLibraryTab(palette: palette)
                    default:
                        SecurityAboutTab(palette: palette, onShowTutorial: { showTutorial = true })
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)

                floatingTabBar(palette: palette)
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
            }
        }
        .preferredColorScheme(preferredScheme)
        .animation(.spring(response: 0.3, dampingFraction: 0.85), value: appState.toastMessage)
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
            (0, "智联", "dot.radiowaves.left.and.right"),
            (1, "页面", "square.grid.2x2"),
            (2, "影音", "play.rectangle.on.rectangle"),
            (3, "我的", "shield.lefthalf.filled")
        ]
        return HStack(spacing: 6) {
            ForEach(items, id: \.0) { idx, title, icon in
                let active = selectedTab == idx
                Button {
                    selectedTab = idx
                } label: {
                    HStack(spacing: 6) {
                        Image(systemName: icon)
                            .font(.system(size: 15, weight: .semibold))
                        Text(title)
                            .font(.system(size: 13, weight: .semibold))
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
                    BrandWingMark(size: 32)
                }
                VStack(alignment: .leading, spacing: 2) {
                    Text("欢迎使用 JY Cast for iOS")
                        .font(.system(size: 20, weight: .bold))
                        .foregroundColor(palette.textPrimary)
                    Text("纯局域网直连 · 零云端服务器 · 零第三方统计")
                        .font(.system(size: 12.5))
                        .foregroundColor(palette.textSecondary)
                }
            }

            VStack(alignment: .leading, spacing: 10) {
                Text("1. 隐私保护承诺：本软件仅在您的 iPhone 与车机同一局域网 / 个人热点内直连通信，所有照片、视频壁纸与投屏画面均不上传任何云端。")
                Text("2. 行车安全红线：车辆行驶期间，驾驶员严禁操作投屏、浏览网页或观看视频；请在安全驻车（P 挡）或由副驾乘客操作。")
                    .foregroundColor(palette.accentBright)
                    .fontWeight(.medium)
                Text("3. iOS 平台说明：系统全屏镜像通过 Apple 原生 ReplayKit 实现（60fps 硬件 H.264）；受 iOS 系统沙盒限制，不支持远程触摸反控其他 App。")
            }
            .font(.system(size: 13.5))
            .foregroundColor(palette.textPrimary)
            .lineSpacing(4)

            Spacer()

            Button {
                appState.acceptPrivacy()
            } label: {
                Text("我已阅读并同意继续")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundColor(.white)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 14)
                    .background(
                        Capsule().fill(LinearGradient(colors: [Color(red: 0.22, green: 0.74, blue: 0.97), Color(red: 0.31, green: 0.27, blue: 0.90)], startPoint: .leading, endPoint: .trailing))
                    )
            }
            .buttonStyle(.plain)
        }
        .padding(24)
        .background(LinearGradient(colors: [palette.bgTop, palette.bgBottom], startPoint: .topLeading, endPoint: .bottomTrailing).ignoresSafeArea())
    }
}
