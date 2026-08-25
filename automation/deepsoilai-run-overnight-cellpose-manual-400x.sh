#!/usr/bin/env zsh
set -euo pipefail

ROOT="/Volumes/MBG-APFS/codebase/homeLab"
DATASET="/Volumes/MBG-APFS/MBG-dataset"
ORIGINALS="$DATASET/subsets/manual_400x_bacteria_best"
BASELINES="$DATASET/baselines"
REVIEWS="$DATASET/review"
LOG_DIR="$DATASET/logs/deepsoilai-cellpose-overnight-$(date +%Y%m%d-%H%M%S)"
EXPECTED_IMAGES=14

mkdir -p "$LOG_DIR"
cd "$ROOT"
source ~/Documents/cellpose-env/bin/activate

print_step() {
  print "[$(date '+%Y-%m-%d %H:%M:%S')] $*" | tee -a "$LOG_DIR/overnight.log"
}

mask_count() {
  local dir="$1"
  if [[ -d "$dir" ]]; then
    find "$dir" -maxdepth 1 -name '*_cp_masks.png' | wc -l | tr -d ' '
  else
    print 0
  fi
}

run_cellpose_pass() {
  local diameter="$1"
  local pass="d${diameter}"
  local savedir="$BASELINES/cellpose_cpsam_manual_400x_bacteria_best_${pass}"
  local count
  count="$(mask_count "$savedir")"

  if [[ "$count" -ge "$EXPECTED_IMAGES" ]]; then
    print_step "SKIP Cellpose ${pass}: found ${count}/${EXPECTED_IMAGES} masks in ${savedir}"
    return
  fi

  print_step "START Cellpose ${pass}: output ${savedir}"
  mkdir -p "$savedir"
  python -m cellpose \
    --verbose \
    --dir "$ORIGINALS" \
    --diameter "$diameter" \
    --use_gpu \
    --save_png \
    --save_outlines \
    --savedir "$savedir" \
    > "$LOG_DIR/cellpose_${pass}.log" 2>&1
  print_step "DONE Cellpose ${pass}: found $(mask_count "$savedir") masks"
}

make_overlays() {
  local diameter="$1"
  local pass="d${diameter}"
  local savedir="$BASELINES/cellpose_cpsam_manual_400x_bacteria_best_${pass}"
  local overlaydir="$BASELINES/cellpose_cpsam_manual_400x_bacteria_best_${pass}_overlays"

  print_step "START overlays ${pass}: output ${overlaydir}"
  python automation/scripts/deepsoilai-overlay-cellpose.py \
    --originals "$ORIGINALS" \
    --cellpose "$savedir" \
    --output "$overlaydir" \
    --thickness 5 \
    --alpha 0.9 \
    > "$LOG_DIR/overlays_${pass}.log" 2>&1

  python automation/scripts/deepsoilai-contact-sheet.py \
    --input "$overlaydir" \
    --output "$overlaydir/contact_sheet.jpg" \
    --thumb 320 \
    --cols 4 \
    --limit 80 \
    > "$LOG_DIR/contact_sheet_${pass}.log" 2>&1
  print_step "DONE overlays ${pass}: contact sheet ${overlaydir}/contact_sheet.jpg"
}

extract_review_batch() {
  local diameter="$1"
  local pass="d${diameter}"
  local savedir="$BASELINES/cellpose_cpsam_manual_400x_bacteria_best_${pass}"
  local reviewdir="$REVIEWS/cellpose_candidates_manual_400x_${pass}_compact"

  print_step "START candidate extraction ${pass}: output ${reviewdir}"
  python automation/scripts/deepsoilai-extract-cellpose-candidates.py \
    --originals "$ORIGINALS" \
    --pass "${pass}:${savedir}" \
    --output "$reviewdir" \
    --um-per-px 0.044444 \
    --min-area 6 \
    --max-area 1200 \
    --chip-size 96 \
    --max-candidates-per-image-pass 60 \
    --max-chips 180 \
    > "$LOG_DIR/extract_${pass}.log" 2>&1
  print_step "DONE candidate extraction ${pass}: ${reviewdir}/candidates.csv"
}

extract_cross_pass_batch() {
  local reviewdir="$REVIEWS/cellpose_candidates_manual_400x_d6_d8_d10_d12_compact"

  print_step "START cross-pass candidate extraction: output ${reviewdir}"
  python automation/scripts/deepsoilai-extract-cellpose-candidates.py \
    --originals "$ORIGINALS" \
    --pass "d6:$BASELINES/cellpose_cpsam_manual_400x_bacteria_best_d6" \
    --pass "d8:$BASELINES/cellpose_cpsam_manual_400x_bacteria_best_d8" \
    --pass "d10:$BASELINES/cellpose_cpsam_manual_400x_bacteria_best_d10" \
    --pass "d12:$BASELINES/cellpose_cpsam_manual_400x_bacteria_best_d12" \
    --output "$reviewdir" \
    --um-per-px 0.044444 \
    --min-area 6 \
    --max-area 1200 \
    --chip-size 96 \
    --merge-distance 12 \
    --max-candidates-per-image-pass 60 \
    --max-chips 240 \
    > "$LOG_DIR/extract_d6_d8_d10_d12.log" 2>&1
  print_step "DONE cross-pass candidate extraction: ${reviewdir}/candidates.csv"
}

print_step "Overnight Cellpose batch started"
print_step "Originals: ${ORIGINALS}"
print_step "Logs: ${LOG_DIR}"

for diameter in 6 10 12; do
  run_cellpose_pass "$diameter"
  make_overlays "$diameter"
  extract_review_batch "$diameter"
done

extract_cross_pass_batch

print_step "Overnight Cellpose batch complete"
print_step "Review dirs ready:"
print_step "  $REVIEWS/cellpose_candidates_manual_400x_d6_compact"
print_step "  $REVIEWS/cellpose_candidates_manual_400x_d10_compact"
print_step "  $REVIEWS/cellpose_candidates_manual_400x_d12_compact"
print_step "  $REVIEWS/cellpose_candidates_manual_400x_d6_d8_d10_d12_compact"
