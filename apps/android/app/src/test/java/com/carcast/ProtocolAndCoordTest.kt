package com.carcast

import com.carcast.model.AppPreferences
import com.carcast.model.PortalConfig
import com.carcast.rtc.AndroidScreenRtcEngine
import com.carcast.util.NetworkUtils
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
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

        val prefs = json.decodeFromString<AppPreferences>("""{"port":8889,"customSiteConfigured":false}""")
        assertEquals(8889, prefs.port)
    }

    @Test
    fun align16EnsuresHardwareEncoderCompatibility() {
        assertEquals(1088, AndroidScreenRtcEngine.align16(1080))
        assertEquals(480, AndroidScreenRtcEngine.align16(486))
        assertEquals(320, AndroidScreenRtcEngine.align16(100))
    }
}
