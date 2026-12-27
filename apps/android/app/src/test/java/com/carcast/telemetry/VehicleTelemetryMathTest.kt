package com.carcast.telemetry

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs

class VehicleTelemetryMathTest {

    @Test
    fun pressureToAltitude_standardAtmosphereMatchesPhysics() {
        assertEquals(0f, VehicleTelemetryMath.pressureToAltitudeMeters(1013.25f), 0.5f)
        val alt900 = VehicleTelemetryMath.pressureToAltitudeMeters(900f)
        assertTrue("Expected ~988m, got $alt900", alt900 in 970f..1010f)
        val qnh = VehicleTelemetryMath.seaLevelPressureFromKnownAltitude(900f, 1000f)
        val recalibrated = VehicleTelemetryMath.pressureToAltitudeMeters(900f, qnh)
        assertTrue(abs(recalibrated - 1000f) < 1.5f)
    }

    @Test
    fun mapPhoneVectorToVehicle_alignsFlatPortraitAndLandscapeMounts() {
        val flat = VehicleTelemetryMath.mapPhoneVectorToVehicle(1f, 2f, 3f, VehicleTelemetryMath.MountMode.FLAT)
        assertEquals(2f, flat.forward, 0.001f)
        assertEquals(1f, flat.right, 0.001f)
        assertEquals(3f, flat.up, 0.001f)

        val portrait = VehicleTelemetryMath.mapPhoneVectorToVehicle(1f, 2f, -3f, VehicleTelemetryMath.MountMode.PORTRAIT)
        assertEquals(3f, portrait.forward, 0.001f)
        assertEquals(1f, portrait.right, 0.001f)
        assertEquals(2f, portrait.up, 0.001f)

        val landscape = VehicleTelemetryMath.mapPhoneVectorToVehicle(4f, -2f, -3f, VehicleTelemetryMath.MountMode.LANDSCAPE)
        assertEquals(3f, landscape.forward, 0.001f)
        assertEquals(2f, landscape.right, 0.001f)
        assertEquals(4f, landscape.up, 0.001f)
    }

    @Test
    fun yawRateToTurnRadius_computesAccurateCurveRadius() {
        // 36 km/h = 10 m/s, 10 deg/s ≈ 0.1745 rad/s -> R ≈ 57.3 m
        val r = VehicleTelemetryMath.yawRateToTurnRadiusMeters(36f, 10f)
        assertNotNull(r)
        assertEquals(57.3f, r!!, 0.5f)
        // 低速或直行不报虚假转弯半径
        assertNull(VehicleTelemetryMath.yawRateToTurnRadiusMeters(3f, 10f))
        assertNull(VehicleTelemetryMath.yawRateToTurnRadiusMeters(60f, 1.0f))
    }

    @Test
    fun magneticHealth_lightingScene_andSmoothnessScore_workCorrectly() {
        assertEquals(VehicleTelemetryMath.MagneticHealth.NORMAL, VehicleTelemetryMath.inferMagneticHealth(48f))
        assertEquals(VehicleTelemetryMath.MagneticHealth.WEAK, VehicleTelemetryMath.inferMagneticHealth(12f))
        assertEquals(VehicleTelemetryMath.MagneticHealth.INTERFERENCE, VehicleTelemetryMath.inferMagneticHealth(95f))

        assertEquals(VehicleTelemetryMath.LightingScene.TUNNEL, VehicleTelemetryMath.inferLightingScene(8f, 0f))
        assertEquals(VehicleTelemetryMath.LightingScene.TUNNEL, VehicleTelemetryMath.inferLightingScene(45f, 0.12f))
        assertEquals(VehicleTelemetryMath.LightingScene.BRIGHT, VehicleTelemetryMath.inferLightingScene(1800f, 0f))

        val smooth = VehicleTelemetryMath.computeSmoothnessScore(0.3f, 0.02f)
        val harsh = VehicleTelemetryMath.computeSmoothnessScore(5.0f, 0.18f)
        assertTrue("Smooth score ($smooth) should be high", smooth >= 90)
        assertTrue("Harsh score ($harsh) should be much lower", harsh < 50)
    }

    @Test
    fun launchTimerStateMachine_armsLaunchesAndRecordsSplits() {
        val timer = VehicleTelemetryMath.LaunchTimerStateMachine()
        // 1. 停稳进入待命
        val s1 = timer.update(1000L, 0.01f, 0f)
        assertEquals(VehicleTelemetryMath.LaunchPhase.ARMED, s1.phase)
        // 2. 起步瞬时加速 >= 0.20G 自动触发起表
        val s2 = timer.update(1200L, 0.45f, 3f)
        assertEquals(VehicleTelemetryMath.LaunchPhase.RUNNING, s2.phase)
        // 3. 2.1 秒突破 60 km/h
        val s3 = timer.update(3300L, 0.50f, 62f)
        assertEquals(VehicleTelemetryMath.LaunchPhase.RUNNING, s3.phase)
        assertNotNull(s3.split0To60Sec)
        assertEquals(2.1f, s3.split0To60Sec!!, 0.05f)
        // 4. 3.8 秒突破 100 km/h 冲线锁定
        val s4 = timer.update(5000L, 0.42f, 101f)
        assertEquals(VehicleTelemetryMath.LaunchPhase.FINISHED, s4.phase)
        assertNotNull(s4.split0To100Sec)
        assertEquals(3.8f, s4.split0To100Sec!!, 0.05f)
        assertEquals(s4.split0To100Sec, s4.best0To100Sec)
    }

    @Test
    fun cardinalDirection_andDrivingState_handleAllCases() {
        assertEquals("正北", VehicleTelemetryMath.cardinalDirection(359f))
        assertEquals("东北", VehicleTelemetryMath.cardinalDirection(45f))
        assertEquals(
            VehicleTelemetryMath.DrivingState.TUNNEL,
            VehicleTelemetryMath.inferDrivingState(
                VehicleTelemetryMath.RawMotionSample(0.03f, 0.02f, 0.04f, 0f, 65f, inTunnel = true)
            )
        )
        assertEquals(
            VehicleTelemetryMath.DrivingState.ACCELERATING,
            VehicleTelemetryMath.inferDrivingState(
                VehicleTelemetryMath.RawMotionSample(0.26f, 0.02f, 0.04f, 0f, 55f)
            )
        )
        assertEquals(
            VehicleTelemetryMath.DrivingState.BRAKING,
            VehicleTelemetryMath.inferDrivingState(
                VehicleTelemetryMath.RawMotionSample(-0.30f, 0.01f, 0.05f, 0f, 35f)
            )
        )
        // 调低灵敏度后，轻微 0.14G 波动不再误触发加速/制动
        assertEquals(
            VehicleTelemetryMath.DrivingState.CRUISING,
            VehicleTelemetryMath.inferDrivingState(
                VehicleTelemetryMath.RawMotionSample(0.14f, 0.14f, 0.04f, 2f, 65f)
            )
        )
    }

    @Test
    fun complementarySpeedFusion_bridgesTunnelOutageAndAppliesZupt() {
        val fusion = VehicleTelemetryMath.ComplementarySpeedFusion()
        // 1. 初始 60 km/h GPS 锁定
        var snap = fusion.correctWithGps(nowMs = 1000L, gpsSpeedKmh = 60f, accuracyMeters = 4f)
        assertEquals("gps_fused", snap.source)
        assertEquals(60f, snap.speedKmh!!, 0.2f)

        // 2. 随后 1s 内无 GPS 刷新，以 +0.25G 加速预测 100ms 步进（Δv ≈ 0.25*9.80665*1*3.6 ≈ +8.8 km/h）
        for (i in 1..10) {
            snap = fusion.predict(nowMs = 1000L + i * 100L, longitudinalG = 0.25f, lateralG = 0f, verticalRmsG = 0.04f)
        }
        assertTrue("Expected smooth IMU prediction ~68.8 km/h, got ${snap.speedKmh}", snap.speedKmh!! in 66f..72f)

        // 3. 进入隧道丢星 5 秒，持续匀速滑行（不归零、自动切为 dead_reckoning）
        for (i in 1..50) {
            snap = fusion.predict(nowMs = 2000L + i * 100L, longitudinalG = 0.01f, lateralG = 0f, verticalRmsG = 0.03f, inTunnel = true)
        }
        assertEquals("dead_reckoning", snap.source)
        assertNotNull(snap.speedKmh)
        assertTrue("Speed should hold steady during 5s tunnel, got ${snap.speedKmh}", snap.speedKmh!! in 64f..72f)
        assertTrue("Dead reckoning duration should be ~6s, got ${snap.deadReckoningSec}", snap.deadReckoningSec >= 5.5f)

        // 4. 出隧道重新锁星 66 km/h，平滑收敛回 gps_fused
        snap = fusion.correctWithGps(nowMs = 7200L, gpsSpeedKmh = 66f, accuracyMeters = 5f, inTunnel = false)
        assertEquals("gps_fused", snap.source)
        assertTrue(abs(snap.speedKmh!! - 66f) < 3.5f)

        // 5. 低速停稳进入 ZUPT 零速锁止（独立验证防止等红灯漂移）
        val zuptFusion = VehicleTelemetryMath.ComplementarySpeedFusion()
        zuptFusion.correctWithGps(nowMs = 8000L, gpsSpeedKmh = 2.0f, accuracyMeters = 4f)
        for (i in 1..25) {
            snap = zuptFusion.predict(nowMs = 8000L + i * 100L, longitudinalG = 0.01f, lateralG = 0f, verticalRmsG = 0.01f)
        }
        assertTrue("ZUPT should damp low-speed drift to ~0, got ${snap.speedKmh}", snap.speedKmh!! < 0.6f)
    }
}
