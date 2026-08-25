#!/usr/bin/env python3
"""
DeepSoilAI — Select image subsets from inventory.csv

Default: select Phase 1 bacteria baseline candidates (400x, ok/pro quality) while
preferring bacteria-like organism hints and excluding uncertain labels when requested.
Writes a subset CSV and optionally creates a symlink review folder.

Usage:
    python deepsoilai-select-subset.py
    python deepsoilai-select-subset.py --mag 400x --quality ok,pro --limit 150 --link
    python deepsoilai-select-subset.py --mag 400x --quality ok,pro --organism-hint bacteria --exclude-uncertain --limit 120
    python deepsoilai-select-subset.py --mag 100x --quality ok,pro --out fungi_protozoa_review.csv
"""

import argparse
import csv
import os
from pathlib import Path

DATASET_DIR = Path("/Volumes/MBG-APFS/MBG-dataset")
INVENTORY_CSV = DATASET_DIR / "inventory.csv"
SUBSETS_DIR = DATASET_DIR / "subsets"


def parse_args():
    parser = argparse.ArgumentParser(description="Select DeepSoilAI image subsets")
    parser.add_argument("--mag", default="400x", help="Magnification to select, e.g. 400x")
    parser.add_argument("--quality", default="ok,pro", help="Comma list: pro,ok,poor")
    parser.add_argument("--dilution", default="", help="Optional dilution filter, e.g. 1:5")
    parser.add_argument("--organism-hint", default="", help="Optional organism hint filter, e.g. bacteria")
    parser.add_argument("--exclude-uncertain", action="store_true", help="Exclude rows flagged as uncertain")
    parser.add_argument("--limit", type=int, default=0, help="Optional max images; 0 = no limit")
    parser.add_argument("--out", default="", help="Output CSV filename under subsets/")
    parser.add_argument("--link", action="store_true", help="Create symlinks for visual review")
    return parser.parse_args()


def has_hint(row, hint):
    text = (row.get("organism_hint") or "").lower()
    return hint.lower() in text


def sort_key(row):
    # Prefer bacteria-like, pro/ok, then sharper first, then stable path order.
    quality_rank = {"pro": 0, "ok": 1, "poor": 2}.get(row.get("quality", ""), 9)
    bacteria_like = 0 if has_hint(row, "bacteria") or has_hint(row, "bacilli") or has_hint(row, "cocci") else 1
    try:
        sharpness = float(row.get("sharpness") or 0)
    except ValueError:
        sharpness = 0
    return (bacteria_like, quality_rank, -sharpness, row["path"])


def safe_name(index, row):
    rel = Path(row["path"])
    stem = rel.stem[:80].replace("/", "_")
    suffix = rel.suffix.lower()
    return f"{index:04d}_{row.get('mag') or 'unknown'}_{row.get('quality') or 'unscored'}_{stem}{suffix}"


def main():
    args = parse_args()
    if not INVENTORY_CSV.exists():
        raise SystemExit(f"ERROR: {INVENTORY_CSV} not found. Run inventory + sharpness first.")

    qualities = {q.strip() for q in args.quality.split(",") if q.strip()}
    with open(INVENTORY_CSV, newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
        fieldnames = rows[0].keys() if rows else []

    selected = []
    for row in rows:
        if row.get("mag") != args.mag:
            continue
        if qualities and row.get("quality") not in qualities:
            continue
        if args.dilution and row.get("dilution") != args.dilution:
            continue
        if args.organism_hint and not has_hint(row, args.organism_hint):
            continue
        if args.exclude_uncertain and str(row.get("organism_hint_uncertain", "")).lower() in {"1", "true", "yes", "y"}:
            continue
        selected.append(row)

    selected.sort(key=sort_key)
    if args.limit > 0:
        selected = selected[:args.limit]

    SUBSETS_DIR.mkdir(parents=True, exist_ok=True)
    out_name = args.out or f"phase1_{args.mag}_{'_'.join(sorted(qualities))}_review.csv"
    out_csv = SUBSETS_DIR / out_name
    with open(out_csv, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(selected)

    print(f"Selected {len(selected)} images")
    print(f"Subset CSV: {out_csv}")

    if args.link:
        link_dir = SUBSETS_DIR / out_csv.stem
        link_dir.mkdir(parents=True, exist_ok=True)
        created = 0
        for index, row in enumerate(selected, 1):
            source = DATASET_DIR / row["path"]
            dest = link_dir / safe_name(index, row)
            if dest.exists() or dest.is_symlink():
                continue
            try:
                os.symlink(source, dest)
                created += 1
            except FileExistsError:
                pass
        print(f"Review symlinks: {link_dir} ({created} created)")

    qbin = {}
    for row in selected:
        qbin[row.get("quality") or "(blank)"] = qbin.get(row.get("quality") or "(blank)", 0) + 1
    print("Quality in subset:")
    for key in sorted(qbin):
        print(f"  {key:>8}: {qbin[key]}")


if __name__ == "__main__":
    main()
