import AVFoundation
import Foundation
import ImageIO
import UIKit

/// Manages persistent app preferences, up to 30 photo/video/GIF wallpapers, custom static site files,
/// and security-scoped local media folder bookmarks.
public final class ConfigStore: @unchecked Sendable {
    private let fm = FileManager.default
    private let lock = NSLock()
    private let encoder: JSONEncoder = {
        let e = JSONEncoder()
        e.outputFormatting = [.prettyPrinted, .sortedKeys]
        return e
    }()
    private let decoder = JSONDecoder()

    public let baseDir: URL
    public let wallpapersDir: URL
    public let customSiteDir: URL
    public let interactiveWallpaperDir: URL
    public let customCarModelURL: URL
    private let prefsURL: URL
    private let supportedExts = ["jpg", "mp4", "webm", "mov", "gif", "webp"]

    public init(baseDir: URL? = nil) {
        let root = baseDir ?? (FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
            .appendingPathComponent("JYCast", isDirectory: true))
        self.baseDir = root
        self.wallpapersDir = root.appendingPathComponent("wallpapers", isDirectory: true)
        self.customSiteDir = root.appendingPathComponent("custom_site", isDirectory: true)
        self.interactiveWallpaperDir = root.appendingPathComponent("interactive_wallpaper", isDirectory: true)
        self.customCarModelURL = root.appendingPathComponent("car_model.glb")
        self.prefsURL = root.appendingPathComponent("preferences.json")

        try? fm.createDirectory(at: root, withIntermediateDirectories: true)
        try? fm.createDirectory(at: wallpapersDir, withIntermediateDirectories: true)
        try? fm.createDirectory(at: customSiteDir, withIntermediateDirectories: true)
        try? fm.createDirectory(at: interactiveWallpaperDir, withIntermediateDirectories: true)
    }

    public func load() -> AppPreferences {
        lock.lock()
        defer { lock.unlock() }

        var prefs: AppPreferences
        if let data = try? Data(contentsOf: prefsURL),
           let decoded = try? decoder.decode(AppPreferences.self, from: data) {
            prefs = decoded
        } else {
            prefs = AppPreferences()
        }

        if prefs.accessPin.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            prefs.accessPin = SecurityGuard.generatePin(digits: 6)
            saveUnlocked(prefs)
        }
        return prefs
    }

    public func save(_ prefs: AppPreferences) {
        lock.lock()
        defer { lock.unlock() }
        saveUnlocked(prefs)
    }

    private func saveUnlocked(_ prefs: AppPreferences) {
        guard let data = try? encoder.encode(prefs) else { return }
        let tmp = baseDir.appendingPathComponent("preferences.json.tmp")
        try? data.write(to: tmp, options: .atomic)
        if fm.fileExists(atPath: prefsURL.path) {
            _ = try? fm.replaceItemAt(prefsURL, withItemAt: tmp)
        } else {
            try? fm.moveItem(at: tmp, to: prefsURL)
        }
    }

    public func updatePortalConfig(_ config: PortalConfig) -> AppPreferences {
        lock.lock()
        defer { lock.unlock() }
        var current = (try? Data(contentsOf: prefsURL)).flatMap { try? decoder.decode(AppPreferences.self, from: $0) } ?? AppPreferences()
        current.portalConfig = config
        saveUnlocked(current)
        return current
    }

    // MARK: - Wallpapers (Photo + MP4/MOV Video + GIF Live Wallpaper, max 30)

    private func isValidId(_ id: String) -> Bool {
        guard !id.isEmpty, id.count <= 40 else { return false }
        return id.unicodeScalars.allSatisfy { CharacterSet.alphanumerics.contains($0) || $0 == "_" || $0 == "-" }
    }

    public func wallpaperFile(for id: String) -> URL? {
        guard isValidId(id) else { return nil }
        for ext in supportedExts {
            let candidate = wallpapersDir.appendingPathComponent("\(id).\(ext)")
            if fm.fileExists(atPath: candidate.path) { return candidate }
        }
        return nil
    }

    public func wallpaperFile(for item: WallpaperItem) -> URL? {
        guard isValidId(item.id) else { return nil }
        let ext = supportedExts.contains(item.ext.lowercased()) ? item.ext.lowercased() : "jpg"
        let exact = wallpapersDir.appendingPathComponent("\(item.id).\(ext)")
        if fm.fileExists(atPath: exact.path) { return exact }
        return wallpaperFile(for: item.id)
    }

    public func wallpaperThumbFile(for id: String) -> URL? {
        guard isValidId(id) else { return nil }
        let thumb = wallpapersDir.appendingPathComponent("\(id)_thumb.jpg")
        if fm.fileExists(atPath: thumb.path) { return thumb }
        return wallpaperFile(for: id)
    }

    public func existingWallpaperAlbum(from prefs: AppPreferences? = nil) -> [WallpaperItem] {
        let p = prefs ?? load()
        return p.wallpaperAlbum.filter { wallpaperFile(for: $0) != nil }
    }

    public func resolveActiveWallpaperFile(from prefs: AppPreferences? = nil) -> URL? {
        let p = prefs ?? load()
        let activeId = p.portalConfig.activeWallpaperId.trimmingCharacters(in: .whitespacesAndNewlines)
        if !activeId.isEmpty {
            if let item = p.wallpaperAlbum.first(where: { $0.id == activeId }), let u = wallpaperFile(for: item) {
                return u
            }
            if let u = wallpaperFile(for: activeId) { return u }
        }
        for item in p.wallpaperAlbum {
            if let u = wallpaperFile(for: item) { return u }
        }
        return nil
    }

    /// Imports image, GIF, or MP4/MOV video files into the wallpaper album (max 30).
    @discardableResult
    public func importWallpaperFiles(_ sourceURLs: [URL], maxAlbumSize: Int = 30) throws -> Int {
        guard !sourceURLs.isEmpty else { return 0 }
        var added: [WallpaperItem] = []
        var firstError: Error?

        for src in sourceURLs {
            do {
                let id = "wp_" + UUID().uuidString.replacingOccurrences(of: "-", with: "").prefix(10)
                let ext = src.pathExtension.lowercased()
                let nowMs = Int64(Date().timeIntervalSince1970 * 1000)

                if ["mp4", "mov", "m4v", "webm"].contains(ext) {
                    let item = try importVideoWallpaper(src: src, id: id, ext: ext == "m4v" ? "mp4" : ext, ts: nowMs)
                    added.append(item)
                } else if ext == "gif" {
                    let item = try importGifWallpaper(src: src, id: id, ts: nowMs)
                    added.append(item)
                } else {
                    let item = try importStaticPhoto(src: src, id: id, ts: nowMs)
                    added.append(item)
                }
            } catch {
                if firstError == nil { firstError = error }
            }
        }

        if added.isEmpty {
            throw firstError ?? NSError(domain: "JYCast", code: -1, userInfo: [NSLocalizedDescriptionKey: "所选照片或视频均无法导入"])
        }

        let current = load()
        let existing = existingWallpaperAlbum(from: current)
        let merged = existing + added
        let overflow = max(0, merged.count - maxAlbumSize)
        if overflow > 0 {
            for old in merged.prefix(overflow) {
                deleteWallpaperFiles(id: old.id)
            }
        }
        let trimmed = Array(merged.suffix(maxAlbumSize))
        var next = current
        next.wallpaperConfigured = !trimmed.isEmpty
        next.wallpaperAlbum = trimmed
        next.portalConfig.wallpaper = "custom"
        next.portalConfig.activeWallpaperId = added.first?.id ?? trimmed.first?.id ?? ""
        next.portalConfig.wallpaperVersion = Int64(Date().timeIntervalSince1970 * 1000)
        save(next)
        return added.count
    }

    private func importVideoWallpaper(src: URL, id: String, ext: String, ts: Int64) throws -> WallpaperItem {
        let attrs = try fm.attributesOfItem(atPath: src.path)
        let size = (attrs[.size] as? Int64) ?? 0
        if size > 120 * 1024 * 1024 {
            throw NSError(domain: "JYCast", code: -2, userInfo: [NSLocalizedDescriptionKey: "单个视频壁纸不能超过 120MB"])
        }
        let dst = wallpapersDir.appendingPathComponent("\(id).\(ext)")
        if fm.fileExists(atPath: dst.path) { try fm.removeItem(at: dst) }
        try fm.copyItem(at: src, to: dst)

        // Generate poster thumbnail via AVAssetImageGenerator
        let asset = AVURLAsset(url: dst)
        let gen = AVAssetImageGenerator(asset: asset)
        gen.appliesPreferredTrackTransform = true
        gen.maximumSize = CGSize(width: 960, height: 960)
        let time = CMTime(seconds: 0.3, preferredTimescale: 600)
        if let cgImg = try? gen.copyCGImage(at: time, actualTime: nil) {
            let uiImg = UIImage(cgImage: cgImg)
            if let jpeg = uiImg.jpegData(compressionQuality: 0.82) {
                let thumb = wallpapersDir.appendingPathComponent("\(id)_thumb.jpg")
                try? jpeg.write(to: thumb, options: .atomic)
            }
        }

        let mime = ext == "webm" ? "video/webm" : (ext == "mov" ? "video/quicktime" : "video/mp4")
        return WallpaperItem(id: id, addedAt: ts, mediaType: "video", ext: ext, mimeType: mime)
    }

    private func importGifWallpaper(src: URL, id: String, ts: Int64) throws -> WallpaperItem {
        let data = try Data(contentsOf: src)
        if data.count > 30 * 1024 * 1024 {
            throw NSError(domain: "JYCast", code: -3, userInfo: [NSLocalizedDescriptionKey: "GIF 动态壁纸不能超过 30MB"])
        }
        let dst = wallpapersDir.appendingPathComponent("\(id).gif")
        try data.write(to: dst, options: .atomic)

        if let source = CGImageSourceCreateWithData(data as CFData, nil),
           let first = CGImageSourceCreateImageAtIndex(source, 0, nil) {
            let ui = scaleDownImage(UIImage(cgImage: first), maxEdge: 720)
            if let jpeg = ui.jpegData(compressionQuality: 0.82) {
                try? jpeg.write(to: wallpapersDir.appendingPathComponent("\(id)_thumb.jpg"), options: .atomic)
            }
        }
        return WallpaperItem(id: id, addedAt: ts, mediaType: "gif", ext: "gif", mimeType: "image/gif")
    }

    private func importStaticPhoto(src: URL, id: String, ts: Int64) throws -> WallpaperItem {
        let data = try Data(contentsOf: src)
        guard let img = UIImage(data: data) else {
            throw NSError(domain: "JYCast", code: -4, userInfo: [NSLocalizedDescriptionKey: "无法解码所选图片"])
        }
        let scaled = scaleDownImage(img, maxEdge: 2032)
        guard let jpeg = scaled.jpegData(compressionQuality: 0.88) else {
            throw NSError(domain: "JYCast", code: -5, userInfo: [NSLocalizedDescriptionKey: "壁纸 JPEG 编码失败"])
        }
        let dst = wallpapersDir.appendingPathComponent("\(id).jpg")
        try jpeg.write(to: dst, options: .atomic)
        return WallpaperItem(id: id, addedAt: ts, mediaType: "image", ext: "jpg", mimeType: "image/jpeg")
    }

    private func scaleDownImage(_ image: UIImage, maxEdge: CGFloat) -> UIImage {
        let w = image.size.width
        let h = image.size.height
        let longEdge = max(w, h)
        guard longEdge > maxEdge, longEdge > 0 else { return image }
        let ratio = maxEdge / longEdge
        let newSize = CGSize(width: round(w * ratio), height: round(h * ratio))
        let format = UIGraphicsImageRendererFormat.default()
        format.scale = 1.0
        format.opaque = true
        return UIGraphicsImageRenderer(size: newSize, format: format).image { ctx in
            UIColor(red: 8/255, green: 11/255, blue: 18/255, alpha: 1).setFill()
            ctx.fill(CGRect(origin: .zero, size: newSize))
            image.draw(in: CGRect(origin: .zero, size: newSize))
        }
    }

    private func deleteWallpaperFiles(id: String) {
        guard isValidId(id) else { return }
        for ext in supportedExts {
            try? fm.removeItem(at: wallpapersDir.appendingPathComponent("\(id).\(ext)"))
        }
        try? fm.removeItem(at: wallpapersDir.appendingPathComponent("\(id)_thumb.jpg"))
    }

    public func removeWallpaper(id: String) -> AppPreferences {
        deleteWallpaperFiles(id: id)
        var current = load()
        let remaining = existingWallpaperAlbum(from: current).filter { $0.id != id }
        current.wallpaperAlbum = remaining
        current.wallpaperConfigured = !remaining.isEmpty
        if current.portalConfig.activeWallpaperId == id || current.portalConfig.activeWallpaperId.isEmpty {
            current.portalConfig.activeWallpaperId = remaining.first?.id ?? ""
        }
        if remaining.isEmpty && current.portalConfig.wallpaper == "custom" {
            current.portalConfig.wallpaper = "none"
        }
        current.portalConfig.wallpaperVersion = Int64(Date().timeIntervalSince1970 * 1000)
        save(current)
        return current
    }

    public func clearWallpapers() -> AppPreferences {
        if let files = try? fm.contentsOfDirectory(at: wallpapersDir, includingPropertiesForKeys: nil) {
            for f in files { try? fm.removeItem(at: f) }
        }
        var current = load()
        current.wallpaperAlbum = []
        current.wallpaperConfigured = false
        if current.portalConfig.wallpaper == "custom" {
            current.portalConfig.wallpaper = "none"
        }
        current.portalConfig.activeWallpaperId = ""
        current.portalConfig.wallpaperVersion = 0
        save(current)
        return current
    }

    // MARK: - Custom HTML Site

    public func importCustomHtmlFile(from url: URL) throws -> AppPreferences {
        if let files = try? fm.contentsOfDirectory(at: customSiteDir, includingPropertiesForKeys: nil) {
            for f in files { try? fm.removeItem(at: f) }
        }
        let data = try Data(contentsOf: url)
        if data.count > 20 * 1024 * 1024 {
            throw NSError(domain: "JYCast", code: -6, userInfo: [NSLocalizedDescriptionKey: "单个 HTML 文件不能超过 20MB"])
        }
        try data.write(to: customSiteDir.appendingPathComponent("index.html"), options: .atomic)
        var current = load()
        current.customSiteConfigured = true
        save(current)
        return current
    }

    public func clearCustomSite() -> AppPreferences {
        if let files = try? fm.contentsOfDirectory(at: customSiteDir, includingPropertiesForKeys: nil) {
            for f in files { try? fm.removeItem(at: f) }
        }
        var current = load()
        current.customSiteConfigured = false
        current.portalConfig.portalMode = "dashboard"
        save(current)
        return current
    }

    // MARK: - Interactive HTML Wallpaper

    public func importInteractiveHtmlFile(from url: URL) throws -> AppPreferences {
        if let files = try? fm.contentsOfDirectory(at: interactiveWallpaperDir, includingPropertiesForKeys: nil) {
            for f in files { try? fm.removeItem(at: f) }
        }
        let data = try Data(contentsOf: url)
        if data.count > 15 * 1024 * 1024 {
            throw NSError(domain: "JYCast", code: -7, userInfo: [NSLocalizedDescriptionKey: "单个 HTML 交互壁纸不能超过 15MB"])
        }
        try data.write(to: interactiveWallpaperDir.appendingPathComponent("index.html"), options: .atomic)
        let ver = Int64(Date().timeIntervalSince1970 * 1000)
        var current = load()
        current.interactiveHtmlConfigured = true
        current.interactiveHtmlName = url.lastPathComponent.isEmpty ? "index.html" : url.lastPathComponent
        current.interactiveHtmlVersion = ver
        current.portalConfig.interactiveOverlay = "html"
        current.portalConfig.wallpaperVersion = ver
        save(current)
        return current
    }

    public func clearInteractiveWallpaper() -> AppPreferences {
        if let files = try? fm.contentsOfDirectory(at: interactiveWallpaperDir, includingPropertiesForKeys: nil) {
            for f in files { try? fm.removeItem(at: f) }
        }
        var current = load()
        current.interactiveHtmlConfigured = false
        current.interactiveHtmlName = ""
        current.interactiveHtmlVersion = Int64(Date().timeIntervalSince1970 * 1000)
        save(current)
        return current
    }

    // MARK: - Custom 3D Car Model (.glb)

    public func importCustomCarModel(from url: URL) throws -> AppPreferences {
        let data = try Data(contentsOf: url)
        if data.count > 40 * 1024 * 1024 {
            throw NSError(domain: "JYCast", code: -8, userInfo: [NSLocalizedDescriptionKey: "3D 车模文件不能超过 40MB"])
        }
        try data.write(to: customCarModelURL, options: .atomic)
        let ver = Int64(Date().timeIntervalSince1970 * 1000)
        var current = load()
        current.customCarModelConfigured = true
        current.customCarModelName = url.lastPathComponent.isEmpty ? "jiyue.glb" : url.lastPathComponent
        current.customCarModelVersion = ver
        current.portalConfig.interactiveOverlay = "car"
        current.portalConfig.wallpaperVersion = ver
        save(current)
        return current
    }

    public func clearCustomCarModel() -> AppPreferences {
        if fm.fileExists(atPath: customCarModelURL.path) {
            try? fm.removeItem(at: customCarModelURL)
        }
        var current = load()
        current.customCarModelConfigured = false
        current.customCarModelName = ""
        current.customCarModelVersion = Int64(Date().timeIntervalSince1970 * 1000)
        save(current)
        return current
    }

    // MARK: - Media Roots (Security-Scoped Bookmarks)

    public func addMediaRoot(folderURL: URL) throws -> AppPreferences {
        let accessed = folderURL.startAccessingSecurityScopedResource()
        defer { if accessed { folderURL.stopAccessingSecurityScopedResource() } }
        let bookmark = try folderURL.bookmarkData(options: [], includingResourceValuesForKeys: nil, relativeTo: nil)
        let root = MediaRootConfig(
            id: String(UUID().uuidString.prefix(8)),
            name: folderURL.lastPathComponent.isEmpty ? "本地媒体" : folderURL.lastPathComponent,
            bookmarkBase64: bookmark.base64EncodedString()
        )
        var current = load()
        current.mediaRoots.append(root)
        save(current)
        return current
    }

    public func removeMediaRoot(id: String) -> AppPreferences {
        var current = load()
        current.mediaRoots.removeAll { $0.id == id }
        save(current)
        return current
    }

    public func resolveMediaRootURL(id: String) -> URL? {
        guard let root = load().mediaRoots.first(where: { $0.id == id }),
              let data = Data(base64Encoded: root.bookmarkBase64) else { return nil }
        var stale = false
        return try? URL(resolvingBookmarkData: data, options: [], relativeTo: nil, bookmarkDataIsStale: &stale)
    }
}
