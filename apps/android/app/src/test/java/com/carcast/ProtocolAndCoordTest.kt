package com.carcast

import com.carcast.model.AppPreferences
import com.carcast.model.PortalConfig
import com.carcast.oppo.CarLifeHeadUnitProbe
import com.carcast.rtc.AndroidScreenRtcEngine
import com.carcast.shizuku.ShizukuManager
import com.carcast.util.NetworkUtils
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test
import java.io.File

class ProtocolAndCoordTest {
    @Test
    fun resolveSafeFileBlocksTraversal() {
        val root = File("/tmp/carcast-android-test-root")
        assertNotNull(NetworkUtils.resolveSafeFile(root, "index.html"))
        assertNull(NetworkUtils.resolveSafeFile(root, "../../etc/passwd"))
    }

    @Test
    fun patchMdnsCandidateReplacesLocalHost() {
        val raw = "candidate:1 1 udp 2122260223 abcdef-1234.local 50000 typ host"
        val patched = NetworkUtils.patchMdnsCandidate(raw, "192.168.43.1")
        assertEquals("candidate:1 1 udp 2122260223 192.168.43.1 50000 typ host", patched)
    }

    @Test
    fun portalConfigSerializationRoundTrip() {
        val json = Json { encodeDefaults = true; ignoreUnknownKeys = true }
        val cfg = PortalConfig(portalMode = "custom_site", showClock = false)
        val encoded = json.encodeToString(cfg)
        val decoded = json.decodeFromString<PortalConfig>(encoded)
        assertEquals("custom_site", decoded.portalMode)
        assertEquals(false, decoded.showClock)
        assertEquals(4, decoded.widgets.size)

        // 验证兼容旧版无 carModePackages 字段的 JSON
        val legacyPrefs = json.decodeFromString<AppPreferences>("""{"port":8889,"customSiteConfigured":false}""")
        assertEquals(emptyList<String>(), legacyPrefs.carModePackages)
    }

    @Test
    fun align16EnsuresHardwareEncoderCompatibility() {
        assertEquals(1088, AndroidScreenRtcEngine.align16(1080))
        assertEquals(480, AndroidScreenRtcEngine.align16(486))
        assertEquals(320, AndroidScreenRtcEngine.align16(100))
    }

    @Test
    fun carLifeCmdFrameRoundTrip() {
        val payload = CarLifeHeadUnitProbe.buildProtocolVersionPayload(2, 0)
        val frame = CarLifeHeadUnitProbe.encodeCmdFrame(CarLifeHeadUnitProbe.MSG_CMD_HU_PROTOCOL_VERSION, payload)
        assertEquals(8 + payload.size, frame.size)

        val header = CarLifeHeadUnitProbe.decodeCmdHeader(frame.copyOf(8))
        assertEquals(payload.size, header.payloadLength)
        assertEquals(CarLifeHeadUnitProbe.MSG_CMD_HU_PROTOCOL_VERSION, header.serviceType)
        assertArrayEquals(payload, frame.copyOfRange(8, frame.size))
    }

    @Test
    fun parseActivitiesFromDumpsysExtractsHiddenComponents() {
        val sample = """
          Activity Resolver Table:
            Non-Data Actions:
              android.intent.action.MAIN:
                12ab34 com.heytap.opluscarlink/.ui.CarLinkMainActivity filter 9988
                56cd78 com.heytap.opluscarlink/com.heytap.opluscarlink.car.CarDesktopActivity filter 7766
                aa11bb com.heytap.opluscarlink/.service.KeepAliveService filter 1122
        """.trimIndent()
        val parsed = ShizukuManager.parseActivitiesFromDumpsys("com.heytap.opluscarlink", sample)
        assertEquals(2, parsed.size)
        assertEquals("com.heytap.opluscarlink.car.CarDesktopActivity", parsed[0].className)
        assertEquals("com.heytap.opluscarlink.ui.CarLinkMainActivity", parsed[1].className)
    }
}
