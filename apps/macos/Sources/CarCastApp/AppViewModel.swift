import AppKit
import CarCastCore
import Foundation
import SwiftUI
import UniformTypeIdentifiers

private final class HostInfoBox: @unchecked Sendable {
    private let lock = NSLock()
    private var value: HostInfo

    init(_ initial: HostInfo) {
        self.value = initial
    }

    func get() -> HostInfo {
        lock.withLock { value }
    }

    func set(_ next: HostInfo) {
        lock.withLock { value = next }
    }
}

@MainActor
public final class AppViewModel: ObservableObject, CarCastServerDelegate {
    @Published public var prefs: AppPreferences
    @Published public var serverRunning = false
    @Published public var ips: [String] = []
    @Published public var connectedClients = 0

    @Published public var sources: [CaptureSourceItem] = []
    @Published public var selectedSourceId: String = ""
    @Published public var isCasting = false
    @Published public var targetHeight = 1080
    @Published public var targetFps = 60
    @Published public var audioEnabled = true
    @Published public var controlEnabled = true
    @Published public var accessibilityGranted = false
    @Published public var statusMessage = "就绪"

    private let configStore: ConfigStore
    private let server: LocalHttpWsServer
    private let capture = ScreenCaptureEngine()
    private nonisolated let rtc = WebRtcStreamer()
    private let inputController = MacInputController()
    private nonisolated let infoBox: HostInfoBox

    public init() {
        let store = ConfigStore()
        let initialPrefs = store.load()
        let initialIps = NetworkUtils.localIPv4Addresses()
        self.configStore = store
        self.prefs = initialPrefs
        self.ips = initialIps
        self.infoBox = HostInfoBox(HostInfo(
            platform: "macos",
            deviceName: Host.current().localizedName ?? "Mac",
            port: initialPrefs.port,
            ips: initialIps,
            casting: false,
            audioEnabled: true,
            audioMode: "ws_pcm",
            controlEnabled: false,
            sourceName: "",
            customSiteConfigured: initialPrefs.customSiteDir != nil,
            connectedClients: 0,
            pinRequired: initialPrefs.pinEnabled
        ))

        let webRoot = Self.resolveBundledWebRoot()
        self.server = LocalHttpWsServer(configStore: store, webRootURL: webRoot)
        self.server.delegate = self

        self.accessibilityGranted = MacInputController.isAccessibilityGranted(prompt: false)

        wireCallbacks()
        startServer()
        Task { await refreshSources() }
    }

    private func wireCallbacks() {
        capture.onVideoFrame = { [weak self] pb, ts in
            self?.rtc.pushPixelBuffer(pb, timeStampNs: ts)
        }
        capture.onAudioPcm = { [weak self] pcm in
            self?.server.broadcastAudioPcm(pcm)
        }
        capture.onError = { [weak self] msg in
            Task { @MainActor in
                self?.isCasting = false
                self?.statusMessage = "采集已停止: \(msg)"
                self?.broadcastHostStatus()
            }
        }
        rtc.onSendJsonToClient = { [weak self] clientId, dict in
            self?.server.sendJson(dict, to: clientId)
        }
        rtc.onControlPayload = { [weak self] payload in
            guard let self else { return }
            Task { @MainActor in
                guard self.controlEnabled, self.prefs.allowRemoteControl, self.isCasting else { return }
                self.inputController.handle(payload, targetFrame: self.capture.activeSourceFrame)
            }
        }
    }

    public var primaryURL: String {
        let host = ips.first ?? "127.0.0.1"
        return "http://\(host):\(prefs.port)"
    }

    public var primaryShareURL: String {
        if prefs.pinEnabled && !prefs.accessPin.isEmpty {
            return "\(primaryURL)/?pin=\(prefs.accessPin)"
        }
        return primaryURL
    }

    public func regenerateAccessPin() {
        prefs.accessPin = SecurityGuard.generatePin(digits: 6)
        savePreferencesAndBroadcast()
        statusMessage = "已生成新的 6 位访问安全码"
    }

    public func acceptPrivacyPolicy() {
        prefs.privacyAccepted = true
        prefs.privacyPolicyVersion = AppMeta.policyVersion
        savePreferencesAndBroadcast()
    }

    public func refreshNetwork() {
        ips = NetworkUtils.localIPv4Addresses()
        accessibilityGranted = MacInputController.isAccessibilityGranted(prompt: false)
    }

    public func startServer() {
        refreshNetwork()
        do {
            try server.start(port: prefs.port)
            serverRunning = true
            statusMessage = "服务已启动：\(primaryURL)"
            broadcastHostStatus()
        } catch {
            serverRunning = false
            statusMessage = "启动失败：\(error.localizedDescription)"
        }
    }

    public func stopServer() {
        Task { await stopCasting() }
        server.stop()
        serverRunning = false
        statusMessage = "服务已停止"
    }

    public func refreshSources() async {
        do {
            let list = try await capture.listSources()
            self.sources = list
            if selectedSourceId.isEmpty || !list.contains(where: { $0.id == selectedSourceId }) {
                selectedSourceId = list.first?.id ?? ""
            }
        } catch {
            statusMessage = "读取屏幕/窗口列表失败（请在系统设置授权录屏权限）：\(error.localizedDescription)"
        }
    }

    public func startCasting() async {
        if !serverRunning { startServer() }
        if sources.isEmpty { await refreshSources() }
        guard let src = sources.first(where: { $0.id == selectedSourceId }) ?? sources.first else {
            statusMessage = "没有可用的屏幕或窗口源"
            return
        }
        do {
            try await capture.start(source: src, targetHeight: targetHeight, fps: targetFps, captureAudio: audioEnabled)
            isCasting = true
            statusMessage = "正在投屏：\(src.title) (\(targetHeight)p @ \(targetFps)fps)"
            broadcastHostStatus()
        } catch {
            isCasting = false
            statusMessage = "启动投屏失败：\(error.localizedDescription)"
        }
    }

    public func stopCasting() async {
        await capture.stop()
        rtc.closeAllSessions()
        isCasting = false
        statusMessage = "已停止投屏"
        broadcastHostStatus()
    }

    public func requestAccessibilityPermission() {
        accessibilityGranted = MacInputController.isAccessibilityGranted(prompt: true)
    }

    public func savePreferencesAndBroadcast() {
        configStore.save(prefs)
        if let cfgData = try? JSONEncoder().encode(prefs.portalConfig),
           let cfgObj = try? JSONSerialization.jsonObject(with: cfgData) {
            server.broadcastJson(["type": "config_updated", "config": cfgObj])
        }
        broadcastHostStatus()
    }

    public func pickCustomSiteDirectory() {
        let panel = NSOpenPanel()
        panel.canChooseDirectories = true
        panel.canChooseFiles = false
        panel.allowsMultipleSelection = false
        panel.prompt = "选择自定义静态站点目录"
        if panel.runModal() == .OK, let url = panel.url {
            prefs.customSiteDir = url.path
            savePreferencesAndBroadcast()
            statusMessage = "已挂载自定义目录：\(url.lastPathComponent)"
        }
    }

    public func clearCustomSiteDirectory() {
        prefs.customSiteDir = nil
        prefs.portalConfig.portalMode = "dashboard"
        savePreferencesAndBroadcast()
    }

    public func pickWallpaperImage() {
        let panel = NSOpenPanel()
        panel.canChooseDirectories = false
        panel.canChooseFiles = true
        panel.allowsMultipleSelection = false
        panel.allowedContentTypes = [.image]
        panel.prompt = "设为车机座舱壁纸"
        guard panel.runModal() == .OK, let url = panel.url else { return }
        guard let image = NSImage(contentsOf: url) else {
            statusMessage = "无法读取所选图片文件"
            return
        }
        guard let cgImg = image.cgImage(forProposedRect: nil, context: nil, hints: nil) else {
            statusMessage = "图片格式不受支持"
            return
        }
        let maxEdge = 2032.0
        let rawW = Double(cgImg.width)
        let rawH = Double(cgImg.height)
        let longEdge = max(rawW, rawH)
        let scale = longEdge > maxEdge ? (maxEdge / longEdge) : 1.0
        let dstW = max(1, Int((rawW * scale).rounded()))
        let dstH = max(1, Int((rawH * scale).rounded()))

        guard let rep = NSBitmapImageRep(
            bitmapDataPlanes: nil,
            pixelsWide: dstW,
            pixelsHigh: dstH,
            bitsPerSample: 8,
            samplesPerPixel: 4,
            hasAlpha: true,
            isPlanar: false,
            colorSpaceName: .deviceRGB,
            bytesPerRow: 0,
            bitsPerPixel: 0
        ) else {
            statusMessage = "壁纸缩放初始化失败"
            return
        }
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
        NSGraphicsContext.current?.imageInterpolation = .high
        image.draw(in: NSRect(x: 0, y: 0, width: dstW, height: dstH), from: .zero, operation: .copy, fraction: 1.0)
        NSGraphicsContext.restoreGraphicsState()

        guard let jpegData = rep.representation(using: .jpeg, properties: [.compressionFactor: 0.88]) else {
            statusMessage = "壁纸 JPEG 编码失败"
            return
        }
        do {
            let dest = configStore.wallpaperURL
            try FileManager.default.createDirectory(at: dest.deletingLastPathComponent(), withIntermediateDirectories: true)
            try jpegData.write(to: dest, options: .atomic)
            prefs.wallpaperConfigured = true
            prefs.portalConfig.wallpaper = "custom"
            prefs.portalConfig.wallpaperVersion = Int64(Date().timeIntervalSince1970 * 1000)
            savePreferencesAndBroadcast()
            statusMessage = "已同步自定义壁纸到车机大屏（已开启 LTPO 防烧屏保护）"
        } catch {
            statusMessage = "保存壁纸失败：\(error.localizedDescription)"
        }
    }

    public func clearWallpaperImage() {
        try? FileManager.default.removeItem(at: configStore.wallpaperURL)
        prefs.wallpaperConfigured = false
        if prefs.portalConfig.wallpaper == "custom" {
            prefs.portalConfig.wallpaper = "none"
        }
        prefs.portalConfig.wallpaperVersion = 0
        savePreferencesAndBroadcast()
        statusMessage = "已清除自定义座舱壁纸"
    }

    public func addMediaRootDirectory() {
        let panel = NSOpenPanel()
        panel.canChooseDirectories = true
        panel.canChooseFiles = false
        panel.allowsMultipleSelection = false
        panel.prompt = "添加本地影音目录"
        if panel.runModal() == .OK, let url = panel.url {
            let item = MediaRootConfig(id: UUID().uuidString.prefix(8).lowercased(), name: url.lastPathComponent, path: url.path)
            prefs.mediaRoots.append(item)
            savePreferencesAndBroadcast()
            statusMessage = "已添加影音目录：\(url.lastPathComponent)"
        }
    }

    public func removeMediaRoot(id: String) {
        prefs.mediaRoots.removeAll { $0.id == id }
        savePreferencesAndBroadcast()
    }

    public func addLinkWidget(title: String, url: String, color: String) {
        let nextOrder = (prefs.portalConfig.widgets.map(\.order).max() ?? -1) + 1
        let w = PortalWidget(
            id: "link_\(UUID().uuidString.prefix(6).lowercased())",
            type: "link",
            title: title,
            subtitle: url.replacingOccurrences(of: "https://", with: "").replacingOccurrences(of: "http://", with: ""),
            url: url,
            color: color,
            enabled: true,
            order: nextOrder
        )
        prefs.portalConfig.widgets.append(w)
        savePreferencesAndBroadcast()
    }

    public func removeWidget(id: String) {
        prefs.portalConfig.widgets.removeAll { $0.id == id }
        reindexWidgets()
        savePreferencesAndBroadcast()
    }

    public func moveWidget(id: String, delta: Int) {
        var sorted = prefs.portalConfig.widgets.sorted { $0.order < $1.order }
        guard let idx = sorted.firstIndex(where: { $0.id == id }) else { return }
        let target = idx + delta
        guard target >= 0 && target < sorted.count else { return }
        sorted.swapAt(idx, target)
        prefs.portalConfig.widgets = sorted
        reindexWidgets()
        savePreferencesAndBroadcast()
    }

    private func reindexWidgets() {
        for i in prefs.portalConfig.widgets.indices {
            prefs.portalConfig.widgets[i].order = i
        }
    }

    public func broadcastHostStatus() {
        let info = makeHostInfo()
        infoBox.set(info)
        if let data = try? JSONEncoder().encode(info),
           let obj = try? JSONSerialization.jsonObject(with: data) {
            server.broadcastJson(["type": "status", "info": obj])
        }
    }

    private func makeHostInfo() -> HostInfo {
        HostInfo(
            platform: "macos",
            deviceName: Host.current().localizedName ?? "Mac",
            version: AppMeta.versionName,
            port: prefs.port,
            ips: ips,
            casting: isCasting,
            audioEnabled: audioEnabled,
            audioMode: "ws_pcm",
            controlEnabled: controlEnabled && prefs.allowRemoteControl && accessibilityGranted,
            sourceName: capture.activeSourceName,
            customSiteConfigured: prefs.customSiteDir != nil,
            wallpaperConfigured: prefs.wallpaperConfigured && configStore.hasWallpaperFile,
            connectedClients: connectedClients,
            pinRequired: prefs.pinEnabled
        )
    }

    // MARK: - CarCastServerDelegate (nonisolated thread-safe bridge)

    public nonisolated func serverHostInfo() -> HostInfo {
        infoBox.get()
    }

    public nonisolated func serverDidReceiveClientJoin(clientId: UUID, wantAudio: Bool) {
        Task { @MainActor in
            if self.isCasting {
                self.rtc.createOffer(for: clientId)
            }
        }
    }

    public nonisolated func serverDidReceiveClientLeave(clientId: UUID) {
        rtc.closeSession(for: clientId)
    }

    public nonisolated func serverDidReceiveRtcAnswer(clientId: UUID, sessionId: Int, sdpType: String, sdp: String) {
        rtc.applyAnswer(clientId: clientId, sessionId: sessionId, sdpType: sdpType, sdp: sdp)
    }

    public nonisolated func serverDidReceiveRtcIce(clientId: UUID, sessionId: Int, candidate: String, sdpMid: String?, sdpMLineIndex: Int32) {
        rtc.addRemoteCandidate(clientId: clientId, sessionId: sessionId, candidate: candidate, sdpMid: sdpMid, sdpMLineIndex: sdpMLineIndex)
    }

    public nonisolated func serverDidReceiveControl(clientId: UUID, payload: ControlPayload) {
        Task { @MainActor in
            guard self.controlEnabled, self.prefs.allowRemoteControl, self.isCasting else { return }
            self.inputController.handle(payload, targetFrame: self.capture.activeSourceFrame)
        }
    }

    public nonisolated func serverDidUpdateClientCount(_ count: Int) {
        Task { @MainActor in
            self.connectedClients = count
            self.infoBox.set(self.makeHostInfo())
        }
    }

    public nonisolated func serverDidUpdatePortalConfig(_ config: PortalConfig) {
        Task { @MainActor in
            self.prefs.portalConfig = config
        }
    }

    private static func resolveBundledWebRoot() -> URL {
        if let res = Bundle.main.resourceURL?.appendingPathComponent("car-web"),
           FileManager.default.fileExists(atPath: res.appendingPathComponent("index.html").path) {
            return res
        }
        if let url = Bundle.module.url(forResource: "car-web", withExtension: nil) {
            return url
        }
        return URL(fileURLWithPath: FileManager.default.currentDirectoryPath).appendingPathComponent("car-web")
    }
}
