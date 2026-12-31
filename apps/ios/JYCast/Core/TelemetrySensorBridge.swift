import CoreMotion
import Foundation
import UIKit

/// iOS 手机端全传感器按需遥测引擎（与 Android PhoneTelemetryEngine.kt JSON 协议 1:1 对齐）
/// - 零后台常驻耗电：仅在收到 `/api/telemetry` 轮询时启动，连续 8 秒无请求自动停止 CoreMotion 与气压计；
/// - 基于 CoreMotion 9 轴融合（姿态角 / 陀螺仪偏航 / 线性加速度 4 向包络 / 悬架波形 / 磁场 / 气压海拔）。
public final class TelemetrySensorBridge: @unchecked Sendable {
    public struct Snapshot: Codable, Sendable {
        public var timestampMs: Int64
        public var active: Bool
        public var source: String = "ios_coremotion"
        public var mountMode: String = "flat"
        public var mountModeLabel: String = "中控平放"
        public var hasCompass: Bool = false
        public var azimuthDeg: Float = 0
        public var cardinal: String = "正北"
        public var headingSource: String = "magnetic"
        public var magneticFieldUt: Float? = nil
        public var magneticHealth: String = "normal"
        public var magneticHealthLabel: String = "磁场正常"
        public var hasBarometer: Bool = false
        public var pressureHpa: Float? = nil
        public var seaLevelPressureHpa: Float = 1013.25
        public var pressureTrend: String = "steady"
        public var pressureTrendLabel: String = "气压稳定"
        public var pressurePulseHpa: Float = 0
        public var altitudeMeters: Float? = nil
        public var altitudeSource: String = "none"
        public var verticalSpeedMpm: Float = 0
        public var hasAttitude: Bool = false
        public var pitchDeg: Float = 0
        public var rollDeg: Float = 0
        public var gradePercent: Float = 0
        public var hasGyro: Bool = false
        public var yawRateDegPerSec: Float = 0
        public var turnRadiusMeters: Float? = nil
        public var hasMotion: Bool = false
        public var longitudinalG: Float = 0
        public var lateralG: Float = 0
        public var totalG: Float = 0
        public var peakG: Float = 0
        public var peakAccelG: Float = 0
        public var peakBrakeG: Float = 0
        public var peakLeftG: Float = 0
        public var peakRightG: Float = 0
        public var jerkMps3: Float = 0
        public var smoothnessScore: Int = 100
        public var verticalRmsG: Float = 0
        public var bumpCount: Int = 0
        public var suspensionWave: [Float] = []
        public var roadSurface: String = "smooth"
        public var roadSurfaceLabel: String = "路面平稳"
        public var hasLight: Bool = false
        public var ambientLux: Float? = nil
        public var lightingScene: String = "indoor"
        public var lightingSceneLabel: String = "柔和光线"
        public var inTunnel: Bool = false
        public var deviceTempC: Float? = nil
        public var deviceCharging: Bool = false
        public var nvhEnabled: Bool = false
        public var cabinNoiseDb: Float? = nil
        public var drivingState: String = "parked"
        public var drivingStateLabel: String = "停驻待机"
        public var launchPhase: String = "idle"
        public var launchPhaseLabel: String = "待命"
        public var launchElapsedSec: Float = 0
        public var launch0To60Sec: Float? = nil
        public var launch0To100Sec: Float? = nil
        public var best0To60Sec: Float? = nil
        public var best0To100Sec: Float? = nil
        public var hasGps: Bool = false
        public var gpsSpeedKmh: Float? = nil
        public var fusedSpeedKmh: Float? = nil
        public var speedSource: String = "none"
        public var deadReckoningSec: Float = 0
        public var gpsAltitudeMeters: Float? = nil
        public var gpsBearingDeg: Float? = nil
        public var gpsAccuracyMeters: Float? = nil
        public var calibrated: Bool = false
    }

    private let lock = NSLock()
    private let motionManager = CMMotionManager()
    private let altimeter = CMAltimeter()
    private let opQueue: OperationQueue = {
        let q = OperationQueue()
        q.name = "com.carcast.ios.telemetry"
        q.maxConcurrentOperationCount = 1
        return q
    }()

    private var running = false
    private var lastAccessMs: Int64 = 0
    private var idleTimer: DispatchSourceTimer?

    private var mountMode: String = "flat"
    private var pitchOffsetDeg: Float = 0
    private var rollOffsetDeg: Float = 0
    private var seaLevelHpa: Float = 1013.25
    private var calibrated = false

    private var rawPitchDeg: Float = 0
    private var rawRollDeg: Float = 0
    private var azimuthDeg: Float = 0
    private var magneticUt: Float? = nil
    private var yawRateDegPerSec: Float = 0
    private var lonG: Float = 0
    private var latG: Float = 0
    private var totalG: Float = 0
    private var peakG: Float = 0
    private var peakAccelG: Float = 0
    private var peakBrakeG: Float = 0
    private var peakLeftG: Float = 0
    private var peakRightG: Float = 0
    private var prevLonG: Float = 0
    private var prevSampleTime: TimeInterval = 0
    private var jerkMps3: Float = 0
    private var bumpCount: Int = 0
    private var waveRing: [Float] = []
    private var pressureHpa: Float? = nil
    private var altitudeMeters: Float? = nil
    private var hasCompass = false
    private var hasAttitude = false
    private var hasGyro = false
    private var hasMotion = false
    private var hasBarometer = false

    public init() {}

    deinit {
        stopLocked()
    }

    public func getSnapshot() -> Snapshot {
        let nowMs = Int64(Date().timeIntervalSince1970 * 1000)
        lock.lock()
        lastAccessMs = nowMs
        if !running {
            startLocked()
        }
        let snap = buildSnapshotLocked(nowMs: nowMs)
        lock.unlock()
        return snap
    }

    public func calibrateLevel(mountModeCode: String?, seaLevelOverride: Float?, knownAltitude: Float?) -> Snapshot {
        let nowMs = Int64(Date().timeIntervalSince1970 * 1000)
        lock.lock()
        lastAccessMs = nowMs
        if !running { startLocked() }
        if let m = mountModeCode, !m.isEmpty {
            mountMode = m
        }
        pitchOffsetDeg = rawPitchDeg
        rollOffsetDeg = rawRollDeg
        peakG = 0
        peakAccelG = 0
        peakBrakeG = 0
        peakLeftG = 0
        peakRightG = 0
        bumpCount = 0
        if let qnh = seaLevelOverride, qnh >= 900, qnh <= 1080 {
            seaLevelHpa = qnh
        } else if let knownAlt = knownAltitude, let p = pressureHpa, p > 300 {
            let factor = pow(1.0 - Double(knownAlt) / 44330.0, 5.255)
            if factor > 0.1 {
                seaLevelHpa = Float(Double(p) / factor)
            }
        }
        calibrated = true
        let snap = buildSnapshotLocked(nowMs: nowMs)
        lock.unlock()
        return snap
    }

    public func resetPeaks() -> Snapshot {
        let nowMs = Int64(Date().timeIntervalSince1970 * 1000)
        lock.lock()
        peakG = 0
        peakAccelG = 0
        peakBrakeG = 0
        peakLeftG = 0
        peakRightG = 0
        bumpCount = 0
        let snap = buildSnapshotLocked(nowMs: nowMs)
        lock.unlock()
        return snap
    }

    public func stop() {
        lock.lock()
        stopLocked()
        lock.unlock()
    }

    private func startLocked() {
        guard !running else { return }
        running = true
        if motionManager.isDeviceMotionAvailable {
            motionManager.deviceMotionUpdateInterval = 0.05 // 20Hz smooth & low battery
            let refFrame: CMAttitudeReferenceFrame =
                CMMotionManager.availableAttitudeReferenceFrames().contains(.xMagneticNorthZVertical)
                ? .xMagneticNorthZVertical
                : .xArbitraryZVertical
            motionManager.startDeviceMotionUpdates(using: refFrame, to: opQueue) { [weak self] dm, _ in
                guard let self, let dm else { return }
                self.consumeDeviceMotion(dm)
            }
        }
        if CMAltimeter.isRelativeAltitudeAvailable() {
            altimeter.startRelativeAltitudeUpdates(to: opQueue) { [weak self] data, _ in
                guard let self, let data else { return }
                self.consumeAltimeter(data)
            }
        }
        let timer = DispatchSource.makeTimerSource(queue: DispatchQueue.global(qos: .utility))
        timer.schedule(deadline: .now() + 2.5, repeating: 2.5)
        timer.setEventHandler { [weak self] in
            guard let self else { return }
            let nowMs = Int64(Date().timeIntervalSince1970 * 1000)
            self.lock.lock()
            if self.running && (nowMs - self.lastAccessMs) > 8_000 {
                self.stopLocked()
            }
            self.lock.unlock()
        }
        timer.resume()
        idleTimer = timer
    }

    private func stopLocked() {
        guard running else { return }
        running = false
        idleTimer?.cancel()
        idleTimer = nil
        motionManager.stopDeviceMotionUpdates()
        altimeter.stopRelativeAltitudeUpdates()
    }

    private func consumeDeviceMotion(_ dm: CMDeviceMotion) {
        lock.lock()
        defer { lock.unlock() }
        hasAttitude = true
        hasGyro = true
        hasMotion = true

        let pitch = Float(dm.attitude.pitch * 180.0 / .pi)
        let roll = Float(dm.attitude.roll * 180.0 / .pi)
        rawPitchDeg = pitch
        rawRollDeg = roll

        if dm.heading >= 0 {
            hasCompass = true
            azimuthDeg = Float(dm.heading)
        } else {
            let yaw = Float(-dm.attitude.yaw * 180.0 / .pi)
            azimuthDeg = (yaw.truncatingRemainder(dividingBy: 360) + 360).truncatingRemainder(dividingBy: 360)
            hasCompass = true
        }

        let mf = dm.magneticField.field
        if dm.magneticField.accuracy != .uncalibrated {
            magneticUt = Float(sqrt(mf.x * mf.x + mf.y * mf.y + mf.z * mf.z))
        }

        yawRateDegPerSec = Float(dm.rotationRate.z * 180.0 / .pi)

        let ua = dm.userAcceleration
        let rawLon = mountMode == "vertical" ? Float(-ua.z) : Float(ua.y)
        let rawLat = Float(ua.x)
        let rawVert = mountMode == "vertical" ? Float(ua.y) : Float(ua.z)

        // Low-pass smooth for realistic vehicle chassis feel
        lonG = lonG * 0.72 + rawLon * 0.28
        latG = latG * 0.72 + rawLat * 0.28
        totalG = hypot(lonG, latG)
        if totalG > peakG { peakG = totalG }
        if lonG > peakAccelG { peakAccelG = lonG }
        if -lonG > peakBrakeG { peakBrakeG = -lonG }
        if -latG > peakLeftG { peakLeftG = -latG }
        if latG > peakRightG { peakRightG = latG }

        let ts = dm.timestamp
        if prevSampleTime > 0 {
            let dt = max(0.01, ts - prevSampleTime)
            jerkMps3 = abs(lonG - prevLonG) * 9.80665 / Float(dt)
        }
        prevLonG = lonG
        prevSampleTime = ts

        if abs(rawVert) > 0.38 {
            bumpCount += 1
        }
        waveRing.append(rawVert)
        if waveRing.count > 28 {
            waveRing.removeFirst(waveRing.count - 28)
        }
    }

    private func consumeAltimeter(_ data: CMAltitudeData) {
        lock.lock()
        defer { lock.unlock() }
        let hpa = Float(data.pressure.doubleValue * 10.0) // kPa -> hPa
        if hpa > 300 && hpa < 1200 {
            hasBarometer = true
            pressureHpa = hpa
            let alt = Float(44330.0 * (1.0 - pow(Double(hpa) / Double(seaLevelHpa), 0.1903)))
            altitudeMeters = alt
        }
    }

    private func buildSnapshotLocked(nowMs: Int64) -> Snapshot {
        var s = Snapshot(timestampMs: nowMs, active: running)
        s.mountMode = mountMode
        s.mountModeLabel = mountMode == "vertical" ? "支架竖放" : "中控平放"
        s.hasCompass = hasCompass
        s.azimuthDeg = azimuthDeg
        s.cardinal = Self.cardinalCN(azimuthDeg)
        s.magneticFieldUt = magneticUt
        if let ut = magneticUt {
            if ut > 85 || ut < 15 {
                s.magneticHealth = "interference"
                s.magneticHealthLabel = "附近有强磁干扰"
            } else {
                s.magneticHealth = "normal"
                s.magneticHealthLabel = "磁场正常"
            }
        }
        s.hasBarometer = hasBarometer
        s.pressureHpa = pressureHpa
        s.seaLevelPressureHpa = seaLevelHpa
        s.altitudeMeters = altitudeMeters
        s.altitudeSource = hasBarometer ? "barometer" : "none"

        let relPitch = rawPitchDeg - pitchOffsetDeg
        let relRoll = rawRollDeg - rollOffsetDeg
        s.hasAttitude = hasAttitude
        s.pitchDeg = relPitch
        s.rollDeg = relRoll
        s.gradePercent = Float(tan(Double(relPitch) * .pi / 180.0) * 100.0)
        s.hasGyro = hasGyro
        s.yawRateDegPerSec = yawRateDegPerSec
        s.hasMotion = hasMotion
        s.longitudinalG = lonG
        s.lateralG = latG
        s.totalG = totalG
        s.peakG = peakG
        s.peakAccelG = peakAccelG
        s.peakBrakeG = peakBrakeG
        s.peakLeftG = peakLeftG
        s.peakRightG = peakRightG
        s.jerkMps3 = jerkMps3
        s.bumpCount = bumpCount
        s.suspensionWave = waveRing

        let vRms: Float = waveRing.isEmpty ? 0 : sqrt(waveRing.reduce(0) { $0 + $1 * $1 } / Float(waveRing.count))
        s.verticalRmsG = vRms
        if vRms > 0.24 {
            s.roadSurface = "rough"
            s.roadSurfaceLabel = "路面颠簸"
        } else if vRms > 0.11 {
            s.roadSurface = "moderate"
            s.roadSurfaceLabel = "轻微起伏"
        } else {
            s.roadSurface = "smooth"
            s.roadSurfaceLabel = "路面平稳"
        }
        s.smoothnessScore = max(45, min(100, Int(100 - jerkMps3 * 7.5 - vRms * 55)))

        if lonG > 0.16 {
            s.drivingState = "accelerating"
            s.drivingStateLabel = "加速推背"
        } else if lonG < -0.18 {
            s.drivingState = "braking"
            s.drivingStateLabel = "线性制动"
        } else if abs(latG) > 0.18 || abs(yawRateDegPerSec) > 16 {
            s.drivingState = "cornering"
            s.drivingStateLabel = "过弯姿态"
        } else if totalG > 0.04 || vRms > 0.03 {
            s.drivingState = "cruising"
            s.drivingStateLabel = "平稳巡航"
        } else {
            s.drivingState = "parked"
            s.drivingStateLabel = "停驻待机"
        }

        s.deviceCharging = UIDevice.current.batteryState == .charging || UIDevice.current.batteryState == .full
        s.calibrated = calibrated
        return s
    }

    private static func cardinalCN(_ deg: Float) -> String {
        let dirs = ["正北", "东北", "正东", "东南", "正南", "西南", "正西", "西北"]
        let idx = Int(((deg + 22.5).truncatingRemainder(dividingBy: 360)) / 45.0) & 7
        return dirs[idx]
    }
}
