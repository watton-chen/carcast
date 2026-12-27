package com.carcast.telemetry

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import androidx.core.content.ContextCompat
import com.carcast.util.LogBook
import kotlinx.serialization.Serializable
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.sqrt

@Serializable
data class TelemetrySnapshot(
    val timestampMs: Long,
    val active: Boolean,
    val source: String = "phone_sensors",
    // 指南针
    val hasCompass: Boolean = false,
    val azimuthDeg: Float = 0f,
    val cardinal: String = "正北",
    // 气压计与海拔
    val hasBarometer: Boolean = false,
    val pressureHpa: Float? = null,
    val seaLevelPressureHpa: Float = VehicleTelemetryMath.STANDARD_SEA_LEVEL_HPA,
    val pressureTrend: String = "steady",
    val pressureTrendLabel: String = "气压稳定",
    val altitudeMeters: Float? = null,
    val altitudeSource: String = "none", // "barometer" | "gps" | "none"
    val verticalSpeedMpm: Float = 0f,
    // 车辆姿态（相对水平归零）
    val hasAttitude: Boolean = false,
    val pitchDeg: Float = 0f,
    val rollDeg: Float = 0f,
    val gradePercent: Float = 0f,
    // 实时 G 值与路面状态
    val hasMotion: Boolean = false,
    val longitudinalG: Float = 0f,
    val lateralG: Float = 0f,
    val totalG: Float = 0f,
    val peakG: Float = 0f,
    val verticalRmsG: Float = 0f,
    val roadSurface: String = "smooth",
    val roadSurfaceLabel: String = "路面平稳",
    // 推算车辆实时状态
    val drivingState: String = "parked",
    val drivingStateLabel: String = "停驻待机",
    // 可选 GPS（需定位权限，未授权时自动为 null）
    val hasGps: Boolean = false,
    val gpsSpeedKmh: Float? = null,
    val gpsAltitudeMeters: Float? = null,
    val gpsBearingDeg: Float? = null,
    val gpsAccuracyMeters: Float? = null,
    val calibrated: Boolean = false
)

/**
 * 手机端按需传感器遥测引擎：
 * - 零后台常驻耗电：仅在收到车机插件 `/api/telemetry` 请求时启动，连续 8 秒无请求自动注销全部传感器。
 * - 免危险权限即用：指南针、气压计、海拔、坡度、侧倾、纵横向 G 值与路面颠簸度 100% 无需弹窗权限。
 * - 定位增强：若用户授予了定位权限，自动叠加真实 GPS 车速与 GPS 海拔校验。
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
    private var hasGpsPermission = false

    private var azimuthInit = false
    private var azimuthDeg = 0f
    private var rawPitchDeg = 0f
    private var rawRollDeg = 0f
    private var gravityVec = floatArrayOf(0f, 0f, 9.80665f)
    private var magVec = FloatArray(3)
    private var hasGravity = false
    private var hasMag = false
    private var hasRotationVector = false

    private var pressureHpa: Float? = null
    private var baselinePressureHpa: Float? = null
    private var lastAltitudeSampleMeters: Float? = null
    private var lastAltitudeSampleMs: Long = 0L
    private var verticalSpeedMpm: Float = 0f

    private var lonG = 0f
    private var latG = 0f
    private var peakG = 0f
    private var verticalVarianceEma = 0f

    private var gpsSpeedKmh: Float? = null
    private var gpsAltitudeMeters: Float? = null
    private var gpsBearingDeg: Float? = null
    private var gpsAccuracyMeters: Float? = null
    private var gpsUpdatedElapsedMs = 0L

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
                gpsUpdatedElapsedMs = SystemClock.elapsedRealtime()
                gpsSpeedKmh = if (location.hasSpeed()) (location.speed * 3.6f).coerceAtLeast(0f) else null
                gpsAltitudeMeters = if (location.hasAltitude()) location.altitude.toFloat() else null
                gpsBearingDeg = if (location.hasBearing()) VehicleTelemetryMath.normalizeAzimuth(location.bearing) else null
                gpsAccuracyMeters = if (location.hasAccuracy()) location.accuracy else null
            }
        }
    }

    fun getSnapshot(): TelemetrySnapshot {
        touchAndEnsureStarted()
        val now = System.currentTimeMillis()
        val nowElapsed = SystemClock.elapsedRealtime()
        synchronized(lock) {
            val pitch = rawPitchDeg - calibration.pitchZeroDeg
            val roll = rawRollDeg - calibration.rollZeroDeg
            val grade = VehicleTelemetryMath.pitchDegToGradePercent(pitch)
            val totalG = hypot(lonG.toDouble(), latG.toDouble()).toFloat()
            if (totalG > peakG) peakG = totalG
            val verticalRms = sqrt(verticalVarianceEma.coerceAtLeast(0f))

            val gpsFresh = gpsUpdatedElapsedMs > 0L && (nowElapsed - gpsUpdatedElapsedMs) < 12_000L
            val effectiveSpeed = if (gpsFresh) gpsSpeedKmh else null
            val effectiveGpsAlt = if (gpsFresh) gpsAltitudeMeters else null

            val baro = pressureHpa
            val (altMeters, altSource) = when {
                baro != null -> VehicleTelemetryMath.pressureToAltitudeMeters(baro, calibration.seaLevelPressureHpa) to "barometer"
                effectiveGpsAlt != null -> effectiveGpsAlt to "gps"
                else -> null to "none"
            }

            if (altMeters != null) {
                if (lastAltitudeSampleMeters != null && now - lastAltitudeSampleMs >= 1500L) {
                    val dtMin = (now - lastAltitudeSampleMs) / 60_000f
                    if (dtMin > 0f) {
                        val instRate = ((altMeters - lastAltitudeSampleMeters!!) / dtMin).coerceIn(-600f, 600f)
                        verticalSpeedMpm = verticalSpeedMpm * 0.65f + instRate * 0.35f
                    }
                    lastAltitudeSampleMeters = altMeters
                    lastAltitudeSampleMs = now
                } else if (lastAltitudeSampleMeters == null) {
                    lastAltitudeSampleMeters = altMeters
                    lastAltitudeSampleMs = now
                }
            }

            val pDelta = if (baro != null && baselinePressureHpa != null) baro - baselinePressureHpa!! else 0f
            val pTrend = VehicleTelemetryMath.inferPressureTrend(pDelta)

            val drivingState = VehicleTelemetryMath.inferDrivingState(
                VehicleTelemetryMath.RawMotionSample(
                    longitudinalG = lonG,
                    lateralG = latG,
                    verticalRmsG = verticalRms,
                    pitchDeg = pitch,
                    speedKmh = effectiveSpeed
                )
            )
            val road = VehicleTelemetryMath.inferRoadSurface(verticalRms)

            return TelemetrySnapshot(
                timestampMs = now,
                active = running,
                hasCompass = hasCompass,
                azimuthDeg = VehicleTelemetryMath.round1(azimuthDeg),
                cardinal = VehicleTelemetryMath.cardinalDirection(azimuthDeg),
                hasBarometer = hasBarometer && baro != null,
                pressureHpa = baro?.let { VehicleTelemetryMath.round2(it) },
                seaLevelPressureHpa = VehicleTelemetryMath.round2(calibration.seaLevelPressureHpa),
                pressureTrend = pTrend.code,
                pressureTrendLabel = pTrend.label,
                altitudeMeters = altMeters?.let { VehicleTelemetryMath.round1(it) },
                altitudeSource = altSource,
                verticalSpeedMpm = VehicleTelemetryMath.round1(verticalSpeedMpm),
                hasAttitude = hasAttitude,
                pitchDeg = VehicleTelemetryMath.round1(pitch),
                rollDeg = VehicleTelemetryMath.round1(roll),
                gradePercent = VehicleTelemetryMath.round1(grade),
                hasMotion = hasMotion,
                longitudinalG = VehicleTelemetryMath.round2(lonG),
                lateralG = VehicleTelemetryMath.round2(latG),
                totalG = VehicleTelemetryMath.round2(totalG),
                peakG = VehicleTelemetryMath.round2(peakG),
                verticalRmsG = VehicleTelemetryMath.round2(verticalRms),
                roadSurface = road.code,
                roadSurfaceLabel = road.label,
                drivingState = drivingState.code,
                drivingStateLabel = drivingState.label,
                hasGps = hasGpsPermission && gpsFresh,
                gpsSpeedKmh = effectiveSpeed?.let { VehicleTelemetryMath.round1(it) },
                gpsAltitudeMeters = effectiveGpsAlt?.let { VehicleTelemetryMath.round1(it) },
                gpsBearingDeg = if (gpsFresh) gpsBearingDeg?.let { VehicleTelemetryMath.round1(it) } else null,
                gpsAccuracyMeters = if (gpsFresh) gpsAccuracyMeters?.let { VehicleTelemetryMath.round1(it) } else null,
                calibrated = calibratedByUser
            )
        }
    }

    fun calibrateLevel(seaLevelHpaOverride: Float? = null, knownAltitudeMeters: Float? = null): TelemetrySnapshot {
        touchAndEnsureStarted()
        synchronized(lock) {
            val nextSeaLevel = when {
                seaLevelHpaOverride != null -> seaLevelHpaOverride.coerceIn(850f, 1100f)
                knownAltitudeMeters != null && pressureHpa != null ->
                    VehicleTelemetryMath.seaLevelPressureFromKnownAltitude(pressureHpa!!, knownAltitudeMeters)
                else -> calibration.seaLevelPressureHpa
            }
            calibration = VehicleTelemetryMath.Calibration(
                pitchZeroDeg = rawPitchDeg,
                rollZeroDeg = rawRollDeg,
                seaLevelPressureHpa = nextSeaLevel
            )
            calibratedByUser = true
            peakG = 0f
            baselinePressureHpa = pressureHpa
        }
        return getSnapshot()
    }

    fun resetPeaks(): TelemetrySnapshot {
        synchronized(lock) {
            peakG = 0f
            baselinePressureHpa = pressureHpa
            verticalSpeedMpm = 0f
        }
        return getSnapshot()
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
            val linAccel = sm.getDefaultSensor(Sensor.TYPE_LINEAR_ACCELERATION)
            val pressure = sm.getDefaultSensor(Sensor.TYPE_PRESSURE)

            hasRotationVector = rotVec != null
            if (rotVec != null) {
                sm.registerListener(this, rotVec, SensorManager.SENSOR_DELAY_GAME)
                hasCompass = true
                hasAttitude = true
            } else {
                if (accel != null) {
                    sm.registerListener(this, accel, SensorManager.SENSOR_DELAY_GAME)
                    hasAttitude = true
                }
                if (mag != null) {
                    sm.registerListener(this, mag, SensorManager.SENSOR_DELAY_GAME)
                    hasCompass = accel != null
                }
            }
            if (grav != null) {
                sm.registerListener(this, grav, SensorManager.SENSOR_DELAY_GAME)
                hasAttitude = true
            }
            if (linAccel != null) {
                sm.registerListener(this, linAccel, SensorManager.SENSOR_DELAY_GAME)
                hasMotion = true
            } else if (accel != null) {
                sm.registerListener(this, accel, SensorManager.SENSOR_DELAY_GAME)
                hasMotion = true
            }
            if (pressure != null) {
                sm.registerListener(this, pressure, SensorManager.SENSOR_DELAY_NORMAL)
                hasBarometer = true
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
                            1000L,
                            0f,
                            locationListener,
                            Looper.getMainLooper()
                        )
                    }
                }
            }

            mainHandler.removeCallbacks(idleShutdownTask)
            mainHandler.postDelayed(idleShutdownTask, 3000L)
            LogBook.i("TELEMETRY", "Started phone sensors (compass=$hasCompass baro=$hasBarometer motion=$hasMotion gps=$hasGpsPermission)")
        }
    }

    fun stop() {
        synchronized(lock) {
            if (!running) return
            running = false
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
                        VehicleTelemetryMath.smoothAngleDeg(azimuthDeg, deg, 0.22f)
                    } else {
                        azimuthInit = true
                        deg
                    }
                    // orient[1] = pitch (rad), orient[2] = roll (rad)
                    val pDeg = (-Math.toDegrees(orient[1].toDouble())).toFloat()
                    val rDeg = Math.toDegrees(orient[2].toDouble()).toFloat()
                    rawPitchDeg = rawPitchDeg * 0.78f + pDeg * 0.22f
                    rawRollDeg = rawRollDeg * 0.78f + rDeg * 0.22f
                }

                Sensor.TYPE_GRAVITY -> {
                    gravityVec = ev.values.clone()
                    hasGravity = true
                    if (!hasRotationVector) {
                        val (p, r) = VehicleTelemetryMath.gravityToPitchRollDeg(gravityVec[0], gravityVec[1], gravityVec[2])
                        rawPitchDeg = rawPitchDeg * 0.78f + p * 0.22f
                        rawRollDeg = rawRollDeg * 0.78f + r * 0.22f
                    }
                }

                Sensor.TYPE_ACCELEROMETER -> {
                    val alpha = 0.8f
                    gravityVec[0] = alpha * gravityVec[0] + (1f - alpha) * ev.values[0]
                    gravityVec[1] = alpha * gravityVec[1] + (1f - alpha) * ev.values[1]
                    gravityVec[2] = alpha * gravityVec[2] + (1f - alpha) * ev.values[2]
                    hasGravity = true
                    if (!hasRotationVector) {
                        val (p, r) = VehicleTelemetryMath.gravityToPitchRollDeg(gravityVec[0], gravityVec[1], gravityVec[2])
                        rawPitchDeg = rawPitchDeg * 0.78f + p * 0.22f
                        rawRollDeg = rawRollDeg * 0.78f + r * 0.22f
                        if (hasMag) updateCompassFromAccelMag()
                    }
                    // 若设备无硬件 TYPE_LINEAR_ACCELERATION，则用高通滤波估算线性加速度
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
                        pressureHpa = if (pressureHpa == null) hpa else (pressureHpa!! * 0.75f + hpa * 0.25f)
                        if (baselinePressureHpa == null) baselinePressureHpa = hpa
                    }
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
        // 死区抑制微小底噪，EMA 低通滤波保持仪表盘丝滑稳定
        val cleanLat = if (abs(lxG) < 0.015f) 0f else lxG
        val cleanLon = if (abs(lyG) < 0.015f) 0f else lyG
        latG = latG * 0.72f + cleanLat * 0.28f
        lonG = lonG * 0.72f + cleanLon * 0.28f
        verticalVarianceEma = verticalVarianceEma * 0.85f + (lzG * lzG) * 0.15f
    }

    companion object {
        private const val GRAVITY_EARTH = 9.80665f
        private const val IDLE_TIMEOUT_MS = 8000L
    }
}
