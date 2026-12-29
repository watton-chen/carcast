package com.carcast.server

import com.carcast.model.AppPreferences

/**
 * 纯 JVM 可测的车载蓝牙无感感应匹配与下车宽限期停服策略。
 */
object CarBluetoothPolicy {
    const val DISCONNECT_GRACE_MS = 30_000L

    private val CAR_NAME_KEYWORDS = listOf(
        "极越", "jiyue", "robo", "jidu", "集度", "carbt", "car_bt", "mycar", "geely"
    )

    fun normalizeAddress(raw: String?): String = raw?.trim()?.uppercase().orEmpty()

    fun isLikelyCarDeviceName(name: String?): Boolean {
        val n = name?.trim().orEmpty()
        if (n.isEmpty()) return false
        return CAR_NAME_KEYWORDS.any { n.contains(it, ignoreCase = true) }
    }

    /**
     * 判断当前连接/断开的蓝牙设备是否命中用户配置的爱车蓝牙：
     * 1. 若用户已显式绑定爱车 MAC 地址，则严格按 MAC 匹配（零误触耳机/手表）；
     * 2. 若开启蓝牙感应但尚未手动绑定特定设备，则按极越/车载蓝牙关键词兜底匹配。
     */
    fun matchesTargetCar(
        prefs: AppPreferences,
        deviceAddress: String?,
        deviceName: String?
    ): Boolean {
        if (!prefs.autoStartOnCarBluetooth) return false
        val pinned = normalizeAddress(prefs.carBluetoothAddress)
        val candidate = normalizeAddress(deviceAddress)
        if (pinned.isNotEmpty()) {
            return candidate.isNotEmpty() && candidate == pinned
        }
        return isLikelyCarDeviceName(deviceName)
    }

    /**
     * 断开爱车蓝牙 30 秒宽限期结束后，是否应自动停止互联服务以省电。
     */
    fun shouldAutoStopAfterGrace(
        prefs: AppPreferences,
        connectedClients: Int,
        casting: Boolean,
        carLinkActive: Boolean
    ): Boolean {
        if (!prefs.autoStartOnCarBluetooth || !prefs.autoStopOnCarBluetoothDisconnect) return false
        return connectedClients <= 0 && !casting && !carLinkActive
    }
}
