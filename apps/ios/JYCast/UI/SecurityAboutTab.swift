import SwiftUI

public struct SecurityAboutTab: View {
    @EnvironmentObject private var appState: AppState
    public let palette: JYPalette
    public let onShowTutorial: () -> Void
    public let onReplayOnboarding: () -> Void

    @State private var showAdvancedSheet: Bool = false
    @State private var isCheckingUpdate: Bool = false
    @State private var latestReleaseInfo: (version: String, notes: String, url: String)? = nil
    @State private var showUpdateSheet: Bool = false

    public init(
        palette: JYPalette,
        onShowTutorial: @escaping () -> Void,
        onReplayOnboarding: @escaping () -> Void = {}
    ) {
        self.palette = palette
        self.onShowTutorial = onShowTutorial
        self.onReplayOnboarding = onReplayOnboarding
    }

    public var body: some View {
        ScrollView(showsIndicators: false) {
            VStack(alignment: .leading, spacing: 14) {
                Text("设置")
                    .font(JYBrandAssets.jiduFont(size: 27, weight: .bold))
                    .foregroundColor(palette.textPrimary)

                // 1. 连接与安全
                sectionLabel("连接与安全")
                JYCard(palette: palette) {
                    VStack(alignment: .leading, spacing: 14) {
                        JYSwitchRow(
                            title: "访问安全码",
                            subtitle: "防止公共网络下他人误连",
                            tip: "开启后，车机连接前需输入 6 位安全码，或使用复制的直连链接自动验证。",
                            palette: palette,
                            isOn: Binding(
                                get: { appState.prefs.pinEnabled },
                                set: { v in
                                    var next = appState.prefs
                                    next.pinEnabled = v
                                    appState.updatePrefs(next)
                                }
                            ),
                            onShowTip: { appState.showTip(title: $0, body: $1) }
                        )

                        if appState.prefs.pinEnabled {
                            HStack {
                                Text(appState.prefs.accessPin)
                                    .font(.system(size: 22, weight: .bold, design: .monospaced))
                                    .kerning(4)
                                    .foregroundColor(palette.accentBright)
                                Spacer()
                                Button("复制") {
                                    appState.copyToClipboard(appState.prefs.accessPin, tip: "已复制安全码")
                                }
                                .font(.system(size: 12.5, weight: .semibold))
                                .padding(.horizontal, 12)
                                .padding(.vertical, 7)
                                .background(Capsule().fill(palette.cardSubtle))
                                Button("换码") {
                                    JYHaptics.confirm()
                                    var next = appState.prefs
                                    next.accessPin = SecurityGuard.generatePin(digits: 6)
                                    appState.updatePrefs(next)
                                    appState.showToast("已更换安全码")
                                }
                                .font(.system(size: 12.5, weight: .semibold))
                                .padding(.horizontal, 12)
                                .padding(.vertical, 7)
                                .background(Capsule().fill(palette.cardSubtle))
                            }
                        }

                        Divider().opacity(0.20).padding(.leading, 50)
                        actionRow(
                            icon: "arrow.down.circle",
                            color: palette.emerald,
                            title: isCheckingUpdate ? "正在检查更新..." : "检查新版本",
                            subtitle: "当前 v\(AppMeta.versionName) · 查询 GitHub 最新发布"
                        ) {
                            checkForUpdate()
                        }
                        Divider().opacity(0.20)

                        JYSwitchRow(
                            title: "投屏时保持常亮",
                            subtitle: "避免手机锁屏中断连接",
                            tip: "仅在前台互联活跃时生效，退出后自动恢复正常锁屏。",
                            palette: palette,
                            isOn: Binding(
                                get: { appState.prefs.keepScreenOn },
                                set: { v in
                                    var next = appState.prefs
                                    next.keepScreenOn = v
                                    appState.updatePrefs(next)
                                }
                            ),
                            onShowTip: { appState.showTip(title: $0, body: $1) }
                        )
                    }
                    .padding(16)
                }

                // 2. 高级与排查
                sectionLabel("能力与排查")
                JYCard(palette: palette) {
                    actionRow(icon: "wrench.and.screwdriver", color: palette.accentBright, title: "画面异常兜底", subtitle: "老款车机黑屏时的兼容模式地址") {
                        showAdvancedSheet = true
                    }
                }

                // 3. 帮助与关于
                sectionLabel("帮助与关于")
                JYCard(palette: palette) {
                    VStack(alignment: .leading, spacing: 0) {
                        actionRow(icon: "questionmark.circle", color: palette.cyan, title: "帮助中心", subtitle: "场景速查与故障一键自救") {
                            onShowTutorial()
                        }
                        Divider().opacity(0.20).padding(.leading, 50)
                        actionRow(
                            icon: "arrow.down.circle",
                            color: palette.emerald,
                            title: isCheckingUpdate ? "正在检查更新..." : "检查新版本",
                            subtitle: "当前 v\(AppMeta.versionName) · 查询 GitHub 最新发布"
                        ) {
                            checkForUpdate()
                        }
                        Divider().opacity(0.20).padding(.leading, 50)
                        actionRow(icon: "sparkles", color: palette.accentBright, title: "重温新手引导", subtitle: "重新体验 4 步快速配置") {
                            onReplayOnboarding()
                        }
                        Divider().opacity(0.20).padding(.leading, 50)
                        actionRow(
                            icon: "arrow.down.circle",
                            color: palette.emerald,
                            title: isCheckingUpdate ? "正在检查更新..." : "检查新版本",
                            subtitle: "当前 v\(AppMeta.versionName) · 查询 GitHub 最新发布"
                        ) {
                            checkForUpdate()
                        }
                        Divider().opacity(0.20)
                        VStack(alignment: .leading, spacing: 8) {
                            HStack(spacing: 10) {
                                JYBrandLiquidGlassBadge(size: 32)
                                Text("JY Cast")
                                    .font(.system(size: 14.5, weight: .bold))
                                    .foregroundColor(palette.textPrimary)
                                Spacer()
                                Text("v\(AppMeta.versionName) (\(AppMeta.versionCode))")
                                    .font(.system(size: 12, weight: .semibold, design: .monospaced))
                                    .foregroundColor(palette.textSecondary)
                            }
                            Text("全程本地直连，不上传任何画面与文件。行车期间请勿操作，仅在驻车或由副驾使用。")
                                .font(.system(size: 12))
                                .foregroundColor(palette.textSecondary)
                                .lineSpacing(3)
                        }
                        .padding(14)
                    }
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 10)
            .padding(.bottom, 18)
        }
        .sheet(isPresented: $showAdvancedSheet) {
            CompatAdvancedSheet(palette: palette)
                .environmentObject(appState)
                .presentationDetents([.medium])
                .presentationDragIndicator(.visible)
        }
        .sheet(isPresented: $showUpdateSheet) {
            if let info = latestReleaseInfo {
                NavigationStack {
                    ScrollView {
                        VStack(alignment: .leading, spacing: 14) {
                            Text("最新版本：\(info.version)")
                                .font(.system(size: 18, weight: .bold))
                                .foregroundColor(palette.textPrimary)
                            Text(info.notes)
                                .font(.system(size: 13.5))
                                .foregroundColor(palette.textSecondary)
                                .lineSpacing(4)
                            if let link = URL(string: info.url) {
                                Link(destination: link) {
                                    Text("前往 GitHub 查看发布页")
                                        .font(.system(size: 14.5, weight: .semibold))
                                        .foregroundColor(.white)
                                        .frame(maxWidth: .infinity)
                                        .padding(.vertical, 12)
                                        .background(Capsule().fill(JYPalette.brandGradient))
                                }
                            }
                        }
                        .padding(18)
                    }
                    .background(LinearGradient(colors: [palette.bgTop, palette.bgBottom], startPoint: .topLeading, endPoint: .bottomTrailing).ignoresSafeArea())
                    .navigationTitle("版本更新")
                    .navigationBarTitleDisplayMode(.inline)
                    .toolbar {
                        ToolbarItem(placement: .confirmationAction) {
                            Button("关闭") { showUpdateSheet = false }
                        }
                    }
                }
                .presentationDetents([.medium, .large])
                .presentationDragIndicator(.visible)
            }
        }
    }

    private func checkForUpdate() {
        guard !isCheckingUpdate else { return }
        isCheckingUpdate = true
        Task {
            defer { Task { @MainActor in isCheckingUpdate = false } }
            guard let url = URL(string: "https://api.github.com/repos/watton-chen/carcast/releases/latest") else { return }
            var req = URLRequest(url: url)
            req.timeoutInterval = 8
            req.setValue("JYCast-iOS/\(AppMeta.versionName)", forHTTPHeaderField: "User-Agent")
            do {
                let (data, _) = try await URLSession.shared.data(for: req)
                if let obj = try JSONSerialization.jsonObject(with: data) as? [String: Any],
                   let tag = obj["tag_name"] as? String {
                    let body = (obj["body"] as? String) ?? "包含最新体验优化与稳定性提升。"
                    let html = (obj["html_url"] as? String) ?? "https://github.com/watton-chen/carcast/releases"
                    await MainActor.run {
                        latestReleaseInfo = (tag, body, html)
                        showUpdateSheet = true
                    }
                }
            } catch {
                await MainActor.run {
                    appState.showToast("检查更新失败，请检查网络连接", tone: "warn")
                }
            }
        }
    }

    private func sectionLabel(_ title: String) -> some View {
        Text(title)
            .font(.system(size: 12.5, weight: .semibold))
            .foregroundColor(palette.textSecondary)
            .padding(.horizontal, 4)
            .padding(.top, 2)
    }

    private func actionRow(icon: String, color: Color, title: String, subtitle: String, action: @escaping () -> Void) -> some View {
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
}

private struct CompatAdvancedSheet: View {
    @EnvironmentObject private var appState: AppState
    @Environment(\.dismiss) private var dismiss
    let palette: JYPalette

    var body: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 16) {
                JYCard(palette: palette, cornerRadius: 22) {
                    VStack(alignment: .leading, spacing: 12) {
                        Text("兼容模式直达地址")
                            .font(.system(size: 15.5, weight: .semibold))
                            .foregroundColor(palette.textPrimary)
                        Text("老款车机浏览器若投屏黑屏，在车机打开下方地址即可稳定显示画面。")
                            .font(.system(size: 13))
                            .foregroundColor(palette.textSecondary)
                            .lineSpacing(3)
                        Text(appState.compatURL)
                            .font(.system(size: 13.5, weight: .semibold, design: .monospaced))
                            .foregroundColor(palette.accentBright)
                            .padding(12)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(palette.cardSubtle))

                        Button {
                            appState.copyCarURL(appState.compatURL, label: "兼容模式地址")
                            dismiss()
                        } label: {
                            Text("复制兼容模式地址")
                                .font(.system(size: 14.5, weight: .semibold))
                                .foregroundColor(.white)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 12)
                                .background(Capsule().fill(JYPalette.brandGradient))
                        }
                        .buttonStyle(.plain)
                    }
                    .padding(16)
                }
                Spacer()
            }
            .padding(18)
            .background(LinearGradient(colors: [palette.bgTop, palette.bgBottom], startPoint: .topLeading, endPoint: .bottomTrailing).ignoresSafeArea())
            .navigationTitle("画面异常兜底")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("完成") { dismiss() }
                }
            }
        }
    }
}

// MARK: - v2.4 场景化交互式帮助中心（实时搜索 + 场景卡片 + 症状一键自救）

private struct HelpScenario: Identifiable {
    let id: String
    let icon: String
    let title: String
    let summary: String
    let steps: [(String, String)]
}

private struct HelpFaq: Identifiable {
    let id: String
    let question: String
    let answer: String
    let keywords: String
    let actionLabel: String?
    let actionKind: String
}

public struct TutorialSheetView: View {
    @EnvironmentObject private var appState: AppState
    @Environment(\.dismiss) private var dismiss
    public let palette: JYPalette

    @State private var query: String = ""
    @State private var selectedScenario: HelpScenario? = nil
    @State private var expandedFaqId: String? = nil

    public init(palette: JYPalette) {
        self.palette = palette
    }

    private let scenarios: [HelpScenario] = [
        HelpScenario(
            id: "connect",
            icon: "dot.radiowaves.left.and.right",
            title: "3 步连车",
            summary: "收藏一次永久直连",
            steps: [
                ("开启 iPhone 个人热点（推荐）", "让车机连接 iPhone 个人热点，访问地址永远固定为 http://172.20.10.1:8889，换地点也不变。"),
                ("同 Wi-Fi 也能固定访问", "手机和车机连同一 Wi-Fi 时，直接用顶部显示的 .local 固定网址访问。"),
                ("车机浏览器收藏书签", "首次输入请带 http://（不要用 https），收藏后以后上车点一下就进座舱。")
            ]
        ),
        HelpScenario(
            id: "cast",
            icon: "rectangle.inset.filled.and.person.filled",
            title: "60fps 投屏",
            summary: "横竖屏自动旋转适配",
            steps: [
                ("一键发起全屏投屏", "点首页「全屏投屏」，在系统录屏弹窗点「开始直播」即可同步画面到车机。"),
                ("横竖屏自动旋转", "手机切横屏看视频或导航时，车机画面自动旋转铺满，不再上下颠倒。"),
                ("声音随心切换", "已连车载蓝牙时点「声音」切为手机/蓝牙，未连蓝牙时切为车机出声。")
            ]
        ),
        HelpScenario(
            id: "keepalive",
            icon: "bolt.shield.fill",
            title: "后台不断连",
            summary: "切导航锁屏稳在线",
            steps: [
                ("开启后台保活", "在首页快捷条点亮「保活」，切去导航、听歌或锁屏时保持车机在线。"),
                ("切网自动恢复", "切换 Wi-Fi 或热点后，车机页面会自动搜索新地址恢复连接。")
            ]
        ),
        HelpScenario(
            id: "cockpit",
            icon: "photo.on.rectangle.angled",
            title: "相框与影音",
            summary: "壁纸、本地电影与扩展",
            steps: [
                ("自定义壁纸与息屏相框", "在「座舱 → 壁纸与息屏相框」上传照片或视频，叠加雨雾、音乐灯或 3D 效果。"),
                ("本地影音库", "添加手机「文件」里的电影或无损音乐目录，车机原画流畅播放。"),
                ("按需添加扩展", "在「座舱 → 扩展与插件」自由添加常用网页或离线插件包。")
            ]
        )
    ]

    private let faqs: [HelpFaq] = [
        HelpFaq(
            id: "cannot_open",
            question: "车机浏览器打不开网址？",
            answer: "确认首页电源已点亮、手机与车机在同一网络，且首次输入带 http://。连个人热点最稳（http://172.20.10.1:8889），同 Wi-Fi 下可复制备用 IP。",
            keywords: "打不开 无法访问 域名 热点 105",
            actionLabel: "复制备用直连地址",
            actionKind: "copy_ip"
        ),
        HelpFaq(
            id: "audio_echo",
            question: "没有声音，或有双声回音？",
            answer: "已连车载蓝牙时建议切为「手机蓝牙」避免回音；未连蓝牙时切为「车机出声」，声音经局域网直出车机音响。",
            keywords: "声音 没声 回音 蓝牙 静音",
            actionLabel: "切换声音通道",
            actionKind: "toggle_audio"
        ),
        HelpFaq(
            id: "bg_drop",
            question: "切到导航或锁屏后连接断开？",
            answer: "开启「后台保活」可维持局域网服务与车机心跳，减少系统切后台休眠导致的断连。",
            keywords: "后台 断连 锁屏 息屏 掉线",
            actionLabel: "开启后台保活",
            actionKind: "enable_keepalive"
        ),
        HelpFaq(
            id: "black_screen",
            question: "老款车机投屏黑屏怎么办？",
            answer: "个别老车机浏览器不支持标准视频流，复制兼容模式地址在车机打开即可稳定显示。",
            keywords: "黑屏 兼容 卡顿 老车机",
            actionLabel: "复制兼容模式地址",
            actionKind: "copy_compat"
        )
    ]

    public var body: some View {
        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        let filteredScenarios = trimmed.isEmpty ? scenarios : scenarios.filter {
            $0.title.localizedCaseInsensitiveContains(trimmed) || $0.summary.localizedCaseInsensitiveContains(trimmed)
        }
        let filteredFaqs = trimmed.isEmpty ? faqs : faqs.filter {
            $0.question.localizedCaseInsensitiveContains(trimmed) || $0.answer.localizedCaseInsensitiveContains(trimmed) || $0.keywords.localizedCaseInsensitiveContains(trimmed)
        }

        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    if let active = selectedScenario {
                        VStack(alignment: .leading, spacing: 12) {
                            ForEach(Array(active.steps.enumerated()), id: \.offset) { idx, step in
                                JYCard(palette: palette, cornerRadius: 18) {
                                    VStack(alignment: .leading, spacing: 6) {
                                        HStack(spacing: 8) {
                                            Text("\(idx + 1)")
                                                .font(.system(size: 12, weight: .bold))
                                                .foregroundColor(.white)
                                                .frame(width: 22, height: 22)
                                                .background(Circle().fill(JYPalette.brandGradient))
                                            Text(step.0)
                                                .font(.system(size: 14.5, weight: .semibold))
                                                .foregroundColor(palette.textPrimary)
                                        }
                                        Text(step.1)
                                            .font(.system(size: 13))
                                            .foregroundColor(palette.textSecondary)
                                            .lineSpacing(3)
                                    }
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                    .padding(14)
                                }
                            }
                        }
                    } else {
                        // 搜索框
                        HStack(spacing: 8) {
                            Image(systemName: "magnifyingglass")
                                .foregroundColor(palette.textSecondary)
                            TextField("搜问题：打不开、没声音、黑屏...", text: $query)
                                .font(.system(size: 14))
                                .foregroundColor(palette.textPrimary)
                        }
                        .padding(.horizontal, 14)
                        .padding(.vertical, 10)
                        .background(Capsule().fill(palette.cardBg))
                        .overlay(Capsule().strokeBorder(palette.border, lineWidth: 0.9))

                        if !filteredScenarios.isEmpty {
                            Text("高频场景")
                                .font(.system(size: 13, weight: .semibold))
                                .foregroundColor(palette.textSecondary)
                            LazyVGrid(columns: [GridItem(.flexible(), spacing: 10), GridItem(.flexible(), spacing: 10)], spacing: 10) {
                                ForEach(filteredScenarios) { sc in
                                    Button {
                                        JYHaptics.tick()
                                        selectedScenario = sc
                                    } label: {
                                        JYCard(palette: palette, cornerRadius: 18) {
                                            VStack(alignment: .leading, spacing: 7) {
                                                Image(systemName: sc.icon)
                                                    .font(.system(size: 20, weight: .semibold))
                                                    .foregroundColor(palette.accentBright)
                                                Text(sc.title)
                                                    .font(.system(size: 14.5, weight: .semibold))
                                                    .foregroundColor(palette.textPrimary)
                                                Text(sc.summary)
                                                    .font(.system(size: 11.5))
                                                    .foregroundColor(palette.textSecondary)
                                                    .lineLimit(1)
                                            }
                                            .frame(maxWidth: .infinity, alignment: .leading)
                                            .padding(14)
                                        }
                                    }
                                    .buttonStyle(.plain)
                                }
                            }
                        }

                        if !filteredFaqs.isEmpty {
                            Text("遇到问题一键自救")
                                .font(.system(size: 13, weight: .semibold))
                                .foregroundColor(palette.textSecondary)
                                .padding(.top, 2)
                            VStack(spacing: 8) {
                                ForEach(filteredFaqs) { faq in
                                    let expanded = expandedFaqId == faq.id || !trimmed.isEmpty
                                    JYCard(palette: palette, cornerRadius: 18) {
                                        VStack(alignment: .leading, spacing: 8) {
                                            Button {
                                                JYHaptics.tick()
                                                withAnimation(.easeInOut(duration: 0.2)) {
                                                    expandedFaqId = expandedFaqId == faq.id ? nil : faq.id
                                                }
                                            } label: {
                                                HStack {
                                                    Text(faq.question)
                                                        .font(.system(size: 14, weight: .semibold))
                                                        .foregroundColor(palette.textPrimary)
                                                        .multilineTextAlignment(.leading)
                                                    Spacer()
                                                    Image(systemName: expanded ? "chevron.up" : "chevron.down")
                                                        .font(.system(size: 11.5, weight: .semibold))
                                                        .foregroundColor(palette.textSecondary)
                                                }
                                                .contentShape(Rectangle())
                                            }
                                            .buttonStyle(.plain)

                                            if expanded {
                                                Text(faq.answer)
                                                    .font(.system(size: 12.5))
                                                    .foregroundColor(palette.textSecondary)
                                                    .lineSpacing(3)
                                                if let label = faq.actionLabel {
                                                    Button {
                                                        runFaqAction(faq.actionKind)
                                                    } label: {
                                                        Text(label)
                                                            .font(.system(size: 12, weight: .semibold))
                                                            .foregroundColor(palette.accentBright)
                                                            .padding(.horizontal, 14)
                                                            .padding(.vertical, 7)
                                                            .background(Capsule().fill(palette.accent.opacity(0.16)))
                                                    }
                                                    .buttonStyle(.plain)
                                                }
                                            }
                                        }
                                        .padding(14)
                                    }
                                }
                            }
                        }
                    }
                }
                .padding(18)
            }
            .background(LinearGradient(colors: [palette.bgTop, palette.bgBottom], startPoint: .topLeading, endPoint: .bottomTrailing).ignoresSafeArea())
            .navigationTitle(selectedScenario?.title ?? "帮助中心")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    if selectedScenario != nil {
                        Button("返回") {
                            JYHaptics.tick()
                            selectedScenario = nil
                        }
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("完成") { dismiss() }
                }
            }
        }
    }

    private func runFaqAction(_ kind: String) {
        JYHaptics.confirm()
        switch kind {
        case "copy_ip":
            appState.copyCarURL(appState.directIPURL, label: "备用直连地址")
        case "toggle_audio":
            appState.toggleAudioRoute()
        case "enable_keepalive":
            var next = appState.prefs
            next.keepBackgroundAlive = true
            appState.updatePrefs(next)
            appState.showToast("已开启后台保活")
        case "copy_compat":
            appState.copyCarURL(appState.compatURL, label: "兼容模式地址")
        default:
            break
        }
        dismiss()
    }
}
