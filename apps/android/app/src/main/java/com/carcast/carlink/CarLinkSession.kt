package com.carcast.carlink

import java.util.concurrent.atomic.AtomicLong

/**
 * 手车互联底层回环会话统一抽象（同时支持国产 5 大原厂 CarLife 4.0 与 Android Auto AAP v1.6）。
 */
interface CarLinkSessionListener {
    fun onStageChanged(stage: String, detail: String)
    fun onVideoFormatNegotiated(width: Int, height: Int, fps: Int)
    fun onVideoAccessUnit(unit: AvcAccessUnitParser.ParsedUnit, timestampNs: Long)
    fun onAudioEvent(event: CarLinkAudioEvent)
    fun onReceiverHomeRequested()
    fun onEnded(reason: String)
}

interface CarLinkSession {
    val negotiatedWidth: Int
    val negotiatedHeight: Int
    val negotiatedFps: Int
    val videoFramesReceived: AtomicLong
    val audioFramesReceived: AtomicLong

    fun start()
    fun stop(reason: String = "stopped")
    fun requestKeyFrame()
    fun sendSingleTouch(action: String, normX: Float, normY: Float)
    fun sendMultiTouch(actionCode: Int, x0Norm: Float, y0Norm: Float, x1Norm: Float?, y1Norm: Float?)
    fun setNightMode(isNight: Boolean) {}
}
