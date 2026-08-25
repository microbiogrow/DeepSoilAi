#!/usr/bin/env python3
"""
DeepSoilAI — Folder-level magnification assignment tool
Step 1: Run with --list  -> prints folders + image counts, writes folders-to-tag.csv
Step 2: Open folders-to-tag.csv, fill in the 'mag' column (e.g. 400x, 100x, 40x)
Step 3: Run with --apply -> reads folders-to-tag.csv, updates inventory.csv

Usage:
    python3 deepsoilai-mag-assign.py --list
    python3 deepsoilai-mag-assign.py --apply
"""

import sys
import csv
from pathlib import Path
from collections import defaultdict

DATASET_DIR     = Path("/Volumes/MBG-APFS/MBG-dataset")
INVENTORY_CSV   = DATASET_DIR / "inventory.csv"
FOLDERS_CSV     = DATASET_DIR / "folders-to-tag.csv"

VALID_MAGS = {"400x", "200x", "100x", "40x", ""}


def cmd_list():
    if not INVENTORY_CSV.exists():
        print(f"ERROR: {INVENTORY_CSV} not found. Run deepsoilai-data-inventory.py first.")
        sys.exit(1)

    folder_counts   = defaultdict(int)
    folder_mags     = {}          # already-assigned mags (keep them)
    folder_orgs     = defaultdict(set)

    with open(INVENTORY_CSV, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            folder = row["folder"]
            folder_counts[folder] += 1
            if row["mag"]:
                folder_mags[folder] = row["mag"]
            if row["organism_hint"]:
                for o in row["organism_hint"].split("|"):
                    folder_orgs[folder].add(o)

    # Sort: unknowns first so they're easy to fill in
    unknown_folders = sorted(
        [f for f in folder_counts if f not in folder_mags],
        key=lambda x: x.lower()
    )
    known_folders = sorted(
        [f for f in folder_counts if f in folder_mags],
        key=lambda x: x.lower()
    )

    rows = []
    for folder in unknown_folders + known_folders:
        rows.append({
            "folder":         folder,
            "image_count":    folder_counts[folder],
            "mag":            folder_mags.get(folder, ""),   # fill this in
            "organism_hints": "|".join(sorted(folder_orgs[folder])),
            "already_set":    "YES" if folder in folder_mags else "",
        })

    with open(FOLDERS_CSV, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["folder", "image_count", "mag",
                                                "organism_hints", "already_set"])
        writer.writeheader()
        writer.writerows(rows)

    unknown_count = len(unknown_folders)
    known_count   = len(known_folders)
    total_images_unknown = sum(folder_counts[f] for f in unknown_folders)

    print(f"\nFolders written to:\n  {FOLDERS_CSV}\n")
    print(f"  Folders needing mag:  {unknown_count}  ({total_images_unknown} images)")
    print(f"  Folders already set:  {known_count}")
    print(f"\nNext: open folders-to-tag.csv, fill in the 'mag' column for each folder.")
    print("      Valid values: 400x  200x  100x  40x  (leave blank to skip)")
    print("Then run:  python3 deepsoilai-mag-assign.py --apply\n")

    # Also print to terminal for quick reference
    print(f"{'FOLDER':<55} {'COUNT':>6}  MAG (fill in)")
    print("-" * 72)
    for r in rows:
        if not r["already_set"]:
            print(f"  {r['folder']:<53} {r['image_count']:>6}  ___")


def cmd_apply():
    if not FOLDERS_CSV.exists():
        print(f"ERROR: {FOLDERS_CSV} not found. Run --list first.")
        sys.exit(1)

    # Build folder -> mag mapping from the filled-in CSV
    folder_mag = {}
    skipped = []
    with open(FOLDERS_CSV, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            mag = row["mag"].strip()
            if mag and mag not in VALID_MAGS:
                print(f"WARNING: invalid mag '{mag}' for folder '{row['folder']}' — skipping.")
                skipped.append(row["folder"])
                continue
            folder_mag[row["folder"]] = mag

    # Read inventory, patch mag where blank and folder_mag has a value
    rows = []
    patched = 0
    with open(INVENTORY_CSV, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        fieldnames = reader.fieldnames
        for row in reader:
            if not row["mag"] and folder_mag.get(row["folder"]):
                row["mag"] = folder_mag[row["folder"]]
                patched += 1
            rows.append(row)

    with open(INVENTORY_CSV, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    remaining = sum(1 for r in rows if not r["mag"])
    print(f"\nDone. Patched {patched} rows.")
    print(f"Remaining mag-unknown: {remaining}")
    if skipped:
        print(f"Skipped folders (invalid mag value): {skipped}")

    # Updated mag breakdown
    mags = {}
    for r in rows:
        k = r["mag"] or "unknown"
        mags[k] = mags.get(k, 0) + 1
    print("\nUpdated magnification breakdown:")
    for k, v in sorted(mags.items()):
        print(f"  {k:>10}: {v:>5} images")


if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in ("--list", "--apply"):
        print(__doc__)
        sys.exit(1)

    if sys.argv[1] == "--list":
        cmd_list()
    else:
        cmd_apply()
