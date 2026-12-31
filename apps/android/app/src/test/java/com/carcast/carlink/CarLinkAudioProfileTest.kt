package com.carcast.carlink

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class CarLinkAudioProfileTest {

    @Test
    fun mapsAllFiveOemsToExpectedAudioProfiles() {
        assertEquals(CarLinkAudioProfile.OPPO_8_6_8_260, CarLinkAudioProfile.select(CarLinkSourceProfile.OPPO))
        assertEquals(CarLinkAudioProfile.VIVO_8_8_4_273, CarLinkAudioProfile.select(CarLinkSourceProfile.VIVO))
        assertEquals(CarLinkAudioProfile.XIAOMI_PCM_V1, CarLinkAudioProfile.select(CarLinkSourceProfile.XIAOMI))
        assertEquals(CarLinkAudioProfile.HONOR_8_8_5_274, CarLinkAudioProfile.select(CarLinkSourceProfile.HONOR))
        assertEquals(CarLinkAudioProfile.ANDROID_AUTO_PCM, CarLinkAudioProfile.select(CarLinkSourceProfile.ANDROID_AUTO))
        assertEquals(CarLinkAudioProfile.PCM_V1_COMPATIBILITY, CarLinkAudioProfile.select(CarLinkSourceProfile.FLYME))
        assertEquals(CarLinkAudioProfile.PCM_V1_COMPATIBILITY, CarLinkAudioProfile.select(CarLinkSourceProfile.SAMSUNG))
        assertEquals(CarLinkSourceProfile.FLYME, CarLinkSourceProfile.fromId("flyme"))
        assertTrue(CarLinkSourceProfile.FLYME.packages.contains("com.upuphone.carlink"))
    }

    @Test
    fun parsesMediaInitAndResamplesMono16kTo48kStereo20msBlock() {
        val initBody = CarLifeProtocol.fields(1 to 16000L, 2 to 1L, 3 to 16L)
        val initEvent = CarLinkAudioProtocol.parse(
            profile = CarLinkAudioProfile.OPPO_8_6_8_260,
            isTts = true,
            msgId = CarLifeProtocol.MSG_TTS_INIT,
            rawBody = initBody,
            decrypt = { it },
        )
        assertTrue(initEvent is CarLinkAudioEvent.Init)
        val fmt = (initEvent as CarLinkAudioEvent.Init).format
        assertEquals(16000, fmt.sampleRate)
        assertEquals(1, fmt.channels)

        val mixer = CarLinkPcmMixer()
        mixer.accept(initEvent)
        // Push 25ms of 16kHz mono PCM = 400 samples = 800 bytes -> resamples to 1200 frames = 4800 bytes (>= 3840B)
        val pcmMono = ByteArray(800) { if (it % 2 == 0) 0x20 else 0x01 }
        mixer.accept(CarLinkAudioEvent.Pcm(isTts = true, data = pcmMono))

        val block = mixer.pollBlock(muteTts = false)
        assertNotNull(block)
        assertEquals(CarLinkPcmMixer.BLOCK_BYTES, block!!.size)
    }

    @Test
    fun audioOwnershipKeepsPhoneReplayActiveUntilBrowserConfirmsPlayback() {
        // Default / autoplay-blocked / disconnected / encoder error -> MUST NOT mute local phone/BT replay
        assertEquals(
            false,
            CarLinkAudioOwnership.shouldMuteLocalReplay(
                browserAudioPreferred = true,
                browserConnected = true,
                browserAudioConfirmedActive = false,
                opusEncoderHasError = false,
            ),
        )
        assertEquals(
            false,
            CarLinkAudioOwnership.shouldMuteLocalReplay(
                browserAudioPreferred = false,
                browserConnected = true,
                browserAudioConfirmedActive = true,
                opusEncoderHasError = false,
            ),
        )
        assertEquals(
            false,
            CarLinkAudioOwnership.shouldMuteLocalReplay(
                browserAudioPreferred = true,
                browserConnected = false,
                browserAudioConfirmedActive = true,
                opusEncoderHasError = false,
            ),
        )
        assertEquals(
            false,
            CarLinkAudioOwnership.shouldMuteLocalReplay(
                browserAudioPreferred = true,
                browserConnected = true,
                browserAudioConfirmedActive = true,
                opusEncoderHasError = true,
            ),
        )
        // Only when ALL 4 hold -> mute local replay so only car browser outputs audio
        assertEquals(
            true,
            CarLinkAudioOwnership.shouldMuteLocalReplay(
                browserAudioPreferred = true,
                browserConnected = true,
                browserAudioConfirmedActive = true,
                opusEncoderHasError = false,
            ),
        )
    }

    @Test
    fun replayUsageUsesUnknownForOppoAndVivoToAvoidOemRecapture() {
        assertEquals(
            android.media.AudioAttributes.USAGE_UNKNOWN,
            CarLinkAudioOwnership.replayUsageFor(CarLinkSourceProfile.OPPO, isTts = false),
        )
        assertEquals(
            android.media.AudioAttributes.USAGE_UNKNOWN,
            CarLinkAudioOwnership.replayUsageFor(CarLinkSourceProfile.VIVO, isTts = false),
        )
        assertEquals(
            android.media.AudioAttributes.USAGE_UNKNOWN,
            CarLinkAudioOwnership.replayUsageFor(CarLinkSourceProfile.ANDROID_AUTO, isTts = false),
        )
        assertEquals(
            android.media.AudioAttributes.USAGE_MEDIA,
            CarLinkAudioOwnership.replayUsageFor(CarLinkSourceProfile.XIAOMI, isTts = false),
        )
        assertEquals(
            android.media.AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE,
            CarLinkAudioOwnership.replayUsageFor(CarLinkSourceProfile.OPPO, isTts = true),
        )
        assertEquals(
            android.media.AudioAttributes.USAGE_MEDIA,
            CarLinkAudioOwnership.replayUsageFor(CarLinkSourceProfile.FLYME, isTts = false),
        )
        assertEquals(
            android.media.AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE,
            CarLinkAudioOwnership.replayUsageFor(CarLinkSourceProfile.FLYME, isTts = true),
        )
        assertEquals(
            android.media.AudioAttributes.USAGE_ASSISTANT,
            CarLinkAudioOwnership.replayUsageFor(CarLinkSourceProfile.XIAOMI, isTts = true),
        )
    }

    @Test
    fun mediaDataIsPlaintextPcmWhileTtsDataAndInitAreDecrypted() {
        val rawPcm = ByteArray(4096) { (it and 0xFF).toByte() }
        // Must NOT call decrypt for MSG_MEDIA_DATA (0x30006) — matches CarMode AudioProtocol.parse [145]
        val mediaEv = CarLinkAudioProtocol.parse(
            profile = CarLinkAudioProfile.OPPO_8_6_8_260,
            isTts = false,
            msgId = CarLifeProtocol.MSG_MEDIA_DATA,
            rawBody = rawPcm,
            decrypt = { throw AssertionError("MSG_MEDIA_DATA must NOT be AES-decrypted") },
        )
        assertTrue(mediaEv is CarLinkAudioEvent.Pcm)
        assertEquals(4096, (mediaEv as CarLinkAudioEvent.Pcm).data.size)

        // MUST call decrypt for MSG_TTS_DATA (0x40003)
        var ttsDecryptCalled = false
        val ttsEv = CarLinkAudioProtocol.parse(
            profile = CarLinkAudioProfile.OPPO_8_6_8_260,
            isTts = true,
            msgId = CarLifeProtocol.MSG_TTS_DATA,
            rawBody = ByteArray(32) { 1 },
            decrypt = { bytes ->
                ttsDecryptCalled = true
                bytes
            },
        )
        assertTrue(ttsDecryptCalled)
        assertTrue(ttsEv is CarLinkAudioEvent.Pcm)
    }
}
