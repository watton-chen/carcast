import CoreText
import SwiftUI
import UIKit

public enum JYBrandAssets {
    private static var fontsRegistered = false

    public static func registerFontsIfNeeded() {
        guard !fontsRegistered else { return }
        fontsRegistered = true
        let files = ["jidu-sans-light", "jidu-sans-regular", "jidu-sans-bold"]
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
    public let danger: Color

    public static let brandPurple = Color(red: 0.420, green: 0.129, blue: 0.851)       // #6B21D9
    public static let brandPurpleBright = Color(red: 0.545, green: 0.275, blue: 0.969) // #8B46F7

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
                bgTop: Color(red: 0.953, green: 0.961, blue: 0.992),
                bgBottom: Color(red: 0.902, green: 0.918, blue: 0.969),
                cardBg: Color.white.opacity(0.86),
                cardSubtle: Color(red: 0.071, green: 0.082, blue: 0.110).opacity(0.055),
                border: Color(red: 0.071, green: 0.082, blue: 0.110).opacity(0.08),
                textPrimary: Color(red: 0.071, green: 0.082, blue: 0.110),
                textSecondary: Color(red: 0.071, green: 0.082, blue: 0.110).opacity(0.60),
                accent: brandPurple,
                accentBright: brandPurpleBright,
                emerald: Color(red: 0.063, green: 0.725, blue: 0.506),
                danger: Color(red: 0.937, green: 0.267, blue: 0.267)
            )
        }

        if isAmoled {
            return JYPalette(
                isDark: true,
                isAmoled: true,
                bgTop: .black,
                bgBottom: .black,
                cardBg: Color(red: 0.06, green: 0.07, blue: 0.10),
                cardSubtle: Color.white.opacity(0.06),
                border: Color.white.opacity(0.11),
                textPrimary: Color(red: 0.93, green: 0.94, blue: 0.98),
                textSecondary: Color.white.opacity(0.58),
                accent: brandPurple,
                accentBright: brandPurpleBright,
                emerald: Color(red: 0.204, green: 0.827, blue: 0.600),
                danger: Color(red: 0.973, green: 0.443, blue: 0.443)
            )
        }

        if isFrost {
            return JYPalette(
                isDark: true,
                isAmoled: false,
                bgTop: Color(red: 0.063, green: 0.059, blue: 0.125),
                bgBottom: Color(red: 0.043, green: 0.059, blue: 0.106),
                cardBg: Color.white.opacity(0.085),
                cardSubtle: Color.white.opacity(0.065),
                border: Color.white.opacity(0.16),
                textPrimary: Color(red: 0.96, green: 0.97, blue: 1.0),
                textSecondary: Color.white.opacity(0.65),
                accent: brandPurple,
                accentBright: brandPurpleBright,
                emerald: Color(red: 0.204, green: 0.827, blue: 0.600),
                danger: Color(red: 0.973, green: 0.443, blue: 0.443)
            )
        }

        return JYPalette(
            isDark: true,
            isAmoled: false,
            bgTop: Color(red: 0.051, green: 0.043, blue: 0.114),
            bgBottom: Color(red: 0.031, green: 0.043, blue: 0.078),
            cardBg: Color.white.opacity(0.07),
            cardSubtle: Color.white.opacity(0.06),
            border: Color.white.opacity(0.12),
            textPrimary: Color(red: 0.96, green: 0.97, blue: 1.0),
            textSecondary: Color(red: 0.86, green: 0.90, blue: 0.98).opacity(0.64),
            accent: brandPurple,
            accentBright: brandPurpleBright,
            emerald: Color(red: 0.204, green: 0.827, blue: 0.600),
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
                    .strokeBorder(palette.border, lineWidth: 1.0)
            )
            .shadow(color: Color.black.opacity(palette.isDark ? 0.0 : 0.05), radius: 12, y: 4)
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
            arc1.move(to: pt(352, 308))
            arc1.addQuadCurve(to: pt(672, 308), control: pt(512, 214))
            ctx.stroke(arc1, with: .color(.white.opacity(0.62)), style: StrokeStyle(lineWidth: 34 * s, lineCap: .round))

            var arc2 = Path()
            arc2.move(to: pt(424, 374))
            arc2.addQuadCurve(to: pt(600, 374), control: pt(512, 318))
            ctx.stroke(arc2, with: .color(.white.opacity(0.92)), style: StrokeStyle(lineWidth: 30 * s, lineCap: .round))

            var wing = Path()
            wing.move(to: pt(216, 446))
            wing.addLine(to: pt(434, 446))
            wing.addLine(to: pt(512, 586))
            wing.addLine(to: pt(590, 446))
            wing.addLine(to: pt(808, 446))
            wing.addLine(to: pt(732, 544))
            wing.addLine(to: pt(626, 544))
            wing.addLine(to: pt(512, 746))
            wing.addLine(to: pt(398, 544))
            wing.addLine(to: pt(292, 544))
            wing.closeSubpath()
            ctx.fill(wing, with: .color(.white))

            let dot = Path(ellipseIn: CGRect(x: 484 * s, y: 428 * s, width: 56 * s, height: 56 * s))
            ctx.fill(dot, with: .color(.white))
        }
        .frame(width: size, height: size)
    }
}

// MARK: - Haptics & Long-Press Tips (Parity with Android v1.16.1+)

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
                .fill(palette.isDark ? Color(red: 0.08, green: 0.11, blue: 0.18).opacity(0.96) : Color.white.opacity(0.97))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 18, style: .continuous)
                .strokeBorder(palette.accentBright.opacity(0.45), lineWidth: 1.2)
        )
        .shadow(color: Color.black.opacity(palette.isDark ? 0.45 : 0.18), radius: 22, y: 10)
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
