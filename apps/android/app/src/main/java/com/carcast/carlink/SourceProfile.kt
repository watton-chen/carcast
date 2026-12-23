package com.carcast.carlink

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import com.carcast.util.LogBook

/**
 * 5 大手机原厂手车互联输入源（与 CarMode 3.7 1:1 对齐）。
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
    HONOR("honor", "荣耀 CarLink", listOf("com.baidu.carlife.honor", "com.hihonor.auto.carlifeplus"));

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
                listOf(CarLinkSourceProfile.OPPO, CarLinkSourceProfile.SAMSUNG, CarLinkSourceProfile.XIAOMI, CarLinkSourceProfile.VIVO, CarLinkSourceProfile.HONOR)
            brand.contains("samsung") ->
                listOf(CarLinkSourceProfile.SAMSUNG, CarLinkSourceProfile.OPPO, CarLinkSourceProfile.XIAOMI, CarLinkSourceProfile.VIVO, CarLinkSourceProfile.HONOR)
            brand.contains("xiaomi") || brand.contains("redmi") || brand.contains("poco") ->
                listOf(CarLinkSourceProfile.XIAOMI, CarLinkSourceProfile.SAMSUNG, CarLinkSourceProfile.OPPO, CarLinkSourceProfile.VIVO, CarLinkSourceProfile.HONOR)
            brand.contains("vivo") || brand.contains("iqoo") ->
                listOf(CarLinkSourceProfile.VIVO, CarLinkSourceProfile.SAMSUNG, CarLinkSourceProfile.OPPO, CarLinkSourceProfile.XIAOMI, CarLinkSourceProfile.HONOR)
            brand.contains("honor") ->
                listOf(CarLinkSourceProfile.HONOR, CarLinkSourceProfile.SAMSUNG, CarLinkSourceProfile.OPPO, CarLinkSourceProfile.XIAOMI, CarLinkSourceProfile.VIVO)
            else ->
                listOf(CarLinkSourceProfile.OPPO, CarLinkSourceProfile.SAMSUNG, CarLinkSourceProfile.XIAOMI, CarLinkSourceProfile.VIVO, CarLinkSourceProfile.HONOR)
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

    fun launchSource(context: Context, profile: CarLinkSourceProfile): LaunchOutcome {
        val resolved = if (profile == CarLinkSourceProfile.AUTO) detectPreferred(context).profile else profile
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
