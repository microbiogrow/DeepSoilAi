#!/usr/bin/env python3
"""
DeepSoilAI - Extract Cellpose mask instances into review candidates.

This turns one or more Cellpose diameter passes into a candidate table and small
review chips. Cellpose remains a labeling assistant: the output is for human
accept/reject review, not final bacteria counts.

Usage:
    python deepsoilai-extract-cellpose-candidates.py \
      --originals /Volumes/MBG-APFS/MBG-dataset/subsets/manual_400x_bacteria_best \
      --pass d8:/Volumes/MBG-APFS/MBG-dataset/baselines/cellpose_cpsam_manual_400x_bacteria_best_d8 \
      --output /Volumes/MBG-APFS/MBG-dataset/review/cellpose_candidates_manual_400x_d8
"""

import argparse
import csv
import math
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".tif", ".tiff"}


@dataclass
class Detection:
    image_stem: str
    image_file: str
    pass_name: str
    label_id: int
    area_px: int
    centroid_x: float
    centroid_y: float
    x_min: int
    y_min: int
    x_max: int
    y_max: int
    width_px: int
    height_px: int
    equiv_diameter_px: float
    equiv_diameter_um: float
    aspect_ratio: float
    chip_file: str = ""
    group_id: str = ""


@dataclass
class CandidateGroup:
    image_stem: str
    detections: list[Detection] = field(default_factory=list)

    @property
    def centroid_x(self):
        return sum(det.centroid_x for det in self.detections) / len(self.detections)

    @property
    def centroid_y(self):
        return sum(det.centroid_y for det in self.detections) / len(self.detections)

    @property
    def pass_names(self):
        return sorted({det.pass_name for det in self.detections})


def parse_args():
    parser = argparse.ArgumentParser(description="Extract Cellpose candidates into chips and CSV")
    parser.add_argument("--originals", required=True, help="Folder with original images")
    parser.add_argument("--output", required=True, help="Output folder for candidates.csv and chips")
    parser.add_argument(
        "--pass",
        dest="passes",
        action="append",
        required=True,
        help="Diameter pass as name:path, for example d8:/path/to/cellpose_output",
    )
    parser.add_argument("--um-per-px", type=float, default=0.044444, help="400x calibration um/px")
    parser.add_argument("--min-area", type=int, default=8, help="Minimum mask area in pixels")
    parser.add_argument("--max-area", type=int, default=2500, help="Maximum mask area in pixels")
    parser.add_argument("--chip-size", type=int, default=96, help="Square chip size in pixels")
    parser.add_argument("--merge-distance", type=float, default=12.0, help="Centroid distance for cross-pass grouping")
    parser.add_argument("--max-candidates-per-image-pass", type=int, default=120, help="Limit detections kept per image/pass after area filtering")
    parser.add_argument("--max-chips", type=int, default=240, help="Maximum chips to write for quick review")
    parser.add_argument("--contact-thumb", type=int, default=160, help="Contact sheet thumbnail size")
    parser.add_argument("--contact-cols", type=int, default=6, help="Contact sheet columns")
    parser.add_argument("--contact-limit", type=int, default=180, help="Maximum chips on contact sheet")
    return parser.parse_args()


def parse_passes(pass_args):
    parsed = []
    for item in pass_args:
        if ":" not in item:
            raise SystemExit(f"Invalid --pass value, expected name:path: {item}")
        name, path = item.split(":", 1)
        name = name.strip()
        if not name:
            raise SystemExit(f"Invalid --pass name: {item}")
        parsed.append((name, Path(path)))
    return parsed


def original_index(original_dir):
    return {
        path.stem: path
        for path in sorted(original_dir.iterdir())
        if path.is_file() and path.suffix.lower() in IMAGE_EXTS
    }


def load_mask(mask_path):
    with Image.open(mask_path) as image:
        if image.mode in {"I", "I;16", "L"}:
            return np.asarray(image)
        arr = np.asarray(image.convert("RGB"))
    nonblack = np.any(arr > 0, axis=2)
    return nonblack.astype(np.uint16)


def find_mask(pass_dir, image_stem):
    candidates = [
        pass_dir / f"{image_stem}_cp_masks.png",
        pass_dir / f"{image_stem}_masks.png",
    ]
    for path in candidates:
        if path.exists():
            return path
    matches = sorted(pass_dir.glob(f"{image_stem}*cp_masks.png"))
    return matches[0] if matches else None


def detections_from_mask(mask, image_stem, image_file, pass_name, um_per_px, min_area, max_area):
    labels = np.unique(mask)
    detections = []
    for label_id in labels:
        if int(label_id) == 0:
            continue
        ys, xs = np.where(mask == label_id)
        area = int(len(xs))
        if area < min_area or area > max_area:
            continue
        x_min = int(xs.min())
        x_max = int(xs.max())
        y_min = int(ys.min())
        y_max = int(ys.max())
        width = x_max - x_min + 1
        height = y_max - y_min + 1
        equiv_diameter_px = 2.0 * math.sqrt(area / math.pi)
        detections.append(
            Detection(
                image_stem=image_stem,
                image_file=image_file,
                pass_name=pass_name,
                label_id=int(label_id),
                area_px=area,
                centroid_x=float(xs.mean()),
                centroid_y=float(ys.mean()),
                x_min=x_min,
                y_min=y_min,
                x_max=x_max,
                y_max=y_max,
                width_px=width,
                height_px=height,
                equiv_diameter_px=equiv_diameter_px,
                equiv_diameter_um=equiv_diameter_px * um_per_px,
                aspect_ratio=max(width, height) / max(1, min(width, height)),
            )
        )
    return detections


def prioritize_detections(detections, max_count):
    if max_count <= 0 or len(detections) <= max_count:
        return detections
    # Prefer compact, bacteria-scale candidates and avoid very elongated/large debris first.
    return sorted(detections, key=lambda det: (det.aspect_ratio, abs(det.equiv_diameter_px - 8), det.area_px))[:max_count]


def group_detections(detections, merge_distance):
    groups = []
    for det in detections:
        best_group = None
        best_distance = None
        for group in groups:
            if group.image_stem != det.image_stem:
                continue
            distance = math.hypot(det.centroid_x - group.centroid_x, det.centroid_y - group.centroid_y)
            if distance <= merge_distance and (best_distance is None or distance < best_distance):
                best_group = group
                best_distance = distance
        if best_group is None:
            best_group = CandidateGroup(image_stem=det.image_stem)
            groups.append(best_group)
        best_group.detections.append(det)

    for index, group in enumerate(groups, start=1):
        group_id = f"{group.image_stem}_g{index:04d}"
        for det in group.detections:
            det.group_id = group_id
    return groups


def crop_box(det, image_size, chip_size):
    width, height = image_size
    half = chip_size // 2
    cx = int(round(det.centroid_x))
    cy = int(round(det.centroid_y))
    left = max(0, cx - half)
    top = max(0, cy - half)
    right = min(width, left + chip_size)
    bottom = min(height, top + chip_size)
    left = max(0, right - chip_size)
    top = max(0, bottom - chip_size)
    return left, top, right, bottom


def write_chip(original_path, det, chips_dir, chip_size):
    with Image.open(original_path) as image:
        image = image.convert("RGB")
        left, top, right, bottom = crop_box(det, image.size, chip_size)
        chip = image.crop((left, top, right, bottom))
    draw = ImageDraw.Draw(chip)
    draw.rectangle(
        (det.x_min - left, det.y_min - top, det.x_max - left, det.y_max - top),
        outline="red",
        width=2,
    )
    chip_name = f"{det.group_id}_{det.pass_name}_label{det.label_id}.jpg"
    chip_path = chips_dir / chip_name
    chip.save(chip_path, quality=94)
    det.chip_file = f"chips/{chip_name}"


def write_csv(path, rows, fieldnames):
    with open(path, "w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)


def review_key(image_file, pass_name, label_id):
    return f"{image_file}|{pass_name}|{label_id}"


def existing_reviews(candidates_path):
    if not candidates_path.exists():
        return {}
    with open(candidates_path, newline="", encoding="utf-8") as handle:
        reader = csv.DictReader(handle)
        reviews = {}
        for row in reader:
            key = review_key(row.get("image_file", ""), row.get("pass_name", ""), row.get("label_id", ""))
            reviews[key] = {
                "review_label": row.get("review_label", ""),
                "review_notes": row.get("review_notes", ""),
            }
        return reviews


def make_contact_sheet(chip_paths, output_path, thumb, cols, limit):
    chip_paths = chip_paths[:limit]
    if not chip_paths:
        return
    label_h = 34
    rows = (len(chip_paths) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * thumb, rows * (thumb + label_h)), "white")
    draw = ImageDraw.Draw(sheet)
    for index, path in enumerate(chip_paths):
        row = index // cols
        col = index % cols
        x = col * thumb
        y = row * (thumb + label_h)
        with Image.open(path) as image:
            image = image.convert("RGB")
            image.thumbnail((thumb, thumb))
            sheet.paste(image, (x + (thumb - image.width) // 2, y + (thumb - image.height) // 2))
        draw.text((x + 4, y + thumb + 4), path.stem[:28], fill="black")
    sheet.save(output_path, quality=92)


def balanced_chip_detections(detections, max_chips):
    if max_chips <= 0 or len(detections) <= max_chips:
        return detections
    by_image = {}
    for det in detections:
        by_image.setdefault(det.image_stem, []).append(det)
    for image_detections in by_image.values():
        image_detections.sort(key=lambda det: (det.aspect_ratio, abs(det.equiv_diameter_px - 8), det.area_px))

    selected = []
    image_names = sorted(by_image)
    index = 0
    while len(selected) < max_chips:
        added = False
        for image_name in image_names:
            image_detections = by_image[image_name]
            if index < len(image_detections):
                selected.append(image_detections[index])
                added = True
                if len(selected) >= max_chips:
                    break
        if not added:
            break
        index += 1
    return selected


def main():
    args = parse_args()
    original_dir = Path(args.originals)
    output_dir = Path(args.output)
    chips_dir = output_dir / "chips"
    output_dir.mkdir(parents=True, exist_ok=True)
    chips_dir.mkdir(parents=True, exist_ok=True)

    originals = original_index(original_dir)
    passes = parse_passes(args.passes)
    all_detections = []
    missing_masks = []

    for pass_name, pass_dir in passes:
        for image_stem, original_path in originals.items():
            mask_path = find_mask(pass_dir, image_stem)
            if mask_path is None:
                missing_masks.append(f"{pass_name}:{image_stem}")
                continue
            mask = load_mask(mask_path)
            detections = detections_from_mask(
                    mask,
                    image_stem,
                    original_path.name,
                    pass_name,
                    args.um_per_px,
                    args.min_area,
                    args.max_area,
                )
            all_detections.extend(prioritize_detections(detections, args.max_candidates_per_image_pass))

    groups = group_detections(all_detections, args.merge_distance)
    reviews = existing_reviews(output_dir / "candidates.csv")
    chip_paths = []
    for det in balanced_chip_detections(all_detections, args.max_chips):
        write_chip(originals[det.image_stem], det, chips_dir, args.chip_size)
        chip_paths.append(output_dir / det.chip_file)

    candidate_rows = []
    for det in all_detections:
        review = reviews.get(review_key(det.image_file, det.pass_name, str(det.label_id)), {})
        candidate_rows.append(
            {
                "group_id": det.group_id,
                "image_file": det.image_file,
                "pass_name": det.pass_name,
                "label_id": det.label_id,
                "area_px": det.area_px,
                "equiv_diameter_px": f"{det.equiv_diameter_px:.2f}",
                "equiv_diameter_um": f"{det.equiv_diameter_um:.3f}",
                "aspect_ratio": f"{det.aspect_ratio:.2f}",
                "centroid_x": f"{det.centroid_x:.1f}",
                "centroid_y": f"{det.centroid_y:.1f}",
                "bbox": f"{det.x_min},{det.y_min},{det.x_max},{det.y_max}",
                "chip_file": det.chip_file,
                "review_label": review.get("review_label", ""),
                "review_notes": review.get("review_notes", ""),
            }
        )
    write_csv(
        output_dir / "candidates.csv",
        candidate_rows,
        [
            "group_id",
            "image_file",
            "pass_name",
            "label_id",
            "area_px",
            "equiv_diameter_px",
            "equiv_diameter_um",
            "aspect_ratio",
            "centroid_x",
            "centroid_y",
            "bbox",
            "chip_file",
            "review_label",
            "review_notes",
        ],
    )

    group_rows = []
    for group in groups:
        detections = group.detections
        diameters = [det.equiv_diameter_um for det in detections]
        areas = [det.area_px for det in detections]
        group_rows.append(
            {
                "group_id": detections[0].group_id,
                "image_file": detections[0].image_file,
                "pass_count": len(group.pass_names),
                "passes": ";".join(group.pass_names),
                "detections": len(detections),
                "mean_diameter_um": f"{sum(diameters) / len(diameters):.3f}",
                "max_area_px": max(areas),
                "centroid_x": f"{group.centroid_x:.1f}",
                "centroid_y": f"{group.centroid_y:.1f}",
                "review_label": "",
                "review_notes": "",
            }
        )
    write_csv(
        output_dir / "candidate_groups.csv",
        group_rows,
        [
            "group_id",
            "image_file",
            "pass_count",
            "passes",
            "detections",
            "mean_diameter_um",
            "max_area_px",
            "centroid_x",
            "centroid_y",
            "review_label",
            "review_notes",
        ],
    )

    make_contact_sheet(
        chip_paths,
        output_dir / "candidate_chips_contact_sheet.jpg",
        args.contact_thumb,
        args.contact_cols,
        args.contact_limit,
    )

    print(f"Original images: {len(originals)}")
    print(f"Passes: {', '.join(name for name, _ in passes)}")
    print(f"Detections: {len(all_detections)}")
    print(f"Merged candidate groups: {len(groups)}")
    print(f"Output folder: {output_dir}")
    print(f"Candidates CSV: {output_dir / 'candidates.csv'}")
    print(f"Groups CSV: {output_dir / 'candidate_groups.csv'}")
    print(f"Contact sheet: {output_dir / 'candidate_chips_contact_sheet.jpg'}")
    if missing_masks:
        print(f"Missing masks: {len(missing_masks)}")
        for item in missing_masks[:12]:
            print(f"  {item}")


if __name__ == "__main__":
    main()