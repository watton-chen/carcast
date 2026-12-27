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
    }
}
