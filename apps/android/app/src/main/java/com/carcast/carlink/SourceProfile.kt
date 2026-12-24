package com.carcast.carlink

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import com.carcast.shizuku.ShizukuManager
import com.carcast.util.LogBook
import java.net.InetSocketAddress
import java.net.Socket

/**
 * 6 大手机原厂手车互联输入源（国产 5 大原厂 CarLife 4.0 + Google Android Auto AAP v1.6）。
 */
enum class CarLinkSourceProfile(
    val id: String,
    val displayName: String,
    val packages: List<String>,
) {
    AUTO("auto", "自动识别", emptyList()),
    OPPO("oppo", "OPPO / 一加 Car+ 车联", listOf("com.oplus.ocar", "com.heytap.carlink", "com.baidu.carlife.oppo")),
    SAMSUNG("samsung", "三星 / 百度 CarLife+", listOf("com.samsung.android.carlink", "com.baidu.carlife.samsung", "com.baidu.carlife")),
    XIAOMI("xiaomi", "小米 CarWith", listOf("com.miui.carlink", "com.baidu.carlife.xiaomi")),
    VIVO("vivo", "vivo / iQOO Jovi InCar", listOf("com.baidu.carlife.vivo", "com.vivo.carlauncher")),
    HONOR("honor", "荣耀 CarLink", listOf("com.baidu.carlife.honor", "com.hihonor.auto.carlifeplus")),
    ANDROID_AUTO("android_auto", "Android Auto", listOf("com.google.android.projection.gearhead"));

    companion object {
        fun fromId(id: String?): CarLinkSourceProfile =
            entries.firstOrNull { it.id.equals(id, ignoreCase = true) } ?: AUTO
    }
}

data class DetectedCarLinkSource(
    val profile: CarLinkSourceProfile,
    val installedPackage: String?,
    val versionName: String?,
    val versionCode: Long,
    val available: Boolean,
)

data class LaunchOutcome(
    val launched: Boolean,
    val summary: String,
    val needsManualStep: Boolean = false,
)

/**
 * 多品牌原厂手车互联探测器与启动器（支持 OPPO Car+、三星 CarLife+、小米 CarWith、vivo Jovi InCar、荣耀 CarLink）。
 */
object OemBootstraps {

    fun detectPreferred(context: Context, requested: CarLinkSourceProfile = CarLinkSourceProfile.AUTO): DetectedCarLinkSource {
        if (requested != CarLinkSourceProfile.AUTO) {
            return inspectProfile(context, requested)
        }
        val brand = "${Build.MANUFACTURER} ${Build.BRAND}".lowercase()
        val ordered = when {
            brand.contains("oppo") || brand.contains("oneplus") || brand.contains("realme") ->
                listOf(CarLinkSourceProfile.OPPO, CarLinkSourceProfile.SAMSUNG, CarLinkSourceProfile.XIAOMI, CarLinkSourceProfile.VIVO, CarLinkSourceProfile.HONOR, CarLinkSourceProfile.ANDROID_AUTO)
            brand.contains("samsung") ->
                listOf(CarLinkSourceProfile.SAMSUNG, CarLinkSourceProfile.OPPO, CarLinkSourceProfile.XIAOMI, CarLinkSourceProfile.VIVO, CarLinkSourceProfile.HONOR, CarLinkSourceProfile.ANDROID_AUTO)
            brand.contains("xiaomi") || brand.contains("redmi") || brand.contains("poco") ->
                listOf(CarLinkSourceProfile.XIAOMI, CarLinkSourceProfile.SAMSUNG, CarLinkSourceProfile.OPPO, CarLinkSourceProfile.VIVO, CarLinkSourceProfile.HONOR, CarLinkSourceProfile.ANDROID_AUTO)
            brand.contains("vivo") || brand.contains("iqoo") ->
                listOf(CarLinkSourceProfile.VIVO, CarLinkSourceProfile.SAMSUNG, CarLinkSourceProfile.OPPO, CarLinkSourceProfile.XIAOMI, CarLinkSourceProfile.HONOR, CarLinkSourceProfile.ANDROID_AUTO)
            brand.contains("honor") ->
                listOf(CarLinkSourceProfile.HONOR, CarLinkSourceProfile.SAMSUNG, CarLinkSourceProfile.OPPO, CarLinkSourceProfile.XIAOMI, CarLinkSourceProfile.VIVO, CarLinkSourceProfile.ANDROID_AUTO)
            else ->
                listOf(CarLinkSourceProfile.OPPO, CarLinkSourceProfile.SAMSUNG, CarLinkSourceProfile.XIAOMI, CarLinkSourceProfile.VIVO, CarLinkSourceProfile.HONOR, CarLinkSourceProfile.ANDROID_AUTO)
        }
        for (profile in ordered) {
            val info = inspectProfile(context, profile)
            if (info.available) return info
        }
        return inspectProfile(context, ordered.first())
    }

    fun inspectAll(context: Context): List<DetectedCarLinkSource> =
        listOf(
            CarLinkSourceProfile.OPPO,
            CarLinkSourceProfile.SAMSUNG,
            CarLinkSourceProfile.XIAOMI,
            CarLinkSourceProfile.VIVO,
            CarLinkSourceProfile.HONOR,
            CarLinkSourceProfile.ANDROID_AUTO,
        ).map { inspectProfile(context, it) }

    fun inspectProfile(context: Context, profile: CarLinkSourceProfile): DetectedCarLinkSource {
        val pm = context.packageManager
        for (pkg in profile.packages) {
            try {
                val pi = pm.getPackageInfo(pkg, 0)
                val vc = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) pi.longVersionCode else @Suppress("DEPRECATION") pi.versionCode.toLong()
                return DetectedCarLinkSource(
                    profile = profile,
                    installedPackage = pkg,
                    versionName = pi.versionName ?: "",
                    versionCode = vc,
                    available = true,
                )
            } catch (_: Throwable) {
                // package not installed
            }
        }
        return DetectedCarLinkSource(
            profile = profile,
            installedPackage = null,
            versionName = null,
            versionCode = 0L,
            available = false,
        )
    }

    fun isAndroidAutoServerListening(timeoutMs: Int = 200): Boolean {
        return try {
            Socket().use { s ->
                s.connect(InetSocketAddress("127.0.0.1", AndroidAutoProtocol.HEAD_UNIT_SERVER_PORT), timeoutMs)
            }
            true
        } catch (_: Throwable) {
            false
        }
    }

    fun launchSource(context: Context, profile: CarLinkSourceProfile): LaunchOutcome {
        val resolved = if (profile == CarLinkSourceProfile.AUTO) detectPreferred(context).profile else profile
        if (resolved == CarLinkSourceProfile.ANDROID_AUTO) {
            return launchAndroidAuto(context)
        }
        val candidates = buildLaunchIntents(context, resolved)
        for ((label, intent) in candidates) {
            try {
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(intent)
                LogBook.i("CARLINK-WAKE", "Launched ${resolved.displayName} via $label")
                val manual = resolved == CarLinkSourceProfile.SAMSUNG || resolved == CarLinkSourceProfile.HONOR
                return LaunchOutcome(
                    launched = true,
                    summary = if (manual) "已打开${resolved.displayName}，请按提示点选连接后切回 JY Cast" else "正在拉起${resolved.displayName}…",
                    needsManualStep = manual,
                )
            } catch (e: Throwable) {
                LogBook.w("CARLINK-WAKE", "Skip $label: ${e.javaClass.simpleName}: ${e.message}")
            }
        }
        val msg = "未找到可用的${resolved.displayName}入口，请确认系统自带车联组件已启用"
        LogBook.w("CARLINK-WAKE", msg)
        return LaunchOutcome(launched = false, summary = msg, needsManualStep = true)
    }

    private fun launchAndroidAuto(context: Context): LaunchOutcome {
        if (isAndroidAutoServerListening()) {
            LogBook.i("CARLINK-WAKE", "Android Auto head unit server already listening on 127.0.0.1:5277")
            return LaunchOutcome(
                launched = true,
                summary = "Android Auto 主控端服务已就绪，正在接入…",
                needsManualStep = false,
            )
        }
        // 已激活内置 UID 2000 引擎时，优先尝试静默拉起 DeveloperHeadUnitNetworkService
        if (ShizukuManager.isReady()) {
            val out1 = ShizukuManager.execShell(
                "am start-foreground-service -n com.google.android.projection.gearhead/.companion.DeveloperHeadUnitNetworkService",
            )
            LogBook.i("CARLINK-WAKE", "UID 2000 wake AA DHU foreground service: ${out1.take(120)}")
            runCatching { Thread.sleep(450) }
            if (isAndroidAutoServerListening(250)) {
                return LaunchOutcome(
                    launched = true,
                    summary = "已自动唤醒 Android Auto 主控端服务，正在接入…",
                    needsManualStep = false,
                )
            }
            val out2 = ShizukuManager.execShell(
                "am startservice -n com.google.android.projection.gearhead/.companion.DeveloperHeadUnitNetworkService",
            )
            LogBook.i("CARLINK-WAKE", "UID 2000 wake AA DHU service fallback: ${out2.take(120)}")
            runCatching { Thread.sleep(450) }
            if (isAndroidAutoServerListening(250)) {
                return LaunchOutcome(
                    launched = true,
                    summary = "已自动唤醒 Android Auto 主控端服务，正在接入…",
                    needsManualStep = false,
                )
            }
        }
        val candidates = buildLaunchIntents(context, CarLinkSourceProfile.ANDROID_AUTO)
        for ((label, intent) in candidates) {
            try {
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(intent)
                LogBook.i("CARLINK-WAKE", "Opened Android Auto settings via $label")
                return LaunchOutcome(
                    launched = true,
                    summary = "已打开 Android Auto，请点右上角菜单「启动主控端服务器」后切回 JY Cast",
                    needsManualStep = true,
                )
            } catch (e: Throwable) {
                LogBook.w("CARLINK-WAKE", "Skip $label: ${e.javaClass.simpleName}: ${e.message}")
            }
        }
        val msg = "未检测到 Android Auto，请确认手机已安装 GMS 与 Android Auto"
        LogBook.w("CARLINK-WAKE", msg)
        return LaunchOutcome(launched = false, summary = msg, needsManualStep = true)
    }

    private fun buildLaunchIntents(context: Context, profile: CarLinkSourceProfile): List<Pair<String, Intent>> {
        val list = mutableListOf<Pair<String, Intent>>()
        val pm = context.packageManager

        fun addComponent(pkg: String, cls: String) {
            list += "$pkg/$cls" to Intent().setComponent(ComponentName(pkg, cls))
        }

        fun addLauncher(pkg: String) {
            pm.getLaunchIntentForPackage(pkg)?.let { list += "$pkg(launcher)" to it }
        }

        when (profile) {
            CarLinkSourceProfile.OPPO -> {
                addComponent("com.oplus.ocar", "com.oplus.ocar.CarlifeActivity")
                addComponent("com.baidu.carlife.oppo", "com.baidu.carlife.CarlifeActivity")
                addLauncher("com.oplus.ocar")
                addLauncher("com.heytap.carlink")
                addLauncher("com.baidu.carlife.oppo")
            }
            CarLinkSourceProfile.SAMSUNG -> {
                addComponent("com.samsung.android.carlink", "com.samsung.android.carlink.setting.activity.carlife.CarLifeConnectCarActivity")
                addComponent("com.samsung.android.carlink", "com.samsung.android.carlink.setting.activity.carlife.CarLifeUsbConnectionActivity")
                addComponent("com.baidu.carlife.samsung", "com.baidu.carlife.CarlifeActivity")
                addComponent("com.baidu.carlife", "com.baidu.carlife.CarlifeActivity")
                addLauncher("com.samsung.android.carlink")
                addLauncher("com.baidu.carlife.samsung")
                addLauncher("com.baidu.carlife")
            }
            CarLinkSourceProfile.XIAOMI -> {
                addComponent("com.miui.carlink", "com.miui.carlink.castfwk.usb.CarlifeAdbActivity")
                addComponent("com.baidu.carlife.xiaomi", "com.baidu.carlife.CarlifeActivity")
                addLauncher("com.miui.carlink")
                addLauncher("com.baidu.carlife.xiaomi")
            }
            CarLinkSourceProfile.VIVO -> {
                list += "jovi-deeplink" to Intent(
                    Intent.ACTION_VIEW,
                    Uri.parse("carlauncher://com.vivo.carlauncher.settings/joviincar?from=8&usejoviincar=true"),
                )
                addComponent("com.baidu.carlife.vivo", "com.baidu.carlife.CarlifeActivity")
                addLauncher("com.baidu.carlife.vivo")
                addLauncher("com.vivo.carlauncher")
            }
            CarLinkSourceProfile.HONOR -> {
                addComponent("com.hihonor.auto.carlifeplus", "com.hihonor.auto.carlifeplus.connect.wlan.WlanGuideActivity")
                addComponent("com.hihonor.auto.carlifeplus", "com.hihonor.auto.carlifeplus.settings.CarLifeConnectDescActivity")
                addComponent("com.baidu.carlife.honor", "com.baidu.carlife.CarlifeActivity")
                addLauncher("com.hihonor.auto.carlifeplus")
                addLauncher("com.baidu.carlife.honor")
            }
            CarLinkSourceProfile.ANDROID_AUTO -> {
                addComponent(
                    "com.google.android.projection.gearhead",
                    "com.google.android.projection.gearhead.companion.settings.DefaultSettingsActivity",
                )
                addComponent(
                    "com.google.android.projection.gearhead",
                    "com.google.android.projection.gearhead.companion.SplashScreenActivity",
                )
                addLauncher("com.google.android.projection.gearhead")
            }
            CarLinkSourceProfile.AUTO -> Unit
        }
        return list
    }

    /**
     * 查询 vivo Jovi InCar ContentProvider 是否处于可连接状态（无副作用，异常安全）。
     */
    fun isVivoProviderPresent(context: Context): Boolean {
        return try {
            context.packageManager.resolveContentProvider("com.baidu.carlife.vivo.connect.provider", PackageManager.MATCH_DEFAULT_ONLY) != null
        } catch (_: Throwable) {
            false
        }
    }
}
