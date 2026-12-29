package com.carcast.model

import kotlinx.serialization.Serializable

@Serializable
data class PortalWidget(
    val id: String,
    val type: String, // "cast" | "media" | "custom" | "link" | "plugin"
    val title: String,
    val subtitle: String = "",
    val url: String? = null,
    val color: String = "#6b21d9",
    val enabled: Boolean = true,
    val order: Int = 0,
    val openMode: String = "embed", // "embed" | "tab"
    val pluginId: String? = null,
    val icon: String? = null
)

@Serializable
data class WallpaperItem(
    val id: String,
    val addedAt: Long,
    val mediaType: String = "image", // "image" | "video" | "gif"
    val ext: String = "jpg",
    val mimeType: String = "image/jpeg"
)

@Serializable
data class PortalConfig(
    val portalMode: String = "dashboard", // "dashboard" | "custom_site"
    val theme: String = "dark",           // "frost" | "light" | "dark" | "amoled"
    val showClock: Boolean = true,
    val showStatusBar: Boolean = true,
    val customSiteEntry: String = "index.html",
    val wallpaper: String = "none",       // "none" | "nebula" | "aurora" | "sunset" | "ocean" | "ltpo_stars" | "custom"
    val interactiveOverlay: String = "none", // "none" | "weather" | "music" | "fluid" | "car" | "html"
    val wallpaperDim: Int = 45,           // 20..75
    val wallpaperVersion: Long = 0L,
    val wallpaperBurnInGuard: Boolean = true,
    val activeWallpaperId: String = "",
    val widgets: List<PortalWidget> = defaultWidgets()
) {
    companion object {
        fun defaultWidgets(): List<PortalWidget> = listOf(
            PortalWidget("cast", "cast", "实时投屏", "低延迟音画同步 + 触摸反控", null, "#0284c7", true, 0),
            PortalWidget("media", "media", "本地影音库", "60fps 硬件直解播放", null, "#16a34a", true, 1)
        )
    }
}

@Serializable
data class MediaRootConfig(
    val id: String,
    val name: String,
    val treeUri: String
)

@Serializable
data class AppPreferences(
    val port: Int = 8889,
    val preferredAddressMode: String = "mdns", // "mdns" | "hotspot" | "wifi"
    val appTheme: String = "dark", // "frost" | "light" | "dark" | "amoled" | "system"
    val castAudioRoute: String = "phone", // "car" | "phone"
    val advancedModeEnabled: Boolean = true,
    val pinEnabled: Boolean = false,
    val accessPin: String = "",
    val allowRemoteControl: Boolean = true,
    val keepScreenOn: Boolean = true,
    val privacyAccepted: Boolean = false,
    val privacyPolicyVersion: String = "",
    val customSiteConfigured: Boolean = false,
    val wallpaperConfigured: Boolean = false,
    val wallpaperAlbum: List<WallpaperItem> = emptyList(),
    val interactiveHtmlConfigured: Boolean = false,
    val interactiveHtmlName: String = "",
    val interactiveHtmlVersion: Long = 0L,
    val customCarModelConfigured: Boolean = false,
    val customCarModelName: String = "",
    val customCarModelVersion: Long = 0L,
    val mediaRoots: List<MediaRootConfig> = emptyList(),
    val portalConfig: PortalConfig = PortalConfig(),
    val carLinkSource: String = "auto",
    val carLinkWidth: Int = 1600,
    val carLinkHeight: Int = 800,
    val carLinkFps: Int = 60,
    val carLinkBrowserAudio: Boolean = true,
    val carLinkEasyConnEnabled: Boolean = false,
    val carLinkEasyConnHost: String = "",
    val lastUpdateCheckMs: Long = 0L,
    val ignoredUpdateVersionCode: Int = 0,
    val customUpdateMirrorUrl: String = "",
    val autoStartOnAppOpen: Boolean = true,
    val autoStartOnCarBluetooth: Boolean = false,
    val autoStopOnCarBluetoothDisconnect: Boolean = true,
    val carBluetoothAddress: String = "",
    val carBluetoothName: String = "",
    val carAutoArrivalMode: String = "portal", // "portal" | "carlink" | "virtual_cast"
    val autoBlackoutOnVirtualCast: Boolean = false,
    val perAppVirtualDpi: Map<String, Int> = emptyMap()
)

@Serializable
data class HostInfo(
    val platform: String = "android",
    val deviceName: String,
    val version: String = "2.2.7",
    val port: Int,
    val ips: List<String>,
    val fixedUrl: String = "",
    val mdnsHost: String = "jycast.local",
    val hotspotActive: Boolean = false,
    val casting: Boolean,
    val audioEnabled: Boolean,
    val audioRoute: String = "phone", // "car" | "phone"
    val audioMode: String = "webrtc",
    val controlEnabled: Boolean,
    val sourceName: String,
    val customSiteConfigured: Boolean,
    val wallpaperConfigured: Boolean = false,
    val wallpaperCount: Int = 0,
    val interactiveHtmlConfigured: Boolean = false,
    val interactiveHtmlName: String = "",
    val interactiveHtmlVersion: Long = 0L,
    val customCarModelConfigured: Boolean = false,
    val customCarModelName: String = "",
    val customCarModelVersion: Long = 0L,
    val connectedClients: Int,
    val pinRequired: Boolean = false,
    val appsAvailable: Boolean = true,
    val overlayPermGranted: Boolean = false,
    val advancedEnabled: Boolean = false,
    val shizukuReady: Boolean = false,
    val virtualMode: Boolean = false,
    val virtualDisplayId: Int = -1,
    val virtualDpi: Int = 200,
    val forceLandscape: Boolean = true,
    val screenOff: Boolean = false,
    val screenOffMode: String = "off", // "off" | "hardware" | "blackout"
    val virtualLayout: String = "single", // "single" | "60_40" | "50_50" | "70_30"
    val virtualLeftPkg: String = "",
    val virtualRightPkg: String = "",
    val supportsCarLink: Boolean = true,
    val carLinkActive: Boolean = false,
    val carLinkSourceName: String = "",
    val autoArrivalMode: String = "portal"
)

@Serializable
data class LaunchableAppDTO(
    val packageName: String,
    val activityName: String,
    val label: String,
    val color: String,
    val category: String = "other",
    val categoryLabel: String = "手机应用",
    val landscapeFriendly: Boolean = false,
    val portraitLocked: Boolean = false,
    val carEdition: Boolean = false
)

@Serializable
data class NowPlayingDTO(
    val active: Boolean = false,
    val playing: Boolean = false,
    val title: String = "",
    val artist: String = "",
    val packageName: String = "",
    val positionMs: Long = 0L,
    val durationMs: Long = 0L,
    val artworkUrl: String = ""
)

@Serializable
data class MediaRootDTO(
    val id: String,
    val name: String
)

@Serializable
data class MediaItemDTO(
    val name: String,
    val path: String,
    val isDir: Boolean,
    val size: Long,
    val kind: String,
    val mime: String? = null
)

@Serializable
data class MediaListDTO(
    val rootId: String,
    val path: String,
    val items: List<MediaItemDTO>
)

@Serializable
data class TouchPointer(
    val id: Int,
    val x: Double,
    val y: Double
)

@Serializable
data class ControlPayload(
    val t: String,
    val action: String? = null,
    val actionIndex: Int? = null,
    val x: Double? = null,
    val y: Double? = null,
    val id: Int? = null,
    val pointers: List<TouchPointer>? = null,
    val dx: Double? = null,
    val dy: Double? = null,
    val code: String? = null
)

@Serializable
data class VirtualTaskDTO(
    val displayId: Int,
    val taskId: Int,
    val packageName: String,
    val label: String,
    val color: String = "#6B21D9",
    val windowingMode: Int = 1,
    val portraitLocked: Boolean = false
)

@Serializable
data class VirtualDesktopStateDTO(
    val virtualDisplayId: Int = -1,
    val width: Int = 1600,
    val height: Int = 800,
    val dpi: Int = 200,
    val layout: String = "single",
    val leftPkg: String = "",
    val rightPkg: String = "",
    val screenOff: Boolean = false,
    val screenOffMode: String = "off",
    val phoneForegroundTask: VirtualTaskDTO? = null,
    val virtualTasks: List<VirtualTaskDTO> = emptyList(),
    val perAppDpi: Map<String, Int> = emptyMap()
)
