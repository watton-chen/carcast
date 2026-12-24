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
import java.security.SecureRandom
import java.security.cert.X509Certificate
import javax.net.ssl.KeyManager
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

        val presets = AndroidAutoProtocol.buildVideoPresets(1920, 960, 60)
        assertTrue(presets.size >= 3)
        assertEquals(AndroidAutoProtocol.VIDEO_RES_1080P, presets.first().resolutionEnum)
        assertEquals(AndroidAutoProtocol.VIDEO_RES_480P, presets.last().resolutionEnum)

        val sdr = AndroidAutoProtocol.buildServiceDiscoveryResponse(presets)
        val map = CarLifeProtocol.parseProto(sdr)
        assertEquals("JYCast", CarLifeProtocol.protoString(map, 2))
        assertEquals(0L, CarLifeProtocol.protoInt(map, 6)) // DRIVER_POSITION_LEFT = 0
        assertEquals("JY Cast Cockpit", CarLifeProtocol.protoString(map, 14))
        assertEquals(0L, CarLifeProtocol.protoInt(map, 15))
        assertNotNull(map[16]?.bytes)
        val huInfo = CarLifeProtocol.parseProto(map[17]!!.bytes!!)
        assertEquals("JYCast", CarLifeProtocol.protoString(huInfo, 1))
        assertEquals("JYCast WebCockpit", CarLifeProtocol.protoString(huInfo, 6))

        val setupResp = CarLifeProtocol.parseProto(AndroidAutoProtocol.buildAvSetupResponse(maxUnacked = 8, configCount = 1))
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
    fun bundledGalHeadUnitCertAndKeyParseWithMatchingModulus() {
        val galCert = AndroidAutoTlsEngine.parseCertificate(AndroidAutoTlsEngine.DEFAULT_HEAD_UNIT_CERT_PEM)
        val galKey = AndroidAutoTlsEngine.parsePkcs8PrivateKey(AndroidAutoTlsEngine.DEFAULT_HEAD_UNIT_KEY_PKCS8_PEM)
        val pubMod = (galCert.publicKey as java.security.interfaces.RSAPublicKey).modulus
        val privMod = (galKey as java.security.interfaces.RSAPrivateKey).modulus
        assertEquals(pubMod, privMod)
        val engine = AndroidAutoTlsEngine()
        assertFalse(engine.isHandshakeComplete)
        engine.close()
    }

    @Test
    fun tlsEngineCompletesMtlsHandshakeAndRoundTripsEncryptedPayloads() {
        // Use a standard RFC 5280 Zulu-time test cert for the in-JVM SunJSSE mock server
        // (SunJSSE on JDK 17 rejects -0700 UTCTime on the server-side peer parser, whereas Android Conscrypt accepts GAL certs).
        val cert = AndroidAutoTlsEngine.parseCertificate(TEST_ZULU_CERT_PEM)
        val key = AndroidAutoTlsEngine.parsePkcs8PrivateKey(TEST_ZULU_KEY_PEM)
        val serverKeyManagers = arrayOf<KeyManager>(AndroidAutoTlsEngine.buildSingleIdentityKeyManager(cert, key))
        val trustAll = arrayOf<TrustManager>(
            object : X509TrustManager {
                override fun checkClientTrusted(chain: Array<out X509Certificate>?, authType: String?) = Unit
                override fun checkServerTrusted(chain: Array<out X509Certificate>?, authType: String?) = Unit
                override fun getAcceptedIssuers(): Array<X509Certificate> = emptyArray()
            },
        )
        val serverCtx = SSLContext.getInstance("TLSv1.2").apply {
            init(serverKeyManagers, trustAll, SecureRandom())
        }
        val serverEngine = serverCtx.createSSLEngine().apply {
            useClientMode = false
            needClientAuth = true
        }
        serverEngine.beginHandshake()

        val clientEngine = AndroidAutoTlsEngine(TEST_ZULU_CERT_PEM, TEST_ZULU_KEY_PEM)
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
        val srvDecIn = ByteBuffer.wrap(encryptedFromClient)
        val srvDecBuf = ByteBuffer.allocate(serverEngine.session.applicationBufferSize.coerceAtLeast(32_768))
        while (srvDecIn.hasRemaining()) {
            val res = serverEngine.unwrap(srvDecIn, srvDecBuf)
            assertEquals(SSLEngineResult.Status.OK, res.status)
        }
        srvDecBuf.flip()
        val srvPlain = ByteArray(srvDecBuf.remaining()).also { srvDecBuf.get(it) }
        assertArrayEquals(sample, srvPlain)

        val srvEncBuf = ByteBuffer.allocate(serverEngine.session.packetBufferSize.coerceAtLeast(32_768))
        val wrapRes = serverEngine.wrap(ByteBuffer.wrap(sample), srvEncBuf)
        assertEquals(SSLEngineResult.Status.OK, wrapRes.status)
        srvEncBuf.flip()
        val encryptedFromServer = ByteArray(srvEncBuf.remaining()).also { srvEncBuf.get(it) }
        val clientPlain = clientEngine.decrypt(encryptedFromServer)
        assertArrayEquals(sample, clientPlain)

        clientEngine.close()
    }

    companion object {
        private const val TEST_ZULU_CERT_PEM =
            "-----BEGIN CERTIFICATE-----\n" +
                "MIIDFzCCAf+gAwIBAgIUM/t/gmM3r4KDqKm98W4npuOzP+owDQYJKoZIhvcNAQEL\n" +
                "BQAwGzEZMBcGA1UEAwwQanljYXN0LXVuaXQtdGVzdDAeFw0yNjEyMjQxNDU3MTNa\n" +
                "Fw00NjEyMTkxNDU3MTNaMBsxGTAXBgNVBAMMEGp5Y2FzdC11bml0LXRlc3QwggEi\n" +
                "MA0GCSqGSIb3DQEBAQUAA4IBDwAwggEKAoIBAQCNey24JXS4wJ0l63DwyxnTi1dT\n" +
                "oc3MmVJPhaVJAjPRlZITg8GVPOvnfEu7JnjOjH2PQiIJ70wPQhPLrU63mKWqky3z\n" +
                "Nb35jFNaDikvaNep/77I0RZgZ9U1jgc3z7cRsZ5fSKJ4DzBFn1lq8jqX9uHgsW/f\n" +
                "fAzS3GEjc12lUHsTwLrAUg9E28oKDViMN83eUT78iKAUB74feTIORMnHz4EyQQ7E\n" +
                "JzXvCSJ1I9vBL2VbZNYEfkabMcOr378h7X7IXOIoA+lIkiKgT0K8Nj4t2C6EQqIK\n" +
                "WWHixxM+fRn2P+h12PO5kl74RNaJ+IQyHBkWSxRZnxqApR67ON8RSeLBkO3JAgMB\n" +
                "AAGjUzBRMB0GA1UdDgQWBBTvnPzGqgFGcZcWi853NKzC3OL0/TAfBgNVHSMEGDAW\n" +
                "gBTvnPzGqgFGcZcWi853NKzC3OL0/TAPBgNVHRMBAf8EBTADAQH/MA0GCSqGSIb3\n" +
                "DQEBCwUAA4IBAQCJ2L3lOZQxgnscujeJSr77lm06WzP6WuChwKodBigMKt4MlH3D\n" +
                "sMvDjp1y9sa9ZwINSGRvGquHtPOmNJSsoeLuATa/mojtIdMGME7pQHGSAPCv6Lam\n" +
                "xxrYQHFg8HzsJJbPTihQfICZfJljsjfyVc5ECGoZM9xXyR7J9QkhFVQekvwfnkOB\n" +
                "XPn263UR0J6KJY1t1fLTfUsgwWqYnwq5xqp6YH5v/c/KcXclxnrq8AiXyGeDskhx\n" +
                "0zJWpMOH1TTw6guVe/oSRGzsn27l4ZMSeTD94M4QOy4PaPBOpG63Ur0q71K8k7KX\n" +
                "O/N+zFJ+6wtd83mBzc2gT7H2WNgsK6aptVar\n" +
                "-----END CERTIFICATE-----\n"

        private const val TEST_ZULU_KEY_PEM =
            "-----BEGIN PRIVATE KEY-----\n" +
                "MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQCNey24JXS4wJ0l\n" +
                "63DwyxnTi1dToc3MmVJPhaVJAjPRlZITg8GVPOvnfEu7JnjOjH2PQiIJ70wPQhPL\n" +
                "rU63mKWqky3zNb35jFNaDikvaNep/77I0RZgZ9U1jgc3z7cRsZ5fSKJ4DzBFn1lq\n" +
                "8jqX9uHgsW/ffAzS3GEjc12lUHsTwLrAUg9E28oKDViMN83eUT78iKAUB74feTIO\n" +
                "RMnHz4EyQQ7EJzXvCSJ1I9vBL2VbZNYEfkabMcOr378h7X7IXOIoA+lIkiKgT0K8\n" +
                "Nj4t2C6EQqIKWWHixxM+fRn2P+h12PO5kl74RNaJ+IQyHBkWSxRZnxqApR67ON8R\n" +
                "SeLBkO3JAgMBAAECggEAAnV4lvG3tJpMYONVpCmzejS6wM5YGE013AHznHA4XFUg\n" +
                "I8yvaZuUcgJ8AnWptdVFPV8l3kxVYxJ/65NIgfJaNru2Gbr+YT7qF++VEajdzquO\n" +
                "MklH/UbwsqyUPYkTonAW04scn7+L1DnvwOcS059Lz67lxdmPE38XBRm1L/FVIkO5\n" +
                "m6+wFRePl0t3LoWULIvijJH0bsYospQd98oopzYmutjMzrT9BpLJ8oBuau++VLSj\n" +
                "yhO1W7J6vXuNwSCXiuSXlUj8bvgEP0XyprlZFBOiMHTLYkeMfcIRFdmg+QSwaOy1\n" +
                "4mv0RyCah74bbEmXAiGXOKr0/doD6ILjJxlz51+7MQKBgQDHxrESv3VYEI0L5dA3\n" +
                "Y/19enOODYpzfemxK43jfQmXWWonLXrrir/MLbTJg6c9GUsQSUKPV/hdE/P38wVS\n" +
                "05OD3Lv4/2FieG3TCaI6I5Xvq9vtUA5qN7QJIkoOkiBbXjF8e7iatHLdUjV5FRdQ\n" +
                "UH0WZZmn5VUCnwARn3X0yLeOzQKBgQC1TH+MpAwp3AuK6TY1lClBSyDB2PSIRiAg\n" +
                "CR6jdJ9Epl/cPJc5Lw91AXLpBuEZ/1qdybsOYLQ+0de4pUbeh7+YwkZtthjgrj4N\n" +
                "xs5/Vkq5/ioOnVBpxtGrgWethXapRibyYSyLm4CwF+18TZBK+Hcn7Mn2lT4u3yIt\n" +
                "a2YFnFSi7QKBgCFjUqrIdsseEQShBviK7I2xDmj6WF5O9+SVW+RePGEgH36mujlt\n" +
                "efqc1O8s4qFyfboeFFKyqB6ePBL/ea9LDwdlt8C4pcT4TZqMrKE8200wEtSJoa8c\n" +
                "2ikAoxHmWCQNDQY6AzNP3zagC7HN1ZSlrxI0LscBrACBJFjNpsAfX5YtAoGBAKYr\n" +
                "a2zYn11ulhXIEyuglP+HgIqr89VDkQZL1Y0zwxcE9y/BSUncXGp93XjAGWnepoug\n" +
                "7pYLBKnfY72VnxMvkOjOiAbetIaarb2qznHgAbXfw2SJw75vwJVVklV00oHsDp5x\n" +
                "eoarDJRaGg2oeex9N5mcarBbshb75TOEEIpr8xcxAoGAev1qL8EE0T7BGk9z/lyn\n" +
                "8oWnhz/Op0JXUG8dw9h+FrNDmaBgehrPZZA06H7UkA9FVldEnGBTFu4UKKro3LiL\n" +
                "+HxLnRIEaX69Xnk+jbgjg+UD/AGkXojrYxAFMzVIF699v7LD/df3CL2avyLmBB1p\n" +
                "6Po1OXvlK90BFcK6klCJZTM=\n" +
                "-----END PRIVATE KEY-----\n"
    }
}
