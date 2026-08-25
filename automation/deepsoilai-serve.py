#!/usr/bin/env python3
"""
DeepSoilAI — Microservice API server for bacteria detection.

Loads the trained classifier checkpoint and exposes REST endpoints.
Designed as an internal microservice your main platform can call.

Endpoints:
  GET  /health              → {"status": "ok", "model": "...", "device": "..."}
  POST /predict             → Accepts image upload, returns detection list + annotated image
  POST /predict/batch       → Accepts multiple images, returns batch results

Start:
  source ~/Documents/cellpose-env/bin/activate
  python automation/scripts/deepsoilai-serve.py

With options:
  python automation/scripts/deepsoilai-serve.py \
    --checkpoint /Volumes/MBG-APFS/MBG-dataset/curated/merged_d8_context/classifier_checkpoint.pt \
    --host 0.0.0.0 \
    --port 8766 \
    --window-size 200 \
    --stride 100 \
    --threshold 0.5
"""

import argparse
import base64
import io
import json
import time
import uuid
from pathlib import Path

import torch
import torch.nn as nn
from PIL import Image, ImageDraw
from torchvision import models, transforms
from typing import Optional

VALID_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".tif", ".tiff"}

# ---------------------------------------------------------------------------
# Model loading (same architecture as training)
# ---------------------------------------------------------------------------

VAL_TRANSFORM = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406],
                         std=[0.229, 0.224, 0.225]),
])


def build_model(checkpoint_path: str, device: torch.device):
    model = models.resnet18(weights=None)
    in_features = model.fc.in_features
    model.fc = nn.Sequential(
        nn.Dropout(0.3),
        nn.Linear(in_features, 1),
    )
    state = torch.load(checkpoint_path, map_location=device, weights_only=False)
    model.load_state_dict(state["model_state_dict"])
    epoch = state.get("epoch", "unknown")
    val_acc = state.get("val_accuracy", 0.0)
    model = model.to(device)
    model.eval()
    return model, epoch, val_acc


def slide_windows(width: int, height: int, window_size: int, stride: int):
    for y in range(0, height - window_size + 1, stride):
        for x in range(0, width - window_size + 1, stride):
            yield x, y


def detect_bacteria(image: Image.Image, model, device, window_size: int, stride: int, threshold: float):
    """Run sliding-window detection. Returns list of {cx, cy, prob, x, y} dicts."""
    img_rgb = image.convert("RGB")
    width, height = img_rgb.size
    detections = []

    # Pre-crop all windows (faster than opening image per crop)
    for x, y_coord in slide_windows(width, height, window_size, stride):
        crop = img_rgb.crop((x, y_coord, x + window_size, y_coord + window_size))
        tensor = VAL_TRANSFORM(crop).unsqueeze(0).to(device)
        with torch.no_grad():
            logit = model(tensor).squeeze().item()
        prob = torch.sigmoid(torch.tensor(logit)).item()
        if prob >= threshold:
            cx = x + window_size // 2
            cy = y_coord + window_size // 2
            detections.append({
                "cx": int(cx),
                "cy": int(cy),
                "window_x": int(x),
                "window_y": int(y_coord),
                "probability": round(prob, 4),
            })
    return detections


def annotate_image(image: Image.Image, detections: list, window_size: int) -> bytes:
    """Draw circles on image and return JPEG bytes."""
    img = image.convert("RGB").copy()
    draw = ImageDraw.Draw(img)
    radius = window_size // 2
    for d in detections:
        prob = d["probability"]
        intensity = int(200 + 55 * min(prob, 1.0))
        r = intensity
        g = max(0, 200 - int(prob * 200))
        b_val = max(0, 100 - int(prob * 100))
        color = f"#{r:02x}{g:02x}{b_val:02x}"
        draw.ellipse(
            [d["cx"] - radius, d["cy"] - radius, d["cx"] + radius, d["cy"] + radius],
            outline=color,
            width=3,
        )
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=90)
    return buf.getvalue()


# ---------------------------------------------------------------------------
# FastAPI application
# ---------------------------------------------------------------------------

from fastapi import FastAPI, File, Form, UploadFile, HTTPException, Query
from fastapi.responses import JSONResponse, Response
import uvicorn

app = FastAPI(
    title="DeepSoilAI Bacteria Detector",
    version="0.1.0",
    description="Internal microservice for bacteria detection on 400x microscope images.",
)

# Global state set at startup
MODEL = None
DEVICE = None
CONFIG = {}
MODEL_INFO = {}


@app.on_event("startup")
async def load_model():
    global MODEL, DEVICE, CONFIG, MODEL_INFO
    checkpoint = CONFIG.get("checkpoint_path", "")
    device_str = CONFIG.get("device", "mps")
    DEVICE = torch.device(
        "mps" if device_str == "mps" and torch.backends.mps.is_available() else device_str
    )
    MODEL, epoch, val_acc = build_model(checkpoint, DEVICE)
    MODEL_INFO = {
        "checkpoint": str(checkpoint),
        "epoch": epoch,
        "val_accuracy": round(val_acc, 4),
        "window_size": CONFIG.get("window_size", 200),
        "stride": CONFIG.get("stride", 100),
        "threshold": CONFIG.get("threshold", 0.5),
        "device": str(DEVICE),
        "um_per_px": 0.044444,
        "magnification": "400x",
    }


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@app.get("/health")
async def health():
    return JSONResponse({
        "status": "ok",
        "model": MODEL_INFO,
        "uptime_seconds": round(time.time() - app.state.start_time, 1) if hasattr(app.state, "start_time") else 0,
    })


@app.post("/predict")
async def predict(
    image: UploadFile = File(..., description="Microscope image file (.jpg, .png, .tif)"),
    threshold: Optional[float] = Query(None, ge=0.0, le=1.0, description="Override default probability threshold"),
    return_annotated: bool = Query(True, description="Include base64-encoded annotated image in response"),
    return_image_bytes: bool = Query(False, description="Return annotated image as binary (use with Accept: image/jpeg)"),
):
    # Validate extension
    suffix = Path(image.filename or "image.jpg").suffix.lower()
    if suffix not in VALID_IMAGE_EXTS:
        raise HTTPException(400, f"Unsupported image format: {suffix}. Supported: {', '.join(sorted(VALID_IMAGE_EXTS))}")

    try:
        contents = await image.read()
        pil_image = Image.open(io.BytesIO(contents))
    except Exception as e:
        raise HTTPException(400, f"Could not read image: {e}")

    thresh = threshold if threshold is not None else CONFIG.get("threshold", 0.5)
    t0 = time.time()

    detections = detect_bacteria(
        pil_image, MODEL, DEVICE,
        CONFIG.get("window_size", 200),
        CONFIG.get("stride", 100),
        thresh,
    )

    elapsed_ms = round((time.time() - t0) * 1000, 1)

    # If caller wants raw JPEG bytes back
    if return_image_bytes:
        annotated_bytes = annotate_image(pil_image, detections, CONFIG.get("window_size", 200))
        return Response(content=annotated_bytes, media_type="image/jpeg")

    response = {
        "request_id": str(uuid.uuid4()),
        "image": image.filename,
        "image_size": {"width": pil_image.width, "height": pil_image.height},
        "detections": len(detections),
        "candidates": detections,
        "threshold": thresh,
        "elapsed_ms": elapsed_ms,
    }

    if return_annotated:
        annotated_bytes = annotate_image(pil_image, detections, CONFIG.get("window_size", 200))
        response["annotated_image_base64"] = base64.b64encode(annotated_bytes).decode("utf-8")

    return JSONResponse(response)


@app.post("/predict/batch")
async def predict_batch(
    images: list[UploadFile] = File(..., description="Multiple microscope image files"),
    threshold: Optional[float] = Query(None, ge=0.0, le=1.0),
    return_annotated: bool = Query(True),
):
    results = []
    total_detections = 0
    t0 = time.time()

    thresh = threshold if threshold is not None else CONFIG.get("threshold", 0.5)

    for img_file in images:
        suffix = Path(img_file.filename or "image.jpg").suffix.lower()
        if suffix not in VALID_IMAGE_EXTS:
            results.append({
                "image": img_file.filename,
                "error": f"Unsupported format: {suffix}",
            })
            continue

        try:
            contents = await img_file.read()
            pil_image = Image.open(io.BytesIO(contents))
        except Exception as e:
            results.append({"image": img_file.filename, "error": str(e)})
            continue

        detections = detect_bacteria(
            pil_image, MODEL, DEVICE,
            CONFIG.get("window_size", 200),
            CONFIG.get("stride", 100),
            thresh,
        )

        result = {
            "image": img_file.filename,
            "image_size": {"width": pil_image.width, "height": pil_image.height},
            "detections": len(detections),
            "candidates": detections,
        }

        if return_annotated:
            annotated_bytes = annotate_image(pil_image, detections, CONFIG.get("window_size", 200))
            result["annotated_image_base64"] = base64.b64encode(annotated_bytes).decode("utf-8")

        results.append(result)
        total_detections += len(detections)

    elapsed_ms = round((time.time() - t0) * 1000, 1)

    return JSONResponse({
        "request_id": str(uuid.uuid4()),
        "batch_size": len(images),
        "total_detections": total_detections,
        "threshold": thresh,
        "elapsed_ms": elapsed_ms,
        "results": results,
    })


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

def parse_args():
    p = argparse.ArgumentParser(description="DeepSoilAI detection microservice")
    p.add_argument("--checkpoint", required=True,
                   help="Path to classifier_checkpoint.pt")
    p.add_argument("--host", default="127.0.0.1", help="Bind host")
    p.add_argument("--port", type=int, default=8766, help="Bind port")
    p.add_argument("--window-size", type=int, default=200, help="Sliding window size in pixels")
    p.add_argument("--stride", type=int, default=100, help="Window stride in pixels")
    p.add_argument("--threshold", type=float, default=0.5, help="Default probability threshold")
    p.add_argument("--device", default="mps", help="Device: mps, cpu, cuda")
    return p.parse_args()


def main():
    global CONFIG, app
    args = parse_args()

    CONFIG = {
        "checkpoint_path": args.checkpoint,
        "device": args.device,
        "window_size": args.window_size,
        "stride": args.stride,
        "threshold": args.threshold,
    }

    # Stash start time for /health uptime
    app.state.start_time = time.time()

    print(f"DeepSoilAI Detection Server")
    print(f"  Checkpoint: {args.checkpoint}")
    print(f"  Device:     {args.device}")
    print(f"  Window:     {args.window_size}×{args.window_size}  Stride: {args.stride}")
    print(f"  Threshold:  {args.threshold}")
    print(f"  Listening:  http://{args.host}:{args.port}")
    print(f"  Docs:       http://{args.host}:{args.port}/docs")

    uvicorn.run(app, host=args.host, port=args.port, log_level="info")


if __name__ == "__main__":
    main()
