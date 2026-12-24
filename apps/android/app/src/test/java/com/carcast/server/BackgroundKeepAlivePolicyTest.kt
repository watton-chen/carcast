package com.carcast.server

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class BackgroundKeepAlivePolicyTest {

    @Test
    fun resolveForegroundServiceTypes_includesMediaPlaybackAndDataSyncByDefault() {
        val mask = BackgroundKeepAlivePolicy.resolveForegroundServiceTypes(
            includeMediaProjection = false,
            dataSyncTimedOut = false
        )
        assertEquals(
            BackgroundKeepAlivePolicy.FGS_TYPE_MEDIA_PLAYBACK or BackgroundKeepAlivePolicy.FGS_TYPE_DATA_SYNC,
            mask
        )
    }

    @Test
    fun resolveForegroundServiceTypes_addsMediaProjectionWhenMirrorCasting() {
        val mask = BackgroundKeepAlivePolicy.resolveForegroundServiceTypes(
            includeMediaProjection = true,
            dataSyncTimedOut = false
        )
        assertEquals(
            BackgroundKeepAlivePolicy.FGS_TYPE_MEDIA_PLAYBACK or
                BackgroundKeepAlivePolicy.FGS_TYPE_DATA_SYNC or
                BackgroundKeepAlivePolicy.FGS_TYPE_MEDIA_PROJECTION,
            mask
        )
    }

    @Test
    fun resolveForegroundServiceTypes_dropsDataSyncAfterAndroid15Timeout() {
        val serverOnlyMask = BackgroundKeepAlivePolicy.resolveForegroundServiceTypes(
            includeMediaProjection = false,
            dataSyncTimedOut = true
        )
        assertEquals(BackgroundKeepAlivePolicy.FGS_TYPE_MEDIA_PLAYBACK, serverOnlyMask)

        val mirrorMask = BackgroundKeepAlivePolicy.resolveForegroundServiceTypes(
            includeMediaProjection = true,
            dataSyncTimedOut = true
        )
        assertEquals(
            BackgroundKeepAlivePolicy.FGS_TYPE_MEDIA_PLAYBACK or
                BackgroundKeepAlivePolicy.FGS_TYPE_MEDIA_PROJECTION,
            mirrorMask
        )
    }

    @Test
    fun isDataSyncTimeout_matchesExactOrCombinedMask() {
        assertTrue(BackgroundKeepAlivePolicy.isDataSyncTimeout(BackgroundKeepAlivePolicy.FGS_TYPE_DATA_SYNC))
        assertTrue(
            BackgroundKeepAlivePolicy.isDataSyncTimeout(
                BackgroundKeepAlivePolicy.FGS_TYPE_DATA_SYNC or BackgroundKeepAlivePolicy.FGS_TYPE_MEDIA_PLAYBACK
            )
        )
        assertFalse(BackgroundKeepAlivePolicy.isDataSyncTimeout(BackgroundKeepAlivePolicy.FGS_TYPE_MEDIA_PLAYBACK))
        assertFalse(BackgroundKeepAlivePolicy.isDataSyncTimeout(0))
    }

    @Test
    fun shouldRestoreOnNullIntent_respectsPersistedServerFlag() {
        assertTrue(BackgroundKeepAlivePolicy.shouldRestoreOnNullIntent(persistedRunning = true))
        assertFalse(BackgroundKeepAlivePolicy.shouldRestoreOnNullIntent(persistedRunning = false))
    }
}
