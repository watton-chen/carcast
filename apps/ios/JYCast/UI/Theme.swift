import CoreText
import SwiftUI
import UIKit

public enum JYBrandAssets {
    private static var fontsRegistered = false
    private static let imageCache = NSCache<NSString, UIImage>()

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
        case .medium:
            psName = "JiduSansCN3.0-Medium"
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

    /// 直接读取打包在 car-web/assets/pixel3d 下的超拟物 3D WebP 素材（零包体积重复 + 内存缓存）
    public static func pixel3dImage(named fileName: String) -> UIImage? {
        let key = fileName as NSString
        if let cached = imageCache.object(forKey: key) {
            return cached
        }
        let stem = (fileName as NSString).deletingPathExtension
        let ext = (fileName as NSString).pathExtension
        guard let url = Bundle.main.url(forResource: stem, withExtension: ext.isEmpty ? "webp" : ext, subdirectory: "car-web/assets/pixel3d"),
              let img = UIImage(contentsOfFile: url.path) else {
            return nil
        }
        imageCache.setObject(img, forKey: key)
        return img
    }
}

public struct JYPalette {
    public let isDark: Bool
    public let isAmoled: Bool
    public let isPixel3d: Bool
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
        let isPixel3d = appTheme == "pixel3d"
        let isAmoled = appTheme == "amoled"
        let isLight = appTheme == "light" || (appTheme == "system" && systemScheme == .light)
        let isFrost = appTheme == "frost"

        if isPixel3d {
            if systemScheme == .dark {
                return JYPalette(
                    isDark: true,
                    isAmoled: false,
                    isPixel3d: true,
                    bgTop: Color(red: 0.031, green: 0.043, blue: 0.094),
                    bgBottom: Color(red: 0.055, green: 0.067, blue: 0.145),
                    cardBg: Color(red: 0.075, green: 0.090, blue: 0.165).opacity(0.84),
                    cardSubtle: Color(red: 0.115, green: 0.135, blue: 0.235).opacity(0.76),
                    border: Color.white.opacity(0.16),
                    textPrimary: Color(red: 0.96, green: 0.965, blue: 0.99),
                    textSecondary: Color(red: 0.85, green: 0.88, blue: 0.96).opacity(0.70),
                    accent: Color(red: 0.514, green: 0.345, blue: 0.980),
                    accentBright: Color(red: 0.624, green: 0.478, blue: 1.0),
                    emerald: auroraMint,
                    cyan: glacialCyan,
                    danger: Color(red: 0.973, green: 0.443, blue: 0.443)
                )
            }
            return JYPalette(
                isDark: false,
                isAmoled: false,
                isPixel3d: true,
                bgTop: Color(red: 0.498, green: 0.651, blue: 0.859),
                bgBottom: Color(red: 0.918, green: 0.894, blue: 0.902),
                cardBg: Color.white.opacity(0.91),
                cardSubtle: Color(red: 0.086, green: 0.133, blue: 0.251).opacity(0.06),
                border: Color.white.opacity(0.88),
                textPrimary: Color(red: 0.078, green: 0.102, blue: 0.161),
                textSecondary: Color(red: 0.325, green: 0.365, blue: 0.459),
                accent: Color(red: 0.396, green: 0.251, blue: 0.910),
                accentBright: Color(red: 0.486, green: 0.337, blue: 0.965),
                emerald: Color(red: 0.055, green: 0.659, blue: 0.522),
                cyan: Color(red: 0.008, green: 0.518, blue: 0.780),
                danger: Color(red: 0.937, green: 0.267, blue: 0.267)
            )
        }

        if isLight {
            return JYPalette(
                isDark: false,
                isAmoled: false,
                isPixel3d: false,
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
                isPixel3d: false,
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
                isPixel3d: false,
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
            isPixel3d: false,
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

public struct JYPixel3DBackdrop: View {
    public let isDark: Bool

    public init(isDark: Bool) {
        self.isDark = isDark
    }

    public var body: some View {
        ZStack {
            LinearGradient(
                colors: isDark
                    ? [Color(red: 0.03, green: 0.04, blue: 0.10), Color(red: 0.08, green: 0.09, blue: 0.20)]
                    : [Color(red: 0.50, green: 0.65, blue: 0.86), Color(red: 0.92, green: 0.89, blue: 0.90)],
                startPoint: .top,
                endPoint: .bottom
            )
            if let img = JYBrandAssets.pixel3dImage(named: isDark ? "bg-night-dali.webp" : "bg-day-magritte.webp") {
                Image(uiImage: img)
                    .resizable()
                    .scaledToFill()
                    .ignoresSafeArea()
            }
            LinearGradient(
                colors: isDark
                    ? [Color.black.opacity(0.20), .clear, Color.black.opacity(0.28)]
                    : [Color.white.opacity(0.10), .clear, Color(red: 0.96, green: 0.95, blue: 0.94).opacity(0.18)],
                startPoint: .top,
                endPoint: .bottom
            )
        }
        .ignoresSafeArea()
    }
}

public struct JYPixel3DIcon: View {
    public let asset: String
    public let size: CGFloat

    public init(asset: String, size: CGFloat) {
        self.asset = asset
        self.size = size
    }

    public var body: some View {
        if let ui = JYBrandAssets.pixel3dImage(named: asset) {
            Image(uiImage: ui)
                .resizable()
                .scaledToFit()
                .frame(width: size, height: size)
                .shadow(color: Color.black.opacity(0.22), radius: 7, y: 4)
        }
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
        let cr = palette.isPixel3d ? min(cornerRadius, 22) : cornerRadius
        content()
            .background(
                ZStack {
                    RoundedRectangle(cornerRadius: cr, style: .continuous)
                        .fill(palette.cardBg)
                    if palette.isPixel3d {
                        RoundedRectangle(cornerRadius: cr, style: .continuous)
                            .fill(
                                LinearGradient(
                                    colors: palette.isDark
                                        ? [Color.white.opacity(0.09), .clear, Color.black.opacity(0.22)]
                                        : [Color.white.opacity(0.45), .clear, Color(red: 0.09, green: 0.17, blue: 0.36).opacity(0.07)],
                                    startPoint: .top,
                                    endPoint: .bottom
                                )
                            )
                        Canvas { ctx, sz in
                            let step: CGFloat = 10
                            let dotColor = palette.isDark
                                ? Color(red: 0.82, green: 0.88, blue: 1.0).opacity(0.08)
                                : Color(red: 0.11, green: 0.17, blue: 0.34).opacity(0.07)
                            var y: CGFloat = step * 0.7
                            while y < sz.height - 4 {
                                var x: CGFloat = step * 0.7
                                while x < sz.width - 4 {
                                    ctx.fill(Path(ellipseIn: CGRect(x: x - 0.7, y: y - 0.7, width: 1.4, height: 1.4)), with: .color(dotColor))
                                    x += step
                                }
                                y += step
                            }
                        }
                        .clipShape(RoundedRectangle(cornerRadius: cr, style: .continuous))
                        .allowsHitTesting(false)
                    }
                }
            )
            .overlay(
                RoundedRectangle(cornerRadius: cr, style: .continuous)
                    .strokeBorder(palette.border, lineWidth: palette.isPixel3d ? 1.0 : 0.9)
            )
            .shadow(
                color: Color.black.opacity(palette.isPixel3d ? (palette.isDark ? 0.34 : 0.12) : (palette.isDark ? 0.0 : 0.05)),
                radius: palette.isPixel3d ? 16 : 14,
                y: palette.isPixel3d ? 7 : 5
            )
    }
}

/// 全屏高对比大字连车看板（与 Android v2.7.2/v2.7.3 对齐，副驾在车机旁一眼看清）
public struct JYUrlBillboardSheet: View {
    public let url: String
    public let backupURL: String
    public let pin: String?
    public let palette: JYPalette
    public let onCopy: (String) -> Void
    @Environment(\.dismiss) private var dismiss

    public init(url: String, backupURL: String, pin: String?, palette: JYPalette, onCopy: @escaping (String) -> Void) {
        self.url = url
        self.backupURL = backupURL
        self.pin = pin
        self.palette = palette
        self.onCopy = onCopy
    }

    public var body: some View {
        ZStack {
            Color(red: 0.04, green: 0.05, blue: 0.09).ignoresSafeArea()
            VStack(spacing: 22) {
                HStack {
                    Text("车机大字连车看板")
                        .font(.system(size: 16, weight: .semibold))
                        .foregroundColor(.white.opacity(0.75))
                    Spacer()
                    Button {
                        JYHaptics.tick()
                        dismiss()
                    } label: {
                        Image(systemName: "xmark.circle.fill")
                            .font(.system(size: 24))
                            .foregroundColor(.white.opacity(0.65))
                    }
                    .buttonStyle(.plain)
                }

                Spacer()

                VStack(spacing: 12) {
                    Text("在车机浏览器输入（带 http://）")
                        .font(.system(size: 14, weight: .medium))
                        .foregroundColor(.white.opacity(0.65))
                    Text(url)
                        .font(.system(size: 32, weight: .bold, design: .monospaced))
                        .foregroundColor(.white)
                        .multilineTextAlignment(.center)
                        .minimumScaleFactor(0.45)
                        .lineLimit(2)
                        .padding(.horizontal, 12)
                }

                if backupURL != url {
                    VStack(spacing: 4) {
                        Text("备用直连地址")
                            .font(.system(size: 12))
                            .foregroundColor(.white.opacity(0.50))
                        Text(backupURL)
                            .font(.system(size: 18, weight: .semibold, design: .monospaced))
                            .foregroundColor(JYPalette.auroraMint)
                    }
                }

                if let pin, !pin.isEmpty {
                    VStack(spacing: 6) {
                        Text("6 位访问安全码")
                            .font(.system(size: 13))
                            .foregroundColor(.white.opacity(0.60))
                        Text(pin)
                            .font(.system(size: 36, weight: .bold, design: .monospaced))
                            .kerning(8)
                            .foregroundColor(JYPalette.brandPurpleBright)
                    }
                    .padding(.top, 8)
                }

                Spacer()

                Button {
                    onCopy(url)
                    dismiss()
                } label: {
                    Text("复制车机网址并关闭")
                        .font(.system(size: 16, weight: .semibold))
                        .foregroundColor(.white)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 15)
                        .background(Capsule().fill(JYPalette.brandGradient))
                }
                .buttonStyle(.plain)
            }
            .padding(24)
        }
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
        let isPixel3d = effective == "pixel3d"
        let isLight = effective == "light" || (isPixel3d && !systemIsDark)
        let isAmoled = effective == "amoled"
        let isFrost = effective == "frost"

        let bgColors: [Color] = {
            switch effective {
            case "pixel3d":
                return systemIsDark
                    ? [Color(red: 0.04, green: 0.06, blue: 0.14), Color(red: 0.11, green: 0.12, blue: 0.26)]
                    : [Color(red: 0.26, green: 0.51, blue: 0.84), Color(red: 0.78, green: 0.85, blue: 0.94), Color(red: 0.91, green: 0.87, blue: 0.88)]
            case "light": return [Color(red: 0.957, green: 0.965, blue: 0.988), Color(red: 0.918, green: 0.937, blue: 0.988)]
            case "amoled": return [.black, Color(red: 0.02, green: 0.024, blue: 0.04)]
            case "frost": return [Color(red: 0.098, green: 0.075, blue: 0.204), Color(red: 0.055, green: 0.086, blue: 0.169)]
            default: return [Color(red: 0.055, green: 0.043, blue: 0.125), Color(red: 0.027, green: 0.035, blue: 0.071)]
            }
        }()
        let cardFill = isPixel3d
            ? (systemIsDark ? Color(red: 0.09, green: 0.11, blue: 0.20).opacity(0.86) : Color.white.opacity(0.92))
            : (isLight ? Color.white.opacity(0.94) : (isAmoled ? Color(red: 0.06, green: 0.067, blue: 0.094) : (isFrost ? Color.white.opacity(0.13) : Color(red: 0.086, green: 0.098, blue: 0.149))))
        let border = isPixel3d ? Color.white.opacity(systemIsDark ? 0.20 : 0.88) : (isLight ? Color.black.opacity(0.09) : Color.white.opacity(isFrost ? 0.22 : 0.12))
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
