import Foundation

public final class ConfigStore {
    private let fileURL: URL
    private let lock = NSLock()
    private var cached: AppPreferences

    public init(storageURL: URL? = nil) {
        if let custom = storageURL {
            self.fileURL = custom
        } else {
            let appSupport = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
            let dir = appSupport.appendingPathComponent("CarCast", isDirectory: true)
            try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            self.fileURL = dir.appendingPathComponent("preferences.json")
        }
        var initial = Self.loadFromDisk(url: self.fileURL)
        if initial.accessPin.isEmpty {
            initial.accessPin = SecurityGuard.generatePin(digits: 6)
            self.cached = initial
            save(initial)
        } else {
            self.cached = initial
        }
    }

    public func load() -> AppPreferences {
        lock.lock()
        defer { lock.unlock() }
        return cached
    }

    public func save(_ prefs: AppPreferences) {
        lock.lock()
        cached = prefs
        let url = fileURL
        lock.unlock()

        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
        if let data = try? encoder.encode(prefs) {
            try? FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
            try? data.write(to: url, options: .atomic)
        }
    }

    public var wallpaperURL: URL {
        fileURL.deletingLastPathComponent().appendingPathComponent("wallpaper.jpg")
    }

    public var hasWallpaperFile: Bool {
        FileManager.default.fileExists(atPath: wallpaperURL.path)
    }

    public func updatePortalConfig(_ config: PortalConfig) {
        var current = load()
        current.portalConfig = config
        save(current)
    }

    private static func loadFromDisk(url: URL) -> AppPreferences {
        guard let data = try? Data(contentsOf: url),
              let decoded = try? JSONDecoder().decode(AppPreferences.self, from: data) else {
            return AppPreferences()
        }
        return decoded
    }
}
