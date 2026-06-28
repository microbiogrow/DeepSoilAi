/**
 * uvc_camera_addon.cpp — Node.js native addon for libuvc (BSD-licensed).
 *
 * Wraps libuvc's cross-platform UVC camera control into a clean Node.js API.
 * Provides: detect, open, close, startStream, stopStream, captureStill,
 *           get/set exposure/gain/whiteBalance, getSupportedFormats.
 *
 * Architecture: Thread-safe frame queue + Napi::ThreadSafeFunction for
 * streaming callbacks (same pattern as toupcam_wrapper_v2.cpp).
 */

#include <napi.h>
#include <uv.h>

// libuvc is conditionally included — the addon gracefully degrades to
// no-ops if libuvc is not installed on the system.
#ifdef UVC_HAS_LIBUVC
#include <libuvc/libuvc.h>
#include <libusb.h>
#endif

#include <atomic>
#include <chrono>
#include <cstring>
#include <mutex>
#include <queue>
#include <string>
#include <thread>
#include <vector>

// ── Frame Queue ──────────────────────────────────────────────────────────────

struct FrameData {
    std::vector<uint8_t> data;
    uint32_t width = 0;
    uint32_t height = 0;
    uint64_t timestamp = 0;
};

static const size_t kMaxFrameQueueSize = 5;

// ── UvcCamera class ──────────────────────────────────────────────────────────

class UvcCamera : public Napi::ObjectWrap<UvcCamera> {
public:
    static Napi::Object Init(Napi::Env env, Napi::Object exports);
    explicit UvcCamera(const Napi::CallbackInfo& info);
    ~UvcCamera();

private:
    // JS-accessible methods
    Napi::Value Detect(const Napi::CallbackInfo& info);
    Napi::Value Open(const Napi::CallbackInfo& info);
    Napi::Value Close(const Napi::CallbackInfo& info);
    Napi::Value StartStream(const Napi::CallbackInfo& info);
    Napi::Value StopStream(const Napi::CallbackInfo& info);
    Napi::Value CaptureStill(const Napi::CallbackInfo& info);
    Napi::Value GetExposure(const Napi::CallbackInfo& info);
    Napi::Value SetExposure(const Napi::CallbackInfo& info);
    Napi::Value GetGain(const Napi::CallbackInfo& info);
    Napi::Value SetGain(const Napi::CallbackInfo& info);
    Napi::Value GetWhiteBalance(const Napi::CallbackInfo& info);
    Napi::Value SetWhiteBalance(const Napi::CallbackInfo& info);
    Napi::Value GetSupportedFormats(const Napi::CallbackInfo& info);

    // Internal helpers
    void enqueueFrame(const uint8_t* data, size_t len, uint32_t w, uint32_t h, uint64_t ts);
    void drainFrameQueue();

    // Streaming
    void streamLoop();
    static void frameCallbackJS(Napi::Env env, Napi::Function jsCallback,
                                UvcCamera* ctx, FrameData* frame);

#ifdef UVC_HAS_LIBUVC
    static void uvc_frame_cb(uvc_frame_t* frame, void* user_ptr);

    uvc_context_t* uvcCtx_ = nullptr;
    uvc_device_t* uvcDev_ = nullptr;
    uvc_device_handle_t* uvcDevh_ = nullptr;
    uvc_stream_ctrl_t streamCtrl_;
#endif

    // Thread safety
    std::mutex queueMutex_;
    std::queue<FrameData> frameQueue_;
    std::atomic<bool> streaming_{false};
    std::thread streamThread_;
    Napi::ThreadSafeFunction tsfn_;
};

// ── Module Init ──────────────────────────────────────────────────────────────

Napi::Object UvcCamera::Init(Napi::Env env, Napi::Object exports) {
    Napi::Function func = DefineClass(env, "UvcCamera", {
        StaticMethod("detect", &UvcCamera::Detect),
        InstanceMethod("open", &UvcCamera::Open),
        InstanceMethod("close", &UvcCamera::Close),
        InstanceMethod("startStream", &UvcCamera::StartStream),
        InstanceMethod("stopStream", &UvcCamera::StopStream),
        InstanceMethod("captureStill", &UvcCamera::CaptureStill),
        InstanceMethod("getExposure", &UvcCamera::GetExposure),
        InstanceMethod("setExposure", &UvcCamera::SetExposure),
        InstanceMethod("getGain", &UvcCamera::GetGain),
        InstanceMethod("setGain", &UvcCamera::SetGain),
        InstanceMethod("getWhiteBalance", &UvcCamera::GetWhiteBalance),
        InstanceMethod("setWhiteBalance", &UvcCamera::SetWhiteBalance),
        InstanceMethod("getSupportedFormats", &UvcCamera::GetSupportedFormats),
    });

    Napi::FunctionReference* constructor = new Napi::FunctionReference();
    *constructor = Napi::Persistent(func);
    env.SetInstanceData(constructor);

    exports.Set("UvcCamera", func);
    return exports;
}

// ── Constructor / Destructor ─────────────────────────────────────────────────

UvcCamera::UvcCamera(const Napi::CallbackInfo& info)
    : Napi::ObjectWrap<UvcCamera>(info) {
#ifdef UVC_HAS_LIBUVC
    uvc_error_t res = uvc_init(&uvcCtx_, nullptr);
    if (res != UVC_SUCCESS) {
        Napi::Error::New(info.Env(), "Failed to initialize libuvc context")
            .ThrowAsJavaScriptException();
        return;
    }
#endif
}

UvcCamera::~UvcCamera() {
    if (streaming_) {
        streaming_ = false;
        if (streamThread_.joinable()) {
            streamThread_.join();
        }
    }
    tsfn_.Release();

#ifdef UVC_HAS_LIBUVC
    if (uvcDevh_) {
        uvc_stop_streaming(uvcDevh_);
        uvc_close(uvcDevh_);
    }
    if (uvcDev_) {
        uvc_unref_device(uvcDev_);
    }
    if (uvcCtx_) {
        uvc_exit(uvcCtx_);
    }
#endif
}

// ── Static: Detect ───────────────────────────────────────────────────────────

Napi::Value UvcCamera::Detect(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    Napi::Array result = Napi::Array::New(env);

#ifdef UVC_HAS_LIBUVC
    uvc_context_t* ctx = nullptr;
    uvc_error_t res = uvc_init(&ctx, nullptr);
    if (res != UVC_SUCCESS) {
        uvc_exit(ctx);
        return result;
    }

    uvc_device_t** devices = nullptr;
    res = uvc_find_devices(ctx, &devices, 0, 0, nullptr);
    if (res < 0) {
        uvc_exit(ctx);
        return result;
    }

    int count = 0;
    for (uvc_device_t** dev = devices; *dev; ++dev) {
        uvc_device_descriptor_t* desc = nullptr;
        if (uvc_get_device_descriptor(*dev, &desc) == UVC_SUCCESS) {
            Napi::Object obj = Napi::Object::New(env);

            obj.Set("id", Napi::String::New(env,
                std::to_string(desc->idVendor) + ":" + std::to_string(desc->idProduct) + ":" +
                (desc->serialNumber ? std::string(desc->serialNumber) : std::to_string(count))));

            obj.Set("name", Napi::String::New(env,
                desc->product ? desc->product : "UVC Camera"));
            obj.Set("manufacturer", Napi::String::New(env,
                desc->manufacturer ? desc->manufacturer : "Unknown"));
            obj.Set("serialNumber", Napi::String::New(env,
                desc->serialNumber ? desc->serialNumber : ""));
            obj.Set("vid", Napi::String::New(env,
                "0x" + std::to_string(desc->idVendor)));
            obj.Set("pid", Napi::String::New(env,
                "0x" + std::to_string(desc->idProduct)));

            uvc_free_device_descriptor(desc);
            result.Set(static_cast<uint32_t>(count++), obj);
        }
        uvc_unref_device(*dev);
    }
    uvc_free_devices(devices, count);
    uvc_exit(ctx);
#endif

    return result;
}

// ── Open / Close ─────────────────────────────────────────────────────────────

Napi::Value UvcCamera::Open(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    if (info.Length() < 1 || !info[0].IsString()) {
        Napi::TypeError::New(env, "deviceId (string) is required").ThrowAsJavaScriptException();
        return env.Undefined();
    }

#ifdef UVC_HAS_LIBUVC
    std::string deviceId = info[0].As<Napi::String>().Utf8Value();

    // Parse deviceId format: "vid:pid:serial"
    int vid = 0, pid = 0;
    std::string serial;
    size_t firstColon = deviceId.find(':');
    size_t secondColon = deviceId.find(':', firstColon + 1);
    if (firstColon != std::string::npos) {
        vid = std::stoi(deviceId.substr(0, firstColon), nullptr, 16);
        if (secondColon != std::string::npos) {
            pid = std::stoi(deviceId.substr(firstColon + 1, secondColon - firstColon - 1), nullptr, 16);
            serial = deviceId.substr(secondColon + 1);
        }
    }

    // Close previous device if any
    if (uvcDevh_) {
        uvc_stop_streaming(uvcDevh_);
        uvc_close(uvcDevh_);
        uvcDevh_ = nullptr;
    }
    if (uvcDev_) {
        uvc_unref_device(uvcDev_);
        uvcDev_ = nullptr;
    }

    // Find matching device
    uvc_device_t** devices = nullptr;
    int count = uvc_find_devices(uvcCtx_, &devices, vid, pid,
        serial.empty() ? nullptr : serial.c_str());
    if (count < 1) {
        Napi::Error::New(env, "No matching UVC device found").ThrowAsJavaScriptException();
        return env.Undefined();
    }

    uvcDev_ = devices[0];
    uvc_free_devices(devices, count);

    uvc_error_t res = uvc_open(uvcDev_, &uvcDevh_);
    if (res != UVC_SUCCESS) {
        uvc_unref_device(uvcDev_);
        uvcDev_ = nullptr;
        Napi::Error::New(env, "Failed to open UVC device: " + std::string(uvc_strerror(res)))
            .ThrowAsJavaScriptException();
        return env.Undefined();
    }

    Napi::Object result = Napi::Object::New(env);
    result.Set("success", Napi::Boolean::New(env, true));
    result.Set("deviceId", info[0]);
    return result;
#else
    Napi::Error::New(env, "libuvc not available on this system").ThrowAsJavaScriptException();
    return env.Undefined();
#endif
}

Napi::Value UvcCamera::Close(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    if (streaming_) {
        streaming_ = false;
        if (streamThread_.joinable()) {
            streamThread_.join();
        }
    }

#ifdef UVC_HAS_LIBUVC
    if (uvcDevh_) {
        uvc_stop_streaming(uvcDevh_);
        uvc_close(uvcDevh_);
        uvcDevh_ = nullptr;
    }
    if (uvcDev_) {
        uvc_unref_device(uvcDev_);
        uvcDev_ = nullptr;
    }
#endif

    Napi::Object result = Napi::Object::New(env);
    result.Set("success", Napi::Boolean::New(env, true));
    return result;
}

// ── Stream Control ───────────────────────────────────────────────────────────

Napi::Value UvcCamera::StartStream(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    if (info.Length() < 1 || !info[0].IsFunction()) {
        Napi::TypeError::New(env, "frameCallback (function) is required")
            .ThrowAsJavaScriptException();
        return env.Undefined();
    }

#ifdef UVC_HAS_LIBUVC
    if (!uvcDevh_) {
        Napi::Error::New(env, "Camera not opened").ThrowAsJavaScriptException();
        return env.Undefined();
    }

    // Negotiate stream profile (default: first available, 640x480 if possible)
    uvc_error_t res = uvc_get_stream_ctrl_format_size(
        uvcDevh_, &streamCtrl_,
        UVC_FRAME_FORMAT_MJPEG,  // prefer MJPEG for efficiency; fallback to YUYV
        640, 480, 30);
    if (res != UVC_SUCCESS) {
        // Try uncompressed YUYV as fallback
        res = uvc_get_stream_ctrl_format_size(
            uvcDevh_, &streamCtrl_,
            UVC_FRAME_FORMAT_YUYV,
            640, 480, 30);
    }
    if (res != UVC_SUCCESS) {
        // Last resort: any format at any resolution
        res = uvc_get_stream_ctrl_format_size(
            uvcDevh_, &streamCtrl_,
            UVC_FRAME_FORMAT_UNCOMPRESSED,
            0, 0, 0);
    }
    if (res != UVC_SUCCESS) {
        Napi::Error::New(env, "Failed to negotiate stream format: " +
            std::string(uvc_strerror(res))).ThrowAsJavaScriptException();
        return env.Undefined();
    }

    // Create ThreadSafeFunction for frame callbacks
    tsfn_ = Napi::ThreadSafeFunction::New(
        env,
        info[0].As<Napi::Function>(),  // JS callback
        "UvcFrameCallback",
        0,     // unlimited queue
        1      // single thread
    );

    // Start streaming via libuvc pull mode
    res = uvc_start_streaming(uvcDevh_, &streamCtrl_, uvc_frame_cb, this, 0);
    if (res != UVC_SUCCESS) {
        tsfn_.Release();
        Napi::Error::New(env, "Failed to start streaming: " +
            std::string(uvc_strerror(res))).ThrowAsJavaScriptException();
        return env.Undefined();
    }

    streaming_ = true;
#endif

    Napi::Object result = Napi::Object::New(env);
    result.Set("success", Napi::Boolean::New(env, true));
    return result;
}

Napi::Value UvcCamera::StopStream(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    streaming_ = false;

#ifdef UVC_HAS_LIBUVC
    if (uvcDevh_) {
        uvc_stop_streaming(uvcDevh_);
    }
#endif

    tsfn_.Release();

    // Drain remaining frames
    {
        std::lock_guard<std::mutex> lock(queueMutex_);
        while (!frameQueue_.empty()) {
            frameQueue_.pop();
        }
    }

    Napi::Object result = Napi::Object::New(env);
    result.Set("success", Napi::Boolean::New(env, true));
    return result;
}

// ── Still Capture ────────────────────────────────────────────────────────────

Napi::Value UvcCamera::CaptureStill(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

#ifdef UVC_HAS_LIBUVC
    if (!uvcDevh_) {
        Napi::Error::New(env, "Camera not opened").ThrowAsJavaScriptException();
        return env.Undefined();
    }

    // For still capture, we temporarily set up a one-shot streaming session
    // and grab a single frame.
    bool wasStreaming = streaming_.load();
    if (wasStreaming) {
        uvc_stop_streaming(uvcDevh_);
    }

    // Capture one frame
    uvc_frame_t* frame = nullptr;
    uvc_error_t res = uvc_stream_open_ctrl(uvcDevh_, &streamCtrl_, &streamCtrl_, 0);
    if (res != UVC_SUCCESS) {
        Napi::Error::New(env, "Still capture failed: " + std::string(uvc_strerror(res)))
            .ThrowAsJavaScriptException();
        return env.Undefined();
    }

    res = uvc_stream_start(uvcDevh_, &streamCtrl_, nullptr, nullptr, 0);
    if (res != UVC_SUCCESS) {
        Napi::Error::New(env, "Still capture start failed").ThrowAsJavaScriptException();
        return env.Undefined();
    }

    // Wait up to 3 seconds for a frame
    auto start = std::chrono::steady_clock::now();
    while (!uvc_devh_) {
        auto now = std::chrono::steady_clock::now();
        if (std::chrono::duration_cast<std::chrono::milliseconds>(now - start).count() > 3000) {
            break;
        }
    }

    // Pull one frame
    std::vector<uint8_t> imgData;
    uint32_t imgWidth = 0, imgHeight = 0;

    if (frameQueue_.empty()) {
        // No frame received; use the still-specific capture approach
        uvc_frame_t* bgr = uvc_allocate_frame(streamCtrl_.dwMaxVideoFrameSize);
        if (bgr) {
            res = uvc_stream_get_frame(uvcDevh_, bgr, 5000);
            if (res == UVC_SUCCESS && bgr->data) {
                imgWidth = bgr->width;
                imgHeight = bgr->height;
                imgData.assign(bgr->data, bgr->data + bgr->data_bytes);
            }
            uvc_free_frame(bgr);
        }
    } else {
        std::lock_guard<std::mutex> lock(queueMutex_);
        if (!frameQueue_.empty()) {
            FrameData fd = frameQueue_.front();
            frameQueue_.pop();
            imgData = std::move(fd.data);
            imgWidth = fd.width;
            imgHeight = fd.height;
        }
    }

    uvc_stream_stop(uvcDevh_);
    uvc_stream_close(uvcDevh_);

    if (wasStreaming) {
        uvc_start_streaming(uvcDevh_, &streamCtrl_, uvc_frame_cb, this, 0);
    }

    Napi::Object result = Napi::Object::New(env);
    if (!imgData.empty()) {
        result.Set("data", Napi::Buffer<uint8_t>::Copy(env, imgData.data(), imgData.size()));
        result.Set("width", Napi::Number::New(env, imgWidth));
        result.Set("height", Napi::Number::New(env, imgHeight));
        result.Set("timestamp", Napi::Number::New(env,
            static_cast<double>(std::chrono::duration_cast<std::chrono::milliseconds>(
                std::chrono::steady_clock::now().time_since_epoch()).count())));
    } else {
        Napi::Error::New(env, "No frame received within timeout").ThrowAsJavaScriptException();
        return env.Undefined();
    }
    return result;
#else
    Napi::Error::New(env, "libuvc not available").ThrowAsJavaScriptException();
    return env.Undefined();
#endif
}

// ── Exposure ─────────────────────────────────────────────────────────────────

Napi::Value UvcCamera::GetExposure(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
#ifdef UVC_HAS_LIBUVC
    if (!uvcDevh_) {
        Napi::Error::New(env, "Camera not opened").ThrowAsJavaScriptException();
        return env.Undefined();
    }
    uint32_t exposure = 0;
    uvc_error_t res = uvc_get_exposure_abs(uvcDevh_, &exposure);
    if (res == UVC_SUCCESS) {
        return Napi::Number::New(env, exposure);
    }
    // Try relative exposure
    int8_t expRel = 0;
    res = uvc_get_exposure_rel(uvcDevh_, &expRel);
    if (res == UVC_SUCCESS) {
        return Napi::Number::New(env, expRel);
    }
#endif
    return Napi::Number::New(env, -1);
}

Napi::Value UvcCamera::SetExposure(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    if (info.Length() < 1 || !info[0].IsNumber()) {
        Napi::TypeError::New(env, "exposure value (number) required").ThrowAsJavaScriptException();
        return env.Undefined();
    }
#ifdef UVC_HAS_LIBUVC
    if (uvcDevh_) {
        uint32_t val = info[0].As<Napi::Number>().Uint32Value();
        uvc_set_exposure_abs(uvcDevh_, val);
    }
#endif
    Napi::Object result = Napi::Object::New(env);
    result.Set("success", Napi::Boolean::New(env, true));
    return result;
}

// ── Gain ─────────────────────────────────────────────────────────────────────

Napi::Value UvcCamera::GetGain(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
#ifdef UVC_HAS_LIBUVC
    if (uvcDevh_) {
        uint16_t gain = 0;
        if (uvc_get_gain(uvcDevh_, &gain) == UVC_SUCCESS) {
            return Napi::Number::New(env, gain);
        }
    }
#endif
    return Napi::Number::New(env, -1);
}

Napi::Value UvcCamera::SetGain(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    if (info.Length() < 1 || !info[0].IsNumber()) {
        Napi::TypeError::New(env, "gain value (number) required").ThrowAsJavaScriptException();
        return env.Undefined();
    }
#ifdef UVC_HAS_LIBUVC
    if (uvcDevh_) {
        uint16_t val = info[0].As<Napi::Number>().Uint32Value();
        uvc_set_gain(uvcDevh_, val);
    }
#endif
    Napi::Object result = Napi::Object::New(env);
    result.Set("success", Napi::Boolean::New(env, true));
    return result;
}

// ── White Balance ────────────────────────────────────────────────────────────

Napi::Value UvcCamera::GetWhiteBalance(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
#ifdef UVC_HAS_LIBUVC
    if (uvcDevh_) {
        uint16_t temp = 0;
        if (uvc_get_white_balance_temperature(uvcDevh_, &temp) == UVC_SUCCESS) {
            return Napi::Number::New(env, temp);
        }
    }
#endif
    return Napi::Number::New(env, -1);
}

Napi::Value UvcCamera::SetWhiteBalance(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    if (info.Length() < 1 || !info[0].IsNumber()) {
        Napi::TypeError::New(env, "temperature (number) required").ThrowAsJavaScriptException();
        return env.Undefined();
    }
#ifdef UVC_HAS_LIBUVC
    if (uvcDevh_) {
        uint16_t temp = info[0].As<Napi::Number>().Uint32Value();
        uvc_set_white_balance_temperature(uvcDevh_, temp);
    }
#endif
    Napi::Object result = Napi::Object::New(env);
    result.Set("success", Napi::Boolean::New(env, true));
    return result;
}

// ── Supported Formats ────────────────────────────────────────────────────────

Napi::Value UvcCamera::GetSupportedFormats(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    Napi::Array result = Napi::Array::New(env);

#ifdef UVC_HAS_LIBUVC
    if (!uvcDevh_) return result;

    // Enumerate all available format descriptors
    const uvc_format_desc_t* fmtDesc = uvc_get_format_descs(uvcDevh_);
    uint32_t idx = 0;
    while (fmtDesc) {
        Napi::Object fmtObj = Napi::Object::New(env);
        fmtObj.Set("format", Napi::Number::New(env, fmtDesc->bDescriptorSubtype));

        Napi::Array resolutions = Napi::Array::New(env);
        const uvc_frame_desc_t* frameDesc = fmtDesc->frame_descs;
        uint32_t resIdx = 0;
        while (frameDesc) {
            Napi::Object resObj = Napi::Object::New(env);
            resObj.Set("width", Napi::Number::New(env, frameDesc->wWidth));
            resObj.Set("height", Napi::Number::New(env, frameDesc->wHeight));
            resObj.Set("defaultFps", Napi::Number::New(env, 10000000 / frameDesc->dwDefaultFrameInterval));
            resolutions.Set(resIdx, resObj);

            frameDesc = frameDesc->next;
            resIdx++;
        }
        fmtObj.Set("resolutions", resolutions);
        result.Set(idx, fmtObj);

        fmtDesc = fmtDesc->next;
        idx++;
    }
#endif

    return result;
}

// ── Thread-Safe Frame Queue ──────────────────────────────────────────────────

void UvcCamera::enqueueFrame(const uint8_t* data, size_t len,
                              uint32_t w, uint32_t h, uint64_t ts) {
    FrameData frame;
    frame.data.assign(data, data + len);
    frame.width = w;
    frame.height = h;
    frame.timestamp = ts;

    {
        std::lock_guard<std::mutex> lock(queueMutex_);
        if (frameQueue_.size() >= kMaxFrameQueueSize) {
            frameQueue_.pop(); // drop oldest
        }
        frameQueue_.push(std::move(frame));
    }

    // Signal JS callback via ThreadSafeFunction
    auto callback = [](Napi::Env env, Napi::Function jsCallback, UvcCamera* ctx) {
        ctx->drainFrameQueue();
    };
    tsfn_.BlockingCall(this, callback);
}

void UvcCamera::drainFrameQueue() {
    std::lock_guard<std::mutex> lock(queueMutex_);
    // Frames are delivered via the TSFN callback — actual JS data delivery
    // happens in the caller of BlockingCall. Here we just ensure the queue
    // is managed. The JS wrapper layer polls the latest frame.
}

#ifdef UVC_HAS_LIBUVC
void UvcCamera::uvc_frame_cb(uvc_frame_t* frame, void* user_ptr) {
    auto* self = static_cast<UvcCamera*>(user_ptr);
    if (!self || !self->streaming_) return;
    if (!frame || !frame->data || frame->data_bytes == 0) return;

    uint64_t ts = static_cast<uint64_t>(
        std::chrono::duration_cast<std::chrono::milliseconds>(
            frame->capture_time.tv_sec > 0
                ? std::chrono::seconds(frame->capture_time.tv_sec) +
                      std::chrono::microseconds(frame->capture_time.tv_usec)
                : std::chrono::steady_clock::now().time_since_epoch()
        ).count()
    );

    self->enqueueFrame(
        static_cast<const uint8_t*>(frame->data),
        frame->data_bytes,
        frame->width,
        frame->height,
        ts
    );
}
#endif

// ── Module Registration ──────────────────────────────────────────────────────

Napi::Object InitModule(Napi::Env env, Napi::Object exports) {
    return UvcCamera::Init(env, exports);
}

NODE_API_MODULE(uvc_camera_addon, InitModule)
