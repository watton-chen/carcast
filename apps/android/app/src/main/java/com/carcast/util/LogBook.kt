package com.carcast.util

import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * 轻量脱敏诊断日志环形缓冲（上限 600 条）：
 * 自动屏蔽安全码 PIN 与会话凭证，支持在「我的与安全」一键查看、复制或系统分享导出。
 */
object LogBook {
    private const val MAX_ENTRIES = 600
    private val entries = ArrayDeque<String>(MAX_ENTRIES)
    private val pinRegex = Regex("(?i)(pin|carcast_pin|X-CarCast-Pin|token)\\s*[=:]\\s*[^\\s,&;\"'}]+")

    @Synchronized
    fun redact(raw: String): String {
        return pinRegex.replace(raw) { m -> "${m.groupValues[1]}=[REDACTED]" }
    }

    @Synchronized
    fun log(level: String, tag: String, message: String) {
        val ts = SimpleDateFormat("HH:mm:ss.SSS", Locale.US).format(Date())
        val line = "$ts [$level/$tag] ${redact(message)}"
        if (entries.size >= MAX_ENTRIES) {
            entries.removeFirst()
        }
        entries.addLast(line)
    }

    fun i(tag: String, message: String) = log("I", tag, message)
    fun w(tag: String, message: String) = log("W", tag, message)
    fun e(tag: String, message: String, err: Throwable? = null) {
        val suffix = err?.let { " | ${it.javaClass.simpleName}: ${it.message}" } ?: ""
        log("E", tag, "$message$suffix")
    }

    @Synchronized
    fun size(): Int = entries.size

    @Synchronized
    fun clear() {
        entries.clear()
    }

    @Synchronized
    fun snapshotText(header: String = ""): String {
        val sb = StringBuilder()
        if (header.isNotBlank()) {
            sb.append(header.trim()).append('\n')
            sb.append("----------------------------------------\n")
        }
        if (entries.isEmpty()) {
            sb.append("(暂无运行日志)\n")
        } else {
            entries.forEach { sb.append(it).append('\n') }
        }
        return sb.toString()
    }
}
