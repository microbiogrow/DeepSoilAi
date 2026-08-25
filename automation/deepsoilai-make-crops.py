#!/usr/bin/env python3
"""
DeepSoilAI — Make review crops for fast Cellpose baseline testing

Creates fixed-size crops from a folder of images/symlinks. This keeps native pixel scale
inside each crop, so bacteria-sized detail is not blurred by downsampling.

Usage:
    python deepsoilai-make-crops.py \
      --input /Volumes/MBG-APFS/MBG-dataset/subsets/phase1_400x_25_test \
      --output /Volumes/MBG-APFS/MBG-dataset/subsets/phase1_400x_25_test_crops \
      --limit 10 \
      --crop-size 1024
"""

import argparse
from pathlib import Path

from PIL import Image

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".tif", ".tiff"}


def parse_args():
    parser = argparse.ArgumentParser(description="Create fixed-size crops for Cellpose tests")
    parser.add_argument("--input", required=True, help="Input folder of images")
    parser.add_argument("--output", required=True, help="Output folder for crops")
    parser.add_argument("--limit", type=int, default=10, help="Number of source images to crop")
    parser.add_argument("--crop-size", type=int, default=1024, help="Crop width/height in pixels")
    return parser.parse_args()


def crop_boxes(width, height, crop_size):
    crop_size = min(crop_size, width, height)
    centers = [
        (width // 2, height // 2),
        (width // 4, height // 4),
        (3 * width // 4, height // 4),
        (width // 4, 3 * height // 4),
        (3 * width // 4, 3 * height // 4),
    ]
    boxes = []
    for center_x, center_y in centers:
        left = max(0, min(width - crop_size, center_x - crop_size // 2))
        top = max(0, min(height - crop_size, center_y - crop_size // 2))
        box = (left, top, left + crop_size, top + crop_size)
        if box not in boxes:
            boxes.append(box)
    return boxes


def main():
    args = parse_args()
    input_dir = Path(args.input)
    output_dir = Path(args.output)
    if not input_dir.exists():
        raise SystemExit(
            f"ERROR: input folder does not exist: {input_dir}\n"
            "Create it first and add the curated source images, or correct the --input path."
        )
    if not input_dir.is_dir():
        raise SystemExit(f"ERROR: input path is not a folder: {input_dir}")
    output_dir.mkdir(parents=True, exist_ok=True)

    images = [p for p in sorted(input_dir.iterdir()) if p.suffix.lower() in IMAGE_EXTS]
    if not images:
        raise SystemExit(
            f"ERROR: no images found in {input_dir}\n"
            f"Supported extensions: {', '.join(sorted(IMAGE_EXTS))}"
        )
    images = images[: args.limit]

    created = 0
    for image_path in images:
        with Image.open(image_path) as image:
            image = image.convert("RGB")
            width, height = image.size
            for crop_index, box in enumerate(crop_boxes(width, height, args.crop_size), 1):
                crop = image.crop(box)
                out_name = f"{image_path.stem}_crop{crop_index:02d}_x{box[0]}_y{box[1]}.png"
                crop.save(output_dir / out_name)
                created += 1

    print(f"Source images: {len(images)}")
    print(f"Crops created: {created}")
    print(f"Output: {output_dir}")


if __name__ == "__main__":
    main()
