package com.carcast.shell

import android.annotation.SuppressLint
import android.content.AttributionSource
import android.content.Context
import android.content.pm.ApplicationInfo
import android.os.Binder
import android.os.Build
import android.os.Bundle
import android.os.IBinder
import android.os.Looper
import android.os.Process
import androidx.annotation.Keep
import com.carcast.BuildConfig
import com.carcast.shizuku.ShizukuBridgeService
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.io.PrintWriter
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import kotlin.concurrent.thread
import kotlin.system.exitProcess

/**
 * 运行在 UID 2000 (com.android.shell) 独立 app_process 进程中的自宿主守护引擎。
 *
 * 1. 通过内置无线调试拉起后自动常驻后台（nohup 脱离 ADB 会话，关闭无线调试/断开 Wi-Fi 依然存活）；
 * 2. 主线程初始化 ActivityThread.systemMain() 并实例化 ShizukuBridgeService (IShizukuBridge.Stub)，
 *    通过 IActivityManager -> ShellBridgeProvider.call 投递原生 IBinder（支持跨进程 Surface 虚拟副屏、
 *    跨 SELinux 域 ParcelFileDescriptor 系统内录管道、Display 级触控注入与物理熄屏）；
 * 3. 在 127.0.0.1:38472 环回口监听离线控制指令（严格校验 128-bit 令牌，100% 穿透 SELinux 且断网可用），
 *    JY Cast 重启后毫秒级 `REATTACH` 找回活体 IBinder，升级新版本自动替换旧守护进程。
 */
@Keep
object LocalShellDaemon {

    const val CONTROL_PORT = 38472

    @Volatile
    private var serverSocket: ServerSocket? = null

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

        try {
            if (Looper.getMainLooper() == null) {
                @Suppress("DEPRECATION")
                Looper.prepareMainLooper()
            }
        } catch (_: Throwable) {
            // 部分 ROM 主线程已准备 Looper
        }

        // 先优雅通知可能存在的旧实例退出，释放环回端口
        stopExistingInstance(secretToken)

        // 必须在主线程（已 prepareMainLooper）上初始化 ActivityThread.systemMain()
        val sysCtx = initSystemContextOnMainThread()
        val bridge = if (sysCtx != null) ShizukuBridgeService(sysCtx) else ShizukuBridgeService()
        val myPid = Process.myPid()
        System.out.println("[JYCastDaemon] Started pid=$myPid uid=${Process.myUid()} ver=${BuildConfig.VERSION_CODE} hasSysCtx=${sysCtx != null} pkg=$appPackage")

        // 启动 127.0.0.1 环回离线重连监听线程（SELinux 放行且无 Wi-Fi 依然可用）
        startControlSocketLoop(authority, secretToken, bridge, myPid)

        // 首次启动后立刻向 JY Cast 投递 IBinder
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
            System.err.println("[JYCastDaemon] Initial delivery failed; waiting for REATTACH on 127.0.0.1:$CONTROL_PORT")
        }

        Looper.loop()
    }

    @SuppressLint("PrivateApi", "DiscouragedPrivateApi", "BlockedPrivateApi", "SoonBlockedPrivateApi")
    private fun initSystemContextOnMainThread(): Context? {
        runCatching {
            val atClass = Class.forName("android.app.ActivityThread")
            val current = atClass.getMethod("currentActivityThread").invoke(null)
                ?: atClass.getMethod("systemMain").invoke(null)
            if (current != null) {
                applyActivityThreadWorkarounds(atClass, current)
            }
            val ctx = atClass.getMethod("getSystemContext").invoke(current) as? Context
            if (ctx != null) return ctx
        }.onFailure {
            val cause = it.cause ?: it
            System.err.println("[JYCastDaemon] ActivityThread.systemMain failed: ${cause.javaClass.simpleName}: ${cause.message}")
        }

        runCatching {
            val atClass = Class.forName("android.app.ActivityThread")
            val ctor = atClass.getDeclaredConstructor()
            ctor.isAccessible = true
            val at = ctor.newInstance()
            val sField = atClass.getDeclaredField("sCurrentActivityThread")
            sField.isAccessible = true
            sField.set(null, at)
            runCatching {
                val mSystemThread = atClass.getDeclaredField("mSystemThread")
                mSystemThread.isAccessible = true
                mSystemThread.setBoolean(at, true)
            }
            applyActivityThreadWorkarounds(atClass, at)
            val ctx = atClass.getMethod("getSystemContext").invoke(at) as? Context
            if (ctx != null) return ctx
        }.onFailure {
            val cause = it.cause ?: it
            System.err.println("[JYCastDaemon] ActivityThread fallback ctor failed: ${cause.javaClass.simpleName}: ${cause.message}")
        }
        return null
    }

    /**
     * 对齐 scrcpy Workarounds.apply()：补齐 ConfigurationController 与 com.android.shell AppBindData，
     * 修复三星 OneUI / OPPO ColorOS Android 14–17 下 DisplayManagerGlobal 与系统服务归属校验。
     */
    @SuppressLint("PrivateApi", "DiscouragedPrivateApi", "BlockedPrivateApi", "SoonBlockedPrivateApi")
    private fun applyActivityThreadWorkarounds(atClass: Class<*>, at: Any) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            runCatching {
                val ccField = atClass.getDeclaredField("mConfigurationController")
                ccField.isAccessible = true
                if (ccField.get(at) == null) {
                    val ccCls = Class.forName("android.app.ConfigurationController")
                    val atiCls = Class.forName("android.app.ActivityThreadInternal")
                    val ccCtor = ccCls.getDeclaredConstructor(atiCls)
                    ccCtor.isAccessible = true
                    ccField.set(at, ccCtor.newInstance(at))
                }
            }
        }
        if (!Build.BRAND.equals("ONYX", ignoreCase = true)) {
            runCatching {
                val boundField = atClass.getDeclaredField("mBoundApplication")
                boundField.isAccessible = true
                if (boundField.get(at) == null) {
                    val dataCls = Class.forName("android.app.ActivityThread\$AppBindData")
                    val dataCtor = dataCls.getDeclaredConstructor()
                    dataCtor.isAccessible = true
                    val data = dataCtor.newInstance()
                    val appInfo = ApplicationInfo().apply { packageName = "com.android.shell" }
                    val infoField = dataCls.getDeclaredField("appInfo")
                    infoField.isAccessible = true
                    infoField.set(data, appInfo)
                    boundField.set(at, data)
                }
            }
        }
    }

    private fun stopExistingInstance(secretToken: String) {
        runCatching {
            Socket().use { sock ->
                sock.connect(InetSocketAddress("127.0.0.1", CONTROL_PORT), 800)
                sock.soTimeout = 1000
                PrintWriter(OutputStreamWriter(sock.getOutputStream(), Charsets.UTF_8), true).println("STOP $secretToken")
                sock.getInputStream().bufferedReader().readLine()
            }
            Thread.sleep(150L)
        }
    }

    private fun startControlSocketLoop(
        authority: String,
        secretToken: String,
        bridge: ShizukuBridgeService,
        myPid: Int
    ) {
        thread(name = "jycast-shell-ctl", isDaemon = true) {
            var ss: ServerSocket? = null
            for (i in 1..8) {
                try {
                    ss = ServerSocket().apply {
                        reuseAddress = true
                        bind(InetSocketAddress(InetAddress.getByName("127.0.0.1"), CONTROL_PORT), 8)
                    }
                    break
                } catch (e: Throwable) {
                    System.err.println("[JYCastDaemon] Bind 127.0.0.1:$CONTROL_PORT retry $i: ${e.message}")
                    runCatching { Thread.sleep(150L) }
                }
            }
            if (ss == null) {
                System.err.println("[JYCastDaemon] Fatal: unable to bind 127.0.0.1:$CONTROL_PORT")
                return@thread
            }
            serverSocket = ss
            while (true) {
                val client = try {
                    ss.accept()
                } catch (_: Throwable) {
                    break
                }
                thread(name = "jycast-ctl-client", isDaemon = true) {
                    handleClient(client, authority, secretToken, bridge, myPid)
                }
            }
        }
    }

    private fun handleClient(
        client: Socket,
        authority: String,
        secretToken: String,
        bridge: ShizukuBridgeService,
        myPid: Int
    ) {
        try {
            client.use { sock ->
                sock.soTimeout = 3000
                if (sock.inetAddress?.isLoopbackAddress != true) {
                    return
                }
                val reader = BufferedReader(InputStreamReader(sock.getInputStream(), Charsets.UTF_8))
                val writer = PrintWriter(OutputStreamWriter(sock.getOutputStream(), Charsets.UTF_8), true)
                val line = reader.readLine()?.trim().orEmpty()
                val parts = line.split(' ', limit = 2)
                val cmd = parts.getOrNull(0).orEmpty()
                val token = parts.getOrNull(1).orEmpty()

                if (token != secretToken) {
                    writer.println("ERR:INVALID_TOKEN")
                    return
                }

                when (cmd) {
                    "PING" -> writer.println("PONG $myPid ${BuildConfig.VERSION_CODE}")
                    "REATTACH" -> {
                        val err = deliverBinderToApp(authority, secretToken, bridge, myPid)
                        if (err == null) {
                            writer.println("OK $myPid ${BuildConfig.VERSION_CODE}")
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
