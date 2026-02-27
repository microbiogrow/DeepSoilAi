# Plan: QR Label System — Problems, Protections & Field UX Enhancements

## TL;DR

The current QR code system works well for single-record generation but has **zero visual differentiation** between record types, **no field-ready label format**, and **bulk printing only exists for plant sets**. A user in the field scanning or sorting printed labels cannot tell a soil sample core from a compost pile from a planting. The plan introduces a **type-aware label system** with color bands, icons, and human-readable context; a **universal batch print engine** that works across all record types; and **on-screen "field cards"** for when no printer is available.

---

## Part 1: Problems to Fix

**P1 — Fallback URL points to API, not app**
Three files use `"https://api.deepsoil.ai"` as the fallback for `NEXT_PUBLIC_APP_URL`. QR codes generated in local dev or if the env var is missing will link to the API server, not the web app.

- `frontendv4/src/components/features/shared/QRCodeGeneratorModal.tsx` (L23)
- `frontendv4/src/components/features/plants/BatchQRCodeModal.tsx` (L11)
- `frontendv4/src/app/plant-sets/[plantSetId]/page.tsx` (L162)

Fix: Change fallback to `"https://app.deepsoil.ai"` (or whatever the prod app URL is). `CoreLogList.tsx` already uses `window.location.origin` as fallback — adopt that pattern everywhere.

**P2 — `sample-core` pathMap entry is misleading**
In `QRCodeGeneratorModal`, the pathMap maps `"sample-core"` → `"samples"`, which would produce `/samples/{coreId}` — a wrong URL. This only works today because `CoreLogList` uses `customValue` to bypass it. If anyone uses the modal without `customValue` for a core, the QR is broken.

Fix: Either remove the misleading pathMap entry and require `customValue` for cores (with a runtime guard), or change the pathMap to handle the two-segment path properly.

**P3 — No QR URL integrity / expiration**
QR URLs are plain deep links. If a user's account is deleted or a record is removed, the QR still links to a page that will 404 or show an error. Anyone who finds a printed label can attempt to access the URL.

Fix (lightweight): Add a graceful "record not found" landing page instead of a raw 404. Optionally add an HMAC signature query param to QR URLs so the app can detect tampered/forged links.

**P4 — Duplicate batch QR implementations**
Two `BatchQRCodeModal` components exist — one in `frontendv4/src/components/features/plants/BatchQRCodeModal.tsx` (v1, innerHTML-based) and one inline in `frontendv4/src/app/plant-sets/[plantSetId]/page.tsx` (v2, imperative canvas-based). Only v2 is actively used. v1 should be removed or consolidated.

**P5 — Print CSS is scattered**
Print styles are inlined in three separate `window.open()` calls with no shared stylesheet. Changes require updating three places.

---

## Part 2: Visual Differentiation — "Know What You're Looking At"

The core UX problem: **all QR labels look identical**. A user holding 10 printed labels cannot tell which is a soil sample core, which is a planting, and which is a bed without scanning each one.

### E1 — Record Type Color Band + Icon on Labels

Introduce a **type-aware label format** where the generated/exported QR image includes:

- A **colored header band** at the top (e.g., green for sample cores, blue for beds, orange for compost, purple for plantings)
- A **type icon** rendered into the canvas (matching the existing `iconUtils.ts` visual system)
- A **type label** in text (e.g., "SOIL CORE", "PLANTING", "BED", "COMPOST")
- The existing **record name** and **timestamp** below

Implementation approach:
1. Create a new `labelConfig.ts` mapping `RecordType` → `{ color: string, label: string, iconPath: string }` — reusing the color/icon conventions from `iconUtils.ts`
2. Extend `QRCode.generateCanvas()` to accept and render a colored header band + type label
3. Add new props to `QRCode`: `recordType`, `typeColor`, `typeLabel`
4. Update `QRCodeGeneratorModal` and `QRCodeActionButton` to pass these through

Proposed color mapping:

| Record Type | Color | Label | Icon |
|---|---|---|---|
| `sample` | `#16a34a` (green-600) | SOIL SAMPLE | MapPin |
| `sample-core` | `#15803d` (green-700) | SOIL CORE | MapPin variant |
| `planting` | `#9333ea` (purple-600) | PLANTING | Sprout |
| `plant-set` | `#7c3aed` (violet-600) | PLANT SET | Layers3 |
| `bed` | `#ca8a04` (yellow-600) | GARDEN BED | Square |
| `facility` | `#0284c7` (sky-600) | FACILITY | Building2 |
| `compost` | `#ea580c` (orange-600) | COMPOST | Recycle |

### E2 — Ownership Context on Labels

Add a second line under the type label showing **ownership/hierarchy context**:
- For a soil core: "Sample: Field Survey #3"
- For a planting: "Set: Tomato Spring '26 | Bed: Raised Bed A"
- For a bed: "Facility: Greenhouse #1"

This requires passing `parentName` / `contextLine` through to the QR component. The canvas renderer already supports `recordName` and `plantSetName` — extend this to a more generic `contextLines: string[]` approach.

---

## Part 3: Bulk Printing — Universal Batch Engine

### E3 — Generalize `BatchQRCodeModal` to work for any record type

Currently batch QR only exists for plant sets. Lift the v2 implementation (canvas-based, imperative refs) into a **shared** `BatchQRPrintModal` component that accepts:

```ts
items: Array<{ id: string; name: string; recordType: RecordType; url: string; contextLine?: string }>
title: string
```

Steps:
1. Create `frontendv4/src/components/features/shared/BatchQRPrintModal.tsx` — extract and generalize the v2 logic from `plant-sets/[plantSetId]/page.tsx`
2. Add multi-select checkboxes to the preview grid so users can choose which items to print
3. Add a **layout selector**: "Full page per label" (current) vs "Grid layout" (2×2 or 3×3 per page for standard letter/A4)
4. Add label size presets: Full page, 4×6", 2×3" (Dymo-compatible), Custom
5. Wire batch print buttons into: sample detail (all cores), facility detail (all beds), bed detail (all plantings), compost list page
6. Delete the old `BatchQRCodeModal.tsx` v1 component
7. Consolidate print CSS into a single utility function `buildPrintPageHtml()` shared across single + batch print

### E4 — "Select All / Print All" from list pages

Add a "Print QR Labels" toolbar action to list pages (samples list, beds list, etc.) that opens `BatchQRPrintModal` with the currently visible items. This enables a user to prepare labels *before* going to the field.

---

## Part 4: Field Mode — No Printer Available

The central insight: **in the field, users won't have a printer**. They need to distinguish records *on their phone screen*.

### E5 — "Field Card" View Mode

Add an on-screen "field card" display (not a QR modal, but a fullscreen-ish card) that shows:

- The QR code itself (scannable by a second person or for self-documentation / photo capture)
- A **large, bold type badge** with color band (e.g., green bar + "SOIL CORE")
- **Record name** in large text
- **GPS coordinates** (for cores)
- **Parent context** (sample name, facility name, etc.)
- **Timestamp**
- A **"Save to Photos"** button (downloads the label image to camera roll)
- A **"Share"** button (Web Share API → AirDrop, Messages, etc.)

This card is designed to be **screenshot-able** and **photo-album searchable**. Users can snap a photo of the physical sample bag *next to* the field card on screen to create a visual link.

Implementation:
1. Create `FieldCardModal` component — full-screen dialog optimized for mobile viewport
2. Add a "Field Card" button next to each QR button (or as a mode toggle within the QR modal)
3. Use `navigator.share()` Web Share API for the Share action (with PNG fallback download)
4. Use high-contrast colors and large fonts for outdoor readability

### E6 — Color-Coded Core Markers on the Map

On the sample detail map, differentiate cores visually using numbered markers with color intensity based on recency. When a user taps a core marker, show a mini field card popover. This helps users in the field match physical core locations to digital records without scanning.

### E7 — Sequential Core Numbering with Prefix

Auto-generate human-readable short IDs for cores: `S3-C1`, `S3-C2` (Sample 3, Core 1, Core 2). Display these prominently in the UI and on QR labels. This gives users a quick verbal/visual reference ("hand me the bag labeled S3-C4") without needing to scan anything.

---

## Part 5: Additional Protections

### E8 — Graceful "Not Found" Landing
Create a generic `/not-found` or per-type error page that shows "This [soil core / planting / bed] no longer exists or you don't have access" with a login prompt and help link — instead of a raw Next.js 404.

### E9 — QR Code Validation on Generation
Before generating, verify the record still exists (lightweight API check). Show a warning if the record was deleted since page load.

### E10 — Print History / Audit Log
Track when QR labels are printed (record ID, timestamp, user). This helps with field auditing: "which cores have labels printed?" surface this as a badge or filter.

---

## Implementation Order

1. **Fix fallback URL** across all three files — change `"https://api.deepsoil.ai"` → `"https://app.deepsoil.ai"` and adopt `window.location.origin` pattern
2. **Create `labelConfig.ts`** — centralized record-type → color/label/icon mapping
3. **Extend `QRCode` component** — add `typeColor`, `typeLabel`, `contextLine` props; update `generateCanvas()` to render colored header band + type text + context
4. **Update `QRCodeGeneratorModal` and `QRCodeActionButton`** — pass new label metadata through
5. **Update all consumer components** — pass `parentName`/context info at each call site (CoreLogList, SampleDetailClient, FacilityDetailActions, BedDetailActions, PlantingDetailActions, PlantSetDetailActions, compost page)
6. **Build shared `BatchQRPrintModal`** — generalize v2 batch logic with multi-select, layout options, label size presets
7. **Wire batch print** into sample detail, facility detail, bed detail pages
8. **Delete old `BatchQRCodeModal.tsx`** (v1) and inline batch modal in plant-sets page; replace with shared component
9. **Build `FieldCardModal`** — fullscreen field-friendly card with save-to-photos + share
10. **Add sequential core numbering** — `S{n}-C{n}` format, display in CoreLogList and on labels
11. **Build graceful "not found" landing** for invalid/expired QR scans
12. **Consolidate print CSS** into `buildPrintPageHtml()` utility
13. **Fix `sample-core` pathMap** — add runtime guard or remove misleading entry

---

## Verification

- **Visual**: Generate QR labels for each record type, verify colored header bands, type labels, and context lines render correctly on screen and in downloaded PNGs
- **Batch**: Open batch print modal from sample detail (cores), facility detail (beds), plant-set detail (plantings) — verify multi-select, layout options, and actual browser print dialog
- **Field**: Open FieldCardModal on mobile viewport, verify readability outdoors (high contrast), test "Save to Photos" and "Share" buttons
- **URL safety**: Delete a record, scan its QR code, verify graceful "not found" page instead of crash
- **Cross-browser**: Test print popup in Chrome, Safari, Firefox (popup blockers are the main risk)

---

## Design Decisions

- **Color band approach over QR foreground color**: Changing the QR code's actual foreground color hurts scannability. A colored *header band* on the label image provides differentiation without affecting QR readability.
- **Canvas-based rendering (v2) over innerHTML (v1)**: The imperative `QRCodeRef.generateCanvas()` approach produces pixel-perfect output across browsers. The innerHTML approach in BatchQRCodeModal v1 has CSS inconsistencies.
- **Field Card as separate modal, not QR modal mode**: The field card serves a different purpose (screen-based identification, photo documentation) than the QR modal (generation for scanning/printing). Merging them would complicate both.
- **Short IDs (`S3-C1`) over UUIDs on labels**: UUIDs are meaningless to humans in the field. Sequential prefixed numbering gives instant verbal/visual identification.
