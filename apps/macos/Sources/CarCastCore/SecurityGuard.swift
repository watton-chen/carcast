import Foundation

public enum PinCheckResult: Equatable {
    case allowed
    case denied(remainingAttempts: Int)
    case locked(retryAfterSeconds: Int)
}

public final class SecurityGuard {
    private struct FailureRecord {
        var count: Int = 0
        var lockedUntil: TimeInterval = 0
    }

    private let maxFailures: Int
    private let lockDurationSec: TimeInterval
    private let nowProvider: () -> TimeInterval
    private let lock = NSLock()
    private var failures: [String: FailureRecord] = [:]

    public init(
        maxFailures: Int = 5,
        lockDurationSec: TimeInterval = 30.0,
        nowProvider: @escaping () -> TimeInterval = { Date().timeIntervalSince1970 }
    ) {
        self.maxFailures = maxFailures
        self.lockDurationSec = lockDurationSec
        self.nowProvider = nowProvider
    }

    public func verifyPin(clientKey: String, providedPin: String?, expectedPin: String) -> PinCheckResult {
        lock.lock()
        defer { lock.unlock() }

        let now = nowProvider()
        var rec = failures[clientKey] ?? FailureRecord()

        if rec.lockedUntil > now {
            let secs = max(1, Int(ceil(rec.lockedUntil - now)))
            return .locked(retryAfterSeconds: secs)
        }
        if rec.lockedUntil > 0 && rec.lockedUntil <= now {
            rec.count = 0
            rec.lockedUntil = 0
        }

        let candidate = (providedPin ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        if !expectedPin.isEmpty && Self.constantTimeEquals(candidate, expectedPin) {
            rec.count = 0
            rec.lockedUntil = 0
            failures[clientKey] = rec
            return .allowed
        }

        rec.count += 1
        if rec.count >= maxFailures {
            rec.lockedUntil = now + lockDurationSec
            failures[clientKey] = rec
            return .locked(retryAfterSeconds: Int(lockDurationSec))
        }
        failures[clientKey] = rec
        return .denied(remainingAttempts: max(1, maxFailures - rec.count))
    }

    public func lockRemainingSeconds(clientKey: String) -> Int {
        lock.lock()
        defer { lock.unlock() }
        guard let rec = failures[clientKey] else { return 0 }
        let now = nowProvider()
        guard rec.lockedUntil > now else { return 0 }
        return max(1, Int(ceil(rec.lockedUntil - now)))
    }

    public static func generatePin(digits: Int = 6) -> String {
        var bytes = [UInt8](repeating: 0, count: digits)
        let status = SecRandomCopyBytes(kSecRandomDefault, digits, &bytes)
        if status == errSecSuccess {
            return bytes.map { String($0 % 10) }.joined()
        }
        return (0..<digits).map { _ in String(Int.random(in: 0...9)) }.joined()
    }

    public static func constantTimeEquals(_ a: String, _ b: String) -> Bool {
        let ab = Array(a.utf8)
        let bb = Array(b.utf8)
        var diff = ab.count ^ bb.count
        let maxLen = max(ab.count, bb.count)
        for i in 0..<maxLen {
            let x = i < ab.count ? Int(ab[i]) : 0
            let y = i < bb.count ? Int(bb[i]) : 0
            diff |= (x ^ y)
        }
        return diff == 0
    }

    public static func isOriginAllowed(originHeader: String?, hostHeader: String?) -> Bool {
        guard let rawOrigin = originHeader?.trimmingCharacters(in: .whitespacesAndNewlines), !rawOrigin.isEmpty else {
            return true
        }
        guard let rawHost = hostHeader?.trimmingCharacters(in: .whitespacesAndNewlines).lowercased(), !rawHost.isEmpty else {
            return false
        }
        guard let url = URL(string: rawOrigin), let originHost = url.host?.lowercased() else {
            return false
        }
        let originAuthority = url.port.map { "\(originHost):\($0)" } ?? originHost
        if originAuthority == rawHost { return true }
        let hostOnly = rawHost.split(separator: ":", maxSplits: 1).first.map(String.init) ?? rawHost
        return originHost == hostOnly
    }
}
