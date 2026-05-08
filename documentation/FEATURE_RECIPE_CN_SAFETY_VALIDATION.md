# Feature Specification: Recipe Builder C:N Safety Validation Gate

**Module:** BioBalanced Compost Production — Recipe Builder  
**Status:** In active development — required before first Rwandan farmer enrollment  
**Priority:** HIGH — regulatory commitment made in RICA Market Authorisation application (Section 4.0, Section 4.1)  
**Owner:** Platform / Backend  
**Requested by:** James Schmidt — documented May 8, 2026  

---

## Background and Purpose

The BioBalanced compost recipe builder currently allows a farmer to select ingredients (from the `plant_species` / ingredient catalog), assign quantities, and proceed to pile construction. The `cookbook_recipes` table stores a `target_cn_ratio` and each `plant_species` record stores `cn_ratio_c` and `cn_ratio_n` values.

**What is missing:** the recipe builder does not compute the aggregate C:N ratio of the assembled ingredient list and validate it against safety thresholds before allowing the farmer to proceed to pile construction. A farmer can currently build and submit a recipe that is dangerously nitrogen-heavy without any platform warning or block.

**Why this matters operationally:** A compost pile built from an excessively nitrogen-rich recipe (very low C:N ratio) will:
- Overheat significantly beyond safe thermophilic range (sustained temperatures above 165–170°F / 74–77°C)
- Produce ammonia gas (nutrient loss + health/safety risk)
- Create conditions for pathogen survival rather than pathogen kill
- Cause biological collapse of the microbial community

This is the most common beginner error in compost production. The recipe builder safety gate addresses it **before the pile is built**, which is far more effective than a temperature alert after the pile is already failing.

This feature is explicitly documented in the RICA Market Authorisation application as a "Ready by Farmer Enrollment" commitment and is described in the Section 4.1 concrete walk-through as part of the platform's safety loop.

---

## C:N Ratio Science Reference

| C:N Range | Interpretation | Platform Response |
|---|---|---|
| > 40:1 | Too carbon-heavy (high C) | WARN — slow decomposition, insufficient microbial activation. Allow proceed with warning. |
| 25:1 – 35:1 | Ideal thermophilic zone | PASS — proceed |
| 20:1 – 25:1 | Slightly N-elevated | WARN — acceptable but monitor temperature closely. Allow proceed with advisory. |
| 15:1 – 20:1 | N-heavy — elevated heat/ammonia risk | WARN (elevated) — strongly advise adjustment. Allow proceed with explicit acknowledgment. |
| < 15:1 | Dangerously nitrogen-rich | BLOCK — do not allow proceed to pile construction. Require ingredient adjustment. |

> **Note for engineering team:** These are initial threshold values based on established soil food web composting science. James to confirm exact WARN/BLOCK boundaries before this ships. The architecture should make thresholds configurable (admin-adjustable) without a code deploy, since RICA or RAB may specify their own regulatory thresholds as part of the Phase 2 process.

---

## Functional Requirements

### FR-1: Real-Time C:N Display During Recipe Building

The recipe builder UI must display the **calculated aggregate C:N ratio** of the current ingredient list in real time as ingredients are added, removed, or quantities are adjusted.

- **Calculation:** weighted average C:N across all ingredients by mass/volume proportion
- **Display:** numeric ratio (e.g., "18:1") with a color-coded status indicator:
  - Green: 25–35 (ideal)
  - Yellow: 20–25 or 35–45 (caution zones)
  - Orange: 15–20 or 45–60 (elevated risk)
  - Red: <15 or >60 (unsafe / proceed blocked)
- **Display location:** persistent, prominent within the recipe editor — not hidden in a detail panel

### FR-2: Pre-Construction Safety Gate

When the farmer attempts to **proceed from recipe definition to pile construction**, the system must evaluate the calculated C:N ratio against the thresholds in the table above.

**BLOCK behavior (C:N < 15:1):**
- Prevent navigation to pile construction
- Display a clear, plain-language explanation:  
  *"Your recipe is too high in nitrogen. Compost built with this mix can overheat dangerously, produce ammonia, and fail to kill pathogens. Please adjust your ingredients to bring the C:N ratio above 20:1 before continuing."*
- Show which ingredients are driving the N excess and suggest correction direction (e.g., "Add more carbon-rich materials — straw, wood chips, dry leaves, cardboard")
- Do NOT require a field agent or admin override to unblock — the farmer unblocks themselves by adjusting the recipe

**WARN behavior (C:N 15:1–20:1):**
- Allow proceed but require explicit acknowledgment
- Display a warning card that the farmer must tap/click to confirm they understand the risk before proceeding
- Log the acknowledgment event to the compliance event log (timestamp, recipe ID, farmer user ID)

**PASS behavior (C:N 20:1+):**
- Allow proceed normally
- No interruption

### FR-3: Ingredient C:N Data Quality

The safety gate is only as good as the C:N data in the ingredient catalog.

- Every ingredient in the `plant_species` / ingredient catalog that can be added to a recipe must have `cn_ratio_c` and `cn_ratio_n` populated.
- If an ingredient's C:N data is NULL:
  - The system must NOT silently skip it in the calculation (this would make the calculated ratio misleadingly favorable)
  - The system must surface a warning: *"[Ingredient name] does not have C:N ratio data — the safety calculation may be incomplete. Consider removing this ingredient until its ratio is confirmed."*
  - Block proceed if more than 1 ingredient with NULL C:N data is included and the remaining ingredients alone produce a ratio below 20:1

### FR-4: Compliance Event Logging

All safety gate events must be logged to the compliance event log with the following fields:
- `event_type`: `RECIPE_CN_PASS` | `RECIPE_CN_WARN_ACKNOWLEDGED` | `RECIPE_CN_BLOCKED`
- `recipe_id` (cookbook_recipes.id)
- `pile_id` (if already assigned)
- `calculated_cn_ratio` (numeric, the actual computed ratio at time of event)
- `user_id`
- `timestamp`

This log becomes part of the regulatory evidence chain: if a pile later overheats, RICA/RAB can see whether the recipe passed, warned, or blocked — and whether the farmer acknowledged the warning before proceeding.

### FR-5: Recipe Cookbook Display

In the recipe library (Pile Cookbook view), display the C:N ratio alongside each saved recipe so farmers and field agents can see at a glance whether a saved recipe is in safe territory before applying it to a new pile.

---

## Technical Notes

### Existing Schema (as of May 2026)

```sql
-- cookbook_recipes already has:
target_cn_ratio  NUMERIC  -- user-specified target; NOT used for safety gate (use calculated value)

-- plant_species already has:
cn_ratio_c  NUMERIC  -- carbon part of the C:N ratio
cn_ratio_n  NUMERIC  -- nitrogen part of the C:N ratio

-- cookbook_recipe_ingredients links recipe to plant_species with quantity/unit
```

### Calculation Logic

The weighted aggregate C:N ratio for a recipe is:

```
aggregate_C = SUM(ingredient_quantity_normalized * cn_ratio_c) for each ingredient
aggregate_N = SUM(ingredient_quantity_normalized * cn_ratio_n) for each ingredient
aggregate_CN_ratio = aggregate_C / aggregate_N
```

Where `ingredient_quantity_normalized` normalizes all ingredients to a common unit (dry weight basis) so the proportional contribution is correct. Use the existing `measurement_unit` field on the recipe/ingredient records to handle unit conversion.

**Important:** C:N ratios should be computed on a **dry weight basis**. High-moisture ingredients (e.g., fresh green waste, animal manures) have very different effective C:N on a wet-weight vs. dry-weight basis. If the `plant_species` C:N data is on a dry-weight basis (preferred), the ingredient quantity should also be normalized to dry weight using a moisture correction factor. Document which basis the ingredient catalog uses.

### Configuration

Safety thresholds should be stored in an admin-configurable settings table (not hardcoded), with columns:
- `cn_block_threshold` (default: 15.0)
- `cn_warn_elevated_threshold` (default: 20.0)
- `cn_warn_low_threshold` (default: 20.0) [low C end]
- `cn_warn_high_threshold` (default: 40.0) [high C end]
- `cn_block_high_threshold` (default: 60.0) [extreme C end]

This allows thresholds to be updated without a deployment and supports future regulator-defined thresholds (e.g., if RICA or RAB specify their own).

---

## Acceptance Criteria

- [ ] Recipe builder displays live C:N ratio as ingredients are added/changed
- [ ] C:N ratio display is color-coded (green/yellow/orange/red) matching threshold bands
- [ ] Attempting to proceed with C:N < 15:1 is blocked with clear explanation and correction guidance
- [ ] Attempting to proceed with C:N 15:1–20:1 shows warning and requires explicit acknowledgment
- [ ] Acknowledgment of warning is logged to the compliance event log with all required fields
- [ ] Block/warn/pass events are all logged with calculated C:N ratio at time of event
- [ ] Ingredients with NULL C:N data surface a data-quality warning in the recipe builder
- [ ] C:N ratio is visible on saved recipes in the Pile Cookbook library view
- [ ] All thresholds are configurable via admin settings without code deploy
- [ ] Calculation logic is unit-aware and handles mixed measurement units correctly
- [ ] Feature is covered by unit tests for the calculation logic and threshold evaluation

---

## Linked Documentation

- RICA Market Authorisation application: `DeepSoilAI/documentation/DSAI_Africa_Ltd/plan-ricaMarketAuthorisation.prompt.md` — Section 4.0 (Platform Maturity Status) and Section 4.1 (concrete workflow walk-through)
- Patent provisional (StagePilot): `DeepSoilAI/StagePilot/patent/technical-description.md` — §recipe-to-biology dataset section
- Database migrations: `DeepSoilAI/supabase/migrations/20260422130000_create_pile_cookbook.sql` and `20250612102800_baseline.sql`
