import CryptoKit
import Foundation

public enum PinCheckResult: Equatable, Sendable {
    case allowed
    case denied(remainingAttempts: Int)
    case locked(retryAfterSeconds: Int)
}

/// 6-digit LAN PIN verifier with constant-time compare and per-IP brute-force lockout.
public final class SecurityGuard: @unchecked Sendable {
    private struct AttemptState {
        var failures: Int = 0
        var lockedUntil: Date?
    }

    private let lock = NSLock()
    private var states: [String: AttemptState] = [:]
    private let maxFailures = 5
    private let lockDuration: TimeInterval = 60

    public init() {}

    public static func generatePin(digits: Int = 6) -> String {
        var result = ""
        for _ in 0..<digits {
            result.append(String(Int.random(in: 0...9)))
        }
        return result
    }

    public static func constantTimeEquals(_ a: String, _ b: String) -> Bool {
        let aBytes = Array(a.utf8)
        let bBytes = Array(b.utf8)
        if aBytes.count != bBytes.count { return false }
        var diff: UInt8 = 0
        for i in 0..<aBytes.count {
            diff |= aBytes[i] ^ bBytes[i]
        }
        return diff == 0
    }

    public static func webSocketAcceptKey(for clientKey: String) -> String {
        let guid = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
        let combined = Data((clientKey.trimmingCharacters(in: .whitespacesAndNewlines) + guid).utf8)
        let digest = Insecure.SHA1.hash(data: combined)
        return Data(digest).base64EncodedString()
    }

    public func lockRemainingSeconds(for ip: String) -> Int {
        lock.lock()
        defer { lock.unlock() }
        guard let until = states[ip]?.lockedUntil else { return 0 }
        let rem = Int(ceil(until.timeIntervalSinceNow))
        if rem <= 0 {
            states[ip]?.lockedUntil = nil
            states[ip]?.failures = 0
            return 0
        }
        return rem
    }

    public func verifyPin(ip: String, provided: String?, expected: String) -> PinCheckResult {
        lock.lock()
        defer { lock.unlock() }

        var st = states[ip] ?? AttemptState()
        if let until = st.lockedUntil {
            let rem = Int(ceil(until.timeIntervalSinceNow))
            if rem > 0 {
                return .locked(retryAfterSeconds: rem)
            }
            st.lockedUntil = nil
            st.failures = 0
        }

        if let provided, !provided.isEmpty, Self.constantTimeEquals(provided, expected) {
            st.failures = 0
            st.lockedUntil = nil
            states[ip] = st
            return .allowed
        }

        st.failures += 1
        if st.failures >= maxFailures {
            st.lockedUntil = Date().addingTimeInterval(lockDuration)
            states[ip] = st
            return .locked(retryAfterSeconds: Int(lockDuration))
        }

        states[ip] = st
        return .denied(remainingAttempts: max(0, maxFailures - st.failures))
    }
}
