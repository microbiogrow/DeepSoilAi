#!/usr/bin/env python3
"""
DeepSoilAI - Lightweight local candidate labeling utility.

Serves a small browser UI for quickly labeling Cellpose candidates on full images. Labels are
written back to candidates.csv in the selected review directory.

Usage:
    python deepsoilai-label-candidates.py \
      --review-dir /Volumes/MBG-APFS/MBG-dataset/review/cellpose_candidates_manual_400x_d8_compact
"""

import argparse
import csv
import json
import os
import tempfile
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

from PIL import Image


LABELS = [
    ("accept_bacteria", "Accept bacteria", "1"),
    ("reject_spore", "Reject spore", "2"),
    ("reject_organic_matter", "Reject OM", "3"),
    ("reject_artifact", "Reject artifact", "4"),
    ("uncertain", "Uncertain", "5"),
  ("reject_out_of_focus", "Reject out of focus", "6"),
  ("likely_bacteria_out_of_focus", "Likely bacteria, out of focus", "7"),
    ("", "Clear", "0"),
]

REQUIRED_COLUMNS = ["review_label", "review_notes"]


def parse_args():
    parser = argparse.ArgumentParser(description="Label DeepSoilAI candidates in a local browser")
    parser.add_argument("--review-dir", required=True, help="Folder containing candidates.csv and chips/")
    parser.add_argument(
        "--originals",
        default="/Volumes/MBG-APFS/MBG-dataset/subsets/manual_400x_bacteria_best",
        help="Folder containing original full-size images",
    )
    parser.add_argument("--host", default="127.0.0.1", help="Bind host")
    parser.add_argument("--port", type=int, default=8765, help="Bind port")
    parser.add_argument("--no-browser", action="store_true", help="Do not open a browser automatically")
    return parser.parse_args()


def read_candidates(csv_path):
    with open(csv_path, newline="", encoding="utf-8") as handle:
        reader = csv.DictReader(handle)
        fieldnames = list(reader.fieldnames or [])
        rows = list(reader)

    for column in REQUIRED_COLUMNS:
        if column not in fieldnames:
            fieldnames.append(column)
        for row in rows:
            row.setdefault(column, "")
    return fieldnames, rows


def write_candidates(csv_path, fieldnames, rows):
    csv_path = Path(csv_path)
    fd, temp_name = tempfile.mkstemp(prefix=csv_path.name, suffix=".tmp", dir=str(csv_path.parent))
    try:
        with os.fdopen(fd, "w", newline="", encoding="utf-8") as handle:
            writer = csv.DictWriter(handle, fieldnames=fieldnames)
            writer.writeheader()
            writer.writerows(rows)
        os.replace(temp_name, csv_path)
    except Exception:
        try:
            os.unlink(temp_name)
        except FileNotFoundError:
            pass
        raise


def json_response(handler, payload, status=200):
    body = json.dumps(payload).encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Content-Length", str(len(body)))
    handler.end_headers()
    handler.wfile.write(body)


def text_response(handler, text, status=200, content_type="text/html; charset=utf-8"):
    body = text.encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", content_type)
    handler.send_header("Content-Length", str(len(body)))
    handler.end_headers()
    handler.wfile.write(body)


def safe_chip_path(review_dir, url_path):
    relative = unquote(url_path.removeprefix("/chips/"))
    candidate = (review_dir / "chips" / relative).resolve()
    chips_dir = (review_dir / "chips").resolve()
    if chips_dir == candidate or chips_dir not in candidate.parents:
        return None
    if not candidate.exists() or not candidate.is_file():
        return None
    return candidate

def safe_original_path(original_dir, url_path):
    relative = unquote(url_path.removeprefix("/originals/"))
    candidate = (original_dir / relative).resolve()
    original_dir = original_dir.resolve()
    if original_dir == candidate or original_dir not in candidate.parents:
        return None
    if not candidate.exists() or not candidate.is_file():
        return None
    return candidate


def make_handler(review_dir, csv_path, original_dir):
    class CandidateLabelHandler(SimpleHTTPRequestHandler):
        server_version = "DeepSoilAILabeler/0.1"

        def log_message(self, format_text, *args):
            print(f"{self.address_string()} - {format_text % args}")

        def do_GET(self):
            parsed = urlparse(self.path)
            if parsed.path == "/":
                text_response(self, INDEX_HTML)
                return
            if parsed.path == "/api/candidates":
                self.handle_candidates(parsed.query)
                return
            if parsed.path == "/api/stats":
                self.handle_stats()
                return
            if parsed.path.startswith("/chips/"):
                self.handle_chip(parsed.path)
                return
            if parsed.path.startswith("/originals/"):
              self.handle_original(parsed.path)
              return
            text_response(self, "Not found", status=404, content_type="text/plain; charset=utf-8")

        def do_POST(self):
            parsed = urlparse(self.path)
            if parsed.path == "/api/label":
                self.handle_label()
                return
            text_response(self, "Not found", status=404, content_type="text/plain; charset=utf-8")

        def handle_candidates(self, query):
            fieldnames, rows = read_candidates(csv_path)
            params = parse_qs(query)
            filter_name = params.get("filter", ["unlabeled"])[0]
            label_filter = params.get("label", [""])[0]

            payload_rows = []
            for index, row in enumerate(rows):
                has_chip = bool(row.get("chip_file")) and (review_dir / row.get("chip_file", "")).exists()
                label = row.get("review_label", "")
                if filter_name == "chips_unlabeled" and (not has_chip or label):
                    continue
                if filter_name == "chips_all" and not has_chip:
                    continue
                if filter_name == "unlabeled" and label:
                    continue
                if filter_name == "labeled" and not label:
                    continue
                if filter_name == "label" and label != label_filter:
                    continue
                payload = dict(row)
                payload["row_index"] = index
                payload["has_chip"] = has_chip
                original = original_dir / row.get("image_file", "")
                payload["original_url"] = "/originals/" + row.get("image_file", "") if original.exists() else ""
                if original.exists():
                  with Image.open(original) as image:
                    payload["image_width"] = image.width
                    payload["image_height"] = image.height
                if has_chip:
                    chip_file = row.get("chip_file", "")
                    payload["chip_url"] = "/" + chip_file
                else:
                    payload["chip_url"] = ""
                payload_rows.append(payload)

            json_response(self, {"fieldnames": fieldnames, "rows": payload_rows, "labels": LABELS})

        def handle_stats(self):
            _, rows = read_candidates(csv_path)
            counts = {label: 0 for label, _, _ in LABELS}
            with_chips = 0
            for row in rows:
                counts[row.get("review_label", "")] = counts.get(row.get("review_label", ""), 0) + 1
                if row.get("chip_file") and (review_dir / row.get("chip_file", "")).exists():
                    with_chips += 1
            json_response(self, {"total": len(rows), "with_chips": with_chips, "counts": counts})

        def handle_label(self):
            content_length = int(self.headers.get("Content-Length", "0"))
            try:
                payload = json.loads(self.rfile.read(content_length).decode("utf-8"))
            except json.JSONDecodeError:
                json_response(self, {"error": "Invalid JSON"}, status=400)
                return

            row_index = payload.get("row_index")
            review_label = payload.get("review_label", "")
            review_notes = payload.get("review_notes")
            valid_labels = {label for label, _, _ in LABELS}
            if review_label not in valid_labels:
                json_response(self, {"error": f"Invalid label: {review_label}"}, status=400)
                return

            fieldnames, rows = read_candidates(csv_path)
            if not isinstance(row_index, int) or row_index < 0 or row_index >= len(rows):
                json_response(self, {"error": "Invalid row_index"}, status=400)
                return

            rows[row_index]["review_label"] = review_label
            if review_notes is not None:
                rows[row_index]["review_notes"] = str(review_notes)
            write_candidates(csv_path, fieldnames, rows)
            json_response(self, {"ok": True, "row_index": row_index, "review_label": review_label})

        def handle_chip(self, url_path):
            chip_path = safe_chip_path(review_dir, url_path)
            if chip_path is None:
                text_response(self, "Chip not found", status=404, content_type="text/plain; charset=utf-8")
                return
            self.send_response(200)
            self.send_header("Content-Type", "image/jpeg")
            self.send_header("Content-Length", str(chip_path.stat().st_size))
            self.end_headers()
            with open(chip_path, "rb") as handle:
                self.wfile.write(handle.read())

        def handle_original(self, url_path):
            original_path = safe_original_path(original_dir, url_path)
            if original_path is None:
                text_response(self, "Original image not found", status=404, content_type="text/plain; charset=utf-8")
                return
            self.send_response(200)
            self.send_header("Content-Type", "image/jpeg")
            self.send_header("Content-Length", str(original_path.stat().st_size))
            self.end_headers()
            with open(original_path, "rb") as handle:
                self.wfile.write(handle.read())

    return CandidateLabelHandler


INDEX_HTML = r"""
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>DeepSoilAI Candidate Labeler</title>
  <style>
    :root {
      color-scheme: dark;
      --bg: #101214;
      --panel: #181b1f;
      --panel2: #22262b;
      --text: #eef2f3;
      --muted: #aab4bd;
      --accent: #54c6a4;
      --red: #ff4e4e;
      --border: #333941;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font: 14px/1.4 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: var(--bg);
      color: var(--text);
    }
    .app {
      min-height: 100vh;
      display: grid;
      grid-template-columns: minmax(340px, 1fr) 340px;
      gap: 0;
    }
    main {
      display: grid;
      grid-template-rows: auto 1fr auto;
      min-width: 0;
    }
    header, footer, aside {
      background: var(--panel);
      border-color: var(--border);
    }
    header, footer {
      padding: 12px 16px;
      border-bottom: 1px solid var(--border);
    }
    footer { border-top: 1px solid var(--border); border-bottom: 0; }
    aside {
      border-left: 1px solid var(--border);
      padding: 16px;
      overflow: auto;
    }
    h1 { margin: 0; font-size: 18px; font-weight: 650; }
    .muted { color: var(--muted); }
    .viewer {
      display: grid;
      place-items: center;
      padding: 0;
      min-height: 0;
      overflow: hidden;
    }
    .image-wrap {
      position: relative;
      width: 100%;
      height: 100%;
      display: grid;
      place-items: center;
      background: #050607;
      overflow: hidden;
    }
    .image-wrap img {
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
    }
    .image-wrap svg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
    }
    .candidate-marker {
      fill: none;
      stroke: #ff1717;
      stroke-width: 1.5;
      vector-effect: non-scaling-stroke;
    }
    .candidate-guide {
      stroke: #ff1717;
      stroke-width: 1;
      opacity: 0.85;
      vector-effect: non-scaling-stroke;
    }
    .toolbar, .label-grid, .meta-grid, .filters {
      display: grid;
      gap: 8px;
    }
    .toolbar { grid-template-columns: repeat(4, minmax(0, 1fr)); margin-top: 12px; }
    .label-grid { grid-template-columns: 1fr; margin: 14px 0; }
    button, select, textarea, input {
      border: 1px solid var(--border);
      background: var(--panel2);
      color: var(--text);
      border-radius: 6px;
      padding: 9px 10px;
      font: inherit;
    }
    button { cursor: pointer; text-align: left; }
    button:hover, button.active { border-color: var(--accent); }
    button.accept { color: #b9ffe9; }
    button.reject { color: #ffb8b8; }
    button.uncertain { color: #ffe1a6; }
    .big-label {
      border-color: var(--border);
      display: flex;
      justify-content: space-between;
      gap: 12px;
    }
    .key { color: var(--muted); font-variant-numeric: tabular-nums; }
    .meta-grid { grid-template-columns: 1fr 1fr; }
    .meta {
      padding: 8px;
      background: var(--panel2);
      border: 1px solid var(--border);
      border-radius: 6px;
      min-width: 0;
    }
    .meta b { display: block; color: var(--muted); font-size: 11px; text-transform: uppercase; }
    .meta span { overflow-wrap: anywhere; }
    textarea { width: 100%; min-height: 88px; resize: vertical; }
    .status { display: flex; gap: 16px; flex-wrap: wrap; }
    .status span { white-space: nowrap; }
    @media (max-width: 900px) {
      .app { grid-template-columns: 1fr; }
      aside { border-left: 0; border-top: 1px solid var(--border); }
    }
  </style>
</head>
<body>
  <div class="app">
    <main>
      <header>
        <h1>DeepSoilAI Candidate Labeler</h1>
        <div class="status muted" id="status"></div>
      </header>
      <section class="viewer">
        <div class="image-wrap" id="imageWrap"><span class="muted">Loading...</span></div>
      </section>
      <footer>
        <div class="toolbar">
          <button id="prevBtn">Prev <span class="key">Left</span></button>
          <button id="nextBtn">Next <span class="key">Right/Space</span></button>
          <button id="saveBtn">Save Note</button>
          <button id="reloadBtn">Reload</button>
        </div>
      </footer>
    </main>
    <aside>
      <div class="filters">
        <label>
          <div class="muted">Filter</div>
          <select id="filterSelect">
            <option value="unlabeled" selected>All unlabeled rows</option>
            <option value="chips_unlabeled">Review batch, unlabeled</option>
            <option value="chips_all">Review batch, all</option>
            <option value="labeled">All labeled rows</option>
            <option value="all">All rows</option>
          </select>
        </label>
      </div>

      <div class="label-grid" id="labelButtons"></div>

      <label>
        <div class="muted">Review notes</div>
        <textarea id="notes"></textarea>
      </label>

      <h3>Candidate</h3>
      <div class="meta-grid" id="meta"></div>

      <h3>Counts</h3>
      <div class="meta-grid" id="counts"></div>
    </aside>
  </div>

  <script>
    const state = { rows: [], labels: [], index: 0, stats: null };
    const imageWrap = document.getElementById('imageWrap');
    const statusEl = document.getElementById('status');
    const metaEl = document.getElementById('meta');
    const countsEl = document.getElementById('counts');
    const notesEl = document.getElementById('notes');
    const filterSelect = document.getElementById('filterSelect');

    function escapeHtml(value) {
      return String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
    }

    async function loadRows() {
      const filter = encodeURIComponent(filterSelect.value);
      const response = await fetch(`/api/candidates?filter=${filter}`);
      const payload = await response.json();
      state.rows = payload.rows;
      state.labels = payload.labels;
      state.index = Math.min(state.index, Math.max(0, state.rows.length - 1));
      renderLabels();
      await loadStats();
      render();
    }

    async function loadStats() {
      const response = await fetch('/api/stats');
      state.stats = await response.json();
    }

    function current() { return state.rows[state.index]; }

    function renderLabels() {
      const box = document.getElementById('labelButtons');
      box.innerHTML = state.labels.map(([value, text, key]) => {
        const cls = value === 'accept_bacteria' ? 'accept' : value === 'uncertain' ? 'uncertain' : value ? 'reject' : '';
        return `<button class="big-label ${cls}" data-label="${escapeHtml(value)}"><span>${escapeHtml(text)}</span><span class="key">${key}</span></button>`;
      }).join('');
      box.querySelectorAll('button').forEach(button => {
        button.addEventListener('click', () => labelCurrent(button.dataset.label));
      });
    }

    function render() {
      const row = current();
      if (!row) {
        imageWrap.innerHTML = '<span class="muted">No candidates for this filter.</span>';
        statusEl.innerHTML = '';
        metaEl.innerHTML = '';
        notesEl.value = '';
        renderCounts();
        return;
      }
      statusEl.innerHTML = `<span>${state.index + 1} / ${state.rows.length}</span><span>${escapeHtml(row.review_label || 'unlabeled')}</span><span>${escapeHtml(row.image_file)}</span>`;
      imageWrap.innerHTML = row.original_url ? fullImageMarkup(row) : '<span class="muted">No original image for this row.</span>';
      notesEl.value = row.review_notes || '';
      document.querySelectorAll('#labelButtons button').forEach(button => {
        button.classList.toggle('active', button.dataset.label === (row.review_label || ''));
      });
      const fields = ['group_id', 'pass_name', 'area_px', 'equiv_diameter_px', 'equiv_diameter_um', 'aspect_ratio', 'centroid_x', 'centroid_y', 'bbox', 'chip_file'];
      metaEl.innerHTML = fields.map(field => `<div class="meta"><b>${field}</b><span>${escapeHtml(row[field])}</span></div>`).join('');
      renderCounts();
    }

    function fullImageMarkup(row) {
      const bbox = String(row.bbox || '').split(',').map(Number);
      const hasBox = bbox.length === 4 && bbox.every(Number.isFinite);
      let box = '';
      if (hasBox) {
        const cx = Number(row.centroid_x || ((bbox[0] + bbox[2]) / 2));
        const cy = Number(row.centroid_y || ((bbox[1] + bbox[3]) / 2));
        const bboxW = bbox[2] - bbox[0] + 1;
        const bboxH = bbox[3] - bbox[1] + 1;
        // Generous circle: 3× largest bbox dimension, min 40 px — same as inspection script
        const radius = Math.max(40, Math.max(bboxW, bboxH) * 3.0);
        box = `<circle class="candidate-marker" cx="${cx}" cy="${cy}" r="${radius}"></circle>`;
      }
      const width = Number(row.image_width || 3328);
      const height = Number(row.image_height || 2548);
      return `<img src="${escapeHtml(row.original_url)}" alt="original image"><svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet">${box}</svg>`;
    }

    function renderCounts() {
      const stats = state.stats;
      if (!stats) return;
      const labelText = Object.entries(stats.counts).map(([label, count]) => {
        const name = label || 'blank';
        return `<div class="meta"><b>${escapeHtml(name)}</b><span>${count}</span></div>`;
      }).join('');
      countsEl.innerHTML = `<div class="meta"><b>total</b><span>${stats.total}</span></div><div class="meta"><b>with chips</b><span>${stats.with_chips}</span></div>${labelText}`;
    }

    async function labelCurrent(label) {
      const row = current();
      if (!row) return;
      const response = await fetch('/api/label', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({row_index: row.row_index, review_label: label, review_notes: notesEl.value})
      });
      if (!response.ok) {
        alert(await response.text());
        return;
      }
      row.review_label = label;
      row.review_notes = notesEl.value;
      await loadStats();
      if (filterSelect.value.includes('unlabeled')) {
        state.rows.splice(state.index, 1);
        if (state.index >= state.rows.length) state.index = Math.max(0, state.rows.length - 1);
      } else {
        state.index = Math.min(state.index + 1, Math.max(0, state.rows.length - 1));
      }
      render();
    }

    async function saveNote() {
      const row = current();
      if (!row) return;
      const response = await fetch('/api/label', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({row_index: row.row_index, review_label: row.review_label || '', review_notes: notesEl.value})
      });
      if (!response.ok) alert(await response.text());
      row.review_notes = notesEl.value;
    }

    function next() { state.index = Math.min(state.index + 1, Math.max(0, state.rows.length - 1)); render(); }
    function prev() { state.index = Math.max(0, state.index - 1); render(); }

    document.getElementById('nextBtn').addEventListener('click', next);
    document.getElementById('prevBtn').addEventListener('click', prev);
    document.getElementById('saveBtn').addEventListener('click', saveNote);
    document.getElementById('reloadBtn').addEventListener('click', loadRows);
    filterSelect.addEventListener('change', () => { state.index = 0; loadRows(); });

    document.addEventListener('keydown', event => {
      if (event.target === notesEl) return;
      const keyMap = {'1':'accept_bacteria', '2':'reject_spore', '3':'reject_organic_matter', '4':'reject_artifact', '5':'uncertain', '6':'reject_out_of_focus', '7':'likely_bacteria_out_of_focus', '0':''};
      if (keyMap.hasOwnProperty(event.key)) { event.preventDefault(); labelCurrent(keyMap[event.key]); }
      else if (event.key === 'ArrowRight' || event.key === ' ') { event.preventDefault(); next(); }
      else if (event.key === 'ArrowLeft') { event.preventDefault(); prev(); }
    });

    loadRows();
  </script>
</body>
</html>
"""


def main():
  args = parse_args()
  review_dir = Path(args.review_dir).expanduser().resolve()
  original_dir = Path(args.originals).expanduser().resolve()
  csv_path = review_dir / "candidates.csv"

  if not csv_path.exists():
    raise SystemExit(f"Missing candidates.csv in {review_dir}")
  if not original_dir.exists():
    raise SystemExit(f"Missing originals folder: {original_dir}")
  if not (review_dir / "chips").exists():
    print(f"Warning: no chips directory found at {review_dir / 'chips'}")

  handler = make_handler(review_dir, csv_path, original_dir)
  server = ThreadingHTTPServer((args.host, args.port), handler)
  url = f"http://{args.host}:{args.port}/"
  print(f"DeepSoilAI labeler: {url}")
  print(f"Review dir: {review_dir}")
  print(f"Originals dir: {original_dir}")
  print("Shortcuts: 1 accept, 2 spore, 3 OM, 4 artifact, 5 uncertain, 6 out-of-focus, 7 likely-bacteria-out-of-focus, 0 clear, arrows/space navigate")
  if not args.no_browser:
    webbrowser.open(url)
  try:
    server.serve_forever()
  except KeyboardInterrupt:
    print("\nStopping labeler")
  finally:
    server.server_close()


if __name__ == "__main__":
  main()