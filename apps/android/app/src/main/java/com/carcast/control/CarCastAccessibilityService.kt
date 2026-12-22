package com.carcast.control

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.graphics.Path
import android.graphics.PointF
import android.os.Build
import android.util.DisplayMetrics
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import com.carcast.model.ControlPayload
import kotlin.math.hypot

class CarCastAccessibilityService : AccessibilityService() {

    companion object {
        @Volatile
        var instance: CarCastAccessibilityService? = null
            private set

        fun isEnabled(): Boolean = instance != null

        fun startActivityFromService(intent: android.content.Intent): Boolean {
            val svc = instance ?: return false
            return runCatching {
                intent.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
                svc.startActivity(intent)
                true
            }.getOrDefault(false)
        }
    }

    private val strokePoints = mutableListOf<PointF>()
    private var strokeStartTime = 0L

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
    }

    override fun onUnbind(intent: android.content.Intent?): Boolean {
        instance = null
        return super.onUnbind(intent)
    }

    override fun onDestroy() {
        instance = null
        super.onDestroy()
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) = Unit
    override fun onInterrupt() = Unit

    fun handleControl(payload: ControlPayload) {
        when (payload.t) {
            "touch" -> handleTouch(payload)
            "key" -> handleKey(payload.code)
        }
    }

    private fun handleKey(code: String?) {
        when (code) {
            "BACK", "ESC" -> performGlobalAction(GLOBAL_ACTION_BACK)
            "HOME" -> performGlobalAction(GLOBAL_ACTION_HOME)
            "RECENTS" -> performGlobalAction(GLOBAL_ACTION_RECENTS)
        }
    }

    private fun handleTouch(payload: ControlPayload) {
        val nx = (payload.x ?: return).coerceIn(0.0, 1.0)
        val ny = (payload.y ?: return).coerceIn(0.0, 1.0)
        val (w, h) = screenSize()
        val px = (nx * w).toFloat()
        val py = (ny * h).toFloat()

        var pathSnapshot: List<PointF>? = null
        var duration = 40L
        synchronized(strokePoints) {
            when (payload.action) {
                "down" -> {
                    strokePoints.clear()
                    strokePoints += PointF(px, py)
                    strokeStartTime = System.currentTimeMillis()
                }
                "move" -> {
                    val last = strokePoints.lastOrNull()
                    if (last == null || hypot((px - last.x).toDouble(), (py - last.y).toDouble()) >= 6.0) {
                        strokePoints += PointF(px, py)
                    }
                }
                "up" -> {
                    strokePoints += PointF(px, py)
                    duration = (System.currentTimeMillis() - strokeStartTime).coerceIn(40L, 1200L)
                    pathSnapshot = strokePoints.toList()
                    strokePoints.clear()
                }
            }
        }
        pathSnapshot?.let { dispatchRecordedPath(it, duration) }
    }

    private fun dispatchRecordedPath(points: List<PointF>, durationMs: Long) {
        if (points.isEmpty()) return
        val path = Path().apply {
            moveTo(points.first().x, points.first().y)
            for (i in 1 until points.size) {
                lineTo(points[i].x, points[i].y)
            }
        }
        val stroke = GestureDescription.StrokeDescription(path, 0L, durationMs)
        val gesture = GestureDescription.Builder().addStroke(stroke).build()
        dispatchGesture(gesture, null, null)
    }

    @Suppress("DEPRECATION")
    private fun screenSize(): Pair<Int, Int> {
        val wm = getSystemService(WINDOW_SERVICE) as WindowManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val bounds = wm.maximumWindowMetrics.bounds
            if (bounds.width() > 0 && bounds.height() > 0) {
                return bounds.width() to bounds.height()
            }
        }
        val dm = DisplayMetrics()
        wm.defaultDisplay.getRealMetrics(dm)
        return dm.widthPixels to dm.heightPixels
    }
}
