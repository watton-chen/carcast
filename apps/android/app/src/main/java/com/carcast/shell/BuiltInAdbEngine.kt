package com.carcast.shell

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.RemoteInput
import com.carcast.BuildConfig
import com.carcast.MainActivity
import com.carcast.R
import com.carcast.shizuku.ShizukuManager
import com.carcast.util.LogBook
import io.github.muntashirakon.adb.AbsAdbConnectionManager
import io.github.muntashirakon.adb.AdbPairingRequiredException
import io.github.muntashirakon.adb.android.AdbMdns
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.bouncycastle.asn1.x500.X500Name
import org.bouncycastle.cert.jcajce.JcaX509v3CertificateBuilder
import org.bouncycastle.operator.jcajce.JcaContentSignerBuilder
import java.io.BufferedReader
import java.io.ByteArrayInputStream
import java.io.File
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.io.PrintWriter
import java.math.BigInteger
import java.net.ConnectException
import java.net.InetSocketAddress
import java.net.Socket
import java.security.KeyFactory
import java.security.KeyPairGenerator
import java.security.PrivateKey
import java.security.SecureRandom
import java.security.cert.Certificate
import java.security.cert.CertificateFactory
import java.security.spec.PKCS8EncodedKeySpec
import java.util.Date
import java.util.concurrent.TimeUnit

data class BuiltInAdbState(
    val paired: Boolean = false,
    val busy: Boolean = false,
    val monitoringMdns: Boolean = false,
    val discoveredPairingPort: Int = 0,
    val discoveredPairingHost: String = "",
    val discoveredConnectPort: Int = 0,
    val discoveredConnectHost: String = "",
    val daemonPid: Int = -1,
    val lastMessage: String = ""
)

/**
 * JY Cast 原生内置无线调试与 UID 2000 守护管理引擎（彻底告别 Shizuku 等第三方管理器）。
 *
 * 能力闭环：
 * 1. 纯 JVM 持久化 RSA-2048 密钥 + 自签 X.509 证书（一次配对，重启后免重配）；
 * 2. mDNS 自动发现 `_adb-tls-pairing` 与 `_adb-tls-connect` 端口及宿主地址；
 * 3. 搭配前台服务 AdbPairingService + 通知栏快捷内联回复（RemoteInput），
 *    在系统「使用配对码配对设备」弹窗保持打开的状态下直接下拉通知填码完成配对；
 * 4. TLS 1.3 (Conscrypt) + SPAKE2 配对并拉起脱离会话的 UID 2000 `LocalShellDaemon`；
 * 5. 同开机周期支持抽象 Unix 域套接字离线毫秒级重连（关闭 Wi-Fi 与无线调试依然可用）。
 */
object BuiltInAdbEngine {

    const val PAIRING_CHANNEL_ID = "jycast_wireless_pairing_v2"
    const val PAIRING_NOTIFICATION_ID = 2042
    const val PAIRING_RESULT_NOTIFICATION_ID = 2043
    const val EXTRA_PAIRING_PORT = "extra_pairing_port"
    const val REMOTE_INPUT_PAIRING_CODE = "remote_input_pairing_code"

    private val engineScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    private val _state = MutableStateFlow(BuiltInAdbState())
    val state: StateFlow<BuiltInAdbState> = _state

    @Volatile
    private var pairingMdns: AdbMdns? = null

    @Volatile
    private var connectMdns: AdbMdns? = null

    @Volatile
    private var cachedManager: JyAdbConnectionManager? = null

    fun init(context: Context) {
        val ctx = context.applicationContext
        _state.value = _state.value.copy(
            paired = ShellTokenStore.isPaired(ctx)
        )
    }

    /**
     * 离线快速重连：若本开机周期内 LocalShellDaemon 已在后台存活，
     * 无需 Wi-Fi / 无需无线调试，直接通过 127.0.0.1 环回控制口（SELinux 100% 放行）找回活体 IBinder。
     */
    fun tryOfflineReattach(context: Context): Boolean {
        val ctx = context.applicationContext
        val token = ShellTokenStore.getOrCreateToken(ctx)
        return runCatching {
            Socket().use { sock ->
                sock.connect(InetSocketAddress("127.0.0.1", LocalShellDaemon.CONTROL_PORT), 600)
                sock.soTimeout = 2500
                val writer = PrintWriter(OutputStreamWriter(sock.getOutputStream(), Charsets.UTF_8), true)
                val reader = BufferedReader(InputStreamReader(sock.getInputStream(), Charsets.UTF_8))
                writer.println("PING $token")
                val pingResp = reader.readLine()?.trim().orEmpty()
                if (!pingResp.startsWith("PONG")) {
                    LogBook.w("SHELL-ENG", "Offline ping response: $pingResp")
                    return@runCatching false
                }
                val pingParts = pingResp.split(' ').filter { it.isNotBlank() }
                val runningVer = pingParts.getOrNull(2)?.toIntOrNull() ?: 0
                if (runningVer != BuildConfig.VERSION_CODE) {
                    LogBook.i("SHELL-ENG", "Stopping outdated daemon (runningVer=$runningVer, appVer=${BuildConfig.VERSION_CODE})")
                    Socket().use { stopSock ->
                        stopSock.connect(InetSocketAddress("127.0.0.1", LocalShellDaemon.CONTROL_PORT), 600)
                        stopSock.soTimeout = 1500
                        PrintWriter(OutputStreamWriter(stopSock.getOutputStream(), Charsets.UTF_8), true).println("STOP $token")
                        runCatching { stopSock.getInputStream().bufferedReader().readLine() }
                    }
                    return@runCatching false
                }
                // 版本一致，再发起 REATTACH 投递活体 IBinder
                Socket().use { reSock ->
                    reSock.connect(InetSocketAddress("127.0.0.1", LocalShellDaemon.CONTROL_PORT), 600)
                    reSock.soTimeout = 2500
                    PrintWriter(OutputStreamWriter(reSock.getOutputStream(), Charsets.UTF_8), true).println("REATTACH $token")
                    val resp = BufferedReader(InputStreamReader(reSock.getInputStream(), Charsets.UTF_8)).readLine()?.trim().orEmpty()
                    if (resp.startsWith("OK")) {
                        val pid = resp.split(' ').getOrNull(1)?.toIntOrNull() ?: -1
                        _state.value = _state.value.copy(
                            daemonPid = pid,
                            lastMessage = "已离线重连 UID 2000 守护进程"
                        )
                        LogBook.i("SHELL-ENG", "Offline reattach succeeded (pid=$pid, ver=$runningVer)")
                        true
                    } else {
                        LogBook.w("SHELL-ENG", "Offline reattach response: $resp")
                        false
                    }
                }
            }
        }.getOrDefault(false)
    }

    /**
     * 优雅停止后台 UID 2000 守护进程。
     */
    fun stopDaemon(context: Context): Boolean {
        val ctx = context.applicationContext
        val token = ShellTokenStore.getOrCreateToken(ctx)
        val ok = runCatching {
            Socket().use { sock ->
                sock.connect(InetSocketAddress("127.0.0.1", LocalShellDaemon.CONTROL_PORT), 600)
                sock.soTimeout = 1500
                val writer = PrintWriter(OutputStreamWriter(sock.getOutputStream(), Charsets.UTF_8), true)
                val reader = BufferedReader(InputStreamReader(sock.getInputStream(), Charsets.UTF_8))
                writer.println("STOP $token")
                reader.readLine()
                true
            }
        }.getOrDefault(false)
        _state.value = _state.value.copy(
            daemonPid = -1,
            lastMessage = if (ok) "已停止内置 UID 2000 守护进程" else "后台无运行中的守护进程"
        )
        return ok
    }

    /**
     * 启动 mDNS 监听：自动发现系统的无线调试配对端口与连接端口，并实时刷新通知栏快捷配对入口。
     */
    fun startDiscoveryAndPairingNotification(context: Context, showNotification: Boolean = true) {
        val ctx = context.applicationContext
        stopDiscovery()

        val pMdns = AdbMdns(ctx, AdbMdns.SERVICE_TYPE_TLS_PAIRING) { host, port ->
            val validPort = if (port in 1..65535) port else 0
            val hostStr = host?.hostAddress.orEmpty()
            val prevPort = _state.value.discoveredPairingPort
            _state.value = _state.value.copy(
                discoveredPairingPort = validPort,
                discoveredPairingHost = if (validPort > 0) hostStr else ""
            )
            if (validPort > 0) {
                LogBook.i("SHELL-MDNS", "Discovered wireless pairing host=$hostStr port=$validPort")
                if (showNotification) {
                    postPairingNotification(
                        ctx,
                        port = validPort,
                        statusText = "已发现配对端口 :$validPort，请保持配对弹窗不关闭，点下方「输入配对码」填写 6 位数字",
                        alertHeadsUp = (validPort != prevPort)
                    )
                }
            }
        }

        val cMdns = AdbMdns(ctx, AdbMdns.SERVICE_TYPE_TLS_CONNECT) { host, port ->
            val validPort = if (port in 1..65535) port else 0
            val hostStr = host?.hostAddress.orEmpty()
            _state.value = _state.value.copy(
                discoveredConnectPort = validPort,
                discoveredConnectHost = if (validPort > 0) hostStr else ""
            )
            if (validPort > 0) {
                ShellTokenStore.setLastConnectPort(ctx, validPort)
                LogBook.i("SHELL-MDNS", "Discovered wireless connect host=$hostStr port=$validPort")
            }
        }

        pairingMdns = pMdns
        connectMdns = cMdns
        runCatching { pMdns.start() }
        runCatching { cMdns.start() }
        _state.value = _state.value.copy(
            monitoringMdns = true,
            lastMessage = "正在监听系统无线调试服务..."
        )
        if (showNotification) {
            postPairingNotification(
                ctx,
                port = _state.value.discoveredPairingPort,
                statusText = "请打开「开发者选项 → 无线调试 → 使用配对码配对设备」，发现端口后下拉通知栏直接填码"
            )
        }
    }

    fun stopDiscovery() {
        runCatching { pairingMdns?.stop() }
        runCatching { connectMdns?.stop() }
        pairingMdns = null
        connectMdns = null
        _state.value = _state.value.copy(monitoringMdns = false)
    }

    fun cancelPairingNotification(context: Context) {
        val nm = context.applicationContext.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
        nm?.cancel(PAIRING_NOTIFICATION_ID)
    }

    /**
     * 异步执行无线调试配对，配对成功后自动连接并拉起 UID 2000 守护进程。
     */
    fun pairAndActivateAsync(
        context: Context,
        port: Int,
        pairingCode: String,
        fromNotification: Boolean = false,
        onComplete: ((Boolean, String) -> Unit)? = null
    ) {
        val ctx = context.applicationContext
        engineScope.launch {
            val (ok, msg) = pairAndActivate(ctx, port, pairingCode, fromNotification)
            withContext(Dispatchers.Main) {
                onComplete?.invoke(ok, msg)
            }
        }
    }

    suspend fun pairAndActivate(
        context: Context,
        port: Int,
        pairingCode: String,
        fromNotification: Boolean = false
    ): Pair<Boolean, String> = withContext(Dispatchers.IO) {
        val ctx = context.applicationContext
        val cleanCode = pairingCode.trim().filter { it.isDigit() }
        val effectivePort = if (port in 1..65535) port else _state.value.discoveredPairingPort
        if (effectivePort !in 1..65535) {
            val msg = "未获取到配对端口，请确认已打开「使用配对码配对设备」弹窗"
            _state.value = _state.value.copy(lastMessage = msg)
            if (fromNotification) postPairingNotification(ctx, 0, msg)
            return@withContext false to msg
        }
        if (cleanCode.length != 6) {
            val msg = "请输入 6 位数字配对码"
            _state.value = _state.value.copy(lastMessage = msg)
            if (fromNotification) postPairingNotification(ctx, effectivePort, msg)
            return@withContext false to msg
        }

        _state.value = _state.value.copy(busy = true, lastMessage = "正在与本机 :$effectivePort 配对...")
        if (fromNotification) {
            postPairingNotification(ctx, effectivePort, "正在校验 6 位配对码并建立 TLS 信任...", inProgress = true)
        }

        // 优先尝试 127.0.0.1；若被拒且 mDNS 上报了实际网卡地址（如 Wi-Fi IP），自动回退再试一次
        val hostsToTry = buildList {
            add("127.0.0.1")
            val mdnsHost = _state.value.discoveredPairingHost
            if (mdnsHost.isNotBlank() && mdnsHost != "127.0.0.1" && !mdnsHost.contains("%")) {
                add(mdnsHost)
            }
        }

        var pairedOk = false
        var sawConnRefused = false
        var lastErr = ""

        val mgr = try {
            getOrCreateManager(ctx)
        } catch (t: Throwable) {
            val msg = "初始化本地密钥失败：${t.message}"
            _state.value = _state.value.copy(busy = false, lastMessage = msg)
            if (fromNotification) postPairingNotification(ctx, effectivePort, msg)
            return@withContext false to msg
        }

        for (host in hostsToTry) {
            try {
                if (mgr.pair(host, effectivePort, cleanCode)) {
                    pairedOk = true
                    LogBook.i("SHELL-PAIR", "Wireless pairing succeeded on $host:$effectivePort")
                    break
                }
            } catch (t: Throwable) {
                val root = t.cause ?: t
                if (t is ConnectException || root is ConnectException || (t.message?.contains("ECONNREFUSED") == true)) {
                    sawConnRefused = true
                }
                lastErr = "${t.javaClass.simpleName}: ${t.message}"
                LogBook.w("SHELL-PAIR", "Pairing failed on $host:$effectivePort: $lastErr")
            }
        }

        if (!pairedOk) {
            val msg = if (sawConnRefused) {
                "配对端口 :$effectivePort 已关闭！切出系统「使用配对码配对设备」弹窗会立即关闭端口，请下拉通知栏直接填码，或用分屏/小窗保持弹窗不关闭。"
            } else {
                "配对失败：请核对 6 位配对码（若弹窗已刷新请重新输入）"
            }
            _state.value = _state.value.copy(busy = false, lastMessage = msg)
            if (fromNotification) postPairingNotification(ctx, effectivePort, msg)
            return@withContext false to msg
        }

        ShellTokenStore.setPaired(ctx, true)
        _state.value = _state.value.copy(
            paired = true,
            lastMessage = "无线调试配对成功！正在自动激活 UID 2000 引擎..."
        )
        if (fromNotification) {
            postPairingNotification(ctx, 0, "配对成功！正在自动启动 UID 2000 守护引擎...", inProgress = true)
        }

        delay(450L)
        val (actOk, actMsg) = activateDaemonInternal(ctx, manualConnectPort = 0)
        AdbPairingService.stop(ctx)
        if (actOk) {
            stopDiscovery()
            if (fromNotification) {
                postResultNotification(ctx, "JY Cast 硬件引擎已就绪", "UID 2000 守护进程已激活，可返回 JY Cast 使用独立副屏与物理熄屏。")
            }
        } else if (fromNotification) {
            postResultNotification(ctx, "无线调试已配对成功", "请确保「无线调试」总开关已打开，回到 JY Cast 点「一键无线激活」即可。")
        }
        return@withContext actOk to actMsg
    }

    /**
     * 异步一键激活 UID 2000 守护引擎（先尝试 0ms 离线重连，再自动发现无线调试端口启动）。
     */
    fun activateDaemonAsync(
        context: Context,
        manualConnectPort: Int = 0,
        onComplete: ((Boolean, String) -> Unit)? = null
    ) {
        val ctx = context.applicationContext
        engineScope.launch {
            val (ok, msg) = activateDaemonInternal(ctx, manualConnectPort)
            withContext(Dispatchers.Main) {
                onComplete?.invoke(ok, msg)
            }
        }
    }

    private suspend fun activateDaemonInternal(
        ctx: Context,
        manualConnectPort: Int
    ): Pair<Boolean, String> {
        _state.value = _state.value.copy(busy = true, lastMessage = "正在检测后台守护进程...")
        ShizukuManager.markConnecting()

        // 1. 若已有活体守护进程，毫秒级离线重连（无需 Wi-Fi 与无线调试）
        if (ShizukuManager.isReady()) {
            _state.value = _state.value.copy(busy = false, lastMessage = "UID 2000 引擎已就绪")
            return true to "UID 2000 引擎已就绪"
        }
        if (tryOfflineReattach(ctx)) {
            delay(180L)
            if (ShizukuManager.isReady()) {
                _state.value = _state.value.copy(busy = false, lastMessage = "已离线恢复 UID 2000 守护引擎")
                return true to "已离线恢复 UID 2000 守护引擎（免开无线调试）"
            }
        }

        // 2. 建立本地 ADB TLS 1.3 / TCP 连接
        val mgr = try {
            getOrCreateManager(ctx)
        } catch (t: Throwable) {
            val msg = "初始化本地密钥失败：${t.message}"
            _state.value = _state.value.copy(busy = false, lastMessage = msg)
            ShizukuManager.refreshStatus()
            return false to msg
        }

        var connected = false
        var pairingRequired = false
        var lastConnectErr = ""

        try {
            if (manualConnectPort in 1..65535) {
                _state.value = _state.value.copy(lastMessage = "正在连接 127.0.0.1:$manualConnectPort ...")
                connected = runCatching { mgr.connect("127.0.0.1", manualConnectPort) }
                    .onFailure { e ->
                        if (e is AdbPairingRequiredException) pairingRequired = true
                        lastConnectErr = e.message ?: e.javaClass.simpleName
                    }
                    .getOrDefault(false)
                if (connected) ShellTokenStore.setLastConnectPort(ctx, manualConnectPort)
            }

            if (!connected && !pairingRequired) {
                val mdnsPort = _state.value.discoveredConnectPort
                if (mdnsPort in 1..65535) {
                    val connectHosts = buildList {
                        add("127.0.0.1")
                        val mdnsHost = _state.value.discoveredConnectHost
                        if (mdnsHost.isNotBlank() && mdnsHost != "127.0.0.1" && !mdnsHost.contains("%")) {
                            add(mdnsHost)
                        }
                    }
                    for (host in connectHosts) {
                        if (connected || pairingRequired) break
                        _state.value = _state.value.copy(lastMessage = "正在连接已发现端口 $host:$mdnsPort ...")
                        connected = runCatching { mgr.connect(host, mdnsPort) }
                            .onFailure { e ->
                                if (e is AdbPairingRequiredException) pairingRequired = true
                                lastConnectErr = e.message ?: e.javaClass.simpleName
                            }
                            .getOrDefault(false)
                    }
                    if (!connected) {
                        // 清空已失效的旧 mDNS 端口缓存（如关闭 Wi-Fi 切到个人热点后残留的旧端口）
                        _state.value = _state.value.copy(discoveredConnectPort = 0, discoveredConnectHost = "")
                    }
                }
            }

            if (!connected && !pairingRequired && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                _state.value = _state.value.copy(lastMessage = "正在自动搜索无线调试端口 (mDNS)...")
                connected = runCatching { mgr.connectTls(ctx, 5500L) }
                    .onFailure { e ->
                        if (e is AdbPairingRequiredException) pairingRequired = true
                        lastConnectErr = e.message ?: e.javaClass.simpleName
                    }
                    .getOrDefault(false)
            }

            if (!connected && !pairingRequired) {
                _state.value = _state.value.copy(lastMessage = "正在尝试自动连接本地 ADB...")
                connected = runCatching { mgr.autoConnect(ctx, 4000L) }
                    .onFailure { e ->
                        if (e is AdbPairingRequiredException) pairingRequired = true
                        lastConnectErr = e.message ?: e.javaClass.simpleName
                    }
                    .getOrDefault(false)
            }

            if (!connected && !pairingRequired) {
                val savedPort = ShellTokenStore.getLastConnectPort(ctx)
                if (savedPort in 1..65535 && savedPort != manualConnectPort) {
                    connected = runCatching { mgr.connect("127.0.0.1", savedPort) }
                        .onFailure { e ->
                            if (e is AdbPairingRequiredException) pairingRequired = true
                            lastConnectErr = e.message ?: e.javaClass.simpleName
                        }
                        .getOrDefault(false)
                }
            }

            if (!connected) {
                val msg = if (pairingRequired) {
                    ShellTokenStore.setPaired(ctx, false)
                    "尚未完成无线调试配对，请先点下方「通知栏快捷配对」并在通知栏输入 6 位配对码"
                } else {
                    "未连接到无线调试：请确认已连 Wi-Fi 并开启「开发者选项 → 无线调试」" +
                        if (lastConnectErr.isNotBlank()) " ($lastConnectErr)" else ""
                }
                LogBook.w("SHELL-ENG", "ADB connect failed: $msg")
                _state.value = _state.value.copy(
                    paired = ShellTokenStore.isPaired(ctx),
                    busy = false,
                    lastMessage = msg
                )
                ShizukuManager.refreshStatus()
                return false to msg
            }

            // 3. 通过 ADB Shell 拉起脱离会话的 UID 2000 LocalShellDaemon
            ShellTokenStore.setPaired(ctx, true)
            _state.value = _state.value.copy(
                paired = true,
                lastMessage = "ADB 握手成功，正在启动 UID 2000 守护进程..."
            )
            val shellCmd = buildShellLaunchCommand(ctx)
            LogBook.i("SHELL-ENG", "Spawning LocalShellDaemon via ADB shell")
            val stream = mgr.openStream("shell:$shellCmd")
            try {
                val outBuf = StringBuilder()
                val raw = ByteArray(1024)
                val deadline = System.currentTimeMillis() + 3000L
                val ins = stream.openInputStream()
                while (!stream.isClosed && System.currentTimeMillis() < deadline) {
                    if (ins.available() > 0) {
                        val n = ins.read(raw)
                        if (n <= 0) break
                        outBuf.append(String(raw, 0, n, Charsets.UTF_8))
                        if (outBuf.contains("JYCAST_DAEMON_SPAWNED") || outBuf.contains("ERR_NO_APK")) {
                            break
                        }
                    } else {
                        delay(80L)
                    }
                }
                LogBook.i("SHELL-ENG", "ADB spawn output: ${outBuf.toString().trim().take(200)}")
            } finally {
                runCatching { stream.close() }
            }

            // 4. 等待 LocalShellDaemon 将 IBinder 投递回 ShellBridgeProvider
            val waitDeadline = System.currentTimeMillis() + 4500L
            var retriedReattach = false
            while (System.currentTimeMillis() < waitDeadline) {
                if (ShizukuManager.isReady()) {
                    _state.value = _state.value.copy(
                        busy = false,
                        lastMessage = "UID 2000 硬件引擎已就绪（关闭无线调试依然保持运行）"
                    )
                    LogBook.i("SHELL-ENG", "UID 2000 native bridge is READY")
                    return true to "UID 2000 硬件引擎激活成功！"
                }
                if (!retriedReattach && System.currentTimeMillis() > waitDeadline - 2500L) {
                    retriedReattach = true
                    tryOfflineReattach(ctx)
                }
                delay(150L)
            }

            val failMsg = "守护进程已启动但未收到 Binder 回调，请重试或检查系统后台限制"
            LogBook.w("SHELL-ENG", failMsg)
            _state.value = _state.value.copy(busy = false, lastMessage = failMsg)
            ShizukuManager.refreshStatus()
            return false to failMsg
        } catch (t: Throwable) {
            val msg = "无线激活异常：${t.message ?: t.javaClass.simpleName}"
            LogBook.w("SHELL-ENG", msg)
            _state.value = _state.value.copy(busy = false, lastMessage = msg)
            ShizukuManager.refreshStatus()
            return false to msg
        } finally {
            runCatching { mgr.disconnect() }
        }
    }

    /**
     * 构造在 UID 2000 shell 环境下独立常驻运行的 app_process 拉起命令。
     */
    fun buildShellLaunchCommand(context: Context): String {
        val ctx = context.applicationContext
        val pkg = ctx.packageName
        val authority = "$pkg.shell_bridge"
        val token = ShellTokenStore.getOrCreateToken(ctx)
        val appUid = ctx.applicationInfo.uid
        val mainClass = LocalShellDaemon::class.java.name
        return "APK=\$(pm path $pkg | head -n 1 | cut -d: -f2 | tr -d \"\\r\"); " +
            "if [ -z \"\$APK\" ]; then echo ERR_NO_APK; exit 1; fi; " +
            "export CLASSPATH=\"\$APK\"; " +
            "nohup /system/bin/app_process /system/bin $mainClass $pkg $authority $token $appUid " +
            ">/data/local/tmp/jycast_daemon.log 2>&1 </dev/null & " +
            "sleep 0.5; echo JYCAST_DAEMON_SPAWNED"
    }

    /**
     * 提供给 Android 10 或无 Wi-Fi 场景的一键复制 PC USB ADB 激活命令。
     */
    fun buildPcUsbAdbCommand(context: Context): String {
        return "adb shell '${buildShellLaunchCommand(context)}'"
    }

    @Synchronized
    private fun getOrCreateManager(context: Context): JyAdbConnectionManager {
        cachedManager?.let { return it }
        val mgr = JyAdbConnectionManager(context.applicationContext)
        cachedManager = mgr
        return mgr
    }

    private fun ensurePairingChannel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
            val channel = NotificationChannel(
                PAIRING_CHANNEL_ID,
                "无线调试快捷配对",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "用于在开发者选项界面通过通知栏直接输入 6 位无线调试配对码"
                enableVibration(true)
                lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                setShowBadge(false)
            }
            nm.createNotificationChannel(channel)
        }
    }

    fun buildPairingNotification(
        context: Context,
        port: Int,
        statusText: String,
        inProgress: Boolean = false,
        alertHeadsUp: Boolean = false
    ): Notification {
        ensurePairingChannel(context)
        val openAppIntent = PendingIntent.getActivity(
            context,
            2040,
            Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val stopServiceIntent = PendingIntent.getService(
            context,
            2044,
            Intent(context, AdbPairingService::class.java).apply {
                action = AdbPairingService.ACTION_STOP
            },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val builder = NotificationCompat.Builder(context, PAIRING_CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_launcher_foreground)
            .setContentTitle(
                if (port > 0) "已发现无线调试端口 :$port" else "正在等待无线调试配对服务"
            )
            .setContentText(statusText)
            .setStyle(NotificationCompat.BigTextStyle().bigText(statusText))
            .setContentIntent(openAppIntent)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setOnlyAlertOnce(!alertHeadsUp)
            .setOngoing(true)

        if (alertHeadsUp) {
            builder.setDefaults(NotificationCompat.DEFAULT_VIBRATE)
        }

        if (port > 0 && !inProgress) {
            val remoteInput = RemoteInput.Builder(REMOTE_INPUT_PAIRING_CODE)
                .setLabel("输入 6 位配对码")
                .build()
            val replyIntent = Intent(context, AdbPairingReplyReceiver::class.java).apply {
                action = AdbPairingReplyReceiver.ACTION_SUBMIT_PAIRING_CODE
                putExtra(EXTRA_PAIRING_PORT, port)
            }
            val replyFlags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE
            } else {
                PendingIntent.FLAG_UPDATE_CURRENT
            }
            val replyPendingIntent = PendingIntent.getBroadcast(context, 2041, replyIntent, replyFlags)
            val action = NotificationCompat.Action.Builder(
                R.drawable.ic_launcher_foreground,
                "输入配对码",
                replyPendingIntent
            )
                .addRemoteInput(remoteInput)
                .setShowsUserInterface(false)
                .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_REPLY)
                .setAllowGeneratedReplies(false)
                .build()
            builder.addAction(action)
        }

        if (!inProgress) {
            builder.addAction(
                R.drawable.ic_launcher_foreground,
                "停止监听",
                stopServiceIntent
            )
        } else {
            builder.setProgress(0, 0, true)
        }

        return builder.build()
    }

    private fun postPairingNotification(
        context: Context,
        port: Int,
        statusText: String,
        inProgress: Boolean = false,
        alertHeadsUp: Boolean = false
    ) {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        val notification = buildPairingNotification(context, port, statusText, inProgress, alertHeadsUp)
        runCatching { nm.notify(PAIRING_NOTIFICATION_ID, notification) }
    }

    private fun postResultNotification(context: Context, title: String, content: String) {
        ensurePairingChannel(context)
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        val openAppIntent = PendingIntent.getActivity(
            context,
            2043,
            Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val notification = NotificationCompat.Builder(context, PAIRING_CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_launcher_foreground)
            .setContentTitle(title)
            .setContentText(content)
            .setStyle(NotificationCompat.BigTextStyle().bigText(content))
            .setContentIntent(openAppIntent)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .build()
        runCatching { nm.notify(PAIRING_RESULT_NOTIFICATION_ID, notification) }
    }

    /**
     * 基于 libadb-android 的自定义本地 ADB 连接管理器，持久化 RSA-2048 密钥对与 20 年期 X.509 证书。
     */
    private class JyAdbConnectionManager(context: Context) : AbsAdbConnectionManager() {
        private val privateKey: PrivateKey
        private val certificate: Certificate

        init {
            setApi(Build.VERSION.SDK_INT)
            setHostAddress("127.0.0.1")
            setTimeout(10, TimeUnit.SECONDS)

            val keyFile = File(context.filesDir, "jycast_adb_rsa.pk8")
            val certFile = File(context.filesDir, "jycast_adb_cert.der")
            val loaded = loadKeyAndCert(keyFile, certFile)
            if (loaded != null) {
                privateKey = loaded.first
                certificate = loaded.second
            } else {
                val generated = generateAndSaveKeyAndCert(keyFile, certFile)
                privateKey = generated.first
                certificate = generated.second
            }
        }

        override fun getPrivateKey(): PrivateKey = privateKey

        override fun getCertificate(): Certificate = certificate

        override fun getDeviceName(): String = "JYCast@${Build.MODEL.ifBlank { "Android" }}"

        private fun loadKeyAndCert(keyFile: File, certFile: File): Pair<PrivateKey, Certificate>? {
            if (!keyFile.exists() || !certFile.exists()) return null
            return runCatching {
                val keyBytes = keyFile.readBytes()
                val certBytes = certFile.readBytes()
                val kf = KeyFactory.getInstance("RSA")
                val priv = kf.generatePrivate(PKCS8EncodedKeySpec(keyBytes))
                val cf = CertificateFactory.getInstance("X.509")
                val cert = cf.generateCertificate(ByteArrayInputStream(certBytes))
                priv to cert
            }.getOrNull()
        }

        private fun generateAndSaveKeyAndCert(keyFile: File, certFile: File): Pair<PrivateKey, Certificate> {
            val kpg = KeyPairGenerator.getInstance("RSA")
            kpg.initialize(2048, SecureRandom())
            val kp = kpg.generateKeyPair()

            val now = System.currentTimeMillis()
            val notBefore = Date(now - 86_400_000L)
            val notAfter = Date(now + 20L * 365L * 86_400_000L)
            val subject = X500Name("CN=JYCast-${BuildConfig.APPLICATION_ID}")
            val serial = BigInteger(64, SecureRandom()).abs().max(BigInteger.ONE)

            val builder = JcaX509v3CertificateBuilder(
                subject,
                serial,
                notBefore,
                notAfter,
                subject,
                kp.public
            )
            val signer = JcaContentSignerBuilder("SHA256withRSA").build(kp.private)
            val holder = builder.build(signer)
            val certBytes = holder.encoded
            val cert = CertificateFactory.getInstance("X.509")
                .generateCertificate(ByteArrayInputStream(certBytes))

            runCatching {
                keyFile.writeBytes(kp.private.encoded)
                certFile.writeBytes(certBytes)
            }
            return kp.private to cert
        }
    }
}
