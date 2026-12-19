import Foundation

public struct PortalWidget: Codable, Identifiable, Equatable {
    public var id: String
    public var type: String // "cast" | "media" | "custom" | "link"
    public var title: String
    public var subtitle: String?
    public var url: String?
    public var color: String?
    public var enabled: Bool
    public var order: Int

    public init(
        id: String,
        type: String,
        title: String,
        subtitle: String? = nil,
        url: String? = nil,
        color: String? = nil,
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

public struct PortalConfig: Codable, Equatable {
    public var portalMode: String // "dashboard" | "custom_site"
    public var theme: String      // "dark" | "light" | "amoled"
    public var showClock: Bool
    public var showStatusBar: Bool
    public var customSiteEntry: String
    public var wallpaper: String  // "none" | "nebula" | "aurora" | "sunset" | "ocean" | "ltpo_stars" | "custom"
    public var wallpaperDim: Int
    public var wallpaperVersion: Int64
    public var wallpaperBurnInGuard: Bool
    public var widgets: [PortalWidget]

    public init(
        portalMode: String = "dashboard",
        theme: String = "dark",
        showClock: Bool = true,
        showStatusBar: Bool = true,
        customSiteEntry: String = "index.html",
        wallpaper: String = "none",
        wallpaperDim: Int = 45,
        wallpaperVersion: Int64 = 0,
        wallpaperBurnInGuard: Bool = true,
        widgets: [PortalWidget] = PortalConfig.defaultWidgets
    ) {
        self.portalMode = portalMode
        self.theme = theme
        self.showClock = showClock
        self.showStatusBar = showStatusBar
        self.customSiteEntry = customSiteEntry
        self.wallpaper = wallpaper
        self.wallpaperDim = wallpaperDim
        self.wallpaperVersion = wallpaperVersion
        self.wallpaperBurnInGuard = wallpaperBurnInGuard
        self.widgets = widgets
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        self.portalMode = try c.decodeIfPresent(String.self, forKey: .portalMode) ?? "dashboard"
        self.theme = try c.decodeIfPresent(String.self, forKey: .theme) ?? "dark"
        self.showClock = try c.decodeIfPresent(Bool.self, forKey: .showClock) ?? true
        self.showStatusBar = try c.decodeIfPresent(Bool.self, forKey: .showStatusBar) ?? true
        self.customSiteEntry = try c.decodeIfPresent(String.self, forKey: .customSiteEntry) ?? "index.html"
        self.wallpaper = try c.decodeIfPresent(String.self, forKey: .wallpaper) ?? "none"
        self.wallpaperDim = try c.decodeIfPresent(Int.self, forKey: .wallpaperDim) ?? 45
        self.wallpaperVersion = try c.decodeIfPresent(Int64.self, forKey: .wallpaperVersion) ?? 0
        self.wallpaperBurnInGuard = try c.decodeIfPresent(Bool.self, forKey: .wallpaperBurnInGuard) ?? true
        self.widgets = try c.decodeIfPresent([PortalWidget].self, forKey: .widgets) ?? PortalConfig.defaultWidgets
    }

    public static let defaultWidgets: [PortalWidget] = [
        PortalWidget(id: "cast", type: "cast", title: "实时投屏", subtitle: "低延迟音画同步 + 触摸反控", color: "#0284c7", enabled: true, order: 0),
        PortalWidget(id: "media", type: "media", title: "本地影音库", subtitle: "60fps 硬件直解播放", color: "#16a34a", enabled: true, order: 1),
        PortalWidget(id: "custom", type: "custom", title: "自定义站点", subtitle: "打开托管的本地 HTML 页面", color: "#7c3aed", enabled: true, order: 2),
        PortalWidget(id: "bili", type: "link", title: "B站极速版", subtitle: "m.bilibili.com", url: "https://m.bilibili.com", color: "#db2777", enabled: true, order: 3)
    ]
}

public struct MediaRootConfig: Codable, Identifiable, Equatable {
    public var id: String
    public var name: String
    public var path: String

    public init(id: String, name: String, path: String) {
        self.id = id
        self.name = name
        self.path = path
    }
}

public struct AppPreferences: Codable, Equatable {
    public var port: UInt16
    public var appTheme: String // "dark" | "light" | "system"
    public var pinEnabled: Bool
    public var accessPin: String
    public var allowRemoteControl: Bool
    public var privacyAccepted: Bool
    public var privacyPolicyVersion: String
    public var customSiteDir: String?
    public var wallpaperConfigured: Bool
    public var mediaRoots: [MediaRootConfig]
    public var portalConfig: PortalConfig

    public init(
        port: UInt16 = 8889,
        appTheme: String = "dark",
        pinEnabled: Bool = false,
        accessPin: String = "",
        allowRemoteControl: Bool = true,
        privacyAccepted: Bool = false,
        privacyPolicyVersion: String = "",
        customSiteDir: String? = nil,
        wallpaperConfigured: Bool = false,
        mediaRoots: [MediaRootConfig] = [],
        portalConfig: PortalConfig = PortalConfig()
    ) {
        self.port = port
        self.appTheme = appTheme
        self.pinEnabled = pinEnabled
        self.accessPin = accessPin
        self.allowRemoteControl = allowRemoteControl
        self.privacyAccepted = privacyAccepted
        self.privacyPolicyVersion = privacyPolicyVersion
        self.customSiteDir = customSiteDir
        self.wallpaperConfigured = wallpaperConfigured
        self.mediaRoots = mediaRoots
        self.portalConfig = portalConfig
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        self.port = try c.decodeIfPresent(UInt16.self, forKey: .port) ?? 8889
        self.appTheme = try c.decodeIfPresent(String.self, forKey: .appTheme) ?? "dark"
        self.pinEnabled = try c.decodeIfPresent(Bool.self, forKey: .pinEnabled) ?? false
        self.accessPin = try c.decodeIfPresent(String.self, forKey: .accessPin) ?? ""
        self.allowRemoteControl = try c.decodeIfPresent(Bool.self, forKey: .allowRemoteControl) ?? true
        self.privacyAccepted = try c.decodeIfPresent(Bool.self, forKey: .privacyAccepted) ?? false
        self.privacyPolicyVersion = try c.decodeIfPresent(String.self, forKey: .privacyPolicyVersion) ?? ""
        self.customSiteDir = try c.decodeIfPresent(String.self, forKey: .customSiteDir)
        self.wallpaperConfigured = try c.decodeIfPresent(Bool.self, forKey: .wallpaperConfigured) ?? false
        self.mediaRoots = try c.decodeIfPresent([MediaRootConfig].self, forKey: .mediaRoots) ?? []
        self.portalConfig = try c.decodeIfPresent(PortalConfig.self, forKey: .portalConfig) ?? PortalConfig()
    }
}

public struct HostInfo: Codable, Equatable {
    public var platform: String
    public var deviceName: String
    public var version: String
    public var port: UInt16
    public var ips: [String]
    public var casting: Bool
    public var audioEnabled: Bool
    public var audioMode: String
    public var controlEnabled: Bool
    public var sourceName: String
    public var customSiteConfigured: Bool
    public var wallpaperConfigured: Bool
    public var connectedClients: Int
    public var pinRequired: Bool

    public init(
        platform: String = "macos",
        deviceName: String,
        version: String = AppMeta.versionName,
        port: UInt16,
        ips: [String],
        casting: Bool,
        audioEnabled: Bool,
        audioMode: String = "ws_pcm",
        controlEnabled: Bool,
        sourceName: String,
        customSiteConfigured: Bool,
        wallpaperConfigured: Bool = false,
        connectedClients: Int,
        pinRequired: Bool = false
    ) {
        self.platform = platform
        self.deviceName = deviceName
        self.version = version
        self.port = port
        self.ips = ips
        self.casting = casting
        self.audioEnabled = audioEnabled
        self.audioMode = audioMode
        self.controlEnabled = controlEnabled
        self.sourceName = sourceName
        self.customSiteConfigured = customSiteConfigured
        self.wallpaperConfigured = wallpaperConfigured
        self.connectedClients = connectedClients
        self.pinRequired = pinRequired
    }
}

public struct MediaRootDTO: Codable, Equatable {
    public var id: String
    public var name: String

    public init(id: String, name: String) {
        self.id = id
        self.name = name
    }
}

public struct MediaItemDTO: Codable, Equatable {
    public var name: String
    public var path: String
    public var isDir: Bool
    public var size: Int64
    public var kind: String
    public var mime: String?

    public init(name: String, path: String, isDir: Bool, size: Int64, kind: String, mime: String? = nil) {
        self.name = name
        self.path = path
        self.isDir = isDir
        self.size = size
        self.kind = kind
        self.mime = mime
    }
}

public struct MediaListDTO: Codable, Equatable {
    public var rootId: String
    public var path: String
    public var items: [MediaItemDTO]

    public init(rootId: String, path: String, items: [MediaItemDTO]) {
        self.rootId = rootId
        self.path = path
        self.items = items
    }
}

public struct ControlPayload: Codable, Equatable {
    public var t: String
    public var action: String?
    public var x: Double?
    public var y: Double?
    public var id: Int?
    public var dx: Double?
    public var dy: Double?
    public var code: String?
}
