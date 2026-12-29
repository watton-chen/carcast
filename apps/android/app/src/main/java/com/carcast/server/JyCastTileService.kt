package com.carcast.server

import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import androidx.core.content.ContextCompat
import com.carcast.data.ConfigStore

/**
 * Android 下拉状态栏快捷磁贴：无需打开 App，下拉一点即启停 JY Cast 车机互联服务并实时显示连接状态。
 */
class JyCastTileService : TileService() {

    companion object {
        fun requestRefresh(context: Context) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return
            runCatching {
                requestListeningState(
                    context.applicationContext,
                    ComponentName(context.applicationContext, JyCastTileService::class.java)
                )
            }
        }
    }

    override fun onStartListening() {
        super.onStartListening()
        renderTileState()
    }

    override fun onClick() {
        super.onClick()
        val running = CarCastServerService.running.value
        val prefs = runCatching { ConfigStore(applicationContext).load() }.getOrNull()
        if (!running && prefs?.privacyAccepted != true) {
            // 首次尚未同意隐私协议时引导进主页一次
            val launch = Intent(applicationContext, com.carcast.MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                val pi = PendingIntent.getActivity(
                    applicationContext,
                    202,
                    launch,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                runCatching { startActivityAndCollapse(pi) }
            } else {
                @Suppress("DEPRECATION")
                runCatching { startActivityAndCollapse(launch) }
            }
            return
        }
        if (running) {
            runCatching {
                applicationContext.startService(Intent(applicationContext, CarCastServerService::class.java).apply {
                    action = CarCastServerService.ACTION_STOP_SERVER
                })
            }
        } else {
            runCatching {
                ContextCompat.startForegroundService(
                    applicationContext,
                    Intent(applicationContext, CarCastServerService::class.java).apply {
                        action = CarCastServerService.ACTION_START_SERVER
                    }
                )
            }
        }
        renderTileState(optimisticRunning = !running)
    }

    private fun renderTileState(optimisticRunning: Boolean? = null) {
        val tile = qsTile ?: return
        val running = optimisticRunning ?: CarCastServerService.running.value
        val clients = CarCastServerService.clientCount.value
        val carLink = CarCastServerService.carLinkState.value.active
        val virtual = CarCastServerService.casting.value && CarCastServerService.virtualMode.value

        tile.label = "JY Cast"
        tile.state = if (running) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            tile.subtitle = when {
                !running -> "未开启"
                carLink -> "手车互联中"
                virtual -> "独立副屏中"
                clients > 0 -> "已连 $clients 台车机"
                else -> "待车机连接"
            }
        }
        runCatching { tile.updateTile() }
    }
}
