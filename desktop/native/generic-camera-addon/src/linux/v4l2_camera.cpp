// native/generic-camera-addon/src/linux/v4l2_camera.cpp
// V4L2-based generic camera support for Linux

#include "v4l2_camera.h"

#include <fcntl.h>
#include <unistd.h>
#include <sys/ioctl.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include <sys/time.h>
#include <dirent.h>
#include <cstring>
#include <cerrno>
#include <cstdio>

#include <linux/videodev2.h>
#include <jpeglib.h>
#include <algorithm>

namespace {
const size_t kMaxFrameQueueSize = 5;
const int kCaptureTimeoutMs = 2000;
const int kBufferCount = 4;

// Get monotonic timestamp in milliseconds
uint64_t GetTimestampMs() {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return static_cast<uint64_t>(ts.tv_sec) * 1000 +
           static_cast<uint64_t>(ts.tv_nsec) / 1000000;
}

// --- Capture thread entry point ---
struct CaptureThreadArg {
    AVFCaptureContext* ctx;
};

void CaptureThreadProc(void* arg) {
    CaptureThreadArg* threadArg = static_cast<CaptureThreadArg*>(arg);
    AVFCaptureContext* ctx = threadArg->ctx;
    delete threadArg;

    if (!ctx || ctx->fd < 0) return;

    while (!ctx->threadShouldStop.load()) {
        fd_set fds;
        FD_ZERO(&fds);
        FD_SET(ctx->fd, &fds);

        struct timeval tv;
        tv.tv_sec = 2;
        tv.tv_usec = 0;

        int ret = select(ctx->fd + 1, &fds, nullptr, nullptr, &tv);
        if (ret < 0) {
            if (errno == EINTR) continue;
            break;  // device error
        }
        if (ret == 0) {
            // timeout — not an error, just no frame
            continue;
        }

        // Dequeue buffer
        struct v4l2_buffer buf = {};
        buf.type = V4L2_BUF_TYPE_VIDEO_CAPTURE;
        buf.memory = V4L2_MEMORY_MMAP;
        if (ioctl(ctx->fd, VIDIOC_DQBUF, &buf) < 0) {
            if (errno == EAGAIN) continue;
            if (errno == EIO) continue;  // missed frame
            // Fatal error
            if (!ctx->threadShouldStop.load()) {
                ctx->streaming = false;
            }
            break;
        }

        if (buf.index >= ctx->buffers.size()) {
            // requeue and continue
            ioctl(ctx->fd, VIDIOC_QBUF, &buf);
            continue;
        }

        uint8_t* rawData = static_cast<uint8_t*>(ctx->buffers[buf.index]);
        size_t rawSize = buf.bytesused;

        if (ctx->streaming && ctx->owner && rawSize > 0) {
            ctx->owner->enqueueFrame(rawData, rawSize,
                                     ctx->width, ctx->height);
        }

        // Requeue buffer
        ioctl(ctx->fd, VIDIOC_QBUF, &buf);
    }

    ctx->threadRunning.store(false);
}

}  // anonymous namespace

// ---------------------------------------------------------------------------
// AVFCamera — implementation
// ---------------------------------------------------------------------------

Nan::Persistent<v8::Function> AVFCamera::constructor;

AVFCamera::AVFCamera() {
    context_ = std::make_unique<AVFCaptureContext>();
    context_->owner = this;
    context_->fd = -1;
    context_->threadRunning.store(false);
    context_->threadShouldStop.store(false);
}

AVFCamera::~AVFCamera() {
    cleanupSession();

    if (context_ && context_->asyncInitialized) {
        uv_close(reinterpret_cast<uv_handle_t*>(&context_->asyncHandle), nullptr);
        context_->asyncInitialized = false;
    }
}

// ---------------------------------------------------------------------------
// Init
// ---------------------------------------------------------------------------
void AVFCamera::Init(v8::Local<v8::Object> exports) {
    Nan::HandleScope scope;

    v8::Local<v8::FunctionTemplate> tpl = Nan::New<v8::FunctionTemplate>(New);
    tpl->SetClassName(Nan::New("AVFCamera").ToLocalChecked());
    tpl->InstanceTemplate()->SetInternalFieldCount(1);

    Nan::SetPrototypeMethod(tpl, "detect", Detect);
    Nan::SetPrototypeMethod(tpl, "open", Open);
    Nan::SetPrototypeMethod(tpl, "close", Close);
    Nan::SetPrototypeMethod(tpl, "startStream", StartStream);
    Nan::SetPrototypeMethod(tpl, "stopStream", StopStream);
    Nan::SetPrototypeMethod(tpl, "captureStill", CaptureStill);

    constructor.Reset(Nan::GetFunction(tpl).ToLocalChecked());
    Nan::Set(exports, Nan::New("AVFCamera").ToLocalChecked(),
             Nan::GetFunction(tpl).ToLocalChecked());
}

void AVFCamera::New(const Nan::FunctionCallbackInfo<v8::Value>& info) {
    if (info.IsConstructCall()) {
        AVFCamera* obj = new AVFCamera();
        obj->Wrap(info.This());
        info.GetReturnValue().Set(info.This());
    } else {
        const int argc = 1;
        v8::Local<v8::Value> argv[argc] = { info[0] };
        v8::Local<v8::Function> cons = Nan::New<v8::Function>(constructor);
        info.GetReturnValue().Set(Nan::NewInstance(cons, argc, argv).ToLocalChecked());
    }
}

// ---------------------------------------------------------------------------
// Detect — enumerate /dev/video* devices
// ---------------------------------------------------------------------------
void AVFCamera::Detect(const Nan::FunctionCallbackInfo<v8::Value>& info) {
    Nan::HandleScope scope;

    v8::Local<v8::Array> devicesArray = Nan::New<v8::Array>();
    DIR* devDir = opendir("/dev");
    if (!devDir) {
        info.GetReturnValue().Set(devicesArray);
        return;
    }

    uint32_t idx = 0;
    struct dirent* entry;
    while ((entry = readdir(devDir)) != nullptr) {
        // Match /dev/videoN
        const char* name = entry->d_name;
        if (strncmp(name, "video", 5) != 0) continue;
        // Ensure it's "video" followed by digits only
        const char* p = name + 5;
        if (*p < '0' || *p > '9') continue;
        while (*p >= '0' && *p <= '9') p++;
        if (*p != '\0') continue;  // not a pure "videoN"

        std::string devPath = std::string("/dev/") + name;
        int fd = open(devPath.c_str(), O_RDWR | O_NONBLOCK);
        if (fd < 0) continue;

        struct v4l2_capability cap = {};
        if (ioctl(fd, VIDIOC_QUERYCAP, &cap) == 0) {
            // Must be a video capture device
            if (!(cap.capabilities & V4L2_CAP_VIDEO_CAPTURE)) {
                close(fd);
                continue;
            }

            v8::Local<v8::Object> deviceObj = Nan::New<v8::Object>();

            Nan::Set(deviceObj, Nan::New("name").ToLocalChecked(),
                     Nan::New(reinterpret_cast<const char*>(cap.card)).ToLocalChecked());
            Nan::Set(deviceObj, Nan::New("id").ToLocalChecked(),
                     Nan::New(devPath).ToLocalChecked());
            Nan::Set(deviceObj, Nan::New("manufacturer").ToLocalChecked(),
                     Nan::New(reinterpret_cast<const char*>(cap.driver)).ToLocalChecked());

            Nan::Set(devicesArray, idx++, deviceObj);
        }
        close(fd);
    }
    closedir(devDir);

    info.GetReturnValue().Set(devicesArray);
}

// ---------------------------------------------------------------------------
// openDevice — V4L2 initialization
// ---------------------------------------------------------------------------
bool AVFCamera::openDevice(const std::string& deviceId, std::string& errorMessage) {
    cleanupSession();

    if (!context_) {
        errorMessage = "Internal context missing";
        return false;
    }

    context_->activeDeviceId = deviceId;

    // Open device
    context_->fd = open(deviceId.c_str(), O_RDWR | O_NONBLOCK);
    if (context_->fd < 0) {
        errorMessage = "Failed to open device: " + std::string(strerror(errno));
        context_->fd = -1;
        return false;
    }

    // Query capabilities
    struct v4l2_capability cap = {};
    if (ioctl(context_->fd, VIDIOC_QUERYCAP, &cap) < 0) {
        errorMessage = "VIDIOC_QUERYCAP failed";
        cleanupSession();
        return false;
    }

    if (!(cap.capabilities & V4L2_CAP_VIDEO_CAPTURE)) {
        errorMessage = "Device does not support video capture";
        cleanupSession();
        return false;
    }

    if (!(cap.capabilities & V4L2_CAP_STREAMING)) {
        errorMessage = "Device does not support streaming I/O";
        cleanupSession();
        return false;
    }

    // --- Pixel format negotiation ---
    // Priority: MJPEG > YUYV > first available RGB-like format
    struct v4l2_fmtdesc fmtDesc = {};
    fmtDesc.type = V4L2_BUF_TYPE_VIDEO_CAPTURE;

    bool hasMJPEG = false;
    bool hasYUYV = false;
    uint32_t firstFormat = 0;

    while (ioctl(context_->fd, VIDIOC_ENUM_FMT, &fmtDesc) == 0) {
        if (firstFormat == 0) firstFormat = fmtDesc.pixelformat;
        if (fmtDesc.pixelformat == V4L2_PIX_FMT_MJPEG) hasMJPEG = true;
        if (fmtDesc.pixelformat == V4L2_PIX_FMT_YUYV) hasYUYV = true;
        fmtDesc.index++;
    }

    if (!firstFormat) {
        errorMessage = "No supported pixel formats found";
        cleanupSession();
        return false;
    }

    if (hasMJPEG) {
        context_->pixelFormat = V4L2_PIX_FMT_MJPEG;
    } else if (hasYUYV) {
        context_->pixelFormat = V4L2_PIX_FMT_YUYV;
    } else {
        context_->pixelFormat = firstFormat;
    }

    // --- Set format with preferred resolution ---
    struct v4l2_format fmt = {};
    fmt.type = V4L2_BUF_TYPE_VIDEO_CAPTURE;
    fmt.fmt.pix.width = 1280;
    fmt.fmt.pix.height = 720;
    fmt.fmt.pix.pixelformat = context_->pixelFormat;
    fmt.fmt.pix.field = V4L2_FIELD_ANY;

    if (ioctl(context_->fd, VIDIOC_S_FMT, &fmt) < 0) {
        // 1280x720 failed, try 640x480
        fmt.fmt.pix.width = 640;
        fmt.fmt.pix.height = 480;
        if (ioctl(context_->fd, VIDIOC_S_FMT, &fmt) < 0) {
            errorMessage = "Failed to set video format";
            cleanupSession();
            return false;
        }
    }

    context_->width = fmt.fmt.pix.width;
    context_->height = fmt.fmt.pix.height;
    context_->pixelFormat = fmt.fmt.pix.pixelformat;

    // --- Request mmap buffers ---
    struct v4l2_requestbuffers req = {};
    req.count = kBufferCount;
    req.type = V4L2_BUF_TYPE_VIDEO_CAPTURE;
    req.memory = V4L2_MEMORY_MMAP;
    if (ioctl(context_->fd, VIDIOC_REQBUFS, &req) < 0) {
        errorMessage = "VIDIOC_REQBUFS failed";
        cleanupSession();
        return false;
    }

    if (req.count < 2) {
        errorMessage = "Insufficient buffer memory";
        cleanupSession();
        return false;
    }

    context_->buffers.resize(req.count);
    context_->bufferLengths.resize(req.count);

    for (uint32_t i = 0; i < req.count; i++) {
        struct v4l2_buffer buf = {};
        buf.type = V4L2_BUF_TYPE_VIDEO_CAPTURE;
        buf.memory = V4L2_MEMORY_MMAP;
        buf.index = i;
        if (ioctl(context_->fd, VIDIOC_QUERYBUF, &buf) < 0) {
            errorMessage = "VIDIOC_QUERYBUF failed at index " + std::to_string(i);
            cleanupSession();
            return false;
        }

        context_->buffers[i] = mmap(nullptr, buf.length, PROT_READ | PROT_WRITE,
                                    MAP_SHARED, context_->fd, buf.m.offset);
        if (context_->buffers[i] == MAP_FAILED) {
            errorMessage = "mmap failed at index " + std::to_string(i);
            context_->buffers[i] = nullptr;
            cleanupSession();
            return false;
        }
        context_->bufferLengths[i] = buf.length;
    }

    // Initialize uv_async
    if (!context_->asyncInitialized) {
        uv_async_init(uv_default_loop(), &context_->asyncHandle, HandleAsync);
        context_->asyncHandle.data = context_.get();
        context_->asyncInitialized = true;
    }

    return true;
}

// ---------------------------------------------------------------------------
// cleanupSession
// ---------------------------------------------------------------------------
void AVFCamera::cleanupSession() {
    if (!context_) return;

    // Stop capture thread
    if (context_->threadRunning.load()) {
        context_->threadShouldStop.store(true);
        // Give the thread time to exit
        int waitCount = 0;
        while (context_->threadRunning.load() && waitCount < 50) {
            usleep(100000); // 100ms
            waitCount++;
        }
        if (context_->threadRunning.load()) {
            uv_thread_join(&context_->captureThread);
        }
        context_->threadShouldStop.store(false);
    }

    // Stop streaming
    if (context_->streaming && context_->fd >= 0) {
        int type = V4L2_BUF_TYPE_VIDEO_CAPTURE;
        ioctl(context_->fd, VIDIOC_STREAMOFF, &type);
    }

    // Unmap buffers
    for (size_t i = 0; i < context_->buffers.size(); i++) {
        if (context_->buffers[i]) {
            munmap(context_->buffers[i], context_->bufferLengths[i]);
            context_->buffers[i] = nullptr;
        }
    }
    context_->buffers.clear();
    context_->bufferLengths.clear();

    // Close device
    if (context_->fd >= 0) {
        close(context_->fd);
        context_->fd = -1;
    }

    context_->streaming = false;
    context_->hasLatestFrame = false;
    context_->width = 0;
    context_->height = 0;

    if (!context_->frameCallback.IsEmpty()) {
        context_->frameCallback.Reset();
    }

    std::lock_guard<std::mutex> lock(context_->frameMutex);
    while (!context_->frameQueue.empty()) {
        context_->frameQueue.pop();
    }
}

// ---------------------------------------------------------------------------
// Open
// ---------------------------------------------------------------------------
void AVFCamera::Open(const Nan::FunctionCallbackInfo<v8::Value>& info) {
    Nan::HandleScope scope;

    if (info.Length() < 1 || !info[0]->IsString()) {
        Nan::ThrowError("Device ID (string) is required");
        return;
    }

    AVFCamera* self = Nan::ObjectWrap::Unwrap<AVFCamera>(info.Holder());
    v8::String::Utf8Value deviceId(info.GetIsolate(), info[0]);
    std::string deviceIdStr(*deviceId ? *deviceId : "");

    std::string errorMessage;
    bool opened = self->openDevice(deviceIdStr, errorMessage);

    v8::Local<v8::Object> result = Nan::New<v8::Object>();
    Nan::Set(result, Nan::New("success").ToLocalChecked(), Nan::New(opened));
    if (opened) {
        Nan::Set(result, Nan::New("width").ToLocalChecked(),
                 Nan::New(self->context_->width));
        Nan::Set(result, Nan::New("height").ToLocalChecked(),
                 Nan::New(self->context_->height));
    } else {
        Nan::Set(result, Nan::New("error").ToLocalChecked(),
                 Nan::New(errorMessage.c_str()).ToLocalChecked());
    }

    info.GetReturnValue().Set(result);
}

// ---------------------------------------------------------------------------
// Close
// ---------------------------------------------------------------------------
void AVFCamera::Close(const Nan::FunctionCallbackInfo<v8::Value>& info) {
    Nan::HandleScope scope;
    AVFCamera* self = Nan::ObjectWrap::Unwrap<AVFCamera>(info.Holder());
    self->cleanupSession();
    info.GetReturnValue().Set(Nan::New(true));
}

// ---------------------------------------------------------------------------
// StartStream
// ---------------------------------------------------------------------------
void AVFCamera::StartStream(const Nan::FunctionCallbackInfo<v8::Value>& info) {
    Nan::HandleScope scope;

    if (info.Length() < 1 || !info[0]->IsFunction()) {
        Nan::ThrowError("Callback function required");
        return;
    }

    AVFCamera* self = Nan::ObjectWrap::Unwrap<AVFCamera>(info.Holder());

    if (!self->context_ || self->context_->fd < 0) {
        Nan::ThrowError("Camera not opened");
        return;
    }

    self->context_->frameCallback.Reset(info[0].As<v8::Function>());

    if (!self->context_->asyncInitialized) {
        uv_async_init(uv_default_loop(), &self->context_->asyncHandle, HandleAsync);
        self->context_->asyncHandle.data = self->context_.get();
        self->context_->asyncInitialized = true;
    }

    // Enqueue all buffers
    for (size_t i = 0; i < self->context_->buffers.size(); i++) {
        struct v4l2_buffer buf = {};
        buf.type = V4L2_BUF_TYPE_VIDEO_CAPTURE;
        buf.memory = V4L2_MEMORY_MMAP;
        buf.index = i;
        if (ioctl(self->context_->fd, VIDIOC_QBUF, &buf) < 0) {
            Nan::ThrowError("Failed to enqueue buffer");
            return;
        }
    }

    // Start streaming
    int type = V4L2_BUF_TYPE_VIDEO_CAPTURE;
    if (ioctl(self->context_->fd, VIDIOC_STREAMON, &type) < 0) {
        Nan::ThrowError("Failed to start streaming");
        return;
    }

    self->context_->streaming = true;

    // Start capture thread
    self->context_->threadShouldStop.store(false);
    self->context_->threadRunning.store(true);
    CaptureThreadArg* arg = new CaptureThreadArg();
    arg->ctx = self->context_.get();
    uv_thread_create(&self->context_->captureThread, CaptureThreadProc, arg);

    info.GetReturnValue().Set(Nan::New(true));
}

// ---------------------------------------------------------------------------
// StopStream
// ---------------------------------------------------------------------------
void AVFCamera::StopStream(const Nan::FunctionCallbackInfo<v8::Value>& info) {
    Nan::HandleScope scope;
    AVFCamera* self = Nan::ObjectWrap::Unwrap<AVFCamera>(info.Holder());

    // Stop capture thread
    if (self->context_ && self->context_->threadRunning.load()) {
        self->context_->threadShouldStop.store(true);
        int waitCount = 0;
        while (self->context_->threadRunning.load() && waitCount < 30) {
            usleep(100000);
            waitCount++;
        }
        if (self->context_->threadRunning.load()) {
            uv_thread_join(&self->context_->captureThread);
        }
        self->context_->threadShouldStop.store(false);
    }

    // Stop streaming
    if (self->context_ && self->context_->fd >= 0 && self->context_->streaming) {
        int type = V4L2_BUF_TYPE_VIDEO_CAPTURE;
        ioctl(self->context_->fd, VIDIOC_STREAMOFF, &type);
    }

    self->context_->streaming = false;

    if (self->context_ && !self->context_->frameCallback.IsEmpty()) {
        self->context_->frameCallback.Reset();
    }

    std::lock_guard<std::mutex> lock(self->context_->frameMutex);
    while (!self->context_->frameQueue.empty()) {
        self->context_->frameQueue.pop();
    }

    info.GetReturnValue().Set(Nan::New(true));
}

// ---------------------------------------------------------------------------
// CaptureStill
// ---------------------------------------------------------------------------
void AVFCamera::CaptureStill(const Nan::FunctionCallbackInfo<v8::Value>& info) {
    Nan::HandleScope scope;
    AVFCamera* self = Nan::ObjectWrap::Unwrap<AVFCamera>(info.Holder());

    if (!self->context_) {
        Nan::ThrowError("Camera not opened");
        return;
    }

    AVFFrame frame;
    {
        std::lock_guard<std::mutex> lock(self->context_->frameMutex);
        if (!self->context_->hasLatestFrame) {
            Nan::ThrowError("No frame available");
            return;
        }
        frame = self->context_->latestFrame;
    }

    v8::Local<v8::Object> result = Nan::New<v8::Object>();
    v8::Local<v8::Object> buffer = Nan::CopyBuffer(
        reinterpret_cast<char*>(frame.data.data()), frame.data.size()).ToLocalChecked();
    Nan::Set(result, Nan::New("data").ToLocalChecked(), buffer);
    Nan::Set(result, Nan::New("width").ToLocalChecked(), Nan::New(frame.width));
    Nan::Set(result, Nan::New("height").ToLocalChecked(), Nan::New(frame.height));
    Nan::Set(result, Nan::New("timestamp").ToLocalChecked(),
             Nan::New(static_cast<double>(frame.timestamp)));

    info.GetReturnValue().Set(result);
}

// ---------------------------------------------------------------------------
// convertYUYVtoRGB24 — software YUYV (YUY2) → RGB24 conversion
// YUYV packs 2 pixels in 4 bytes: Y0 U Y1 V
// ---------------------------------------------------------------------------
bool AVFCamera::convertYUYVtoRGB24(const uint8_t* yuyv, uint8_t* rgb,
                                    uint32_t width, uint32_t height) {
    for (uint32_t y = 0; y < height; y++) {
        for (uint32_t x = 0; x < width; x += 2) {
            size_t base = (static_cast<size_t>(y) * width + x) * 2;
            if (base + 3 >= static_cast<size_t>(width) * height * 2) break;

            int y0 = yuyv[base];
            int u  = yuyv[base + 1] - 128;
            int y1 = yuyv[base + 2];
            int v  = yuyv[base + 3] - 128;

            // Pixel 0
            int r0 = y0 + ((v * 359) >> 8);
            int g0 = y0 - ((u * 88) >> 8) - ((v * 183) >> 8);
            int b0 = y0 + ((u * 454) >> 8);

            // Pixel 1
            int r1 = y1 + ((v * 359) >> 8);
            int g1 = y1 - ((u * 88) >> 8) - ((v * 183) >> 8);
            int b1 = y1 + ((u * 454) >> 8);

            auto clamp = [](int v) -> uint8_t {
                return static_cast<uint8_t>(v < 0 ? 0 : (v > 255 ? 255 : v));
            };

            size_t rgbBase0 = (static_cast<size_t>(y) * width + x) * 3;
            size_t rgbBase1 = rgbBase0 + 3;

            rgb[rgbBase0]     = clamp(r0);
            rgb[rgbBase0 + 1] = clamp(g0);
            rgb[rgbBase0 + 2] = clamp(b0);

            if (x + 1 < width) {
                rgb[rgbBase1]     = clamp(r1);
                rgb[rgbBase1 + 1] = clamp(g1);
                rgb[rgbBase1 + 2] = clamp(b1);
            }
        }
    }
    return true;
}

// ---------------------------------------------------------------------------
// convertMJPEGtoRGB24 — decode MJPEG frame to RGB24 using libjpeg
// ---------------------------------------------------------------------------
bool AVFCamera::convertMJPEGtoRGB24(const uint8_t* jpeg, size_t jpegSize,
                                     uint8_t* rgb, uint32_t width, uint32_t height) {
    struct jpeg_decompress_struct cinfo;
    struct jpeg_error_mgr jerr;

    cinfo.err = jpeg_std_error(&jerr);
    jpeg_create_decompress(&cinfo);
    jpeg_mem_src(&cinfo, jpeg, jpegSize);

    if (jpeg_read_header(&cinfo, TRUE) != JPEG_HEADER_OK) {
        jpeg_destroy_decompress(&cinfo);
        return false;
    }

    cinfo.out_color_space = JCS_RGB;
    jpeg_start_decompress(&cinfo);

    uint32_t rowStride = cinfo.output_width * cinfo.output_components;
    JSAMPROW rowBuffer = new JSAMPLE[rowStride];

    while (cinfo.output_scanline < cinfo.output_height) {
        uint32_t row = cinfo.output_scanline;
        jpeg_read_scanlines(&cinfo, &rowBuffer, 1);
        if (row < height) {
            size_t copyLen = std::min(static_cast<size_t>(rowStride),
                                      static_cast<size_t>(width) * 3);
            memcpy(rgb + (static_cast<size_t>(row) * width * 3), rowBuffer, copyLen);
        }
    }

    delete[] rowBuffer;
    jpeg_finish_decompress(&cinfo);
    jpeg_destroy_decompress(&cinfo);
    return true;
}

// ---------------------------------------------------------------------------
// enqueueFrame — called from capture thread
// Converts raw frame data (YUYV or MJPEG) to RGB24, then enqueues
// ---------------------------------------------------------------------------
void AVFCamera::enqueueFrame(const uint8_t* pixelData, size_t byteCount,
                              uint32_t width, uint32_t height) {
    if (!context_ || !pixelData || byteCount == 0) return;

    AVFFrame frame;
    frame.width = width;
    frame.height = height;
    frame.timestamp = GetTimestampMs();

    size_t rgbSize = static_cast<size_t>(width) * static_cast<size_t>(height) * 3;
    frame.data.resize(rgbSize);

    bool converted = false;

    if (context_->pixelFormat == V4L2_PIX_FMT_MJPEG) {
        converted = convertMJPEGtoRGB24(pixelData, byteCount,
                                        frame.data.data(), width, height);
    } else if (context_->pixelFormat == V4L2_PIX_FMT_YUYV) {
        converted = convertYUYVtoRGB24(pixelData, frame.data.data(), width, height);
    }

    if (!converted) {
        // If conversion fails, fill with black
        memset(frame.data.data(), 0, rgbSize);
    }

    {
        std::lock_guard<std::mutex> lock(context_->frameMutex);
        if (context_->frameQueue.size() >= kMaxFrameQueueSize) {
            context_->frameQueue.pop();
        }
        context_->frameQueue.push(frame);
        context_->latestFrame = frame;
        context_->hasLatestFrame = true;
    }

    if (context_->asyncInitialized) {
        uv_async_send(&context_->asyncHandle);
    }
}

// ---------------------------------------------------------------------------
// HandleAsync — dispatches frames to JS callback on the libuv main thread
// ---------------------------------------------------------------------------
void AVFCamera::HandleAsync(uv_async_t* handle) {
    AVFCaptureContext* ctx = static_cast<AVFCaptureContext*>(handle->data);
    if (!ctx || ctx->frameCallback.IsEmpty()) return;

    Nan::HandleScope scope;

    std::queue<AVFFrame> localQueue;
    {
        std::lock_guard<std::mutex> lock(ctx->frameMutex);
        std::swap(localQueue, ctx->frameQueue);
    }

    while (!localQueue.empty()) {
        AVFFrame frame = localQueue.front();
        localQueue.pop();

        v8::Local<v8::Object> result = Nan::New<v8::Object>();
        v8::Local<v8::Object> buffer = Nan::CopyBuffer(
            reinterpret_cast<char*>(frame.data.data()), frame.data.size()).ToLocalChecked();
        Nan::Set(result, Nan::New("data").ToLocalChecked(), buffer);
        Nan::Set(result, Nan::New("width").ToLocalChecked(), Nan::New(frame.width));
        Nan::Set(result, Nan::New("height").ToLocalChecked(), Nan::New(frame.height));
        Nan::Set(result, Nan::New("timestamp").ToLocalChecked(),
                 Nan::New(static_cast<double>(frame.timestamp)));

        v8::Local<v8::Function> callback = Nan::New(ctx->frameCallback);
        v8::Local<v8::Value> argv[1] = { result };
        Nan::Call(callback, Nan::GetCurrentContext()->Global(), 1, argv);
    }
}
