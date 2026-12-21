package com.carcast.shell

import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import com.carcast.util.LogBook

/**
 * 无线调试配对专用前台服务：
 * 在 OPPO ColorOS / Samsung OneUI / 小米 HyperOS 等系统上，只有前台服务通知能保证在用户切换到
 * 「开发者选项 → 无线调试 → 使用配对码配对设备」期间不被后台冻结或折叠，从而实现下拉通知栏直接内联填码。
 */
class AdbPairingService : Service() {

    companion object {
        const val ACTION_START = "com.carcast.shell.ACTION_START_PAIRING"
        const val ACTION_STOP = "com.carcast.shell.ACTION_STOP_PAIRING"
        private const val AUTO_STOP_TIMEOUT_MS = 5 * 60 * 1000L

        fun start(context: Context) {
            val intent = Intent(context.applicationContext, AdbPairingService::class.java).apply {
                action = ACTION_START
            }
            ContextCompat.startForegroundService(context.applicationContext, intent)
        }

        fun stop(context: Context) {
            runCatching {
                val intent = Intent(context.applicationContext, AdbPairingService::class.java).apply {
                    action = ACTION_STOP
                }
                context.applicationContext.startService(intent)
            }
        }
    }

    private val mainHandler = Handler(Looper.getMainLooper())
    private val autoStopRunnable = Runnable {
        LogBook.i("SHELL-PAIR", "Pairing foreground service auto-stopped after timeout")
        stopCleanly()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopCleanly()
            return START_NOT_STICKY
        }

        val currentPort = BuiltInAdbEngine.state.value.discoveredPairingPort
        val notification = BuiltInAdbEngine.buildPairingNotification(
            context = this,
            port = currentPort,
            statusText = if (currentPort > 0) {
                "已发现配对端口 :$currentPort，请直接点击下方「输入配对码」填写 6 位数字（勿关闭系统配对弹窗）"
            } else {
                "请保持系统「无线调试 → 使用配对码配对设备」弹窗开启，发现端口后立刻弹出输入框"
            },
            alertHeadsUp = currentPort > 0
        )

        val fgType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
        } else {
            0
        }
        ServiceCompat.startForeground(this, BuiltInAdbEngine.PAIRING_NOTIFICATION_ID, notification, fgType)
        BuiltInAdbEngine.startDiscoveryAndPairingNotification(this, showNotification = true)

        mainHandler.removeCallbacks(autoStopRunnable)
        mainHandler.postDelayed(autoStopRunnable, AUTO_STOP_TIMEOUT_MS)
        LogBook.i("SHELL-PAIR", "AdbPairingService foreground listening started")
        return START_NOT_STICKY
    }

    private fun stopCleanly() {
        mainHandler.removeCallbacks(autoStopRunnable)
        BuiltInAdbEngine.stopDiscovery()
        runCatching { ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE) }
        stopSelf()
    }

    override fun onDestroy() {
        mainHandler.removeCallbacks(autoStopRunnable)
        BuiltInAdbEngine.stopDiscovery()
        super.onDestroy()
    }
}
