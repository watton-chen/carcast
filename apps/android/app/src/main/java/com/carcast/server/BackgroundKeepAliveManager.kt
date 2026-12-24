package com.carcast.server

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.net.wifi.WifiManager
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import com.carcast.shizuku.ShizukuManager
import com.carcast.util.LogBook
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Pure Kotlin policy helper for foreground service typing, Android 15 timeout degradation,
 * and START_STICKY null-intent self-recovery (fully unit-testable on the JVM).
 */
object BackgroundKeepAlivePolicy {
    const val FGS_TYPE_DATA_SYNC = 1
    const val FGS_TYPE_MEDIA_PLAYBACK = 2
    const val FGS_TYPE_MEDIA_PROJECTION = 32

    fun resolveForegroundServiceTypes(
        includeMediaProjection: Boolean,
        dataSyncTimedOut: Boolean,
        mediaPlaybackFlag: Int = FGS_TYPE_MEDIA_PLAYBACK,
        dataSyncFlag: Int = FGS_TYPE_DATA_SYNC,
        mediaProjectionFlag: Int = FGS_TYPE_MEDIA_PROJECTION
    ): Int {
        var mask = mediaPlaybackFlag
        if (!dataSyncTimedOut) {
            mask = mask or dataSyncFlag
        }
        if (includeMediaProjection) {
            mask = mask or mediaProjectionFlag
        }
        return mask
    }

    fun shouldRestoreOnNullIntent(persistedRunning: Boolean): Boolean = persistedRunning

    fun isDataSyncTimeout(fgsType: Int, dataSyncFlag: Int = FGS_TYPE_DATA_SYNC): Boolean =
        (fgsType and dataSyncFlag) != 0
}

/**
 * Manages CPU PARTIAL_WAKE_LOCK, WIFI_MODE_FULL_LOW_LATENCY, persisted service-active state,
 * battery optimization exemption prompts, and automatic UID 2000 background whitelisting.
 */
class BackgroundKeepAliveManager(context: Context) {

    private val appContext = context.applicationContext
    private val prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    private val lock = Any()
    private val uid2000WhitelistApplied = AtomicBoolean(false)

    private var wakeLock: PowerManager.WakeLock? = null
    private var wifiLock: WifiManager.WifiLock? = null

    fun setServiceShouldRun(shouldRun: Boolean) {
        prefs.edit().putBoolean(KEY_SERVICE_SHOULD_RUN, shouldRun).apply()
    }

    fun wasServiceRunning(): Boolean = prefs.getBoolean(KEY_SERVICE_SHOULD_RUN, false)

    fun acquireLocks() {
        synchronized(lock) {
            runCatching {
                val existingWake = wakeLock
                if (existingWake == null || !existingWake.isHeld) {
                    val pm = appContext.getSystemService(Context.POWER_SERVICE) as? PowerManager
                    val wl = pm?.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, WAKE_LOCK_TAG)?.apply {
                        setReferenceCounted(false)
                        acquire()
                    }
                    wakeLock = wl
                }
            }.onFailure { err ->
                LogBook.w("KEEPALIVE", "Failed to acquire PARTIAL_WAKE_LOCK: ${err.message}")
            }

            runCatching {
                val existingWifi = wifiLock
                if (existingWifi == null || !existingWifi.isHeld) {
                    val wm = appContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
                    val lockMode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        WifiManager.WIFI_MODE_FULL_LOW_LATENCY
                    } else {
                        @Suppress("DEPRECATION")
                        WifiManager.WIFI_MODE_FULL_HIGH_PERF
                    }
                    val wl = wm?.createWifiLock(lockMode, WIFI_LOCK_TAG)?.apply {
                        setReferenceCounted(false)
                        acquire()
                    }
                    wifiLock = wl
                }
            }.onFailure { err ->
                LogBook.w("KEEPALIVE", "Failed to acquire WIFI_MODE_FULL_LOW_LATENCY: ${err.message}")
            }
        }
    }

    fun releaseLocks() {
        synchronized(lock) {
            runCatching {
                wakeLock?.let { if (it.isHeld) it.release() }
            }
            wakeLock = null

            runCatching {
                wifiLock?.let { if (it.isHeld) it.release() }
            }
            wifiLock = null
        }
    }

    fun isHoldingLocks(): Boolean = synchronized(lock) {
        (wakeLock?.isHeld == true) || (wifiLock?.isHeld == true)
    }

    /**
     * When the built-in UID 2000 shell bridge is ready, silently whitelist the app from
     * Doze and background restrictions once per process lifetime.
     */
    fun maybeApplyUid2000BackgroundWhitelist(scope: CoroutineScope) {
        if (!ShizukuManager.isReady()) return
        if (!uid2000WhitelistApplied.compareAndSet(false, true)) return
        val pkg = appContext.packageName
        scope.launch(Dispatchers.IO) {
            val ok = runCatching {
                val idleOut = ShizukuManager.execShell("dumpsys deviceidle whitelist +$pkg")
                val anyBgOut = ShizukuManager.execShell("cmd appops set $pkg RUN_ANY_IN_BACKGROUND allow")
                val bgOut = ShizukuManager.execShell("cmd appops set $pkg RUN_IN_BACKGROUND allow")
                val hasErr = idleOut.startsWith("ERR:") && anyBgOut.startsWith("ERR:") && bgOut.startsWith("ERR:")
                if (!hasErr) {
                    LogBook.i("KEEPALIVE", "Applied UID 2000 Doze & background whitelist for $pkg")
                }
                !hasErr
            }.getOrDefault(false)
            if (!ok) {
                uid2000WhitelistApplied.set(false)
            }
        }
    }

    companion object {
        private const val PREFS_NAME = "carcast_keepalive_prefs"
        private const val KEY_SERVICE_SHOULD_RUN = "service_should_run"
        private const val WAKE_LOCK_TAG = "JYCast:ServerKeepAlive"
        private const val WIFI_LOCK_TAG = "JYCast:WifiLowLatency"

        fun isIgnoringBatteryOptimizations(context: Context): Boolean {
            return runCatching {
                val pm = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
                pm?.isIgnoringBatteryOptimizations(context.packageName) ?: true
            }.getOrDefault(true)
        }

        /**
         * Opens the system one-tap "Allow background usage / Unrestricted" prompt, with
         * automatic fallback to the battery optimization list or app details page on OEM ROMs.
         */
        fun openBatteryOptimizationSettings(context: Context): Boolean {
            val pkgUri = Uri.parse("package:${context.packageName}")
            val candidates = listOf(
                Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, pkgUri),
                Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS),
                Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkgUri)
            )
            for (intent in candidates) {
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                val started = runCatching {
                    context.startActivity(intent)
                    true
                }.getOrDefault(false)
                if (started) return true
            }
            return false
        }
    }
}
