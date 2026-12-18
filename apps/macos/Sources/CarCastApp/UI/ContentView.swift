import AppKit
import CarCastCore
import SwiftUI

private enum JiyueMacPalette {
    static let purple = Color(red: 0x6B / 255.0, green: 0x21 / 255.0, blue: 0xD9 / 255.0)
    static let purpleLight = Color(red: 0x8B / 255.0, green: 0x46 / 255.0, blue: 0xF7 / 255.0)
    static let purpleDeep = Color(red: 0x43 / 255.0, green: 0x0D / 255.0, blue: 0x9A / 255.0)
    static let purpleSoft = Color(red: 0xF2 / 255.0, green: 0xEB / 255.0, blue: 0xFC / 255.0)
    static let bg = Color(red: 0xF4 / 255.0, green: 0xF5 / 255.0, blue: 0xF8 / 255.0)
    static let card = Color.white
    static let subtle = Color(red: 0xF0 / 255.0, green: 0xF1 / 255.0, blue: 0xF6 / 255.0)
    static let border = Color(red: 0xEA / 255.0, green: 0xEC / 255.0, blue: 0xF2 / 255.0)
    static let textPrimary = Color(red: 0x14 / 255.0, green: 0x15 / 255.0, blue: 0x1A / 255.0)
    static let textSecondary = Color(red: 0x8A / 255.0, green: 0x8D / 255.0, blue: 0x99 / 255.0)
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
                    Gradient(colors: [JiyueMacPalette.purpleLight, JiyueMacPalette.purple, JiyueMacPalette.purpleDeep]),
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

public struct ContentView: View {
    @ObservedObject var vm: AppViewModel
    @State private var selectedTab = 0
    @State private var newLinkTitle = ""
    @State private var newLinkURL = "https://"

    public init(vm: AppViewModel) {
        self.vm = vm
    }

    public var body: some View {
        VStack(spacing: 0) {
            topNavigation
            sectionAnchorBar
            Group {
                switch selectedTab {
                case 0: jiyueBentoHome
                case 1: portalEditorTab
                default: mediaRootsTab
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            footerStatus
        }
        .background(JiyueMacPalette.bg)
        .preferredColorScheme(.light)
        .frame(minWidth: 820, minHeight: 600)
    }

    private var topNavigation: some View {
        HStack(spacing: 14) {
            HStack(spacing: 10) {
                JiyueMacLogo(size: 34)
                VStack(alignment: .leading, spacing: 2) {
                    Text("CarCast 智联座舱")
                        .font(.system(size: 18, weight: .semibold))
                        .foregroundColor(JiyueMacPalette.textPrimary)
                    Text(vm.primaryURL)
                        .font(.system(size: 12, design: .monospaced))
                        .foregroundColor(JiyueMacPalette.textSecondary)
                }
            }
            Spacer()
            HStack(spacing: 8) {
                pillBtn(title: "复制地址", icon: "doc.on.doc", primary: false) {
                    NSPasteboard.general.clearContents()
                    NSPasteboard.general.setString(vm.primaryURL, forType: .string)
                    vm.statusMessage = "已复制：\(vm.primaryURL)"
                }
                pillBtn(title: "本机预览", icon: "safari", primary: false) {
                    if let url = URL(string: "http://127.0.0.1:\(vm.prefs.port)") {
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
        .background(Color.white)
        .overlay(Divider(), alignment: .bottom)
    }

    private var sectionAnchorBar: some View {
        HStack(spacing: 28) {
            anchorTab(title: "快捷功能", idx: 0)
            anchorTab(title: "车机页面定制", idx: 1)
            anchorTab(title: "本地影音库", idx: 2)
            Spacer()
            Button {
                vm.refreshNetwork()
                Task { await vm.refreshSources() }
            } label: {
                Label("刷新状态", systemImage: "arrow.clockwise")
                    .font(.system(size: 13))
                    .foregroundColor(JiyueMacPalette.textPrimary)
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
                    .foregroundColor(selectedTab == idx ? JiyueMacPalette.textPrimary : JiyueMacPalette.textSecondary)
                Capsule()
                    .fill(selectedTab == idx ? JiyueMacPalette.purple : Color.clear)
                    .frame(width: 24, height: 3)
            }
        }
        .buttonStyle(.plain)
    }

    private var jiyueBentoHome: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                // 5 格极越无框细线快捷横排
                HStack(spacing: 0) {
                    quickIcon(symbol: "power", label: "本地服务", active: vm.serverRunning) {
                        if vm.serverRunning { vm.stopServer() } else { vm.startServer() }
                    }
                    quickIcon(symbol: "airplayvideo", label: "实时投屏", active: vm.isCasting) {
                        Task { if vm.isCasting { await vm.stopCasting() } else { await vm.startCasting() } }
                    }
                    quickIcon(symbol: "speaker.wave.2", label: "系统声音", active: vm.audioEnabled) {
                        vm.audioEnabled.toggle()
                        vm.broadcastHostStatus()
                    }
                    quickIcon(symbol: "hand.tap", label: "触摸反控", active: vm.controlEnabled && vm.accessibilityGranted) {
                        if !vm.accessibilityGranted { vm.requestAccessibilityPermission() }
                        else { vm.controlEnabled.toggle(); vm.broadcastHostStatus() }
                    }
                    quickIcon(symbol: "doc.on.doc", label: "复制地址", active: false) {
                        NSPasteboard.general.clearContents()
                        NSPasteboard.general.setString(vm.primaryURL, forType: .string)
                        vm.statusMessage = "已复制：\(vm.primaryURL)"
                    }
                }
                .padding(.vertical, 6)

                // 核心不对称双列 Bento 布局（1:1 呼应极越 App 截图）
                HStack(alignment: .top, spacing: 14) {
                    // 左列：2 张大圆角主视觉卡片
                    VStack(spacing: 14) {
                        // 大卡 1：仿「29°C 车内温度」服务大卡
                        jiyueCard(activeBorder: vm.serverRunning) {
                            VStack(alignment: .leading, spacing: 18) {
                                HStack(alignment: .top) {
                                    VStack(alignment: .leading, spacing: 4) {
                                        Text(vm.isCasting ? "LIVE" : "\(vm.prefs.port)")
                                            .font(.system(size: 38, weight: .light))
                                            .foregroundColor(vm.isCasting ? JiyueMacPalette.purple : JiyueMacPalette.textPrimary)
                                        Text(vm.serverRunning ? "局域网服务在线" : "服务已暂停")
                                            .font(.system(size: 14))
                                            .foregroundColor(JiyueMacPalette.textPrimary)
                                    }
                                    Spacer()
                                    Button {
                                        if vm.serverRunning { vm.stopServer() } else { vm.startServer() }
                                    } label: {
                                        Image(systemName: "power")
                                            .font(.system(size: 18, weight: .medium))
                                            .foregroundColor(vm.serverRunning ? .white : JiyueMacPalette.textPrimary)
                                            .frame(width: 48, height: 48)
                                            .background(vm.serverRunning ? JiyueMacPalette.purple : JiyueMacPalette.subtle)
                                            .clipShape(Circle())
                                    }
                                    .buttonStyle(.plain)
                                }
                                HStack {
                                    Text("已连车机 \(vm.connectedClients) 台 · \(vm.ips.first ?? "127.0.0.1")")
                                        .font(.system(size: 12))
                                        .foregroundColor(JiyueMacPalette.textSecondary)
                                    Spacer()
                                    HStack(spacing: 5) {
                                        Circle().fill(vm.serverRunning ? JiyueMacPalette.purple : Color.gray.opacity(0.3)).frame(width: 6, height: 6)
                                        Circle().fill(vm.isCasting ? JiyueMacPalette.purpleLight : Color.gray.opacity(0.2)).frame(width: 6, height: 6)
                                    }
                                }
                            }
                            .padding(20)
                        }

                        // 大卡 2：投屏源与端口配置卡片
                        jiyueCard(activeBorder: vm.isCasting) {
                            VStack(alignment: .leading, spacing: 12) {
                                Text("投屏画面源选择")
                                    .font(.system(size: 14, weight: .semibold))
                                    .foregroundColor(JiyueMacPalette.textPrimary)
                                Picker("", selection: $vm.selectedSourceId) {
                                    ForEach(vm.sources) { item in
                                        Text(item.title).tag(item.id)
                                    }
                                }
                                .labelsHidden()
                                HStack {
                                    Text("监听端口")
                                        .font(.system(size: 12))
                                        .foregroundColor(JiyueMacPalette.textSecondary)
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

                    // 右列：4 张胶囊横卡
                    VStack(spacing: 12) {
                        capsuleCard(
                            icon: "display",
                            title: vm.isCasting ? "停止屏幕投屏" : "启动屏幕投屏",
                            subtitle: vm.isCasting ? "正在推流 \(vm.targetHeight)P · \(vm.targetFps)fps" : "ScreenCaptureKit 硬件编码",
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
                            if vm.targetHeight == 1080 && vm.targetFps == 30 {
                                vm.targetFps = 60
                            } else if vm.targetHeight == 1080 {
                                vm.targetHeight = 720; vm.targetFps = 30
                            } else {
                                vm.targetHeight = 1080; vm.targetFps = 30
                            }
                        }
                        capsuleCard(
                            icon: "hand.point.up.left",
                            title: "辅助功能反控",
                            subtitle: vm.accessibilityGranted ? "已授权 · 车机可直接点控 Mac" : "点击前往授权辅助功能",
                            active: vm.accessibilityGranted && vm.controlEnabled
                        ) {
                            if !vm.accessibilityGranted { vm.requestAccessibilityPermission() }
                            else { vm.controlEnabled.toggle(); vm.broadcastHostStatus() }
                        }
                        capsuleCard(
                            icon: "wifi",
                            title: "全部局域网地址",
                            subtitle: vm.ips.isEmpty ? "未检测到 Wi-Fi/热点" : vm.ips.map { "http://\($0):\(vm.prefs.port)" }.joined(separator: "  "),
                            active: false
                        ) {
                            NSPasteboard.general.clearContents()
                            NSPasteboard.general.setString(vm.primaryURL, forType: .string)
                            vm.statusMessage = "已复制：\(vm.primaryURL)"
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
                jiyueCard(activeBorder: false) {
                    VStack(alignment: .leading, spacing: 12) {
                        Text("车机浏览器首页工作模式（实时热更新）")
                            .font(.system(size: 15, weight: .semibold))
                        Picker("首页模式", selection: $vm.prefs.portalConfig.portalMode) {
                            Text("iOS 27 液态玻璃仪表盘").tag("dashboard")
                            Text("自定义 HTML 静态站点").tag("custom_site")
                        }
                        .pickerStyle(.segmented)
                        .onChange(of: vm.prefs.portalConfig.portalMode) { _ in vm.savePreferencesAndBroadcast() }

                        HStack(spacing: 18) {
                            Toggle("显示悬浮时钟", isOn: $vm.prefs.portalConfig.showClock)
                                .onChange(of: vm.prefs.portalConfig.showClock) { _ in vm.savePreferencesAndBroadcast() }
                            Toggle("显示顶部灵动岛", isOn: $vm.prefs.portalConfig.showStatusBar)
                                .onChange(of: vm.prefs.portalConfig.showStatusBar) { _ in vm.savePreferencesAndBroadcast() }
                        }

                        Divider()
                        HStack {
                            Text("自定义站点目录：\(vm.prefs.customSiteDir ?? "未设置")")
                                .font(.system(size: 12, design: .monospaced))
                                .foregroundColor(JiyueMacPalette.textSecondary)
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

                jiyueCard(activeBorder: false) {
                    VStack(alignment: .leading, spacing: 10) {
                        Text("车机桌面卡片编排").font(.system(size: 15, weight: .semibold))
                        ForEach($vm.prefs.portalConfig.widgets) { $widget in
                            HStack {
                                Toggle("", isOn: $widget.enabled)
                                    .labelsHidden()
                                    .onChange(of: widget.enabled) { _ in vm.savePreferencesAndBroadcast() }
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(widget.title).font(.system(size: 14, weight: .medium))
                                    Text(widget.url ?? widget.subtitle ?? widget.type)
                                        .font(.caption).foregroundColor(JiyueMacPalette.textSecondary)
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
            jiyueCard(activeBorder: false) {
                HStack {
                    VStack(alignment: .leading, spacing: 3) {
                        Text("本地影音 60fps 硬件直解目录")
                            .font(.system(size: 15, weight: .semibold))
                        Text("支持 MP4 / MKV / WEBM / MP3 / FLAC，车机通过 HTTP 206 流式直接播放")
                            .font(.caption).foregroundColor(JiyueMacPalette.textSecondary)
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
                    Text("尚未添加本地影音目录").foregroundColor(JiyueMacPalette.textSecondary)
                    Spacer()
                }
                Spacer()
            } else {
                ScrollView {
                    VStack(spacing: 10) {
                        ForEach(vm.prefs.mediaRoots) { root in
                            jiyueCard(activeBorder: false) {
                                HStack {
                                    Image(systemName: "folder.fill").foregroundColor(JiyueMacPalette.purple)
                                    VStack(alignment: .leading) {
                                        Text(root.name).font(.system(size: 14, weight: .medium))
                                        Text(root.path).font(.caption).foregroundColor(JiyueMacPalette.textSecondary)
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

    private var footerStatus: some View {
        HStack {
            Circle().fill(vm.serverRunning ? JiyueMacPalette.purple : Color.gray).frame(width: 7, height: 7)
            Text(vm.statusMessage)
                .font(.caption)
                .foregroundColor(JiyueMacPalette.textSecondary)
            Spacer()
            Text("极越紫 #6B21D9 · 端口 \(vm.prefs.port)")
                .font(.caption)
                .foregroundColor(JiyueMacPalette.textSecondary)
        }
        .padding(.horizontal, 20)
        .padding(.vertical, 9)
        .background(Color.white)
        .overlay(Divider(), alignment: .top)
    }

    private func jiyueCard<Content: View>(activeBorder: Bool, @ViewBuilder content: () -> Content) -> some View {
        content()
            .background(JiyueMacPalette.card)
            .cornerRadius(22)
            .overlay(
                RoundedRectangle(cornerRadius: 22)
                    .stroke(activeBorder ? JiyueMacPalette.purple.opacity(0.38) : JiyueMacPalette.border, lineWidth: 1)
            )
            .shadow(color: Color.black.opacity(0.03), radius: 8, x: 0, y: 3)
    }

    private func quickIcon(symbol: String, label: String, active: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            VStack(spacing: 6) {
                Image(systemName: symbol)
                    .font(.system(size: 20, weight: .regular))
                    .foregroundColor(active ? JiyueMacPalette.purple : JiyueMacPalette.textPrimary)
                    .frame(width: 44, height: 44)
                    .background(active ? JiyueMacPalette.purpleSoft : Color.clear)
                    .clipShape(Circle())
                Text(label)
                    .font(.system(size: 12, weight: active ? .semibold : .regular))
                    .foregroundColor(active ? JiyueMacPalette.purple : JiyueMacPalette.textSecondary)
            }
            .frame(maxWidth: .infinity)
        }
        .buttonStyle(.plain)
    }

    private func capsuleCard(icon: String, title: String, subtitle: String, active: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            jiyueCard(activeBorder: active) {
                HStack(spacing: 14) {
                    Image(systemName: icon)
                        .font(.system(size: 20, weight: .regular))
                        .foregroundColor(active ? JiyueMacPalette.purple : JiyueMacPalette.textPrimary)
                        .frame(width: 28)
                    VStack(alignment: .leading, spacing: 3) {
                        Text(title)
                            .font(.system(size: 15, weight: .medium))
                            .foregroundColor(active ? JiyueMacPalette.purple : JiyueMacPalette.textPrimary)
                        Text(subtitle)
                            .font(.system(size: 12))
                            .foregroundColor(JiyueMacPalette.textSecondary)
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

    private func pillBtn(title: String, icon: String, primary: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Label(title, systemImage: icon)
                .font(.system(size: 13, weight: .medium))
                .foregroundColor(primary ? .white : JiyueMacPalette.textPrimary)
                .padding(.horizontal, 14)
                .padding(.vertical, 8)
                .background(primary ? JiyueMacPalette.purple : JiyueMacPalette.subtle)
                .clipShape(Capsule())
        }
        .buttonStyle(.plain)
    }
}
