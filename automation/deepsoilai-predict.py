#!/usr/bin/env python3
"""
DeepSoilAI — Run the trained bacteria classifier as a sliding-window detector.

Slides a 200×200 context window across full 400x images, runs the classifier
at each position, and saves annotated outputs showing predicted bacteria regions.

Usage:
  source ~/Documents/cellpose-env/bin/activate
  python automation/scripts/deepsoilai-predict.py \
    --image /path/to/image.jpg \
    --checkpoint /Volumes/MBG-APFS/MBG-dataset/curated/merged_d8_context/classifier_checkpoint.pt \
    --output /Volumes/MBG-APFS/MBG-dataset/predictions/

  # Or predict a whole folder:
  python automation/scripts/deepsoilai-predict.py \
    --dir /Volumes/MBG-APFS/MBG-dataset/subsets/manual_400x_dilution_1to100 \
    --checkpoint /Volumes/MBG-APFS/MBG-dataset/curated/merged_d8_context/classifier_checkpoint.pt \
    --output /Volumes/MBG-APFS/MBG-dataset/predictions/
"""

import argparse
import csv
from pathlib import Path

import torch
import torch.nn as nn
from PIL import Image, ImageDraw
from torchvision import models, transforms

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".tif", ".tiff"}

# Must match the training transforms
VAL_TRANSFORM = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406],
                         std=[0.229, 0.224, 0.225]),
])


def parse_args():
    p = argparse.ArgumentParser(description="Sliding-window bacteria detector")
    p.add_argument("--image", help="Single image to predict on")
    p.add_argument("--dir", help="Directory of images to predict on")
    p.add_argument("--checkpoint", required=True, help="Path to classifier_checkpoint.pt")
    p.add_argument("--output", default="/Volumes/MBG-APFS/MBG-dataset/predictions",
                   help="Output directory for annotated images and report")
    p.add_argument("--window-size", type=int, default=200,
                   help="Sliding window size in pixels (must match training crop-size)")
    p.add_argument("--stride", type=int, default=100,
                   help="Window stride in pixels (smaller = denser coverage)")
    p.add_argument("--threshold", type=float, default=0.5,
                   help="Probability threshold for bacteria call")
    p.add_argument("--device", default="mps", help="Device: mps, cpu, or cuda")
    return p.parse_args()


def build_model(checkpoint_path: Path, device: torch.device):
    """Reconstruct the same ResNet18 architecture used during training."""
    model = models.resnet18(weights=None)  # Weights loaded from checkpoint
    in_features = model.fc.in_features
    model.fc = nn.Sequential(
        nn.Dropout(0.3),
        nn.Linear(in_features, 1),
    )

    state = torch.load(checkpoint_path, map_location=device, weights_only=False)
    model.load_state_dict(state["model_state_dict"])
    model = model.to(device)
    model.eval()
    return model


def slide_windows(width: int, height: int, window_size: int, stride: int):
    """Yield (x, y) top-left corners for a sliding window sweep."""
    for y in range(0, height - window_size + 1, stride):
        for x in range(0, width - window_size + 1, stride):
            yield x, y


def predict_image(image_path: Path, model, device, args):
    """Run sliding-window prediction on one image. Returns list of (cx, cy, prob) detections."""
    with Image.open(image_path) as img:
        img_rgb = img.convert("RGB")
        width, height = img_rgb.size

    detections = []

    for x, y in slide_windows(width, height, args.window_size, args.stride):
        with Image.open(image_path) as img:
            crop = img.convert("RGB").crop((x, y, x + args.window_size, y + args.window_size))
        tensor = VAL_TRANSFORM(crop).unsqueeze(0).to(device)

        with torch.no_grad():
            logit = model(tensor).squeeze().item()
        prob = torch.sigmoid(torch.tensor(logit)).item()

        if prob >= args.threshold:
            cx = x + args.window_size // 2
            cy = y + args.window_size // 2
            detections.append((cx, cy, prob))

    return detections


def draw_detections(image_path: Path, detections: list, output_path: Path, window_size: int):
    """Draw generous circles at each detection center and save."""
    with Image.open(image_path) as img:
        img = img.convert("RGB")
        draw = ImageDraw.Draw(img)

        radius = window_size // 2  # Circle spans the full window context

        for cx, cy, prob in detections:
            # Opacity via color — brighter red = higher confidence
            intensity = int(200 + 55 * min(prob, 1.0))
            r, g, b = intensity, max(0, 200 - int(prob * 200)), max(0, 100 - int(prob * 100))
            color = f"#{r:02x}{g:02x}{b:02x}"
            draw.ellipse(
                [cx - radius, cy - radius, cx + radius, cy + radius],
                outline=color,
                width=3,
            )

        img.save(output_path, quality=92)


def main():
    args = parse_args()

    device = torch.device(
        "mps" if args.device == "mps" and torch.backends.mps.is_available()
        else args.device
    )
    print(f"Device: {device}")
    print(f"Window: {args.window_size}×{args.window_size}  Stride: {args.stride}  Threshold: {args.threshold}")

    checkpoint_path = Path(args.checkpoint)
    if not checkpoint_path.exists():
        raise SystemExit(f"Checkpoint not found: {checkpoint_path}")

    model = build_model(checkpoint_path, device)

    output_dir = Path(args.output)
    output_dir.mkdir(parents=True, exist_ok=True)
    annotated_dir = output_dir / "annotated"
    annotated_dir.mkdir(parents=True, exist_ok=True)

    # Collect images
    images = []
    if args.image:
        images.append(Path(args.image))
    if args.dir:
        dir_path = Path(args.dir)
        images.extend(sorted(
            p for p in dir_path.iterdir()
            if p.is_file() and p.suffix.lower() in IMAGE_EXTS
        ))

    if not images:
        raise SystemExit("No images found. Use --image or --dir.")

    # Run predictions
    report_rows = []
    total_detections = 0

    for i, img_path in enumerate(images, 1):
        stem = img_path.stem
        detections = predict_image(img_path, model, device, args)

        out_name = f"{stem}_predicted.jpg"
        out_path = annotated_dir / out_name
        draw_detections(img_path, detections, out_path, args.window_size)

        report_rows.append({
            "image": img_path.name,
            "width": None,  # filled below
            "height": None,
            "detections": len(detections),
            "output": str(out_path),
        })

        with Image.open(img_path) as img:
            report_rows[-1]["width"] = str(img.width)
            report_rows[-1]["height"] = str(img.height)

        total_detections += len(detections)
        print(f"[{i}/{len(images)}] {img_path.name}: {len(detections)} detections → {out_name}")

    # Write report
    report_path = output_dir / "predictions.csv"
    with open(report_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["image", "width", "height", "detections", "output"])
        writer.writeheader()
        writer.writerows(report_rows)

    print(f"\nDone: {len(images)} images, {total_detections} total detections")
    print(f"Annotated images: {annotated_dir}")
    print(f"Report: {report_path}")
    print(f"\nOpen in Finder:  open {annotated_dir}")


if __name__ == "__main__":
    main()
