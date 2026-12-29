package com.carcast.ui

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.view.GestureDetector
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import java.lang.ref.WeakReference

/**
 * 全机型通用 OLED 防烧屏纯黑护盾：
 * 当硬件 DisplayControl 熄屏受限或 ROM 将虚拟副屏耦合至主屏电源组（如部分 OPPO ColorOS）时，
 * 用真 #000000 全屏纯黑 + 0.4% 最低背光 + FLAG_KEEP_SCREEN_ON 替代系统物理锁屏，
 * 既让 OLED 像素熄灭省电防烧屏，又 100% 防止系统进入锁屏导致车机副屏黑屏。
 */
class BlackoutShieldActivity : ComponentActivity() {

    companion object {
        private val _active = MutableStateFlow(false)
        val active: StateFlow<Boolean> = _active

        @Volatile
        private var currentRef: WeakReference<BlackoutShieldActivity>? = null

        fun launch(context: Context): Boolean {
            return runCatching {
                val intent = Intent(context.applicationContext, BlackoutShieldActivity::class.java).apply {
                    addFlags(
                        Intent.FLAG_ACTIVITY_NEW_TASK or
                            Intent.FLAG_ACTIVITY_SINGLE_TOP or
                            Intent.FLAG_ACTIVITY_NO_ANIMATION
                    )
                }
                context.applicationContext.startActivity(intent)
                true
            }.getOrDefault(false)
        }

        fun dismiss() {
            val act = currentRef?.get()
            if (act != null && !act.isFinishing) {
                act.runOnUiThread {
                    runCatching { act.finish() }
                }
            }
            _active.value = false
        }
    }

    private lateinit var hintView: TextView
    private var driftStep = 0
    private val driftRunnable = object : Runnable {
        override fun run() {
            if (isFinishing) return
            driftStep = (driftStep + 1) % 6
            val dx = when (driftStep % 3) {
                0 -> -28f
                1 -> 0f
                else -> 28f
            }
            val dy = if (driftStep < 3) -22f else 22f
            hintView.translationX = dx
            hintView.translationY = dy
            hintView.postDelayed(this, 60_000L)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        currentRef = WeakReference(this)
        _active.value = true

        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        val lp = window.attributes
        lp.screenBrightness = 0.004f
        window.attributes = lp

        WindowCompat.setDecorFitsSystemWindows(window, false)
        val insets = WindowInsetsControllerCompat(window, window.decorView)
        insets.hide(WindowInsetsCompat.Type.systemBars())
        insets.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE

        val root = FrameLayout(this).apply {
            setBackgroundColor(android.graphics.Color.BLACK)
            keepScreenOn = true
        }
        hintView = TextView(this).apply {
            text = "独立副屏运行中 · 双击退出黑屏"
            textSize = 13f
            setTextColor(0xFF2B2B2B.toInt())
            gravity = android.view.Gravity.CENTER
        }
        val params = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.WRAP_CONTENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
            android.view.Gravity.CENTER
        )
        root.addView(hintView, params)

        val detector = GestureDetector(
            this,
            object : GestureDetector.SimpleOnGestureListener() {
                override fun onDown(e: MotionEvent): Boolean = true
                override fun onDoubleTap(e: MotionEvent): Boolean {
                    finish()
                    return true
                }
            }
        )
        root.setOnTouchListener { _, event ->
            detector.onTouchEvent(event)
            true
        }
        setContentView(root)
        hintView.postDelayed(driftRunnable, 60_000L)
    }

    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        if (keyCode == KeyEvent.KEYCODE_VOLUME_UP || keyCode == KeyEvent.KEYCODE_VOLUME_DOWN || keyCode == KeyEvent.KEYCODE_BACK) {
            finish()
            return true
        }
        return super.onKeyDown(keyCode, event)
    }

    override fun onDestroy() {
        if (::hintView.isInitialized) {
            hintView.removeCallbacks(driftRunnable)
        }
        if (currentRef?.get() === this) {
            currentRef = null
        }
        _active.value = false
        super.onDestroy()
    }
}
