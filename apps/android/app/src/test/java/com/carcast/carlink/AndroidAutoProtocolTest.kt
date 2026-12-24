package com.carcast.carlink

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.nio.ByteBuffer
import java.security.KeyStore
import java.security.SecureRandom
import java.security.cert.X509Certificate
import javax.net.ssl.KeyManagerFactory
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLEngineResult
import javax.net.ssl.TrustManager
import javax.net.ssl.X509TrustManager

class AndroidAutoProtocolTest {

    @Test
    fun encodesAndReassemblesMultiFragmentLargeIdrMessage() {
        val bigPayload = ByteArray(40_000) { (it * 31 and 0xFF).toByte() }
        val frames = AndroidAutoProtocol.encodeMessageFrames(
            channelId = AndroidAutoProtocol.CH_VIDEO,
            messageId = AndroidAutoProtocol.MSG_AV_MEDIA_WITH_TIMESTAMP,
            body = bigPayload,
            isControl = false,
            encrypt = null,
        )
        assertEquals(3, frames.size)

        val wireStream = ByteArrayOutputStream()
        for (f in frames) wireStream.write(f)
        val input = ByteArrayInputStream(wireStream.toByteArray())

        val assembler = AndroidAutoProtocol.FrameAssembler()
        val f1 = AndroidAutoProtocol.readRawFrame(input)
        assertTrue(f1.isFirst && !f1.isLast)
        assertNull(assembler.accept(f1, f1.payload))

        val f2 = AndroidAutoProtocol.readRawFrame(input)
        assertTrue(!f2.isFirst && !f2.isLast)
        assertNull(assembler.accept(f2, f2.payload))

        val f3 = AndroidAutoProtocol.readRawFrame(input)
        assertTrue(!f3.isFirst && f3.isLast)
        val assembled = assembler.accept(f3, f3.payload)
        assertNotNull(assembled)
        assertEquals(AndroidAutoProtocol.CH_VIDEO, assembled!!.channelId)
        assertEquals(AndroidAutoProtocol.MSG_AV_MEDIA_WITH_TIMESTAMP, assembled.messageId)
        assertArrayEquals(bigPayload, assembled.body)
    }

    @Test
    fun buildsValidServiceDiscoveryResponseAndControlMessages() {
        val preset = AndroidAutoProtocol.selectVideoPreset(1920, 960, 60)
        assertEquals(AndroidAutoProtocol.VIDEO_RES_1080P, preset.resolutionEnum)
        assertEquals(1920, preset.width)
        assertEquals(1080, preset.height)
        assertEquals(60, preset.fps)

        val sdr = AndroidAutoProtocol.buildServiceDiscoveryResponse(preset)
        val map = CarLifeProtocol.parseProto(sdr)
        assertEquals("JY Cast Cockpit", CarLifeProtocol.protoString(map, 2))
        assertEquals(1L, CarLifeProtocol.protoInt(map, 6))
        assertEquals("JYCast", CarLifeProtocol.protoString(map, 7))

        val setupResp = CarLifeProtocol.parseProto(AndroidAutoProtocol.buildAvSetupResponse(maxUnacked = 8, configIndex = 0))
        assertEquals(AndroidAutoProtocol.AV_SETUP_STATUS_OK.toLong(), CarLifeProtocol.protoInt(setupResp, 1))
        assertEquals(8L, CarLifeProtocol.protoInt(setupResp, 2))
        assertEquals(0L, CarLifeProtocol.protoInt(setupResp, 3))

        val ack = CarLifeProtocol.parseProto(AndroidAutoProtocol.buildAvMediaAck(sessionId = 7, count = 1))
        assertEquals(7L, CarLifeProtocol.protoInt(ack, 1))
        assertEquals(1L, CarLifeProtocol.protoInt(ack, 2))

        val night = CarLifeProtocol.parseProto(AndroidAutoProtocol.buildNightModeEvent(true))
        val innerNight = CarLifeProtocol.parseProto(night[10]!!.bytes!!)
        assertEquals(1L, CarLifeProtocol.protoInt(innerNight, 1))

        val driving = CarLifeProtocol.parseProto(AndroidAutoProtocol.buildDrivingStatusEvent(0))
        val innerDriving = CarLifeProtocol.parseProto(driving[13]!!.bytes!!)
        assertEquals(0L, CarLifeProtocol.protoInt(innerDriving, 1))
    }

    @Test
    fun encodesTouchAndExtractsTimestampedAvPayload() {
        val touchMsg = AndroidAutoProtocol.buildTouchEventIndication(
            timestampMicros = 123456789L,
            points = listOf(
                AndroidAutoProtocol.TouchPoint(320, 240, 0),
                AndroidAutoProtocol.TouchPoint(640, 480, 1),
            ),
            actionIndex = 1,
            touchAction = AndroidAutoProtocol.TOUCH_ACTION_POINTER_DOWN,
        )
        val outer = CarLifeProtocol.parseProto(touchMsg)
        assertEquals(123456789L, CarLifeProtocol.protoInt(outer, 1))
        val touch = CarLifeProtocol.parseProto(outer[3]!!.bytes!!)
        assertEquals(1L, CarLifeProtocol.protoInt(touch, 2))
        assertEquals(AndroidAutoProtocol.TOUCH_ACTION_POINTER_DOWN.toLong(), CarLifeProtocol.protoInt(touch, 3))

        val body = byteArrayOf(0, 0, 0, 0, 0, 0, 0x03, 0xE8.toByte(), 0x00, 0x00, 0x00, 0x01, 0x67)
        val extracted = AndroidAutoProtocol.extractAvPayload(AndroidAutoProtocol.MSG_AV_MEDIA_WITH_TIMESTAMP, body)
        assertNotNull(extracted)
        assertEquals(1000L, extracted!!.first)
        assertArrayEquals(byteArrayOf(0x00, 0x00, 0x00, 0x01, 0x67), extracted.second)
    }

    @Test
    fun mapsAndroidAutoSourceProfileAndAudioFocusStates() {
        assertEquals(CarLinkSourceProfile.ANDROID_AUTO, CarLinkSourceProfile.fromId("android_auto"))
        assertEquals(
            AndroidAutoProtocol.AUDIO_FOCUS_STATE_GAIN,
            AndroidAutoProtocol.mapAudioFocusRequestToState(AndroidAutoProtocol.AUDIO_FOCUS_REQ_GAIN),
        )
        assertEquals(
            AndroidAutoProtocol.AUDIO_FOCUS_STATE_GAIN_TRANSIENT_GUIDANCE_ONLY,
            AndroidAutoProtocol.mapAudioFocusRequestToState(AndroidAutoProtocol.AUDIO_FOCUS_REQ_GAIN_NAVI),
        )
        assertEquals(
            AndroidAutoProtocol.AUDIO_FOCUS_STATE_LOSS,
            AndroidAutoProtocol.mapAudioFocusRequestToState(AndroidAutoProtocol.AUDIO_FOCUS_REQ_RELEASE),
        )
    }

    @Test
    fun tlsEngineCompletesMtlsHandshakeAndRoundTripsEncryptedPayloads() {
        val cert = AndroidAutoTlsEngine.parseCertificate(AndroidAutoTlsEngine.DEFAULT_HEAD_UNIT_CERT_PEM)
        val key = AndroidAutoTlsEngine.parsePkcs8PrivateKey(AndroidAutoTlsEngine.DEFAULT_HEAD_UNIT_KEY_PKCS8_PEM)
        val ks = KeyStore.getInstance(KeyStore.getDefaultType()).apply {
            load(null, null)
            setKeyEntry("srv", key, CharArray(0), arrayOf(cert))
        }
        val kmf = KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm()).apply {
            init(ks, CharArray(0))
        }
        val trustAll = arrayOf<TrustManager>(
            object : X509TrustManager {
                override fun checkClientTrusted(chain: Array<out X509Certificate>?, authType: String?) = Unit
                override fun checkServerTrusted(chain: Array<out X509Certificate>?, authType: String?) = Unit
                override fun getAcceptedIssuers(): Array<X509Certificate> = emptyArray()
            },
        )
        val serverCtx = SSLContext.getInstance("TLSv1.2").apply {
            init(kmf.keyManagers, trustAll, SecureRandom())
        }
        val serverEngine = serverCtx.createSSLEngine().apply {
            useClientMode = false
            needClientAuth = true
        }
        serverEngine.beginHandshake()

        val clientEngine = AndroidAutoTlsEngine()
        assertFalse(clientEngine.isHandshakeComplete)

        var toServer = clientEngine.beginHandshake()
        var steps = 0
        while (!clientEngine.isHandshakeComplete && steps < 20) {
            steps++
            val srvIn = ByteBuffer.wrap(toServer)
            val srvApp = ByteBuffer.allocate(32_768)
            val srvOut = ByteArrayOutputStream()
            var guard = 0
            while (guard++ < 32) {
                when (serverEngine.handshakeStatus) {
                    SSLEngineResult.HandshakeStatus.NEED_TASK -> {
                        var t = serverEngine.delegatedTask
                        while (t != null) {
                            t.run()
                            t = serverEngine.delegatedTask
                        }
                    }
                    SSLEngineResult.HandshakeStatus.NEED_UNWRAP -> {
                        if (!srvIn.hasRemaining()) break
                        srvApp.clear()
                        serverEngine.unwrap(srvIn, srvApp)
                    }
                    SSLEngineResult.HandshakeStatus.NEED_WRAP -> {
                        val netBuf = ByteBuffer.allocate(32_768)
                        serverEngine.wrap(ByteBuffer.allocate(0), netBuf)
                        netBuf.flip()
                        if (netBuf.hasRemaining()) {
                            val b = ByteArray(netBuf.remaining())
                            netBuf.get(b)
                            srvOut.write(b)
                        }
                    }
                    else -> break
                }
            }
            val fromServer = srvOut.toByteArray()
            toServer = if (fromServer.isNotEmpty()) clientEngine.processHandshakeInput(fromServer) else ByteArray(0)
        }

        assertTrue("Client TLS 1.2 mTLS handshake must complete", clientEngine.isHandshakeComplete)
        assertNotNull(serverEngine.session.peerCertificates.firstOrNull())

        // Verify client -> server encryption and server -> client decryption
        val sample = "JYCast-AndroidAuto-AAP-v1.6".toByteArray()
        val encryptedFromClient = clientEngine.encrypt(sample)
        val srvDecBuf = ByteBuffer.allocate(4096)
        serverEngine.unwrap(ByteBuffer.wrap(encryptedFromClient), srvDecBuf)
        srvDecBuf.flip()
        val srvPlain = ByteArray(srvDecBuf.remaining()).also { srvDecBuf.get(it) }
        assertArrayEquals(sample, srvPlain)

        val srvEncBuf = ByteBuffer.allocate(4096)
        serverEngine.wrap(ByteBuffer.wrap(sample), srvEncBuf)
        srvEncBuf.flip()
        val encryptedFromServer = ByteArray(srvEncBuf.remaining()).also { srvEncBuf.get(it) }
        val clientPlain = clientEngine.decrypt(encryptedFromServer)
        assertArrayEquals(sample, clientPlain)

        clientEngine.close()
    }
}
