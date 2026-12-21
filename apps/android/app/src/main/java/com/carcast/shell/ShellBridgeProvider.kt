package com.carcast.shell

import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.database.Cursor
import android.net.Uri
import android.os.Bundle
import androidx.annotation.Keep
import com.carcast.util.LogBook
import com.carcast.shizuku.ShizukuManager
import java.security.SecureRandom

/**
 * 持久化每台设备的 128-bit 守护进程鉴权令牌。
 * 同一开机周期内即使 JY Cast 被后台回收重启，新进程与 UID 2000 守护进程仍共享同一令牌，
 * 从而支持「断网 / 关无线调试后离线毫秒级重连」。
 */
object ShellTokenStore {
    private const val PREF_NAME = "jycast_shell_engine"
    private const val KEY_BRIDGE_TOKEN = "bridge_token"
    private const val KEY_PAIRED = "adb_paired_once"
    private const val KEY_LAST_CONNECT_PORT = "last_connect_port"

    fun getOrCreateToken(context: Context): String {
        val prefs = context.applicationContext.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
        val existing = prefs.getString(KEY_BRIDGE_TOKEN, null)
        if (!existing.isNullOrBlank() && existing.length >= 32) {
            return existing
        }
        val bytes = ByteArray(16)
        SecureRandom().nextBytes(bytes)
        val token = bytes.joinToString("") { "%02x".format(it) }
        prefs.edit().putString(KEY_BRIDGE_TOKEN, token).apply()
        return token
    }

    fun isPaired(context: Context): Boolean {
        return context.applicationContext
            .getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .getBoolean(KEY_PAIRED, false)
    }

    fun setPaired(context: Context, paired: Boolean) {
        context.applicationContext
            .getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(KEY_PAIRED, paired)
            .apply()
    }

    fun getLastConnectPort(context: Context): Int {
        return context.applicationContext
            .getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .getInt(KEY_LAST_CONNECT_PORT, 0)
    }

    fun setLastConnectPort(context: Context, port: Int) {
        context.applicationContext
            .getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .edit()
            .putInt(KEY_LAST_CONNECT_PORT, port)
            .apply()
    }
}

/**
 * 仅允许系统/Shell (INTERACT_ACROSS_USERS_FULL) 且持有有效 128-bit 令牌的 UID 2000 守护进程调用，
 * 用于将跨进程 IShizukuBridge IBinder（支持传入 Surface 创建独立虚拟副屏）投递回 JY Cast 主进程。
 */
@Keep
class ShellBridgeProvider : ContentProvider() {

    companion object {
        const val METHOD_ATTACH_BRIDGE = "attach_bridge"
        const val EXTRA_BRIDGE_BINDER = "bridge_binder"
        const val EXTRA_DAEMON_PID = "daemon_pid"
    }

    override fun onCreate(): Boolean = true

    override fun call(method: String, arg: String?, extras: Bundle?): Bundle {
        val result = Bundle()
        val ctx = context ?: return result.apply { putBoolean("ok", false) }
        if (method != METHOD_ATTACH_BRIDGE) {
            return result.apply { putBoolean("ok", false); putString("err", "unknown_method") }
        }
        val expected = ShellTokenStore.getOrCreateToken(ctx)
        if (arg.isNullOrBlank() || !constantTimeEquals(expected, arg)) {
            LogBook.w("SHELL-PROV", "Rejected bridge attach with invalid token")
            return result.apply { putBoolean("ok", false); putString("err", "invalid_token") }
        }
        val binder = extras?.getBinder(EXTRA_BRIDGE_BINDER)
        if (binder == null || !binder.pingBinder()) {
            LogBook.w("SHELL-PROV", "Bridge attach missing live IBinder")
            return result.apply { putBoolean("ok", false); putString("err", "null_binder") }
        }
        val daemonPid = extras.getInt(EXTRA_DAEMON_PID, -1)
        ShizukuManager.attachNativeBridge(ctx, binder, daemonPid)
        LogBook.i("SHELL-PROV", "Attached native UID 2000 bridge IBinder (daemonPid=$daemonPid)")
        return result.apply { putBoolean("ok", true) }
    }

    private fun constantTimeEquals(a: String, b: String): Boolean {
        if (a.length != b.length) return false
        var diff = 0
        for (i in a.indices) {
            diff = diff or (a[i].code xor b[i].code)
        }
        return diff == 0
    }

    override fun query(
        uri: Uri,
        projection: Array<out String>?,
        selection: String?,
        selectionArgs: Array<out String>?,
        sortOrder: String?
    ): Cursor? = null

    override fun getType(uri: Uri): String? = null

    override fun insert(uri: Uri, values: ContentValues?): Uri? = null

    override fun delete(uri: Uri, selection: String?, selectionArgs: Array<out String>?): Int = 0

    override fun update(uri: Uri, values: ContentValues?, selection: String?, selectionArgs: Array<out String>?): Int = 0
}
