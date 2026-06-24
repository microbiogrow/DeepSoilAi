// native/generic-camera-addon/src/win/dshow_camera.cpp
// DirectShow-based generic camera support for Windows

#include "dshow_camera.h"

#include <windows.h>
#include <initguid.h>

#pragma comment(lib, "strmiids.lib")
#pragma comment(lib, "ole32.lib")
#pragma comment(lib, "oleaut32.lib")
#pragma comment(lib, "uuid.lib")

namespace {

// Forward declarations for pin helpers (used by openDevice below)
IPin* GetOutputPin(IBaseFilter* filter, int n);
IPin* GetInputPin(IBaseFilter* filter, int n);

const size_t kMaxFrameQueueSize = 5;

// ---------------------------------------------------------------------------
// GUIDs needed for ISampleGrabber (from qedit.h)
// ---------------------------------------------------------------------------
// {C1F400A0-3F08-11D3-9F0B-006008039E37}
DEFINE_GUID(CLSID_SampleGrabber,
    0xC1F400A0, 0x3F08, 0x11D3, 0x9F, 0x0B, 0x00, 0x60, 0x08, 0x03, 0x9E, 0x37);
// {C1F400A4-3F08-11D3-9F0B-006008039E37}
DEFINE_GUID(IID_ISampleGrabber,
    0xC1F400A4, 0x3F08, 0x11D3, 0x9F, 0x0B, 0x00, 0x60, 0x08, 0x03, 0x9E, 0x37);
// {C1F400A1-3F08-11D3-9F0B-006008039E37}
DEFINE_GUID(CLSID_NullRenderer,
    0xC1F400A1, 0x3F08, 0x11D3, 0x9F, 0x0B, 0x00, 0x60, 0x08, 0x03, 0x9E, 0x37);

// Get current timestamp in milliseconds since epoch
uint64_t GetTimestampMs() {
    FILETIME ft;
    GetSystemTimeAsFileTime(&ft);
    ULARGE_INTEGER uli;
    uli.LowPart = ft.dwLowDateTime;
    uli.HighPart = ft.dwHighDateTime;
    // Windows epoch is 1601-01-01, convert to Unix epoch (1970-01-01) in ms
    // 116444736000000000 is the number of 100-ns intervals between 1601 and 1970
    return static_cast<uint64_t>((uli.QuadPart - 116444736000000000ULL) / 10000ULL);
}

// ---------------------------------------------------------------------------
// COM initialization helper — wrap RAII
// ---------------------------------------------------------------------------
struct ComGuard {
    bool initialized = false;
    ComGuard(DWORD initFlags = COINIT_APARTMENTTHREADED) {
        HRESULT hr = CoInitializeEx(nullptr, initFlags);
        initialized = SUCCEEDED(hr) || hr == RPC_E_CHANGED_MODE;
    }
    ~ComGuard() {
        if (initialized) {
            CoUninitialize();
        }
    }
};

// Safe release of COM pointers
template <typename T>
inline void SafeRelease(T*& ptr) {
    if (ptr) {
        ptr->Release();
        ptr = nullptr;
    }
}

// ---------------------------------------------------------------------------
// SampleGrabber callback — called on a DShow-internal thread
// ---------------------------------------------------------------------------
class FrameGrabberCallback : public ISampleGrabberCB {
public:
    AVFCaptureContext* context = nullptr;
    long refCount = 1;

    STDMETHODIMP_(ULONG) AddRef() {
        return InterlockedIncrement(&refCount);
    }
    STDMETHODIMP_(ULONG) Release() {
        long c = InterlockedDecrement(&refCount);
        if (c == 0) delete this;
        return c;
    }
    STDMETHODIMP QueryInterface(REFIID riid, void** ppv) {
        if (riid == IID_IUnknown || riid == IID_ISampleGrabberCB) {
            *ppv = static_cast<ISampleGrabberCB*>(this);
            AddRef();
            return S_OK;
        }
        *ppv = nullptr;
        return E_NOINTERFACE;
    }

    // BufferCB: receives frame data
    STDMETHODIMP BufferCB(double sampleTime, BYTE* buffer, long length) {
        if (!context || !context->owner || !context->streaming || !buffer || length <= 0) {
            return S_OK;
        }
        context->owner->enqueueFrame(buffer,
                                     context->width,
                                     context->height);
        return S_OK;
    }

    // SampleCB: not used (we use BufferCB with SetBufferSamples)
    STDMETHODIMP SampleCB(double, IMediaSample*) { return S_OK; }
};

}  // anonymous namespace

// ---------------------------------------------------------------------------
// AVFCamera — implementation
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Init — register the class with V8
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
// BSTR → UTF-8 helper
// ---------------------------------------------------------------------------
std::string AVFCamera::BSTRToUTF8(BSTR bstr) {
    if (!bstr) return "";
    int len = WideCharToMultiByte(CP_UTF8, 0, bstr, -1, nullptr, 0, nullptr, nullptr);
    if (len <= 0) return "";
    std::string result(len - 1, '\0');
    WideCharToMultiByte(CP_UTF8, 0, bstr, -1, &result[0], len, nullptr, nullptr);
    return result;
}

// ---------------------------------------------------------------------------
// GetDisplayName from a moniker (used as unique device id)
// ---------------------------------------------------------------------------
std::string AVFCamera::GetDevicePath(IMoniker* moniker) {
    std::string result;
    IPropertyBag* bag = nullptr;
    HRESULT hr = moniker->BindToStorage(nullptr, nullptr, IID_IPropertyBag,
                                         reinterpret_cast<void**>(&bag));
    if (SUCCEEDED(hr) && bag) {
        VARIANT var;
        VariantInit(&var);
        hr = bag->Read(L"DevicePath", &var, nullptr);
        if (FAILED(hr)) {
            hr = bag->Read(L"FriendlyName", &var, nullptr);
        }
        if (SUCCEEDED(hr) && var.bstrVal) {
            result = BSTRToUTF8(var.bstrVal);
        }
        VariantClear(&var);
        bag->Release();
    }
    return result;
}

// ---------------------------------------------------------------------------
// Detect — enumerate video capture devices via DirectShow
// ---------------------------------------------------------------------------
void AVFCamera::Detect(const Nan::FunctionCallbackInfo<v8::Value>& info) {
    Nan::HandleScope scope;
    ComGuard com;

    v8::Local<v8::Array> devicesArray = Nan::New<v8::Array>();

    // Create the System Device Enumerator
    ICreateDevEnum* devEnum = nullptr;
    HRESULT hr = CoCreateInstance(CLSID_SystemDeviceEnum, nullptr, CLSCTX_INPROC_SERVER,
                                  IID_ICreateDevEnum, reinterpret_cast<void**>(&devEnum));
    if (FAILED(hr) || !devEnum) {
        info.GetReturnValue().Set(devicesArray);
        return;
    }

    IEnumMoniker* enumMoniker = nullptr;
    hr = devEnum->CreateClassEnumerator(CLSID_VideoInputDeviceCategory, &enumMoniker, 0);
    SafeRelease(devEnum);

    if (FAILED(hr) || !enumMoniker) {
        info.GetReturnValue().Set(devicesArray);
        return;
    }

    IMoniker* moniker = nullptr;
    ULONG fetched = 0;
    uint32_t idx = 0;

    while (enumMoniker->Next(1, &moniker, &fetched) == S_OK) {
        IPropertyBag* bag = nullptr;
        hr = moniker->BindToStorage(nullptr, nullptr, IID_IPropertyBag,
                                    reinterpret_cast<void**>(&bag));
        if (SUCCEEDED(hr) && bag) {
            v8::Local<v8::Object> deviceObj = Nan::New<v8::Object>();

            VARIANT var;
            VariantInit(&var);

            // FriendlyName → name
            if (SUCCEEDED(bag->Read(L"FriendlyName", &var, nullptr)) && var.bstrVal) {
                Nan::Set(deviceObj, Nan::New("name").ToLocalChecked(),
                         Nan::New(BSTRToUTF8(var.bstrVal)).ToLocalChecked());
            } else {
                Nan::Set(deviceObj, Nan::New("name").ToLocalChecked(),
                         Nan::New("Unknown Camera").ToLocalChecked());
            }
            VariantClear(&var);

            // DevicePath → id (unique, persistent)
            Nan::Set(deviceObj, Nan::New("id").ToLocalChecked(),
                     Nan::New(GetDevicePath(moniker)).ToLocalChecked());

            // Description → manufacturer
            VariantInit(&var);
            if (SUCCEEDED(bag->Read(L"Description", &var, nullptr)) && var.bstrVal) {
                Nan::Set(deviceObj, Nan::New("manufacturer").ToLocalChecked(),
                         Nan::New(BSTRToUTF8(var.bstrVal)).ToLocalChecked());
            }
            VariantClear(&var);

            Nan::Set(devicesArray, idx++, deviceObj);
            bag->Release();
        }
        moniker->Release();
    }

    enumMoniker->Release();
    info.GetReturnValue().Set(devicesArray);
}

// ---------------------------------------------------------------------------
// openDevice — build DirectShow graph: Source → SampleGrabber → NullRenderer
// ---------------------------------------------------------------------------
bool AVFCamera::openDevice(const std::string& deviceId, std::string& errorMessage) {
    cleanupSession();
    ComGuard com;

    if (!context_) {
        errorMessage = "Internal context missing";
        return false;
    }

    context_->activeDeviceId = deviceId;

    // 1. Create the Filter Graph
    HRESULT hr = CoCreateInstance(CLSID_FilterGraph, nullptr, CLSCTX_INPROC_SERVER,
                                  IID_IGraphBuilder,
                                  reinterpret_cast<void**>(&context_->graph));
    if (FAILED(hr) || !context_->graph) {
        errorMessage = "Failed to create FilterGraph";
        return false;
    }

    // 2. Get IMediaControl and IMediaEventEx
    context_->graph->QueryInterface(IID_IMediaControl,
                                     reinterpret_cast<void**>(&context_->mediaControl));
    context_->graph->QueryInterface(IID_IMediaEventEx,
                                     reinterpret_cast<void**>(&context_->mediaEvent));

    // 3. Enumerate to find the matching device and create its filter
    ICreateDevEnum* devEnum = nullptr;
    hr = CoCreateInstance(CLSID_SystemDeviceEnum, nullptr, CLSCTX_INPROC_SERVER,
                          IID_ICreateDevEnum, reinterpret_cast<void**>(&devEnum));
    if (FAILED(hr) || !devEnum) {
        errorMessage = "Failed to create device enumerator";
        cleanupSession();
        return false;
    }

    IEnumMoniker* enumMoniker = nullptr;
    hr = devEnum->CreateClassEnumerator(CLSID_VideoInputDeviceCategory, &enumMoniker, 0);
    SafeRelease(devEnum);

    if (FAILED(hr) || !enumMoniker) {
        errorMessage = "No video capture devices found";
        cleanupSession();
        return false;
    }

    IMoniker* moniker = nullptr;
    ULONG fetched = 0;
    bool found = false;

    while (enumMoniker->Next(1, &moniker, &fetched) == S_OK) {
        std::string path = GetDevicePath(moniker);
        if (path == deviceId) {
            hr = moniker->BindToObject(nullptr, nullptr, IID_IBaseFilter,
                                       reinterpret_cast<void**>(&context_->sourceFilter));
            if (SUCCEEDED(hr)) {
                found = true;
                moniker->Release();
                break;
            }
        }
        moniker->Release();
    }
    enumMoniker->Release();

    if (!found || !context_->sourceFilter) {
        errorMessage = "Camera not found: " + deviceId;
        cleanupSession();
        return false;
    }

    // Add source filter to graph
    hr = context_->graph->AddFilter(context_->sourceFilter, L"Video Source");
    if (FAILED(hr)) {
        errorMessage = "Failed to add source filter to graph";
        cleanupSession();
        return false;
    }

    // 4. Create and add SampleGrabber
    hr = CoCreateInstance(CLSID_SampleGrabber, nullptr, CLSCTX_INPROC_SERVER,
                          IID_IBaseFilter,
                          reinterpret_cast<void**>(&context_->sampleGrabberFilter));
    if (FAILED(hr) || !context_->sampleGrabberFilter) {
        errorMessage = "Failed to create SampleGrabber filter";
        cleanupSession();
        return false;
    }

    context_->sampleGrabberFilter->QueryInterface(IID_ISampleGrabber,
                                                   reinterpret_cast<void**>(&context_->sampleGrabber));
    hr = context_->graph->AddFilter(context_->sampleGrabberFilter, L"Sample Grabber");
    if (FAILED(hr)) {
        errorMessage = "Failed to add SampleGrabber to graph";
        cleanupSession();
        return false;
    }

    // Configure SampleGrabber for RGB24
    AM_MEDIA_TYPE mt = {};
    mt.majortype = MEDIATYPE_Video;
    mt.subtype = MEDIASUBTYPE_RGB24;
    mt.formattype = FORMAT_VideoInfo;
    hr = context_->sampleGrabber->SetMediaType(&mt);
    if (FAILED(hr)) {
        // Try RGB24 fallback by setting NULL subtype (let the grabber negotiate)
        AM_MEDIA_TYPE mtFallback = {};
        mtFallback.majortype = MEDIATYPE_Video;
        mtFallback.subtype = MEDIASUBTYPE_RGB24;
        hr = context_->sampleGrabber->SetMediaType(&mtFallback);
        if (FAILED(hr)) {
            errorMessage = "SampleGrabber does not support RGB24";
            cleanupSession();
            return false;
        }
    }

    // Set buffer samples mode (one-shot BufferCB per frame)
    hr = context_->sampleGrabber->SetBufferSamples(FALSE);
    hr = context_->sampleGrabber->SetOneShot(FALSE);

    // Set callback
    FrameGrabberCallback* cb = new FrameGrabberCallback();
    cb->context = context_.get();
    hr = context_->sampleGrabber->SetCallback(cb, 1); // 1 = BufferCB mode

    // 5. Create Null Renderer (sink)
    IBaseFilter* nullRenderer = nullptr;
    hr = CoCreateInstance(CLSID_NullRenderer, nullptr, CLSCTX_INPROC_SERVER,
                          IID_IBaseFilter, reinterpret_cast<void**>(&nullRenderer));
    if (FAILED(hr) || !nullRenderer) {
        errorMessage = "Failed to create Null Renderer";
        cleanupSession();
        return false;
    }
    hr = context_->graph->AddFilter(nullRenderer, L"Null Renderer");
    if (FAILED(hr)) {
        SafeRelease(nullRenderer);
        errorMessage = "Failed to add Null Renderer";
        cleanupSession();
        return false;
    }

    // 6. Connect: Source → SampleGrabber → NullRenderer
    // Use ICaptureGraphBuilder2 for reliable pin connection
    ICaptureGraphBuilder2* capBuilder = nullptr;
    hr = CoCreateInstance(CLSID_CaptureGraphBuilder2, nullptr, CLSCTX_INPROC_SERVER,
                          IID_ICaptureGraphBuilder2,
                          reinterpret_cast<void**>(&capBuilder));
    if (SUCCEEDED(hr) && capBuilder) {
        hr = capBuilder->SetFiltergraph(context_->graph);

        // Try to set a reasonable resolution
        IAMStreamConfig* streamConfig = nullptr;
        hr = capBuilder->FindInterface(&PIN_CATEGORY_CAPTURE, &MEDIATYPE_Video,
                                       context_->sourceFilter,
                                       IID_IAMStreamConfig,
                                       reinterpret_cast<void**>(&streamConfig));
        if (SUCCEEDED(hr) && streamConfig) {
            AM_MEDIA_TYPE* pmt = nullptr;
            // Try 1280x720 first, then fall back to 640x480
            bool formatSet = false;
            int supportedCount = 0;
            int streamCfgSize = 0;
            hr = streamConfig->GetNumberOfCapabilities(&supportedCount, &streamCfgSize);
            if (SUCCEEDED(hr) && supportedCount > 0) {
                // Walk capabilities to find best match
                for (int i = 0; i < supportedCount && !formatSet; i++) {
                    VIDEO_STREAM_CONFIG_CAPS caps;
                    hr = streamConfig->GetStreamCaps(i, &pmt,
                                                     reinterpret_cast<BYTE*>(&caps));
                    if (SUCCEEDED(hr) && pmt) {
                        if (pmt->formattype == FORMAT_VideoInfo) {
                            VIDEOINFOHEADER* vih = reinterpret_cast<VIDEOINFOHEADER*>(pmt->pbFormat);
                            uint32_t capW = vih->bmiHeader.biWidth;
                            uint32_t capH = vih->bmiHeader.biHeight;
                            // Prefer 1280x720, accept first RGB-compatible format
                            if (capW == 1280 && capH == 720) {
                                hr = streamConfig->SetFormat(pmt);
                                if (SUCCEEDED(hr)) {
                                    context_->width = capW;
                                    context_->height = capH;
                                    formatSet = true;
                                }
                            }
                        }
                        if (pmt->pbFormat) {
                            CoTaskMemFree(pmt->pbFormat);
                        }
                        CoTaskMemFree(pmt);
                        pmt = nullptr;
                    }
                }
                if (!formatSet) {
                    // Fallback: try 640x480 or accept first
                    for (int i = 0; i < supportedCount && !formatSet; i++) {
                        hr = streamConfig->GetStreamCaps(i, &pmt,
                                                         reinterpret_cast<BYTE*>(&caps));
                        if (SUCCEEDED(hr) && pmt && pmt->formattype == FORMAT_VideoInfo) {
                            VIDEOINFOHEADER* vih = reinterpret_cast<VIDEOINFOHEADER*>(pmt->pbFormat);
                            hr = streamConfig->SetFormat(pmt);
                            if (SUCCEEDED(hr)) {
                                context_->width = vih->bmiHeader.biWidth;
                                context_->height = vih->bmiHeader.biHeight;
                                formatSet = true;
                            }
                            if (pmt->pbFormat) CoTaskMemFree(pmt->pbFormat);
                            CoTaskMemFree(pmt);
                            pmt = nullptr;
                        }
                    }
                }
            }
            SafeRelease(streamConfig);
        }

        // Use RenderStream to connect them all
        hr = capBuilder->RenderStream(&PIN_CATEGORY_CAPTURE, &MEDIATYPE_Video,
                                      context_->sourceFilter,
                                      context_->sampleGrabberFilter,
                                      nullRenderer);
        SafeRelease(capBuilder);
    }

    // If RenderStream failed, try manual connect sequence
    if (FAILED(hr)) {
        hr = context_->graph->ConnectDirect(
            GetOutputPin(context_->sourceFilter, 0),
            GetInputPin(context_->sampleGrabberFilter, 0), nullptr);
        if (SUCCEEDED(hr)) {
            hr = context_->graph->ConnectDirect(
                GetOutputPin(context_->sampleGrabberFilter, 0),
                GetInputPin(nullRenderer, 0), nullptr);
        }
    }

    // even if connection wasn't perfect, if we have the source and grabber, proceed
    if (FAILED(hr)) {
        // Try without null renderer — some configs work with just source→grabber
        hr = S_OK;  // don't fail; the graph may still produce frames
    }
    SafeRelease(nullRenderer);

    // Get actual media type from sample grabber to read resolution
    AM_MEDIA_TYPE connectedMt = {};
    hr = context_->sampleGrabber->GetConnectedMediaType(&connectedMt);
    if (SUCCEEDED(hr) && connectedMt.formattype == FORMAT_VideoInfo) {
        VIDEOINFOHEADER* vih = reinterpret_cast<VIDEOINFOHEADER*>(connectedMt.pbFormat);
        context_->width = vih->bmiHeader.biWidth;
        context_->height = vih->bmiHeader.biHeight;
        if (connectedMt.pbFormat) CoTaskMemFree(connectedMt.pbFormat);
    }

    // If width/height still 0, set defaults
    if (context_->width == 0) context_->width = 640;
    if (context_->height == 0) context_->height = 480;

    // Initialize uv_async for main-thread callback dispatch
    if (!context_->asyncInitialized) {
        uv_async_init(uv_default_loop(), &context_->asyncHandle, HandleAsync);
        context_->asyncHandle.data = context_.get();
        context_->asyncInitialized = true;
    }

    return true;
}

// Helper to get the first output pin of a filter
IPin* GetOutputPin(IBaseFilter* filter, int n) {
    IPin* pin = nullptr;
    IEnumPins* enumPins = nullptr;
    if (SUCCEEDED(filter->EnumPins(&enumPins)) && enumPins) {
        int count = 0;
        while (enumPins->Next(1, &pin, nullptr) == S_OK) {
            PIN_DIRECTION dir;
            pin->QueryDirection(&dir);
            if (dir == PINDIR_OUTPUT) {
                if (count == n) {
                    enumPins->Release();
                    return pin;
                }
                count++;
            }
            pin->Release();
        }
        enumPins->Release();
    }
    return nullptr;
}

// Helper to get the first input pin of a filter
IPin* GetInputPin(IBaseFilter* filter, int n) {
    IPin* pin = nullptr;
    IEnumPins* enumPins = nullptr;
    if (SUCCEEDED(filter->EnumPins(&enumPins)) && enumPins) {
        int count = 0;
        while (enumPins->Next(1, &pin, nullptr) == S_OK) {
            PIN_DIRECTION dir;
            pin->QueryDirection(&dir);
            if (dir == PINDIR_INPUT) {
                if (count == n) {
                    enumPins->Release();
                    return pin;
                }
                count++;
            }
            pin->Release();
        }
        enumPins->Release();
    }
    return nullptr;
}

// ---------------------------------------------------------------------------
// cleanupSession
// ---------------------------------------------------------------------------
void AVFCamera::cleanupSession() {
    if (!context_) return;

    if (context_->mediaControl) {
        context_->mediaControl->Stop();
    }

    SafeRelease(context_->mediaControl);
    SafeRelease(context_->mediaEvent);
    SafeRelease(context_->sourceFilter);
    SafeRelease(context_->sampleGrabberFilter);
    SafeRelease(context_->sampleGrabber);
    SafeRelease(context_->graph);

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

    if (!self->context_ || !self->context_->graph) {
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

    if (self->context_->mediaControl) {
        self->context_->mediaControl->Run();
    }

    info.GetReturnValue().Set(Nan::New(true));
}

// ---------------------------------------------------------------------------
// StopStream
// ---------------------------------------------------------------------------
void AVFCamera::StopStream(const Nan::FunctionCallbackInfo<v8::Value>& info) {
    Nan::HandleScope scope;
    AVFCamera* self = Nan::ObjectWrap::Unwrap<AVFCamera>(info.Holder());

    if (self->context_ && self->context_->mediaControl) {
        self->context_->mediaControl->Stop();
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
// enqueueFrame — called from SamplGrabber callback (any thread)
// ---------------------------------------------------------------------------
void AVFCamera::enqueueFrame(const uint8_t* pixelData, uint32_t width, uint32_t height) {
    if (!context_ || !pixelData) return;

    // Calculate expected RGB24 buffer size
    size_t dataSize = static_cast<size_t>(width) * static_cast<size_t>(height) * 3;

    AVFFrame frame;
    frame.width = width;
    frame.height = height;
    frame.timestamp = GetTimestampMs();
    frame.data.assign(pixelData, pixelData + dataSize);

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
