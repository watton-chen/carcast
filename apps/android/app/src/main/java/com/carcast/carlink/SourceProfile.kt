package com.carcast.carlink

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import com.carcast.util.LogBook

/**
 * 7 大手机原厂手车互联输入源（国产 6 大原厂 CarLife 4.0 / Flyme Link + Google Android Auto AAP v1.6）。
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
    FLYME(
        "flyme",
        "魅族 Flyme Link",
        listOf(
            "com.upuphone.carlink",
            "com.meizu.flyme.link",
            "com.flyme.link",
            "com.upuphone.ucar",
            "com.baidu.carlife.meizu",
        ),
    ),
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
 * 多品牌原厂手车互联探测器与启动器（支持 OPPO Car+、三星 CarLife+、小米 CarWith、vivo Jovi InCar、荣耀 CarLink、魅族 Flyme Link、Android Auto）。
 */
object OemBootstraps {

    fun detectPreferred(context: Context, requested: CarLinkSourceProfile = CarLinkSourceProfile.AUTO): DetectedCarLinkSource {
        if (requested != CarLinkSourceProfile.AUTO) {
            return inspectProfile(context, requested)
        }
        val brand = "${Build.MANUFACTURER} ${Build.BRAND}".lowercase()
        val ordered = when {
            brand.contains("oppo") || brand.contains("oneplus") || brand.contains("realme") ->
                listOf(CarLinkSourceProfile.OPPO, CarLinkSourceProfile.SAMSUNG, CarLinkSourceProfile.XIAOMI, CarLinkSourceProfile.VIVO, CarLinkSourceProfile.HONOR, CarLinkSourceProfile.FLYME, CarLinkSourceProfile.ANDROID_AUTO)
            brand.contains("samsung") ->
                listOf(CarLinkSourceProfile.SAMSUNG, CarLinkSourceProfile.OPPO, CarLinkSourceProfile.XIAOMI, CarLinkSourceProfile.VIVO, CarLinkSourceProfile.HONOR, CarLinkSourceProfile.FLYME, CarLinkSourceProfile.ANDROID_AUTO)
            brand.contains("xiaomi") || brand.contains("redmi") || brand.contains("poco") ->
                listOf(CarLinkSourceProfile.XIAOMI, CarLinkSourceProfile.SAMSUNG, CarLinkSourceProfile.OPPO, CarLinkSourceProfile.VIVO, CarLinkSourceProfile.HONOR, CarLinkSourceProfile.FLYME, CarLinkSourceProfile.ANDROID_AUTO)
            brand.contains("vivo") || brand.contains("iqoo") ->
                listOf(CarLinkSourceProfile.VIVO, CarLinkSourceProfile.SAMSUNG, CarLinkSourceProfile.OPPO, CarLinkSourceProfile.XIAOMI, CarLinkSourceProfile.HONOR, CarLinkSourceProfile.FLYME, CarLinkSourceProfile.ANDROID_AUTO)
            brand.contains("honor") ->
                listOf(CarLinkSourceProfile.HONOR, CarLinkSourceProfile.SAMSUNG, CarLinkSourceProfile.OPPO, CarLinkSourceProfile.XIAOMI, CarLinkSourceProfile.VIVO, CarLinkSourceProfile.FLYME, CarLinkSourceProfile.ANDROID_AUTO)
            brand.contains("meizu") || brand.contains("xingji") || brand.contains("upuphone") || brand.contains("flyme") ->
                listOf(CarLinkSourceProfile.FLYME, CarLinkSourceProfile.SAMSUNG, CarLinkSourceProfile.OPPO, CarLinkSourceProfile.XIAOMI, CarLinkSourceProfile.VIVO, CarLinkSourceProfile.HONOR, CarLinkSourceProfile.ANDROID_AUTO)
            else ->
                listOf(CarLinkSourceProfile.OPPO, CarLinkSourceProfile.SAMSUNG, CarLinkSourceProfile.XIAOMI, CarLinkSourceProfile.VIVO, CarLinkSourceProfile.HONOR, CarLinkSourceProfile.FLYME, CarLinkSourceProfile.ANDROID_AUTO)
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
            CarLinkSourceProfile.FLYME,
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

    /**
     * 检查魅族设备是否已安装支持本机 127.0.0.1:7240 回环的 CarLife+ 桥接组件。
     */
    fun hasCarLifeBridgeForFlyme(context: Context): Boolean {
        val pm = context.packageManager
        return listOf("com.baidu.carlife.meizu", "com.baidu.carlife").any { pkg ->
            runCatching { pm.getPackageInfo(pkg, 0); true }.getOrDefault(false)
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
                val manual = resolved == CarLinkSourceProfile.SAMSUNG ||
                    resolved == CarLinkSourceProfile.HONOR ||
                    resolved == CarLinkSourceProfile.FLYME
                val summary = when {
                    resolved == CarLinkSourceProfile.FLYME && !hasCarLifeBridgeForFlyme(context) ->
                        "已打开魅族车联入口；若未自动上屏，请安装百度 CarLife+ 或改用「独立副屏」"
                    manual ->
                        "已打开${resolved.displayName}，请按提示点选连接后切回 JY Cast"
                    else ->
                        "正在拉起${resolved.displayName}…"
                }
                return LaunchOutcome(
                    launched = true,
                    summary = summary,
                    needsManualStep = manual,
                )
            } catch (e: Throwable) {
                LogBook.w("CARLINK-WAKE", "Skip $label: ${e.javaClass.simpleName}: ${e.message}")
            }
        }
        val msg = if (resolved == CarLinkSourceProfile.FLYME) {
            "未找到可用的魅族 Flyme Link / CarLife+ 入口，请确认系统车载互联已启用或改用「独立副屏」"
        } else {
            "未找到可用的${resolved.displayName}入口，请确认系统自带车联组件已启用"
        }
        LogBook.w("CARLINK-WAKE", msg)
        return LaunchOutcome(launched = false, summary = msg, needsManualStep = true)
    }

    private fun launchAndroidAuto(context: Context): LaunchOutcome {
        // 不再提前对 127.0.0.1:5277 做短连接探测（AA 单连接服务端被探测即关闭会触发 15 秒假死）；
        // 仅在真正连不上 5277 时由会话回调本方法打开 Android Auto 设置页。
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

        fun addExportedActivities(pkg: String, keywords: List<String>) {
            runCatching {
                @Suppress("DEPRECATION")
                val pi = pm.getPackageInfo(pkg, PackageManager.GET_ACTIVITIES)
                val acts = pi.activities ?: return
                val exported = acts.filter { it.exported && it.enabled }
                val prioritized = exported.sortedByDescending { ai ->
                    val low = ai.name.lowercase()
                    when {
                        low.contains("carlife") -> 100
                        keywords.any { low.contains(it) } -> 60
                        else -> 10
                    }
                }
                prioritized.take(4).forEach { ai ->
                    addComponent(pkg, ai.name)
                }
            }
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
            CarLinkSourceProfile.FLYME -> {
                // 优先走可监听 127.0.0.1:7240 的 CarLife+ 通道，再动态扫描魅族 Flyme Link / Upuphone 可导出入口
                addComponent("com.baidu.carlife.meizu", "com.baidu.carlife.CarlifeActivity")
                addComponent("com.baidu.carlife", "com.baidu.carlife.CarlifeActivity")
                addLauncher("com.baidu.carlife.meizu")
                addLauncher("com.baidu.carlife")
                val flymeKeywords = listOf("connect", "guide", "main", "setting", "carlink", "ucar")
                listOf("com.upuphone.carlink", "com.meizu.flyme.link", "com.flyme.link", "com.upuphone.ucar").forEach { pkg ->
                    addExportedActivities(pkg, flymeKeywords)
                    addLauncher(pkg)
                }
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
     * 魅族 Flyme Link 真机无副作用诊断报告（包名、版本、导出 Activity 与 CarLife 桥接可用状态），
     * 写入日志并供用户一键复制反馈，便于针对特定 Flyme 机型精准适配。
     */
    fun diagnoseFlymeEnvironment(context: Context): String {
        val pm = context.packageManager
        val sb = StringBuilder()
        sb.appendLine("JY Cast · Flyme Link 真机诊断")
        sb.appendLine("设备: ${Build.MANUFACTURER} ${Build.MODEL} (${Build.BRAND}) | Android ${Build.VERSION.RELEASE} (SDK ${Build.VERSION.SDK_INT})")
        sb.appendLine("Build: ${Build.DISPLAY}")
        val pkgs = listOf(
            "com.upuphone.carlink",
            "com.meizu.flyme.link",
            "com.flyme.link",
            "com.upuphone.ucar",
            "com.upuphone.starrynet",
            "com.baidu.carlife.meizu",
            "com.baidu.carlife",
        )
        var foundCount = 0
        for (pkg in pkgs) {
            runCatching {
                @Suppress("DEPRECATION")
                val pi = pm.getPackageInfo(pkg, PackageManager.GET_ACTIVITIES)
                foundCount++
                val vc = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) pi.longVersionCode else @Suppress("DEPRECATION") pi.versionCode.toLong()
                val exported = (pi.activities ?: emptyArray())
                    .filter { it.exported }
                    .map { it.name.removePrefix(pkg) }
                    .take(8)
                sb.appendLine("✓ $pkg v${pi.versionName ?: "?"} ($vc)")
                if (exported.isNotEmpty()) {
                    sb.appendLine("  exported: ${exported.joinToString(", ")}")
                }
            }
        }
        if (foundCount == 0) {
            sb.appendLine("未检测到魅族 Flyme Link 或百度 CarLife+ 相关包名。")
        }
        sb.appendLine("CarLife 7240 桥接组件: ${if (hasCarLifeBridgeForFlyme(context)) "已就绪" else "未安装（建议安装百度 CarLife+ 或使用独立副屏）"}")
        val report = sb.toString().trim()
        LogBook.i("CARLINK-FLYME", report)
        return report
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
