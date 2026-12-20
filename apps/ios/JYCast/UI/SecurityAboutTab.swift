import SwiftUI

public struct SecurityAboutTab: View {
    @EnvironmentObject private var appState: AppState
    public let palette: JYPalette
    public let onShowTutorial: () -> Void

    public init(palette: JYPalette, onShowTutorial: @escaping () -> Void) {
        self.palette = palette
        self.onShowTutorial = onShowTutorial
    }

    public var body: some View {
        ScrollView(showsIndicators: false) {
            VStack(alignment: .leading, spacing: 14) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("安全与关于")
                        .font(.system(size: 26, weight: .bold))
                        .foregroundColor(palette.textPrimary)
                    Text("纯局域网直连 · 零云端服务器 · 零第三方 SDK")
                        .font(.system(size: 12))
                        .foregroundColor(palette.textSecondary)
                }

                // 6 位局域网安全码
                JYCard(palette: palette) {
                    VStack(alignment: .leading, spacing: 12) {
                        Toggle(isOn: Binding(
                            get: { appState.prefs.pinEnabled },
                            set: { v in
                                var next = appState.prefs
                                next.pinEnabled = v
                                appState.updatePrefs(next)
                            }
                        )) {
                            VStack(alignment: .leading, spacing: 2) {
                                Text("6 位局域网访问安全码")
                                    .font(.system(size: 14.5, weight: .semibold))
                                    .foregroundColor(palette.textPrimary)
                                Text("开启后车机浏览器需输入安全码才能连接，防公共 Wi-Fi 误连")
                                    .font(.system(size: 11.5))
                                    .foregroundColor(palette.textSecondary)
                            }
                        }

                        if appState.prefs.pinEnabled {
                            HStack {
                                Text(appState.prefs.accessPin)
                                    .font(.system(size: 22, weight: .bold, design: .monospaced))
                                    .kerning(4)
                                    .foregroundColor(palette.accentBright)
                                Spacer()
                                Button("复制") {
                                    appState.copyToClipboard(appState.prefs.accessPin, tip: "已复制 6 位安全码")
                                }
                                .font(.system(size: 12.5, weight: .semibold))
                                .padding(.horizontal, 12)
                                .padding(.vertical, 7)
                                .background(Capsule().fill(palette.cardSubtle))
                                Button("重置") {
                                    var next = appState.prefs
                                    next.accessPin = SecurityGuard.generatePin(digits: 6)
                                    appState.updatePrefs(next)
                                    appState.showToast("已重新生成 6 位安全码")
                                }
                                .font(.system(size: 12.5, weight: .semibold))
                                .padding(.horizontal, 12)
                                .padding(.vertical, 7)
                                .background(Capsule().fill(palette.cardSubtle))
                            }
                        }

                        Divider().opacity(0.25)

                        Toggle(isOn: Binding(
                            get: { appState.prefs.keepScreenOn },
                            set: { v in
                                var next = appState.prefs
                                next.keepScreenOn = v
                                appState.updatePrefs(next)
                            }
                        )) {
                            VStack(alignment: .leading, spacing: 2) {
                                Text("服务运行时保持屏幕常亮")
                                    .font(.system(size: 14, weight: .medium))
                                    .foregroundColor(palette.textPrimary)
                                Text("投屏与驻车听歌时避免锁屏中断连接")
                                    .font(.system(size: 11))
                                    .foregroundColor(palette.textSecondary)
                            }
                        }
                    }
                    .padding(16)
                }

                // 帮助与平台说明
                JYCard(palette: palette) {
                    VStack(alignment: .leading, spacing: 10) {
                        HStack {
                            Text("JY Cast for iOS")
                                .font(.system(size: 15.5, weight: .bold))
                                .foregroundColor(palette.textPrimary)
                            Spacer()
                            Text("v\(AppMeta.versionName) (\(AppMeta.versionCode))")
                                .font(.system(size: 12, weight: .semibold, design: .monospaced))
                                .foregroundColor(palette.textSecondary)
                        }
                        Text("• 投屏引擎：Apple 原生 ReplayKit + VideoToolbox 60fps 硬件 H.264 fMP4 MSE 低延迟流 + 48kHz 立体声内录")
                        Text("• iOS 能力透明清单：完整支持 60fps 镜像投屏、四套毛玻璃/冰瓷座舱主题、照片/视频/GIF 壁纸与息屏相框、本地影音库及 Apple Music 唱片联动；受 iOS 系统沙盒策略限制，无法向其他 App 注入系统级触摸反控。")
                        Text("• 行车安全红线：车辆行驶期间驾驶员严禁操作投屏或观看视频，请仅在安全驻车或由副驾操作。")
                            .foregroundColor(palette.accentBright)

                        Button(action: onShowTutorial) {
                            Text("查看图文上手教程")
                                .font(.system(size: 13.5, weight: .semibold))
                                .foregroundColor(palette.textPrimary)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 10)
                                .background(Capsule().fill(palette.cardSubtle))
                        }
                        .buttonStyle(.plain)
                        .padding(.top, 4)
                    }
                    .font(.system(size: 12))
                    .foregroundColor(palette.textSecondary)
                    .lineSpacing(3)
                    .padding(16)
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 10)
            .padding(.bottom, 18)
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
                    stepCard("1", "开启 iPhone 个人热点并连接车机", "在 iPhone「设置 → 个人热点」开启热点，让车机 Wi-Fi 连上 iPhone 热点（或同一局域网 Wi-Fi）。")
                    stepCard("2", "车机浏览器访问座舱地址", "在 JY Cast「智联」页确保服务已开启，在车机浏览器输入顶部显示的地址（例如 http://172.20.10.1:8889），即可打开 2032×960 全功能座舱。")
                    stepCard("3", "一键发起 60fps 全屏镜像投屏", "点击「智联」页的「全屏镜像投屏」卡片，在系统弹窗点击「开始直播」，即可将高德导航、汽水音乐、B 站等画面 60fps 同步到车机大屏。切到其他 App 时「后台保活」会维持局域网不断线。")
                    stepCard("4", "定制壁纸、四主题与息屏相框", "在「页面」页批量导入照片、MP4/MOV 视频壁纸或 GIF，自由切换「雾影琉璃 / 冰透凝霜 / 曜夜光场 / 纯黑 LTPO」主题，并一键将车机切入带黑胶音乐播控的息屏相框。")
                }
                .padding(18)
            }
            .background(LinearGradient(colors: [palette.bgTop, palette.bgBottom], startPoint: .topLeading, endPoint: .bottomTrailing).ignoresSafeArea())
            .navigationTitle("JY Cast iOS 使用教程")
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
                        .background(Circle().fill(Color(red: 0.22, green: 0.74, blue: 0.97)))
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
