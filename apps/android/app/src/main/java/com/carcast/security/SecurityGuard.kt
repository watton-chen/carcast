package com.carcast.security

import java.net.URI
import java.security.SecureRandom
import java.util.concurrent.ConcurrentHashMap

sealed class PinCheckResult {
    data object Allowed : PinCheckResult()
    data class Denied(val remainingAttempts: Int) : PinCheckResult()
    data class Locked(val retryAfterSeconds: Int) : PinCheckResult()
}

/**
 * 局域网安全访问守卫：
 * - 6 位随机安全码生成与常量时间比对（防时序攻击）
 * - 按客户端 IP 防爆破限流（连续 5 次错误锁定 30 秒）
 * - WebSocket 同源校验（防跨站 WebSocket 劫持 CSWSH）
 */
class SecurityGuard(
    private val maxFailures: Int = 5,
    private val lockDurationMs: Long = 30_000L,
    private val nowProvider: () -> Long = { System.currentTimeMillis() }
) {
    private data class FailureRecord(var count: Int = 0, var lockedUntilMs: Long = 0L)

    private val failures = ConcurrentHashMap<String, FailureRecord>()

    fun verifyPin(clientKey: String, providedPin: String?, expectedPin: String): PinCheckResult {
        val now = nowProvider()
        val rec = failures.computeIfAbsent(clientKey) { FailureRecord() }
        synchronized(rec) {
            if (rec.lockedUntilMs > now) {
                val secs = ((rec.lockedUntilMs - now + 999L) / 1000L).toInt().coerceAtLeast(1)
                return PinCheckResult.Locked(secs)
            }
            if (rec.lockedUntilMs > 0L && rec.lockedUntilMs <= now) {
                rec.count = 0
                rec.lockedUntilMs = 0L
            }
            val candidate = providedPin?.trim().orEmpty()
            if (expectedPin.isNotEmpty() && constantTimeEquals(candidate, expectedPin)) {
                rec.count = 0
                rec.lockedUntilMs = 0L
                return PinCheckResult.Allowed
            }
            rec.count += 1
            if (rec.count >= maxFailures) {
                rec.lockedUntilMs = now + lockDurationMs
                return PinCheckResult.Locked((lockDurationMs / 1000L).toInt())
            }
            return PinCheckResult.Denied((maxFailures - rec.count).coerceAtLeast(1))
        }
    }

    fun lockRemainingSeconds(clientKey: String): Int {
        val now = nowProvider()
        val rec = failures[clientKey] ?: return 0
        synchronized(rec) {
            if (rec.lockedUntilMs <= now) return 0
            return ((rec.lockedUntilMs - now + 999L) / 1000L).toInt().coerceAtLeast(1)
        }
    }

    fun reset(clientKey: String) {
        failures.remove(clientKey)
    }

    companion object {
        private val random = SecureRandom()

        fun generatePin(digits: Int = 6): String {
            val sb = StringBuilder(digits)
            repeat(digits) { sb.append(random.nextInt(10)) }
            return sb.toString()
        }

        fun constantTimeEquals(a: String, b: String): Boolean {
            val ab = a.toByteArray(Charsets.UTF_8)
            val bb = b.toByteArray(Charsets.UTF_8)
            var diff = ab.size xor bb.size
            val maxLen = maxOf(ab.size, bb.size)
            for (i in 0 until maxLen) {
                val x = if (i < ab.size) ab[i].toInt() else 0
                val y = if (i < bb.size) bb[i].toInt() else 0
                diff = diff or (x xor y)
            }
            return diff == 0
        }

        /**
         * 校验 WebSocket 握手 Origin 头，阻止跨站网页后台劫持本机控制接口。
         */
        fun isOriginAllowed(originHeader: String?, hostHeader: String?): Boolean {
            if (originHeader.isNullOrBlank()) return true
            val host = hostHeader?.trim()?.lowercase().orEmpty()
            if (host.isEmpty()) return false
            val parsed = runCatching { URI(originHeader.trim()) }.getOrNull() ?: return false
            val originHost = parsed.host?.lowercase() ?: return false
            val originPort = parsed.port
            val originAuthority = if (originPort > 0) "$originHost:$originPort" else originHost
            if (originAuthority == host) return true
            val hostOnly = host.substringBefore(":")
            return originHost == hostOnly
        }
    }
}
