import Combine
import Foundation
import SwiftUI
import UIKit

@MainActor
public final class AppState: ObservableObject {
    public let store: ConfigStore
    public let server: CarCastHTTPServer

    @Published public var prefs: AppPreferences
    @Published public var isRunning: Bool = false
    @Published public var isCasting: Bool = false
    @Published public var clientCount: Int = 0
    @Published public var ips: [String] = []
    @Published public var network: NetworkSnapshot
    @Published public var lastError: String?
    @Published public var toastMessage: String?
    @Published public var toastTone: String = "info" // "info" | "success" | "warn"
    @Published public var activeTip: JYTipItem?
    @Published public var isImportingWallpapers: Bool = false

    private var toastTask: Task<Void, Never>?
    private var tipTask: Task<Void, Never>?

    public init() {
        let store = ConfigStore()
        let loaded = store.load()
        self.store = store
        self.prefs = loaded
        self.server = CarCastHTTPServer(configStore: store)
        let initSnap = NetworkUtils.networkSnapshot(port: loaded.port)
        self.network = initSnap
        self.ips = initSnap.ips

        server.onStateChanged = { [weak self] running, casting, clients, error in
            guard let self else { return }
            self.isRunning = running
            self.isCasting = casting
            self.clientCount = clients
            if let error { self.lastError = error }
            UIApplication.shared.isIdleTimerDisabled = running && self.prefs.keepScreenOn
        }

        server.onPrefsChangedFromWeb = { [weak self] updated in
            guard let self else { return }
            self.prefs = updated
        }

        server.onNetworkChanged = { [weak self] snap in
            guard let self else { return }
            self.network = snap
            self.ips = snap.ips
        }

        server.onAudioRouteChanged = { [weak self] route in
            guard let self else { return }
            if self.prefs.castAudioRoute != route {
                self.prefs.castAudioRoute = route
                self.prefs.audioEnabled = (route == "car")
            }
        }
    }

    /// 推荐给车机浏览器收藏的永久固定地址（热点模式 172.20.10.1 / 局域网模式 Bonjour .local）
    public var fixedURL: String {
        network.fixedURL
    }

    public var fixedURLLabel: String {
        network.fixedURLLabel
    }

    public var directIPURL: String {
        network.directIPURL
    }

    public var hotspotActive: Bool {
        network.hotspotActive
    }

    public var primaryURL: String {
        fixedURL
    }

    public var compatURL: String {
        "\(directIPURL)/compat"
    }

    public var audioRoute: String {
        prefs.castAudioRoute == "car" ? "car" : "phone"
    }

    public var needsPrivacyConsent: Bool {
        !prefs.privacyAccepted || prefs.privacyPolicyVersion != AppMeta.policyVersion
    }

    public func refreshNetwork() {
        let snap = NetworkUtils.networkSnapshot(port: prefs.port)
        network = snap
        ips = snap.ips
        if isRunning { server.broadcastConfigReload() }
    }

    public func toggleServer() {
        JYHaptics.confirm()
        lastError = nil
        if isRunning {
            server.stop()
            showToast("已停止互联服务")
        } else {
            refreshNetwork()
            server.start()
            showToast("互联服务已开启")
        }
    }

    public func toggleAudioRoute() {
        JYHaptics.tick()
        let next = (audioRoute == "car") ? "phone" : "car"
        var updated = prefs
        updated.castAudioRoute = next
        updated.audioEnabled = (next == "car")
        prefs = updated
        server.setAudioRoute(next)
        showToast(next == "car" ? "已切换为车机出声" : "已切换为手机或蓝牙出声")
    }

    public func updatePrefs(_ updated: AppPreferences) {
        prefs = updated
        store.save(updated)
        server.setBackgroundKeepAlive(updated.keepBackgroundAlive)
        UIApplication.shared.isIdleTimerDisabled = isRunning && updated.keepScreenOn
        if isRunning {
            server.broadcastConfigReload()
        }
    }

    public func acceptPrivacy() {
        var next = prefs
        next.privacyAccepted = true
        next.privacyPolicyVersion = AppMeta.policyVersion
        updatePrefs(next)
        if !isRunning {
            server.start()
        }
    }

    public func cycleAppTheme(systemIsDark: Bool) {
        JYHaptics.tick()
        let next: String
        let tip: String
        let portalTheme: String
        switch prefs.appTheme {
        case "frost":
            next = "light"; tip = "已切换：冰透凝霜"; portalTheme = "light"
        case "light":
            next = "dark"; tip = "已切换：曜夜光场"; portalTheme = "dark"
        case "dark":
            next = "amoled"; tip = "已切换：纯黑省电"; portalTheme = "amoled"
        case "amoled":
            next = "pixel3d"; tip = "已切换：奇境像素 3D"; portalTheme = "pixel3d"
        case "pixel3d":
            next = "system"; tip = "已切换：跟随系统"; portalTheme = systemIsDark ? "dark" : "light"
        default:
            next = "frost"; tip = "已切换：雾影琉璃"; portalTheme = "frost"
        }
        var updated = prefs
        updated.appTheme = next
        updated.portalConfig.theme = portalTheme
        updatePrefs(updated)
        showToast(tip)
    }

    public func sendPhotoFrameCommand(_ action: String) {
        JYHaptics.tick()
        guard isRunning else {
            showToast("请先开启互联服务")
            return
        }
        server.sendPhotoFrameCommand(action)
        let tip: String
        switch action {
        case "enter": tip = "车机已进入息屏相框"
        case "next": tip = "已切换下一张"
        default: tip = "已退出息屏相框"
        }
        showToast(tip)
    }

    public func importWallpapers(from tempURLs: [URL]) {
        guard !tempURLs.isEmpty else { return }
        isImportingWallpapers = true
        let storeRef = self.store
        Task.detached(priority: .userInitiated) {
            let result = Result { try storeRef.importWallpaperFiles(tempURLs) }
            for u in tempURLs { try? FileManager.default.removeItem(at: u) }
            await MainActor.run { [weak self] in
                guard let self else { return }
                self.isImportingWallpapers = false
                switch result {
                case .success(let count):
                    self.prefs = self.store.load()
                    if self.isRunning { self.server.broadcastConfigReload() }
                    self.showToast("已导入 \(count) 个照片/视频壁纸并同步车机")
                case .failure(let err):
                    self.showToast("导入失败：\(err.localizedDescription)")
                }
            }
        }
    }

    public func removeWallpaper(id: String) {
        JYHaptics.tick()
        prefs = store.removeWallpaper(id: id)
        if isRunning { server.broadcastConfigReload() }
        showToast("已移除该壁纸")
    }

    public func clearWallpapers() {
        JYHaptics.confirm()
        prefs = store.clearWallpapers()
        if isRunning { server.broadcastConfigReload() }
        showToast("已清空自定义壁纸图集")
    }

    public func importCustomHtml(from url: URL) {
        let accessed = url.startAccessingSecurityScopedResource()
        defer { if accessed { url.stopAccessingSecurityScopedResource() } }
        do {
            let (updated, title) = try store.importPluginFile(from: url)
            prefs = updated
            if isRunning { server.broadcastConfigReload() }
            showToast("已安装扩展插件：\(title)")
        } catch {
            showToast("导入插件失败：\(error.localizedDescription)")
        }
    }

    public func uninstallPlugin(pluginId: String) {
        JYHaptics.tick()
        prefs = store.uninstallPlugin(pluginId: pluginId)
        if isRunning { server.broadcastConfigReload() }
        showToast("已卸载扩展")
    }

    public func clearCustomSite() {
        prefs = store.clearCustomSite()
        if isRunning { server.broadcastConfigReload() }
        showToast("已清除自定义站点")
    }

    public func importInteractiveHtml(from url: URL) {
        let accessed = url.startAccessingSecurityScopedResource()
        defer { if accessed { url.stopAccessingSecurityScopedResource() } }
        do {
            prefs = try store.importInteractiveHtmlFile(from: url)
            if isRunning { server.broadcastConfigReload() }
            showToast("已导入可交互 HTML 壁纸：\(url.lastPathComponent)")
        } catch {
            showToast("导入交互壁纸失败：\(error.localizedDescription)")
        }
    }

    public func clearInteractiveHtml() {
        prefs = store.clearInteractiveWallpaper()
        if isRunning { server.broadcastConfigReload() }
        showToast("已清除自定义 HTML 交互壁纸（恢复内置示范）")
    }

    public func importCustomCarModel(from url: URL) {
        let accessed = url.startAccessingSecurityScopedResource()
        defer { if accessed { url.stopAccessingSecurityScopedResource() } }
        do {
            prefs = try store.importCustomCarModel(from: url)
            if isRunning { server.broadcastConfigReload() }
            showToast("已导入自定义 3D 车模：\(url.lastPathComponent)")
        } catch {
            showToast("导入 3D 车模失败：\(error.localizedDescription)")
        }
    }

    public func clearCustomCarModel() {
        prefs = store.clearCustomCarModel()
        if isRunning { server.broadcastConfigReload() }
        showToast("已清除自定义 3D 模型")
    }

    public func addMediaRoot(url: URL) {
        do {
            prefs = try store.addMediaRoot(folderURL: url)
            if isRunning { server.broadcastConfigReload() }
            showToast("已添加本地影音目录：\(url.lastPathComponent)")
        } catch {
            showToast("添加目录失败：\(error.localizedDescription)")
        }
    }

    public func removeMediaRoot(id: String) {
        JYHaptics.tick()
        prefs = store.removeMediaRoot(id: id)
        if isRunning { server.broadcastConfigReload() }
        showToast("已移除影音目录")
    }

    public func copyCarURL(_ raw: String, label: String) {
        let effective = (prefs.pinEnabled && !prefs.accessPin.isEmpty)
            ? (raw.contains("?") ? "\(raw)&pin=\(prefs.accessPin)" : "\(raw)/?pin=\(prefs.accessPin)")
            : raw
        copyToClipboard(effective, tip: prefs.pinEnabled ? "已复制含安全码\(label)" : "已复制\(label)：\(raw)")
    }

    public func copyToClipboard(_ text: String, tip: String) {
        JYHaptics.tick()
        UIPasteboard.general.string = text
        showToast(tip)
    }

    public func showTip(title: String, body: String) {
        activeTip = JYTipItem(title: title, body: body)
        tipTask?.cancel()
        tipTask = Task {
            try? await Task.sleep(nanoseconds: 6_000_000_000)
            if !Task.isCancelled {
                activeTip = nil
            }
        }
    }

    public func dismissTip() {
        tipTask?.cancel()
        activeTip = nil
    }

    public func showToast(_ msg: String, tone: String? = nil) {
        toastMessage = msg
        if let tone {
            toastTone = tone
        } else if msg.contains("失败") || msg.contains("错误") || msg.contains("请先") || msg.contains("无效") {
            toastTone = "warn"
        } else if msg.contains("已复制") || msg.contains("已开启") || msg.contains("已导入") || msg.contains("已安装") || msg.contains("已添加") || msg.contains("已切换") {
            toastTone = "success"
        } else {
            toastTone = "info"
        }
        toastTask?.cancel()
        toastTask = Task {
            try? await Task.sleep(nanoseconds: 2_400_000_000)
            if !Task.isCancelled {
                toastMessage = nil
            }
        }
    }

    public func dismissToast() {
        toastTask?.cancel()
        toastMessage = nil
    }
}
