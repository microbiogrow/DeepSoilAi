#!/usr/bin/env python3
"""
DeepSoilAI — Sharpness / focus scorer
Adds an objective focus score to inventory.csv so quality is MEASURED, not guessed.

Method: variance of the Laplacian (a standard blur metric).
  - High score  = sharp / in-focus  -> eligible for label & eval set
  - Low score   = blurry / out-of-focus -> training pool only (never scored)

Requires: pip install pillow numpy
(Already available inside the 'cellpose' conda env from Phase 1.)

Usage:
    python3 deepsoilai-sharpness.py            # score all, auto-bin quality
    python3 deepsoilai-sharpness.py --poor 50 --pro 300   # custom thresholds

Writes 'sharpness' and 'quality' columns back into inventory.csv.
"""

import sys
import csv
from pathlib import Path

import numpy as np
from PIL import Image

DATASET_DIR   = Path("/Volumes/MBG-APFS/MBG-dataset")
INVENTORY_CSV = DATASET_DIR / "inventory.csv"

# Defaults; tune after seeing the score distribution this prints.
POOR_BELOW = 50.0     # sharpness < this -> quality=poor
PRO_ABOVE  = 300.0    # sharpness > this -> quality=pro ; between -> ok

# Laplacian kernel (4-neighbour)
def laplacian_variance(gray: np.ndarray) -> float:
    lap = (
        -4.0 * gray[1:-1, 1:-1]
        + gray[:-2, 1:-1]
        + gray[2:, 1:-1]
        + gray[1:-1, :-2]
        + gray[1:-1, 2:]
    )
    return float(lap.var())


def score_image(path: Path) -> float:
    try:
        with Image.open(path) as im:
            im = im.convert("L")
            # downscale large images for speed/consistency (max ~1024 long edge)
            long_edge = max(im.size)
            if long_edge > 1024:
                scale = 1024 / long_edge
                im = im.resize((int(im.size[0] * scale), int(im.size[1] * scale)))
            arr = np.asarray(im, dtype=np.float64)
        if arr.ndim != 2 or min(arr.shape) < 3:
            return -1.0
        return laplacian_variance(arr)
    except Exception as e:
        print(f"  WARN could not read {path.name}: {e}")
        return -1.0


def bin_quality(score: float, poor_below: float, pro_above: float) -> str:
    if score < 0:
        return ""
    if score < poor_below:
        return "poor"
    if score > pro_above:
        return "pro"
    return "ok"


def main():
    poor_below = POOR_BELOW
    pro_above  = PRO_ABOVE
    args = sys.argv[1:]
    if "--poor" in args:
        poor_below = float(args[args.index("--poor") + 1])
    if "--pro" in args:
        pro_above = float(args[args.index("--pro") + 1])

    if not INVENTORY_CSV.exists():
        print(f"ERROR: {INVENTORY_CSV} not found. Run deepsoilai-data-inventory.py first.")
        sys.exit(1)

    with open(INVENTORY_CSV, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        fieldnames = reader.fieldnames
        rows = list(reader)

    print(f"Scoring {len(rows)} images... (this reads every file, give it a minute)\n")
    scores = []
    for i, row in enumerate(rows, 1):
        img_path = DATASET_DIR / row["path"]
        score = score_image(img_path)
        row["sharpness"] = f"{score:.1f}" if score >= 0 else ""
        row["quality"]   = bin_quality(score, poor_below, pro_above)
        if score >= 0:
            scores.append(score)
        if i % 100 == 0:
            print(f"  {i}/{len(rows)}")

    with open(INVENTORY_CSV, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    print(f"\nDone. Updated sharpness + quality in {INVENTORY_CSV}\n")

    if scores:
        arr = np.array(scores)
        print("Sharpness distribution (variance of Laplacian):")
        for p in (5, 25, 50, 75, 95):
            print(f"  {p:>3}th percentile: {np.percentile(arr, p):8.1f}")
        print(f"\nThresholds used: poor < {poor_below} | ok | pro > {pro_above}")

    qbin = {}
    for r in rows:
        k = r["quality"] or "(unscored)"
        qbin[k] = qbin.get(k, 0) + 1
    print("\nQuality bins:")
    for k in ("pro", "ok", "poor", "(unscored)"):
        if k in qbin:
            print(f"  {k:>11}: {qbin[k]:>5}")
    print("\nTip: if the bins look off, re-run with --poor / --pro using the")
    print("percentiles above (e.g. set --poor near the 25th percentile).")


if __name__ == "__main__":
    main()
