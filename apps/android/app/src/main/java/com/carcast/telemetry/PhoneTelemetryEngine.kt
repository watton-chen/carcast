package com.carcast.telemetry

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.BatteryManager
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import androidx.core.content.ContextCompat
import com.carcast.util.LogBook
import kotlinx.serialization.Serializable
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.log10
import kotlin.math.sqrt

@Serializable
data class TelemetrySnapshot(
    val timestampMs: Long,
    val active: Boolean,
    val source: String = "phone_sensors",
    // 安装姿态
    val mountMode: String = "flat",
    val mountModeLabel: String = "中控平放",
    // 指南针与地磁健康度
    val hasCompass: Boolean = false,
    val azimuthDeg: Float = 0f,
    val cardinal: String = "正北",
    val headingSource: String = "magnetic", // "magnetic" | "gps_fused"
    val magneticFieldUt: Float? = null,
    val magneticHealth: String = "normal",
    val magneticHealthLabel: String = "磁场正常",
    // 气压计与海拔
    val hasBarometer: Boolean = false,
    val pressureHpa: Float? = null,
    val seaLevelPressureHpa: Float = VehicleTelemetryMath.STANDARD_SEA_LEVEL_HPA,
    val pressureTrend: String = "steady",
    val pressureTrendLabel: String = "气压稳定",
    val pressurePulseHpa: Float = 0f,
    val altitudeMeters: Float? = null,
    val altitudeSource: String = "none", // "barometer" | "gps" | "none"
    val verticalSpeedMpm: Float = 0f,
    // 车辆姿态 + 陀螺仪偏航
    val hasAttitude: Boolean = false,
    val pitchDeg: Float = 0f,
    val rollDeg: Float = 0f,
    val gradePercent: Float = 0f,
    val hasGyro: Boolean = false,
    val yawRateDegPerSec: Float = 0f,
    val turnRadiusMeters: Float? = null,
    // 实时 G 值、4 向包络、平顺度与悬架波形
    val hasMotion: Boolean = false,
    val longitudinalG: Float = 0f,
    val lateralG: Float = 0f,
    val totalG: Float = 0f,
    val peakG: Float = 0f,
    val peakAccelG: Float = 0f,
    val peakBrakeG: Float = 0f,
    val peakLeftG: Float = 0f,
    val peakRightG: Float = 0f,
    val jerkMps3: Float = 0f,
    val smoothnessScore: Int = 100,
    val verticalRmsG: Float = 0f,
    val bumpCount: Int = 0,
    val suspensionWave: List<Float> = emptyList(),
    val roadSurface: String = "smooth",
    val roadSurfaceLabel: String = "路面平稳",
    // 环境光与隧道场景
    val hasLight: Boolean = false,
    val ambientLux: Float? = null,
    val lightingScene: String = "indoor",
    val lightingSceneLabel: String = "柔和光线",
    val inTunnel: Boolean = false,
    // 舱内热环境（手机电池温度）
    val deviceTempC: Float? = null,
    val deviceCharging: Boolean = false,
    // 可选车厢 NVH 噪音分贝（默认关闭，仅按需算 RMS）
    val nvhEnabled: Boolean = false,
    val cabinNoiseDb: Float? = null,
    // 推算车辆实时状态
    val drivingState: String = "parked",
    val drivingStateLabel: String = "停驻待机",
    // BOOST 弹射起步计时
    val launchPhase: String = "idle",
    val launchPhaseLabel: String = "行驶中",
    val launchElapsedSec: Float = 0f,
    val launch0To60Sec: Float? = null,
    val launch0To100Sec: Float? = null,
    val best0To60Sec: Float? = null,
    val best0To100Sec: Float? = null,
    // 可选 GPS + 线性加速度计互补滤波融合车速（隧道/高架丢星时无缝航位推算）
    val hasGps: Boolean = false,
    val gpsSpeedKmh: Float? = null,
    val fusedSpeedKmh: Float? = null,
    val speedSource: String = "none", // "gps_fused" | "dead_reckoning" | "gps" | "none"
    val deadReckoningSec: Float = 0f,
    val gpsAltitudeMeters: Float? = null,
    val gpsBearingDeg: Float? = null,
    val gpsAccuracyMeters: Float? = null,
    val calibrated: Boolean = false
)

/**
 * 手机端全传感器按需遥测引擎（v2.5.0）：
 * - 零后台常驻耗电：仅在收到 `/api/telemetry` 轮询时启动，连续 8 秒无请求自动注销所有传感器、GPS 与 NVH 采集；
 * - 深度传感器融合：9 轴旋转矢量 + 陀螺仪偏航 + 线性加速度（4 向包络 / Jerk / 悬架波形 / 颠簸计数）
 *   + 磁力计干扰告警 + 气压计与隧道压差 + 环境光隧道感知 + 电池温度 + 可选 GPS & 按需 NVH 声压分贝。
 */
class PhoneTelemetryEngine(context: Context) : SensorEventListener {

    private val appContext = context.applicationContext
    private val sensorManager = appContext.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
    private val locationManager = appContext.getSystemService(Context.LOCATION_SERVICE) as? LocationManager
    private val mainHandler = Handler(Looper.getMainLooper())
    private val lock = Any()

    @Volatile
    private var running = false

    @Volatile
    private var lastAccessElapsedMs = 0L

    private var hasCompass = false
    private var hasBarometer = false
    private var hasAttitude = false
    private var hasMotion = false
    private var hasGyro = false
    private var hasLight = false
    private var hasGpsPermission = false

    private var azimuthInit = false
    private var azimuthDeg = 0f
    private var rawPitchDeg = 0f
    private var rawRollDeg = 0f
    private var yawRateDegPerSec = 0f
    private var gravityVec = floatArrayOf(0f, 0f, 9.80665f)
    private var magVec = FloatArray(3)
    private var magneticFieldUt: Float? = null
    private var hasGravity = false
    private var hasMag = false
    private var hasRotationVector = false

    private var pressureHpa: Float? = null
    private var baselinePressureHpa: Float? = null
    private var shortTermPressureHpa: Float? = null
    private var pressurePulseHpa: Float = 0f
    private var lastAltitudeSampleMeters: Float? = null
    private var lastAltitudeSampleMs: Long = 0L
    private var verticalSpeedMpm: Float = 0f

    private var ambientLux: Float? = null

    private var lonG = 0f
    private var latG = 0f
    private var prevLonG = 0f
    private var prevLatG = 0f
    private var lastMotionElapsedMs = 0L
    private var jerkEma = 0f
    private var peakG = 0f
    private var peakAccelG = 0f
    private var peakBrakeG = 0f
    private var peakLeftG = 0f
    private var peakRightG = 0f
    private var verticalVarianceEma = 0f
    private var bumpCount = 0
    private var lastBumpElapsedMs = 0L
    private val suspensionRing = ArrayDeque<Float>(WAVE_CAPACITY)

    private val launchTimer = VehicleTelemetryMath.LaunchTimerStateMachine()
    private val speedFusion = VehicleTelemetryMath.ComplementarySpeedFusion()
    private var latestLaunchRunning = false
    private var latestInTunnel = false

    private var gpsSpeedKmh: Float? = null
    private var gpsAltitudeMeters: Float? = null
    private var gpsBearingDeg: Float? = null
    private var gpsAccuracyMeters: Float? = null
    private var gpsUpdatedElapsedMs = 0L

    private var cachedTempC: Float? = null
    private var cachedCharging = false
    private var lastBatteryReadElapsedMs = 0L

    @Volatile
    private var nvhRequested = false
    @Volatile
    private var nvhThread: Thread? = null
    @Volatile
    private var cabinNoiseDb: Float? = null

    private var calibration = VehicleTelemetryMath.Calibration()
    private var calibratedByUser = false

    private val idleShutdownTask: Runnable = object : Runnable {
        override fun run() {
            val idleMs = SystemClock.elapsedRealtime() - lastAccessElapsedMs
            if (running && idleMs >= IDLE_TIMEOUT_MS) {
                stop()
            } else if (running) {
                mainHandler.postDelayed(this, 3000L)
            }
        }
    }

    private val locationListener = object : LocationListener {
        override fun onLocationChanged(location: Location) {
            synchronized(lock) {
                val nowElapsed = SystemClock.elapsedRealtime()
                gpsUpdatedElapsedMs = nowElapsed
                val spd = if (location.hasSpeed()) (location.speed * 3.6f).coerceAtLeast(0f) else null
                gpsSpeedKmh = spd
                gpsAltitudeMeters = if (location.hasAltitude()) location.altitude.toFloat() else null
                gpsBearingDeg = if (location.hasBearing()) VehicleTelemetryMath.normalizeAzimuth(location.bearing) else null
                val acc = if (location.hasAccuracy()) location.accuracy else null
                gpsAccuracyMeters = acc
                if (spd != null) {
                    speedFusion.correctWithGps(
                        nowMs = nowElapsed,
                        gpsSpeedKmh = spd,
                        accuracyMeters = acc,
                        launchRunning = latestLaunchRunning,
                        inTunnel = latestInTunnel
                    )
                }
            }
        }
    }

    fun getSnapshot(): TelemetrySnapshot {
        touchAndEnsureStarted()
        val now = System.currentTimeMillis()
        val nowElapsed = SystemClock.elapsedRealtime()
        maybeRefreshBatteryThermal(nowElapsed)

        synchronized(lock) {
            val pitch = rawPitchDeg - calibration.pitchZeroDeg
            val roll = rawRollDeg - calibration.rollZeroDeg
            val grade = VehicleTelemetryMath.pitchDegToGradePercent(pitch)
            val totalG = hypot(lonG.toDouble(), latG.toDouble()).toFloat()
            if (totalG > peakG) peakG = totalG
            if (lonG > peakAccelG) peakAccelG = lonG
            if (-lonG > peakBrakeG) peakBrakeG = -lonG
            if (latG > peakLeftG) peakLeftG = latG
            if (-latG > peakRightG) peakRightG = -latG

            val verticalRms = sqrt(verticalVarianceEma.coerceAtLeast(0f))
            val smoothScore = VehicleTelemetryMath.computeSmoothnessScore(jerkEma, verticalRms)

            val gpsFresh = gpsUpdatedElapsedMs > 0L && (nowElapsed - gpsUpdatedElapsedMs) < 12_000L
            val rawGpsSpeed = if (gpsFresh) gpsSpeedKmh else null
            val effectiveGpsAlt = if (gpsFresh) gpsAltitudeMeters else null
            val effectiveGpsBearing = if (gpsFresh) gpsBearingDeg else null

            val baro = pressureHpa
            val (altMeters, altSource) = when {
                baro != null -> VehicleTelemetryMath.pressureToAltitudeMeters(baro, calibration.seaLevelPressureHpa) to "barometer"
                effectiveGpsAlt != null -> effectiveGpsAlt to "gps"
                else -> null to "none"
            }

            val pDelta = if (baro != null && baselinePressureHpa != null) baro - baselinePressureHpa!! else 0f
            val pTrend = VehicleTelemetryMath.inferPressureTrend(pDelta)
            val lightScene = VehicleTelemetryMath.inferLightingScene(ambientLux, pressurePulseHpa)
            val inTunnel = lightScene == VehicleTelemetryMath.LightingScene.TUNNEL
            latestInTunnel = inTunnel

            val fusedSnap = speedFusion.snapshot(nowElapsed, inTunnel)
            val effectiveSpeed = fusedSnap.speedKmh ?: rawGpsSpeed
            val speedSource = when {
                fusedSnap.speedKmh != null -> fusedSnap.source
                rawGpsSpeed != null -> "gps"
                else -> "none"
            }

            // 高速行车（>15 km/h）且有新鲜 GPS 航向时采用 GPS 真北融合，抵消车内无线充/电机磁干扰
            val (effectiveHeading, headingSrc) = if (effectiveSpeed != null && effectiveSpeed >= 15f && effectiveGpsBearing != null) {
                effectiveGpsBearing to "gps_fused"
            } else {
                azimuthDeg to "magnetic"
            }

            val magUt = magneticFieldUt
            val magHealth = if (magUt != null) VehicleTelemetryMath.inferMagneticHealth(magUt) else VehicleTelemetryMath.MagneticHealth.NORMAL

            if (altMeters != null) {
                if (lastAltitudeSampleMeters != null && now - lastAltitudeSampleMs >= 1500L) {
                    val dtMin = (now - lastAltitudeSampleMs) / 60_000f
                    if (dtMin > 0f) {
                        val instRate = ((altMeters - lastAltitudeSampleMeters!!) / dtMin).coerceIn(-600f, 600f)
                        verticalSpeedMpm = verticalSpeedMpm * 0.72f + instRate * 0.28f
                    }
                    lastAltitudeSampleMeters = altMeters
                    lastAltitudeSampleMs = now
                } else if (lastAltitudeSampleMeters == null) {
                    lastAltitudeSampleMeters = altMeters
                    lastAltitudeSampleMs = now
                }
            }

            val turnRadius = VehicleTelemetryMath.yawRateToTurnRadiusMeters(effectiveSpeed, yawRateDegPerSec)
            val launchSnap = launchTimer.update(now, lonG, effectiveSpeed)
            latestLaunchRunning = launchSnap.phase == VehicleTelemetryMath.LaunchPhase.RUNNING

            val drivingState = VehicleTelemetryMath.inferDrivingState(
                VehicleTelemetryMath.RawMotionSample(
                    longitudinalG = lonG,
                    lateralG = latG,
                    verticalRmsG = verticalRms,
                    pitchDeg = pitch,
                    speedKmh = effectiveSpeed,
                    inTunnel = inTunnel
                )
            )
            val road = VehicleTelemetryMath.inferRoadSurface(verticalRms)

            return TelemetrySnapshot(
                timestampMs = now,
                active = running,
                mountMode = calibration.mountMode.code,
                mountModeLabel = calibration.mountMode.label,
                hasCompass = hasCompass || effectiveGpsBearing != null,
                azimuthDeg = VehicleTelemetryMath.round1(effectiveHeading),
                cardinal = VehicleTelemetryMath.cardinalDirection(effectiveHeading),
                headingSource = headingSrc,
                magneticFieldUt = magUt?.let { VehicleTelemetryMath.round1(it) },
                magneticHealth = magHealth.code,
                magneticHealthLabel = magHealth.label,
                hasBarometer = hasBarometer && baro != null,
                pressureHpa = baro?.let { VehicleTelemetryMath.round2(it) },
                seaLevelPressureHpa = VehicleTelemetryMath.round2(calibration.seaLevelPressureHpa),
                pressureTrend = pTrend.code,
                pressureTrendLabel = pTrend.label,
                pressurePulseHpa = VehicleTelemetryMath.round2(pressurePulseHpa),
                altitudeMeters = altMeters?.let { VehicleTelemetryMath.round1(it) },
                altitudeSource = altSource,
                verticalSpeedMpm = VehicleTelemetryMath.round1(verticalSpeedMpm),
                hasAttitude = hasAttitude,
                pitchDeg = VehicleTelemetryMath.round1(pitch),
                rollDeg = VehicleTelemetryMath.round1(roll),
                gradePercent = VehicleTelemetryMath.round1(grade),
                hasGyro = hasGyro,
                yawRateDegPerSec = VehicleTelemetryMath.round1(yawRateDegPerSec),
                turnRadiusMeters = turnRadius?.let { VehicleTelemetryMath.round1(it) },
                hasMotion = hasMotion,
                longitudinalG = VehicleTelemetryMath.round2(lonG),
                lateralG = VehicleTelemetryMath.round2(latG),
                totalG = VehicleTelemetryMath.round2(totalG),
                peakG = VehicleTelemetryMath.round2(peakG),
                peakAccelG = VehicleTelemetryMath.round2(peakAccelG),
                peakBrakeG = VehicleTelemetryMath.round2(peakBrakeG),
                peakLeftG = VehicleTelemetryMath.round2(peakLeftG),
                peakRightG = VehicleTelemetryMath.round2(peakRightG),
                jerkMps3 = VehicleTelemetryMath.round2(jerkEma),
                smoothnessScore = smoothScore,
                verticalRmsG = VehicleTelemetryMath.round2(verticalRms),
                bumpCount = bumpCount,
                suspensionWave = suspensionRing.toList(),
                roadSurface = road.code,
                roadSurfaceLabel = road.label,
                hasLight = hasLight && ambientLux != null,
                ambientLux = ambientLux?.let { VehicleTelemetryMath.round1(it) },
                lightingScene = lightScene.code,
                lightingSceneLabel = lightScene.label,
                inTunnel = inTunnel,
                deviceTempC = cachedTempC?.let { VehicleTelemetryMath.round1(it) },
                deviceCharging = cachedCharging,
                nvhEnabled = nvhRequested && nvhThread != null,
                cabinNoiseDb = if (nvhRequested) cabinNoiseDb?.let { VehicleTelemetryMath.round1(it) } else null,
                drivingState = drivingState.code,
                drivingStateLabel = drivingState.label,
                launchPhase = launchSnap.phase.code,
                launchPhaseLabel = launchSnap.phase.label,
                launchElapsedSec = launchSnap.elapsedSec,
                launch0To60Sec = launchSnap.split0To60Sec,
                launch0To100Sec = launchSnap.split0To100Sec,
                best0To60Sec = launchSnap.best0To60Sec,
                best0To100Sec = launchSnap.best0To100Sec,
                hasGps = hasGpsPermission && (gpsFresh || fusedSnap.speedKmh != null),
                gpsSpeedKmh = effectiveSpeed?.let { VehicleTelemetryMath.round1(it) },
                fusedSpeedKmh = fusedSnap.speedKmh,
                speedSource = speedSource,
                deadReckoningSec = fusedSnap.deadReckoningSec,
                gpsAltitudeMeters = effectiveGpsAlt?.let { VehicleTelemetryMath.round1(it) },
                gpsBearingDeg = effectiveGpsBearing?.let { VehicleTelemetryMath.round1(it) },
                gpsAccuracyMeters = if (gpsFresh) gpsAccuracyMeters?.let { VehicleTelemetryMath.round1(it) } else null,
                calibrated = calibratedByUser
            )
        }
    }

    fun calibrateLevel(
        mountModeCode: String? = null,
        seaLevelHpaOverride: Float? = null,
        knownAltitudeMeters: Float? = null,
        syncQnhFromGps: Boolean = false
    ): TelemetrySnapshot {
        touchAndEnsureStarted()
        synchronized(lock) {
            val nextMode = if (!mountModeCode.isNullOrBlank()) {
                VehicleTelemetryMath.MountMode.fromCode(mountModeCode)
            } else {
                calibration.mountMode
            }
            // 若切换了摆放模式，立即基于当前重力向量重新计算原始俯仰/侧倾作为新零点
            if (hasGravity) {
                val vg = VehicleTelemetryMath.mapPhoneVectorToVehicle(gravityVec[0], gravityVec[1], gravityVec[2], nextMode)
                val (p, r) = VehicleTelemetryMath.vehicleGravityToPitchRollDeg(vg.forward, vg.right, vg.up)
                rawPitchDeg = p
                rawRollDeg = r
            }
            val gpsAlt = gpsAltitudeMeters
            val nextSeaLevel = when {
                syncQnhFromGps && gpsAlt != null && pressureHpa != null ->
                    VehicleTelemetryMath.seaLevelPressureFromKnownAltitude(pressureHpa!!, gpsAlt)
                seaLevelHpaOverride != null -> seaLevelHpaOverride.coerceIn(850f, 1100f)
                knownAltitudeMeters != null && pressureHpa != null ->
                    VehicleTelemetryMath.seaLevelPressureFromKnownAltitude(pressureHpa!!, knownAltitudeMeters)
                else -> calibration.seaLevelPressureHpa
            }
            calibration = VehicleTelemetryMath.Calibration(
                mountMode = nextMode,
                pitchZeroDeg = rawPitchDeg,
                rollZeroDeg = rawRollDeg,
                seaLevelPressureHpa = nextSeaLevel
            )
            calibratedByUser = true
            peakG = 0f
            peakAccelG = 0f
            peakBrakeG = 0f
            peakLeftG = 0f
            peakRightG = 0f
            baselinePressureHpa = pressureHpa
        }
        return getSnapshot()
    }

    fun resetPeaks(): TelemetrySnapshot {
        synchronized(lock) {
            peakG = 0f
            peakAccelG = 0f
            peakBrakeG = 0f
            peakLeftG = 0f
            peakRightG = 0f
            bumpCount = 0
            baselinePressureHpa = pressureHpa
            verticalSpeedMpm = 0f
            launchTimer.resetAll()
            speedFusion.reset()
        }
        return getSnapshot()
    }

    fun updateOptions(nvhEnabled: Boolean? = null, armLaunch: Boolean = false): TelemetrySnapshot {
        touchAndEnsureStarted()
        if (armLaunch) {
            synchronized(lock) { launchTimer.arm() }
        }
        if (nvhEnabled != null) {
            setNvhEnabled(nvhEnabled)
        }
        return getSnapshot()
    }

    @SuppressLint("MissingPermission")
    private fun setNvhEnabled(enable: Boolean) {
        if (!enable) {
            nvhRequested = false
            stopNvhSampler()
            cabinNoiseDb = null
            return
        }
        val granted = ContextCompat.checkSelfPermission(appContext, Manifest.permission.RECORD_AUDIO) ==
            PackageManager.PERMISSION_GRANTED
        if (!granted) {
            nvhRequested = false
            cabinNoiseDb = null
            return
        }
        nvhRequested = true
        if (nvhThread != null) return
        val thread = Thread({
            var recorder: AudioRecord? = null
            try {
                val sampleRate = 16000
                val minBuf = AudioRecord.getMinBufferSize(
                    sampleRate,
                    AudioFormat.CHANNEL_IN_MONO,
                    AudioFormat.ENCODING_PCM_16BIT
                ).coerceAtLeast(2048)
                recorder = AudioRecord(
                    MediaRecorder.AudioSource.MIC,
                    sampleRate,
                    AudioFormat.CHANNEL_IN_MONO,
                    AudioFormat.ENCODING_PCM_16BIT,
                    minBuf * 2
                )
                if (recorder.state != AudioRecord.STATE_INITIALIZED) return@Thread
                recorder.startRecording()
                val buf = ShortArray(1024)
                var smoothDb = 48f
                while (running && nvhRequested && !Thread.currentThread().isInterrupted) {
                    val read = recorder.read(buf, 0, buf.size)
                    if (read > 0) {
                        var sumSq = 0.0
                        for (i in 0 until read) {
                            val s = buf[i].toDouble()
                            sumSq += s * s
                        }
                        val rms = sqrt(sumSq / read).coerceAtLeast(1.0)
                        // 将 16-bit PCM RMS 粗略映射到车厢常见声压范围 30–105 dBA
                        val rawDb = (20.0 * log10(rms) + 12.0).toFloat().coerceIn(28f, 108f)
                        smoothDb = smoothDb * 0.72f + rawDb * 0.28f
                        cabinNoiseDb = smoothDb
                    }
                    Thread.sleep(140L)
                }
            } catch (_: Throwable) {
                // 静默退出
            } finally {
                runCatching { recorder?.stop() }
                runCatching { recorder?.release() }
                if (nvhThread === Thread.currentThread()) {
                    nvhThread = null
                }
            }
        }, "JYCastNvhMeter")
        thread.isDaemon = true
        nvhThread = thread
        thread.start()
    }

    private fun stopNvhSampler() {
        val t = nvhThread
        nvhThread = null
        runCatching { t?.interrupt() }
    }

    private fun maybeRefreshBatteryThermal(nowElapsed: Long) {
        if (nowElapsed - lastBatteryReadElapsedMs < 4000L) return
        lastBatteryReadElapsedMs = nowElapsed
        runCatching {
            val intent = appContext.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
            val tempTenths = intent?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, Int.MIN_VALUE) ?: Int.MIN_VALUE
            if (tempTenths != Int.MIN_VALUE && tempTenths > -100 && tempTenths < 1200) {
                cachedTempC = tempTenths / 10f
            }
            val plugged = intent?.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) ?: 0
            cachedCharging = plugged != 0
        }
    }

    private fun touchAndEnsureStarted() {
        lastAccessElapsedMs = SystemClock.elapsedRealtime()
        if (!running) {
            start()
        }
    }

    @SuppressLint("MissingPermission")
    private fun start() {
        synchronized(lock) {
            if (running) return
            val sm = sensorManager ?: return
            running = true

            val rotVec = sm.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)
            val grav = sm.getDefaultSensor(Sensor.TYPE_GRAVITY)
            val accel = sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
            val mag = sm.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD)
            val gyro = sm.getDefaultSensor(Sensor.TYPE_GYROSCOPE)
            val linAccel = sm.getDefaultSensor(Sensor.TYPE_LINEAR_ACCELERATION)
            val pressure = sm.getDefaultSensor(Sensor.TYPE_PRESSURE)
            val light = sm.getDefaultSensor(Sensor.TYPE_LIGHT)

            hasRotationVector = rotVec != null
            if (rotVec != null) {
                sm.registerListener(this, rotVec, SensorManager.SENSOR_DELAY_GAME)
                hasCompass = true
                hasAttitude = true
            } else if (accel != null) {
                sm.registerListener(this, accel, SensorManager.SENSOR_DELAY_GAME)
                hasAttitude = true
            }
            if (grav != null) {
                sm.registerListener(this, grav, SensorManager.SENSOR_DELAY_GAME)
                hasAttitude = true
            }
            // 始终独立注册磁力计以实时读取环境地磁强度 µT（识别无线充强磁干扰）
            if (mag != null) {
                sm.registerListener(this, mag, SensorManager.SENSOR_DELAY_NORMAL)
                if (!hasCompass && accel != null) hasCompass = true
            }
            if (gyro != null) {
                sm.registerListener(this, gyro, SensorManager.SENSOR_DELAY_GAME)
                hasGyro = true
            }
            if (linAccel != null) {
                sm.registerListener(this, linAccel, SensorManager.SENSOR_DELAY_GAME)
                hasMotion = true
            } else if (accel != null) {
                sm.registerListener(this, accel, SensorManager.SENSOR_DELAY_GAME)
                hasMotion = true
            }
            if (pressure != null) {
                sm.registerListener(this, pressure, SensorManager.SENSOR_DELAY_UI)
                hasBarometer = true
            }
            if (light != null) {
                sm.registerListener(this, light, SensorManager.SENSOR_DELAY_NORMAL)
                hasLight = true
            }

            val fineOk = ContextCompat.checkSelfPermission(appContext, Manifest.permission.ACCESS_FINE_LOCATION) ==
                PackageManager.PERMISSION_GRANTED
            val coarseOk = ContextCompat.checkSelfPermission(appContext, Manifest.permission.ACCESS_COARSE_LOCATION) ==
                PackageManager.PERMISSION_GRANTED
            hasGpsPermission = fineOk || coarseOk
            val lm = locationManager
            if (hasGpsPermission && lm != null) {
                runCatching {
                    val provider = when {
                        lm.isProviderEnabled(LocationManager.GPS_PROVIDER) -> LocationManager.GPS_PROVIDER
                        lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER) -> LocationManager.NETWORK_PROVIDER
                        else -> null
                    }
                    if (provider != null) {
                        lm.requestLocationUpdates(
                            provider,
                            800L,
                            0f,
                            locationListener,
                            Looper.getMainLooper()
                        )
                    }
                }
            }

            mainHandler.removeCallbacks(idleShutdownTask)
            mainHandler.postDelayed(idleShutdownTask, 3000L)
            LogBook.i(
                "TELEMETRY",
                "Started sensors (compass=$hasCompass gyro=$hasGyro baro=$hasBarometer light=$hasLight motion=$hasMotion gps=$hasGpsPermission)"
            )
        }
    }

    fun stop() {
        synchronized(lock) {
            if (!running) return
            running = false
            nvhRequested = false
            stopNvhSampler()
            mainHandler.removeCallbacks(idleShutdownTask)
            runCatching { sensorManager?.unregisterListener(this) }
            runCatching { locationManager?.removeUpdates(locationListener) }
            LogBook.i("TELEMETRY", "Stopped phone sensors (idle auto-sleep)")
        }
    }

    override fun onSensorChanged(event: SensorEvent?) {
        val ev = event ?: return
        synchronized(lock) {
            when (ev.sensor.type) {
                Sensor.TYPE_ROTATION_VECTOR -> {
                    val rot = FloatArray(9)
                    val orient = FloatArray(3)
                    SensorManager.getRotationMatrixFromVector(rot, ev.values)
                    SensorManager.getOrientation(rot, orient)
                    val deg = VehicleTelemetryMath.normalizeAzimuth(Math.toDegrees(orient[0].toDouble()).toFloat())
                    azimuthDeg = if (azimuthInit) {
                        VehicleTelemetryMath.smoothAngleDeg(azimuthDeg, deg, 0.12f)
                    } else {
                        azimuthInit = true
                        deg
                    }
                    // 若没有独立重力传感器，则从旋转矩阵最后一行推导重力向量并按摆放姿态换算 Pitch/Roll
                    if (!hasGravity) {
                        val gx = rot[6] * GRAVITY_EARTH
                        val gy = rot[7] * GRAVITY_EARTH
                        val gz = rot[8] * GRAVITY_EARTH
                        val vg = VehicleTelemetryMath.mapPhoneVectorToVehicle(gx, gy, gz, calibration.mountMode)
                        val (pDeg, rDeg) = VehicleTelemetryMath.vehicleGravityToPitchRollDeg(vg.forward, vg.right, vg.up)
                        rawPitchDeg = rawPitchDeg * 0.90f + pDeg * 0.10f
                        rawRollDeg = rawRollDeg * 0.90f + rDeg * 0.10f
                    }
                }

                Sensor.TYPE_GRAVITY -> {
                    gravityVec = ev.values.clone()
                    hasGravity = true
                    val vg = VehicleTelemetryMath.mapPhoneVectorToVehicle(
                        gravityVec[0], gravityVec[1], gravityVec[2], calibration.mountMode
                    )
                    val (p, r) = VehicleTelemetryMath.vehicleGravityToPitchRollDeg(vg.forward, vg.right, vg.up)
                    rawPitchDeg = rawPitchDeg * 0.90f + p * 0.10f
                    rawRollDeg = rawRollDeg * 0.90f + r * 0.10f
                }

                Sensor.TYPE_GYROSCOPE -> {
                    val yaw = VehicleTelemetryMath.mapGyroToYawRateDegPerSec(
                        ev.values[0], ev.values[1], ev.values[2], calibration.mountMode
                    )
                    val cleanYaw = if (abs(yaw) < 1.5f) 0f else yaw
                    yawRateDegPerSec = yawRateDegPerSec * 0.86f + cleanYaw * 0.14f
                }

                Sensor.TYPE_ACCELEROMETER -> {
                    val alpha = 0.88f
                    gravityVec[0] = alpha * gravityVec[0] + (1f - alpha) * ev.values[0]
                    gravityVec[1] = alpha * gravityVec[1] + (1f - alpha) * ev.values[1]
                    gravityVec[2] = alpha * gravityVec[2] + (1f - alpha) * ev.values[2]
                    hasGravity = true
                    val vg = VehicleTelemetryMath.mapPhoneVectorToVehicle(
                        gravityVec[0], gravityVec[1], gravityVec[2], calibration.mountMode
                    )
                    val (p, r) = VehicleTelemetryMath.vehicleGravityToPitchRollDeg(vg.forward, vg.right, vg.up)
                    rawPitchDeg = rawPitchDeg * 0.90f + p * 0.10f
                    rawRollDeg = rawRollDeg * 0.90f + r * 0.10f
                    if (!hasRotationVector && hasMag) updateCompassFromAccelMag()
                    if (sensorManager?.getDefaultSensor(Sensor.TYPE_LINEAR_ACCELERATION) == null) {
                        val lx = (ev.values[0] - gravityVec[0]) / GRAVITY_EARTH
                        val ly = (ev.values[1] - gravityVec[1]) / GRAVITY_EARTH
                        val lz = (ev.values[2] - gravityVec[2]) / GRAVITY_EARTH
                        updateLinearMotion(lx, ly, lz)
                    }
                }

                Sensor.TYPE_MAGNETIC_FIELD -> {
                    magVec = ev.values.clone()
                    hasMag = true
                    val magTotal = sqrt(
                        magVec[0] * magVec[0] + magVec[1] * magVec[1] + magVec[2] * magVec[2]
                    )
                    magneticFieldUt = if (magneticFieldUt == null) magTotal else (magneticFieldUt!! * 0.8f + magTotal * 0.2f)
                    if (!hasRotationVector && hasGravity) {
                        updateCompassFromAccelMag()
                    }
                }

                Sensor.TYPE_LINEAR_ACCELERATION -> {
                    val lx = ev.values[0] / GRAVITY_EARTH
                    val ly = ev.values[1] / GRAVITY_EARTH
                    val lz = ev.values[2] / GRAVITY_EARTH
                    updateLinearMotion(lx, ly, lz)
                }

                Sensor.TYPE_PRESSURE -> {
                    val hpa = ev.values[0]
                    if (hpa in 300f..1150f) {
                        val prevShort = shortTermPressureHpa ?: hpa
                        pressurePulseHpa = pressurePulseHpa * 0.65f + (hpa - prevShort) * 0.35f
                        shortTermPressureHpa = prevShort * 0.92f + hpa * 0.08f
                        pressureHpa = if (pressureHpa == null) hpa else (pressureHpa!! * 0.75f + hpa * 0.25f)
                        if (baselinePressureHpa == null) baselinePressureHpa = hpa
                    }
                }

                Sensor.TYPE_LIGHT -> {
                    val lx = ev.values[0].coerceAtLeast(0f)
                    ambientLux = if (ambientLux == null) lx else (ambientLux!! * 0.65f + lx * 0.35f)
                }
            }
        }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit

    private fun updateCompassFromAccelMag() {
        val rot = FloatArray(9)
        val incl = FloatArray(9)
        if (SensorManager.getRotationMatrix(rot, incl, gravityVec, magVec)) {
            val orient = FloatArray(3)
            SensorManager.getOrientation(rot, orient)
            val deg = VehicleTelemetryMath.normalizeAzimuth(Math.toDegrees(orient[0].toDouble()).toFloat())
            azimuthDeg = if (azimuthInit) {
                VehicleTelemetryMath.smoothAngleDeg(azimuthDeg, deg, 0.2f)
            } else {
                azimuthInit = true
                deg
            }
        }
    }

    private fun updateLinearMotion(lxG: Float, lyG: Float, lzG: Float) {
        val veh = VehicleTelemetryMath.mapPhoneVectorToVehicle(lxG, lyG, lzG, calibration.mountMode)
        val cleanLon = if (abs(veh.forward) < 0.028f) 0f else veh.forward
        val cleanLat = if (abs(veh.right) < 0.028f) 0f else veh.right
        val cleanUp = veh.up

        val nowElapsed = SystemClock.elapsedRealtime()
        if (lastMotionElapsedMs > 0L) {
            val dtSec = ((nowElapsed - lastMotionElapsedMs) / 1000f).coerceIn(0.015f, 0.5f)
            val dLon = (cleanLon - prevLonG) * GRAVITY_EARTH
            val dLat = (cleanLat - prevLatG) * GRAVITY_EARTH
            val instJerk = (hypot(dLon.toDouble(), dLat.toDouble()).toFloat() / dtSec).coerceIn(0f, 30f)
            jerkEma = jerkEma * 0.92f + instJerk * 0.08f
        }
        lastMotionElapsedMs = nowElapsed
        prevLonG = cleanLon
        prevLatG = cleanLat

        // 车规级低通阻尼（消除路面微振导致的数字与车身神经质抖动）
        lonG = lonG * 0.86f + cleanLon * 0.14f
        latG = latG * 0.86f + cleanLat * 0.14f
        verticalVarianceEma = verticalVarianceEma * 0.88f + (cleanUp * cleanUp) * 0.12f

        val vRms = sqrt(verticalVarianceEma.coerceAtLeast(0f))
        speedFusion.predict(
            nowMs = nowElapsed,
            longitudinalG = lonG,
            lateralG = latG,
            verticalRmsG = vRms,
            inTunnel = latestInTunnel
        )

        if (abs(cleanUp) >= 0.48f && nowElapsed - lastBumpElapsedMs >= 800L) {
            bumpCount += 1
            lastBumpElapsedMs = nowElapsed
        }
        if (suspensionRing.size >= WAVE_CAPACITY) {
            suspensionRing.removeFirst()
        }
        suspensionRing.addLast(VehicleTelemetryMath.round2(cleanUp.coerceIn(-1.2f, 1.2f)))
    }

    companion object {
        private const val GRAVITY_EARTH = 9.80665f
        private const val IDLE_TIMEOUT_MS = 8000L
        private const val WAVE_CAPACITY = 32
    }
}
