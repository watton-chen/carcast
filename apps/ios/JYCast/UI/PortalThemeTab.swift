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

    public init(palette: JYPalette) {
        self.palette = palette
    }

    public var body: some View {
        let cfg = appState.prefs.portalConfig
        ScrollView(showsIndicators: false) {
            VStack(alignment: .leading, spacing: 14) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("车机座舱与媒体")
                        .font(.system(size: 26, weight: .bold))
                        .foregroundColor(palette.textPrimary)
                    Text("主题、双层壁纸与本地影音实时同步车机")
                        .font(.system(size: 12))
                        .foregroundColor(palette.textSecondary)
                }

                // 1. 座舱四套主题联动卡片
                JYCard(palette: palette) {
                    VStack(alignment: .leading, spacing: 12) {
                        Text("座舱外观主题（与车机实时同步）")
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundColor(palette.textPrimary)

                        themeRow(items: [
                            ("frost", "雾影琉璃 · 毛玻璃", "frost"),
                            ("light", "冰透凝霜", "light")
                        ])
                        themeRow(items: [
                            ("dark", "曜夜光场", "dark"),
                            ("amoled", "纯黑 LTPO", "amoled"),
                            ("system", "跟随系统", systemScheme == .dark ? "dark" : "light")
                        ])

                        JYSwitchRow(
                            title: "主屏显示大号时钟",
                            subtitle: "左栏极简大号时钟",
                            tip: "在车机座舱主屏左侧控制栏展示大号细体时钟与日期信息，关闭后腾出更多快捷组件空间。",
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
                                Text("导入自定义 HTML")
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
                                    Text("清除站点")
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

                // 2. 自定义壁纸（照片 / 视频 / GIF）+ 息屏相框一键遥控
                JYCard(palette: palette) {
                    VStack(alignment: .leading, spacing: 12) {
                        Text("自定义壁纸与息屏相框（支持视频 / GIF）")
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundColor(palette.textPrimary)
                        Text("支持从 iPhone 相册多选照片、MP4/MOV 视频壁纸与 GIF 动态壁纸（最多 30 个），息屏相框保持独立经典毛玻璃风格")
                            .font(.system(size: 11.5))
                            .foregroundColor(palette.textSecondary)

                        Text("可叠加交互特效层（独立叠在照片 / 视频 / 光场壁纸之上）")
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundColor(palette.textPrimary)
                        overlayRow([("none", "关闭叠加"), ("weather", "雨雾擦玻璃"), ("music", "RGB 音乐灯")])
                        overlayRow([("fluid", "流体丝绸"), ("car", "极越 3D 车模"), ("html", "HTML 活壁纸")])

                        HStack(spacing: 8) {
                            Button {
                                showInteractiveHtmlPicker = true
                            } label: {
                                Text(appState.prefs.interactiveHtmlConfigured ? "替换 HTML" : "导入 HTML 活壁纸")
                                    .font(.system(size: 12, weight: .semibold))
                                    .padding(.horizontal, 12)
                                    .padding(.vertical, 8)
                                    .background(Capsule().fill(palette.cardSubtle))
                                    .foregroundColor(palette.textPrimary)
                            }
                            Button {
                                showCarGlbPicker = true
                            } label: {
                                Text(appState.prefs.customCarModelConfigured ? "替换极越 GLB" : "导入 3D 车模 (.glb)")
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
                                        Text("清除 GLB 车模")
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
                            Text("已托管自定义 3D 车模：\(appState.prefs.customCarModelName)")
                                .font(.system(size: 11.5))
                                .foregroundColor(palette.textSecondary)
                        }

                        Text("经典光场壁纸")
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundColor(palette.textPrimary)
                        presetRow([("none", "默认光场"), ("nebula", "极越星云"), ("aurora", "极地极光")])
                        presetRow([("sunset", "落日熔金"), ("ocean", "深海静谧"), ("ltpo_stars", "纯黑星点")])

                        if !appState.prefs.wallpaperAlbum.isEmpty {
                            HStack {
                                Text("我的壁纸图集（\(appState.prefs.wallpaperAlbum.count) / 30）")
                                    .font(.system(size: 12.5, weight: .semibold))
                                    .foregroundColor(palette.textPrimary)
                                Spacer()
                                Text("点击启用 · 右上删除")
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
                                .background(Capsule().fill(LinearGradient(colors: [Color(red: 0.22, green: 0.74, blue: 0.97), Color(red: 0.31, green: 0.27, blue: 0.90)], startPoint: .leading, endPoint: .trailing)))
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

                        // 背景压暗蒙层
                        HStack(spacing: 6) {
                            ForEach([(30, "清透 30%"), (45, "适中 45%"), (65, "深邃 65%")], id: \.0) { dimVal, label in
                                let sel = (dimVal == 30 && cfg.wallpaperDim <= 35)
                                    || (dimVal == 45 && cfg.wallpaperDim > 35 && cfg.wallpaperDim < 58)
                                    || (dimVal == 65 && cfg.wallpaperDim >= 58)
                                Button {
                                    var next = appState.prefs
                                    next.portalConfig.wallpaperDim = dimVal
                                    appState.updatePrefs(next)
                                } label: {
                                    Text(label)
                                        .font(.system(size: 12, weight: .semibold))
                                        .frame(maxWidth: .infinity)
                                        .padding(.vertical, 8)
                                        .background(Capsule().fill(sel ? palette.accent : palette.cardSubtle))
                                        .foregroundColor(sel ? activePillTextColor : palette.textSecondary)
                                }
                                .buttonStyle(.plain)
                            }
                        }

                        JYSwitchRow(
                            title: "LTPO OLED 防烧屏保护",
                            subtitle: "像素微移 + 峰值柔亮",
                            tip: "每分钟对静态时钟与相框元素执行离散 ±6px 像素微移并柔和控制峰值亮度，保护车机 OLED 屏幕不残影。",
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

                        Divider().opacity(0.25)

                        Text("车机「息屏相框」一键遥控")
                            .font(.system(size: 13.5, weight: .semibold))
                            .foregroundColor(palette.textPrimary)
                        HStack(spacing: 8) {
                            Button {
                                appState.sendPhotoFrameCommand("enter")
                            } label: {
                                Text("开启息屏相框")
                                    .font(.system(size: 12.5, weight: .semibold))
                                    .foregroundColor(.white)
                                    .padding(.horizontal, 14)
                                    .padding(.vertical, 9)
                                    .background(Capsule().fill(LinearGradient(colors: [Color(red: 0.22, green: 0.74, blue: 0.97), Color(red: 0.31, green: 0.27, blue: 0.90)], startPoint: .leading, endPoint: .trailing)))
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
                                Text("退出相框")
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

                // 3. 本地影音媒体库（收敛至座舱页，对齐 Android v1.14+ 3-Tab 架构）
                JYCard(palette: palette) {
                    VStack(alignment: .leading, spacing: 12) {
                        HStack {
                            VStack(alignment: .leading, spacing: 2) {
                                Text("本地影音媒体库（\(appState.prefs.mediaRoots.count)）")
                                    .font(.system(size: 15, weight: .semibold))
                                    .foregroundColor(palette.textPrimary)
                                Text("车机 60fps 硬件直放 · 支持进度拖拽")
                                    .font(.system(size: 11.5))
                                    .foregroundColor(palette.textSecondary)
                                    .lineLimit(1)
                            }
                            Spacer()
                        }
                        .contentShape(Rectangle())
                        .onLongPressGesture(minimumDuration: 0.42) {
                            JYHaptics.heavy()
                            appState.showTip(
                                title: "本地影音媒体库",
                                body: "授权 iPhone「文件」App 中的电影或无损音乐文件夹（MP4 / MOV / MKV / FLAC / MP3），车机大屏可直接通过 HTTP 206 字节范围流 60fps 原画直放与任意拖动进度。"
                            )
                        }

                        if appState.prefs.mediaRoots.isEmpty {
                            Text("暂未授权文件夹，点击下方添加「我的 iPhone」中的影视或音乐目录")
                                .font(.system(size: 12))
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
                                Text("添加本地电影 / 音乐文件夹")
                                    .font(.system(size: 13.5, weight: .semibold))
                            }
                            .foregroundColor(.white)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 10)
                            .background(Capsule().fill(LinearGradient(colors: [Color(red: 0.22, green: 0.74, blue: 0.97), Color(red: 0.31, green: 0.27, blue: 0.90)], startPoint: .leading, endPoint: .trailing)))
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
            DocumentPickerSheet(contentTypes: [.html]) { url in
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

    private var activePillTextColor: Color {
        (palette.isDark && appState.prefs.appTheme == "frost") ? Color(red: 0.06, green: 0.09, blue: 0.16) : .white
    }

    private func themeRow(items: [(String, String, String)]) -> some View {
        HStack(spacing: 6) {
            ForEach(items, id: \.0) { key, label, portalTheme in
                let sel = appState.prefs.appTheme == key
                Button {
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
                        .foregroundColor(sel ? activePillTextColor : palette.textSecondary)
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
                    var next = appState.prefs
                    next.portalConfig.interactiveOverlay = id
                    appState.updatePrefs(next)
                } label: {
                    Text(label)
                        .font(.system(size: 12, weight: .semibold))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 8)
                        .background(Capsule().fill(sel ? palette.accent : palette.cardSubtle))
                        .foregroundColor(sel ? activePillTextColor : palette.textPrimary)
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
                    var next = appState.prefs
                    next.portalConfig.wallpaper = id
                    appState.updatePrefs(next)
                } label: {
                    Text(label)
                        .font(.system(size: 12, weight: .semibold))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 8)
                        .background(Capsule().fill(sel ? palette.accent : palette.cardSubtle))
                        .foregroundColor(sel ? activePillTextColor : palette.textPrimary)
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
                            .background(Capsule().fill(Color(red: 0.055, green: 0.647, blue: 0.914).opacity(0.92)))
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
                .strokeBorder(selected ? Color(red: 0.22, green: 0.74, blue: 0.97) : palette.border, lineWidth: selected ? 2.2 : 1)
        )
        .onTapGesture(perform: onSelect)
    }
}
