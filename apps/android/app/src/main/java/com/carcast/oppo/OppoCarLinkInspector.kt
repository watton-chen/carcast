package com.carcast.oppo

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.os.Build
import android.provider.Settings

data class ExportedActivityInfo(
    val packageName: String,
    val className: String,
    val shortName: String,
    val permission: String?
)

data class OppoCarPackageInfo(
    val packageName: String,
    val label: String,
    val versionName: String,
    val hasLauncherEntry: Boolean,
    val exportedActivities: List<ExportedActivityInfo>
)

data class LaunchableApp(
    val packageName: String,
    val label: String,
    val category: String // "nav" | "media" | "voice" | "other"
)

object OppoCarLinkInspector {

    val CARLINK_CANDIDATE_PACKAGES = listOf(
        "com.heytap.opluscarlink",
        "com.oplus.ocar",
        "com.oplus.carlink",
        "com.heytap.carlink",
        "com.oplus.carplus",
        "com.coloros.carplus",
        "com.baidu.carlife",
        "com.baidu.carlifevehicle",
        "com.heytap.speechassist"
    )

    private val NAV_PACKAGES = setOf(
        "com.autonavi.minimap",
        "com.baidu.BaiduMap",
        "com.tencent.map"
    )

    private val MEDIA_PACKAGES = setOf(
        "com.tencent.qqmusic",
        "com.netease.cloudmusic",
        "com.kugou.android",
        "cn.kuwo.player",
        "app.podcast.cosmos",
        "com.ximalaya.ting.android",
        "tv.danmaku.bili",
        "com.ss.android.ugc.aweme",
        "com.qiyi.video",
        "com.tencent.qqlive"
    )

    private val VOICE_PACKAGES = setOf(
        "com.heytap.speechassist",
        "com.coloros.speechassist"
    )

    fun scanOppoCarPackages(context: Context): List<OppoCarPackageInfo> {
        val pm = context.packageManager
        val results = mutableListOf<OppoCarPackageInfo>()

        for (pkg in CARLINK_CANDIDATE_PACKAGES) {
            val info = getPackageInfoCompat(pm, pkg) ?: continue
            val label = info.applicationInfo?.loadLabel(pm)?.toString() ?: pkg
            val ver = info.versionName ?: "unknown"
            val hasLauncher = pm.getLaunchIntentForPackage(pkg) != null
            val exported = (info.activities ?: emptyArray())
                .filter { it.exported }
                .map { act ->
                    val short = act.name.removePrefix(pkg).ifEmpty { act.name }
                    ExportedActivityInfo(
                        packageName = pkg,
                        className = act.name,
                        shortName = short,
                        permission = act.permission
                    )
                }
                .sortedBy { it.shortName }

            results += OppoCarPackageInfo(
                packageName = pkg,
                label = label,
                versionName = ver,
                hasLauncherEntry = hasLauncher,
                exportedActivities = exported
            )
        }
        return results
    }

    fun launchActivity(context: Context, packageName: String, className: String): Result<Unit> {
        return runCatching {
            val intent = Intent().apply {
                component = ComponentName(packageName, className)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        }
    }

    fun launchPackageDefault(context: Context, packageName: String): Result<Unit> {
        return runCatching {
            val pm = context.packageManager
            val launchIntent = pm.getLaunchIntentForPackage(packageName)
            if (launchIntent != null) {
                launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(launchIntent)
                return@runCatching
            }
            // 若无默认 Launcher 入口，尝试第一个不需要权限的 exported Activity
            val scanned = scanOppoCarPackages(context).firstOrNull { it.packageName == packageName }
            val fallback = scanned?.exportedActivities?.firstOrNull { it.permission.isNullOrBlank() }
                ?: throw IllegalStateException("该应用无默认桌面入口且无免权限导出 Activity")
            launchActivity(context, packageName, fallback.className).getOrThrow()
        }
    }

    fun launchBestOppoCarEntry(context: Context): Result<String> {
        val scanned = scanOppoCarPackages(context)
        val priorityPkgs = listOf("com.heytap.opluscarlink", "com.oplus.ocar", "com.oplus.carlink", "com.heytap.carlink")
        for (pkg in priorityPkgs) {
            val found = scanned.firstOrNull { it.packageName == pkg } ?: continue
            val res = launchPackageDefault(context, pkg)
            if (res.isSuccess) return Result.success("${found.label} ($pkg)")
            // 再尝试名称含 Main / Home / Car / Connect / Settings 的免权限导出 Activity
            val candidate = found.exportedActivities
                .filter { it.permission.isNullOrBlank() }
                .firstOrNull {
                    val n = it.shortName.lowercase()
                    n.contains("main") || n.contains("home") || n.contains("connect") || n.contains("car") || n.contains("setting")
                }
            if (candidate != null) {
                val r2 = launchActivity(context, pkg, candidate.className)
                if (r2.isSuccess) return Result.success("${found.label}: ${candidate.shortName}")
            }
        }
        // 回退打开系统「连接与共享」设置页
        return runCatching {
            val intent = Intent(Settings.ACTION_WIRELESS_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            "已打开系统连接设置（请点击 Car+车联）"
        }
    }

    fun exportReport(packages: List<OppoCarPackageInfo>): String {
        val sb = StringBuilder()
        sb.appendLine("=== OPPO 车联组件扫描报告 ===")
        sb.appendLine("Device: ${Build.MANUFACTURER} ${Build.MODEL} (Android ${Build.VERSION.RELEASE} / API ${Build.VERSION.SDK_INT})")
        if (packages.isEmpty()) {
            sb.appendLine("未检测到任何已知 OPPO 车联 / CarLife 包")
            return sb.toString()
        }
        for (p in packages) {
            sb.appendLine()
            sb.appendLine("[${p.packageName}] ${p.label} v${p.versionName} (launcher=${p.hasLauncherEntry})")
            if (p.exportedActivities.isEmpty()) {
                sb.appendLine("  (无 exported=true Activity)")
            } else {
                for (a in p.exportedActivities) {
                    val permTag = if (a.permission.isNullOrBlank()) "" else " [perm=${a.permission}]"
                    sb.appendLine("  - ${a.className}$permTag")
                }
            }
        }
        return sb.toString()
    }

    fun loadLaunchableApps(context: Context): List<LaunchableApp> {
        val pm = context.packageManager
        val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        val resolved = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pm.queryIntentActivities(intent, PackageManager.ResolveInfoFlags.of(0L))
        } else {
            @Suppress("DEPRECATION")
            pm.queryIntentActivities(intent, 0)
        }

        val seen = HashSet<String>()
        val list = mutableListOf<LaunchableApp>()
        for (ri in resolved) {
            val pkg = ri.activityInfo?.packageName ?: continue
            if (pkg == context.packageName || !seen.add(pkg)) continue
            val label = ri.loadLabel(pm)?.toString()?.trim().orEmpty().ifEmpty { pkg }
            val cat = when {
                pkg in NAV_PACKAGES -> "nav"
                pkg in MEDIA_PACKAGES -> "media"
                pkg in VOICE_PACKAGES -> "voice"
                else -> "other"
            }
            list += LaunchableApp(pkg, label, cat)
        }
        return list.sortedWith(compareBy<LaunchableApp> {
            when (it.category) {
                "nav" -> 0
                "media" -> 1
                "voice" -> 2
                else -> 3
            }
        }.thenBy { it.label.lowercase() })
    }

    private fun getPackageInfoCompat(pm: PackageManager, packageName: String): PackageInfo? {
        return runCatching {
            val flags = PackageManager.GET_ACTIVITIES
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                pm.getPackageInfo(packageName, PackageManager.PackageInfoFlags.of(flags.toLong()))
            } else {
                @Suppress("DEPRECATION")
                pm.getPackageInfo(packageName, flags)
            }
        }.getOrNull()
    }
}
