package com.carcast.server

import android.Manifest
import android.annotation.SuppressLint
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.bluetooth.BluetoothDevice
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.carcast.MainActivity
import com.carcast.data.ConfigStore
import com.carcast.util.LogBook

/**
 * 车载蓝牙无感感应广播接收器：
 * - 上车手机自动连上极越车机蓝牙 -> 后台直接拉起 JY Cast 局域网服务（若系统策略拦截后台起前台服务，则弹出高优先级一键唤醒通知兜底）；
 * - 下车断开车机蓝牙 -> 启动 30 秒宽限期，无活跃车机连接时自动停服省电。
 */
class CarBluetoothReceiver : BroadcastReceiver() {

    companion object {
        private const val WAKE_CHANNEL_ID = "carcast_bt_wake"
        private const val WAKE_NOTIFICATION_ID = 1009

        fun hasBluetoothConnectPermission(context: Context): Boolean {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
            return ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.BLUETOOTH_CONNECT
            ) == PackageManager.PERMISSION_GRANTED
        }
    }

    @SuppressLint("MissingPermission")
    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        if (action != BluetoothDevice.ACTION_ACL_CONNECTED &&
            action != BluetoothDevice.ACTION_ACL_DISCONNECTED
        ) return

        val appCtx = context.applicationContext
        val prefs = runCatching { ConfigStore(appCtx).load() }.getOrNull() ?: return
        if (!prefs.autoStartOnCarBluetooth || !prefs.privacyAccepted) return
        if (!hasBluetoothConnectPermission(appCtx)) return

        val device: BluetoothDevice? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE, BluetoothDevice::class.java)
        } else {
            @Suppress("DEPRECATION")
            intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE)
        }
        val address = runCatching { device?.address }.getOrNull()
        val name = runCatching { device?.name }.getOrNull()

        if (!CarBluetoothPolicy.matchesTargetCar(prefs, address, name)) return

        if (action == BluetoothDevice.ACTION_ACL_CONNECTED) {
            LogBook.i("BT-AUTO", "Car Bluetooth connected (${name ?: address ?: "car"}) -> waking JY Cast")
            val svcIntent = Intent(appCtx, CarCastServerService::class.java).apply {
                this.action = CarCastServerService.ACTION_CAR_BT_CONNECTED
            }
            runCatching {
                ContextCompat.startForegroundService(appCtx, svcIntent)
                dismissWakeNotification(appCtx)
            }.onFailure { err ->
                LogBook.w("BT-AUTO", "Background FGS blocked (${err.javaClass.simpleName}), posting tap-to-wake banner")
                postTapToWakeNotification(appCtx, name ?: prefs.carBluetoothName.ifBlank { "极越车机" })
            }
        } else {
            if (!prefs.autoStopOnCarBluetoothDisconnect || !CarCastServerService.running.value) return
            LogBook.i("BT-AUTO", "Car Bluetooth disconnected (${name ?: address ?: "car"}) -> scheduling 30s grace stop")
            runCatching {
                appCtx.startService(Intent(appCtx, CarCastServerService::class.java).apply {
                    this.action = CarCastServerService.ACTION_CAR_BT_DISCONNECTED
                })
            }
        }
    }

    private fun postTapToWakeNotification(context: Context, carName: String) {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val ch = NotificationChannel(
                WAKE_CHANNEL_ID,
                "上车蓝牙感应唤醒",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "检测到爱车蓝牙连接时提醒一键启动 JY Cast"
            }
            nm.createNotificationChannel(ch)
        }
        val openIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
            putExtra("autoStartFromBt", true)
        }
        val pi = PendingIntent.getActivity(
            context,
            201,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val notif = NotificationCompat.Builder(context, WAKE_CHANNEL_ID)
            .setSmallIcon(android.R.drawable.stat_sys_data_bluetooth)
            .setContentTitle("已连上 $carName")
            .setContentText("轻触一键启动 JY Cast 车机互联")
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pi)
            .build()
        runCatching { nm.notify(WAKE_NOTIFICATION_ID, notif) }
    }

    private fun dismissWakeNotification(context: Context) {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        runCatching { nm.cancel(WAKE_NOTIFICATION_ID) }
    }
}
