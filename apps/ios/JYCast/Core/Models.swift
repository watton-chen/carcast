import Foundation

public struct PortalWidget: Codable, Identifiable, Equatable, Sendable {
    public var id: String
    public var type: String // "cast" | "media" | "custom" | "link"
    public var title: String
    public var subtitle: String
    public var url: String?
    public var color: String
    public var enabled: Bool
    public var order: Int

    public init(
        id: String,
        type: String,
        title: String,
        subtitle: String = "",
        url: String? = nil,
        color: String = "#0284c7",
        enabled: Bool = true,
        order: Int = 0
    ) {
        self.id = id
        self.type = type
        self.title = title
        self.subtitle = subtitle
        self.url = url
        self.color = color
        self.enabled = enabled
        self.order = order
    }
}

public struct WallpaperItem: Codable, Identifiable, Equatable, Sendable {
    public var id: String
    public var addedAt: Int64
    public var mediaType: String // "image" | "video" | "gif"
    public var ext: String
    public var mimeType: String

    public init(
        id: String,
        addedAt: Int64,
        mediaType: String = "image",
        ext: String = "jpg",
        mimeType: String = "image/jpeg"
    ) {
        self.id = id
        self.addedAt = addedAt
        self.mediaType = mediaType
        self.ext = ext
        self.mimeType = mimeType
    }
}

public struct PortalConfig: Codable, Equatable, Sendable {
    public var portalMode: String // "dashboard" | "custom_site"
    public var theme: String      // "frost" | "light" | "dark" | "amoled"
    public var showClock: Bool
    public var showStatusBar: Bool
    public var customSiteEntry: String
    public var wallpaper: String  // "none" | "nebula" | "aurora" | "sunset" | "ocean" | "ltpo_stars" | "custom"
    public var interactiveOverlay: String // "none" | "weather" | "music" | "fluid" | "car" | "html"
    public var wallpaperDim: Int
    public var wallpaperVersion: Int64
    public var wallpaperBurnInGuard: Bool
    public var activeWallpaperId: String
    public var widgets: [PortalWidget]

    public init(
        portalMode: String = "dashboard",
        theme: String = "frost",
        showClock: Bool = true,
        showStatusBar: Bool = true,
        customSiteEntry: String = "index.html",
        wallpaper: String = "none",
        interactiveOverlay: String = "none",
        wallpaperDim: Int = 45,
        wallpaperVersion: Int64 = 0,
        wallpaperBurnInGuard: Bool = true,
        activeWallpaperId: String = "",
        widgets: [PortalWidget] = PortalConfig.defaultWidgets()
    ) {
        self.portalMode = portalMode
        self.theme = theme
        self.showClock = showClock
        self.showStatusBar = showStatusBar
        self.customSiteEntry = customSiteEntry
        self.wallpaper = wallpaper
        self.interactiveOverlay = interactiveOverlay
        self.wallpaperDim = wallpaperDim
        self.wallpaperVersion = wallpaperVersion
        self.wallpaperBurnInGuard = wallpaperBurnInGuard
        self.activeWallpaperId = activeWallpaperId
        self.widgets = widgets
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        portalMode = try c.decodeIfPresent(String.self, forKey: .portalMode) ?? "dashboard"
        theme = try c.decodeIfPresent(String.self, forKey: .theme) ?? "frost"
        showClock = try c.decodeIfPresent(Bool.self, forKey: .showClock) ?? true
        showStatusBar = try c.decodeIfPresent(Bool.self, forKey: .showStatusBar) ?? true
        customSiteEntry = try c.decodeIfPresent(String.self, forKey: .customSiteEntry) ?? "index.html"
        wallpaper = try c.decodeIfPresent(String.self, forKey: .wallpaper) ?? "none"
        interactiveOverlay = try c.decodeIfPresent(String.self, forKey: .interactiveOverlay) ?? "none"
        wallpaperDim = try c.decodeIfPresent(Int.self, forKey: .wallpaperDim) ?? 45
        wallpaperVersion = try c.decodeIfPresent(Int64.self, forKey: .wallpaperVersion) ?? 0
        wallpaperBurnInGuard = try c.decodeIfPresent(Bool.self, forKey: .wallpaperBurnInGuard) ?? true
        activeWallpaperId = try c.decodeIfPresent(String.self, forKey: .activeWallpaperId) ?? ""
        widgets = try c.decodeIfPresent([PortalWidget].self, forKey: .widgets) ?? PortalConfig.defaultWidgets()
    }

    public static func defaultWidgets() -> [PortalWidget] {
        [
            PortalWidget(id: "cast", type: "cast", title: "实时投屏", subtitle: "60fps 硬件低延迟镜像", url: nil, color: "#0284c7", enabled: true, order: 0),
            PortalWidget(id: "media", type: "media", title: "本地影音库", subtitle: "60fps 硬件直解播放", url: nil, color: "#16a34a", enabled: true, order: 1),
            PortalWidget(id: "custom", type: "custom", title: "自定义站点", subtitle: "打开托管的本地 HTML 页面", url: nil, color: "#7c3aed", enabled: true, order: 2),
            PortalWidget(id: "bili", type: "link", title: "B站极速版", subtitle: "m.bilibili.com", url: "https://m.bilibili.com", color: "#db2777", enabled: true, order: 3)
        ]
    }
}

public struct MediaRootConfig: Codable, Identifiable, Equatable, Sendable {
    public var id: String
    public var name: String
    public var bookmarkBase64: String

    public init(id: String, name: String, bookmarkBase64: String) {
        self.id = id
        self.name = name
        self.bookmarkBase64 = bookmarkBase64
    }
}

public struct AppPreferences: Codable, Equatable, Sendable {
    public var port: Int
    public var appTheme: String // "frost" | "light" | "dark" | "amoled" | "system"
    public var pinEnabled: Bool
    public var accessPin: String
    public var keepBackgroundAlive: Bool
    public var keepScreenOn: Bool
    public var audioEnabled: Bool
    public var castAudioRoute: String // "car" | "phone"
    public var targetFps: Int
    public var targetHeight: Int
    public var privacyAccepted: Bool
    public var privacyPolicyVersion: String
    public var customSiteConfigured: Bool
    public var wallpaperConfigured: Bool
    public var wallpaperAlbum: [WallpaperItem]
    public var interactiveHtmlConfigured: Bool
    public var interactiveHtmlName: String
    public var interactiveHtmlVersion: Int64
    public var customCarModelConfigured: Bool
    public var customCarModelName: String
    public var customCarModelVersion: Int64
    public var mediaRoots: [MediaRootConfig]
    public var portalConfig: PortalConfig

    public init(
        port: Int = 8889,
        appTheme: String = "frost",
        pinEnabled: Bool = false,
        accessPin: String = "",
        keepBackgroundAlive: Bool = true,
        keepScreenOn: Bool = true,
        audioEnabled: Bool = false,
        castAudioRoute: String = "phone",
        targetFps: Int = 60,
        targetHeight: Int = 800,
        privacyAccepted: Bool = false,
        privacyPolicyVersion: String = "",
        customSiteConfigured: Bool = false,
        wallpaperConfigured: Bool = false,
        wallpaperAlbum: [WallpaperItem] = [],
        interactiveHtmlConfigured: Bool = false,
        interactiveHtmlName: String = "",
        interactiveHtmlVersion: Int64 = 0,
        customCarModelConfigured: Bool = false,
        customCarModelName: String = "",
        customCarModelVersion: Int64 = 0,
        mediaRoots: [MediaRootConfig] = [],
        portalConfig: PortalConfig = PortalConfig()
    ) {
        self.port = port
        self.appTheme = appTheme
        self.pinEnabled = pinEnabled
        self.accessPin = accessPin
        self.keepBackgroundAlive = keepBackgroundAlive
        self.keepScreenOn = keepScreenOn
        self.audioEnabled = audioEnabled
        self.castAudioRoute = castAudioRoute
        self.targetFps = targetFps
        self.targetHeight = targetHeight
        self.privacyAccepted = privacyAccepted
        self.privacyPolicyVersion = privacyPolicyVersion
        self.customSiteConfigured = customSiteConfigured
        self.wallpaperConfigured = wallpaperConfigured
        self.wallpaperAlbum = wallpaperAlbum
        self.interactiveHtmlConfigured = interactiveHtmlConfigured
        self.interactiveHtmlName = interactiveHtmlName
        self.interactiveHtmlVersion = interactiveHtmlVersion
        self.customCarModelConfigured = customCarModelConfigured
        self.customCarModelName = customCarModelName
        self.customCarModelVersion = customCarModelVersion
        self.mediaRoots = mediaRoots
        self.portalConfig = portalConfig
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        port = try c.decodeIfPresent(Int.self, forKey: .port) ?? 8889
        appTheme = try c.decodeIfPresent(String.self, forKey: .appTheme) ?? "frost"
        pinEnabled = try c.decodeIfPresent(Bool.self, forKey: .pinEnabled) ?? false
        accessPin = try c.decodeIfPresent(String.self, forKey: .accessPin) ?? ""
        keepBackgroundAlive = try c.decodeIfPresent(Bool.self, forKey: .keepBackgroundAlive) ?? true
        keepScreenOn = try c.decodeIfPresent(Bool.self, forKey: .keepScreenOn) ?? true
        let decodedAudio = try c.decodeIfPresent(Bool.self, forKey: .audioEnabled) ?? false
        audioEnabled = decodedAudio
        if let rawRoute = try c.decodeIfPresent(String.self, forKey: .castAudioRoute),
           rawRoute == "car" || rawRoute == "phone" {
            castAudioRoute = rawRoute
        } else {
            castAudioRoute = decodedAudio ? "car" : "phone"
        }
        targetFps = try c.decodeIfPresent(Int.self, forKey: .targetFps) ?? 60
        targetHeight = try c.decodeIfPresent(Int.self, forKey: .targetHeight) ?? 800
        privacyAccepted = try c.decodeIfPresent(Bool.self, forKey: .privacyAccepted) ?? false
        privacyPolicyVersion = try c.decodeIfPresent(String.self, forKey: .privacyPolicyVersion) ?? ""
        customSiteConfigured = try c.decodeIfPresent(Bool.self, forKey: .customSiteConfigured) ?? false
        wallpaperConfigured = try c.decodeIfPresent(Bool.self, forKey: .wallpaperConfigured) ?? false
        wallpaperAlbum = try c.decodeIfPresent([WallpaperItem].self, forKey: .wallpaperAlbum) ?? []
        interactiveHtmlConfigured = try c.decodeIfPresent(Bool.self, forKey: .interactiveHtmlConfigured) ?? false
        interactiveHtmlName = try c.decodeIfPresent(String.self, forKey: .interactiveHtmlName) ?? ""
        interactiveHtmlVersion = try c.decodeIfPresent(Int64.self, forKey: .interactiveHtmlVersion) ?? 0
        customCarModelConfigured = try c.decodeIfPresent(Bool.self, forKey: .customCarModelConfigured) ?? false
        customCarModelName = try c.decodeIfPresent(String.self, forKey: .customCarModelName) ?? ""
        customCarModelVersion = try c.decodeIfPresent(Int64.self, forKey: .customCarModelVersion) ?? 0
        mediaRoots = try c.decodeIfPresent([MediaRootConfig].self, forKey: .mediaRoots) ?? []
        portalConfig = try c.decodeIfPresent(PortalConfig.self, forKey: .portalConfig) ?? PortalConfig()
    }
}

public struct HostInfo: Codable, Sendable {
    public var platform: String
    public var deviceName: String
    public var version: String
    public var port: Int
    public var ips: [String]
    public var fixedUrl: String
    public var mdnsHost: String
    public var hotspotActive: Bool
    public var casting: Bool
    public var videoMode: String
    public var audioEnabled: Bool
    public var audioRoute: String
    public var audioMode: String
    public var controlEnabled: Bool
    public var sourceName: String
    public var customSiteConfigured: Bool
    public var wallpaperConfigured: Bool
    public var wallpaperCount: Int
    public var interactiveHtmlConfigured: Bool
    public var interactiveHtmlName: String
    public var interactiveHtmlVersion: Int64
    public var customCarModelConfigured: Bool
    public var customCarModelName: String
    public var customCarModelVersion: Int64
    public var connectedClients: Int
    public var pinRequired: Bool
    public var appsAvailable: Bool
    public var advancedEnabled: Bool
    public var shizukuReady: Bool
}

public struct NowPlayingDTO: Codable, Equatable, Sendable {
    public var active: Bool
    public var playing: Bool
    public var title: String
    public var artist: String
    public var packageName: String
    public var positionMs: Int64
    public var durationMs: Int64
    public var artworkUrl: String

    public init(
        active: Bool = false,
        playing: Bool = false,
        title: String = "",
        artist: String = "",
        packageName: String = "",
        positionMs: Int64 = 0,
        durationMs: Int64 = 0,
        artworkUrl: String = ""
    ) {
        self.active = active
        self.playing = playing
        self.title = title
        self.artist = artist
        self.packageName = packageName
        self.positionMs = positionMs
        self.durationMs = durationMs
        self.artworkUrl = artworkUrl
    }
}

public struct MediaRootDTO: Codable, Sendable {
    public var id: String
    public var name: String
}

public struct MediaItemDTO: Codable, Sendable {
    public var name: String
    public var path: String
    public var isDir: Bool
    public var size: Int64
    public var kind: String // "dir" | "video" | "audio" | "other"
    public var mime: String?
}

public struct MediaListDTO: Codable, Sendable {
    public var rootId: String
    public var path: String
    public var items: [MediaItemDTO]
}

public enum AppMeta {
    public static let appName = "JY Cast"
    public static let versionName = "1.17.0"
    public static let versionCode = 1170
    public static let policyVersion = "2026.12"
    public static var broadcastBundleId: String {
        (Bundle.main.bundleIdentifier ?? "com.carcast.ios") + ".broadcast"
    }
    public static let ingestPort: UInt16 = 8890
}
