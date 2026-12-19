import AppKit
import CarCastCore
import SwiftUI

private struct MacLuminousPalette {
    let isDark: Bool
    let isAmoled: Bool
    static let purple = Color(red: 0x6B / 255.0, green: 0x21 / 255.0, blue: 0xD9 / 255.0)
    static let purpleLight = Color(red: 0x8B / 255.0, green: 0x46 / 255.0, blue: 0xF7 / 255.0)
    static let purpleDeep = Color(red: 0x43 / 255.0, green: 0x0D / 255.0, blue: 0x9A / 255.0)

    var bg: Color {
        if isAmoled { return Color.black }
        return isDark ? Color(red: 0x08 / 255.0, green: 0x0B / 255.0, blue: 0x12 / 255.0) : Color(red: 0xF4 / 255.0, green: 0xF6 / 255.0, blue: 0xFB / 255.0)
    }
    var barBg: Color {
        if isAmoled { return Color(red: 0x06 / 255.0, green: 0x07 / 255.0, blue: 0x0A / 255.0) }
        return isDark ? Color(red: 0x10 / 255.0, green: 0x14 / 255.0, blue: 0x20 / 255.0) : Color.white
    }
    var card: Color {
        if isAmoled { return Color(red: 0x0A / 255.0, green: 0x0B / 255.0, blue: 0x0F / 255.0) }
        return isDark ? Color(red: 0x13 / 255.0, green: 0x17 / 255.0, blue: 0x24 / 255.0) : Color.white
    }
    var subtle: Color {
        if isAmoled { return Color(red: 0x13 / 255.0, green: 0x15 / 255.0, blue: 0x1D / 255.0) }
        return isDark ? Color(red: 0x1C / 255.0, green: 0x21 / 255.0, blue: 0x33 / 255.0) : Color(red: 0xF0 / 255.0, green: 0xF2 / 255.0, blue: 0xF7 / 255.0)
    }
    var border: Color { isDark ? Color.white.opacity(0.13) : Color.black.opacity(0.08) }
    var textPrimary: Color {
        if isAmoled { return Color(red: 0xEA / 255.0, green: 0xEF / 255.0, blue: 0xF8 / 255.0) }
        return isDark ? Color(red: 0xF7 / 255.0, green: 0xF8 / 255.0, blue: 0xFC / 255.0) : Color(red: 0x12 / 255.0, green: 0x15 / 255.0, blue: 0x1C / 255.0)
    }
    var textSecondary: Color { isDark ? Color.white.opacity(0.62) : Color(red: 0x72 / 255.0, green: 0x78 / 255.0, blue: 0x88 / 255.0) }
    var purpleSoft: Color { isDark ? Self.purpleLight.opacity(0.22) : Color(red: 0xF3 / 255.0, green: 0xEE / 255.0, blue: 0xFF / 255.0) }
    var accentText: Color { isDark ? Color(red: 0xD8 / 255.0, green: 0xB4 / 255.0, blue: 0xFE / 255.0) : Self.purple }
}

private struct JiyueMacLogo: View {
    let size: CGFloat
    var body: some View {
        Canvas { ctx, sz in
            let s = sz.width / 1024.0
            let bgRect = CGRect(origin: .zero, size: sz)
            let bgPath = Path(roundedRect: bgRect, cornerRadius: 240 * s)
            ctx.fill(
                bgPath,
                with: .linearGradient(
                    Gradient(colors: [MacLuminousPalette.purpleLight, MacLuminousPalette.purple, MacLuminousPalette.purpleDeep]),
                    startPoint: .zero,
                    endPoint: CGPoint(x: sz.width, y: sz.height)
                )
            )

            var arc1 = Path()
            arc1.move(to: CGPoint(x: 352 * s, y: 308 * s))
            arc1.addQuadCurve(to: CGPoint(x: 672 * s, y: 308 * s), control: CGPoint(x: 512 * s, y: 214 * s))
            ctx.stroke(arc1, with: .color(.white.opacity(0.6)), style: StrokeStyle(lineWidth: 30 * s, lineCap: .round))

            var arc2 = Path()
            arc2.move(to: CGPoint(x: 424 * s, y: 374 * s))
            arc2.addQuadCurve(to: CGPoint(x: 600 * s, y: 374 * s), control: CGPoint(x: 512 * s, y: 318 * s))
            ctx.stroke(arc2, with: .color(.white.opacity(0.92)), style: StrokeStyle(lineWidth: 28 * s, lineCap: .round))

            var wing = Path()
            wing.move(to: CGPoint(x: 216 * s, y: 446 * s))
            wing.addLine(to: CGPoint(x: 434 * s, y: 446 * s))
            wing.addLine(to: CGPoint(x: 512 * s, y: 586 * s))
            wing.addLine(to: CGPoint(x: 590 * s, y: 446 * s))
            wing.addLine(to: CGPoint(x: 808 * s, y: 446 * s))
            wing.addLine(to: CGPoint(x: 732 * s, y: 544 * s))
            wing.addLine(to: CGPoint(x: 626 * s, y: 544 * s))
            wing.addLine(to: CGPoint(x: 512 * s, y: 746 * s))
            wing.addLine(to: CGPoint(x: 398 * s, y: 544 * s))
            wing.addLine(to: CGPoint(x: 292 * s, y: 544 * s))
            wing.closeSubpath()
            ctx.fill(wing, with: .color(.white))

            let dot = Path(ellipseIn: CGRect(x: 486 * s, y: 430 * s, width: 52 * s, height: 52 * s))
            ctx.fill(dot, with: .color(.white))
        }
        .frame(width: size, height: size)
    }
}

private struct LegalDocItem: Identifiable {
    let id = UUID()
    let title: String
    let content: String
}

public struct ContentView: View {
    @ObservedObject var vm: AppViewModel
    @Environment(\.colorScheme) private var systemScheme
    @State private var selectedTab = 0
    @State private var newLinkTitle = ""
    @State private var newLinkURL = "https://"
    @State private var activeDoc: LegalDocItem?
    @State private var showTutorial = false
    @State private var tutorialChapterId = MacLegalDocs.tutorialChapters.first?.id ?? "connect"

    public init(vm: AppViewModel) {
        self.vm = vm
    }

    private var isAmoled: Bool {
        vm.prefs.appTheme == "amoled"
    }

    private var isDark: Bool {
        switch vm.prefs.appTheme {
        case "light": return false
        case "system": return systemScheme == .dark
        default: return true
        }
    }

    private var pal: MacLuminousPalette {
        MacLuminousPalette(isDark: isDark, isAmoled: isAmoled)
    }

    private var needsPrivacyConsent: Bool {
        !vm.prefs.privacyAccepted || vm.prefs.privacyPolicyVersion != AppMeta.policyVersion
    }

    public var body: some View {
        ZStack {
            pal.bg.ignoresSafeArea()

            if isDark && !isAmoled {
                RadialGradient(
                    colors: [MacLuminousPalette.purple.opacity(0.22), Color.clear],
                    center: .topLeading,
                    startRadius: 20,
                    endRadius: 520
                )
                .ignoresSafeArea()
            }

            VStack(spacing: 0) {
                topNavigation
                sectionAnchorBar
                Group {
                    switch selectedTab {
                    case 0: luminousHomeTab
                    case 1: portalEditorTab
                    case 2: mediaRootsTab
                    default: securityAndAboutTab
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                footerStatus
            }
        }
        .preferredColorScheme(vm.prefs.appTheme == "system" ? nil : (isDark ? .dark : .light))
        .frame(minWidth: 860, minHeight: 620)
        .sheet(isPresented: $showTutorial) {
            tutorialSheetView
        }
        .sheet(item: $activeDoc) { doc in
            VStack(alignment: .leading, spacing: 14) {
                HStack {
                    Text(doc.title)
                        .font(.system(size: 18, weight: .semibold))
                    Spacer()
                    Button("关闭") { activeDoc = nil }
                        .buttonStyle(.borderedProminent)
                        .tint(MacLuminousPalette.purple)
                }
                Divider()
                ScrollView {
                    Text(doc.content)
                        .font(.system(size: 13))
                        .lineSpacing(5)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .textSelection(.enabled)
                }
            }
            .padding(22)
            .frame(width: 560, height: 460)
        }
        .sheet(isPresented: Binding(get: { needsPrivacyConsent }, set: { _ in })) {
            VStack(alignment: .leading, spacing: 16) {
                HStack(spacing: 12) {
                    JiyueMacLogo(size: 40)
                    VStack(alignment: .leading, spacing: 2) {
                        Text("欢迎使用 \(AppMeta.appName)")
                            .font(.system(size: 18, weight: .semibold))
                        Text("版本 v\(AppMeta.versionName) (Build \(AppMeta.versionCode))")
                            .font(.caption)
                            .foregroundColor(.secondary)
                    }
                }
                Text("本应用坚持「100% 本地局域网直连、零云端上传、零第三方统计 SDK」原则，不收集或外传任何个人信息与音视频内容。")
                    .font(.system(size: 13))
                Text("行车安全红线：车辆行驶期间驾驶员严禁操作投屏、反控或观看视频，请仅在安全驻车或由副驾/后排操作。")
                    .font(.system(size: 13, weight: .medium))
                    .foregroundColor(MacLuminousPalette.purpleLight)
                HStack(spacing: 14) {
                    Button("阅读《隐私政策》") {
                        activeDoc = LegalDocItem(title: "JY Cast 隐私政策", content: MacLegalDocs.privacyPolicy)
                    }
                    Button("阅读《用户服务协议》") {
                        activeDoc = LegalDocItem(title: "用户服务协议与行车安全", content: MacLegalDocs.termsOfService)
                    }
                }
                Spacer()
                HStack {
                    Button("暂不同意并退出") { NSApp.terminate(nil) }
                    Spacer()
                    Button("同意并开始使用") { vm.acceptPrivacyPolicy() }
                        .buttonStyle(.borderedProminent)
                        .tint(MacLuminousPalette.purple)
                }
            }
            .padding(24)
            .frame(width: 480, height: 300)
        }
    }

    private var topNavigation: some View {
        HStack(spacing: 14) {
            HStack(spacing: 10) {
                JiyueMacLogo(size: 36)
                VStack(alignment: .leading, spacing: 2) {
                    HStack(spacing: 8) {
                        Text(AppMeta.appName)
                            .font(.system(size: 18, weight: .semibold))
                            .foregroundColor(pal.textPrimary)
                        if vm.prefs.pinEnabled {
                            Text("🔒 安全码")
                                .font(.system(size: 10, weight: .semibold))
                                .foregroundColor(pal.accentText)
                                .padding(.horizontal, 7)
                                .padding(.vertical, 2)
                                .background(pal.purpleSoft)
                                .clipShape(Capsule())
                        }
                    }
                    Text(vm.primaryURL)
                        .font(.system(size: 12, design: .monospaced))
                        .foregroundColor(pal.textSecondary)
                }
            }
            Spacer()
            HStack(spacing: 8) {
                pillBtn(title: "使用教程", icon: "book", primary: false) {
                    showTutorial = true
                }
                pillBtn(
                    title: isAmoled ? "浅色" : (isDark ? "纯黑" : "深色"),
                    icon: isAmoled ? "sun.max" : (isDark ? "circle.lefthalf.filled" : "moon.stars"),
                    primary: false
                ) {
                    let next = isAmoled ? "light" : (isDark ? "amoled" : "dark")
                    vm.prefs.appTheme = next
                    vm.prefs.portalConfig.theme = next
                    vm.savePreferencesAndBroadcast()
                }
                pillBtn(title: vm.prefs.pinEnabled ? "复制直连" : "复制地址", icon: "doc.on.doc", primary: false) {
                    NSPasteboard.general.clearContents()
                    NSPasteboard.general.setString(vm.primaryShareURL, forType: .string)
                    vm.statusMessage = "已复制：\(vm.primaryShareURL)"
                }
                pillBtn(title: "本机预览", icon: "safari", primary: false) {
                    let suffix = vm.prefs.pinEnabled && !vm.prefs.accessPin.isEmpty ? "/?pin=\(vm.prefs.accessPin)" : ""
                    if let url = URL(string: "http://127.0.0.1:\(vm.prefs.port)\(suffix)") {
                        NSWorkspace.shared.open(url)
                    }
                }
                pillBtn(title: vm.isCasting ? "停止投屏" : "开始投屏", icon: vm.isCasting ? "stop.fill" : "play.fill", primary: true) {
                    Task {
                        if vm.isCasting { await vm.stopCasting() } else { await vm.startCasting() }
                    }
                }
            }
        }
        .padding(.horizontal, 22)
        .padding(.vertical, 14)
        .background(pal.barBg)
        .overlay(Divider().opacity(isDark ? 0.25 : 1), alignment: .bottom)
    }

    private var sectionAnchorBar: some View {
        HStack(spacing: 28) {
            anchorTab(title: "智联主控", idx: 0)
            anchorTab(title: "车机页面与主题", idx: 1)
            anchorTab(title: "本地影音库", idx: 2)
            anchorTab(title: "安全与关于", idx: 3)
            Spacer()
            Button {
                vm.refreshNetwork()
                Task { await vm.refreshSources() }
            } label: {
                Label("刷新状态", systemImage: "arrow.clockwise")
                    .font(.system(size: 13))
                    .foregroundColor(pal.textPrimary)
            }
            .buttonStyle(.plain)
        }
        .padding(.horizontal, 24)
        .padding(.top, 14)
        .padding(.bottom, 6)
    }

    private func anchorTab(title: String, idx: Int) -> some View {
        Button { selectedTab = idx } label: {
            VStack(spacing: 5) {
                Text(title)
                    .font(.system(size: 15, weight: selectedTab == idx ? .semibold : .regular))
                    .foregroundColor(selectedTab == idx ? pal.textPrimary : pal.textSecondary)
                Capsule()
                    .fill(selectedTab == idx ? MacLuminousPalette.purpleLight : Color.clear)
                    .frame(width: 26, height: 3)
            }
        }
        .buttonStyle(.plain)
    }

    private var luminousHomeTab: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                HStack(spacing: 0) {
                    quickIcon(symbol: "power", label: "本地服务", active: vm.serverRunning) {
                        if vm.serverRunning { vm.stopServer() } else { vm.startServer() }
                    }
                    quickIcon(symbol: "airplayvideo", label: "实时投屏", active: vm.isCasting) {
                        Task { if vm.isCasting { await vm.stopCasting() } else { await vm.startCasting() } }
                    }
                    quickIcon(symbol: "speaker.wave.2", label: "投屏声音", active: vm.audioEnabled) {
                        vm.audioEnabled.toggle()
                        vm.broadcastHostStatus()
                        vm.statusMessage = vm.audioEnabled ? "已开启投屏声音（由车机网页播放）" : "投屏声音已静音（推荐走车载蓝牙或 Mac 出声）"
                    }
                    quickIcon(symbol: "hand.tap", label: "车机操控", active: vm.controlEnabled && vm.prefs.allowRemoteControl && vm.accessibilityGranted) {
                        if !vm.accessibilityGranted { vm.requestAccessibilityPermission() }
                        else {
                            vm.controlEnabled.toggle()
                            vm.broadcastHostStatus()
                            vm.statusMessage = vm.controlEnabled ? "已允许车机大屏操控本机" : "已暂停车机操控（仅观看画面）"
                        }
                    }
                    quickIcon(symbol: "lock.shield", label: "安全码", active: vm.prefs.pinEnabled) {
                        selectedTab = 3
                    }
                }
                .padding(.vertical, 6)

                HStack(alignment: .top, spacing: 14) {
                    VStack(spacing: 14) {
                        surfaceCard(activeBorder: vm.serverRunning) {
                            VStack(alignment: .leading, spacing: 18) {
                                HStack(alignment: .top) {
                                    VStack(alignment: .leading, spacing: 4) {
                                        Text(vm.isCasting ? "LIVE" : "\(vm.prefs.port)")
                                            .font(.system(size: 38, weight: .light))
                                            .foregroundColor(vm.isCasting ? MacLuminousPalette.purpleLight : pal.textPrimary)
                                        Text(vm.serverRunning ? "局域网服务在线 · H.264 60fps" : "服务已暂停")
                                            .font(.system(size: 14))
                                            .foregroundColor(pal.textPrimary)
                                    }
                                    Spacer()
                                    Button {
                                        if vm.serverRunning { vm.stopServer() } else { vm.startServer() }
                                    } label: {
                                        Image(systemName: "power")
                                            .font(.system(size: 18, weight: .medium))
                                            .foregroundColor(vm.serverRunning ? .white : pal.textPrimary)
                                            .frame(width: 48, height: 48)
                                            .background(vm.serverRunning ? MacLuminousPalette.purple : pal.subtle)
                                            .clipShape(Circle())
                                    }
                                    .buttonStyle(.plain)
                                }
                                HStack {
                                    Text("已连车机 \(vm.connectedClients) 台 · \(vm.ips.first ?? "127.0.0.1")")
                                        .font(.system(size: 12))
                                        .foregroundColor(pal.textSecondary)
                                    Spacer()
                                    HStack(spacing: 5) {
                                        Circle().fill(vm.serverRunning ? Color.green : Color.gray.opacity(0.3)).frame(width: 6, height: 6)
                                        Circle().fill(vm.isCasting ? MacLuminousPalette.purpleLight : Color.gray.opacity(0.2)).frame(width: 6, height: 6)
                                    }
                                }
                            }
                            .padding(20)
                        }

                        surfaceCard(activeBorder: vm.isCasting) {
                            VStack(alignment: .leading, spacing: 12) {
                                Text("投屏画面源选择")
                                    .font(.system(size: 14, weight: .semibold))
                                    .foregroundColor(pal.textPrimary)
                                Picker("", selection: $vm.selectedSourceId) {
                                    ForEach(vm.sources) { item in
                                        Text(item.title).tag(item.id)
                                    }
                                }
                                .labelsHidden()
                                HStack {
                                    Text("监听端口")
                                        .font(.system(size: 12))
                                        .foregroundColor(pal.textSecondary)
                                    TextField("8889", value: $vm.prefs.port, format: .number)
                                        .textFieldStyle(.roundedBorder)
                                        .frame(width: 78)
                                    Spacer()
                                    Button("应用端口") {
                                        vm.savePreferencesAndBroadcast()
                                        vm.startServer()
                                    }
                                    .buttonStyle(.bordered)
                                }
                            }
                            .padding(18)
                        }
                    }
                    .frame(maxWidth: .infinity)

                    VStack(spacing: 12) {
                        capsuleCard(
                            icon: "display",
                            title: vm.isCasting ? "停止屏幕投屏" : "启动屏幕投屏",
                            subtitle: vm.isCasting ? "正在推流 \(vm.targetHeight)P · \(vm.targetFps)fps" : "高清低延迟同步 Mac 画面到车机大屏",
                            active: vm.isCasting
                        ) {
                            Task { if vm.isCasting { await vm.stopCasting() } else { await vm.startCasting() } }
                        }
                        capsuleCard(
                            icon: "sparkles.tv",
                            title: "画质与帧率",
                            subtitle: "\(vm.targetHeight)P · \(vm.targetFps)fps（点击切换）",
                            active: false
                        ) {
                            if vm.targetHeight == 1080 && vm.targetFps == 60 {
                                vm.targetHeight = 720; vm.targetFps = 60
                            } else if vm.targetHeight == 720 {
                                vm.targetHeight = 1080; vm.targetFps = 30
                            } else {
                                vm.targetHeight = 1080; vm.targetFps = 60
                            }
                            vm.statusMessage = "画质已切换为 \(vm.targetHeight)P · \(vm.targetFps)fps\(vm.isCasting ? "（重新开始投屏后生效）" : "")"
                        }
                        capsuleCard(
                            icon: "hand.point.up.left",
                            title: "车机操控 Mac",
                            subtitle: vm.accessibilityGranted
                                ? (vm.controlEnabled ? "已开启 · 车机大屏可直接点控本机" : "已暂停 · 点击重新允许车机操控")
                                : "点击前往系统设置开启辅助功能授权",
                            active: vm.accessibilityGranted && vm.controlEnabled && vm.prefs.allowRemoteControl
                        ) {
                            if !vm.accessibilityGranted { vm.requestAccessibilityPermission() }
                            else {
                                vm.controlEnabled.toggle()
                                vm.broadcastHostStatus()
                                vm.statusMessage = vm.controlEnabled ? "已允许车机大屏操控本机" : "已暂停车机操控（仅观看画面）"
                            }
                        }
                        capsuleCard(
                            icon: "wifi",
                            title: "全部局域网地址",
                            subtitle: vm.ips.isEmpty ? "未检测到 Wi-Fi/热点" : vm.ips.map { "http://\($0):\(vm.prefs.port)" }.joined(separator: "  "),
                            active: false
                        ) {
                            NSPasteboard.general.clearContents()
                            NSPasteboard.general.setString(vm.primaryShareURL, forType: .string)
                            vm.statusMessage = "已复制：\(vm.primaryShareURL)"
                        }
                    }
                    .frame(maxWidth: .infinity)
                }
            }
            .padding(.horizontal, 24)
            .padding(.bottom, 20)
        }
    }

    private var portalEditorTab: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                surfaceCard(activeBorder: false) {
                    VStack(alignment: .leading, spacing: 12) {
                        Text("外观主题（Mac 与车机座舱联动）")
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundColor(pal.textPrimary)
                        Picker("外观主题", selection: $vm.prefs.appTheme) {
                            Text("光场深色").tag("dark")
                            Text("纯黑 OLED").tag("amoled")
                            Text("凝光浅色").tag("light")
                            Text("跟随系统").tag("system")
                        }
                        .pickerStyle(.segmented)
                        .onChange(of: vm.prefs.appTheme) { next in
                            if next == "dark" || next == "light" || next == "amoled" {
                                vm.prefs.portalConfig.theme = next
                            } else {
                                vm.prefs.portalConfig.theme = systemScheme == .dark ? "dark" : "light"
                            }
                            vm.savePreferencesAndBroadcast()
                        }

                        Text("车机浏览器首页工作模式（实时热更新）")
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundColor(pal.textPrimary)
                        Picker("首页模式", selection: $vm.prefs.portalConfig.portalMode) {
                            Text("JY Cast 宽屏座舱").tag("dashboard")
                            Text("自定义 HTML 静态站点").tag("custom_site")
                        }
                        .pickerStyle(.segmented)
                        .onChange(of: vm.prefs.portalConfig.portalMode) { _ in vm.savePreferencesAndBroadcast() }

                        HStack(spacing: 18) {
                            Toggle("主屏显示大号时钟", isOn: $vm.prefs.portalConfig.showClock)
                                .onChange(of: vm.prefs.portalConfig.showClock) { _ in vm.savePreferencesAndBroadcast() }
                            Toggle("显示顶部连接状态栏", isOn: $vm.prefs.portalConfig.showStatusBar)
                                .onChange(of: vm.prefs.portalConfig.showStatusBar) { _ in vm.savePreferencesAndBroadcast() }
                        }

                        Divider()
                        HStack {
                            Text("自定义站点目录：\(vm.prefs.customSiteDir ?? "未设置")")
                                .font(.system(size: 12, design: .monospaced))
                                .foregroundColor(pal.textSecondary)
                                .lineLimit(1)
                            Spacer()
                            Button("选择文件夹...") { vm.pickCustomSiteDirectory() }
                            if vm.prefs.customSiteDir != nil {
                                Button("清除") { vm.clearCustomSiteDirectory() }
                            }
                        }
                    }
                    .padding(18)
                }

                surfaceCard(activeBorder: false) {
                    VStack(alignment: .leading, spacing: 12) {
                        HStack {
                            VStack(alignment: .leading, spacing: 2) {
                                Text("车机座舱壁纸（含 LTPO OLED 防烧屏）")
                                    .font(.system(size: 15, weight: .semibold))
                                    .foregroundColor(pal.textPrimary)
                                Text("仅在座舱主页与影音库显示，投屏播放页自动隐藏以保证 60fps 流畅")
                                    .font(.caption)
                                    .foregroundColor(pal.textSecondary)
                            }
                            Spacer()
                            Button("选择图片...") { vm.pickWallpaperImage() }
                            if vm.prefs.wallpaperConfigured {
                                Button("清除") { vm.clearWallpaperImage() }
                                    .foregroundColor(.red)
                            }
                        }

                        Picker("内置壁纸预设", selection: $vm.prefs.portalConfig.wallpaper) {
                            Text("默认光场").tag("none")
                            Text("极越星云").tag("nebula")
                            Text("极地极光").tag("aurora")
                            Text("落日熔金").tag("sunset")
                            Text("深海静谧").tag("ocean")
                            Text("纯黑星点").tag("ltpo_stars")
                            if vm.prefs.wallpaperConfigured {
                                Text("自定义图片").tag("custom")
                            }
                        }
                        .pickerStyle(.segmented)
                        .onChange(of: vm.prefs.portalConfig.wallpaper) { _ in vm.savePreferencesAndBroadcast() }

                        HStack(spacing: 16) {
                            Text("压暗蒙层")
                                .font(.system(size: 13, weight: .medium))
                                .foregroundColor(pal.textSecondary)
                            Picker("压暗蒙层", selection: $vm.prefs.portalConfig.wallpaperDim) {
                                Text("清透 30%").tag(30)
                                Text("适中 45%").tag(45)
                                Text("深邃 65%").tag(65)
                            }
                            .pickerStyle(.segmented)
                            .frame(maxWidth: 280)
                            .onChange(of: vm.prefs.portalConfig.wallpaperDim) { _ in vm.savePreferencesAndBroadcast() }

                            Spacer()
                            Toggle("LTPO 防烧屏保护（微移+降亮）", isOn: $vm.prefs.portalConfig.wallpaperBurnInGuard)
                                .onChange(of: vm.prefs.portalConfig.wallpaperBurnInGuard) { _ in vm.savePreferencesAndBroadcast() }
                        }
                    }
                    .padding(18)
                }

                surfaceCard(activeBorder: false) {
                    VStack(alignment: .leading, spacing: 10) {
                        Text("车机桌面卡片编排")
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundColor(pal.textPrimary)
                        ForEach($vm.prefs.portalConfig.widgets) { $widget in
                            HStack {
                                Toggle("", isOn: $widget.enabled)
                                    .labelsHidden()
                                    .onChange(of: widget.enabled) { _ in vm.savePreferencesAndBroadcast() }
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(widget.title).font(.system(size: 14, weight: .medium)).foregroundColor(pal.textPrimary)
                                    Text(widget.url ?? widget.subtitle ?? widget.type)
                                        .font(.caption).foregroundColor(pal.textSecondary)
                                }
                                Spacer()
                                Button("↑") { vm.moveWidget(id: widget.id, delta: -1) }
                                Button("↓") { vm.moveWidget(id: widget.id, delta: 1) }
                                if widget.type == "link" {
                                    Button("删除") { vm.removeWidget(id: widget.id) }.foregroundColor(.red)
                                }
                            }
                            Divider()
                        }

                        HStack {
                            TextField("快捷名称", text: $newLinkTitle).textFieldStyle(.roundedBorder)
                            TextField("网址（推荐 m. 移动版）", text: $newLinkURL).textFieldStyle(.roundedBorder)
                            pillBtn(title: "添加卡片", icon: "plus", primary: true) {
                                guard !newLinkTitle.trimmingCharacters(in: .whitespaces).isEmpty else { return }
                                vm.addLinkWidget(title: newLinkTitle.trimmingCharacters(in: .whitespaces), url: newLinkURL.trimmingCharacters(in: .whitespaces), color: "#6B21D9")
                                newLinkTitle = ""
                                newLinkURL = "https://"
                            }
                        }
                    }
                    .padding(18)
                }
            }
            .padding(.horizontal, 24)
            .padding(.bottom, 20)
        }
    }

    private var mediaRootsTab: some View {
        VStack(alignment: .leading, spacing: 14) {
            surfaceCard(activeBorder: false) {
                HStack {
                    VStack(alignment: .leading, spacing: 3) {
                        Text("本地影音库目录")
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundColor(pal.textPrimary)
                        Text("支持 MP4 / MKV / WEBM / MP3 / FLAC，车机大屏 60fps 原画直放与断点续播")
                            .font(.caption).foregroundColor(pal.textSecondary)
                    }
                    Spacer()
                    pillBtn(title: "添加目录", icon: "folder.badge.plus", primary: true) {
                        vm.addMediaRootDirectory()
                    }
                }
                .padding(18)
            }

            if vm.prefs.mediaRoots.isEmpty {
                Spacer()
                HStack {
                    Spacer()
                    Text("尚未添加本地影音目录").foregroundColor(pal.textSecondary)
                    Spacer()
                }
                Spacer()
            } else {
                ScrollView {
                    VStack(spacing: 10) {
                        ForEach(vm.prefs.mediaRoots) { root in
                            surfaceCard(activeBorder: false) {
                                HStack {
                                    Image(systemName: "folder.fill").foregroundColor(MacLuminousPalette.purpleLight)
                                    VStack(alignment: .leading) {
                                        Text(root.name).font(.system(size: 14, weight: .medium)).foregroundColor(pal.textPrimary)
                                        Text(root.path).font(.caption).foregroundColor(pal.textSecondary)
                                    }
                                    Spacer()
                                    Button("移除") { vm.removeMediaRoot(id: root.id) }.foregroundColor(.red)
                                }
                                .padding(14)
                            }
                        }
                    }
                }
            }
        }
        .padding(.horizontal, 24)
        .padding(.bottom, 20)
    }

    private var securityAndAboutTab: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                // 安全访问中心
                surfaceCard(activeBorder: vm.prefs.pinEnabled) {
                    VStack(alignment: .leading, spacing: 14) {
                        Toggle(isOn: $vm.prefs.pinEnabled) {
                            VStack(alignment: .leading, spacing: 2) {
                                Text("启用 6 位局域网访问安全码")
                                    .font(.system(size: 15, weight: .semibold))
                                    .foregroundColor(pal.textPrimary)
                                Text("公共 Wi-Fi 建议开启；连续输错 5 次将自动锁定 30 秒")
                                    .font(.caption)
                                    .foregroundColor(pal.textSecondary)
                            }
                        }
                        .onChange(of: vm.prefs.pinEnabled) { _ in vm.savePreferencesAndBroadcast() }

                        if vm.prefs.pinEnabled {
                            HStack {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text("当前安全码").font(.caption).foregroundColor(pal.textSecondary)
                                    Text(vm.prefs.accessPin)
                                        .font(.system(size: 24, weight: .bold, design: .monospaced))
                                        .foregroundColor(pal.accentText)
                                }
                                Spacer()
                                Button("换一个安全码") { vm.regenerateAccessPin() }
                                    .buttonStyle(.bordered)
                                pillBtn(title: "复制免输直连链接", icon: "link", primary: true) {
                                    NSPasteboard.general.clearContents()
                                    NSPasteboard.general.setString(vm.primaryShareURL, forType: .string)
                                    vm.statusMessage = "已复制直连安全链接"
                                }
                            }
                            .padding(14)
                            .background(pal.subtle)
                            .cornerRadius(14)
                        }

                        Divider()

                        Toggle(isOn: $vm.prefs.allowRemoteControl) {
                            VStack(alignment: .leading, spacing: 2) {
                                Text("允许车机端远程控制本机鼠标与键盘")
                                    .font(.system(size: 14, weight: .medium))
                                    .foregroundColor(pal.textPrimary)
                                Text("关闭后车机仅可观看投屏与播放本地影音，无法操控 Mac")
                                    .font(.caption)
                                    .foregroundColor(pal.textSecondary)
                            }
                        }
                        .onChange(of: vm.prefs.allowRemoteControl) { _ in vm.savePreferencesAndBroadcast() }
                    }
                    .padding(18)
                }

                // 帮助、协议与隐私政策
                surfaceCard(activeBorder: false) {
                    VStack(alignment: .leading, spacing: 10) {
                        Text("说明、隐私政策与开源许可")
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundColor(pal.textPrimary)
                        HStack(spacing: 10) {
                            pillBtn(title: "详细使用教程", icon: "book", primary: true) {
                                showTutorial = true
                            }
                            pillBtn(title: "隐私政策", icon: "hand.raised", primary: false) {
                                activeDoc = LegalDocItem(title: "JY Cast 隐私政策", content: MacLegalDocs.privacyPolicy)
                            }
                            pillBtn(title: "用户协议与行车安全", icon: "doc.text", primary: false) {
                                activeDoc = LegalDocItem(title: "用户服务协议与行车安全", content: MacLegalDocs.termsOfService)
                            }
                            pillBtn(title: "开源软件许可", icon: "chevron.left.forwardslash.chevron.right", primary: false) {
                                activeDoc = LegalDocItem(title: "第三方开源软件许可", content: MacLegalDocs.openSourceNotices)
                            }
                        }
                    }
                    .padding(18)
                }

                // 关于版本卡片
                surfaceCard(activeBorder: false) {
                    HStack(spacing: 16) {
                        JiyueMacLogo(size: 52)
                        VStack(alignment: .leading, spacing: 4) {
                            Text(AppMeta.appName)
                                .font(.system(size: 17, weight: .semibold))
                                .foregroundColor(pal.textPrimary)
                            Text("版本 v\(AppMeta.versionName) (Build \(AppMeta.versionCode)) · 隐私政策 \(AppMeta.policyVersion)")
                                .font(.system(size: 13))
                                .foregroundColor(pal.accentText)
                            Text("\(AppMeta.copyright) · 100% 本地局域网直连，零云端数据上传")
                                .font(.caption)
                                .foregroundColor(pal.textSecondary)
                        }
                        Spacer()
                    }
                    .padding(18)
                }
            }
            .padding(.horizontal, 24)
            .padding(.bottom, 20)
        }
    }

    private var footerStatus: some View {
        HStack {
            Circle().fill(vm.serverRunning ? Color.green : Color.gray).frame(width: 7, height: 7)
            Text(vm.statusMessage)
                .font(.caption)
                .foregroundColor(pal.textSecondary)
            Spacer()
            Text("v\(AppMeta.versionName) (Build \(AppMeta.versionCode)) · 端口 \(vm.prefs.port)")
                .font(.caption)
                .foregroundColor(pal.textSecondary)
        }
        .padding(.horizontal, 20)
        .padding(.vertical, 9)
        .background(pal.barBg)
        .overlay(Divider().opacity(isDark ? 0.25 : 1), alignment: .top)
    }

    private func surfaceCard<Content: View>(activeBorder: Bool, @ViewBuilder content: () -> Content) -> some View {
        content()
            .background(pal.card)
            .cornerRadius(22)
            .overlay(
                RoundedRectangle(cornerRadius: 22)
                    .stroke(activeBorder ? MacLuminousPalette.purpleLight.opacity(0.48) : pal.border, lineWidth: 1)
            )
            .shadow(color: Color.black.opacity(isDark ? 0.25 : 0.04), radius: 8, x: 0, y: 3)
    }

    private func quickIcon(symbol: String, label: String, active: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            VStack(spacing: 6) {
                Image(systemName: symbol)
                    .font(.system(size: 20, weight: .regular))
                    .foregroundColor(active ? pal.accentText : pal.textPrimary)
                    .frame(width: 44, height: 44)
                    .background(active ? pal.purpleSoft : Color.clear)
                    .clipShape(Circle())
                Text(label)
                    .font(.system(size: 12, weight: active ? .semibold : .regular))
                    .foregroundColor(active ? pal.accentText : pal.textSecondary)
            }
            .frame(maxWidth: .infinity)
        }
        .buttonStyle(.plain)
    }

    private func capsuleCard(icon: String, title: String, subtitle: String, active: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            surfaceCard(activeBorder: active) {
                HStack(spacing: 14) {
                    Image(systemName: icon)
                        .font(.system(size: 20, weight: .regular))
                        .foregroundColor(active ? pal.accentText : pal.textPrimary)
                        .frame(width: 28)
                    VStack(alignment: .leading, spacing: 3) {
                        Text(title)
                            .font(.system(size: 15, weight: .medium))
                            .foregroundColor(active ? pal.accentText : pal.textPrimary)
                        Text(subtitle)
                            .font(.system(size: 12))
                            .foregroundColor(pal.textSecondary)
                            .lineLimit(1)
                    }
                    Spacer()
                }
                .padding(.horizontal, 18)
                .padding(.vertical, 16)
            }
        }
        .buttonStyle(.plain)
    }

    private var tutorialSheetView: some View {
        let chapters = MacLegalDocs.tutorialChapters
        let active = chapters.first(where: { $0.id == tutorialChapterId }) ?? chapters[0]
        return VStack(spacing: 0) {
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    Text("JY Cast 详细使用教程")
                        .font(.system(size: 18, weight: .semibold))
                        .foregroundColor(pal.textPrimary)
                    Text("v\(AppMeta.versionName) (Build \(AppMeta.versionCode)) · 覆盖连接、车机座舱、投屏与 FAQ")
                        .font(.caption)
                        .foregroundColor(pal.textSecondary)
                }
                Spacer()
                Button("关闭") { showTutorial = false }
                    .buttonStyle(.borderedProminent)
                    .tint(MacLuminousPalette.purple)
            }
            .padding(.horizontal, 22)
            .padding(.vertical, 16)
            .background(pal.barBg)
            Divider()
            HStack(spacing: 0) {
                VStack(alignment: .leading, spacing: 6) {
                    ForEach(chapters) { ch in
                        let sel = ch.id == active.id
                        Button {
                            tutorialChapterId = ch.id
                        } label: {
                            Text(ch.shortTitle)
                                .font(.system(size: 13, weight: sel ? .semibold : .regular))
                                .foregroundColor(sel ? .white : pal.textPrimary)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .padding(.horizontal, 12)
                                .padding(.vertical, 9)
                                .background(sel ? MacLuminousPalette.purple : Color.clear)
                                .cornerRadius(10)
                        }
                        .buttonStyle(.plain)
                    }
                    Spacer()
                }
                .padding(14)
                .frame(width: 184)
                .background(pal.subtle.opacity(0.6))

                Divider()

                ScrollView {
                    VStack(alignment: .leading, spacing: 14) {
                        Text(active.title)
                            .font(.system(size: 17, weight: .semibold))
                            .foregroundColor(pal.textPrimary)
                        Text(active.summary)
                            .font(.system(size: 13))
                            .foregroundColor(pal.textSecondary)

                        ForEach(Array(active.steps.enumerated()), id: \.element.id) { idx, step in
                            VStack(alignment: .leading, spacing: 6) {
                                HStack(spacing: 8) {
                                    Text("\(idx + 1)")
                                        .font(.system(size: 11, weight: .bold))
                                        .foregroundColor(.white)
                                        .frame(width: 22, height: 22)
                                        .background(MacLuminousPalette.purple)
                                        .clipShape(Circle())
                                    Text(step.title)
                                        .font(.system(size: 14, weight: .semibold))
                                        .foregroundColor(pal.textPrimary)
                                }
                                Text(step.detail)
                                    .font(.system(size: 13))
                                    .lineSpacing(4)
                                    .foregroundColor(pal.textSecondary)
                            }
                            .padding(14)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(pal.subtle)
                            .cornerRadius(14)
                        }

                        if let tip = active.tip, !tip.isEmpty {
                            VStack(alignment: .leading, spacing: 4) {
                                Text("💡 小贴士")
                                    .font(.system(size: 12.5, weight: .semibold))
                                    .foregroundColor(pal.accentText)
                                Text(tip)
                                    .font(.system(size: 12.5))
                                    .lineSpacing(3.5)
                                    .foregroundColor(pal.textPrimary)
                            }
                            .padding(14)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(pal.purpleSoft)
                            .cornerRadius(14)
                        }
                    }
                    .padding(20)
                }
            }
        }
        .background(pal.bg)
        .frame(width: 720, height: 500)
    }

    private func pillBtn(title: String, icon: String, primary: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Label(title, systemImage: icon)
                .font(.system(size: 13, weight: .medium))
                .foregroundColor(primary ? .white : pal.textPrimary)
                .padding(.horizontal, 14)
                .padding(.vertical, 8)
                .background(primary ? MacLuminousPalette.purple : pal.subtle)
                .clipShape(Capsule())
        }
        .buttonStyle(.plain)
    }
}
