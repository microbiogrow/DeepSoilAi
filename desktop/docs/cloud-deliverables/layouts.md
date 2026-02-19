# Layouts & Navigation

This document describes key screens and flows.

## Samples
- List: table with name, type, collection date, status badge.
- Detail: header with sample name, tabs for Slides and Metadata.
- Empty state: prompt to create/import samples.
- Loading state: skeleton rows/cards.

## Slides
- Viewer: grid of slides with slide number and status.
- Detail: toolbar (zoom, grid overlay toggle), slide meta.
- Navigation: back to Sample, forward to Frames.

## Frames
- Grid: positions (A1..H12) with thumbnails; status badges for missing/orphan.
- Detail: image viewer with metadata panel (organisms, microscope settings), actions (annotate, delete).

## Patterns
- Header/toolbar: left title, right actions; consistent spacing; keyboard-accessible controls.
- Navigation flows: Dashboard → Samples → Sample Detail → Slides → Frames → Frame Detail.
- Theming: use tokens for colors/spacing; maintain contrast in dark mode.
