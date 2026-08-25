#!/usr/bin/env python3
"""
DeepSoilAI — Make a contact sheet from Cellpose output images

Usage:
    python deepsoilai-contact-sheet.py \
      --input /Volumes/MBG-APFS/MBG-dataset/baselines/cellpose_cpsam_400x_25_test \
      --output /Volumes/MBG-APFS/MBG-dataset/baselines/cellpose_cpsam_400x_25_test/contact_sheet.jpg
"""

import argparse
from pathlib import Path
from PIL import Image, ImageDraw

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".tif", ".tiff"}


def parse_args():
    parser = argparse.ArgumentParser(description="Create contact sheet for Cellpose review")
    parser.add_argument("--input", required=True, help="Folder with Cellpose output images")
    parser.add_argument("--output", required=True, help="Output contact sheet path")
    parser.add_argument("--thumb", type=int, default=320, help="Thumbnail size")
    parser.add_argument("--cols", type=int, default=4, help="Number of columns")
    parser.add_argument("--limit", type=int, default=40, help="Max images to include")
    return parser.parse_args()


def prefer_review_images(paths):
    lower = [(p.name.lower(), p) for p in paths]
    preferred = [p for name, p in lower if "outline" in name or "outlines" in name]
    if preferred:
        return preferred
    preferred = [p for name, p in lower if "mask" in name or "cp_masks" in name]
    if preferred:
        return preferred
    return [p for _, p in lower]


def main():
    args = parse_args()
    input_dir = Path(args.input)
    output_path = Path(args.output)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    paths = [p for p in sorted(input_dir.iterdir()) if p.suffix.lower() in IMAGE_EXTS]
    paths = prefer_review_images(paths)[: args.limit]
    if not paths:
        raise SystemExit(f"No images found in {input_dir}")

    thumb = args.thumb
    label_h = 40
    cols = max(1, args.cols)
    rows = (len(paths) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * thumb, rows * (thumb + label_h)), "white")
    draw = ImageDraw.Draw(sheet)

    for idx, path in enumerate(paths):
        row = idx // cols
        col = idx % cols
        x = col * thumb
        y = row * (thumb + label_h)
        with Image.open(path) as im:
            im = im.convert("RGB")
            im.thumbnail((thumb, thumb))
            xoff = x + (thumb - im.width) // 2
            yoff = y + (thumb - im.height) // 2
            sheet.paste(im, (xoff, yoff))
        label = path.name[:42]
        draw.text((x + 4, y + thumb + 4), label, fill="black")

    sheet.save(output_path, quality=92)
    print(f"Included {len(paths)} images")
    print(f"Contact sheet: {output_path}")


if __name__ == "__main__":
    main()
