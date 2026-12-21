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
    @Published public var lastError: String?
    @Published public var toastMessage: String?
    @Published public var isImportingWallpapers: Bool = false

    private var toastTask: Task<Void, Never>?

    public init() {
        let store = ConfigStore()
        self.store = store
        self.prefs = store.load()
        self.server = CarCastHTTPServer(configStore: store)
        self.ips = NetworkUtils.localIPv4Addresses()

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
    }

    public var primaryURL: String {
        let host = ips.first ?? "172.20.10.1"
        return "http://\(host):\(prefs.port)"
    }

    public var needsPrivacyConsent: Bool {
        !prefs.privacyAccepted || prefs.privacyPolicyVersion != AppMeta.policyVersion
    }

    public func refreshNetwork() {
        ips = NetworkUtils.localIPv4Addresses()
        if isRunning { server.broadcastConfigReload() }
    }

    public func toggleServer() {
        lastError = nil
        if isRunning {
            server.stop()
            showToast("已停止车机局域网服务")
        } else {
            refreshNetwork()
            server.start()
            showToast("车机互联服务已启动")
        }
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
        let next: String
        let tip: String
        let portalTheme: String
        switch prefs.appTheme {
        case "frost":
            next = "light"; tip = "已切换：冰透凝霜（已同步车机）"; portalTheme = "light"
        case "light":
            next = "dark"; tip = "已切换：曜夜光场（已同步车机）"; portalTheme = "dark"
        case "dark":
            next = "amoled"; tip = "已切换：纯黑 LTPO（已同步车机）"; portalTheme = "amoled"
        case "amoled":
            next = "system"; tip = "已切换：跟随系统深浅色"; portalTheme = systemIsDark ? "dark" : "light"
        default:
            next = "frost"; tip = "已切换：雾影琉璃·高透毛玻璃（已同步车机）"; portalTheme = "frost"
        }
        var updated = prefs
        updated.appTheme = next
        updated.portalConfig.theme = portalTheme
        updatePrefs(updated)
        showToast(tip)
    }

    public func sendPhotoFrameCommand(_ action: String) {
        guard isRunning else {
            showToast("请先在「智联」页开启车机互联服务")
            return
        }
        server.sendPhotoFrameCommand(action)
        let tip: String
        switch action {
        case "enter": tip = "已指令车机进入息屏相框"
        case "next": tip = "已切换车机相框下一张"
        default: tip = "已指令车机退出息屏相框"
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
        prefs = store.removeWallpaper(id: id)
        if isRunning { server.broadcastConfigReload() }
        showToast("已移除该壁纸")
    }

    public func clearWallpapers() {
        prefs = store.clearWallpapers()
        if isRunning { server.broadcastConfigReload() }
        showToast("已清空自定义壁纸图集")
    }

    public func importCustomHtml(from url: URL) {
        let accessed = url.startAccessingSecurityScopedResource()
        defer { if accessed { url.stopAccessingSecurityScopedResource() } }
        do {
            prefs = try store.importCustomHtmlFile(from: url)
            if isRunning { server.broadcastConfigReload() }
            showToast("已导入自定义站点：\(url.lastPathComponent)")
        } catch {
            showToast("导入失败：\(error.localizedDescription)")
        }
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
        showToast("已清除自定义 3D 车模（恢复内置极越 07 / 01）")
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
        prefs = store.removeMediaRoot(id: id)
        if isRunning { server.broadcastConfigReload() }
        showToast("已移除影音目录")
    }

    public func copyToClipboard(_ text: String, tip: String) {
        UIPasteboard.general.string = text
        showToast(tip)
    }

    public func showToast(_ msg: String) {
        toastMessage = msg
        toastTask?.cancel()
        toastTask = Task {
            try? await Task.sleep(nanoseconds: 2_400_000_000)
            if !Task.isCancelled {
                toastMessage = nil
            }
        }
    }
}
