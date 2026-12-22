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
                    Text("安全与设置")
                        .font(.system(size: 26, weight: .bold))
                        .foregroundColor(palette.textPrimary)
                    Text("长按任意功能可查看完整说明与 Tips")
                        .font(.system(size: 12))
                        .foregroundColor(palette.textSecondary)
                }

                // 1. 局域网安全与连接选项
                JYCard(palette: palette) {
                    VStack(alignment: .leading, spacing: 14) {
                        JYSwitchRow(
                            title: "局域网 6 位访问安全码",
                            subtitle: "防公共 Wi-Fi 误连",
                            tip: "开启后，车机浏览器访问 JY Cast 时必须输入 6 位安全码（或复制带 ?pin= 参数的一键链接）才能进入，防公共 Wi-Fi 环境下他人误连。",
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
                                    appState.copyToClipboard(appState.prefs.accessPin, tip: "已复制 6 位安全码")
                                }
                                .font(.system(size: 12.5, weight: .semibold))
                                .padding(.horizontal, 12)
                                .padding(.vertical, 7)
                                .background(Capsule().fill(palette.cardSubtle))
                                Button("重置") {
                                    JYHaptics.confirm()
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

                        JYSwitchRow(
                            title: "服务运行时保持屏幕常亮",
                            subtitle: "投屏与听歌防锁屏",
                            tip: "仅在 App 处于前台且局域网服务在线时防止 iPhone 自动熄屏中断连接，退出或停止服务后自动恢复系统锁屏策略。",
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

                        Divider().opacity(0.25)

                        // 老旧车机兼容模式直达地址
                        HStack(spacing: 12) {
                            VStack(alignment: .leading, spacing: 2) {
                                Text("老旧车机兼容模式地址")
                                    .font(.system(size: 14.5, weight: .semibold))
                                    .foregroundColor(palette.textPrimary)
                                Text("纯 ES5 极速兜底 · 零 MSE 依赖")
                                    .font(.system(size: 11.5))
                                    .foregroundColor(palette.textSecondary)
                                    .lineLimit(1)
                            }
                            .contentShape(Rectangle())
                            .onLongPressGesture(minimumDuration: 0.42) {
                                JYHaptics.heavy()
                                appState.showTip(
                                    title: "老旧车机兼容模式 (/compat)",
                                    body: "完整地址：\(appState.compatURL)\n若极少数老款车机浏览器不支持现代 MSE 硬件解码或黑屏，打开此纯 ES5 地址可自动降级为高兼容性低延迟画面直连。"
                                )
                            }
                            Spacer()
                            Button("复制地址") {
                                appState.copyCarURL(appState.compatURL, label: "兼容模式地址")
                            }
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundColor(palette.accentBright)
                            .padding(.horizontal, 12)
                            .padding(.vertical, 7)
                            .background(Capsule().fill(palette.cardSubtle))
                            .buttonStyle(.plain)
                        }
                    }
                    .padding(16)
                }

                // 2. 关于、能力透明清单与上手教程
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
                        Text("• 固定网址机制：iPhone 个人热点恒定 http://172.20.10.1:\(appState.prefs.port)；同 Wi-Fi 下自动开启官方 Bonjour 广播（http://\(appState.network.bonjourHost):\(appState.prefs.port)），免受限权限即可长期复用。")
                        Text("• iOS 能力透明清单：完整支持 60fps 镜像投屏、四套座舱主题、照片/视频/GIF/WebP 壁纸、3D 车模与息屏相框、本地影音库及 Apple Music 唱片联动；受 iOS 系统沙盒限制，无法向其他 App 注入系统级触摸反控。")
                        Text("• 行车安全红线：车辆行驶期间驾驶员严禁操作投屏或观看视频，请仅在安全驻车或由副驾操作。")
                            .foregroundColor(palette.accentBright)

                        Button {
                            JYHaptics.tick()
                            onShowTutorial()
                        } label: {
                            Text("查看固定网址与上手教程")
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
                    stepCard("1", "推荐方式：用个人热点获得永久不变网址", "打开 iPhone「设置 → 个人热点」并让车机连接。苹果系统热点网关永远是 http://172.20.10.1:8889，车机浏览器收藏一次后，以后每次上车秒开，永不需要改地址。")
                    stepCard("2", "同局域网 Wi-Fi 固定域名（Bonjour）", "如果手机和车机连在同一车机 Wi-Fi，可收藏 JY Cast 顶部显示的 http://<设备名>.local:8889。小技巧：把 iPhone「设置 → 通用 → 关于本机 → 名称」改为 jycast，即可统一使用 http://jycast.local:8889。")
                    stepCard("3", "一键发起 60fps 全屏镜像投屏", "点击「连接」页的「全屏镜像投屏」卡片，在系统弹窗点击「开始直播」，即可将导航、音乐、视频画面 60fps 硬件低延迟同步至车机大屏，并随时双向切换车机网页出声或车载蓝牙。")
                    stepCard("4", "座舱主题、双层壁纸与本地影音", "向左滑动进入「座舱」页：自由切换四套主题、批量导入照片/MP4/GIF/WebP 壁纸、叠加雨雾/RGB 音乐灯/极越 3D 车模 (.glb)，并授权本地电影音乐文件夹 60fps 直放。")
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
