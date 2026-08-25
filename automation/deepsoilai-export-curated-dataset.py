#!/usr/bin/env python3
"""
DeepSoilAI — Export a curated training-style dataset from labeled candidates.

This reads the review CSV produced by the browser labeler and writes:
- curated/positive/   : accept_bacteria crops
- curated/negative/   : all other labeled candidates (reject_*, uncertain, likely_bacteria_out_of_focus)
- curated/manifest.csv: metadata for each exported crop

Usage:
  python automation/scripts/deepsoilai-export-curated-dataset.py
"""

import argparse
import csv
import hashlib
from pathlib import Path

from PIL import Image

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".tif", ".tiff"}


def parse_args():
    parser = argparse.ArgumentParser(description="Export curated candidate crops from labeled review CSV")
    parser.add_argument(
        "--review-csv",
        default="/Volumes/MBG-APFS/MBG-dataset/review/cellpose_candidates_dilution_1to100_d8_compact/candidates.csv",
        help="Path to the labeled candidates.csv",
    )
    parser.add_argument(
        "--originals",
        default="/Volumes/MBG-APFS/MBG-dataset/subsets/manual_400x_dilution_1to100",
        help="Folder containing the original full-size images",
    )
    parser.add_argument(
        "--output",
        default="/Volumes/MBG-APFS/MBG-dataset/curated/dilution_1to100_d8_context",
        help="Output folder for curated positives/negatives and manifest.csv",
    )
    parser.add_argument("--crop-size", type=int, default=200, help="Square context-crop size in pixels (centered on bbox centroid)")
    return parser.parse_args()


def original_index(original_dir: Path):
    return {
        path.stem: path
        for path in sorted(original_dir.iterdir())
        if path.is_file() and path.suffix.lower() in IMAGE_EXTS
    }


def parse_bbox(value: str):
    parts = [int(float(x.strip())) for x in value.split(",") if x.strip()]
    if len(parts) != 4:
        raise ValueError(f"Invalid bbox: {value!r}")
    left, top, right, bottom = parts
    return left, top, right, bottom


def crop_candidate(image: Image.Image, bbox: str, crop_size: int) -> Image.Image:
    """Center-crop a fixed-size window around the bbox centroid.
    
    Instead of a tight bbox crop that strips context, this keeps a consistent
    spatial window so the model can learn edge smoothness vs. jagged OM/mineral
    edges and bacteria-on-OM aggregates.
    """
    left, top, right, bottom = parse_bbox(bbox)
    cx = (left + right) // 2
    cy = (top + bottom) // 2
    half = crop_size // 2

    # Clamp to image bounds
    x0 = max(0, cx - half)
    y0 = max(0, cy - half)
    x1 = min(image.width, x0 + crop_size)
    y1 = min(image.height, y0 + crop_size)
    x0 = max(0, x1 - crop_size)
    y0 = max(0, y1 - crop_size)

    crop = image.crop((x0, y0, x1, y1))
    return crop


def stable_name(row: dict) -> str:
    raw = f"{row['image_file']}|{row['group_id']}|{row['label_id']}|{row['pass_name']}"
    digest = hashlib.sha1(raw.encode("utf-8")).hexdigest()[:8]
    return f"{Path(row['image_file']).stem}_{row['group_id']}_{row['pass_name']}_{row['label_id']}_{digest}"


def main():
    args = parse_args()
    review_csv = Path(args.review_csv)
    original_dir = Path(args.originals)
    output_dir = Path(args.output)
    positive_dir = output_dir / "positive"
    negative_dir = output_dir / "negative"
    positive_dir.mkdir(parents=True, exist_ok=True)
    negative_dir.mkdir(parents=True, exist_ok=True)

    if not review_csv.exists():
        raise SystemExit(f"Missing review CSV: {review_csv}")
    if not original_dir.exists():
        raise SystemExit(f"Missing originals folder: {original_dir}")

    originals = original_index(original_dir)
    with open(review_csv, newline="", encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))

    manifest = []
    positive_count = 0
    negative_count = 0

    for row in rows:
        label = (row.get("review_label") or "").strip()
        if not label:
            continue

        image_path = originals.get(Path(row["image_file"]).stem)
        if image_path is None:
            continue

        with Image.open(image_path) as image:
            image = image.convert("RGB")
            crop = crop_candidate(image, row.get("bbox", ""), args.crop_size)

        target_dir = positive_dir if label == "accept_bacteria" else negative_dir
        out_name = stable_name(row) + ".jpg"
        crop.save(target_dir / out_name, quality=95)

        if label == "accept_bacteria":
            positive_count += 1
        else:
            negative_count += 1

        manifest.append({
            "label": label,
            "split": "positive" if label == "accept_bacteria" else "negative",
            "source_image": row["image_file"],
            "group_id": row.get("group_id", ""),
            "pass_name": row.get("pass_name", ""),
            "label_id": row.get("label_id", ""),
            "bbox": row.get("bbox", ""),
            "area_px": row.get("area_px", ""),
            "equiv_diameter_um": row.get("equiv_diameter_um", ""),
            "aspect_ratio": row.get("aspect_ratio", ""),
            "file": f"{'positive' if label == 'accept_bacteria' else 'negative'}/{out_name}",
        })

    manifest_path = output_dir / "manifest.csv"
    # Append to existing manifest instead of overwriting (supports merging multiple review sets)
    existing = []
    if manifest_path.exists():
        with open(manifest_path, newline="", encoding="utf-8") as handle:
            existing = list(csv.DictReader(handle))
    # Deduplicate by stable file path
    existing_files = {row.get("file", "") for row in existing}
    manifest = [row for row in manifest if row["file"] not in existing_files]
    manifest = existing + manifest
    with open(manifest_path, "w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=[
            "label", "split", "source_image", "group_id", "pass_name", "label_id",
            "bbox", "area_px", "equiv_diameter_um", "aspect_ratio", "file"
        ])
        writer.writeheader()
        writer.writerows(manifest)

    print(f"Labeled candidates used: {len(rows)}")
    print(f"Positive crops exported: {positive_count}")
    print(f"Negative crops exported: {negative_count}")
    print(f"Output folder: {output_dir}")
    print(f"Manifest: {manifest_path}")


if __name__ == "__main__":
    main()
