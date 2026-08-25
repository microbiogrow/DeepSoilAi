#!/usr/bin/env python3
"""
DeepSoilAI — Train a bacteria vs. not-bacteria classifier on curated crops.

Uses a small ResNet18 pretrained on ImageNet, fine-tuned on the curated
positive/negative crops from the dilution d8 review set.

Runs on MPS (Apple GPU) when available, falls back to CPU.

Outputs:
  - accuracy, precision, recall, F1 on held-out validation set
  - a confusion matrix so you can spot labeling issues
  - a saved model checkpoint: curated/dilution_1to100_d8/classifier_checkpoint.pt

Usage:
  source ~/Documents/cellpose-env/bin/activate
  python automation/scripts/deepsoilai-train-classifier.py
"""

import argparse
from collections import Counter
from pathlib import Path

import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import DataLoader, Dataset
from torchvision import models, transforms
from PIL import Image, ImageDraw

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------

def parse_args():
    p = argparse.ArgumentParser(description="Train a bacteria classifier on curated crops")
    p.add_argument("--curated-dir",
                   default="/Volumes/MBG-APFS/MBG-dataset/curated/dilution_1to100_d8_context",
                   help="Curated dataset folder with positive/ and negative/ subdirs")
    p.add_argument("--batch-size", type=int, default=32, help="Training batch size")
    p.add_argument("--epochs", type=int, default=15, help="Number of training epochs")
    p.add_argument("--lr", type=float, default=0.001, help="Learning rate")
    p.add_argument("--val-split", type=float, default=0.20,
                   help="Fraction of data held out for validation")
    p.add_argument("--seed", type=int, default=42, help="Random seed for reproducibility")
    p.add_argument("--num-workers", type=int, default=0, help="DataLoader workers (0 = no multiprocessing)")
    p.add_argument("--originals",
                   default="/Volumes/MBG-APFS/MBG-dataset/subsets/manual_400x_dilution_1to100",
                   help="Folder containing the original full-size source images (for mistake inspection)")
    return p.parse_args()


# ---------------------------------------------------------------------------
# Dataset
# ---------------------------------------------------------------------------

class CuratedCropDataset(Dataset):
    """Loads curated positive/negative crops with labels: 1 = bacteria, 0 = not."""

    def __init__(self, curated_dir: Path, transform=None):
        self.samples = []
        self.transform = transform

        pos_dir = curated_dir / "positive"
        neg_dir = curated_dir / "negative"

        for path in sorted(pos_dir.glob("*.jpg")) + sorted(pos_dir.glob("*.png")):
            self.samples.append((path, 1))

        for path in sorted(neg_dir.glob("*.jpg")) + sorted(neg_dir.glob("*.png")):
            self.samples.append((path, 0))

    def __len__(self):
        return len(self.samples)

    def __getitem__(self, idx):
        path, label = self.samples[idx]
        image = Image.open(path).convert("RGB")
        if self.transform:
            image = self.transform(image)
        return image, label


# ---------------------------------------------------------------------------
# Training helpers
# ---------------------------------------------------------------------------

def train_one_epoch(model, loader, optimizer, criterion, device):
    model.train()
    running_loss = 0.0
    correct = 0
    total = 0
    for images, labels in loader:
        images, labels = images.to(device), labels.to(device).float()
        optimizer.zero_grad()
        outputs = model(images).squeeze(1)
        loss = criterion(outputs, labels)
        loss.backward()
        optimizer.step()
        running_loss += loss.item() * images.size(0)
        preds = (torch.sigmoid(outputs) >= 0.5).long()
        correct += (preds == labels.long()).sum().item()
        total += labels.size(0)
    return running_loss / total, correct / total


@torch.no_grad()
def evaluate(model, loader, criterion, device):
    model.eval()
    running_loss = 0.0
    correct = 0
    total = 0
    all_labels = []
    all_preds = []
    for images, labels in loader:
        images, labels = images.to(device), labels.to(device).float()
        outputs = model(images).squeeze(1)
        loss = criterion(outputs, labels)
        running_loss += loss.item() * images.size(0)
        prob = torch.sigmoid(outputs)
        preds = (prob >= 0.5).long()
        correct += (preds == labels.long()).sum().item()
        total += labels.size(0)
        all_labels.extend(labels.long().cpu().tolist())
        all_preds.extend(preds.cpu().tolist())
    return running_loss / total, correct / total, all_labels, all_preds


def classification_report(labels, preds):
    from collections import Counter
    tp = sum(1 for l, p in zip(labels, preds) if l == 1 and p == 1)
    fp = sum(1 for l, p in zip(labels, preds) if l == 0 and p == 1)
    tn = sum(1 for l, p in zip(labels, preds) if l == 0 and p == 0)
    fn = sum(1 for l, p in zip(labels, preds) if l == 1 and p == 0)

    precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1 = 2 * precision * recall / (precision + recall) if (precision + recall) > 0 else 0.0

    return {
        "accuracy": (tp + tn) / (tp + tn + fp + fn) if (tp + tn + fp + fn) > 0 else 0.0,
        "precision": precision,
        "recall": recall,
        "f1": f1,
        "tp": tp,
        "fp": fp,
        "tn": tn,
        "fn": fn,
    }


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main():
    args = parse_args()
    torch.manual_seed(args.seed)

    device = torch.device("mps" if torch.backends.mps.is_available() else "cpu")
    print(f"Using device: {device}")

    curated_dir = Path(args.curated_dir)
    if not curated_dir.exists():
        raise SystemExit(f"Curated dir not found: {curated_dir}")

    # --- Transforms ---
    # Resize to 224×224 for ResNet, then standard ImageNet normalization.
    train_transform = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.RandomHorizontalFlip(p=0.5),
        transforms.RandomRotation(degrees=15),
        transforms.ColorJitter(brightness=0.15, contrast=0.15),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406],
                             std=[0.229, 0.224, 0.225]),
    ])
    val_transform = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406],
                             std=[0.229, 0.224, 0.225]),
    ])

    # --- Full dataset ---
    full_dataset = CuratedCropDataset(curated_dir, transform=None)

    # Class balance summary
    pos_count = sum(1 for _, l in full_dataset.samples if l == 1)
    neg_count = sum(1 for _, l in full_dataset.samples if l == 0)
    print(f"Total samples: {len(full_dataset)}  (positive={pos_count}, negative={neg_count})")

    # --- Train / Val split (stratified) ---
    from sklearn.model_selection import train_test_split
    all_paths = [s[0] for s in full_dataset.samples]
    all_labels_list = [s[1] for s in full_dataset.samples]

    train_paths, val_paths, train_labels, val_labels = train_test_split(
        all_paths, all_labels_list,
        test_size=args.val_split,
        random_state=args.seed,
        stratify=all_labels_list,
    )

    # Build split datasets with appropriate transforms
    class SplitDataset(Dataset):
        def __init__(self, paths, labels, transform):
            self.paths = paths
            self.labels = labels
            self.transform = transform

        def __len__(self):
            return len(self.paths)

        def __getitem__(self, idx):
            img = Image.open(self.paths[idx]).convert("RGB")
            if self.transform:
                img = self.transform(img)
            return img, self.labels[idx]

    train_ds = SplitDataset(train_paths, train_labels, train_transform)
    val_ds = SplitDataset(val_paths, val_labels, val_transform)

    print(f"Train: {len(train_ds)}  Val: {len(val_ds)}")
    print(f"Train pos/neg: {sum(train_labels)}/{len(train_labels)-sum(train_labels)}")
    print(f"Val   pos/neg: {sum(val_labels)}/{len(val_labels)-sum(val_labels)}")

    train_loader = DataLoader(train_ds, batch_size=args.batch_size, shuffle=True,
                              num_workers=args.num_workers)
    val_loader = DataLoader(val_ds, batch_size=args.batch_size, shuffle=False,
                            num_workers=args.num_workers)

    # --- Model ---
    model = models.resnet18(weights=models.ResNet18_Weights.IMAGENET1K_V1)
    # Replace final fc layer with a single-output binary classifier
    in_features = model.fc.in_features
    model.fc = nn.Sequential(
        nn.Dropout(0.3),
        nn.Linear(in_features, 1),
    )
    model = model.to(device)

    # --- Loss & Optimizer ---
    # Use BCEWithLogitsLoss (combines sigmoid + binary cross-entropy, numerically stable)
    criterion = nn.BCEWithLogitsLoss()
    optimizer = optim.AdamW(model.parameters(), lr=args.lr)
    scheduler = optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=args.epochs)

    # --- Training loop ---
    best_val_acc = 0.0
    best_epoch = 0

    print("\n=== Training ===")
    for epoch in range(1, args.epochs + 1):
        train_loss, train_acc = train_one_epoch(model, train_loader, optimizer, criterion, device)
        val_loss, val_acc, val_labels_list, val_preds = evaluate(model, val_loader, criterion, device)
        scheduler.step()

        print(f"Epoch {epoch:2d}/{args.epochs}  "
              f"train_loss={train_loss:.4f}  train_acc={train_acc:.4f}  "
              f"val_loss={val_loss:.4f}  val_acc={val_acc:.4f}")

        if val_acc > best_val_acc:
            best_val_acc = val_acc
            best_epoch = epoch
            torch.save({
                "epoch": epoch,
                "model_state_dict": model.state_dict(),
                "optimizer_state_dict": optimizer.state_dict(),
                "val_accuracy": val_acc,
                "args": vars(args),
            }, curated_dir / "classifier_checkpoint.pt")

    # --- Final evaluation with path tracking for mistake export ---
    print("\n=== Best model (epoch", best_epoch, ") ===")
    checkpoint = torch.load(curated_dir / "classifier_checkpoint.pt", map_location=device)
    model.load_state_dict(checkpoint["model_state_dict"])
    model = model.to(device)
    model.eval()

    path_loader = DataLoader(val_ds, batch_size=args.batch_size, shuffle=False, num_workers=0)
    all_labels = []
    all_preds = []
    all_files = []
    with torch.no_grad():
        for batch_idx, (images, labels) in enumerate(path_loader):
            images = images.to(device)
            outputs = model(images).squeeze(1)
            probs = torch.sigmoid(outputs)
            preds = (probs >= 0.5).long().cpu().tolist()
            labs = labels.long().cpu().tolist()
            for i in range(len(labs)):
                sample_idx = batch_idx * args.batch_size + i
                if sample_idx < len(val_ds):
                    all_labels.append(labs[i])
                    all_preds.append(preds[i])
                    all_files.append(val_ds.paths[sample_idx])

    report = classification_report(all_labels, all_preds)
    print(f"Accuracy:        {report['accuracy']:.4f}")
    print(f"Precision:       {report['precision']:.4f}  (how many 'bacteria' calls were right)")
    print(f"Recall:          {report['recall']:.4f}     (how many real bacteria were found)")
    print(f"F1 score:        {report['f1']:.4f}")
    print(f"Confusion:       TP={report['tp']}  FP={report['fp']}  TN={report['tn']}  FN={report['fn']}")
    print(f"Checkpoint:      {curated_dir / 'classifier_checkpoint.pt'}")

    # --- Export mistake crops as annotated full images with generous circles ---
    import csv as _csv
    fp_dir = curated_dir / "inspect_false_positives"
    fn_dir = curated_dir / "inspect_false_negatives"
    fp_dir.mkdir(parents=True, exist_ok=True)
    fn_dir.mkdir(parents=True, exist_ok=True)

    # Load manifest for centroid, bbox, and label metadata
    manifest_path = curated_dir / "manifest.csv"
    manifest_rows = []
    if manifest_path.exists():
        with open(manifest_path, newline="", encoding="utf-8") as f:
            manifest_rows = list(_csv.DictReader(f))
    manifest_by_file = {}
    for mr in manifest_rows:
        manifest_by_file[mr.get("file", "")] = mr

    originals_dir = Path(args.originals)
    if not originals_dir.exists():
        originals_dir = Path("/Volumes/MBG-APFS/MBG-dataset/subsets/manual_400x_dilution_1to100")

    fp_count = 0
    fn_count = 0
    seen = set()

    for lbl, pred, val_file in zip(all_labels, all_preds, all_files):
        is_fp = (lbl == 0 and pred == 1)
        is_fn = (lbl == 1 and pred == 0)
        if not is_fp and not is_fn:
            continue

        dest_dir = fp_dir if is_fp else fn_dir
        prefix = "fp" if is_fp else "fn"

        # The val file is a path like "positive/some_crop.jpg" — extract the source image from the manifest
        val_path = Path(val_file)
        rel = str(val_path.relative_to(curated_dir)) if curated_dir in val_path.parents else val_path.name
        mr = manifest_by_file.get(rel) or manifest_by_file.get(val_path.name)
        if mr is None:
            continue

        source = mr.get("source_image", "")
        img_path = originals_dir / source
        if not img_path.exists():
            continue

        key = source
        if key in seen:
            continue
        seen.add(key)

        with Image.open(img_path) as img:
            draw = ImageDraw.Draw(img)

            # Draw all mistakes for this source image
            for mr2 in manifest_rows:
                if mr2.get("source_image", "") != source:
                    continue
                r2_label = mr2.get("label", "")
                r2_is_fp = (r2_label != "accept_bacteria")
                r2_is_fn = (r2_label == "accept_bacteria")
                if not (is_fp and r2_is_fp) and not (is_fn and r2_is_fn):
                    continue

                # Parse bbox to get centroid
                bbox_str = mr2.get("bbox", "")
                if not bbox_str:
                    continue
                try:
                    parts = [int(float(x.strip())) for x in bbox_str.split(",") if x.strip()]
                    if len(parts) != 4:
                        continue
                    cx = (parts[0] + parts[2]) // 2
                    cy = (parts[1] + parts[3]) // 2
                    bbox_w = parts[2] - parts[0] + 1
                    bbox_h = parts[3] - parts[1] + 1
                    # Generous circle: 3× the largest bbox dimension, minimum 40 px visible
                    radius = max(40, int(max(bbox_w, bbox_h) * 3.0))
                except (ValueError, IndexError):
                    continue

                color = "red" if r2_is_fp else "yellow"
                draw.ellipse(
                    [cx - radius, cy - radius, cx + radius, cy + radius],
                    outline=color,
                    width=4,
                )

            stem = Path(source).stem
            out_name = f"{prefix}_{stem}.jpg"
            img.save(dest_dir / out_name, quality=92)

        if is_fp:
            fp_count += 1
        else:
            fn_count += 1

    print(f"\nMistake inspection images exported:")
    print(f"  False positives (red circles):  {fp_count} → {fp_dir}")
    print(f"  False negatives (yellow circles): {fn_count} → {fn_dir}")
    print(f"  Open in Finder:  open {fp_dir}")


if __name__ == "__main__":
    main()
