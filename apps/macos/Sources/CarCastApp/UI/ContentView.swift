import AppKit
import CarCastCore
import SwiftUI

public struct ContentView: View {
    @ObservedObject var vm: AppViewModel
    @State private var selectedTab = 0
    @State private var newLinkTitle = ""
    @State private var newLinkURL = "https://"
    @State private var newLinkColor = "#0284c7"

    public init(vm: AppViewModel) {
        self.vm = vm
    }

    public var body: some View {
        VStack(spacing: 0) {
            headerBar
            Divider()
            TabView(selection: $selectedTab) {
                castAndServerTab
                    .tabItem { Label("投屏与服务", systemImage: "tv.and.mediabox") }
                    .tag(0)
                portalEditorTab
                    .tabItem { Label("自定义车机页", systemImage: "square.grid.2x2") }
                    .tag(1)
                mediaRootsTab
                    .tabItem { Label("本地影音库", systemImage: "film.stack") }
                    .tag(2)
            }
            .padding(16)
            Divider()
            footerStatus
        }
        .frame(minWidth: 780, minHeight: 560)
    }

    private var headerBar: some View {
        HStack(spacing: 14) {
            VStack(alignment: .leading, spacing: 3) {
                HStack(spacing: 8) {
                    Text("CarCast")
                        .font(.title2.bold())
                    Text(vm.serverRunning ? "服务在线" : "已停止")
                        .font(.caption.bold())
                        .padding(.horizontal, 8)
                        .padding(.vertical, 3)
                        .background(vm.serverRunning ? Color.green.opacity(0.2) : Color.red.opacity(0.2))
                        .foregroundColor(vm.serverRunning ? .green : .red)
                        .cornerRadius(999)
                }
                Text("车机浏览器访问：\(vm.primaryURL)（已连车机：\(vm.connectedClients)）")
                    .font(.system(.subheadline, design: .monospaced))
                    .foregroundColor(.secondary)
            }
            Spacer()
            Button("复制地址") {
                NSPasteboard.general.clearContents()
                NSPasteboard.general.setString(vm.primaryURL, forType: .string)
                vm.statusMessage = "已复制：\(vm.primaryURL)"
            }
            Button("本机预览") {
                if let url = URL(string: "http://127.0.0.1:\(vm.prefs.port)") {
                    NSWorkspace.shared.open(url)
                }
            }
            Button(vm.serverRunning ? "停止服务" : "启动服务") {
                if vm.serverRunning { vm.stopServer() } else { vm.startServer() }
            }
            .buttonStyle(.borderedProminent)
        }
        .padding(.horizontal, 18)
        .padding(.vertical, 12)
    }

    private var castAndServerTab: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                GroupBox("局域网 / 热点访问地址") {
                    VStack(alignment: .leading, spacing: 8) {
                        HStack {
                            Text("监听端口：")
                            TextField("8889", value: $vm.prefs.port, format: .number)
                                .frame(width: 90)
                            Button("应用并重启服务") {
                                vm.savePreferencesAndBroadcast()
                                vm.startServer()
                            }
                            Spacer()
                            Button("刷新网卡 IP") { vm.refreshNetwork() }
                        }
                        if vm.ips.isEmpty {
                            Text("未检测到局域网 IP，请先连接 Wi-Fi 或开启 Mac 热点。")
                                .foregroundColor(.orange)
                        } else {
                            ForEach(vm.ips, id: \.self) { ip in
                                HStack {
                                    Text("http://\(ip):\(vm.prefs.port)")
                                        .font(.system(.body, design: .monospaced).bold())
                                    Spacer()
                                    Button("复制") {
                                        NSPasteboard.general.clearContents()
                                        NSPasteboard.general.setString("http://\(ip):\(vm.prefs.port)", forType: .string)
                                    }
                                    .buttonStyle(.bordered)
                                }
                            }
                        }
                    }
                    .padding(8)
                }

                GroupBox("屏幕 / 窗口低延迟投屏（WebRTC 硬件编码）") {
                    VStack(alignment: .leading, spacing: 12) {
                        HStack {
                            Picker("投屏源：", selection: $vm.selectedSourceId) {
                                ForEach(vm.sources) { item in
                                    Text(item.title).tag(item.id)
                                }
                            }
                            Button("刷新列表") {
                                Task { await vm.refreshSources() }
                            }
                        }

                        HStack(spacing: 18) {
                            Picker("分辨率", selection: $vm.targetHeight) {
                                Text("1080P").tag(1080)
                                Text("720P").tag(720)
                            }
                            .frame(width: 160)

                            Picker("帧率", selection: $vm.targetFps) {
                                Text("60 fps").tag(60)
                                Text("30 fps").tag(30)
                            }
                            .frame(width: 150)

                            Toggle("同步系统声音", isOn: $vm.audioEnabled)
                            Toggle("允许车机触摸反控", isOn: $vm.controlEnabled)
                                .onChange(of: vm.controlEnabled) { _ in vm.broadcastHostStatus() }
                        }

                        HStack(spacing: 12) {
                            Button(vm.isCasting ? "停止投屏" : "开始投屏到车机") {
                                Task {
                                    if vm.isCasting { await vm.stopCasting() } else { await vm.startCasting() }
                                }
                            }
                            .buttonStyle(.borderedProminent)
                            .tint(vm.isCasting ? .red : .green)

                            if !vm.accessibilityGranted {
                                Button("授权「辅助功能」以启用反控") {
                                    vm.requestAccessibilityPermission()
                                }
                                .buttonStyle(.bordered)
                            } else {
                                Label("反控权限已就绪", systemImage: "checkmark.seal.fill")
                                    .foregroundColor(.green)
                                    .font(.callout)
                            }
                        }
                    }
                    .padding(8)
                }
            }
        }
    }

    private var portalEditorTab: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                GroupBox("首页工作模式（修改后车机浏览器实时热更新）") {
                    VStack(alignment: .leading, spacing: 10) {
                        Picker("首页模式", selection: $vm.prefs.portalConfig.portalMode) {
                            Text("可视化车机仪表盘").tag("dashboard")
                            Text("自定义 HTML 静态站点接管首页").tag("custom_site")
                        }
                        .pickerStyle(.segmented)
                        .onChange(of: vm.prefs.portalConfig.portalMode) { _ in vm.savePreferencesAndBroadcast() }

                        HStack(spacing: 16) {
                            Picker("主题", selection: $vm.prefs.portalConfig.theme) {
                                Text("深空蓝").tag("dark")
                                Text("纯黑 AMOLED").tag("amoled")
                            }
                            .frame(width: 220)
                            .onChange(of: vm.prefs.portalConfig.theme) { _ in vm.savePreferencesAndBroadcast() }

                            Toggle("显示大号时钟", isOn: $vm.prefs.portalConfig.showClock)
                                .onChange(of: vm.prefs.portalConfig.showClock) { _ in vm.savePreferencesAndBroadcast() }

                            Toggle("显示顶部状态栏", isOn: $vm.prefs.portalConfig.showStatusBar)
                                .onChange(of: vm.prefs.portalConfig.showStatusBar) { _ in vm.savePreferencesAndBroadcast() }
                        }

                        Divider()
                        HStack {
                            Text("自定义静态站点目录：")
                            Text(vm.prefs.customSiteDir ?? "未设置（可通过 /custom/ 或接管首页访问）")
                                .font(.system(.callout, design: .monospaced))
                                .foregroundColor(.secondary)
                                .lineLimit(1)
                            Spacer()
                            Button("选择文件夹...") { vm.pickCustomSiteDirectory() }
                            if vm.prefs.customSiteDir != nil {
                                Button("清除") { vm.clearCustomSiteDirectory() }
                            }
                        }
                    }
                    .padding(8)
                }

                GroupBox("可视化模块卡片编排") {
                    VStack(alignment: .leading, spacing: 10) {
                        ForEach($vm.prefs.portalConfig.widgets) { $widget in
                            HStack {
                                Toggle("", isOn: $widget.enabled)
                                    .labelsHidden()
                                    .onChange(of: widget.enabled) { _ in vm.savePreferencesAndBroadcast() }
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(widget.title).font(.headline)
                                    Text(widget.url ?? widget.subtitle ?? widget.type)
                                        .font(.caption)
                                        .foregroundColor(.secondary)
                                }
                                Spacer()
                                Button("↑") { vm.moveWidget(id: widget.id, delta: -1) }
                                Button("↓") { vm.moveWidget(id: widget.id, delta: 1) }
                                if widget.type == "link" {
                                    Button("删除") { vm.removeWidget(id: widget.id) }
                                        .foregroundColor(.red)
                                }
                            }
                            .padding(.vertical, 4)
                            Divider()
                        }

                        HStack {
                            TextField("快捷名称（如：音乐电台）", text: $newLinkTitle)
                            TextField("网址（推荐 m. 移动版）", text: $newLinkURL)
                            Button("添加网址卡片") {
                                guard !newLinkTitle.trimmingCharacters(in: .whitespaces).isEmpty else { return }
                                vm.addLinkWidget(title: newLinkTitle.trimmingCharacters(in: .whitespaces), url: newLinkURL.trimmingCharacters(in: .whitespaces), color: newLinkColor)
                                newLinkTitle = ""
                                newLinkURL = "https://"
                            }
                            .buttonStyle(.borderedProminent)
                        }
                    }
                    .padding(8)
                }
            }
        }
    }

    private var mediaRootsTab: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("添加到此处的本地文件夹可通过车机浏览器 /media 60fps 硬解直连播放（支持 MP4 / MKV / WEBM / MP3 / FLAC）")
                    .font(.callout)
                    .foregroundColor(.secondary)
                Spacer()
                Button("+ 添加影音目录") { vm.addMediaRootDirectory() }
                    .buttonStyle(.borderedProminent)
            }

            if vm.prefs.mediaRoots.isEmpty {
                Spacer()
                HStack {
                    Spacer()
                    Text("尚未添加本地影音目录，点击右上角「+ 添加影音目录」开始")
                        .foregroundColor(.secondary)
                    Spacer()
                }
                Spacer()
            } else {
                List(vm.prefs.mediaRoots) { root in
                    HStack {
                        Image(systemName: "folder.fill").foregroundColor(.accentColor)
                        VStack(alignment: .leading) {
                            Text(root.name).font(.headline)
                            Text(root.path).font(.caption).foregroundColor(.secondary)
                        }
                        Spacer()
                        Button("移除") { vm.removeMediaRoot(id: root.id) }
                            .foregroundColor(.red)
                    }
                }
            }
        }
    }

    private var footerStatus: some View {
        HStack {
            Text(vm.statusMessage)
                .font(.caption)
                .foregroundColor(.secondary)
            Spacer()
            Text("端口 \(vm.prefs.port) · 局域网零云端直连")
                .font(.caption)
                .foregroundColor(.secondary)
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 8)
    }
}
