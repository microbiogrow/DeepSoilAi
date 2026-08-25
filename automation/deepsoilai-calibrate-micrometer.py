#!/usr/bin/env python3
"""
DeepSoilAI — Compute µm/px per objective from stage-micrometer stills

Reads calibration/<mag>/*.{jpg,png,tif} (e.g. 40x, 100x, 200x, 400x), detects the
spacing between micrometer lines by 1D autocorrelation of the row/column intensity
profile, and writes calibration/um_per_px.csv plus a per-objective summary.

Runtime note: execute the local Mac Documents copy inside the existing Python virtualenv
(cellpose-env or deepsoilai-env). Do not run this against the remote homeLab server copy.
The script lives locally in Documents; the microscope data lives on the APFS disk.

Assumes a 1mm / 100Div × 0.01mm stage micrometer => 10 µm between adjacent lines
(override with --um-per-division).

Usage:
    source /path/to/cellpose-env/bin/activate
    cd ~/Documents/path/to/the/local/script/folder
    python deepsoilai-calibrate-micrometer.py --calibration-dir /Volumes/MBG-APFS/MBG-dataset/calibration
    python deepsoilai-calibrate-micrometer.py --min-spacing-px 12
    python deepsoilai-calibrate-micrometer.py --manual-measure 400x:10:1234 --manual-measure 100x:10:312
    python deepsoilai-calibrate-micrometer.py --touptek-resolution 400x:12285714.29
    python deepsoilai-calibrate-micrometer.py --touptek-resolution 400x:12285714.29 --include-auto-with-overrides
    python deepsoilai-calibrate-micrometer.py --um-per-division 10
"""

import argparse
import csv
import statistics
from pathlib import Path

DEFAULT_CAL_DIR = Path("/Volumes/MBG-APFS/MBG-dataset/calibration")
IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".tif", ".tiff"}
MAGS = ["40x", "100x", "200x", "400x"]
MIN_CONFIDENCE = 0.30


def load_runtime_dependencies():
    global np, Image
    import numpy as np
    from PIL import Image


def parse_args():
    parser = argparse.ArgumentParser(description="Compute µm/px from micrometer stills")
    parser.add_argument("--calibration-dir", default=str(DEFAULT_CAL_DIR), help="Root calibration/ folder")
    parser.add_argument("--um-per-division", type=float, default=10.0, help="µm between adjacent lines")
    parser.add_argument("--min-spacing-px", type=int, default=12, help="Smallest valid spacing between micrometer lines")
    parser.add_argument("--max-spacing-px", type=int, default=0, help="Largest valid spacing; 0 = one third of image axis")
    parser.add_argument(
        "--manual-measure",
        action="append",
        default=[],
        metavar="MAG:DIVISIONS:PIXELS",
        help="Manual calibration override, e.g. 400x:10:1234 means 10 micrometer divisions span 1234 px",
    )
    parser.add_argument(
        "--touptek-resolution",
        action="append",
        default=[],
        metavar="MAG:PIXELS_PER_METER",
        help="ToupTek resolution value, e.g. 400x:12285714.29 from Pixel/Meter",
    )
    parser.add_argument(
        "--include-auto-with-overrides",
        action="store_true",
        help="Also run auto-detection for magnifications with manual/ToupTek overrides. Defaults to skipping those auto rows.",
    )
    parser.add_argument("--out", default="", help="Output CSV (defaults to <calibration-dir>/um_per_px.csv)")
    return parser.parse_args()


def parse_manual_measures(values, um_per_division):
    rows = []
    for value in values:
        try:
            mag, divisions_text, pixels_text = value.split(":")
            divisions = float(divisions_text)
            pixels = float(pixels_text)
        except ValueError as exc:
            raise SystemExit(f"ERROR: manual measure must be MAG:DIVISIONS:PIXELS, got {value!r}") from exc
        if mag not in MAGS:
            raise SystemExit(f"ERROR: manual measure mag must be one of {', '.join(MAGS)}, got {mag!r}")
        if divisions <= 0 or pixels <= 0:
            raise SystemExit(f"ERROR: divisions and pixels must be positive in {value!r}")
        um_per_px = (divisions * um_per_division) / pixels
        rows.append({
            "mag": mag,
            "file": "manual",
            "axis": "manual",
            "method": "manual_span",
            "line_spacing_px": round(pixels / divisions, 3),
            "um_per_px": round(um_per_px, 6),
            "confidence": 1.0,
            "status": "manual",
        })
    return rows


def parse_touptek_resolutions(values):
    rows = []
    for value in values:
        try:
            mag, pixels_per_meter_text = value.split(":")
            pixels_per_meter = float(pixels_per_meter_text)
        except ValueError as exc:
            raise SystemExit(f"ERROR: ToupTek resolution must be MAG:PIXELS_PER_METER, got {value!r}") from exc
        if mag not in MAGS:
            raise SystemExit(f"ERROR: ToupTek resolution mag must be one of {', '.join(MAGS)}, got {mag!r}")
        if pixels_per_meter <= 0:
            raise SystemExit(f"ERROR: pixels per meter must be positive in {value!r}")
        um_per_px = 1_000_000 / pixels_per_meter
        rows.append({
            "mag": mag,
            "file": "touptek",
            "axis": "software",
            "method": "touptek_pixel_per_meter",
            "line_spacing_px": round(10 / um_per_px, 3),
            "um_per_px": round(um_per_px, 6),
            "confidence": 1.0,
            "status": "manual",
        })
    return rows


def smooth_profile(profile, window):
    if window <= 1:
        return profile
    kernel = np.ones(window, dtype=np.float32) / window
    return np.convolve(profile, kernel, mode="same")


def center_runs(mask, signal):
    centers = []
    start = None
    for index, value in enumerate(mask):
        if value and start is None:
            start = index
        elif not value and start is not None:
            stop = index
            weights = signal[start:stop]
            positions = np.arange(start, stop)
            if weights.sum() > 0:
                centers.append(float(np.average(positions, weights=weights)))
            else:
                centers.append((start + stop - 1) / 2)
            start = None
    if start is not None:
        stop = len(mask)
        weights = signal[start:stop]
        positions = np.arange(start, stop)
        if weights.sum() > 0:
            centers.append(float(np.average(positions, weights=weights)))
        else:
            centers.append((start + stop - 1) / 2)
    return centers


def peak_spacing(profile, min_spacing_px, max_spacing_px):
    # Micrometer lines are dark in brightfield, so invert the profile and find line centers.
    profile = smooth_profile(profile, max(3, len(profile) // 1000))
    signal = profile.max() - profile
    signal = signal - np.median(signal)
    signal[signal < 0] = 0
    if signal.max() <= 0:
        return None

    for percentile in (99, 97, 95, 92, 90):
        threshold = np.percentile(signal, percentile)
        if threshold <= 0:
            continue
        centers = center_runs(signal >= threshold, signal)
        if len(centers) < 3:
            continue
        distances = np.diff(centers)
        distances = distances[(distances >= min_spacing_px) & (distances <= max_spacing_px)]
        if len(distances) < 2:
            continue
        spacing = float(np.median(distances))
        deviation = float(np.median(np.abs(distances - spacing)))
        confidence = max(0.0, min(1.0, 1.0 - (deviation / spacing))) * min(1.0, len(distances) / 8)
        return spacing, confidence, "peaks"
    return None


def autocorr_spacing(profile, min_spacing_px, max_spacing_px):
    prof = profile - profile.mean()
    n = len(prof)
    if n < 32:
        return None
    fft = np.fft.rfft(prof, n=2 * n)
    ac = np.fft.irfft(fft * np.conj(fft))[:n].real
    if ac[0] <= 0:
        return None
    ac = ac / ac[0]
    segment = ac[min_spacing_px:max_spacing_px]
    if segment.size == 0:
        return None
    peak_idx = int(np.argmax(segment)) + min_spacing_px
    return float(peak_idx), float(ac[peak_idx]), "autocorr"


def detect_line_spacing_px(gray, min_spacing_px, max_spacing_px):
    """Return (axis, spacing_px, confidence) for the most periodic axis."""
    best = None
    for axis_name, profile in (
        ("columns", gray.mean(axis=0)),  # vertical lines => period along x
        ("rows", gray.mean(axis=1)),     # horizontal lines => period along y
    ):
        n = len(profile)
        axis_max_spacing = max_spacing_px or n // 3
        if n < 32 or axis_max_spacing <= min_spacing_px:
            continue
        candidates = [
            peak_spacing(profile, min_spacing_px, axis_max_spacing),
            autocorr_spacing(profile, min_spacing_px, axis_max_spacing),
        ]
        candidates = [candidate for candidate in candidates if candidate is not None]
        if not candidates:
            continue
        spacing_px, confidence, method = max(candidates, key=lambda item: item[1])
        if best is None or confidence > best[2]:
            best = (axis_name, spacing_px, confidence, method)
    return best


def process_image(path, um_per_division, min_spacing_px, max_spacing_px):
    with Image.open(path) as image:
        gray = np.asarray(image.convert("L"), dtype=np.float32)
    detection = detect_line_spacing_px(gray, min_spacing_px, max_spacing_px)
    if detection is None:
        return {"axis": "", "method": "", "line_spacing_px": "", "um_per_px": "", "confidence": "", "status": "no_signal"}
    axis, spacing_px, confidence, method = detection
    near_minimum = spacing_px <= (min_spacing_px * 1.05)
    if near_minimum:
        status = "suspicious_min_spacing"
    else:
        status = "auto" if confidence >= MIN_CONFIDENCE else "low_confidence"
    return {
        "axis": axis,
        "method": method,
        "line_spacing_px": round(spacing_px, 3),
        "um_per_px": round(um_per_division / spacing_px, 6),
        "confidence": round(confidence, 4),
        "status": status,
    }


def main():
    args = parse_args()
    cal_dir = Path(args.calibration_dir)
    if not cal_dir.exists():
        raise SystemExit(f"ERROR: calibration dir not found: {cal_dir}")

    out_csv = Path(args.out) if args.out else cal_dir / "um_per_px.csv"
    override_rows = parse_manual_measures(args.manual_measure, args.um_per_division)
    override_rows.extend(parse_touptek_resolutions(args.touptek_resolution))
    override_mags = {row["mag"] for row in override_rows}
    rows = list(override_rows)

    auto_needed = False
    for mag in MAGS:
        if override_mags and mag in override_mags and not args.include_auto_with_overrides:
            continue
        mag_dir = cal_dir / mag
        if mag_dir.is_dir() and any(path.suffix.lower() in IMAGE_EXTS for path in mag_dir.iterdir()):
            auto_needed = True
            break
    if auto_needed:
        load_runtime_dependencies()

    for mag in MAGS:
        if override_mags and mag in override_mags and not args.include_auto_with_overrides:
            continue
        mag_dir = cal_dir / mag
        if not mag_dir.is_dir():
            continue
        for path in sorted(mag_dir.iterdir()):
            if path.suffix.lower() not in IMAGE_EXTS:
                continue
            result = process_image(path, args.um_per_division, args.min_spacing_px, args.max_spacing_px)
            rows.append({
                "mag": mag,
                "file": path.relative_to(cal_dir).as_posix(),
                **result,
            })

    fieldnames = ["mag", "file", "axis", "method", "line_spacing_px", "um_per_px", "confidence", "status"]
    with open(out_csv, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    print(f"Processed {len(rows)} calibration rows")
    print(f"Output CSV: {out_csv}")
    if override_mags and not args.include_auto_with_overrides:
        skipped = ", ".join(sorted(override_mags))
        print(f"Skipped auto-detection for override magnification(s): {skipped}")
    print()
    print(f"{'mag':>6} {'frames':>7} {'µm/px (median)':>16} {'used':>5} {'low_conf':>9} {'no_signal':>10}")
    for mag in MAGS:
        mag_rows = [r for r in rows if r["mag"] == mag]
        if not mag_rows:
            continue
        good = [float(r["um_per_px"]) for r in mag_rows if r["status"] in {"auto", "manual"}]
        low = sum(1 for r in mag_rows if r["status"] == "low_confidence")
        miss = sum(1 for r in mag_rows if r["status"] == "no_signal")
        median = round(statistics.median(good), 6) if good else "—"
        print(f"{mag:>6} {len(mag_rows):>7} {str(median):>16} {len(good):>5} {low:>9} {miss:>10}")

    medians = []
    for mag in MAGS:
        good = [float(r["um_per_px"]) for r in rows if r["mag"] == mag and r["status"] in {"auto", "manual"}]
        if good:
            medians.append(round(statistics.median(good), 6))
    if len(medians) > 1 and len(set(medians)) == 1:
        print()
        print("WARNING: all objectives produced the same µm/px median. That usually means")
        print("the detector locked onto line thickness/noise instead of micrometer spacing.")
        print("Rerun with a larger --min-spacing-px (try 20, 30, or 40) or inspect the CSV.")

    if any(r["status"] != "auto" for r in rows):
        print()
        print("Review non-auto rows in the CSV. Manual/ToupTek rows are expected when")
        print("auto-detection locks onto line thickness/noise or gives identical objective values.")


if __name__ == "__main__":
    main()
