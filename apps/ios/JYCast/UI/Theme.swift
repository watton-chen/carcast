import CoreText
import SwiftUI
import UIKit

public enum JYBrandAssets {
    private static var fontsRegistered = false

    public static func registerFontsIfNeeded() {
        guard !fontsRegistered else { return }
        fontsRegistered = true
        let files = ["jidu-sans-light", "jidu-sans-regular", "jidu-sans-medium", "jidu-sans-bold"]
        for name in files {
            if let url = Bundle.main.url(forResource: name, withExtension: "otf", subdirectory: "car-web/fonts") {
                CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
            }
        }
    }

    public static func jiduFont(size: CGFloat, weight: Font.Weight = .regular) -> Font {
        registerFontsIfNeeded()
        let psName: String
        switch weight {
        case .ultraLight, .thin, .light:
            psName = "JiduSansCN4.0-Light"
        case .semibold, .bold, .heavy, .black:
            psName = "JiduSansCN3.0-Bold"
        default:
            psName = "JiduSansCN3.0-Regular"
        }
        return Font.custom(psName, size: size)
    }

    public static func jiyue07HeroImage() -> UIImage? {
        guard let url = Bundle.main.url(forResource: "jiyue_07", withExtension: "webp", subdirectory: "car-web/assets/jiyue") else {
            return nil
        }
        return UIImage(contentsOfFile: url.path)
    }
}

public struct JYPalette {
    public let isDark: Bool
    public let isAmoled: Bool
    public let bgTop: Color
    public let bgBottom: Color
    public let cardBg: Color
    public let cardSubtle: Color
    public let border: Color
    public let textPrimary: Color
    public let textSecondary: Color
    public let accent: Color
    public let accentBright: Color
    public let emerald: Color
    public let cyan: Color
    public let danger: Color

    // 极越 ROBO OS 2.0 统一电光紫 & 极光青色板
    public static let brandPurple = Color(red: 0.490, green: 0.298, blue: 0.965)       // #7D4CF6
    public static let brandPurpleBright = Color(red: 0.557, green: 0.388, blue: 0.980) // #8E63FA
    public static let auroraMint = Color(red: 0.098, green: 0.827, blue: 0.635)        // #19D3A2
    public static let glacialCyan = Color(red: 0.220, green: 0.741, blue: 0.973)       // #38BDF8

    public static var brandGradient: LinearGradient {
        LinearGradient(
            colors: [brandPurpleBright, brandPurple],
            startPoint: .topLeading,
            endPoint: .bottomTrailing
        )
    }

    public static func resolve(appTheme: String, systemScheme: ColorScheme) -> JYPalette {
        let isAmoled = appTheme == "amoled"
        let isLight = appTheme == "light" || (appTheme == "system" && systemScheme == .light)
        let isFrost = appTheme == "frost"

        if isLight {
            return JYPalette(
                isDark: false,
                isAmoled: false,
                bgTop: Color(red: 0.957, green: 0.961, blue: 0.980),    // #F4F5FA
                bgBottom: Color(red: 0.922, green: 0.933, blue: 0.969),
                cardBg: Color.white.opacity(0.95),
                cardSubtle: Color(red: 0.067, green: 0.075, blue: 0.094).opacity(0.05),
                border: Color(red: 0.067, green: 0.075, blue: 0.094).opacity(0.075),
                textPrimary: Color(red: 0.067, green: 0.075, blue: 0.094),
                textSecondary: Color(red: 0.067, green: 0.075, blue: 0.094).opacity(0.58),
                accent: Color(red: 0.439, green: 0.290, blue: 0.914),
                accentBright: brandPurpleBright,
                emerald: Color(red: 0.055, green: 0.659, blue: 0.522),
                cyan: Color(red: 0.008, green: 0.518, blue: 0.780),
                danger: Color(red: 0.937, green: 0.267, blue: 0.267)
            )
        }

        if isAmoled {
            return JYPalette(
                isDark: true,
                isAmoled: true,
                bgTop: .black,
                bgBottom: .black,
                cardBg: Color(red: 0.055, green: 0.063, blue: 0.086),
                cardSubtle: Color.white.opacity(0.06),
                border: Color.white.opacity(0.11),
                textPrimary: Color(red: 0.93, green: 0.94, blue: 0.98),
                textSecondary: Color.white.opacity(0.58),
                accent: brandPurple,
                accentBright: brandPurpleBright,
                emerald: auroraMint,
                cyan: glacialCyan,
                danger: Color(red: 0.973, green: 0.443, blue: 0.443)
            )
        }

        if isFrost {
            return JYPalette(
                isDark: true,
                isAmoled: false,
                bgTop: Color(red: 0.075, green: 0.063, blue: 0.145),
                bgBottom: Color(red: 0.043, green: 0.055, blue: 0.106),
                cardBg: Color.white.opacity(0.09),
                cardSubtle: Color.white.opacity(0.065),
                border: Color.white.opacity(0.16),
                textPrimary: Color(red: 0.96, green: 0.97, blue: 1.0),
                textSecondary: Color.white.opacity(0.66),
                accent: brandPurple,
                accentBright: brandPurpleBright,
                emerald: auroraMint,
                cyan: glacialCyan,
                danger: Color(red: 0.973, green: 0.443, blue: 0.443)
            )
        }

        return JYPalette(
            isDark: true,
            isAmoled: false,
            bgTop: Color(red: 0.047, green: 0.043, blue: 0.098),        // #0C0B19
            bgBottom: Color(red: 0.027, green: 0.031, blue: 0.051),     // #07080D
            cardBg: Color(red: 0.082, green: 0.090, blue: 0.133).opacity(0.92),
            cardSubtle: Color.white.opacity(0.058),
            border: Color.white.opacity(0.11),
            textPrimary: Color(red: 0.96, green: 0.965, blue: 0.985),
            textSecondary: Color(red: 0.88, green: 0.90, blue: 0.97).opacity(0.64),
            accent: brandPurple,
            accentBright: brandPurpleBright,
            emerald: auroraMint,
            cyan: glacialCyan,
            danger: Color(red: 0.973, green: 0.443, blue: 0.443)
        )
    }
}

public struct JYCard<Content: View>: View {
    let palette: JYPalette
    let cornerRadius: CGFloat
    @ViewBuilder let content: () -> Content

    public init(palette: JYPalette, cornerRadius: CGFloat = 24, @ViewBuilder content: @escaping () -> Content) {
        self.palette = palette
        self.cornerRadius = cornerRadius
        self.content = content
    }

    public var body: some View {
        content()
            .background(
                RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                    .fill(palette.cardBg)
            )
            .overlay(
                RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                    .strokeBorder(palette.border, lineWidth: 0.9)
            )
            .shadow(color: Color.black.opacity(palette.isDark ? 0.0 : 0.05), radius: 14, y: 5)
    }
}

/// iOS 27 液态玻璃同心折光品牌徽章（与 AppIcon-1024 及车机 Dock 100% 同源）
public struct JYBrandLiquidGlassBadge: View {
    public var size: CGFloat = 44

    public init(size: CGFloat = 44) {
        self.size = size
    }

    public var body: some View {
        let cr = size * 0.25
        ZStack {
            RoundedRectangle(cornerRadius: cr, style: .continuous)
                .fill(
                    LinearGradient(
                        colors: [
                            Color(red: 0.18, green: 0.106, blue: 0.412),
                            Color(red: 0.114, green: 0.078, blue: 0.275),
                            Color(red: 0.051, green: 0.082, blue: 0.188)
                        ],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    )
                )
            RadialGradient(
                colors: [Color(red: 0.60, green: 0.42, blue: 1.0).opacity(0.85), .clear],
                center: UnitPoint(x: 0.34, y: 0.30),
                startRadius: 0,
                endRadius: size * 0.64
            )
            .clipShape(RoundedRectangle(cornerRadius: cr, style: .continuous))
            RadialGradient(
                colors: [Color(red: 0.165, green: 0.890, blue: 0.839).opacity(0.75), .clear],
                center: UnitPoint(x: 0.78, y: 0.80),
                startRadius: 0,
                endRadius: size * 0.56
            )
            .clipShape(RoundedRectangle(cornerRadius: cr, style: .continuous))
            RoundedRectangle(cornerRadius: cr * 0.82, style: .continuous)
                .strokeBorder(
                    LinearGradient(
                        colors: [Color.white.opacity(0.88), Color(red: 0.77, green: 0.71, blue: 0.99).opacity(0.45), JYPalette.auroraMint.opacity(0.82)],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    ),
                    lineWidth: max(1.0, size * 0.022)
                )
                .padding(size * 0.075)
            BrandWingMark(size: size * 0.72)
        }
        .frame(width: size, height: size)
        .shadow(color: JYPalette.brandPurple.opacity(0.32), radius: 10, y: 4)
    }
}

public struct BrandWingMark: View {
    public var size: CGFloat = 26

    public init(size: CGFloat = 26) {
        self.size = size
    }

    public var body: some View {
        Canvas { ctx, sz in
            let s = min(sz.width, sz.height) / 1024.0
            func pt(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: x * s, y: y * s) }

            var arc1 = Path()
            arc1.move(to: pt(348, 296))
            arc1.addQuadCurve(to: pt(676, 296), control: pt(512, 206))
            ctx.stroke(arc1, with: .color(.white.opacity(0.72)), style: StrokeStyle(lineWidth: 32 * s, lineCap: .round))

            var arc2 = Path()
            arc2.move(to: pt(410, 360))
            arc2.addQuadCurve(to: pt(614, 360), control: pt(512, 302))
            ctx.stroke(arc2, with: .color(.white.opacity(0.95)), style: StrokeStyle(lineWidth: 32 * s, lineCap: .round))

            var wing = Path()
            wing.move(to: pt(226, 456))
            wing.addLine(to: pt(438, 456))
            wing.addLine(to: pt(512, 594))
            wing.addLine(to: pt(586, 456))
            wing.addLine(to: pt(798, 456))
            wing.addLine(to: pt(726, 548))
            wing.addLine(to: pt(626, 548))
            wing.addLine(to: pt(512, 754))
            wing.addLine(to: pt(398, 548))
            wing.addLine(to: pt(298, 548))
            wing.closeSubpath()
            ctx.fill(wing, with: .color(.white.opacity(0.96)))

            let halo = Path(ellipseIn: CGRect(x: 472 * s, y: 408 * s, width: 80 * s, height: 80 * s))
            ctx.fill(halo, with: .color(JYPalette.auroraMint.opacity(0.42)))
            let dot = Path(ellipseIn: CGRect(x: 484 * s, y: 420 * s, width: 56 * s, height: 56 * s))
            ctx.fill(dot, with: .color(.white))
        }
        .frame(width: size, height: size)
    }
}

/// 极越 ROBO OS 2.0 实时迷你车机座舱预览窗（座舱页 & 新手引导共用）
public struct JYMiniCockpitPreview: View {
    public let themeKey: String
    public let systemIsDark: Bool
    public let wallpaperLabel: String
    public let overlayLabel: String
    public let showClock: Bool

    public init(themeKey: String, systemIsDark: Bool, wallpaperLabel: String, overlayLabel: String, showClock: Bool) {
        self.themeKey = themeKey
        self.systemIsDark = systemIsDark
        self.wallpaperLabel = wallpaperLabel
        self.overlayLabel = overlayLabel
        self.showClock = showClock
    }

    public var body: some View {
        let effective = themeKey == "system" ? (systemIsDark ? "dark" : "light") : themeKey
        let isLight = effective == "light"
        let isAmoled = effective == "amoled"
        let isFrost = effective == "frost"

        let bgColors: [Color] = {
            switch effective {
            case "light": return [Color(red: 0.957, green: 0.965, blue: 0.988), Color(red: 0.918, green: 0.937, blue: 0.988)]
            case "amoled": return [.black, Color(red: 0.02, green: 0.024, blue: 0.04)]
            case "frost": return [Color(red: 0.098, green: 0.075, blue: 0.204), Color(red: 0.055, green: 0.086, blue: 0.169)]
            default: return [Color(red: 0.055, green: 0.043, blue: 0.125), Color(red: 0.027, green: 0.035, blue: 0.071)]
            }
        }()
        let cardFill = isLight ? Color.white.opacity(0.94) : (isAmoled ? Color(red: 0.06, green: 0.067, blue: 0.094) : (isFrost ? Color.white.opacity(0.13) : Color(red: 0.086, green: 0.098, blue: 0.149)))
        let border = isLight ? Color.black.opacity(0.09) : Color.white.opacity(isFrost ? 0.22 : 0.12)
        let ink = isLight ? Color(red: 0.067, green: 0.075, blue: 0.094) : Color(red: 0.96, green: 0.965, blue: 0.985)
        let inkSub = isLight ? Color.black.opacity(0.52) : Color.white.opacity(0.56)

        VStack(spacing: 8) {
            HStack {
                HStack(spacing: 5) {
                    Circle().fill(JYPalette.auroraMint).frame(width: 5, height: 5)
                    Text("极越座舱 · 实时同步")
                        .font(.system(size: 9.5, weight: .medium))
                        .foregroundColor(ink)
                }
                .padding(.horizontal, 8)
                .padding(.vertical, 3)
                .background(Capsule().fill(cardFill))

                Spacer()

                HStack(spacing: 4) {
                    Text(wallpaperLabel)
                        .font(.system(size: 9))
                        .foregroundColor(inkSub)
                        .padding(.horizontal, 7)
                        .padding(.vertical, 3)
                        .background(Capsule().fill(cardFill))
                    if overlayLabel != "纯净底图" {
                        Text(overlayLabel)
                            .font(.system(size: 9, weight: .semibold))
                            .foregroundColor(isLight ? JYPalette.brandPurple : Color(red: 0.91, green: 0.84, blue: 1.0))
                            .padding(.horizontal, 7)
                            .padding(.vertical, 3)
                            .background(Capsule().fill(JYPalette.brandPurple.opacity(0.24)))
                    }
                }
            }

            HStack(spacing: 8) {
                VStack(alignment: .leading, spacing: 6) {
                    if showClock {
                        HStack(spacing: 6) {
                            Capsule()
                                .fill(LinearGradient(colors: [JYPalette.brandPurpleBright, JYPalette.auroraMint], startPoint: .top, endPoint: .bottom))
                                .frame(width: 2.5, height: 22)
                            Text("09:41")
                                .font(JYBrandAssets.jiduFont(size: 22, weight: .light))
                                .foregroundColor(ink)
                        }
                    }
                    HStack(spacing: 7) {
                        Circle()
                            .fill(RadialGradient(colors: [JYPalette.brandPurpleBright, Color(red: 0.08, green: 0.09, blue: 0.14)], center: .center, startRadius: 1, endRadius: 12))
                            .frame(width: 22, height: 22)
                        VStack(alignment: .leading, spacing: 3) {
                            Capsule().fill(ink.opacity(0.72)).frame(width: 44, height: 4.5)
                            Capsule().fill(inkSub.opacity(0.45)).frame(width: 28, height: 3.5)
                        }
                        Spacer(minLength: 0)
                    }
                    .padding(.horizontal, 8)
                    .padding(.vertical, 7)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(cardFill))
                    .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous).strokeBorder(border, lineWidth: 0.6))
                }
                .frame(maxWidth: .infinity)

                VStack(spacing: 6) {
                    HStack {
                        Text("全屏投屏")
                            .font(.system(size: 10, weight: .semibold))
                            .foregroundColor(ink)
                        Spacer()
                        Text("进入")
                            .font(.system(size: 8.5, weight: .semibold))
                            .foregroundColor(.white)
                            .padding(.horizontal, 7)
                            .padding(.vertical, 2)
                            .background(Capsule().fill(JYPalette.brandPurple))
                    }
                    .padding(.horizontal, 9)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(
                        RoundedRectangle(cornerRadius: 12, style: .continuous)
                            .fill(LinearGradient(colors: [cardFill, JYPalette.brandPurple.opacity(isLight ? 0.16 : 0.34), JYPalette.auroraMint.opacity(isLight ? 0.12 : 0.22)], startPoint: .leading, endPoint: .trailing))
                    )
                    .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous).strokeBorder(JYPalette.brandPurpleBright.opacity(0.42), lineWidth: 0.6))

                    HStack(spacing: 6) {
                        ForEach(["本地影院", "扩展插件"], id: \.self) { label in
                            Text(label)
                                .font(.system(size: 9.5, weight: .medium))
                                .foregroundColor(ink)
                                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
                                .padding(.horizontal, 8)
                                .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(cardFill))
                                .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous).strokeBorder(border, lineWidth: 0.6))
                        }
                    }
                }
                .frame(maxWidth: .infinity)
            }

            HStack(spacing: 8) {
                RoundedRectangle(cornerRadius: 3.5, style: .continuous).fill(JYPalette.brandPurple).frame(width: 10, height: 10)
                Capsule().fill(JYPalette.brandPurple).frame(width: 24, height: 6.5)
                Capsule().fill(inkSub.opacity(0.45)).frame(width: 16, height: 5)
                Capsule().fill(inkSub.opacity(0.45)).frame(width: 16, height: 5)
            }
            .padding(.horizontal, 8)
            .padding(.vertical, 3.5)
            .background(Capsule().fill(cardFill))
            .overlay(Capsule().strokeBorder(border, lineWidth: 0.6))
        }
        .padding(12)
        .frame(height: 158)
        .background(
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .fill(LinearGradient(colors: bgColors, startPoint: .topLeading, endPoint: .bottomTrailing))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .strokeBorder(border, lineWidth: 1)
        )
    }
}

// MARK: - Haptics & Long-Press Tips

public enum JYHaptics {
    public static func tick() {
        let gen = UISelectionFeedbackGenerator()
        gen.prepare()
        gen.selectionChanged()
    }

    public static func confirm() {
        let gen = UIImpactFeedbackGenerator(style: .medium)
        gen.prepare()
        gen.impactOccurred()
    }

    public static func heavy() {
        let gen = UIImpactFeedbackGenerator(style: .heavy)
        gen.prepare()
        gen.impactOccurred()
    }
}

public struct JYTipItem: Identifiable, Equatable {
    public let id = UUID()
    public let title: String
    public let body: String

    public init(title: String, body: String) {
        self.title = title
        self.body = body
    }
}

public struct JYTipFloatingCard: View {
    public let tip: JYTipItem
    public let palette: JYPalette
    public let onDismiss: () -> Void

    public var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 8) {
                Image(systemName: "info.circle.fill")
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundColor(palette.accentBright)
                Text(tip.title)
                    .font(.system(size: 14, weight: .bold))
                    .foregroundColor(palette.textPrimary)
                Spacer()
                Button(action: onDismiss) {
                    Image(systemName: "xmark.circle.fill")
                        .font(.system(size: 16))
                        .foregroundColor(palette.textSecondary)
                }
                .buttonStyle(.plain)
            }
            Text(tip.body)
                .font(.system(size: 12.5))
                .foregroundColor(palette.textSecondary)
                .lineSpacing(3)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(14)
        .background(
            RoundedRectangle(cornerRadius: 18, style: .continuous)
                .fill(palette.isDark ? Color(red: 0.08, green: 0.10, blue: 0.16).opacity(0.97) : Color.white.opacity(0.98))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 18, style: .continuous)
                .strokeBorder(palette.accentBright.opacity(0.45), lineWidth: 1.1)
        )
        .shadow(color: Color.black.opacity(palette.isDark ? 0.45 : 0.16), radius: 22, y: 10)
        .padding(.horizontal, 16)
    }
}

public struct JYSwitchRow: View {
    public let title: String
    public let subtitle: String
    public let tip: String
    public let palette: JYPalette
    @Binding public var isOn: Bool
    public let onShowTip: (String, String) -> Void

    public init(
        title: String,
        subtitle: String,
        tip: String,
        palette: JYPalette,
        isOn: Binding<Bool>,
        onShowTip: @escaping (String, String) -> Void
    ) {
        self.title = title
        self.subtitle = subtitle
        self.tip = tip
        self.palette = palette
        self._isOn = isOn
        self.onShowTip = onShowTip
    }

    public var body: some View {
        Toggle(isOn: Binding(
            get: { isOn },
            set: { val in
                JYHaptics.tick()
                isOn = val
            }
        )) {
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(.system(size: 14.5, weight: .semibold))
                    .foregroundColor(palette.textPrimary)
                    .lineLimit(1)
                Text(subtitle)
                    .font(.system(size: 11.5))
                    .foregroundColor(palette.textSecondary)
                    .lineLimit(1)
            }
            .contentShape(Rectangle())
            .onLongPressGesture(minimumDuration: 0.42) {
                JYHaptics.heavy()
                onShowTip(title, tip)
            }
        }
        .tint(palette.accentBright)
    }
}
