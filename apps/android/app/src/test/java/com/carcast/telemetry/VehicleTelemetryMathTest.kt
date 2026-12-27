package com.carcast.telemetry

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs

class VehicleTelemetryMathTest {

    @Test
    fun pressureToAltitude_standardAtmosphereMatchesPhysics() {
        // 标准海平面 1013.25 hPa -> 0 m
        assertEquals(0f, VehicleTelemetryMath.pressureToAltitudeMeters(1013.25f), 0.5f)
        // 900 hPa 约合 988 m
        val alt900 = VehicleTelemetryMath.pressureToAltitudeMeters(900f)
        assertTrue("Expected ~988m, got $alt900", alt900 in 970f..1010f)
        // 反推 QNH 校准可精准闭环
        val qnh = VehicleTelemetryMath.seaLevelPressureFromKnownAltitude(900f, 1000f)
        val recalibrated = VehicleTelemetryMath.pressureToAltitudeMeters(900f, qnh)
        assertTrue(abs(recalibrated - 1000f) < 1.5f)
    }

    @Test
    fun cardinalDirection_andSmoothAngle_handleWrapAround() {
        assertEquals("正北", VehicleTelemetryMath.cardinalDirection(0f))
        assertEquals("正北", VehicleTelemetryMath.cardinalDirection(359f))
        assertEquals("东北", VehicleTelemetryMath.cardinalDirection(45f))
        assertEquals("正东", VehicleTelemetryMath.cardinalDirection(90f))
        assertEquals("正南", VehicleTelemetryMath.cardinalDirection(180f))
        assertEquals("西北", VehicleTelemetryMath.cardinalDirection(315f))

        // 358° 向 2° 平滑应走短弧穿过 0°，而非倒退到 180°
        val mid = VehicleTelemetryMath.smoothAngleDeg(358f, 2f, 0.5f)
        assertTrue("Expected ~0°, got $mid", mid < 2f || mid > 358f)
    }

    @Test
    fun inferDrivingState_distinguishesParkedMotionSlopeAndTurns() {
        assertEquals(
            VehicleTelemetryMath.DrivingState.PARKED,
            VehicleTelemetryMath.inferDrivingState(
                VehicleTelemetryMath.RawMotionSample(0.01f, 0.01f, 0.01f, 0f, 0f)
            )
        )
        assertEquals(
            VehicleTelemetryMath.DrivingState.ACCELERATING,
            VehicleTelemetryMath.inferDrivingState(
                VehicleTelemetryMath.RawMotionSample(0.24f, 0.02f, 0.04f, 0f, 45f)
            )
        )
        assertEquals(
            VehicleTelemetryMath.DrivingState.BRAKING,
            VehicleTelemetryMath.inferDrivingState(
                VehicleTelemetryMath.RawMotionSample(-0.31f, 0.01f, 0.05f, 0f, 30f)
            )
        )
        assertEquals(
            VehicleTelemetryMath.DrivingState.CORNERING_LEFT,
            VehicleTelemetryMath.inferDrivingState(
                VehicleTelemetryMath.RawMotionSample(0.03f, 0.25f, 0.04f, 0f, 38f)
            )
        )
        assertEquals(
            VehicleTelemetryMath.DrivingState.CLIMBING,
            VehicleTelemetryMath.inferDrivingState(
                VehicleTelemetryMath.RawMotionSample(0.05f, 0.01f, 0.05f, 5.2f, 52f)
            )
        )
        assertEquals(
            VehicleTelemetryMath.DrivingState.CRUISING,
            VehicleTelemetryMath.inferDrivingState(
                VehicleTelemetryMath.RawMotionSample(0.04f, 0.02f, 0.05f, 0.8f, 65f)
            )
        )
    }

    @Test
    fun pitchGradeAndRoadSurface_behaveWithinExpectedRanges() {
        assertEquals(0f, VehicleTelemetryMath.pitchDegToGradePercent(0f), 0.05f)
        // 45° 约合 100% 坡度
        assertEquals(100f, VehicleTelemetryMath.pitchDegToGradePercent(45f), 0.5f)
        assertEquals(VehicleTelemetryMath.RoadSurface.SMOOTH, VehicleTelemetryMath.inferRoadSurface(0.02f))
        assertEquals(VehicleTelemetryMath.RoadSurface.MODERATE, VehicleTelemetryMath.inferRoadSurface(0.09f))
        assertEquals(VehicleTelemetryMath.RoadSurface.ROUGH, VehicleTelemetryMath.inferRoadSurface(0.22f))
        assertEquals(VehicleTelemetryMath.PressureTrend.RISING, VehicleTelemetryMath.inferPressureTrend(0.3f))
        assertEquals(VehicleTelemetryMath.PressureTrend.STEADY, VehicleTelemetryMath.inferPressureTrend(0.05f))
        assertEquals(VehicleTelemetryMath.PressureTrend.FALLING, VehicleTelemetryMath.inferPressureTrend(-0.4f))
    }
}
