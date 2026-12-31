import SwiftUI
import UniformTypeIdentifiers

public struct PortalThemeTab: View {
    @EnvironmentObject private var appState: AppState
    @Environment(\.colorScheme) private var systemScheme
    public let palette: JYPalette

    @State private var showWallpaperSheet = false
    @State private var showMediaSheet = false
    @State private var showExtensionsSheet = false

    public init(palette: JYPalette) {
        self.palette = palette
    }

    public var body: some View {
        let cfg = appState.prefs.portalConfig
        let overlayName = Self.overlayDisplayName(cfg.interactiveOverlay)
        let baseWpName = Self.wallpaperDisplayName(cfg.wallpaper, albumCount: appState.prefs.wallpaperAlbum.count)
        let extCount = cfg.widgets.filter { $0.type == "link" || $0.type == "plugin" }.count

        ScrollView(showsIndicators: false) {
            VStack(alignment: .leading, spacing: 14) {
                Text("座舱")
                    .font(JYBrandAssets.jiduFont(size: 27, weight: .bold))
                    .foregroundColor(palette.textPrimary)

                // 1. 实时迷你极越车机座舱预览窗（所见即所得）
                JYMiniCockpitPreview(
                    themeKey: appState.prefs.appTheme,
                    systemIsDark: systemScheme == .dark,
                    wallpaperLabel: baseWpName,
                    overlayLabel: overlayName,
                    showClock: cfg.showClock
                )

                // 2. 外观主题色块一行直选
                JYCard(palette: palette) {
                    VStack(alignment: .leading, spacing: 12) {
                        HStack {
                            Text("外观主题")
                                .font(.system(size: 15, weight: .semibold))
                                .foregroundColor(palette.textPrimary)
                            Spacer()
                            let isSys = appState.prefs.appTheme == "system"
                            Button {
                                JYHaptics.tick()
                                var next = appState.prefs
                                next.appTheme = "system"
                                next.portalConfig.theme = systemScheme == .dark ? "dark" : "light"
                                appState.updatePrefs(next)
                            } label: {
                                Text(isSys ? "跟随系统 ✓" : "跟随系统")
                                    .font(.system(size: 12, weight: .medium))
                                    .foregroundColor(isSys ? palette.accentBright : palette.textSecondary)
                                    .padding(.horizontal, 10)
                                    .padding(.vertical, 5)
                                    .background(Capsule().fill(isSys ? palette.accent.opacity(0.16) : palette.cardSubtle))
                            }
                            .buttonStyle(.plain)
                        }

                        HStack(spacing: 6) {
                            ForEach([
                                ("frost", "雾影琉璃", Color(red: 0.16, green: 0.12, blue: 0.32)),
                                ("light", "冰透凝霜", Color(red: 0.93, green: 0.94, blue: 0.97)),
                                ("dark", "曜夜光场", Color(red: 0.08, green: 0.09, blue: 0.15)),
                                ("amoled", "纯黑省电", Color.black),
                                ("pixel3d", "奇境像素", Color(red: 0.36, green: 0.62, blue: 0.92))
                            ], id: \.0) { key, label, swatch in
                                let sel = appState.prefs.appTheme == key
                                Button {
                                    JYHaptics.tick()
                                    var next = appState.prefs
                                    next.appTheme = key
                                    next.portalConfig.theme = key
                                    appState.updatePrefs(next)
                                } label: {
                                    VStack(spacing: 6) {
                                        Circle()
                                            .fill(swatch)
                                            .frame(width: 19, height: 19)
                                            .overlay(Circle().strokeBorder(palette.border, lineWidth: 1))
                                        Text(label)
                                            .font(.system(size: 10.5, weight: .semibold))
                                            .foregroundColor(sel ? palette.accentBright : palette.textSecondary)
                                            .lineLimit(1)
                                            .minimumScaleFactor(0.82)
                                    }
                                    .frame(maxWidth: .infinity)
                                    .padding(.vertical, 10)
                                    .background(
                                        RoundedRectangle(cornerRadius: 16, style: .continuous)
                                            .fill(sel ? palette.accent.opacity(palette.isDark ? 0.22 : 0.12) : palette.cardSubtle)
                                    )
                                    .overlay(
                                        RoundedRectangle(cornerRadius: 16, style: .continuous)
                                            .strokeBorder(sel ? palette.accentBright : Color.clear, lineWidth: 1.2)
                                    )
                                }
                                .buttonStyle(.plain)
                            }
                        }

                        JYSwitchRow(
                            title: "首页展示大号时钟",
                            subtitle: "显示车机左侧极简大时钟",
                            tip: "在车机座舱主屏左侧展示大号时钟与日期，关闭后留出更多留白。",
                            palette: palette,
                            isOn: Binding(
                                get: { cfg.showClock },
                                set: { v in
                                    var next = appState.prefs
                                    next.portalConfig.showClock = v
                                    appState.updatePrefs(next)
                                }
                            ),
                            onShowTip: { appState.showTip(title: $0, body: $1) }
                        )
                    }
                    .padding(16)
                }

                // 3. 壁纸与息屏相框（精简总览 + 一键遥控 + 底部抽屉管理）
                JYCard(palette: palette) {
                    VStack(alignment: .leading, spacing: 12) {
                        HStack {
                            VStack(alignment: .leading, spacing: 2) {
                                Text("壁纸与息屏相框")
                                    .font(.system(size: 15, weight: .semibold))
                                    .foregroundColor(palette.textPrimary)
                                Text("底图：\(baseWpName) · 特效：\(overlayName)")
                                    .font(.system(size: 12))
                                    .foregroundColor(palette.textSecondary)
                                    .lineLimit(1)
                            }
                            Spacer()
                            Button {
                                JYHaptics.tick()
                                showWallpaperSheet = true
                            } label: {
                                Text("管理")
                                    .font(.system(size: 12.5, weight: .semibold))
                                    .foregroundColor(palette.accentBright)
                                    .padding(.horizontal, 14)
                                    .padding(.vertical, 7)
                                    .background(Capsule().fill(palette.accent.opacity(0.15)))
                            }
                            .buttonStyle(.plain)
                        }

                        HStack(spacing: 8) {
                            Button {
                                JYHaptics.confirm()
                                appState.sendPhotoFrameCommand("enter")
                            } label: {
                                Text("开启息屏相框")
                                    .font(.system(size: 13, weight: .semibold))
                                    .foregroundColor(.white)
                                    .frame(maxWidth: .infinity)
                                    .padding(.vertical, 10)
                                    .background(Capsule().fill(JYPalette.brandGradient))
                            }
                            .buttonStyle(.plain)

                            Button {
                                JYHaptics.tick()
                                appState.sendPhotoFrameCommand("next")
                            } label: {
                                Text("下一张")
                                    .font(.system(size: 13, weight: .semibold))
                                    .foregroundColor(palette.textPrimary)
                                    .padding(.horizontal, 16)
                                    .padding(.vertical, 10)
                                    .background(Capsule().fill(palette.cardSubtle))
                            }
                            .buttonStyle(.plain)

                            Button {
                                JYHaptics.tick()
                                appState.sendPhotoFrameCommand("exit")
                            } label: {
                                Text("退出")
                                    .font(.system(size: 13, weight: .semibold))
                                    .foregroundColor(palette.textPrimary)
                                    .padding(.horizontal, 16)
                                    .padding(.vertical, 10)
                                    .background(Capsule().fill(palette.cardSubtle))
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    .padding(16)
                }

                // 4. 本地影音库 & 扩展插件（合并清爽入口，无图标方框）
                JYCard(palette: palette) {
                    VStack(spacing: 0) {
                        sheetEntryRow(
                            icon: "film.stack",
                            color: palette.emerald,
                            title: "本地影音库",
                            subtitle: appState.prefs.mediaRoots.isEmpty ? "添加手机电影或无损音乐文件夹" : "已添加 \(appState.prefs.mediaRoots.count) 个目录",
                            badge: appState.prefs.mediaRoots.isEmpty ? "添加" : "\(appState.prefs.mediaRoots.count) 个"
                        ) {
                            showMediaSheet = true
                        }
                        Divider().opacity(0.20).padding(.leading, 50)
                        sheetEntryRow(
                            icon: "puzzlepiece.extension",
                            color: palette.accentBright,
                            title: "扩展与插件",
                            subtitle: extCount > 0 ? "已安装 \(extCount) 项扩展" : "按需添加常用网页或离线插件",
                            badge: extCount > 0 ? "\(extCount) 项" : "添加"
                        ) {
                            showExtensionsSheet = true
                        }
                    }
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 10)
            .padding(.bottom, 18)
        }
        .sheet(isPresented: $showWallpaperSheet) {
            WallpaperEffectsSheet(palette: palette)
                .environmentObject(appState)
                .presentationDetents([.large])
                .presentationDragIndicator(.visible)
        }
        .sheet(isPresented: $showMediaSheet) {
            MediaLibrarySheet(palette: palette)
                .environmentObject(appState)
                .presentationDetents([.medium, .large])
                .presentationDragIndicator(.visible)
        }
        .sheet(isPresented: $showExtensionsSheet) {
            ExtensionsSheet(palette: palette)
                .environmentObject(appState)
                .presentationDetents([.large])
                .presentationDragIndicator(.visible)
        }
    }

    private func sheetEntryRow(icon: String, color: Color, title: String, subtitle: String, badge: String, action: @escaping () -> Void) -> some View {
        Button {
            JYHaptics.tick()
            action()
        } label: {
            HStack(spacing: 14) {
                Image(systemName: icon)
                    .font(.system(size: 20, weight: .semibold))
                    .foregroundColor(color)
                    .frame(width: 24)
                VStack(alignment: .leading, spacing: 2) {
                    Text(title)
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundColor(palette.textPrimary)
                    Text(subtitle)
                        .font(.system(size: 12))
                        .foregroundColor(palette.textSecondary)
                        .lineLimit(1)
                }
                Spacer()
                Text(badge)
                    .font(.system(size: 11.5, weight: .semibold))
                    .foregroundColor(palette.accentBright)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 4)
                    .background(Capsule().fill(palette.cardSubtle))
                Image(systemName: "chevron.right")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundColor(palette.textSecondary)
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 14)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }

    private static func overlayDisplayName(_ key: String) -> String {
        switch key {
        case "weather": return "雨雾天气"
        case "music": return "RGB 音乐灯"
        case "fluid": return "流体丝绸"
        case "car": return "3D"
        case "html": return "HTML 活壁纸"
        default: return "纯净底图"
        }
    }

    private static func wallpaperDisplayName(_ key: String, albumCount: Int) -> String {
        switch key {
        case "custom": return "相册 (\(albumCount))"
        case "nebula": return "极越星云"
        case "aurora": return "极地极光"
        case "sunset": return "落日熔金"
        case "ocean": return "深海静谧"
        case "xray_07": return "透视极越 07"
        case "ltpo_stars": return "纯黑星点"
        default: return "默认光场"
        }
    }
}

// MARK: - Sheet 1: 壁纸、相册与交互特效

private struct WallpaperEffectsSheet: View {
    @EnvironmentObject private var appState: AppState
    @Environment(\.dismiss) private var dismiss
    let palette: JYPalette

    @State private var showWallpaperPicker = false
    @State private var showInteractiveHtmlPicker = false
    @State private var showCarGlbPicker = false

    var body: some View {
        let cfg = appState.prefs.portalConfig
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    Text("叠加交互特效")
                        .font(.system(size: 13.5, weight: .semibold))
                        .foregroundColor(palette.textSecondary)
                    overlayRow([("none", "关闭"), ("weather", "雨雾天气"), ("music", "RGB 音乐灯")])
                    overlayRow([("fluid", "流体丝绸"), ("car", "3D"), ("html", "HTML 活壁纸")])

                    HStack(spacing: 8) {
                        Button {
                            showInteractiveHtmlPicker = true
                        } label: {
                            Text(appState.prefs.interactiveHtmlConfigured ? "替换 HTML" : "导入 HTML 壁纸")
                                .font(.system(size: 12.5, weight: .semibold))
                                .padding(.horizontal, 14)
                                .padding(.vertical, 8)
                                .background(Capsule().fill(palette.cardSubtle))
                                .foregroundColor(palette.textPrimary)
                        }
                        Button {
                            showCarGlbPicker = true
                        } label: {
                            Text(appState.prefs.customCarModelConfigured ? "替换 3D 模型" : "导入 3D 模型")
                                .font(.system(size: 12.5, weight: .semibold))
                                .padding(.horizontal, 14)
                                .padding(.vertical, 8)
                                .background(Capsule().fill(palette.cardSubtle))
                                .foregroundColor(palette.textPrimary)
                        }
                    }

                    if appState.prefs.interactiveHtmlConfigured || appState.prefs.customCarModelConfigured {
                        HStack(spacing: 8) {
                            if appState.prefs.interactiveHtmlConfigured {
                                Button("清除 HTML") { appState.clearInteractiveHtml() }
                                    .font(.system(size: 12, weight: .semibold))
                                    .foregroundColor(palette.danger)
                            }
                            if appState.prefs.customCarModelConfigured {
                                Button("恢复内置模型") { appState.clearCustomCarModel() }
                                    .font(.system(size: 12, weight: .semibold))
                                    .foregroundColor(palette.danger)
                            }
                        }
                    }

                    Divider().opacity(0.2)

                    Text("经典光场")
                        .font(.system(size: 13.5, weight: .semibold))
                        .foregroundColor(palette.textSecondary)
                    presetRow([("none", "默认光场"), ("nebula", "极越星云"), ("aurora", "极地极光")])
                    presetRow([("sunset", "落日熔金"), ("ocean", "深海静谧"), ("xray_07", "透视极越 07")])
                    presetRow([("ltpo_stars", "纯黑星点")])

                    if !appState.prefs.wallpaperAlbum.isEmpty {
                        Text("我的相册（\(appState.prefs.wallpaperAlbum.count)/30）")
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundColor(palette.textPrimary)
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 8) {
                                ForEach(appState.prefs.wallpaperAlbum) { item in
                                    let isSel = cfg.wallpaper == "custom" && cfg.activeWallpaperId == item.id
                                    WallpaperThumbView(
                                        item: item,
                                        fileURL: appState.store.wallpaperThumbFile(for: item.id),
                                        selected: isSel,
                                        palette: palette,
                                        onSelect: {
                                            var next = appState.prefs
                                            next.portalConfig.wallpaper = "custom"
                                            next.portalConfig.activeWallpaperId = item.id
                                            appState.updatePrefs(next)
                                        },
                                        onRemove: { appState.removeWallpaper(id: item.id) }
                                    )
                                }
                            }
                        }
                    }

                    HStack(spacing: 8) {
                        Button {
                            showWallpaperPicker = true
                        } label: {
                            HStack(spacing: 6) {
                                if appState.isImportingWallpapers {
                                    ProgressView().tint(.white).scaleEffect(0.8)
                                }
                                Text(appState.prefs.wallpaperAlbum.isEmpty ? "添加照片或视频" : "添加壁纸（\(appState.prefs.wallpaperAlbum.count)/30）")
                                    .font(.system(size: 13.5, weight: .semibold))
                            }
                            .foregroundColor(.white)
                            .padding(.horizontal, 18)
                            .padding(.vertical, 10)
                            .background(Capsule().fill(JYPalette.brandGradient))
                        }
                        .disabled(appState.isImportingWallpapers)

                        if !appState.prefs.wallpaperAlbum.isEmpty {
                            Button("清空") { appState.clearWallpapers() }
                                .font(.system(size: 13, weight: .semibold))
                                .foregroundColor(palette.danger)
                                .padding(.horizontal, 14)
                                .padding(.vertical, 10)
                                .background(Capsule().fill(palette.danger.opacity(0.14)))
                        }
                    }

                    Text("背景压暗")
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundColor(palette.textSecondary)
                    HStack(spacing: 6) {
                        ForEach([(30, "清透"), (45, "适中"), (65, "深邃")], id: \.0) { dimVal, label in
                            let sel = (dimVal == 30 && cfg.wallpaperDim <= 35)
                                || (dimVal == 45 && cfg.wallpaperDim > 35 && cfg.wallpaperDim < 58)
                                || (dimVal == 65 && cfg.wallpaperDim >= 58)
                            Button {
                                JYHaptics.tick()
                                var next = appState.prefs
                                next.portalConfig.wallpaperDim = dimVal
                                appState.updatePrefs(next)
                            } label: {
                                Text(label)
                                    .font(.system(size: 12.5, weight: .semibold))
                                    .frame(maxWidth: .infinity)
                                    .padding(.vertical, 9)
                                    .background(Capsule().fill(sel ? palette.accent : palette.cardSubtle))
                                    .foregroundColor(sel ? .white : palette.textSecondary)
                            }
                            .buttonStyle(.plain)
                        }
                    }

                    JYSwitchRow(
                        title: "防烧屏保护",
                        subtitle: "画面定期轻微位移",
                        tip: "定期对静态时钟和文字轻微位移，保护车机屏幕避免残影。",
                        palette: palette,
                        isOn: Binding(
                            get: { cfg.wallpaperBurnInGuard },
                            set: { v in
                                var next = appState.prefs
                                next.portalConfig.wallpaperBurnInGuard = v
                                appState.updatePrefs(next)
                            }
                        ),
                        onShowTip: { appState.showTip(title: $0, body: $1) }
                    )
                }
                .padding(18)
            }
            .background(LinearGradient(colors: [palette.bgTop, palette.bgBottom], startPoint: .topLeading, endPoint: .bottomTrailing).ignoresSafeArea())
            .navigationTitle("壁纸与交互特效")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("完成") { dismiss() }
                }
            }
        }
        .sheet(isPresented: $showWallpaperPicker) {
            WallpaperMediaPicker(maxCount: 30) { urls in
                appState.importWallpapers(from: urls)
            }
        }
        .sheet(isPresented: $showInteractiveHtmlPicker) {
            DocumentPickerSheet(contentTypes: [.html]) { url in
                appState.importInteractiveHtml(from: url)
            }
        }
        .sheet(isPresented: $showCarGlbPicker) {
            DocumentPickerSheet(contentTypes: [.item]) { url in
                appState.importCustomCarModel(from: url)
            }
        }
    }

    private func overlayRow(_ items: [(String, String)]) -> some View {
        HStack(spacing: 6) {
            ForEach(items, id: \.0) { id, label in
                let sel = appState.prefs.portalConfig.interactiveOverlay == id
                Button {
                    JYHaptics.tick()
                    var next = appState.prefs
                    next.portalConfig.interactiveOverlay = id
                    appState.updatePrefs(next)
                } label: {
                    Text(label)
                        .font(.system(size: 12.5, weight: .semibold))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 9)
                        .background(Capsule().fill(sel ? palette.accent : palette.cardSubtle))
                        .foregroundColor(sel ? .white : palette.textPrimary)
                }
                .buttonStyle(.plain)
            }
        }
    }

    private func presetRow(_ items: [(String, String)]) -> some View {
        HStack(spacing: 6) {
            ForEach(items, id: \.0) { id, label in
                let sel = appState.prefs.portalConfig.wallpaper == id
                Button {
                    JYHaptics.tick()
                    var next = appState.prefs
                    next.portalConfig.wallpaper = id
                    appState.updatePrefs(next)
                } label: {
                    Text(label)
                        .font(.system(size: 12.5, weight: .semibold))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 9)
                        .background(Capsule().fill(sel ? palette.accent : palette.cardSubtle))
                        .foregroundColor(sel ? .white : palette.textPrimary)
                }
                .buttonStyle(.plain)
            }
        }
    }
}

// MARK: - Sheet 2: 本地影音库

private struct MediaLibrarySheet: View {
    @EnvironmentObject private var appState: AppState
    @Environment(\.dismiss) private var dismiss
    let palette: JYPalette
    @State private var showMediaFolderPicker = false

    var body: some View {
        NavigationStack {
            VStack(spacing: 14) {
                ScrollView {
                    VStack(spacing: 10) {
                        if appState.prefs.mediaRoots.isEmpty {
                            Text("暂未添加目录，点下方选择手机里的电影或无损音乐文件夹即可。")
                                .font(.system(size: 13))
                                .foregroundColor(palette.textSecondary)
                                .padding(16)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(palette.cardSubtle))
                        } else {
                            ForEach(appState.prefs.mediaRoots) { root in
                                HStack(spacing: 12) {
                                    Image(systemName: "folder.fill")
                                        .font(.system(size: 19))
                                        .foregroundColor(palette.emerald)
                                    Text(root.name)
                                        .font(.system(size: 14.5, weight: .semibold))
                                        .foregroundColor(palette.textPrimary)
                                        .lineLimit(1)
                                    Spacer()
                                    Button {
                                        appState.removeMediaRoot(id: root.id)
                                    } label: {
                                        Text("移除")
                                            .font(.system(size: 12.5, weight: .medium))
                                            .foregroundColor(palette.danger)
                                    }
                                    .buttonStyle(.plain)
                                }
                                .padding(14)
                                .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(palette.cardBg))
                            }
                        }
                    }
                    .padding(18)
                }

                Button {
                    JYHaptics.tick()
                    showMediaFolderPicker = true
                } label: {
                    Text("添加影音文件夹")
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundColor(.white)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 13)
                        .background(Capsule().fill(JYPalette.brandGradient))
                }
                .buttonStyle(.plain)
                .padding(.horizontal, 18)
                .padding(.bottom, 16)
            }
            .background(LinearGradient(colors: [palette.bgTop, palette.bgBottom], startPoint: .topLeading, endPoint: .bottomTrailing).ignoresSafeArea())
            .navigationTitle("本地影音库")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("完成") { dismiss() }
                }
            }
        }
        .sheet(isPresented: $showMediaFolderPicker) {
            DocumentPickerSheet(contentTypes: [.folder]) { url in
                appState.addMediaRoot(url: url)
            }
        }
    }
}

// MARK: - Sheet 3: 扩展与插件

private struct ExtensionsSheet: View {
    @EnvironmentObject private var appState: AppState
    @Environment(\.dismiss) private var dismiss
    let palette: JYPalette

    @State private var showHtmlPicker = false
    @State private var newExtTitle = ""
    @State private var newExtUrl = "https://"
    @State private var newExtOpenMode = "embed"

    var body: some View {
        let userExtensions = appState.prefs.portalConfig.widgets
            .filter { $0.type == "link" || $0.type == "plugin" }
            .sorted { $0.order < $1.order }

        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    HStack(spacing: 8) {
                        Button {
                            JYHaptics.tick()
                            showHtmlPicker = true
                        } label: {
                            Text("导入插件包 (.json / .html)")
                                .font(.system(size: 13, weight: .semibold))
                                .padding(.horizontal, 14)
                                .padding(.vertical, 9)
                                .background(Capsule().fill(palette.accent.opacity(0.16)))
                                .foregroundColor(palette.accentBright)
                        }
                        .buttonStyle(.plain)

                        if appState.prefs.customSiteConfigured {
                            Button("清除旧站点") { appState.clearCustomSite() }
                                .font(.system(size: 12.5, weight: .semibold))
                                .foregroundColor(palette.danger)
                        }
                    }

                    if !userExtensions.isEmpty {
                        Text("已安装（\(userExtensions.count) 项）")
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundColor(palette.textSecondary)
                        ForEach(userExtensions) { item in
                            HStack(spacing: 10) {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(item.title)
                                        .font(.system(size: 14, weight: .semibold))
                                        .foregroundColor(palette.textPrimary)
                                    Text(item.type == "plugin" ? "本地离线插件" : (item.url ?? item.subtitle))
                                        .font(.system(size: 11.5))
                                        .foregroundColor(palette.textSecondary)
                                        .lineLimit(1)
                                }
                                Spacer()
                                Button {
                                    appState.uninstallPlugin(pluginId: item.pluginId ?? item.id)
                                } label: {
                                    Text("卸载")
                                        .font(.system(size: 12.5, weight: .medium))
                                        .foregroundColor(palette.danger)
                                }
                                .buttonStyle(.plain)
                            }
                            .padding(12)
                            .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(palette.cardBg))
                        }
                    }

                    Divider().opacity(0.2)

                    Text("添加常用网页应用")
                        .font(.system(size: 13.5, weight: .semibold))
                        .foregroundColor(palette.textPrimary)

                    TextField("扩展名称（如 网易云 / Jellyfin）", text: $newExtTitle)
                        .textFieldStyle(.roundedBorder)
                        .font(.system(size: 13.5))
                    TextField("网址（https:// 或 http://）", text: $newExtUrl)
                        .textFieldStyle(.roundedBorder)
                        .font(.system(size: 13.5))
                        .keyboardType(.URL)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()

                    HStack(spacing: 8) {
                        ForEach([("embed", "座舱内嵌"), ("tab", "独立标签页")], id: \.0) { modeVal, label in
                            let sel = newExtOpenMode == modeVal
                            Button {
                                JYHaptics.tick()
                                newExtOpenMode = modeVal
                            } label: {
                                Text(label)
                                    .font(.system(size: 12.5, weight: .semibold))
                                    .frame(maxWidth: .infinity)
                                    .padding(.vertical, 9)
                                    .background(Capsule().fill(sel ? palette.accent : palette.cardSubtle))
                                    .foregroundColor(sel ? .white : palette.textSecondary)
                            }
                            .buttonStyle(.plain)
                        }
                    }

                    Button {
                        let t = newExtTitle.trimmingCharacters(in: .whitespacesAndNewlines)
                        let u = newExtUrl.trimmingCharacters(in: .whitespacesAndNewlines)
                        guard !t.isEmpty, u.lowercased().hasPrefix("http://") || u.lowercased().hasPrefix("https://") else {
                            appState.showToast("请输入有效的名称和网址")
                            return
                        }
                        JYHaptics.confirm()
                        var next = appState.prefs
                        let nextOrder = (next.portalConfig.widgets.map(\.order).max() ?? -1) + 1
                        let item = PortalWidget(
                            id: "ext_\(UUID().uuidString.replacingOccurrences(of: "-", with: "").prefix(8))",
                            type: "link",
                            title: t,
                            subtitle: u.replacingOccurrences(of: "https://", with: "").replacingOccurrences(of: "http://", with: ""),
                            url: u,
                            color: "#7d4cf6",
                            enabled: true,
                            order: nextOrder,
                            openMode: newExtOpenMode,
                            pluginId: nil,
                            icon: "globe"
                        )
                        next.portalConfig.widgets.append(item)
                        appState.updatePrefs(next)
                        newExtTitle = ""
                        newExtUrl = "https://"
                        appState.showToast("已添加到座舱：\(t)")
                    } label: {
                        Text("添加到车机座舱")
                            .font(.system(size: 14.5, weight: .semibold))
                            .foregroundColor(.white)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 12)
                            .background(Capsule().fill(JYPalette.brandGradient))
                    }
                    .buttonStyle(.plain)
                }
                .padding(18)
            }
            .background(LinearGradient(colors: [palette.bgTop, palette.bgBottom], startPoint: .topLeading, endPoint: .bottomTrailing).ignoresSafeArea())
            .navigationTitle("扩展与插件")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("完成") { dismiss() }
                }
            }
        }
        .sheet(isPresented: $showHtmlPicker) {
            DocumentPickerSheet(contentTypes: [.json, .html]) { url in
                appState.importCustomHtml(from: url)
            }
        }
    }
}

private struct WallpaperThumbView: View {
    let item: WallpaperItem
    let fileURL: URL?
    let selected: Bool
    let palette: JYPalette
    let onSelect: () -> Void
    let onRemove: () -> Void

    var body: some View {
        ZStack {
            if let fileURL, let ui = UIImage(contentsOfFile: fileURL.path) {
                Image(uiImage: ui)
                    .resizable()
                    .scaledToFill()
                    .frame(width: 96, height: 62)
                    .clipped()
            } else {
                Rectangle()
                    .fill(palette.cardSubtle)
                    .frame(width: 96, height: 62)
                    .overlay(Text("壁纸").font(.system(size: 10)).foregroundColor(palette.textSecondary))
            }

            if item.mediaType == "video" || item.mediaType == "gif" {
                VStack {
                    HStack {
                        Text(item.mediaType == "video" ? "视频" : "GIF")
                            .font(.system(size: 9, weight: .bold))
                            .foregroundColor(.white)
                            .padding(.horizontal, 5)
                            .padding(.vertical, 1.5)
                            .background(Capsule().fill(palette.accent.opacity(0.92)))
                        Spacer()
                    }
                    Spacer()
                }
                .padding(4)
            }

            VStack {
                HStack {
                    Spacer()
                    Button(action: onRemove) {
                        Image(systemName: "xmark")
                            .font(.system(size: 9, weight: .bold))
                            .foregroundColor(.white)
                            .frame(width: 20, height: 20)
                            .background(Circle().fill(Color.black.opacity(0.65)))
                    }
                    .buttonStyle(.plain)
                }
                Spacer()
                if selected {
                    HStack {
                        Text("使用中")
                            .font(.system(size: 9, weight: .bold))
                            .foregroundColor(.white)
                            .padding(.horizontal, 5)
                            .padding(.vertical, 1.5)
                            .background(Capsule().fill(Color.black.opacity(0.72)))
                        Spacer()
                    }
                }
            }
            .padding(4)
        }
        .frame(width: 96, height: 62)
        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 14, style: .continuous)
                .strokeBorder(selected ? palette.accentBright : palette.border, lineWidth: selected ? 2.2 : 1)
        )
        .onTapGesture(perform: onSelect)
    }
}
