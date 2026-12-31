import { sensor } from '@kit.SensorServiceKit';
import { hilog } from '@kit.PerformanceAnalysisKit';

const DOMAIN = 0x2300;
const TAG = 'JYCastTelemetry';

export interface TelemetrySnapshot {
  timestampMs: number;
  active: boolean;
  source: string;
  mountMode: string;
  mountModeLabel: string;
  hasCompass: boolean;
  azimuthDeg: number;
  cardinal: string;
  headingSource: string;
  magneticFieldUt: number | null;
  magneticHealth: string;
  magneticHealthLabel: string;
  hasBarometer: boolean;
  pressureHpa: number | null;
  seaLevelPressureHpa: number;
  pressureTrend: string;
  pressureTrendLabel: string;
  pressurePulseHpa: number;
  altitudeMeters: number | null;
  altitudeSource: string;
  verticalSpeedMpm: number;
  hasAttitude: boolean;
  pitchDeg: number;
  rollDeg: number;
  gradePercent: number;
  hasGyro: boolean;
  yawRateDegPerSec: number;
  turnRadiusMeters: number | null;
  hasMotion: boolean;
  longitudinalG: number;
  lateralG: number;
  totalG: number;
  peakG: number;
  peakAccelG: number;
  peakBrakeG: number;
  peakLeftG: number;
  peakRightG: number;
  jerkMps3: number;
  smoothnessScore: number;
  verticalRmsG: number;
  bumpCount: number;
  suspensionWave: number[];
  roadSurface: string;
  roadSurfaceLabel: string;
  hasLight: boolean;
  ambientLux: number | null;
  lightingScene: string;
  lightingSceneLabel: string;
  inTunnel: boolean;
  deviceTempC: number | null;
  deviceCharging: boolean;
  nvhEnabled: boolean;
  cabinNoiseDb: number | null;
  drivingState: string;
  drivingStateLabel: string;
  launchPhase: string;
  launchPhaseLabel: string;
  launchElapsedSec: number;
  launch0To60Sec: number | null;
  launch0To100Sec: number | null;
  best0To60Sec: number | null;
  best0To100Sec: number | null;
  hasGps: boolean;
  gpsSpeedKmh: number | null;
  fusedSpeedKmh: number | null;
  speedSource: string;
  deadReckoningSec: number;
  gpsAltitudeMeters: number | null;
  gpsBearingDeg: number | null;
  gpsAccuracyMeters: number | null;
  calibrated: boolean;
}

/**
 * HarmonyOS NEXT 按需车辆态势遥测引擎（与 Android / iOS /api/telemetry 100% 协议一致）
 * - 零后台常驻耗电：仅在收到 /api/telemetry 请求时开启传感器，连续 8 秒无轮询自动注销。
 */
export class TelemetrySensorBridge {
  private running: boolean = false;
  private lastAccessMs: number = 0;
  private idleTimerId: number = -1;

  private mountMode: string = 'flat';
  private pitchOffsetDeg: number = 0;
  private rollOffsetDeg: number = 0;
  private seaLevelHpa: number = 1013.25;
  private calibrated: boolean = false;

  private hasCompass: boolean = false;
  private hasAttitude: boolean = false;
  private hasGyro: boolean = false;
  private hasMotion: boolean = false;
  private hasBarometer: boolean = false;

  private azimuthDeg: number = 0;
  private rawPitchDeg: number = 0;
  private rawRollDeg: number = 0;
  private yawRateDegPerSec: number = 0;
  private lonG: number = 0;
  private latG: number = 0;
  private totalG: number = 0;
  private peakG: number = 0;
  private peakAccelG: number = 0;
  private peakBrakeG: number = 0;
  private peakLeftG: number = 0;
  private peakRightG: number = 0;
  private prevLonG: number = 0;
  private prevAccelMs: number = 0;
  private jerkMps3: number = 0;
  private bumpCount: number = 0;
  private waveRing: number[] = [];
  private pressureHpa: number | null = null;
  private altitudeMeters: number | null = null;

  getSnapshot(): TelemetrySnapshot {
    const now = Date.now();
    this.lastAccessMs = now;
    if (!this.running) {
      this.startSensors();
    }
    return this.buildSnapshot(now);
  }

  calibrateLevel(mountModeCode?: string, seaLevelOverride?: number, knownAltitude?: number): TelemetrySnapshot {
    const now = Date.now();
    this.lastAccessMs = now;
    if (!this.running) {
      this.startSensors();
    }
    if (mountModeCode && mountModeCode.length > 0) {
      this.mountMode = mountModeCode;
    }
    this.pitchOffsetDeg = this.rawPitchDeg;
    this.rollOffsetDeg = this.rawRollDeg;
    this.resetPeakCounters();
    if (seaLevelOverride !== undefined && seaLevelOverride >= 900 && seaLevelOverride <= 1080) {
      this.seaLevelHpa = seaLevelOverride;
    } else if (knownAltitude !== undefined && this.pressureHpa !== null && this.pressureHpa > 300) {
      const factor = Math.pow(1.0 - knownAltitude / 44330.0, 5.255);
      if (factor > 0.1) {
        this.seaLevelHpa = this.pressureHpa / factor;
      }
    }
    this.calibrated = true;
    return this.buildSnapshot(now);
  }

  resetPeaks(): TelemetrySnapshot {
    this.resetPeakCounters();
    return this.buildSnapshot(Date.now());
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    if (this.idleTimerId >= 0) {
      clearInterval(this.idleTimerId);
      this.idleTimerId = -1;
    }
    try { sensor.off(sensor.SensorId.LINEAR_ACCELEROMETER); } catch { /* ignore */ }
    try { sensor.off(sensor.SensorId.ORIENTATION); } catch { /* ignore */ }
    try { sensor.off(sensor.SensorId.GYROSCOPE); } catch { /* ignore */ }
    try { sensor.off(sensor.SensorId.BAROMETER); } catch { /* ignore */ }
    hilog.info(DOMAIN, TAG, 'Stopped HarmonyOS telemetry sensors (idle auto-sleep)');
  }

  private resetPeakCounters(): void {
    this.peakG = 0;
    this.peakAccelG = 0;
    this.peakBrakeG = 0;
    this.peakLeftG = 0;
    this.peakRightG = 0;
    this.bumpCount = 0;
  }

  private startSensors(): void {
    this.running = true;
    try {
      sensor.on(sensor.SensorId.LINEAR_ACCELEROMETER, (data: sensor.LinearAccelerometerResponse) => {
        this.hasMotion = true;
        const g = 9.80665;
        const rawLon = (this.mountMode === 'vertical' ? -data.z : data.y) / g;
        const rawLat = data.x / g;
        const rawVert = (this.mountMode === 'vertical' ? data.y : data.z) / g;
        this.lonG = this.lonG * 0.72 + rawLon * 0.28;
        this.latG = this.latG * 0.72 + rawLat * 0.28;
        this.totalG = Math.hypot(this.lonG, this.latG);
        if (this.totalG > this.peakG) this.peakG = this.totalG;
        if (this.lonG > this.peakAccelG) this.peakAccelG = this.lonG;
        if (-this.lonG > this.peakBrakeG) this.peakBrakeG = -this.lonG;
        if (-this.latG > this.peakLeftG) this.peakLeftG = -this.latG;
        if (this.latG > this.peakRightG) this.peakRightG = this.latG;

        const now = Date.now();
        if (this.prevAccelMs > 0) {
          const dt = Math.max(0.02, (now - this.prevAccelMs) / 1000.0);
          this.jerkMps3 = Math.abs(this.lonG - this.prevLonG) * g / dt;
        }
        this.prevLonG = this.lonG;
        this.prevAccelMs = now;

        if (Math.abs(rawVert) > 0.38) this.bumpCount += 1;
        this.waveRing.push(rawVert);
        if (this.waveRing.length > 28) {
          this.waveRing.shift();
        }
      }, { interval: 50_000_000 });
    } catch {
      // Linear accelerometer unavailable
    }

    try {
      sensor.on(sensor.SensorId.ORIENTATION, (data: sensor.OrientationResponse) => {
        this.hasCompass = true;
        this.hasAttitude = true;
        this.azimuthDeg = ((data.alpha % 360) + 360) % 360;
        this.rawPitchDeg = data.beta;
        this.rawRollDeg = data.gamma;
      }, { interval: 50_000_000 });
    } catch {
      // Orientation unavailable
    }

    try {
      sensor.on(sensor.SensorId.GYROSCOPE, (data: sensor.GyroscopeResponse) => {
        this.hasGyro = true;
        this.yawRateDegPerSec = data.z * (180.0 / Math.PI);
      }, { interval: 50_000_000 });
    } catch {
      // Gyroscope unavailable
    }

    try {
      sensor.on(sensor.SensorId.BAROMETER, (data: sensor.BarometerResponse) => {
        const hpa = data.pressure;
        if (hpa > 300 && hpa < 1200) {
          this.hasBarometer = true;
          this.pressureHpa = hpa;
          this.altitudeMeters = 44330.0 * (1.0 - Math.pow(hpa / this.seaLevelHpa, 0.1903));
        }
      }, { interval: 200_000_000 });
    } catch {
      // Barometer optional
    }

    if (this.idleTimerId < 0) {
      this.idleTimerId = setInterval(() => {
        if (this.running && Date.now() - this.lastAccessMs > 8_000) {
          this.stop();
        }
      }, 2500);
    }
    hilog.info(DOMAIN, TAG, 'Started HarmonyOS telemetry sensors');
  }

  private buildSnapshot(now: number): TelemetrySnapshot {
    const relPitch = this.rawPitchDeg - this.pitchOffsetDeg;
    const relRoll = this.rawRollDeg - this.rollOffsetDeg;
    let sumSq = 0;
    for (let i = 0; i < this.waveRing.length; i++) {
      sumSq += this.waveRing[i] * this.waveRing[i];
    }
    const vRms = this.waveRing.length > 0 ? Math.sqrt(sumSq / this.waveRing.length) : 0;
    let roadSurface = 'smooth';
    let roadSurfaceLabel = '路面平稳';
    if (vRms > 0.24) {
      roadSurface = 'rough';
      roadSurfaceLabel = '路面颠簸';
    } else if (vRms > 0.11) {
      roadSurface = 'moderate';
      roadSurfaceLabel = '轻微起伏';
    }

    let drivingState = 'parked';
    let drivingStateLabel = '停驻待机';
    if (this.lonG > 0.16) {
      drivingState = 'accelerating';
      drivingStateLabel = '加速推背';
    } else if (this.lonG < -0.18) {
      drivingState = 'braking';
      drivingStateLabel = '线性制动';
    } else if (Math.abs(this.latG) > 0.18 || Math.abs(this.yawRateDegPerSec) > 16) {
      drivingState = 'cornering';
      drivingStateLabel = '过弯姿态';
    } else if (this.totalG > 0.04 || vRms > 0.03) {
      drivingState = 'cruising';
      drivingStateLabel = '平稳巡航';
    }

    const smooth = Math.max(45, Math.min(100, Math.round(100 - this.jerkMps3 * 7.5 - vRms * 55)));
    return {
      timestampMs: now,
      active: this.running,
      source: 'harmony_sensors',
      mountMode: this.mountMode,
      mountModeLabel: this.mountMode === 'vertical' ? '支架竖放' : '中控平放',
      hasCompass: this.hasCompass,
      azimuthDeg: this.azimuthDeg,
      cardinal: this.cardinalCN(this.azimuthDeg),
      headingSource: 'magnetic',
      magneticFieldUt: null,
      magneticHealth: 'normal',
      magneticHealthLabel: '磁场正常',
      hasBarometer: this.hasBarometer,
      pressureHpa: this.pressureHpa,
      seaLevelPressureHpa: this.seaLevelHpa,
      pressureTrend: 'steady',
      pressureTrendLabel: '气压稳定',
      pressurePulseHpa: 0,
      altitudeMeters: this.altitudeMeters,
      altitudeSource: this.hasBarometer ? 'barometer' : 'none',
      verticalSpeedMpm: 0,
      hasAttitude: this.hasAttitude,
      pitchDeg: relPitch,
      rollDeg: relRoll,
      gradePercent: Math.tan((relPitch * Math.PI) / 180.0) * 100.0,
      hasGyro: this.hasGyro,
      yawRateDegPerSec: this.yawRateDegPerSec,
      turnRadiusMeters: null,
      hasMotion: this.hasMotion,
      longitudinalG: this.lonG,
      lateralG: this.latG,
      totalG: this.totalG,
      peakG: this.peakG,
      peakAccelG: this.peakAccelG,
      peakBrakeG: this.peakBrakeG,
      peakLeftG: this.peakLeftG,
      peakRightG: this.peakRightG,
      jerkMps3: this.jerkMps3,
      smoothnessScore: smooth,
      verticalRmsG: vRms,
      bumpCount: this.bumpCount,
      suspensionWave: this.waveRing.slice(),
      roadSurface,
      roadSurfaceLabel,
      hasLight: false,
      ambientLux: null,
      lightingScene: 'indoor',
      lightingSceneLabel: '柔和光线',
      inTunnel: false,
      deviceTempC: null,
      deviceCharging: false,
      nvhEnabled: false,
      cabinNoiseDb: null,
      drivingState,
      drivingStateLabel,
      launchPhase: 'idle',
      launchPhaseLabel: '待命',
      launchElapsedSec: 0,
      launch0To60Sec: null,
      launch0To100Sec: null,
      best0To60Sec: null,
      best0To100Sec: null,
      hasGps: false,
      gpsSpeedKmh: null,
      fusedSpeedKmh: null,
      speedSource: 'none',
      deadReckoningSec: 0,
      gpsAltitudeMeters: null,
      gpsBearingDeg: null,
      gpsAccuracyMeters: null,
      calibrated: this.calibrated
    };
  }

  private cardinalCN(deg: number): string {
    const dirs: string[] = ['正北', '东北', '正东', '东南', '正南', '西南', '正西', '西北'];
    const idx = Math.floor((((deg + 22.5) % 360) + 360) % 360 / 45.0) & 7;
    return dirs[idx];
  }
}
