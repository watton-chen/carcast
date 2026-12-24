package com.carcast

import com.carcast.model.AppPreferences
import com.carcast.model.PortalConfig
import com.carcast.rtc.AndroidScreenRtcEngine
import com.carcast.security.PinCheckResult
import com.carcast.security.SecurityGuard
import com.carcast.server.CarCastServerService
import com.carcast.util.NetworkUtils
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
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
    fun multiNicFilteringExcludesCellularAndTunnelsButKeepsRandomizedHotspotSubnets() {
        assertTrue(NetworkUtils.isExcludedInterfaceName("rmnet_data0"))
        assertTrue(NetworkUtils.isExcludedInterfaceName("ccmni1"))
        assertTrue(NetworkUtils.isExcludedInterfaceName("tun0"))
        assertTrue(NetworkUtils.isExcludedInterfaceName("v4-rmnet_data2"))
        assertTrue(NetworkUtils.isExcludedInterfaceName("clat4"))
        assertFalse(NetworkUtils.isExcludedInterfaceName("ap0"))
        assertFalse(NetworkUtils.isExcludedInterfaceName("swlan0"))
        assertFalse(NetworkUtils.isExcludedInterfaceName("wlan0"))
        assertFalse(NetworkUtils.isExcludedInterfaceName("wlan1"))
        assertFalse(NetworkUtils.isExcludedInterfaceName("rndis0"))

        assertTrue(NetworkUtils.sameIpv4Prefix24("10.119.57.177", "10.119.57.159"))
        assertFalse(NetworkUtils.sameIpv4Prefix24("10.119.57.177", "10.119.58.159"))
    }

    @Test
    fun patchMdnsInSdpAndCandidateExtractionHandleInlineAnswerCandidates() {
        val answerSdp = listOf(
            "v=0",
            "m=video 9 UDP/TLS/RTP/SAVPF 102",
            "a=candidate:4098 1 udp 2113937151 9b2f1c04-77a1.local 53120 typ host generation 0",
            "a=end-of-candidates"
        ).joinToString("\r\n")
        val patchedSdp = NetworkUtils.patchMdnsInSdp(answerSdp, "10.119.57.159")
        assertTrue(patchedSdp.contains("9b2f1c04-77a1.local 53120"))
        assertTrue(patchedSdp.contains("a=candidate:4098 1 udp 2113937151 10.119.57.159 53120 typ host generation 0"))

        val tcpPassive = "candidate:88 1 tcp 1518280447 10.119.57.177 41920 typ host tcptype passive generation 0"
        assertEquals("10.119.57.177", NetworkUtils.extractCandidateHost(tcpPassive))
        assertEquals("10.119.57.177:41920/tcp-passive", NetworkUtils.summarizeCandidate(tcpPassive))
    }

    @Test
    fun portalConfigSerializationRoundTrip() {
        val json = Json { encodeDefaults = true; ignoreUnknownKeys = true }
        val cfg = PortalConfig(portalMode = "custom_site", showClock = false)
        val encoded = json.encodeToString(cfg)
        val decoded = json.decodeFromString<PortalConfig>(encoded)
        assertEquals("custom_site", decoded.portalMode)
        assertEquals(false, decoded.showClock)
        assertEquals(2, decoded.widgets.size)
        assertEquals(listOf("cast", "media"), decoded.widgets.map { it.id })

        val prefs = json.decodeFromString<AppPreferences>("""{"port":8889,"customSiteConfigured":false}""")
        assertEquals(8889, prefs.port)
        assertTrue(prefs.advancedModeEnabled)
        assertTrue(AppPreferences().advancedModeEnabled)
    }

    @Test
    fun align16EnsuresHardwareEncoderCompatibility() {
        assertEquals(1088, AndroidScreenRtcEngine.align16(1080))
        assertEquals(480, AndroidScreenRtcEngine.align16(486))
        assertEquals(320, AndroidScreenRtcEngine.align16(100))
    }

    @Test
    fun adaptiveCaptureDimensionsHandlesFoldableCoverAndInnerScreens() {
        // 1. Z Fold8 Ultra 外屏窄竖屏 (968x2376)
        val (coverW, coverH) = CarCastServerService.computeAdaptiveCaptureDimensions(968, 2376, 800)
        assertEquals(1280, coverH)
        assertTrue("coverW=$coverW should be in 480..560", coverW in 480..560)

        // 2. Z Fold8 Ultra 展开态近正方形内屏 (2160x1912)
        val (innerW, innerH) = CarCastServerService.computeAdaptiveCaptureDimensions(2160, 1912, 800)
        assertTrue("innerW=$innerW should exceed innerH=$innerH", innerW > innerH)
        assertTrue("pixel budget ${innerW * innerH} should stay within 60fps H.264 cap", innerW * innerH <= 1_100_000)
        val expectedRatio = 2160.0 / 1912.0
        val actualRatio = innerW.toDouble() / innerH.toDouble()
        assertTrue("aspect ratio drift too high: $actualRatio vs $expectedRatio", kotlin.math.abs(actualRatio - expectedRatio) < 0.03)

        // 3. 普通宽横屏 (2400x1080)
        val (landW, landH) = CarCastServerService.computeAdaptiveCaptureDimensions(2400, 1080, 800)
        assertTrue("landW=$landW <= 1600", landW <= 1600)
        assertTrue("landH=$landH <= 800", landH <= 800)
    }

    @Test
    fun optimizeVideoSdpPrioritizesH264BaselineAndInjectsBitrate() {
        val sample = listOf(
            "v=0",
            "m=video 9 UDP/TLS/RTP/SAVPF 96 97 100 101 102 103",
            "c=IN IP4 0.0.0.0",
            "a=rtpmap:96 VP8/90000",
            "a=rtpmap:97 rtx/90000",
            "a=fmtp:97 apt=96",
            "a=rtpmap:100 H264/90000",
            "a=fmtp:100 level-asymmetry-allowed=1;packetization-mode=1;profile-level-id=640c1f",
            "a=rtpmap:101 rtx/90000",
            "a=fmtp:101 apt=100",
            "a=rtpmap:102 H264/90000",
            "a=fmtp:102 level-asymmetry-allowed=1;packetization-mode=1;profile-level-id=42e01f",
            "a=rtpmap:103 rtx/90000",
            "a=fmtp:103 apt=102"
        ).joinToString("\r\n")

        val out = NetworkUtils.optimizeVideoSdp(sample, 2500, 6000, 12000)
        val lines = out.split("\r\n")
        assertEquals("m=video 9 UDP/TLS/RTP/SAVPF 102 103 100 101 96 97", lines[1])
        assertEquals("b=AS:12000", lines[3])
        assertEquals(
            "a=fmtp:102 level-asymmetry-allowed=1;packetization-mode=1;profile-level-id=42e01f;x-google-min-bitrate=2500;x-google-start-bitrate=6000;x-google-max-bitrate=12000",
            lines.first { it.startsWith("a=fmtp:102 ") }
        )
    }

    @Test
    fun securityGuardEnforcesConstantTimePinLockoutAndOriginCheck() {
        var now = 1_000_000L
        val guard = SecurityGuard(maxFailures = 5, lockDurationMs = 30_000L, nowProvider = { now })

        assertEquals(PinCheckResult.Denied(4), guard.verifyPin("192.168.43.10", "000000", "482916"))
        assertEquals(PinCheckResult.Denied(3), guard.verifyPin("192.168.43.10", "111111", "482916"))
        assertEquals(PinCheckResult.Denied(2), guard.verifyPin("192.168.43.10", "222222", "482916"))
        assertEquals(PinCheckResult.Denied(1), guard.verifyPin("192.168.43.10", "333333", "482916"))
        assertEquals(PinCheckResult.Locked(30), guard.verifyPin("192.168.43.10", "444444", "482916"))
        // 锁定期间即使输对也必须拒绝
        assertTrue(guard.verifyPin("192.168.43.10", "482916", "482916") is PinCheckResult.Locked)

        // 30 秒后解锁放行
        now += 31_000L
        assertEquals(PinCheckResult.Allowed, guard.verifyPin("192.168.43.10", "482916", "482916"))

        // WebSocket Origin 同源防 CSWSH 校验
        assertTrue(SecurityGuard.isOriginAllowed(null, "192.168.43.1:8889"))
        assertTrue(SecurityGuard.isOriginAllowed("http://192.168.43.1:8889", "192.168.43.1:8889"))
        assertFalse(SecurityGuard.isOriginAllowed("https://evil.example.com", "192.168.43.1:8889"))
    }

    @Test
    fun mimeTypeCoversDracoWasmGlbAndWebpAssets() {
        assertEquals("application/wasm", NetworkUtils.mimeType("draco/draco_decoder.wasm"))
        assertEquals("model/gltf-binary", NetworkUtils.mimeType("car_model.glb"))
        assertEquals("model/gltf+json", NetworkUtils.mimeType("scene.gltf"))
        assertEquals("image/webp", NetworkUtils.mimeType("wp_01_thumb.webp"))
        assertEquals("image/gif", NetworkUtils.mimeType("live.gif"))
    }
}
