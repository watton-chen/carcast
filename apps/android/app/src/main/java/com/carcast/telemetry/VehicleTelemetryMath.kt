package com.carcast.telemetry

import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.hypot
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.tan

/**
 * 纯 Kotlin 车辆多传感器实时状态与物理推算引擎（支持 JVM 单元测试）。
 *
 * 覆盖能力：
 * 1. 3D 手机安装姿态（平放 / 竖屏支架 / 横屏支架）到车体坐标系 (Forward / Right / Up) 映射
 * 2. 标准国际大气（ISA）气压海拔、GPS 已知海拔反推 QNH 基准气压、气压趋势与隧道微压差脉冲检测
 * 3. 指南针航向平滑与车内强磁干扰检测（µT）
 * 4. 陀螺仪偏航角速度（°/s）与实时转弯半径估算（m）
 * 5. 四向极限 G 值包络、Jerk 冲击度与 0–100 平顺/防晕车驾驶评分、颠簸冲击计数
 * 6. 环境光（Lux）+ 压差联动隧道/地库识别
 * 7. BOOST 模式 0–60 / 0–100 km/h 自动弹射起步计时状态机
 */
object VehicleTelemetryMath {

    const val STANDARD_SEA_LEVEL_HPA = 1013.25f

    enum class MountMode(val code: String, val label: String) {
        FLAT("flat", "中控平放"),
        PORTRAIT("portrait", "竖屏支架"),
        LANDSCAPE("landscape", "横屏支架");

        companion object {
            fun fromCode(raw: String?): MountMode =
                entries.firstOrNull { it.code.equals(raw?.trim(), ignoreCase = true) } ?: FLAT
        }
    }

    data class VehicleAxes(
        val forward: Float,
        val right: Float,
        val up: Float
    )

    data class Calibration(
        val mountMode: MountMode = MountMode.FLAT,
        val pitchZeroDeg: Float = 0f,
        val rollZeroDeg: Float = 0f,
        val seaLevelPressureHpa: Float = STANDARD_SEA_LEVEL_HPA
    )

    data class RawMotionSample(
        val longitudinalG: Float,   // +加速 / -制动
        val lateralG: Float,        // +右倾/左弯 / -左倾/右弯
        val verticalRmsG: Float,    // 垂直轴抖动均方根
        val pitchDeg: Float,        // 相对水平归零后的俯仰角（+上坡 / -下坡）
        val speedKmh: Float?,       // 可选 GPS 车速
        val inTunnel: Boolean = false
    )

    enum class DrivingState(val code: String, val label: String) {
        PARKED("parked", "停驻待机"),
        CRUISING("cruising", "平稳巡航"),
        ACCELERATING("accelerating", "加速推进"),
        BRAKING("braking", "制动减速"),
        CORNERING_LEFT("cornering_left", "左转过弯"),
        CORNERING_RIGHT("cornering_right", "右转过弯"),
        CLIMBING("climbing", "上坡攀升"),
        DESCENDING("descending", "下坡滑行"),
        TUNNEL("tunnel", "隧道通行")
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

    enum class MagneticHealth(val code: String, val label: String) {
        NORMAL("normal", "磁场正常"),
        WEAK("weak", "磁场偏弱"),
        INTERFERENCE("interference", "强磁干扰")
    }

    enum class LightingScene(val code: String, val label: String) {
        BRIGHT("bright", "晴朗日间"),
        INDOOR("indoor", "柔和光线"),
        DUSK("dusk", "傍晚暗光"),
        TUNNEL("tunnel", "隧道 / 地库")
    }

    enum class LaunchPhase(val code: String, val label: String) {
        IDLE("idle", "行驶中"),
        ARMED("armed", "弹射待命"),
        RUNNING("running", "全力加速中"),
        FINISHED("finished", "冲线完成")
    }

    data class LaunchTimerSnapshot(
        val phase: LaunchPhase = LaunchPhase.IDLE,
        val elapsedSec: Float = 0f,
        val split0To60Sec: Float? = null,
        val split0To100Sec: Float? = null,
        val best0To60Sec: Float? = null,
        val best0To100Sec: Float? = null,
        val estimatedSpeedKmh: Float = 0f
    )

    /**
     * 将手机传感器原生 (x, y, z) 向量按安装姿态映射到车体标准坐标系 (Forward / Right / Up)。
     * - FLAT（屏幕朝上平放、机头指向车头）：Forward = +Y, Right = +X, Up = +Z
     * - PORTRAIT（屏幕朝驾驶员竖放于支架）：Forward = -Z, Right = +X, Up = +Y
     * - LANDSCAPE（屏幕朝驾驶员横放于支架，顶部朝左）：Forward = -Z, Right = -Y, Up = +X
     */
    fun mapPhoneVectorToVehicle(x: Float, y: Float, z: Float, mode: MountMode): VehicleAxes {
        return when (mode) {
            MountMode.FLAT -> VehicleAxes(forward = y, right = x, up = z)
            MountMode.PORTRAIT -> VehicleAxes(forward = -z, right = x, up = y)
            MountMode.LANDSCAPE -> VehicleAxes(forward = -z, right = -y, up = x)
        }
    }

    /**
     * 根据安装姿态从手机三轴陀螺仪 (gx, gy, gz rad/s) 提取车辆绕垂直轴的偏航角速度 Yaw Rate（°/s）。
     * 正值表示向左转向（逆时针），负值表示向右转向（顺时针）。
     */
    fun mapGyroToYawRateDegPerSec(gxRad: Float, gyRad: Float, gzRad: Float, mode: MountMode): Float {
        val upRad = mapPhoneVectorToVehicle(gxRad, gyRad, gzRad, mode).up
        return Math.toDegrees(upRad.toDouble()).toFloat()
    }

    /**
     * 由车速 (km/h) 与偏航角速度 (°/s) 估算瞬时转弯半径 (m)：R = v / ω。
     * 直行或低速（|ω| < 2.5 °/s 或 v < 5 km/h）返回 null。
     */
    fun yawRateToTurnRadiusMeters(speedKmh: Float?, yawRateDegPerSec: Float): Float? {
        val vKmh = speedKmh ?: return null
        if (vKmh < 5f || abs(yawRateDegPerSec) < 2.5f) return null
        val vMs = vKmh / 3.6f
        val omegaRad = Math.toRadians(abs(yawRateDegPerSec).toDouble()).toFloat()
        if (omegaRad <= 1e-4f) return null
        val radius = vMs / omegaRad
        return radius.coerceIn(3f, 999f)
    }

    /**
     * 计算 0–100 平顺/防晕车驾驶评分（综合 Jerk 冲击度与垂直颠簸 RMS）。
     */
    fun computeSmoothnessScore(jerkMps3: Float, verticalRmsG: Float): Int {
        val jerkPenalty = (abs(jerkMps3) * 8.5f).coerceIn(0f, 55f)
        val bumpPenalty = (verticalRmsG * 140f).coerceIn(0f, 35f)
        return (100f - jerkPenalty - bumpPenalty).roundToInt().coerceIn(20, 100)
    }

    /**
     * 地磁场健康度判别（地球正常磁场 25–65 µT，车内无线充/电机强干扰通常 >80 µT）。
     */
    fun inferMagneticHealth(fieldMicroTesla: Float): MagneticHealth {
        return when {
            fieldMicroTesla > 80f -> MagneticHealth.INTERFERENCE
            fieldMicroTesla < 18f -> MagneticHealth.WEAK
            else -> MagneticHealth.NORMAL
        }
    }

    /**
     * 环境光照（Lux）与短时压差脉冲联合识别日间 / 暗光 / 隧道地库场景。
     */
    fun inferLightingScene(lux: Float?, pressurePulseHpa: Float): LightingScene {
        val l = lux ?: return LightingScene.INDOOR
        return when {
            l < 18f -> LightingScene.TUNNEL
            l < 65f && abs(pressurePulseHpa) >= 0.08f -> LightingScene.TUNNEL
            l < 80f -> LightingScene.DUSK
            l < 600f -> LightingScene.INDOOR
            else -> LightingScene.BRIGHT
        }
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
     * 根据纵横向 G 值、垂直抖动、坡度、隧道态与可选 GPS 车速推算车辆实时动态。
     */
    fun inferDrivingState(sample: RawMotionSample): DrivingState {
        val lon = sample.longitudinalG
        val lat = sample.lateralG
        val totalPlanarG = hypot(lon.toDouble(), lat.toDouble()).toFloat()
        val speed = sample.speedKmh

        val isStationary = if (speed != null) {
            speed < 1.8f && totalPlanarG < 0.08f
        } else {
            totalPlanarG < 0.055f && sample.verticalRmsG < 0.04f
        }
        if (isStationary) return DrivingState.PARKED

        if (lon <= -0.18f) return DrivingState.BRAKING
        if (lon >= 0.18f) return DrivingState.ACCELERATING
        if (abs(lat) >= 0.20f) {
            return if (lat > 0f) DrivingState.CORNERING_LEFT else DrivingState.CORNERING_RIGHT
        }
        if (sample.inTunnel) return DrivingState.TUNNEL
        if (sample.pitchDeg >= 4.5f) return DrivingState.CLIMBING
        if (sample.pitchDeg <= -4.5f) return DrivingState.DESCENDING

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
     * 从车体坐标系重力向量 (forward, right, up) 计算车身俯仰角与侧倾角（度）。
     */
    fun vehicleGravityToPitchRollDeg(forward: Float, right: Float, up: Float): Pair<Float, Float> {
        val pitch = Math.toDegrees(atan2(forward.toDouble(), hypot(right.toDouble(), up.toDouble()))).toFloat()
        val roll = Math.toDegrees(atan2(-right.toDouble(), up.toDouble())).toFloat()
        return pitch to roll
    }

    fun gravityToPitchRollDeg(gx: Float, gy: Float, gz: Float): Pair<Float, Float> =
        vehicleGravityToPitchRollDeg(forward = gy, right = gx, up = gz)

    fun round1(v: Float): Float = (v * 10f).roundToInt() / 10f
    fun round2(v: Float): Float = (v * 100f).roundToInt() / 100f

    /**
     * GPS + 线性加速度计互补滤波与短时航位推算（Dead Reckoning）：
     * - 正常行驶（1Hz GPS）：在每次 50Hz IMU 回调时用纵向加速度积分预测车速，GPS 到达时按精度权重互补纠偏并缓慢学习加速度零偏（抵消坡度/支架微偏），消除 1Hz 阶梯跳变；
     * - 隧道/高架丢星瞬间（GPS 超 1.5s 未更新）：无缝切入短时航位推算（最长 18s，8s 后渐进施加轻微滚动阻力防发散），保证 100ms 级顺滑车速与 0–60 / 0–100 弹射计时不掉帧、不归零；
     * - 停车静止（ZUPT）：连续 1.2s 低 G 且低抖动时柔和归零，避免等红灯漂移。
     */
    data class FusedSpeedSnapshot(
        val speedKmh: Float? = null,
        val source: String = "none", // "gps_fused" | "dead_reckoning" | "none"
        val deadReckoningSec: Float = 0f,
        val accelBiasG: Float = 0f
    )

    class ComplementarySpeedFusion {
        private var initialized = false
        private var fusedSpeedKmh = 0f
        private var accelBiasG = 0f
        private var lastPredictMs = 0L
        private var lastGpsFixMs = 0L
        private var stationarySinceMs = 0L
        private var lastGpsSpeedKmh = 0f

        fun reset() {
            initialized = false
            fusedSpeedKmh = 0f
            accelBiasG = 0f
            lastPredictMs = 0L
            lastGpsFixMs = 0L
            stationarySinceMs = 0L
            lastGpsSpeedKmh = 0f
        }

        fun predict(
            nowMs: Long,
            longitudinalG: Float,
            lateralG: Float,
            verticalRmsG: Float,
            inTunnel: Boolean = false
        ): FusedSpeedSnapshot {
            if (!initialized) {
                lastPredictMs = nowMs
                return FusedSpeedSnapshot()
            }
            val dtSec = if (lastPredictMs > 0L) {
                ((nowMs - lastPredictMs) / 1000f).coerceIn(0f, 0.25f)
            } else {
                0f
            }
            lastPredictMs = nowMs

            val gpsAgeMs = if (lastGpsFixMs > 0L) (nowMs - lastGpsFixMs).coerceAtLeast(0L) else Long.MAX_VALUE
            if (gpsAgeMs > MAX_DEAD_RECKONING_MS) {
                // 超长无星（>18s）平缓退回未知，避免长隧道积分漂移
                initialized = false
                fusedSpeedKmh = 0f
                return FusedSpeedSnapshot()
            }

            // 1. 零速锁止检测（ZUPT）
            val planarG = hypot(longitudinalG.toDouble(), lateralG.toDouble()).toFloat()
            val seemsStill = planarG < 0.032f && verticalRmsG < 0.028f && fusedSpeedKmh < 8f
            if (seemsStill) {
                if (stationarySinceMs == 0L) stationarySinceMs = nowMs
                if (nowMs - stationarySinceMs >= ZUPT_HOLD_MS) {
                    fusedSpeedKmh *= 0.72f
                    if (fusedSpeedKmh < 0.3f) fusedSpeedKmh = 0f
                    accelBiasG = (accelBiasG * 0.94f + longitudinalG * 0.06f).coerceIn(-0.18f, 0.18f)
                }
            } else {
                stationarySinceMs = 0L
            }

            // 2. 扣除零偏与微振死区后执行 50Hz 航位积分
            val correctedG = longitudinalG - accelBiasG
            val cleanG = if (abs(correctedG) < 0.025f) 0f else correctedG
            if (dtSec > 0f && !(seemsStill && stationarySinceMs > 0L && nowMs - stationarySinceMs >= ZUPT_HOLD_MS)) {
                fusedSpeedKmh = (fusedSpeedKmh + cleanG * 9.80665f * dtSec * 3.6f).coerceIn(0f, 280f)
                // 丢星超过 8 秒后施加极轻阻尼防止长隧道速度发散
                if (gpsAgeMs > 8000L && abs(cleanG) < 0.05f) {
                    val decay = (1f - 0.015f * dtSec).coerceIn(0.95f, 1f)
                    fusedSpeedKmh *= decay
                }
            }

            return snapshot(nowMs, inTunnel)
        }

        fun correctWithGps(
            nowMs: Long,
            gpsSpeedKmh: Float,
            accuracyMeters: Float? = null,
            launchRunning: Boolean = false,
            inTunnel: Boolean = false
        ): FusedSpeedSnapshot {
            val cleanGps = gpsSpeedKmh.coerceIn(0f, 280f)
            val acc = accuracyMeters ?: 8f
            if (acc > 35f && initialized) {
                // 极差漂移定位直接忽略，继续用短时航位推算过渡
                return snapshot(nowMs, inTunnel)
            }
            if (!initialized) {
                initialized = true
                fusedSpeedKmh = cleanGps
                lastGpsSpeedKmh = cleanGps
                lastGpsFixMs = nowMs
                lastPredictMs = nowMs
                return snapshot(nowMs, inTunnel)
            }

            val dtGpsSec = ((nowMs - lastGpsFixMs) / 1000f).coerceIn(0.2f, 5.0f)
            val errKmh = fusedSpeedKmh - cleanGps
            // 弹射计时进行中降低 GPS 阶梯权重，避免 1Hz 延迟拖慢实时速度曲线
            val baseAlpha = when {
                launchRunning -> 0.24f
                acc <= 6f -> 0.48f
                acc <= 15f -> 0.36f
                else -> 0.22f
            }
            // 若误差超过 12 km/h（例如刚出长隧道重新锁星）或 GPS 明确停稳（<0.8 km/h），加快平滑收敛
            val alpha = when {
                cleanGps < 0.8f && abs(errKmh) < 15f -> 0.78f
                abs(errKmh) > 12f -> maxOf(baseAlpha, 0.55f)
                else -> baseAlpha
            }
            fusedSpeedKmh = (fusedSpeedKmh * (1f - alpha) + cleanGps * alpha).coerceIn(0f, 280f)

            // 缓慢自适应加速度零偏（抵消路面微坡或手机安装角偏移）
            val impliedBiasG = (errKmh / 3.6f) / (9.80665f * dtGpsSec)
            accelBiasG = (accelBiasG + impliedBiasG * 0.06f).coerceIn(-0.18f, 0.18f)

            lastGpsSpeedKmh = cleanGps
            lastGpsFixMs = nowMs
            return snapshot(nowMs, inTunnel)
        }

        fun snapshot(nowMs: Long, inTunnel: Boolean = false): FusedSpeedSnapshot {
            if (!initialized) return FusedSpeedSnapshot()
            val gpsAgeMs = if (lastGpsFixMs > 0L) (nowMs - lastGpsFixMs).coerceAtLeast(0L) else Long.MAX_VALUE
            if (gpsAgeMs > MAX_DEAD_RECKONING_MS) {
                return FusedSpeedSnapshot()
            }
            val isDr = inTunnel || gpsAgeMs > GPS_DR_THRESHOLD_MS
            val drSec = if (gpsAgeMs > GPS_DR_THRESHOLD_MS) round1(gpsAgeMs / 1000f) else 0f
            return FusedSpeedSnapshot(
                speedKmh = round1(fusedSpeedKmh),
                source = if (isDr) "dead_reckoning" else "gps_fused",
                deadReckoningSec = drSec,
                accelBiasG = round2(accelBiasG)
            )
        }

        companion object {
            private const val GPS_DR_THRESHOLD_MS = 1500L
            private const val MAX_DEAD_RECKONING_MS = 18_000L
            private const val ZUPT_HOLD_MS = 1200L
        }
    }

    /**
     * BOOST 模式 0–60 / 0–100 km/h 自动弹射起步状态机（纯状态机，可在 JVM 单测中逐帧验证）。
     * - 有 GPS 时直接使用 GPS 车速，同时短时结合纵向 G 积分平滑；
     * - 无 GPS 时使用纵向加速度积分估算车速（短距加速演示/参考）。
     */
    class LaunchTimerStateMachine {
        private var phase: LaunchPhase = LaunchPhase.IDLE
        private var startTimeMs: Long = 0L
        private var lastTickMs: Long = 0L
        private var elapsedSec: Float = 0f
        private var split60: Float? = null
        private var split100: Float? = null
        private var best60: Float? = null
        private var best100: Float? = null
        private var estSpeedKmh: Float = 0f

        fun arm() {
            phase = LaunchPhase.ARMED
            startTimeMs = 0L
            lastTickMs = 0L
            elapsedSec = 0f
            split60 = null
            split100 = null
            estSpeedKmh = 0f
        }

        fun resetAll() {
            phase = LaunchPhase.IDLE
            startTimeMs = 0L
            lastTickMs = 0L
            elapsedSec = 0f
            split60 = null
            split100 = null
            best60 = null
            best100 = null
            estSpeedKmh = 0f
        }

        fun update(nowMs: Long, longitudinalG: Float, gpsSpeedKmh: Float?): LaunchTimerSnapshot {
            val dtSec = if (lastTickMs > 0L) ((nowMs - lastTickMs) / 1000f).coerceIn(0f, 0.5f) else 0f
            lastTickMs = nowMs

            val isStationary = if (gpsSpeedKmh != null) {
                gpsSpeedKmh < 2.0f && abs(longitudinalG) < 0.08f
            } else {
                abs(longitudinalG) < 0.06f && estSpeedKmh < 2.0f
            }

            when (phase) {
                LaunchPhase.IDLE, LaunchPhase.FINISHED -> {
                    if (isStationary) {
                        phase = LaunchPhase.ARMED
                        elapsedSec = 0f
                        estSpeedKmh = 0f
                    }
                }

                LaunchPhase.ARMED -> {
                    val launchTriggered = longitudinalG >= 0.20f || (gpsSpeedKmh != null && gpsSpeedKmh >= 4.0f)
                    if (launchTriggered) {
                        phase = LaunchPhase.RUNNING
                        startTimeMs = nowMs
                        elapsedSec = 0f
                        split60 = null
                        split100 = null
                        estSpeedKmh = gpsSpeedKmh ?: (longitudinalG.coerceAtLeast(0f) * 9.80665f * dtSec * 3.6f)
                    }
                }

                LaunchPhase.RUNNING -> {
                    elapsedSec = ((nowMs - startTimeMs) / 1000f).coerceAtLeast(0f)
                    if (gpsSpeedKmh != null) {
                        estSpeedKmh = gpsSpeedKmh
                    } else {
                        estSpeedKmh = (estSpeedKmh + longitudinalG * 9.80665f * dtSec * 3.6f).coerceIn(0f, 260f)
                    }

                    if (split60 == null && estSpeedKmh >= 60f) {
                        split60 = round2(elapsedSec)
                        if (best60 == null || split60!! < best60!!) best60 = split60
                    }
                    if (split100 == null && estSpeedKmh >= 100f) {
                        split100 = round2(elapsedSec)
                        if (best100 == null || split100!! < best100!!) best100 = split100
                        phase = LaunchPhase.FINISHED
                    } else if (elapsedSec > 18f || (elapsedSec > 1.5f && longitudinalG < -0.18f)) {
                        // 超时或中途重刹中止本轮计时
                        phase = LaunchPhase.FINISHED
                    }
                }
            }

            return LaunchTimerSnapshot(
                phase = phase,
                elapsedSec = round2(elapsedSec),
                split0To60Sec = split60,
                split0To100Sec = split100,
                best0To60Sec = best60,
                best0To100Sec = best100,
                estimatedSpeedKmh = round1(estSpeedKmh)
            )
        }
    }
}
