package com.carcast.shizuku

/**
 * 独立副屏 Pro 布局几何、运行任务解析与分屏比例引擎（纯 Kotlin，支持 JVM 单测）。
 */
object VirtualDesktopLayout {
    const val WINDOWING_MODE_FULLSCREEN = 1
    const val WINDOWING_MODE_FREEFORM = 5

    const val RATIO_SINGLE = "single"
    const val RATIO_60_40 = "60_40"
    const val RATIO_50_50 = "50_50"
    const val RATIO_70_30 = "70_30"

    data class Bounds(val left: Int, val top: Int, val right: Int, val bottom: Int) {
        val width: Int get() = (right - left).coerceAtLeast(0)
        val height: Int get() = (bottom - top).coerceAtLeast(0)
        val isValid: Boolean get() = right > left && bottom > top
    }

    data class SplitBoundsPair(val left: Bounds, val right: Bounds)

    data class RunningTaskEntry(
        val displayId: Int,
        val taskId: Int,
        val packageName: String,
        val windowingMode: Int = WINDOWING_MODE_FULLSCREEN,
        val bounds: Bounds? = null
    )

    fun normalizeRatio(raw: String?): String = when (raw?.trim()?.lowercase()) {
        RATIO_50_50, "5:5", "50" -> RATIO_50_50
        RATIO_70_30, "7:3", "70" -> RATIO_70_30
        RATIO_60_40, "6:4", "60" -> RATIO_60_40
        RATIO_SINGLE, "full", "fullscreen" -> RATIO_SINGLE
        else -> RATIO_60_40
    }

    /**
     * 计算极越超宽副屏的双窗自由窗口矩形坐标（保留中缝与安全边距，避免窗口边框互相覆盖）。
     */
    fun computeSplitBounds(
        screenWidth: Int,
        screenHeight: Int,
        ratio: String,
        gutterPx: Int = 8
    ): SplitBoundsPair {
        val w = screenWidth.coerceAtLeast(640)
        val h = screenHeight.coerceAtLeast(360)
        val safeGutter = gutterPx.coerceIn(0, 24)
        val leftFraction = when (normalizeRatio(ratio)) {
            RATIO_50_50 -> 0.50f
            RATIO_70_30 -> 0.68f
            else -> 0.60f
        }
        val splitX = (w * leftFraction).toInt().coerceIn(320, w - 320)
        val halfGap = safeGutter / 2
        val leftRect = Bounds(
            left = 0,
            top = 0,
            right = (splitX - halfGap).coerceAtLeast(240),
            bottom = h
        )
        val rightRect = Bounds(
            left = (splitX + (safeGutter - halfGap)).coerceAtMost(w - 240),
            top = 0,
            right = w,
            bottom = h
        )
        return SplitBoundsPair(left = leftRect, right = rightRect)
    }

    /**
     * 解析 `dumpsys activity activities` 输出，兼容 AOSP / OPPO ColorOS / Samsung One UI / Xiaomi HyperOS。
     * 按展示顺序保留每个 (displayId, packageName) 栈顶（最活跃）任务，过滤系统桌面与 JY Cast 自身。
     */
    fun parseDumpsysRunningTasks(raw: String, ignoredPackages: Set<String> = DEFAULT_IGNORED_PACKAGES): List<RunningTaskEntry> {
        if (raw.isBlank()) return emptyList()
        val displayRegex = Regex("""Display #(\d+)""")
        val taskIdRegex = Regex("""(?:Task|ActivityRecord)\{[^}]*?(?:#|t)(\d+)""")
        val taskHeaderRegex = Regex("""^\*?\s*Task\{[^}]*#(\d+)""")
        val taskTypeIdRegex = Regex("""\bid=(\d+)\b""")
        val realActRegex = Regex("""(?:realActivity|origActivity|affinity|A=\d+:)=?([A-Za-z0-9._]+)/""")
        val aPkgRegex = Regex("""\bA=(?:\d+:)?([A-Za-z0-9._]+)\b""")
        val boundsRegex = Regex("""(?:bounds|mBounds)=Rect\((\d+),\s*(\d+)\s*-\s*(\d+),\s*(\d+)\)""")
        val altBoundsRegex = Regex("""\[(\d+),(\d+)\]\[(\d+),(\d+)\]""")
        val modeRegex = Regex("""\bmode=([a-zA-Z0-9_-]+)""")

        var currentDisplay = -1
        var curTaskId = -1
        var curPkg = ""
        var curMode = WINDOWING_MODE_FULLSCREEN
        var curBounds: Bounds? = null

        val result = ArrayList<RunningTaskEntry>()
        val seenKeys = HashSet<String>()

        fun flushCurrent() {
            if (currentDisplay >= 0 && curTaskId > 0 && curPkg.isNotEmpty() && curPkg !in ignoredPackages) {
                val key = "$currentDisplay:$curPkg"
                if (seenKeys.add(key)) {
                    result += RunningTaskEntry(
                        displayId = currentDisplay,
                        taskId = curTaskId,
                        packageName = curPkg,
                        windowingMode = curMode,
                        bounds = curBounds
                    )
                }
            }
        }

        for (rawLine in raw.lineSequence()) {
            val line = rawLine.trim()
            if (line.isEmpty()) continue

            val dm = displayRegex.find(line)
            if (dm != null && (line.startsWith("Display #") || line.contains("(activities from top to bottom)"))) {
                flushCurrent()
                currentDisplay = dm.groupValues[1].toIntOrNull() ?: -1
                curTaskId = -1
                curPkg = ""
                curMode = WINDOWING_MODE_FULLSCREEN
                curBounds = null
                continue
            }

            if (currentDisplay < 0) continue

            val isTaskLine = line.startsWith("* Task{") || line.startsWith("Task{") || line.startsWith("TaskRecord{")
            if (isTaskLine) {
                flushCurrent()
                curTaskId = taskHeaderRegex.find(line)?.groupValues?.getOrNull(1)?.toIntOrNull()
                    ?: taskTypeIdRegex.find(line)?.groupValues?.getOrNull(1)?.toIntOrNull()
                    ?: taskIdRegex.find(line)?.groupValues?.getOrNull(1)?.toIntOrNull()
                    ?: -1
                curPkg = realActRegex.find(line)?.groupValues?.getOrNull(1)
                    ?: aPkgRegex.find(line)?.groupValues?.getOrNull(1)
                    ?: ""
                curMode = parseWindowingMode(modeRegex.find(line)?.groupValues?.getOrNull(1))
                curBounds = parseBounds(line, boundsRegex, altBoundsRegex)
                continue
            }

            if (curTaskId > 0) {
                if (curPkg.isEmpty()) {
                    val foundPkg = realActRegex.find(line)?.groupValues?.getOrNull(1)
                        ?: aPkgRegex.find(line)?.groupValues?.getOrNull(1)
                    if (!foundPkg.isNullOrBlank()) {
                        curPkg = foundPkg
                    }
                }
                if (curBounds == null && (line.contains("mBounds=") || line.contains("bounds="))) {
                    curBounds = parseBounds(line, boundsRegex, altBoundsRegex)
                }
                if (line.contains("mode=")) {
                    val m = parseWindowingMode(modeRegex.find(line)?.groupValues?.getOrNull(1))
                    if (m != WINDOWING_MODE_FULLSCREEN) curMode = m
                }
            }
        }
        flushCurrent()
        return result
    }

    private fun parseWindowingMode(raw: String?): Int {
        val v = raw?.trim()?.lowercase().orEmpty()
        return when {
            v == "freeform" || v == "5" -> WINDOWING_MODE_FREEFORM
            else -> WINDOWING_MODE_FULLSCREEN
        }
    }

    private fun parseBounds(line: String, r1: Regex, r2: Regex): Bounds? {
        val m = r1.find(line) ?: r2.find(line) ?: return null
        val l = m.groupValues[1].toIntOrNull() ?: return null
        val t = m.groupValues[2].toIntOrNull() ?: return null
        val r = m.groupValues[3].toIntOrNull() ?: return null
        val b = m.groupValues[4].toIntOrNull() ?: return null
        return Bounds(l, t, r, b).takeIf { it.isValid }
    }

    fun encodeTaskEntries(entries: List<RunningTaskEntry>): String {
        return entries.joinToString("\n") { e ->
            val b = e.bounds
            val bStr = if (b != null && b.isValid) "${b.left},${b.top},${b.right},${b.bottom}" else "0,0,0,0"
            "${e.displayId}|${e.taskId}|${e.packageName}|${e.windowingMode}|$bStr"
        }
    }

    fun decodeTaskEntries(encoded: String): List<RunningTaskEntry> {
        if (encoded.isBlank()) return emptyList()
        return encoded.lineSequence()
            .mapNotNull { line ->
                val parts = line.trim().split("|")
                if (parts.size < 4) return@mapNotNull null
                val displayId = parts[0].toIntOrNull() ?: return@mapNotNull null
                val taskId = parts[1].toIntOrNull() ?: return@mapNotNull null
                val pkg = parts[2].trim()
                if (pkg.isEmpty()) return@mapNotNull null
                val winMode = parts[3].toIntOrNull() ?: WINDOWING_MODE_FULLSCREEN
                val bounds = parts.getOrNull(4)?.split(",")?.takeIf { it.size == 4 }?.let { c ->
                    val l = c[0].toIntOrNull() ?: 0
                    val t = c[1].toIntOrNull() ?: 0
                    val r = c[2].toIntOrNull() ?: 0
                    val b = c[3].toIntOrNull() ?: 0
                    Bounds(l, t, r, b).takeIf { it.isValid }
                }
                RunningTaskEntry(displayId, taskId, pkg, winMode, bounds)
            }
            .toList()
    }

    val DEFAULT_IGNORED_PACKAGES: Set<String> = setOf(
        "com.carcast.android",
        "com.android.systemui",
        "com.android.launcher",
        "com.android.launcher3",
        "com.oppo.launcher",
        "com.oplus.launcher",
        "com.sec.android.app.launcher",
        "com.miui.home",
        "com.huawei.android.launcher",
        "com.hihonor.android.launcher",
        "com.bbk.launcher2",
        "com.google.android.apps.nexuslauncher",
        "com.android.permissioncontroller",
        "com.google.android.permissioncontroller"
    )
}
