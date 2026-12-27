package com.carcast.telemetry

import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.hypot
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.tan

/**
 * 纯 Kotlin 车辆实时状态与气压海拔推算引擎（支持 JVM 单元测试）。
 *
 * 通过手机传感器（旋转矢量/重力、线性加速度、气压计、可选 GPS）结合车内摆放归零标定，
 * 推算指南针航向、标准气压海拔、坡度百分比、车身侧倾、纵横向 G 值、路面颠簸度与实时行驶状态。
 */
object VehicleTelemetryMath {

    const val STANDARD_SEA_LEVEL_HPA = 1013.25f

    data class Calibration(
        val pitchZeroDeg: Float = 0f,
        val rollZeroDeg: Float = 0f,
        val seaLevelPressureHpa: Float = STANDARD_SEA_LEVEL_HPA
    )

    data class RawMotionSample(
        val longitudinalG: Float,   // +加速 / -制动
        val lateralG: Float,        // +右倾/左弯 / -左倾/右弯
        val verticalRmsG: Float,    // 垂直轴抖动均方根
        val pitchDeg: Float,        // 相对水平归零后的俯仰角（+上坡 / -下坡）
        val speedKmh: Float?        // 可选 GPS 车速
    )

    enum class DrivingState(val code: String, val label: String) {
        PARKED("parked", "停驻待机"),
        CRUISING("cruising", "平稳巡航"),
        ACCELERATING("accelerating", "加速推进"),
        BRAKING("braking", "制动减速"),
        CORNERING_LEFT("cornering_left", "左转过弯"),
        CORNERING_RIGHT("cornering_right", "右转过弯"),
        CLIMBING("climbing", "上坡攀升"),
        DESCENDING("descending", "下坡滑行")
    }

    enum class RoadSurface(val code: String, val label: String) {
        SMOOTH("smooth", "路面平稳"),
        MODERATE("moderate", "轻微起伏"),
        ROUGH("rough", "颠簸路段")
    }

    enum class PressureTrend(val code: String, val label: String) {
        RISING("rising", "气压上升"),
        STEADY("steady", "气压稳定"),
        FALLING("falling", "气压下降")
    }

    /**
     * 标准国际大气（ISA）气压海拔公式：由当前气压 (hPa) 与海平面参考气压 QNH 推算海拔 (m)。
     */
    fun pressureToAltitudeMeters(
        pressureHpa: Float,
        seaLevelHpa: Float = STANDARD_SEA_LEVEL_HPA
    ): Float {
        if (pressureHpa <= 10f || seaLevelHpa <= 10f) return 0f
        val ratio = (pressureHpa / seaLevelHpa).toDouble().coerceIn(0.01, 2.0)
        return (44330.0 * (1.0 - ratio.pow(1.0 / 5.255))).toFloat()
    }

    /**
     * 已知参考海拔（如 GPS 海拔或路牌海拔）反推本地海平面修正气压 QNH (hPa)。
     */
    fun seaLevelPressureFromKnownAltitude(pressureHpa: Float, knownAltitudeMeters: Float): Float {
        if (pressureHpa <= 10f) return STANDARD_SEA_LEVEL_HPA
        val factor = (1.0 - knownAltitudeMeters.toDouble() / 44330.0).coerceIn(0.1, 1.5)
        return (pressureHpa / factor.pow(5.255)).toFloat().coerceIn(850f, 1100f)
    }

    /**
     * 归一化航向角至 [0, 360) 并返回 8 方位中文标签。
     */
    fun normalizeAzimuth(deg: Float): Float {
        val m = deg % 360f
        return if (m < 0f) m + 360f else m
    }

    fun cardinalDirection(azimuthDeg: Float): String {
        val norm = normalizeAzimuth(azimuthDeg)
        val dirs = arrayOf("正北", "东北", "正东", "东南", "正南", "西南", "正西", "西北")
        val idx = ((norm + 22.5f) / 45f).toInt() % 8
        return dirs[idx]
    }

    /**
     * 将俯仰角（度）换算为道路坡度百分比（tan(θ) * 100%），限幅 ±100%。
     */
    fun pitchDegToGradePercent(pitchDeg: Float): Float {
        val clamped = pitchDeg.coerceIn(-45f, 45f)
        return (tan(Math.toRadians(clamped.toDouble())) * 100.0).toFloat()
    }

    /**
     * 角度环绕差值（用于航向角 EMA 平滑，避免 359° <-> 1° 跳变）。
     */
    fun smoothAngleDeg(prevDeg: Float, nextDeg: Float, alpha: Float): Float {
        var delta = (nextDeg - prevDeg) % 360f
        if (delta > 180f) delta -= 360f
        if (delta < -180f) delta += 360f
        return normalizeAzimuth(prevDeg + delta * alpha.coerceIn(0.01f, 1f))
    }

    /**
     * 根据纵横向 G 值、垂直抖动、坡度与可选 GPS 车速推算车辆实时动态。
     */
    fun inferDrivingState(sample: RawMotionSample): DrivingState {
        val lon = sample.longitudinalG
        val lat = sample.lateralG
        val totalPlanarG = hypot(lon.toDouble(), lat.toDouble()).toFloat()
        val speed = sample.speedKmh

        // 明确静止：有 GPS 且车速 < 1.5 km/h 且无明显冲击；或无 GPS 且三轴极平稳
        val isStationary = if (speed != null) {
            speed < 1.5f && totalPlanarG < 0.08f
        } else {
            totalPlanarG < 0.045f && sample.verticalRmsG < 0.035f
        }
        if (isStationary) return DrivingState.PARKED

        // 强动态优先：制动 / 加速 / 弯道
        if (lon <= -0.14f) return DrivingState.BRAKING
        if (lon >= 0.14f) return DrivingState.ACCELERATING
        if (abs(lat) >= 0.14f) {
            return if (lat > 0f) DrivingState.CORNERING_LEFT else DrivingState.CORNERING_RIGHT
        }

        // 明显坡道
        if (sample.pitchDeg >= 3.5f) return DrivingState.CLIMBING
        if (sample.pitchDeg <= -3.5f) return DrivingState.DESCENDING

        return DrivingState.CRUISING
    }

    fun inferRoadSurface(verticalRmsG: Float): RoadSurface {
        return when {
            verticalRmsG >= 0.14f -> RoadSurface.ROUGH
            verticalRmsG >= 0.06f -> RoadSurface.MODERATE
            else -> RoadSurface.SMOOTH
        }
    }

    fun inferPressureTrend(deltaHpa: Float): PressureTrend {
        return when {
            deltaHpa >= 0.18f -> PressureTrend.RISING
            deltaHpa <= -0.18f -> PressureTrend.FALLING
            else -> PressureTrend.STEADY
        }
    }

    /**
     * 从设备重力向量 (gx, gy, gz) 计算原始俯仰角与侧倾角（度），适配平放或支架立放。
     */
    fun gravityToPitchRollDeg(gx: Float, gy: Float, gz: Float): Pair<Float, Float> {
        val pitch = Math.toDegrees(atan2(gy.toDouble(), hypot(gx.toDouble(), gz.toDouble()))).toFloat()
        val roll = Math.toDegrees(atan2(-gx.toDouble(), gz.toDouble())).toFloat()
        return pitch to roll
    }

    fun round1(v: Float): Float = (v * 10f).roundToInt() / 10f
    fun round2(v: Float): Float = (v * 100f).roundToInt() / 100f
}
