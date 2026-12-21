package com.carcast.shell

import android.annotation.SuppressLint
import android.content.AttributionSource
import android.net.LocalServerSocket
import android.net.LocalSocket
import android.net.LocalSocketAddress
import android.os.Binder
import android.os.Build
import android.os.Bundle
import android.os.IBinder
import android.os.Looper
import android.os.Process
import androidx.annotation.Keep
import com.carcast.shizuku.ShizukuBridgeService
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.io.PrintWriter
import kotlin.concurrent.thread
import kotlin.system.exitProcess

/**
 * 运行在 UID 2000 (com.android.shell) 独立 app_process 进程中的自宿主守护引擎。
 *
 * 彻底取代外部 Shizuku App：
 * 1. 通过内置无线调试拉起后自动常驻后台（nohup 脱离 ADB 会话，关闭无线调试/断开 Wi-Fi 依然存活）；
 * 2. 实例化 ShizukuBridgeService (IShizukuBridge.Stub)，通过 IActivityManager -> ShellBridgeProvider.call
 *    将原生 IBinder 投递给 JY Cast（完整支持 Surface 跨进程虚拟副屏、Display 级触摸注入与物理熄屏）；
 * 3. 监听抽象 Unix 域套接字 `jycast_shell_v1`（严格校验 peerCredentials.uid + 128-bit 令牌），
 *    JY Cast 重启或断网后无需重新走 ADB，毫秒级发送 `REATTACH <token>` 即可找回活体 IBinder。
 */
@Keep
object LocalShellDaemon {

    const val SOCKET_NAME = "jycast_shell_v1"

    @Volatile
    private var serverSocket: LocalServerSocket? = null

    @Keep
    @JvmStatic
    fun main(args: Array<String>) {
        if (args.size < 4) {
            System.err.println("[JYCastDaemon] Usage: LocalShellDaemon <pkg> <authority> <token> <appUid>")
            exitProcess(2)
        }
        val appPackage = args[0]
        val authority = args[1]
        val secretToken = args[2]
        val appUid = args[3].toIntOrNull() ?: -1

        try {
            if (Looper.getMainLooper() == null) {
                @Suppress("DEPRECATION")
                Looper.prepareMainLooper()
            }
        } catch (_: Throwable) {
            // 部分 ROM 主线程已准备 Looper
        }

        // 先优雅通知可能存在的旧实例退出，释放抽象套接字名
        stopExistingInstance(secretToken)

        val bridge = ShizukuBridgeService()
        val myPid = Process.myPid()
        System.out.println("[JYCastDaemon] Started pid=$myPid uid=${Process.myUid()} pkg=$appPackage")

        // 启动离线重连与控制监听线程
        startControlSocketLoop(authority, secretToken, appUid, bridge, myPid)

        // 首次启动后立刻向 JY Cast 投递 IBinder（带短重试，防止冷启动竞态）
        var delivered = false
        for (attempt in 1..4) {
            val err = deliverBinderToApp(authority, secretToken, bridge, myPid)
            if (err == null) {
                delivered = true
                System.out.println("[JYCastDaemon] Initial IBinder delivered on attempt=$attempt")
                break
            }
            System.err.println("[JYCastDaemon] Initial deliver attempt=$attempt failed: $err")
            runCatching { Thread.sleep(250L) }
        }
        if (!delivered) {
            System.err.println("[JYCastDaemon] Initial delivery failed; waiting for REATTACH on @$SOCKET_NAME")
        }

        Looper.loop()
    }

    private fun stopExistingInstance(secretToken: String) {
        runCatching {
            LocalSocket().use { sock ->
                sock.connect(LocalSocketAddress(SOCKET_NAME, LocalSocketAddress.Namespace.ABSTRACT))
                sock.soTimeout = 1000
                val writer = PrintWriter(OutputStreamWriter(sock.outputStream, Charsets.UTF_8), true)
                writer.println("STOP $secretToken")
                sock.inputStream.bufferedReader().readLine()
            }
            Thread.sleep(150L)
        }
    }

    private fun startControlSocketLoop(
        authority: String,
        secretToken: String,
        appUid: Int,
        bridge: ShizukuBridgeService,
        myPid: Int
    ) {
        thread(name = "jycast-shell-sock", isDaemon = true) {
            var ss: LocalServerSocket? = null
            for (i in 1..8) {
                try {
                    ss = LocalServerSocket(SOCKET_NAME)
                    break
                } catch (e: Throwable) {
                    System.err.println("[JYCastDaemon] Bind @$SOCKET_NAME retry $i: ${e.message}")
                    runCatching { Thread.sleep(150L) }
                }
            }
            if (ss == null) {
                System.err.println("[JYCastDaemon] Fatal: unable to bind @$SOCKET_NAME")
                return@thread
            }
            serverSocket = ss
            while (true) {
                val client = try {
                    ss.accept()
                } catch (_: Throwable) {
                    break
                }
                handleClient(client, authority, secretToken, appUid, bridge, myPid)
            }
        }
    }

    private fun handleClient(
        client: LocalSocket,
        authority: String,
        secretToken: String,
        appUid: Int,
        bridge: ShizukuBridgeService,
        myPid: Int
    ) {
        try {
            client.use { sock ->
                sock.soTimeout = 3000
                val peerUid = runCatching { sock.peerCredentials.uid }.getOrDefault(-1)
                val allowed = peerUid == 0 || peerUid == 2000 || (appUid > 0 && peerUid == appUid)
                if (!allowed) {
                    System.err.println("[JYCastDaemon] Rejected unauthorized socket peer uid=$peerUid")
                    return
                }
                val reader = BufferedReader(InputStreamReader(sock.inputStream, Charsets.UTF_8))
                val writer = PrintWriter(OutputStreamWriter(sock.outputStream, Charsets.UTF_8), true)
                val line = reader.readLine()?.trim().orEmpty()
                val parts = line.split(' ', limit = 2)
                val cmd = parts.getOrNull(0).orEmpty()
                val token = parts.getOrNull(1).orEmpty()

                if (token != secretToken) {
                    writer.println("ERR:INVALID_TOKEN")
                    return
                }

                when (cmd) {
                    "PING" -> writer.println("PONG $myPid")
                    "REATTACH" -> {
                        val err = deliverBinderToApp(authority, secretToken, bridge, myPid)
                        if (err == null) {
                            writer.println("OK $myPid")
                        } else {
                            writer.println("ERR:$err")
                        }
                    }
                    "STOP" -> {
                        writer.println("BYE")
                        runCatching { serverSocket?.close() }
                        thread(name = "jycast-daemon-exit", isDaemon = false) {
                            runCatching { Thread.sleep(60L) }
                            bridge.destroy()
                        }
                    }
                    else -> writer.println("ERR:UNKNOWN_CMD")
                }
            }
        } catch (t: Throwable) {
            System.err.println("[JYCastDaemon] Client handler error: ${t.message}")
        }
    }

    @SuppressLint("PrivateApi", "DiscouragedPrivateApi")
    private fun deliverBinderToApp(
        authority: String,
        secretToken: String,
        bridge: ShizukuBridgeService,
        myPid: Int
    ): String? {
        val tokenBinder = Binder()
        var am: Any? = null
        try {
            val smClass = Class.forName("android.os.ServiceManager")
            val amBinder = smClass.getMethod("getService", String::class.java)
                .invoke(null, "activity") as? IBinder
                ?: return "activity_service_null"

            val iAmStub = Class.forName("android.app.IActivityManager\$Stub")
            am = iAmStub.getMethod("asInterface", IBinder::class.java)
                .invoke(null, amBinder)
                ?: return "iam_null"

            val holder = getContentProviderExternal(am, authority, tokenBinder)
                ?: return "provider_holder_null"

            val provider = holder.javaClass.getField("provider").get(holder)
                ?: return "provider_null"

            val extras = Bundle().apply {
                putBinder(ShellBridgeProvider.EXTRA_BRIDGE_BINDER, bridge)
                putInt(ShellBridgeProvider.EXTRA_DAEMON_PID, myPid)
            }

            val reply = invokeProviderCall(
                provider = provider,
                authority = authority,
                method = ShellBridgeProvider.METHOD_ATTACH_BRIDGE,
                arg = secretToken,
                extras = extras
            )
            val ok = (reply as? Bundle)?.getBoolean("ok", false) == true
            return if (ok) null else "provider_rejected:${(reply as? Bundle)?.getString("err")}"
        } catch (t: Throwable) {
            val cause = t.cause ?: t
            return "${cause.javaClass.simpleName}:${cause.message}"
        } finally {
            if (am != null) {
                removeContentProviderExternal(am, authority, tokenBinder)
            }
        }
    }

    private fun getContentProviderExternal(am: Any, authority: String, token: IBinder): Any? {
        // Android 10~17 标准 4 参签名: getContentProviderExternal(String name, int userId, IBinder token, String tag)
        val m4 = runCatching {
            am.javaClass.getMethod(
                "getContentProviderExternal",
                String::class.java,
                Int::class.javaPrimitiveType,
                IBinder::class.java,
                String::class.java
            )
        }.getOrNull()
        if (m4 != null) {
            return m4.invoke(am, authority, 0, token, "*jycast*")
        }
        // 回退 3 参签名: getContentProviderExternal(String name, int userId, IBinder token)
        val m3 = am.javaClass.getMethod(
            "getContentProviderExternal",
            String::class.java,
            Int::class.javaPrimitiveType,
            IBinder::class.java
        )
        return m3.invoke(am, authority, 0, token)
    }

    private fun removeContentProviderExternal(am: Any, authority: String, token: IBinder) {
        val mAsUser = runCatching {
            am.javaClass.getMethod(
                "removeContentProviderExternalAsUser",
                String::class.java,
                IBinder::class.java,
                Int::class.javaPrimitiveType
            )
        }.getOrNull()
        if (mAsUser != null) {
            runCatching { mAsUser.invoke(am, authority, token, 0) }
            return
        }
        runCatching {
            val m2 = am.javaClass.getMethod(
                "removeContentProviderExternal",
                String::class.java,
                IBinder::class.java
            )
            m2.invoke(am, authority, token)
        }
    }

    @SuppressLint("NewApi")
    private fun invokeProviderCall(
        provider: Any,
        authority: String,
        method: String,
        arg: String?,
        extras: Bundle
    ): Any? {
        val clazz = provider.javaClass

        // Android 12+ (API 31 ~ 37): call(AttributionSource, String authority, String method, String arg, Bundle extras)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val m31 = runCatching {
                clazz.getMethod(
                    "call",
                    AttributionSource::class.java,
                    String::class.java,
                    String::class.java,
                    String::class.java,
                    Bundle::class.java
                )
            }.getOrNull()
            if (m31 != null) {
                val attrSource = AttributionSource.Builder(2000)
                    .setPackageName("com.android.shell")
                    .build()
                return m31.invoke(provider, attrSource, authority, method, arg, extras)
            }
        }

        // Android 11 (API 30): call(String callingPkg, String featureId, String authority, String method, String arg, Bundle extras)
        val m30 = runCatching {
            clazz.getMethod(
                "call",
                String::class.java,
                String::class.java,
                String::class.java,
                String::class.java,
                String::class.java,
                Bundle::class.java
            )
        }.getOrNull()
        if (m30 != null) {
            return m30.invoke(provider, "com.android.shell", null, authority, method, arg, extras)
        }

        // Android 10 (API 29): call(String callingPkg, String authority, String method, String arg, Bundle extras)
        val m29 = clazz.getMethod(
            "call",
            String::class.java,
            String::class.java,
            String::class.java,
            String::class.java,
            Bundle::class.java
        )
        return m29.invoke(provider, "com.android.shell", authority, method, arg, extras)
    }
}
