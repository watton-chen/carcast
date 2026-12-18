import ApplicationServices
import CarCastCore
import CoreGraphics
import Foundation

public final class MacInputController {
    private var isMouseDown = false

    public static func isAccessibilityGranted(prompt: Bool = false) -> Bool {
        let key = kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String
        let options = [key: prompt] as CFDictionary
        return AXIsProcessTrustedWithOptions(options)
    }

    public func handle(_ payload: ControlPayload, targetFrame: CGRect) {
        guard Self.isAccessibilityGranted(prompt: false) else { return }
        guard targetFrame.width > 0, targetFrame.height > 0 else { return }

        switch payload.t {
        case "touch":
            guard let action = payload.action, let nx = payload.x, let ny = payload.y else { return }
            let pt = mapNormalizedToGlobalPoint(nx: nx, ny: ny, frame: targetFrame)
            switch action {
            case "down":
                isMouseDown = true
                postMouse(type: .leftMouseDown, point: pt)
            case "move":
                postMouse(type: isMouseDown ? .leftMouseDragged : .mouseMoved, point: pt)
            case "up":
                isMouseDown = false
                postMouse(type: .leftMouseUp, point: pt)
            default:
                break
            }

        case "wheel":
            let dy = Int32(-(payload.dy ?? 0) / 12.0)
            let dx = Int32(-(payload.dx ?? 0) / 12.0)
            if let ev = CGEvent(scrollWheelEvent2Source: nil, units: .line, wheelCount: 2, wheel1: dy, wheel2: dx, wheel3: 0) {
                ev.post(tap: .cghidEventTap)
            }

        case "key":
            guard let code = payload.code else { return }
            switch code {
            case "ESC", "BACK":
                postKey(53)
            case "SPACE":
                postKey(49)
            default:
                break
            }

        default:
            break
        }
    }

    private func mapNormalizedToGlobalPoint(nx: Double, ny: Double, frame: CGRect) -> CGPoint {
        let clampedX = min(1.0, max(0.0, nx))
        let clampedY = min(1.0, max(0.0, ny))
        return CGPoint(
            x: frame.origin.x + frame.size.width * clampedX,
            y: frame.origin.y + frame.size.height * clampedY
        )
    }

    private func postMouse(type: CGEventType, point: CGPoint) {
        if let ev = CGEvent(mouseEventSource: nil, mouseType: type, mouseCursorPosition: point, mouseButton: .left) {
            ev.post(tap: .cghidEventTap)
        }
    }

    private func postKey(_ keyCode: CGKeyCode) {
        if let down = CGEvent(keyboardEventSource: nil, virtualKey: keyCode, keyDown: true),
           let up = CGEvent(keyboardEventSource: nil, virtualKey: keyCode, keyDown: false) {
            down.post(tap: .cghidEventTap)
            up.post(tap: .cghidEventTap)
        }
    }
}
