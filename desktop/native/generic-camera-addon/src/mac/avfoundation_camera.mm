// native/generic-camera-addon/src/mac/avfoundation_camera.mm

#include "avfoundation_camera.h"

#import <CoreVideo/CoreVideo.h>
#import <Foundation/Foundation.h>

namespace {
const size_t kMaxFrameQueueSize = 5;

uint64_t TimestampFromCMTime(CMTime time) {
    if (CMTIME_IS_NUMERIC(time) && time.timescale != 0) {
        double seconds = CMTimeGetSeconds(time);
        if (seconds >= 0) {
            return static_cast<uint64_t>(seconds * 1000.0);
        }
    }
    CFAbsoluteTime now = CFAbsoluteTimeGetCurrent();
    return static_cast<uint64_t>(now * 1000.0);
}
}

// Implementation of FrameCaptureDelegate
@interface FrameCaptureDelegate : NSObject<AVCaptureVideoDataOutputSampleBufferDelegate>
@property(nonatomic, assign) AVFCaptureContext *context;
@end

@implementation FrameCaptureDelegate
- (void)captureOutput:(AVCaptureOutput *)output didOutputSampleBuffer:(CMSampleBufferRef)sampleBuffer fromConnection:(AVCaptureConnection *)connection {
    if (!self.context || !self.context->owner || !self.context->streaming) {
        return;
    }

    CVImageBufferRef imageBuffer = CMSampleBufferGetImageBuffer(sampleBuffer);
    if (!imageBuffer) {
        return;
    }

    self.context->owner->enqueueFrame(imageBuffer, CMSampleBufferGetPresentationTimeStamp(sampleBuffer));
}
@end

Nan::Persistent<v8::Function> AVFCamera::constructor;

AVFCamera::AVFCamera() {
    context_ = std::make_unique<AVFCaptureContext>();
    context_->owner = this;
}

AVFCamera::~AVFCamera() {
    cleanupSession();

    if (context_ && context_->asyncInitialized) {
        uv_close(reinterpret_cast<uv_handle_t*>(&context_->asyncHandle), nullptr);
        context_->asyncInitialized = false;
    }
}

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
    Nan::SetPrototypeMethod(tpl, "getExposure", GetExposure);
    Nan::SetPrototypeMethod(tpl, "setExposure", SetExposure);
    Nan::SetPrototypeMethod(tpl, "getGain", GetGain);
    Nan::SetPrototypeMethod(tpl, "setGain", SetGain);
    Nan::SetPrototypeMethod(tpl, "getWhiteBalance", GetWhiteBalance);
    Nan::SetPrototypeMethod(tpl, "setWhiteBalance", SetWhiteBalance);

    constructor.Reset(Nan::GetFunction(tpl).ToLocalChecked());
    Nan::Set(exports, Nan::New("AVFCamera").ToLocalChecked(), Nan::GetFunction(tpl).ToLocalChecked());
}

void AVFCamera::New(const Nan::FunctionCallbackInfo<v8::Value>& info) {
    if (info.IsConstructCall()) {
        AVFCamera* obj = new AVFCamera();
        obj->Wrap(info.This());
        info.GetReturnValue().Set(info.This());
    } else {
        const int argc = 1;
        v8::Local<v8::Value> argv[argc] = {info[0]};
        v8::Local<v8::Function> cons = Nan::New<v8::Function>(constructor);
        info.GetReturnValue().Set(Nan::NewInstance(cons, argc, argv).ToLocalChecked());
    }
}

bool AVFCamera::ensurePermission(std::string& errorMessage) {
    if (@available(macOS 10.14, *)) {
        __block BOOL granted = YES;
        AVAuthorizationStatus status = [AVCaptureDevice authorizationStatusForMediaType:AVMediaTypeVideo];

        if (status == AVAuthorizationStatusNotDetermined) {
            dispatch_semaphore_t semaphore = dispatch_semaphore_create(0);
            [AVCaptureDevice requestAccessForMediaType:AVMediaTypeVideo completionHandler:^(BOOL accessGranted) {
                granted = accessGranted;
                dispatch_semaphore_signal(semaphore);
            }];
            dispatch_semaphore_wait(semaphore, DISPATCH_TIME_FOREVER);
        } else if (status == AVAuthorizationStatusDenied || status == AVAuthorizationStatusRestricted) {
            granted = NO;
        }

        if (!granted) {
            errorMessage = "Camera permission denied";
            return false;
        }
    }

    return true;
}

bool AVFCamera::openDevice(const std::string& deviceId, std::string& errorMessage) {
    cleanupSession();

    if (!context_) {
        errorMessage = "Internal context missing";
        return false;
    }

    if (!ensurePermission(errorMessage)) {
        return false;
    }

    NSString *targetId = [NSString stringWithUTF8String:deviceId.c_str()];
    AVCaptureDevice *matchingDevice = nil;

    @autoreleasepool {
        NSArray<AVCaptureDevice *> *devices = [AVCaptureDevice devicesWithMediaType:AVMediaTypeVideo];
        for (AVCaptureDevice *device in devices) {
            if ([device.uniqueID isEqualToString:targetId]) {
                matchingDevice = device;
                break;
            }
        }
    }

    if (!matchingDevice) {
        errorMessage = "Camera not found";
        return false;
    }

    NSError *inputError = nil;
    AVCaptureDeviceInput *input = [AVCaptureDeviceInput deviceInputWithDevice:matchingDevice error:&inputError];
    if (inputError) {
        errorMessage = [[inputError localizedDescription] UTF8String];
        return false;
    }

    AVCaptureSession *session = [[AVCaptureSession alloc] init];
    if ([session canSetSessionPreset:AVCaptureSessionPreset1280x720]) {
        session.sessionPreset = AVCaptureSessionPreset1280x720;
        context_->width = 1280;
        context_->height = 720;
    } else {
        session.sessionPreset = AVCaptureSessionPreset640x480;
        context_->width = 640;
        context_->height = 480;
    }

    AVCaptureVideoDataOutput *output = [[AVCaptureVideoDataOutput alloc] init];
    NSDictionary *settings = @{ (id)kCVPixelBufferPixelFormatTypeKey : @(kCVPixelFormatType_32BGRA) };
    output.videoSettings = settings;
    output.alwaysDiscardsLateVideoFrames = YES;

    dispatch_queue_t captureQueue = dispatch_queue_create("com.deepsoilai.genericcamera.capture", DISPATCH_QUEUE_SERIAL);
    FrameCaptureDelegate *delegate = [[FrameCaptureDelegate alloc] init];
    delegate.context = context_.get();

    [output setSampleBufferDelegate:delegate queue:captureQueue];

    if (![session canAddInput:input] || ![session canAddOutput:output]) {
        errorMessage = "Failed to configure session";
        return false;
    }

    [session addInput:input];
    [session addOutput:output];

    context_->device = matchingDevice;
    context_->session = session;
    context_->input = input;
    context_->output = output;
    context_->delegate = delegate;
    context_->captureQueue = captureQueue;

    if (!context_->asyncInitialized) {
        uv_async_init(uv_default_loop(), &context_->asyncHandle, HandleAsync);
        context_->asyncHandle.data = context_.get();
        context_->asyncInitialized = true;
    }

    return true;
}

void AVFCamera::cleanupSession() {
    if (!context_) {
        return;
    }

    if (context_->session) {
        if ([context_->session isRunning]) {
            [context_->session stopRunning];
        }
        context_->session = nil;
    }

    context_->device = nil;
    context_->input = nil;
    context_->output = nil;
    context_->delegate = nil;
    context_->captureQueue = nil;
    context_->streaming = false;
    context_->hasLatestFrame = false;

    if (!context_->frameCallback.IsEmpty()) {
        context_->frameCallback.Reset();
    }

    std::lock_guard<std::mutex> lock(context_->frameMutex);
    while (!context_->frameQueue.empty()) {
        context_->frameQueue.pop();
    }
}

void AVFCamera::Detect(const Nan::FunctionCallbackInfo<v8::Value>& info) {
    Nan::HandleScope scope;

    v8::Local<v8::Array> devicesArray = Nan::New<v8::Array>();

    @autoreleasepool {
        NSArray<AVCaptureDevice *> *devices = [AVCaptureDevice devicesWithMediaType:AVMediaTypeVideo];
        for (NSUInteger i = 0; i < [devices count]; i++) {
            AVCaptureDevice *device = [devices objectAtIndex:i];
            v8::Local<v8::Object> deviceObj = Nan::New<v8::Object>();
            Nan::Set(deviceObj, Nan::New("name").ToLocalChecked(), Nan::New([device.localizedName UTF8String]).ToLocalChecked());
            Nan::Set(deviceObj, Nan::New("id").ToLocalChecked(), Nan::New([device.uniqueID UTF8String]).ToLocalChecked());
            if (@available(macOS 10.13, *)) {
                Nan::Set(deviceObj, Nan::New("manufacturer").ToLocalChecked(), Nan::New([device.manufacturer UTF8String]).ToLocalChecked());
            }
            Nan::Set(devicesArray, (uint32_t)i, deviceObj);
        }
    }

    info.GetReturnValue().Set(devicesArray);
}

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
        Nan::Set(result, Nan::New("width").ToLocalChecked(), Nan::New(self->context_->width));
        Nan::Set(result, Nan::New("height").ToLocalChecked(), Nan::New(self->context_->height));
    } else {
        Nan::Set(result, Nan::New("error").ToLocalChecked(), Nan::New(errorMessage.c_str()).ToLocalChecked());
    }

    info.GetReturnValue().Set(result);
}

void AVFCamera::Close(const Nan::FunctionCallbackInfo<v8::Value>& info) {
    Nan::HandleScope scope;
    AVFCamera* self = Nan::ObjectWrap::Unwrap<AVFCamera>(info.Holder());
    self->cleanupSession();
    info.GetReturnValue().Set(Nan::New(true));
}

void AVFCamera::StartStream(const Nan::FunctionCallbackInfo<v8::Value>& info) {
    Nan::HandleScope scope;

    if (info.Length() < 1 || !info[0]->IsFunction()) {
        Nan::ThrowError("Callback function required");
        return;
    }

    AVFCamera* self = Nan::ObjectWrap::Unwrap<AVFCamera>(info.Holder());

    if (!self->context_ || !self->context_->session) {
        Nan::ThrowError("Camera not opened");
        return;
    }

    self->context_->frameCallback.Reset(info[0].As<v8::Function>());
    self->context_->streaming = true;

    if (!self->context_->asyncInitialized) {
        uv_async_init(uv_default_loop(), &self->context_->asyncHandle, HandleAsync);
        self->context_->asyncHandle.data = self->context_.get();
        self->context_->asyncInitialized = true;
    }

    if (![self->context_->session isRunning]) {
        [self->context_->session startRunning];
    }

    info.GetReturnValue().Set(Nan::New(true));
}

void AVFCamera::StopStream(const Nan::FunctionCallbackInfo<v8::Value>& info) {
    Nan::HandleScope scope;
    AVFCamera* self = Nan::ObjectWrap::Unwrap<AVFCamera>(info.Holder());

    if (self->context_ && self->context_->session && [self->context_->session isRunning]) {
        [self->context_->session stopRunning];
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
    v8::Local<v8::Object> buffer = Nan::CopyBuffer(reinterpret_cast<char*>(frame.data.data()), frame.data.size()).ToLocalChecked();
    Nan::Set(result, Nan::New("data").ToLocalChecked(), buffer);
    Nan::Set(result, Nan::New("width").ToLocalChecked(), Nan::New(frame.width));
    Nan::Set(result, Nan::New("height").ToLocalChecked(), Nan::New(frame.height));
    Nan::Set(result, Nan::New("timestamp").ToLocalChecked(), Nan::New(static_cast<double>(frame.timestamp)));

    info.GetReturnValue().Set(result);
}

void AVFCamera::GetExposure(const Nan::FunctionCallbackInfo<v8::Value>& info) {
    Nan::HandleScope scope;
    AVFCamera* self = Nan::ObjectWrap::Unwrap<AVFCamera>(info.Holder());
    if (!self->context_ || !self->context_->device) {
        info.GetReturnValue().Set(Nan::New(-1));
        return;
    }
    @autoreleasepool {
        if ([self->context_->device respondsToSelector:@selector(exposureDuration)]) {
            CMTime duration = self->context_->device.exposureDuration;
            double exposureUs = CMTimeGetSeconds(duration) * 1000000.0;
            info.GetReturnValue().Set(Nan::New(exposureUs));
        } else {
            info.GetReturnValue().Set(Nan::New(-1));
        }
    }
}

void AVFCamera::SetExposure(const Nan::FunctionCallbackInfo<v8::Value>& info) {
    Nan::HandleScope scope;
    AVFCamera* self = Nan::ObjectWrap::Unwrap<AVFCamera>(info.Holder());
    if (!self->context_ || !self->context_->device) {
        Nan::ThrowError("Camera not opened");
        return;
    }
    if (info.Length() < 1 || !info[0]->IsNumber()) {
        Nan::ThrowError("Exposure value (number) required");
        return;
    }
    double exposureUs = Nan::To<double>(info[0]).FromMaybe(0);
    @autoreleasepool {
        if ([self->context_->device lockForConfiguration:nil]) {
            CMTime duration = CMTimeMakeWithSeconds(exposureUs / 1000000.0, 1000000);
            [self->context_->device setExposureModeCustomWithDuration:duration ISO:AVCaptureISOCurrent completionHandler:nil];
            [self->context_->device unlockForConfiguration];
            info.GetReturnValue().Set(Nan::New(true));
        } else {
            info.GetReturnValue().Set(Nan::New(false));
        }
    }
}

void AVFCamera::GetGain(const Nan::FunctionCallbackInfo<v8::Value>& info) {
    Nan::HandleScope scope;
    AVFCamera* self = Nan::ObjectWrap::Unwrap<AVFCamera>(info.Holder());
    if (!self->context_ || !self->context_->device) {
        info.GetReturnValue().Set(Nan::New(-1));
        return;
    }
    @autoreleasepool {
        float iso = self->context_->device.ISO;
        info.GetReturnValue().Set(Nan::New(iso));
    }
}

void AVFCamera::SetGain(const Nan::FunctionCallbackInfo<v8::Value>& info) {
    Nan::HandleScope scope;
    AVFCamera* self = Nan::ObjectWrap::Unwrap<AVFCamera>(info.Holder());
    if (!self->context_ || !self->context_->device) {
        Nan::ThrowError("Camera not opened");
        return;
    }
    if (info.Length() < 1 || !info[0]->IsNumber()) {
        Nan::ThrowError("Gain value (number) required");
        return;
    }
    float iso = static_cast<float>(Nan::To<double>(info[0]).FromMaybe(100));
    @autoreleasepool {
        NSError* err = nil;
        if ([self->context_->device lockForConfiguration:&err]) {
            CMTime duration = self->context_->device.exposureDuration;
            [self->context_->device setExposureModeCustomWithDuration:duration ISO:iso completionHandler:nil];
            [self->context_->device unlockForConfiguration];
            info.GetReturnValue().Set(Nan::New(true));
        } else {
            info.GetReturnValue().Set(Nan::New(false));
        }
    }
}

void AVFCamera::GetWhiteBalance(const Nan::FunctionCallbackInfo<v8::Value>& info) {
    Nan::HandleScope scope;
    AVFCamera* self = Nan::ObjectWrap::Unwrap<AVFCamera>(info.Holder());
    if (!self->context_ || !self->context_->device) {
        info.GetReturnValue().Set(Nan::New(-1));
        return;
    }
    @autoreleasepool {
        AVCaptureWhiteBalanceGains gains = self->context_->device.deviceWhiteBalanceGains;
        float avg = (gains.redGain + gains.greenGain + gains.blueGain) / 3.0f;
        info.GetReturnValue().Set(Nan::New(avg));
    }
}

void AVFCamera::SetWhiteBalance(const Nan::FunctionCallbackInfo<v8::Value>& info) {
    Nan::HandleScope scope;
    AVFCamera* self = Nan::ObjectWrap::Unwrap<AVFCamera>(info.Holder());
    if (!self->context_ || !self->context_->device) {
        Nan::ThrowError("Camera not opened");
        return;
    }
    if (info.Length() < 1 || !info[0]->IsNumber()) {
        Nan::ThrowError("White balance value (number) required");
        return;
    }
    float value = static_cast<float>(Nan::To<double>(info[0]).FromMaybe(1.0));
    @autoreleasepool {
        NSError* err = nil;
        if ([self->context_->device lockForConfiguration:&err]) {
            AVCaptureWhiteBalanceGains gains = AVCaptureWhiteBalanceGainsMake(value, value, value);
            [self->context_->device setWhiteBalanceModeLockedWithDeviceWhiteBalanceGains:gains completionHandler:nil];
            [self->context_->device unlockForConfiguration];
            info.GetReturnValue().Set(Nan::New(true));
        } else {
            info.GetReturnValue().Set(Nan::New(false));
        }
    }
}


void AVFCamera::enqueueFrame(CVPixelBufferRef pixelBuffer, CMTime timestamp) {
    if (!context_) {
        return;
    }

    CVPixelBufferLockBaseAddress(pixelBuffer, kCVPixelBufferLock_ReadOnly);
    uint32_t width = static_cast<uint32_t>(CVPixelBufferGetWidth(pixelBuffer));
    uint32_t height = static_cast<uint32_t>(CVPixelBufferGetHeight(pixelBuffer));
    size_t bytesPerRow = CVPixelBufferGetBytesPerRow(pixelBuffer);
    uint8_t *baseAddress = static_cast<uint8_t*>(CVPixelBufferGetBaseAddress(pixelBuffer));

    AVFFrame frame;
    frame.width = width;
    frame.height = height;
    frame.timestamp = TimestampFromCMTime(timestamp);
    frame.data.resize(static_cast<size_t>(width) * static_cast<size_t>(height) * 3);

    uint8_t *dst = frame.data.data();
    for (uint32_t y = 0; y < height; ++y) {
        uint8_t *row = baseAddress + (y * bytesPerRow);
        for (uint32_t x = 0; x < width; ++x) {
            uint8_t b = row[x * 4 + 0];
            uint8_t g = row[x * 4 + 1];
            uint8_t r = row[x * 4 + 2];
            size_t idx = (static_cast<size_t>(y) * width + x) * 3;
            dst[idx] = r;
            dst[idx + 1] = g;
            dst[idx + 2] = b;
        }
    }

    CVPixelBufferUnlockBaseAddress(pixelBuffer, kCVPixelBufferLock_ReadOnly);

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

void AVFCamera::HandleAsync(uv_async_t* handle) {
    AVFCaptureContext *ctx = static_cast<AVFCaptureContext*>(handle->data);
    if (!ctx || ctx->frameCallback.IsEmpty()) {
        return;
    }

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
        v8::Local<v8::Object> buffer = Nan::CopyBuffer(reinterpret_cast<char*>(frame.data.data()), frame.data.size()).ToLocalChecked();
        Nan::Set(result, Nan::New("data").ToLocalChecked(), buffer);
        Nan::Set(result, Nan::New("width").ToLocalChecked(), Nan::New(frame.width));
        Nan::Set(result, Nan::New("height").ToLocalChecked(), Nan::New(frame.height));
        Nan::Set(result, Nan::New("timestamp").ToLocalChecked(), Nan::New(static_cast<double>(frame.timestamp)));

        v8::Local<v8::Function> callback = Nan::New(ctx->frameCallback);
        v8::Local<v8::Value> argv[1] = { result };
        Nan::Call(callback, Nan::GetCurrentContext()->Global(), 1, argv);
    }
}
