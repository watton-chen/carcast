import SwiftUI
import UniformTypeIdentifiers

public struct PortalThemeTab: View {
    @EnvironmentObject private var appState: AppState
    @Environment(\.colorScheme) private var systemScheme
    public let palette: JYPalette

    @State private var showWallpaperPicker = false
    @State private var showHtmlPicker = false
    @State private var showInteractiveHtmlPicker = false
    @State private var showCarGlbPicker = false
    @State private var showMediaFolderPicker = false
    @State private var newExtTitle = ""
    @State private var newExtUrl = "https://"
    @State private var newExtOpenMode = "embed"

    public init(palette: JYPalette) {
        self.palette = palette
    }

    public var body: some View {
        let cfg = appState.prefs.portalConfig
        ScrollView(showsIndicators: false) {
            VStack(alignment: .leading, spacing: 14) {
                Text("座舱")
                    .font(.system(size: 27, weight: .bold))
                    .foregroundColor(palette.textPrimary)

                // 1. 座舱外观主题
                JYCard(palette: palette) {
                    VStack(alignment: .leading, spacing: 12) {
                        Text("外观主题")
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundColor(palette.textPrimary)

                        themeRow(items: [
                            ("frost", "雾影琉璃", "frost"),
                            ("light", "冰透凝霜", "light")
                        ])
                        themeRow(items: [
                            ("dark", "曜夜光场", "dark"),
                            ("amoled", "纯黑省电", "amoled"),
                            ("system", "跟随系统", systemScheme == .dark ? "dark" : "light")
                        ])

                        JYSwitchRow(
                            title: "主屏大号时钟",
                            subtitle: "显示车机左侧时钟",
                            tip: "在车机座舱主屏左侧展示大号时钟与日期，关闭后腾出更多空间。",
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

                        HStack(spacing: 10) {
                            Button {
                                showHtmlPicker = true
                            } label: {
                                Text("导入自定义页面")
                                    .font(.system(size: 13, weight: .semibold))
                                    .padding(.horizontal, 14)
                                    .padding(.vertical, 8)
                                    .background(Capsule().fill(palette.cardSubtle))
                                    .foregroundColor(palette.textPrimary)
                            }
                            if appState.prefs.customSiteConfigured {
                                Button {
                                    appState.clearCustomSite()
                                } label: {
                                    Text("清除页面")
                                        .font(.system(size: 13, weight: .semibold))
                                        .padding(.horizontal, 14)
                                        .padding(.vertical, 8)
                                        .background(Capsule().fill(palette.danger.opacity(0.15)))
                                        .foregroundColor(palette.danger)
                                }
                            }
                        }
                    }
                    .padding(16)
                }

                // 2. 壁纸、交互特效与息屏相框
                JYCard(palette: palette) {
                    VStack(alignment: .leading, spacing: 12) {
                        Text("壁纸与息屏相框")
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundColor(palette.textPrimary)

                        Text("叠加交互特效")
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundColor(palette.textSecondary)
                        overlayRow([("none", "关闭"), ("weather", "雨雾擦玻璃"), ("music", "RGB 音乐灯")])
                        overlayRow([("fluid", "流体丝绸"), ("car", "极越 3D 车模"), ("html", "HTML 活壁纸")])

                        HStack(spacing: 8) {
                            Button {
                                showInteractiveHtmlPicker = true
                            } label: {
                                Text(appState.prefs.interactiveHtmlConfigured ? "替换 HTML" : "导入 HTML 壁纸")
                                    .font(.system(size: 12, weight: .semibold))
                                    .padding(.horizontal, 12)
                                    .padding(.vertical, 8)
                                    .background(Capsule().fill(palette.cardSubtle))
                                    .foregroundColor(palette.textPrimary)
                            }
                            Button {
                                showCarGlbPicker = true
                            } label: {
                                Text(appState.prefs.customCarModelConfigured ? "替换 3D 车模" : "导入 3D 车模")
                                    .font(.system(size: 12, weight: .semibold))
                                    .padding(.horizontal, 12)
                                    .padding(.vertical, 8)
                                    .background(Capsule().fill(palette.cardSubtle))
                                    .foregroundColor(palette.textPrimary)
                            }
                        }
                        if appState.prefs.interactiveHtmlConfigured || appState.prefs.customCarModelConfigured {
                            HStack(spacing: 8) {
                                if appState.prefs.interactiveHtmlConfigured {
                                    Button {
                                        appState.clearInteractiveHtml()
                                    } label: {
                                        Text("清除 HTML")
                                            .font(.system(size: 11.5, weight: .semibold))
                                            .padding(.horizontal, 12)
                                            .padding(.vertical, 7)
                                            .background(Capsule().fill(palette.danger.opacity(0.15)))
                                            .foregroundColor(palette.danger)
                                    }
                                }
                                if appState.prefs.customCarModelConfigured {
                                    Button {
                                        appState.clearCustomCarModel()
                                    } label: {
                                        Text("恢复内置车模")
                                            .font(.system(size: 11.5, weight: .semibold))
                                            .padding(.horizontal, 12)
                                            .padding(.vertical, 7)
                                            .background(Capsule().fill(palette.danger.opacity(0.15)))
                                            .foregroundColor(palette.danger)
                                    }
                                }
                            }
                        }
                        if appState.prefs.customCarModelConfigured && !appState.prefs.customCarModelName.isEmpty {
                            Text("当前车模：\(appState.prefs.customCarModelName)")
                                .font(.system(size: 11.5))
                                .foregroundColor(palette.textSecondary)
                        }

                        Text("经典光场")
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundColor(palette.textSecondary)
                        presetRow([("none", "默认光场"), ("nebula", "极越星云"), ("aurora", "极地极光")])
                        presetRow([("sunset", "落日熔金"), ("ocean", "深海静谧"), ("xray_07", "透视极越 07")])
                        presetRow([("ltpo_stars", "纯黑星点")])

                        if !appState.prefs.wallpaperAlbum.isEmpty {
                            HStack {
                                Text("我的相册（\(appState.prefs.wallpaperAlbum.count) / 30）")
                                    .font(.system(size: 12.5, weight: .semibold))
                                    .foregroundColor(palette.textPrimary)
                                Spacer()
                                Text("点击启用")
                                    .font(.system(size: 11))
                                    .foregroundColor(palette.textSecondary)
                            }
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
                                    Text(appState.prefs.wallpaperAlbum.isEmpty ? "添加照片 / 视频壁纸" : "添加壁纸（\(appState.prefs.wallpaperAlbum.count)/30）")
                                        .font(.system(size: 13, weight: .semibold))
                                }
                                .foregroundColor(.white)
                                .padding(.horizontal, 16)
                                .padding(.vertical, 10)
                                .background(Capsule().fill(JYPalette.brandGradient))
                            }
                            .disabled(appState.isImportingWallpapers)

                            if !appState.prefs.wallpaperAlbum.isEmpty {
                                Button {
                                    appState.clearWallpapers()
                                } label: {
                                    Text("清空")
                                        .font(.system(size: 13, weight: .semibold))
                                        .foregroundColor(palette.danger)
                                        .padding(.horizontal, 14)
                                        .padding(.vertical, 10)
                                        .background(Capsule().fill(palette.danger.opacity(0.14)))
                                }
                            }
                        }

                        HStack(spacing: 6) {
                            ForEach([(30, "清透 30%"), (45, "适中 45%"), (65, "深邃 65%")], id: \.0) { dimVal, label in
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
                                        .font(.system(size: 12, weight: .semibold))
                                        .frame(maxWidth: .infinity)
                                        .padding(.vertical, 8)
                                        .background(Capsule().fill(sel ? palette.accent : palette.cardSubtle))
                                        .foregroundColor(sel ? .white : palette.textSecondary)
                                }
                                .buttonStyle(.plain)
                            }
                        }

                        JYSwitchRow(
                            title: "防烧屏保护",
                            subtitle: "画面定期轻微位移",
                            tip: "每分钟对静态时钟和相框文字轻微位移，保护车机屏幕避免残影。",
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

                        Divider().opacity(0.22)

                        Text("息屏相框遥控")
                            .font(.system(size: 13.5, weight: .semibold))
                            .foregroundColor(palette.textPrimary)
                        HStack(spacing: 8) {
                            Button {
                                appState.sendPhotoFrameCommand("enter")
                            } label: {
                                Text("开启相框")
                                    .font(.system(size: 12.5, weight: .semibold))
                                    .foregroundColor(.white)
                                    .padding(.horizontal, 14)
                                    .padding(.vertical, 9)
                                    .background(Capsule().fill(JYPalette.brandGradient))
                            }
                            Button {
                                appState.sendPhotoFrameCommand("next")
                            } label: {
                                Text("下一张")
                                    .font(.system(size: 12.5, weight: .semibold))
                                    .foregroundColor(palette.textPrimary)
                                    .padding(.horizontal, 14)
                                    .padding(.vertical, 9)
                                    .background(Capsule().fill(palette.cardSubtle))
                            }
                            Button {
                                appState.sendPhotoFrameCommand("exit")
                            } label: {
                                Text("退出")
                                    .font(.system(size: 12.5, weight: .semibold))
                                    .foregroundColor(palette.textPrimary)
                                    .padding(.horizontal, 14)
                                    .padding(.vertical, 9)
                                    .background(Capsule().fill(palette.cardSubtle))
                            }
                        }
                    }
                    .padding(16)
                }

                // 3. 本地影音库
                JYCard(palette: palette) {
                    VStack(alignment: .leading, spacing: 12) {
                        HStack {
                            VStack(alignment: .leading, spacing: 2) {
                                Text("本地影音库（\(appState.prefs.mediaRoots.count)）")
                                    .font(.system(size: 15, weight: .semibold))
                                    .foregroundColor(palette.textPrimary)
                                Text("车机原画直放 · 支持拖动进度")
                                    .font(.system(size: 12))
                                    .foregroundColor(palette.textSecondary)
                                    .lineLimit(1)
                            }
                            Spacer()
                        }
                        .contentShape(Rectangle())
                        .onLongPressGesture(minimumDuration: 0.42) {
                            JYHaptics.heavy()
                            appState.showTip(
                                title: "本地影音库",
                                body: "添加手机「文件」里的电影或音乐文件夹，车机大屏可直接原画播放并自由拖动进度。"
                            )
                        }

                        if appState.prefs.mediaRoots.isEmpty {
                            Text("暂未添加文件夹，点击下方选择手机里的电影或音乐目录")
                                .font(.system(size: 12.5))
                                .foregroundColor(palette.textSecondary)
                                .padding(12)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(palette.cardSubtle))
                        } else {
                            ForEach(appState.prefs.mediaRoots) { root in
                                HStack(spacing: 10) {
                                    Image(systemName: "folder.fill")
                                        .foregroundColor(palette.emerald)
                                        .frame(width: 32, height: 32)
                                        .background(RoundedRectangle(cornerRadius: 9, style: .continuous).fill(palette.emerald.opacity(0.15)))
                                    Text(root.name)
                                        .font(.system(size: 14, weight: .semibold))
                                        .foregroundColor(palette.textPrimary)
                                        .lineLimit(1)
                                    Spacer()
                                    Button {
                                        appState.removeMediaRoot(id: root.id)
                                    } label: {
                                        Image(systemName: "trash")
                                            .foregroundColor(palette.danger)
                                    }
                                    .buttonStyle(.plain)
                                }
                                .padding(10)
                                .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(palette.cardSubtle))
                            }
                        }

                        Button {
                            JYHaptics.tick()
                            showMediaFolderPicker = true
                        } label: {
                            HStack(spacing: 6) {
                                Image(systemName: "plus.circle.fill")
                                Text("添加本地影音文件夹")
                                    .font(.system(size: 13.5, weight: .semibold))
                            }
                            .foregroundColor(.white)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 10)
                            .background(Capsule().fill(JYPalette.brandGradient))
                        }
                        .buttonStyle(.plain)
                    }
                    .padding(16)
                }

                // 4. 扩展与插件（按需安装，零预装第三方站点）
                JYCard(palette: palette) {
                    let userExtensions = cfg.widgets
                        .filter { $0.type == "link" || $0.type == "plugin" }
                        .sorted { $0.order < $1.order }
                    VStack(alignment: .leading, spacing: 12) {
                        HStack {
                            VStack(alignment: .leading, spacing: 2) {
                                Text("扩展与插件（\(userExtensions.count)）")
                                    .font(.system(size: 15, weight: .semibold))
                                    .foregroundColor(palette.textPrimary)
                                Text("按需添加常用网址或导入 .json / .html 插件")
                                    .font(.system(size: 12))
                                    .foregroundColor(palette.textSecondary)
                                    .lineLimit(1)
                            }
                            Spacer()
                            Button {
                                JYHaptics.tick()
                                showHtmlPicker = true
                            } label: {
                                Text("导入插件")
                                    .font(.system(size: 12, weight: .semibold))
                                    .padding(.horizontal, 12)
                                    .padding(.vertical, 6)
                                    .background(Capsule().fill(palette.accent.opacity(0.15)))
                                    .foregroundColor(palette.accentBright)
                            }
                            .buttonStyle(.plain)
                        }

                        if !userExtensions.isEmpty {
                            ForEach(userExtensions) { item in
                                HStack(spacing: 10) {
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(item.title)
                                            .font(.system(size: 13.5, weight: .semibold))
                                            .foregroundColor(palette.textPrimary)
                                            .lineLimit(1)
                                        Text(item.type == "plugin" ? "本地离线插件" : (item.url ?? item.subtitle))
                                            .font(.system(size: 11.5))
                                            .foregroundColor(palette.textSecondary)
                                            .lineLimit(1)
                                    }
                                    Spacer()
                                    Button {
                                        appState.uninstallPlugin(pluginId: item.pluginId ?? item.id)
                                    } label: {
                                        Image(systemName: "trash")
                                            .foregroundColor(palette.danger)
                                    }
                                    .buttonStyle(.plain)
                                }
                                .padding(10)
                                .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(palette.cardSubtle))
                            }
                        }

                        TextField("扩展名称（如 Jellyfin / 网易云）", text: $newExtTitle)
                            .textFieldStyle(.roundedBorder)
                            .font(.system(size: 13))
                        TextField("网址（https:// 或 http://）", text: $newExtUrl)
                            .textFieldStyle(.roundedBorder)
                            .font(.system(size: 13))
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
                                        .font(.system(size: 12, weight: .semibold))
                                        .frame(maxWidth: .infinity)
                                        .padding(.vertical, 8)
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
                                color: "#6b21d9",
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
                            appState.showToast("已安装扩展：\(t)")
                        } label: {
                            HStack(spacing: 6) {
                                Image(systemName: "plus.circle.fill")
                                Text("安装到车机座舱")
                                    .font(.system(size: 13.5, weight: .semibold))
                            }
                            .foregroundColor(.white)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 10)
                            .background(Capsule().fill(JYPalette.brandGradient))
                        }
                        .buttonStyle(.plain)
                    }
                    .padding(16)
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 10)
            .padding(.bottom, 18)
        }
        .sheet(isPresented: $showWallpaperPicker) {
            WallpaperMediaPicker(maxCount: 30) { urls in
                appState.importWallpapers(from: urls)
            }
        }
        .sheet(isPresented: $showHtmlPicker) {
            DocumentPickerSheet(contentTypes: [.json, .html]) { url in
                appState.importCustomHtml(from: url)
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
        .sheet(isPresented: $showMediaFolderPicker) {
            DocumentPickerSheet(contentTypes: [.folder]) { url in
                appState.addMediaRoot(url: url)
            }
        }
    }

    private func themeRow(items: [(String, String, String)]) -> some View {
        HStack(spacing: 6) {
            ForEach(items, id: \.0) { key, label, portalTheme in
                let sel = appState.prefs.appTheme == key
                Button {
                    JYHaptics.tick()
                    var next = appState.prefs
                    next.appTheme = key
                    next.portalConfig.theme = portalTheme
                    appState.updatePrefs(next)
                } label: {
                    Text(label)
                        .font(.system(size: 12.5, weight: .semibold))
                        .lineLimit(1)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 9)
                        .background(Capsule().fill(sel ? palette.accent : palette.cardSubtle))
                        .foregroundColor(sel ? .white : palette.textSecondary)
                }
                .buttonStyle(.plain)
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
                        .font(.system(size: 12, weight: .semibold))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 8)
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
                        .font(.system(size: 12, weight: .semibold))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 8)
                        .background(Capsule().fill(sel ? palette.accent : palette.cardSubtle))
                        .foregroundColor(sel ? .white : palette.textPrimary)
                }
                .buttonStyle(.plain)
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
