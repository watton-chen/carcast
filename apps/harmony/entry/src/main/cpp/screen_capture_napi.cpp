#include <napi/native_api.h>
#include <multimedia/player_framework/native_avscreen_capture.h>
#include <multimedia/player_framework/native_avscreen_capture_base.h>
#include <multimedia/player_framework/native_avcodec_videoencoder.h>
#include <multimedia/player_framework/native_avcodec_base.h>
#include <multimedia/player_framework/native_avformat.h>
#include <multimedia/player_framework/native_avbuffer.h>
#include <native_window/external_window.h>
#include <hilog/log.h>

#include <atomic>
#include <cstdint>
#include <cstring>
#include <mutex>
#include <vector>

#undef LOG_DOMAIN
#undef LOG_TAG
#define LOG_DOMAIN 0x2300
#define LOG_TAG "JYCastCapture"

namespace {

struct EncodedPacket {
    std::vector<uint8_t> data;
    int64_t ptsUs;
    uint32_t flags;
};

struct CaptureSession {
    OH_AVScreenCapture* capture = nullptr;
    OH_AVCodec* encoder = nullptr;
    OHNativeWindow* encoderSurface = nullptr;
    napi_threadsafe_function tsfn = nullptr;
    std::atomic<bool> running{false};
    int32_t width = 1280;
    int32_t height = 720;
    int32_t fps = 60;
    int32_t bitrate = 6000000;
    bool skipNotifications = true;
};

std::mutex g_mutex;
CaptureSession g_session;

void DispatchToJs(napi_env env, napi_value jsCallback, void* /*context*/, void* data) {
    auto* pkt = static_cast<EncodedPacket*>(data);
    if (!pkt) return;
    if (env != nullptr && jsCallback != nullptr) {
        void* abData = nullptr;
        napi_value arrayBuffer = nullptr;
        if (napi_create_arraybuffer(env, pkt->data.size(), &abData, &arrayBuffer) == napi_ok && abData != nullptr) {
            std::memcpy(abData, pkt->data.data(), pkt->data.size());
            napi_value args[3];
            args[0] = arrayBuffer;
            napi_create_int64(env, pkt->ptsUs, &args[1]);
            napi_create_uint32(env, pkt->flags, &args[2]);
            napi_value undefined = nullptr;
            napi_get_undefined(env, &undefined);
            napi_call_function(env, undefined, jsCallback, 3, args, nullptr);
        }
    }
    delete pkt;
}

void OnEncoderError(OH_AVCodec* /*codec*/, int32_t errorCode, void* /*userData*/) {
    OH_LOG_ERROR(LOG_APP, "OH_VideoEncoder error: %{public}d", errorCode);
}

void OnEncoderStreamChanged(OH_AVCodec* /*codec*/, OH_AVFormat* /*format*/, void* /*userData*/) {
    OH_LOG_INFO(LOG_APP, "OH_VideoEncoder output stream format updated");
}

void OnEncoderNeedInputBuffer(OH_AVCodec* /*codec*/, uint32_t /*index*/, OH_AVBuffer* /*buffer*/, void* /*userData*/) {
    // Surface mode feeds frames directly from OH_AVScreenCapture -> encoderSurface (zero-copy).
}

void OnEncoderNewOutputBuffer(OH_AVCodec* codec, uint32_t index, OH_AVBuffer* buffer, void* /*userData*/) {
    if (!buffer || !g_session.running.load()) {
        if (codec) OH_VideoEncoder_FreeOutputBuffer(codec, index);
        return;
    }

    OH_AVCodecBufferAttr attr{};
    if (OH_AVBuffer_GetBufferAttr(buffer, &attr) == AV_ERR_OK && attr.size > 0) {
        uint8_t* addr = OH_AVBuffer_GetAddr(buffer);
        if (addr != nullptr && g_session.tsfn != nullptr) {
            auto* pkt = new EncodedPacket();
            pkt->data.assign(addr + attr.offset, addr + attr.offset + attr.size);
            pkt->ptsUs = attr.pts;
            pkt->flags = attr.flags;
            if (napi_call_threadsafe_function(g_session.tsfn, pkt, napi_tsfn_nonblocking) != napi_ok) {
                delete pkt;
            }
        }
    }
    OH_VideoEncoder_FreeOutputBuffer(codec, index);
}

void OnCaptureStateChange(OH_AVScreenCapture* /*capture*/, OH_AVScreenCaptureStateCode stateCode, void* /*userData*/) {
    OH_LOG_INFO(LOG_APP, "OH_AVScreenCapture state changed: %{public}d", static_cast<int>(stateCode));
    if (stateCode == OH_SCREEN_CAPTURE_STATE_STOPPED_BY_USER ||
        stateCode == OH_SCREEN_CAPTURE_STATE_STOPPED_BY_CALL ||
        stateCode == OH_SCREEN_CAPTURE_STATE_INTERRUPTED_BY_OTHER) {
        g_session.running.store(false);
    }
}

void OnCaptureError(OH_AVScreenCapture* /*capture*/, int32_t errorCode, void* /*userData*/) {
    OH_LOG_ERROR(LOG_APP, "OH_AVScreenCapture error: %{public}d", errorCode);
}

void StopLocked() {
    g_session.running.store(false);

    if (g_session.capture) {
        OH_AVScreenCapture_StopScreenCapture(g_session.capture);
        OH_AVScreenCapture_Release(g_session.capture);
        g_session.capture = nullptr;
    }
    if (g_session.encoder) {
        OH_VideoEncoder_Stop(g_session.encoder);
        OH_VideoEncoder_Destroy(g_session.encoder);
        g_session.encoder = nullptr;
    }
    if (g_session.encoderSurface) {
        OH_NativeWindow_DestroyNativeWindow(g_session.encoderSurface);
        g_session.encoderSurface = nullptr;
    }
    if (g_session.tsfn) {
        napi_release_threadsafe_function(g_session.tsfn, napi_tsfn_abort);
        g_session.tsfn = nullptr;
    }
}

napi_value StartCapture(napi_env env, napi_callback_info info) {
    size_t argc = 5;
    napi_value args[5];
    napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);

    int32_t width = 1280;
    int32_t height = 720;
    int32_t fps = 60;
    bool skipPrivacy = true;
    if (argc >= 1) napi_get_value_int32(env, args[0], &width);
    if (argc >= 2) napi_get_value_int32(env, args[1], &height);
    if (argc >= 3) napi_get_value_int32(env, args[2], &fps);
    if (argc >= 4) napi_get_value_bool(env, args[3], &skipPrivacy);

    // Align dimensions to 16px for hardware H.264 encoder compatibility
    width = (width / 16) * 16;
    height = (height / 16) * 16;
    if (width < 320) width = 1280;
    if (height < 240) height = 720;
    if (fps < 15 || fps > 60) fps = 60;

    std::lock_guard<std::mutex> lock(g_mutex);
    StopLocked();

    if (argc >= 5) {
        napi_value resourceName = nullptr;
        napi_create_string_utf8(env, "JYCastH264Callback", NAPI_AUTO_LENGTH, &resourceName);
        napi_create_threadsafe_function(
            env, args[4], nullptr, resourceName, 0, 1,
            nullptr, nullptr, nullptr, DispatchToJs, &g_session.tsfn);
    }

    // 1. Create & configure hardware H.264 VideoEncoder (Surface input mode)
    OH_AVCodec* encoder = OH_VideoEncoder_CreateByMime(OH_AVCODEC_MIMETYPE_VIDEO_AVC);
    if (!encoder) {
        OH_LOG_ERROR(LOG_APP, "Failed to create AVC hardware encoder");
        StopLocked();
        napi_value res;
        napi_get_boolean(env, false, &res);
        return res;
    }
    g_session.encoder = encoder;

    OH_AVFormat* fmt = OH_AVFormat_Create();
    OH_AVFormat_SetIntValue(fmt, OH_MD_KEY_WIDTH, width);
    OH_AVFormat_SetIntValue(fmt, OH_MD_KEY_HEIGHT, height);
    OH_AVFormat_SetDoubleValue(fmt, OH_MD_KEY_FRAME_RATE, static_cast<double>(fps));
    OH_AVFormat_SetLongValue(fmt, OH_MD_KEY_BITRATE, static_cast<int64_t>(g_session.bitrate));
    OH_AVFormat_SetIntValue(fmt, OH_MD_KEY_PIXEL_FORMAT, AV_PIXEL_FORMAT_SURFACE_FORMAT);
    OH_AVFormat_SetIntValue(fmt, OH_MD_KEY_I_FRAME_INTERVAL, 1000);
    OH_AVFormat_SetIntValue(fmt, OH_MD_KEY_PROFILE, AVC_PROFILE_HIGH);
    OH_AVFormat_SetIntValue(fmt, OH_MD_KEY_VIDEO_ENCODE_BITRATE_MODE, VBR);

    OH_AVCodecCallback cb{
        OnEncoderError,
        OnEncoderStreamChanged,
        OnEncoderNeedInputBuffer,
        OnEncoderNewOutputBuffer,
    };
    OH_VideoEncoder_RegisterCallback(encoder, cb, nullptr);

    if (OH_VideoEncoder_Configure(encoder, fmt) != AV_ERR_OK) {
        OH_AVFormat_Destroy(fmt);
        StopLocked();
        napi_value res;
        napi_get_boolean(env, false, &res);
        return res;
    }
    OH_AVFormat_Destroy(fmt);

    if (OH_VideoEncoder_GetSurface(encoder, &g_session.encoderSurface) != AV_ERR_OK ||
        g_session.encoderSurface == nullptr) {
        StopLocked();
        napi_value res;
        napi_get_boolean(env, false, &res);
        return res;
    }

    if (OH_VideoEncoder_Prepare(encoder) != AV_ERR_OK || OH_VideoEncoder_Start(encoder) != AV_ERR_OK) {
        StopLocked();
        napi_value res;
        napi_get_boolean(env, false, &res);
        return res;
    }

    // 2. Create & start OH_AVScreenCapture directly into encoderSurface (zero-copy GPU pipeline)
    OH_AVScreenCapture* capture = OH_AVScreenCapture_Create();
    if (!capture) {
        StopLocked();
        napi_value res;
        napi_get_boolean(env, false, &res);
        return res;
    }
    g_session.capture = capture;

    OH_AVScreenCaptureConfig config{};
    config.captureMode = OH_CAPTURE_HOME_SCREEN;
    config.dataType = OH_ORIGINAL_STREAM;
    config.videoInfo.videoCapInfo.videoFrameWidth = width;
    config.videoInfo.videoCapInfo.videoFrameHeight = height;
    config.videoInfo.videoCapInfo.videoSource = OH_VIDEO_SOURCE_SURFACE_RGBA;
    config.videoInfo.videoEncInfo.videoCodec = OH_H264;
    config.videoInfo.videoEncInfo.videoBitrate = g_session.bitrate;
    config.videoInfo.videoEncInfo.videoFrameRate = fps;
    config.audioInfo.innerCapInfo.audioSampleRate = 48000;
    config.audioInfo.innerCapInfo.audioChannels = 2;
    config.audioInfo.innerCapInfo.audioSource = OH_ALL_PLAYBACK;

    OH_AVScreenCapture_SetStateCallback(capture, OnCaptureStateChange, nullptr);
    OH_AVScreenCapture_SetErrorCallback(capture, OnCaptureError, nullptr);

    if (skipPrivacy) {
        OH_AVScreenCapture_ContentFilter* filter = OH_AVScreenCapture_CreateContentFilter();
        if (filter) {
            OH_AVScreenCapture_ContentFilter_AddAudioContent(filter, OH_SCREEN_CAPTURE_NOTIFICATION_AUDIO);
            OH_AVScreenCapture_ExcludeContent(capture, filter);
            OH_AVScreenCapture_ReleaseContentFilter(filter);
        }
    }

    if (OH_AVScreenCapture_Init(capture, config) != AV_SCREEN_CAPTURE_ERR_OK) {
        StopLocked();
        napi_value res;
        napi_get_boolean(env, false, &res);
        return res;
    }

    g_session.width = width;
    g_session.height = height;
    g_session.fps = fps;
    g_session.skipNotifications = skipPrivacy;
    g_session.running.store(true);

    if (OH_AVScreenCapture_StartScreenCaptureWithSurface(capture, g_session.encoderSurface) != AV_SCREEN_CAPTURE_ERR_OK) {
        StopLocked();
        napi_value res;
        napi_get_boolean(env, false, &res);
        return res;
    }

    OH_LOG_INFO(LOG_APP, "Started OH_AVScreenCapture %{public}dx%{public}d@%{public}dfps", width, height, fps);
    napi_value ok;
    napi_get_boolean(env, true, &ok);
    return ok;
}

napi_value RequestKeyFrame(napi_env env, napi_callback_info /*info*/) {
    std::lock_guard<std::mutex> lock(g_mutex);
    bool ok = false;
    if (g_session.encoder && g_session.running.load()) {
        OH_AVFormat* param = OH_AVFormat_Create();
        OH_AVFormat_SetIntValue(param, OH_MD_KEY_REQUEST_I_FRAME, 1);
        ok = (OH_VideoEncoder_SetParameter(g_session.encoder, param) == AV_ERR_OK);
        OH_AVFormat_Destroy(param);
    }
    napi_value res;
    napi_get_boolean(env, ok, &res);
    return res;
}

napi_value StopCapture(napi_env env, napi_callback_info /*info*/) {
    std::lock_guard<std::mutex> lock(g_mutex);
    StopLocked();
    napi_value undefined;
    napi_get_undefined(env, &undefined);
    return undefined;
}

napi_value IsRunning(napi_env env, napi_callback_info /*info*/) {
    napi_value res;
    napi_get_boolean(env, g_session.running.load(), &res);
    return res;
}

EXTERN_C_START
static napi_value Init(napi_env env, napi_value exports) {
    napi_property_descriptor desc[] = {
        {"startCapture", nullptr, StartCapture, nullptr, nullptr, nullptr, napi_default, nullptr},
        {"stopCapture", nullptr, StopCapture, nullptr, nullptr, nullptr, napi_default, nullptr},
        {"requestKeyFrame", nullptr, RequestKeyFrame, nullptr, nullptr, nullptr, napi_default, nullptr},
        {"isRunning", nullptr, IsRunning, nullptr, nullptr, nullptr, napi_default, nullptr},
    };
    napi_define_properties(env, exports, sizeof(desc) / sizeof(desc[0]), desc);
    return exports;
}
EXTERN_C_END

static napi_module jycastCaptureModule = {
    1,
    0,
    nullptr,
    Init,
    "jycast_capture",
    nullptr,
    {0},
};

extern "C" __attribute__((constructor)) void RegisterJYCastCaptureModule(void) {
    napi_module_register(&jycastCaptureModule);
}

}  // namespace
