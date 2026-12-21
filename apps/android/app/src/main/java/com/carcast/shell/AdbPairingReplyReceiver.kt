package com.carcast.shell

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.app.RemoteInput
import com.carcast.util.LogBook

/**
 * 接收通知栏快捷输入框（RemoteInput）提交的 6 位无线调试配对码，
 * 让用户停留在系统「开发者选项 → 无线调试」界面即可一键完成配对与 UID 2000 激活。
 */
class AdbPairingReplyReceiver : BroadcastReceiver() {

    companion object {
        const val ACTION_SUBMIT_PAIRING_CODE = "com.carcast.shell.ACTION_SUBMIT_PAIRING_CODE"
    }

    override fun onReceive(context: Context, intent: Intent?) {
        if (intent?.action != ACTION_SUBMIT_PAIRING_CODE) return
        val remoteInput = RemoteInput.getResultsFromIntent(intent) ?: return
        val code = remoteInput.getCharSequence(BuiltInAdbEngine.REMOTE_INPUT_PAIRING_CODE)?.toString()?.trim().orEmpty()
        val port = intent.getIntExtra(BuiltInAdbEngine.EXTRA_PAIRING_PORT, 0)
        LogBook.i("SHELL-PAIR", "Received inline notification pairing reply (port=$port, len=${code.length})")

        val pendingResult = goAsync()
        BuiltInAdbEngine.pairAndActivateAsync(
            context = context.applicationContext,
            port = port,
            pairingCode = code,
            fromNotification = true
        ) { _, _ ->
            pendingResult.finish()
        }
    }
}
