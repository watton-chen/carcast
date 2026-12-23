import SwiftUI

public struct SecurityAboutTab: View {
    @EnvironmentObject private var appState: AppState
    public let palette: JYPalette
    public let onShowTutorial: () -> Void
    public let onReplayOnboarding: () -> Void

    @State private var showAdvancedSheet: Bool = false

    public init(
        palette: JYPalette,
        onShowTutorial: @escaping () -> Void,
        onReplayOnboarding: @escaping () -> Void = {}
    ) {
        self.palette = palette
        self.onShowTutorial = onShowTutorial
        self.onReplayOnboarding = onReplayOnboarding
    }

    public var body: some View {
        ScrollView(showsIndicators: false) {
            VStack(alignment: .leading, spacing: 14) {
                Text("设置")
                    .font(.system(size: 27, weight: .bold))
                    .foregroundColor(palette.textPrimary)

                // 1. 常用设置
                sectionLabel("常用设置")
                JYCard(palette: palette) {
                    VStack(alignment: .leading, spacing: 14) {
                        JYSwitchRow(
                            title: "访问安全码",
                            subtitle: "防止公共网络下他人误连",
                            tip: "开启后，车机访问时需要输入 6 位安全码，或使用复制的一键链接自动验证。",
                            palette: palette,
                            isOn: Binding(
                                get: { appState.prefs.pinEnabled },
                                set: { v in
                                    var next = appState.prefs
                                    next.pinEnabled = v
                                    appState.updatePrefs(next)
                                }
                            ),
                            onShowTip: { appState.showTip(title: $0, body: $1) }
                        )

                        if appState.prefs.pinEnabled {
                            HStack {
                                Text(appState.prefs.accessPin)
                                    .font(.system(size: 22, weight: .bold, design: .monospaced))
                                    .kerning(4)
                                    .foregroundColor(palette.accentBright)
                                Spacer()
                                Button("复制") {
                                    appState.copyToClipboard(appState.prefs.accessPin, tip: "已复制安全码")
                                }
                                .font(.system(size: 12.5, weight: .semibold))
                                .padding(.horizontal, 12)
                                .padding(.vertical, 7)
                                .background(Capsule().fill(palette.cardSubtle))
                                Button("换一个") {
                                    JYHaptics.confirm()
                                    var next = appState.prefs
                                    next.accessPin = SecurityGuard.generatePin(digits: 6)
                                    appState.updatePrefs(next)
                                    appState.showToast("已更换安全码")
                                }
                                .font(.system(size: 12.5, weight: .semibold))
                                .padding(.horizontal, 12)
                                .padding(.vertical, 7)
                                .background(Capsule().fill(palette.cardSubtle))
                            }
                        }

                        Divider().opacity(0.22)

                        JYSwitchRow(
                            title: "投屏时保持常亮",
                            subtitle: "防止手机息屏中断连接",
                            tip: "仅在服务运行且 App 位于前台时保持常亮，退出后自动恢复系统锁屏。",
                            palette: palette,
                            isOn: Binding(
                                get: { appState.prefs.keepScreenOn },
                                set: { v in
                                    var next = appState.prefs
                                    next.keepScreenOn = v
                                    appState.updatePrefs(next)
                                }
                            ),
                            onShowTip: { appState.showTip(title: $0, body: $1) }
                        )
                    }
                    .padding(16)
                }

                // 2. 高级与问题排查（按需展开）
                sectionLabel("高级与排查")
                JYCard(palette: palette) {
                    Button {
                        JYHaptics.tick()
                        showAdvancedSheet = true
                    } label: {
                        HStack(spacing: 12) {
                            Image(systemName: "wrench.and.screwdriver.fill")
                                .font(.system(size: 16, weight: .semibold))
                                .foregroundColor(palette.accentBright)
                                .frame(width: 34, height: 34)
                                .background(RoundedRectangle(cornerRadius: 10, style: .continuous).fill(palette.accent.opacity(0.14)))
                            VStack(alignment: .leading, spacing: 2) {
                                Text("画面异常兜底")
                                    .font(.system(size: 14.5, weight: .semibold))
                                    .foregroundColor(palette.textPrimary)
                                Text("老款车机黑屏时的兼容模式地址")
                                    .font(.system(size: 12))
                                    .foregroundColor(palette.textSecondary)
                                    .lineLimit(1)
                            }
                            Spacer()
                            Image(systemName: "chevron.right")
                                .font(.system(size: 12, weight: .semibold))
                                .foregroundColor(palette.textSecondary)
                        }
                        .padding(14)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                }

                // 3. 帮助与关于
                sectionLabel("帮助与关于")
                JYCard(palette: palette) {
                    VStack(alignment: .leading, spacing: 0) {
                        actionRow(icon: "book.pages", color: Color.orange, title: "使用指南", subtitle: "固定网址与投屏步骤") {
                            onShowTutorial()
                        }
                        Divider().opacity(0.22).padding(.leading, 56)
                        actionRow(icon: "sparkles", color: palette.accentBright, title: "重温新手引导", subtitle: "重新查看连接与主题引导") {
                            onReplayOnboarding()
                        }
                        Divider().opacity(0.22)
                        VStack(alignment: .leading, spacing: 8) {
                            HStack {
                                Text("JY Cast")
                                    .font(.system(size: 14.5, weight: .bold))
                                    .foregroundColor(palette.textPrimary)
                                Spacer()
                                Text("v\(AppMeta.versionName) (\(AppMeta.versionCode))")
                                    .font(.system(size: 12, weight: .semibold, design: .monospaced))
                                    .foregroundColor(palette.textSecondary)
                            }
                            Text("所有画面、照片与本地文件仅在手机和车机之间本地直连，不上传任何云端服务器。")
                            Text("受 iOS 系统安全限制，暂不支持在车机上反向触控手机其他应用。")
                            Text("行车期间请勿操作投屏或观看视频，请仅在安全驻车或由副驾使用。")
                                .foregroundColor(palette.accentBright)
                        }
                        .font(.system(size: 12))
                        .foregroundColor(palette.textSecondary)
                        .lineSpacing(3)
                        .padding(14)
                    }
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 10)
            .padding(.bottom, 18)
        }
        .sheet(isPresented: $showAdvancedSheet) {
            CompatAdvancedSheet(palette: palette)
                .environmentObject(appState)
        }
    }

    private func sectionLabel(_ title: String) -> some View {
        Text(title)
            .font(.system(size: 12.5, weight: .semibold))
            .foregroundColor(palette.textSecondary)
            .padding(.horizontal, 4)
            .padding(.top, 2)
    }

    private func actionRow(icon: String, color: Color, title: String, subtitle: String, action: @escaping () -> Void) -> some View {
        Button {
            JYHaptics.tick()
            action()
        } label: {
            HStack(spacing: 12) {
                Image(systemName: icon)
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundColor(color)
                    .frame(width: 34, height: 34)
                    .background(RoundedRectangle(cornerRadius: 10, style: .continuous).fill(color.opacity(0.14)))
                VStack(alignment: .leading, spacing: 2) {
                    Text(title)
                        .font(.system(size: 14.5, weight: .semibold))
                        .foregroundColor(palette.textPrimary)
                    Text(subtitle)
                        .font(.system(size: 12))
                        .foregroundColor(palette.textSecondary)
                        .lineLimit(1)
                }
                Spacer()
                Image(systemName: "chevron.right")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundColor(palette.textSecondary)
            }
            .padding(14)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

private struct CompatAdvancedSheet: View {
    @EnvironmentObject private var appState: AppState
    @Environment(\.dismiss) private var dismiss
    let palette: JYPalette

    var body: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 16) {
                JYCard(palette: palette, cornerRadius: 20) {
                    VStack(alignment: .leading, spacing: 12) {
                        Text("兼容模式直达地址")
                            .font(.system(size: 15.5, weight: .semibold))
                            .foregroundColor(palette.textPrimary)
                        Text("极少数老款车机浏览器可能无法播放常规投屏流。遇到黑屏时，在车机浏览器打开下方兼容地址即可稳定显示画面。")
                            .font(.system(size: 13))
                            .foregroundColor(palette.textSecondary)
                            .lineSpacing(3)
                        Text(appState.compatURL)
                            .font(.system(size: 13.5, weight: .semibold, design: .monospaced))
                            .foregroundColor(palette.accentBright)
                            .padding(12)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(palette.cardSubtle))

                        Button {
                            appState.copyCarURL(appState.compatURL, label: "兼容模式地址")
                            dismiss()
                        } label: {
                            Text("复制兼容模式地址")
                                .font(.system(size: 14.5, weight: .semibold))
                                .foregroundColor(.white)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 12)
                                .background(Capsule().fill(JYPalette.brandGradient))
                        }
                        .buttonStyle(.plain)
                    }
                    .padding(16)
                }
                Spacer()
            }
            .padding(18)
            .background(LinearGradient(colors: [palette.bgTop, palette.bgBottom], startPoint: .topLeading, endPoint: .bottomTrailing).ignoresSafeArea())
            .navigationTitle("画面异常兜底")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("完成") { dismiss() }
                }
            }
        }
    }
}

public struct TutorialSheetView: View {
    @Environment(\.dismiss) private var dismiss
    public let palette: JYPalette

    public init(palette: JYPalette) {
        self.palette = palette
    }

    public var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    stepCard("1", "用个人热点获得永久固定网址", "打开 iPhone 个人热点并让车机连接。访问地址永远是 http://172.20.10.1:8889，车机浏览器收藏一次后，以后每次上车一点即连。")
                    stepCard("2", "同 Wi-Fi 下也可收藏固定名称", "如果手机和车机连在同一无线网，直接收藏顶部显示的 .local 网址即可。在手机「设置 → 通用 → 关于本机 → 名称」改为 jycast，就能使用 http://jycast.local:8889。")
                    stepCard("3", "一键发起全屏投屏", "点击「连接」页的「全屏投屏」卡片，在系统弹窗点击「开始直播」，即可将画面流畅同步到车机大屏，并随时切换车机出声或车载蓝牙。")
                    stepCard("4", "定制座舱与本地影音", "向左滑动进入「座舱」页：自由切换四套外观主题、上传照片和视频壁纸、开启交互特效，并添加手机里的电影和音乐文件夹在车机直接播放。")
                }
                .padding(18)
            }
            .background(LinearGradient(colors: [palette.bgTop, palette.bgBottom], startPoint: .topLeading, endPoint: .bottomTrailing).ignoresSafeArea())
            .navigationTitle("使用指南")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("完成") { dismiss() }
                }
            }
        }
    }

    private func stepCard(_ num: String, _ title: String, _ detail: String) -> some View {
        JYCard(palette: palette, cornerRadius: 18) {
            VStack(alignment: .leading, spacing: 6) {
                HStack(spacing: 8) {
                    Text(num)
                        .font(.system(size: 12, weight: .bold))
                        .foregroundColor(.white)
                        .frame(width: 24, height: 24)
                        .background(Circle().fill(JYPalette.brandGradient))
                    Text(title)
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundColor(palette.textPrimary)
                }
                Text(detail)
                    .font(.system(size: 13))
                    .foregroundColor(palette.textSecondary)
                    .lineSpacing(3)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(14)
        }
    }
}
