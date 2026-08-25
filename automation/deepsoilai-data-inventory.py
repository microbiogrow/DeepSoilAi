#!/usr/bin/env python3
"""
DeepSoilAI — Image Inventory Script
Walks MBG-dataset/raw/, parses filenames, outputs inventory.csv

Usage:
    python3 deepsoilai-data-inventory.py

Output:
    /Volumes/MBG-APFS/MBG-dataset/inventory.csv
"""

import os
import re
import csv
from pathlib import Path

RAW_DIR = Path("/Volumes/MBG-APFS/MBG-dataset/raw")
OUT_CSV = RAW_DIR.parent / "inventory.csv"
VIDEO_CSV = RAW_DIR.parent / "videos.csv"

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".tif", ".tiff"}
VIDEO_EXTS = {".mov", ".mp4", ".avi", ".m4v", ".mkv", ".mpg", ".mpeg"}

# Magnification markers in folder or file text, e.g. "400x", "400X total",
# "total mag 400x", "400 x", "400x_total". Restricted to known objective totals
# so dates/other numbers do not get mistaken for magnification.
MAG_MARKER = re.compile(r"(?<!\d)(40|100|200|400)\s*x\b", re.IGNORECASE)

# Matches structured filenames like:
#   1to100Dilution400xtotalReading1FoV32021-12-05-12-49-17.jpg
STRUCTURED = re.compile(
    r"(?P<dilution>\d+to\d+[Dd]ilution)?"
    r".*?(?P<mag>\d+)x[Tt]otal"
    r".*?[Rr]eading(?P<reading>\d+)"
    r".*?[Ff]o[Vv](?P<fov>\d+)"
    r".*?(?P<ts>\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2})",
    re.IGNORECASE,
)

# Fallback: pull known magnification markers if present anywhere in filename/path text.
MAG_ONLY = MAG_MARKER

# Dilution markers in filenames/folders. Normalized to "1:5".
# Keep this intentionally conservative: all current SFW dilution labels are 1:n.
# This avoids false positives from dates/timestamps like 2024-07 or 5-20260605101244.
DILUTION_MARKERS = [
    re.compile(r"(?<!\d)(?P<a>1)\s*to\s*(?P<b>\d{1,5})\s*(?:dilution)?", re.IGNORECASE),
    re.compile(r"(?<!\d)(?P<a>1)\s*:\s*(?P<b>\d{1,5})\s*(?:dilution)?", re.IGNORECASE),
    re.compile(r"(?<!\d)(?P<a>1)\s*[-_]\s*(?P<b>\d{1,5})\s*dilution\b", re.IGNORECASE),
    re.compile(r"\bdilution\s*(?P<a>1)\s*(?:to|:|-|_)\s*(?P<b>\d{1,5})\b", re.IGNORECASE),
]

ORGANISM_KEYWORDS = {
    "bacteria":  ["bacteria", "bacterial", "bact"],
    "fungi":     ["fungi", "fungal", "fungus", "hyphae", "hypha", "hyphal"],
    "protozoa":  ["protozoa", "protozoan", "amoeba", "amoebae", "flagellate", "ciliate"],
    "nematode":  ["nematode", "nematoda"],
    "algae":     ["algae", "alga"],
    "cyst":      ["cyst"],
}

UNCERTAIN_WORDS = [" or ", "maybe", "unknown", "organic material", "possible", "unclear", "?"]


def detect_organisms(text: str) -> str:
    tl = text.lower()
    found = [org for org, kws in ORGANISM_KEYWORDS.items() if any(kw in tl for kw in kws)]
    return "|".join(found)


def flag_uncertain(text: str) -> bool:
    tl = text.lower()
    return any(w in tl for w in UNCERTAIN_WORDS)


def detect_dilution(text: str) -> str:
    for marker in DILUTION_MARKERS:
        m = marker.search(text)
        if not m:
            continue
        denominator = int(m.group("b"))
        if denominator > 0:
            return f"1:{denominator}"
    return ""


def parse_filename(stem: str, folder_name: str, folder_parts) -> dict:
    row = dict(mag="", dilution="", reading="", fov="", timestamp="",
               organism_hint="", organism_hint_uncertain="")

    m = STRUCTURED.search(stem)
    if m:
        row["mag"]      = (m.group("mag") + "x") if m.group("mag") else ""
        row["dilution"] = detect_dilution(m.group("dilution") or "")
        row["reading"]  = m.group("reading") or ""
        row["fov"]      = m.group("fov") or ""
        ts = m.group("ts") or ""
        if ts:
            p = ts.split("-")
            row["timestamp"] = f"{p[0]}-{p[1]}-{p[2]} {p[3]}:{p[4]}:{p[5]}" if len(p) == 6 else ts
    else:
        mm = MAG_ONLY.search(stem)
        if mm:
            row["mag"] = mm.group(1) + "x"

    # Fallback: magnification from any folder/path component containing known mag text.
    if not row["mag"]:
        for part in folder_parts:
            fm = MAG_MARKER.search(part)
            if fm:
                row["mag"] = fm.group(1) + "x"
                break

    combined = f"{stem} {folder_name} {' '.join(folder_parts)}"
    if not row["dilution"]:
        row["dilution"] = detect_dilution(combined)
    row["organism_hint"]           = detect_organisms(combined)
    row["organism_hint_uncertain"] = "TRUE" if flag_uncertain(combined) else ""
    return row


def main():
    if not RAW_DIR.exists():
        print(f"ERROR: {RAW_DIR} does not exist. Check the path.")
        return

    rows = []
    videos = []
    for root, dirs, files in os.walk(RAW_DIR):
        dirs.sort()
        folder_path = Path(root)
        rel_folder  = folder_path.relative_to(RAW_DIR)
        parts       = rel_folder.parts
        sample      = parts[0] if parts else "(root)"

        for fname in sorted(files):
            ext = Path(fname).suffix.lower()
            full_path = folder_path / fname
            rel_path  = full_path.relative_to(RAW_DIR.parent)

            if ext in VIDEO_EXTS:
                parsed = parse_filename(Path(fname).stem, folder_path.name, parts)
                videos.append({
                    "path":              str(rel_path),
                    "filename":          fname,
                    "sample":            sample,
                    "folder":            str(rel_folder) if str(rel_folder) != "." else "(root)",
                    "mag":               parsed["mag"],
                    "dilution":          parsed["dilution"],
                    "timestamp":         parsed["timestamp"],
                    "scene_group_id":    f"video:{Path(fname).stem}",
                    "capture_role":      "focus_z_series",
                    "extraction_status": "",
                    "notes":             "",
                })
                continue
            if ext not in IMAGE_EXTS:
                continue

            parsed = parse_filename(Path(fname).stem, folder_path.name, parts)

            rows.append({
                "path":                    str(rel_path),
                "filename":                fname,
                "sample":                  sample,
                "folder":                  str(rel_folder) if str(rel_folder) != "." else "(root)",
                "mag":                     parsed["mag"],
                "dilution":                parsed["dilution"],
                "reading":                 parsed["reading"],
                "fov":                     parsed["fov"],
                "timestamp":               parsed["timestamp"],
                "organism_hint":           parsed["organism_hint"],
                "organism_hint_uncertain": parsed["organism_hint_uncertain"],
                # ---- focus-depth grouping (filled by later grouping pass/manual review) ----
                "scene_group_id": "",   # same FoV/scene captured at different focus depths
                "capture_sequence": "", # optional order within a focus-depth group
                # ---- auto-filled later by deepsoilai-sharpness.py ----
                "sharpness": "",   # variance-of-Laplacian score
                "quality":   "",   # poor | ok | pro  (auto from sharpness, or manual)
                # ---- fill these in manually (or via a later triage pass) ----
                "density":   "",   # sparse | medium | rich
                "has_scale": "",   # TRUE | FALSE
                "notes":     "",
            })

    fieldnames = [
        "path", "filename", "sample", "folder",
        "mag", "dilution", "reading", "fov", "timestamp",
        "organism_hint", "organism_hint_uncertain",
        "scene_group_id", "capture_sequence",
        "sharpness", "quality", "density", "has_scale", "notes",
    ]
    with open(OUT_CSV, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    if videos:
        with open(VIDEO_CSV, "w", newline="", encoding="utf-8") as f:
            vwriter = csv.DictWriter(f, fieldnames=[
                "path", "filename", "sample", "folder",
                "mag", "dilution", "timestamp",
                "scene_group_id", "capture_role", "extraction_status", "notes",
            ])
            vwriter.writeheader()
            vwriter.writerows(videos)

    # ---- summary ----
    print(f"\nDone. {len(rows)} images written to:\n  {OUT_CSV}")
    print(f"      {len(videos)} videos written to:\n  {VIDEO_CSV}\n")

    mags = {}
    for r in rows:
        k = r["mag"] or "unknown"
        mags[k] = mags.get(k, 0) + 1
    print("Magnification breakdown:")
    for k, v in sorted(mags.items()):
        print(f"  {k:>10}: {v:>5} images")

    dilutions = {}
    for r in rows:
        k = r["dilution"] or "unknown"
        dilutions[k] = dilutions.get(k, 0) + 1
    print("\nDilution breakdown:")
    for k, v in sorted(dilutions.items()):
        print(f"  {k:>10}: {v:>5} images")

    orgs = {}
    for r in rows:
        for o in (r["organism_hint"].split("|") if r["organism_hint"] else ["(none)"]):
            orgs[o] = orgs.get(o, 0) + 1
    print("\nOrganism hints:")
    for k, v in sorted(orgs.items()):
        print(f"  {k:>20}: {v:>5} images")

    uncertain = sum(1 for r in rows if r["organism_hint_uncertain"] == "TRUE")
    print(f"\nUncertain labels flagged: {uncertain}")
    print(f"Mag unknown (needs manual fill): {mags.get('unknown', 0)}")


if __name__ == "__main__":
    main()
