#!/usr/bin/env python3
"""
DeepSoilAI — Overlay Cellpose output outlines/masks onto original images

Cellpose often saves mask/outline images on a black background. This script matches those
outputs back to the original crop/image and creates review overlays for bacteria-vs-OM
inspection at 400x.

Review standard written to the output folder: look for strict symmetry, a refractive
bright core / dark border, smooth edges, and uniform focus. Reject amorphous OM, jagged
flakes, and out-of-focus blobs during manual review. For 1 µm bacteria at 400x, use the
stage-micrometer line-thickness and halo tests as the physical benchmark before counting.

Usage:
    python deepsoilai-overlay-cellpose.py \
      --originals /Volumes/MBG-APFS/MBG-dataset/subsets/phase1_400x_25_test_crops \
      --cellpose /Volumes/MBG-APFS/MBG-dataset/baselines/cellpose_cpsam_400x_crops_test \
      --output /Volumes/MBG-APFS/MBG-dataset/baselines/cellpose_cpsam_400x_crops_test_overlays
"""

import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".tif", ".tiff"}
REVIEW_CHECKLIST = """DeepSoilAI 400x bacteria-vs-OM review checklist
1. Geometric symmetry: true bacteria show repeating circles, ovals, or smooth rods.
2. Light profile: bacteria look refractive (glowing center, dark uniform border);
   OM looks matte, mottled, or opaque.
3. Focus response: bacteria vanish uniformly under fine focus; OM often phases in/out
   across layers or jagged edges.
4. Reject ambiguous debris: jagged flakes, brown/black humic clumps, and out-of-focus
   blobs are not counted as bacteria.
"""
SUFFIXES = [
    "_outlines_cp_masks",
    "_cp_masks",
    "_cp_outlines",
    "_outlines",
    "_masks",
    "_flows",
]


def parse_args():
    parser = argparse.ArgumentParser(description="Overlay Cellpose masks/outlines on originals")
    parser.add_argument("--originals", required=True, help="Folder with original crops/images")
    parser.add_argument("--cellpose", required=True, help="Folder with Cellpose output images")
    parser.add_argument("--output", required=True, help="Folder for overlay review images")
    parser.add_argument("--alpha", type=float, default=0.65, help="Overlay alpha for red boundaries")
    parser.add_argument("--thickness", type=int, default=3, help="Boundary thickness in pixels")
    return parser.parse_args()


def base_stem(stem):
    for suffix in SUFFIXES:
        if stem.endswith(suffix):
            return stem[: -len(suffix)]
    return stem


def is_outline_output(path):
    return "outlines" in path.stem


def build_original_index(original_dir):
    index = {}
    for path in sorted(original_dir.iterdir()):
        if path.suffix.lower() not in IMAGE_EXTS:
            continue
        index[path.stem] = path
    return index


def boundary_from_mask(mask_arr):
    if mask_arr.ndim == 3:
        # Red outline images on black background: use any bright non-black pixel.
        nonblack = np.any(mask_arr > 20, axis=2)
        return nonblack

    mask = mask_arr > 0
    if mask.shape[0] < 3 or mask.shape[1] < 3:
        return mask
    edge = np.zeros_like(mask, dtype=bool)
    edge[1:-1, 1:-1] = mask[1:-1, 1:-1] & (
        (mask[1:-1, 1:-1] != mask[:-2, 1:-1])
        | (mask[1:-1, 1:-1] != mask[2:, 1:-1])
        | (mask[1:-1, 1:-1] != mask[1:-1, :-2])
        | (mask[1:-1, 1:-1] != mask[1:-1, 2:])
    )
    return edge


def thicken_boundary(edge, thickness):
    if thickness <= 1:
        return edge
    radius = max(1, thickness // 2)
    padded = np.pad(edge, radius, mode="constant", constant_values=False)
    thick = np.zeros_like(edge, dtype=bool)
    for y_offset in range(0, radius * 2 + 1):
        for x_offset in range(0, radius * 2 + 1):
            thick |= padded[y_offset : y_offset + edge.shape[0], x_offset : x_offset + edge.shape[1]]
    return thick


def make_overlay(original_path, cellpose_path, output_path, alpha, thickness):
    with Image.open(original_path) as original:
        original = original.convert("RGB")
    with Image.open(cellpose_path) as cp:
        cp_arr = np.asarray(cp.convert("RGB")) if cp.mode not in {"L", "I", "I;16"} else np.asarray(cp)

    if cp_arr.shape[0] != original.height or cp_arr.shape[1] != original.width:
        cp_img = Image.fromarray(cp_arr.astype(np.uint8))
        cp_img = cp_img.resize(original.size, resample=Image.Resampling.NEAREST)
        cp_arr = np.asarray(cp_img)

    edge = thicken_boundary(boundary_from_mask(cp_arr), thickness)
    out = np.asarray(original).astype(np.float32)
    red = np.array([255, 0, 0], dtype=np.float32)
    out[edge] = (1 - alpha) * out[edge] + alpha * red
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(output_path, quality=92)


def make_contact_sheet(paths, output_path, thumb=320, cols=4, limit=40):
    paths = paths[:limit]
    if not paths:
        return
    label_h = 42
    rows = (len(paths) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * thumb, rows * (thumb + label_h)), "white")
    draw = ImageDraw.Draw(sheet)
    for index, path in enumerate(paths):
        row = index // cols
        col = index % cols
        x = col * thumb
        y = row * (thumb + label_h)
        with Image.open(path) as image:
            image = image.convert("RGB")
            image.thumbnail((thumb, thumb))
            sheet.paste(image, (x + (thumb - image.width) // 2, y + (thumb - image.height) // 2))
        draw.text((x + 4, y + thumb + 4), path.name[:42], fill="black")
    sheet.save(output_path, quality=92)


def main():
    args = parse_args()
    original_dir = Path(args.originals)
    cellpose_dir = Path(args.cellpose)
    output_dir = Path(args.output)
    output_dir.mkdir(parents=True, exist_ok=True)
    (output_dir / "review_checklist.txt").write_text(REVIEW_CHECKLIST, encoding="utf-8")

    originals = build_original_index(original_dir)
    overlays = []
    unmatched = []
    candidates = {}

    for cp_path in sorted(cellpose_dir.iterdir()):
        if cp_path.suffix.lower() not in IMAGE_EXTS:
            continue
        stem = base_stem(cp_path.stem)
        original = originals.get(stem)
        if original is None:
            unmatched.append(cp_path.name)
            continue
        current = candidates.get(stem)
        if current is None or is_outline_output(cp_path):
            candidates[stem] = cp_path

    for stem, cp_path in sorted(candidates.items()):
        original = originals[stem]
        out_path = output_dir / f"{stem}_overlay.jpg"
        make_overlay(original, cp_path, out_path, args.alpha, args.thickness)
        overlays.append(out_path)

    contact_sheet = output_dir / "contact_sheet.jpg"
    make_contact_sheet(overlays, contact_sheet)

    print(f"Overlays created: {len(overlays)}")
    print(f"Output folder: {output_dir}")
    if overlays:
        print(f"Contact sheet: {contact_sheet}")
    print(f"Review checklist: {output_dir / 'review_checklist.txt'}")
    if unmatched:
        print(f"Unmatched Cellpose files: {len(unmatched)}")
        for name in unmatched[:10]:
            print(f"  {name}")


if __name__ == "__main__":
    main()
