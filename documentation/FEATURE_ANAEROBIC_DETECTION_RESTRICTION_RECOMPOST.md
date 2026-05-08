# Feature Specification: Anaerobic Detection, Pile Restriction, and Recomposting Workflow

**Module:** BioBalanced Compost Production — Xylo Biological Analysis + Pile Lifecycle  
**Status:** In active development — all items required before first Rwandan farmer enrollment  
**Priority:** HIGH — regulatory commitment made in RICA Market Authorisation application (Section 4.0, Section 4.1)  
**Owner:** Platform / Backend / Xylo AI team  
**Requested by:** James Schmidt — documented May 8, 2026  
**Related spec:** `FEATURE_RECIPE_CN_SAFETY_VALIDATION.md` (pre-construction C:N gate)

---

## Background and Purpose

The BioBalanced production cycle includes a mandatory biological quality verification step: after a compost pile completes its thermophilic temperature cycle, a physical sample is collected, microscopy media is captured, and the result is analysed by the Xylo AI engine and/or a supervising laboratory technician. This is not optional — it is the primary mechanism by which the platform verifies that a pile's biological community is healthy before the material is applied to a farm's soil.

The current platform does not yet:
1. Proactively prompt the producer that a pile is ready for sample collection
2. Classify the biological community of a sample by trophic level (what organisms are present and in what functional relationship)
3. Detect specific condition-indicators (e.g., anaerobic conditions indicated by ciliate dominance)
4. Change the pile's status based on a biological finding
5. Restrict a pile from being cleared for use when a biological problem is detected
6. Support the recomposting workflow (using restricted material as a feedstock ingredient in a new pile, with inherited tracking)

These features form a single, connected workflow. They are all committed for delivery before the first Rwandan farmer is enrolled — this commitment is documented in the RICA Market Authorisation application submitted May 2026.

---

## The Science: Why Ciliates Indicate Anaerobic Conditions

> **For engineering and product team context — not for external attribution.**

Ciliates are single-celled protozoa that thrive in low-oxygen (anaerobic) environments. In a healthy aerobic compost pile, the dominant microbial community is bacteria, fungi, flagellates, and amoebae. The presence of a high population of ciliates in a compost sample is a reliable biological indicator that the pile became oxygen-depleted at some stage during decomposition.

Anaerobic compost is problematic for three reasons:
- Anaerobic conditions do not achieve the sustained aerobic heat and microbial activity needed to neutralise pathogens reliably
- The chemistry of anaerobic decomposition (organic acids, hydrogen sulfide, ammonia) can suppress plant growth
- The biological community in anaerobic compost does not match the aerobic soil food web that soil health depends on

**Standard remediation:** recompost the material aerobically. The anaerobic pile's material, when used as a feedstock ingredient in a new aerobically-managed pile with a corrected C:N ratio and appropriate aeration, will complete a normal thermophilic cycle. The recomposted pile must be re-verified before use.

**Do not attribute this science to any specific school, program, or individual** in any platform copy, help text, or documentation. This is standard, peer-reviewed biological composting science. Reference "established soil food web ecology" or "biological composting science" generically.

---

## Feature Set

### Feature 1: Sample Pull Readiness Trigger

**What it does:** When a compost pile has completed its thermophilic cycle (based on a combination of elapsed production days and temperature history), the platform generates a visible prompt in the producer's dashboard: "This pile is ready for a biological sample pull."

**Trigger logic (to be confirmed with James):**
- Thermophilic phase complete: pile has reached target temperature range and begun cooling through the curing phase
- Minimum elapsed time from pile construction start (e.g., 21 days for hot composting)
- No active temperature threshold breach in the last N days (pile is stable, not still actively failing)

**UI requirements:**
- Actionable card or badge in the pile detail view: "Ready for Sample" with a "Log Sample Collection" CTA
- Dashboard-level notification: producers with piles in "Ready for Sample" state see a count indicator
- If the producer ignores the prompt for more than X days (configurable), escalate to a yellow warning: "Sample overdue — this pile cannot be cleared for use until a biological sample is submitted"

**Downstream:** tapping "Log Sample Collection" initiates the existing GPS-tagged sample collection workflow (operator-identified, time-stamped, QR-linked to pile) so the sample is immediately bound to this pile's record

---

### Feature 2: Soil Food Web Trophic Level Classification

**What it does:** Xylo's analysis of a compost or soil microscopy image produces not just an organism count but a structured **trophic level assessment** — classifying organisms by their functional role in the soil food web and identifying condition-specific indicators.

**Trophic classification output:**

| Trophic Level | Key Organisms | Biological Meaning |
|---|---|---|
| Level 1 — Active Bacteria | Bacterial colonies, bacterial aggregates | Primary decomposers; dominant in early composting |
| Level 2 — Fungi | Hyphal networks, fungal strands | Carbon decomposition, structural binding; important in mature compost |
| Level 3a — Bacterial feeders | Flagellates, amoebae | Feed on bacteria; indicate biologically active, aerobic community |
| Level 3b — Anaerobic indicator | Ciliates (high population) | Indicate O₂ depletion — anaerobic conditions |
| Level 4 — Predatory | Nematodes | Indicate complex, mature, stable biological community |

**Condition-specific flags produced by the classification:**

| Flag | Trigger Condition | Severity |
|---|---|---|
| `ANAEROBIC_DOMINANT` | Ciliate population exceeds configurable threshold relative to total protozoan count | Critical — triggers Restricted status |
| `BIOLOGICALLY_IMMATURE` | Organism composition indicates only Level 1 (bacteria) with minimal fungi and no flagellates/amoebae | Warning — pile may need more time |
| `FUNGAL_SUPPRESSED` | Hyphal density low relative to bacterial density at a stage where fungi should be established | Warning — recipe or aeration issue |
| `BIOLOGICALLY_MATURE` | Balanced community across Levels 1–3, appropriate organism ratios | Pass — pile cleared for use pending no other flags |
| `COMPLEX_BIOLOGY` | Nematode presence confirmed in addition to Level 1–3 | Pass (excellent) — high biological maturity |

**Important:** Thresholds for each flag (e.g., the ciliate-to-protozoan ratio that triggers `ANAEROBIC_DOMINANT`) must be:
- Stored in a configurable admin settings table (not hardcoded)
- Reviewable and adjustable by RICA / RAB as part of the Phase 2 regulatory dialogue — this is explicitly committed in the MA (regulator-configurable thresholds)
- Seeded with defensible initial values derived from biological composting science; James to confirm initial values before shipping

**Xylo analysis result display:** the pile record's "Biological Analysis" section should show:
- Organism presence summary (what was found, at what relative density)
- Trophic level classification (which levels are represented)
- Condition flag(s) generated
- Overall assessment: PASS / WARNING / RESTRICTED
- Technician review field: lab tech can add an observation note and confirm or escalate the flag

---

### Feature 3: Pile Biological Restriction Status

**What it does:** When the Xylo analysis (or a lab technician's confirmed review) produces a `RESTRICTED` flag (specifically, `ANAEROBIC_DOMINANT` or any future Critical-severity flag), the pile's status changes to **Restricted** and a set of downstream consequences are enforced.

**Status change:**
- Pile status transitions to `RESTRICTED` (new status value, alongside existing statuses like `IN_PROGRESS`, `FINISHED`, `APPLIED`)
- A restricted pile **cannot** be:
  - Marked as `FINISHED`
  - Moved to an application record (it cannot be "applied to field")
  - Cleared for any field use
- The restriction is **only lifted** through the Recomposting workflow (Feature 4) and successful completion of a mandatory re-verification sample

**Compliance event logging (on restriction trigger):**
```
event_type:         PILE_RESTRICTED
pile_id:            [uuid]
trigger:            ANAEROBIC_DOMINANT (or other Critical flag)
sample_id:          [uuid — the sample that triggered the finding]
calculated_flag:    [the specific Xylo classification flag]
organism_summary:   [JSON — organism counts/percentages at time of analysis]
confirmed_by:       [user_id of lab tech if manually confirmed, or "XYLO_AUTO"]
timestamp:          [UTC]
```

**Notifications on restriction:**
1. Producer dashboard: full-screen alert on next login + push/SMS notification
2. Aqua-Matrix field team: alert via platform notification + email
3. Regulator dashboard (once live): compliance event appears as a flagged pile requiring follow-up
4. All notification content must include: pile ID, pile location (GPS), the specific biological finding, and the required next steps (contact Aqua-Matrix, initiate recomposting workflow)

---

### Feature 4: Recomposting Workflow

**What it does:** Allows the producer to formally designate the material from a Restricted pile as a feedstock ingredient in a new pile recipe. Creates a permanent audit link between the restricted pile and the new pile. Applies an enhanced-monitoring flag to the new pile that enforces mandatory re-verification before clearance.

**Initiating recomposting:**
- On the Restricted pile's record, a "Recompost This Material" CTA becomes available (only visible when pile is in Restricted status)
- Tapping it prompts the producer to: (a) confirm the volume of material being moved to recomposting, (b) select or create a new pile that will receive this material as an ingredient
- The material is added to the new pile's recipe as an ingredient with a special tag: `RECOMPOSTED_FROM: [original_pile_id]`

**Audit linkage created:**
```
Original restricted pile record:
  - status: RESTRICTED / REPROCESSED
  - reprocessed_into_pile_id: [new_pile_uuid]
  - reprocessing_initiated_at: [timestamp]
  - reprocessing_volume: [quantity + unit]

New pile record:
  - contains_recomposted_material: true
  - source_restricted_pile_id: [original_pile_uuid]
  - enhanced_monitoring_flag: true
  - mandatory_reverification_required: true
```

**Enhanced monitoring on the new pile:**
- The new pile cannot be cleared for field use until a biological sample is pulled **and passes a Clean biological assessment** — regardless of its temperature trajectory
- The sample pull readiness trigger (Feature 1) activates as normal, but the pile's clearance gate requires biological verification, not just time/temperature criteria
- If the new pile's Xylo result is also flagged (another anaerobic finding or other Critical flag), the restriction cycle repeats — the new pile enters Restricted status and the chain continues
- The enhanced monitoring flag is **not inheritable**: a pile built from a recomposted pile that subsequently passes verification does not carry the enhanced flag forward unless it too contains recomposted-from-restricted material

**Compliance event logging (on recomposting initiation):**
```
event_type:         PILE_RECOMPOST_INITIATED
original_pile_id:   [uuid]
new_pile_id:        [uuid]
volume_recomposted: [quantity + unit]
initiated_by:       [user_id]
timestamp:          [UTC]
```

**Compliance event logging (on new pile clearance after mandatory re-verification):**
```
event_type:         PILE_RECOMPOST_CLEARED
original_pile_id:   [uuid]
new_pile_id:        [uuid]
clearance_sample_id:[uuid]
clearance_xylo_flag:BIOLOGICALLY_MATURE (or COMPLEX_BIOLOGY)
cleared_by:         [user_id of tech + XYLO_AUTO]
timestamp:          [UTC]
```

---

## Acceptance Criteria

### Feature 1 — Sample Pull Readiness Trigger
- [ ] Pile detail view shows "Ready for Sample" prompt when trigger conditions are met
- [ ] Dashboard shows count of piles in "Ready for Sample" state
- [ ] "Log Sample Collection" CTA from the prompt initiates the existing GPS-tagged sample workflow and binds the sample to the pile
- [ ] Overdue sample warning appears after configurable number of days without a submitted sample
- [ ] Trigger conditions (minimum days, temperature criteria) are admin-configurable

### Feature 2 — Trophic Level Classification
- [ ] Xylo analysis output includes trophic level classification alongside organism identification
- [ ] Each of the five condition flags can be generated from analysis results
- [ ] `ANAEROBIC_DOMINANT` flag triggers automatically when ciliate threshold is exceeded
- [ ] Lab technician can add an observation note and manually confirm or escalate any flag
- [ ] Thresholds for all flags are stored in admin-configurable settings (not hardcoded)
- [ ] Classification results are displayed clearly in the pile's biological analysis section
- [ ] PASS / WARNING / RESTRICTED overall assessment is shown prominently

### Feature 3 — Pile Biological Restriction Status
- [ ] A pile with a Critical biological flag transitions to Restricted status automatically (or on lab tech confirmation)
- [ ] Restricted piles cannot be marked Finished, moved to an application record, or cleared for use
- [ ] Restriction trigger creates a compliance event log entry with all required fields
- [ ] Producer receives immediate notification (push/SMS + dashboard alert) on restriction
- [ ] Aqua-Matrix field team receives simultaneous notification
- [ ] Regulator dashboard shows restricted pile as a compliance event requiring follow-up

### Feature 3b — Above-Ground Plant Health and Pest Pressure Linkage (field sample context only)

> This sub-feature applies when the biological restriction or flag originates from a **field soil sample** (Walk-Through 3 scenario), not a compost pile. When anaerobic soil conditions are detected at a GPS-tagged field location, the area record is simultaneously flagged for above-ground assessment.

- [ ] When a field-area anaerobic flag is triggered, the area record is also flagged with an `ABOVE_GROUND_ASSESSMENT_REQUIRED` status
- [ ] The Aqua-Matrix field agent's site visit workflow includes a structured above-ground observation form attached to the same GPS-linked area record: crop stress indicators, disease signs (type and severity), pest species and pressure level, plant structural observations, drainage and physical land condition notes
- [ ] Above-ground observation fields are logged with timestamp, operator identity, and GPS coordinates — bound to the same area record as the soil biological finding
- [ ] The area record displays both layers together: below-ground (Xylo biological result) and above-ground (field agent observation) in a unified view readable by the supervising regulator
- [ ] Structural/design remediation requirements (drainage, terracing, physical soil work) can be documented as separate remediation steps in the area's remediation plan, sequenced before biological treatments
- [ ] Regulator dashboard shows the combined below-ground + above-ground flag on the area record as a single compliance event with both layers attached
- [ ] Follow-up above-ground observations can be logged by the field agent on subsequent visits, building a longitudinal above-ground + below-ground recovery record for the area

### Feature 4 — Recomposting Workflow
- [ ] "Recompost This Material" CTA is available on Restricted pile records only
- [ ] Initiating recomposting requires producer to confirm volume and select or create the recipient pile
- [ ] Recomposted material is added to new pile's recipe as an ingredient with `RECOMPOSTED_FROM` tag
- [ ] Original pile record is updated with `REPROCESSED` status and link to new pile
- [ ] New pile receives `enhanced_monitoring_flag: true` and `mandatory_reverification_required: true`
- [ ] Enhanced-monitoring piles cannot be cleared without a successful biological re-verification sample
- [ ] All recomposting events (initiation + clearance) are logged to compliance event log with required fields
- [ ] Enhanced monitoring flag is not inheritable through a subsequent pile that passes clearance

---

## Technical Notes

### New pile status values needed
Current pile statuses (from schema): `PILE_RECIPE`, `PILE_RECIPE_DEFINED`, `PILE_RECIPE_COMPLETED` + existing lifecycle statuses.

New values to add:
- `RESTRICTED` — pile has a Critical biological finding; blocked from clearance
- `REPROCESSED` — restricted pile whose material has been designated for recomposting; original pile record closed

### Schema additions (draft — engineering to confirm)

```sql
-- On piles table (or pile_builds):
biological_status           TEXT,          -- PASS | WARNING | RESTRICTED | REPROCESSED
restricted_at               TIMESTAMPTZ,
restriction_trigger_flag    TEXT,          -- e.g. 'ANAEROBIC_DOMINANT'
restriction_sample_id       UUID,          -- FK to the sample that triggered restriction
reprocessed_into_pile_id    UUID,          -- FK to the new pile receiving the material
reprocessed_at              TIMESTAMPTZ,
reprocessing_volume         NUMERIC,
reprocessing_volume_unit    TEXT,
enhanced_monitoring_flag    BOOLEAN NOT NULL DEFAULT false,
mandatory_reverification_required BOOLEAN NOT NULL DEFAULT false,
source_restricted_pile_id   UUID,          -- if this pile was built from restricted material

-- On cookbook_recipe_ingredients (or pile_build_ingredients):
recomposted_from_pile_id    UUID,          -- if this ingredient came from a restricted pile
```

### Configurable thresholds table (new or extend existing)
```sql
-- admin_settings or platform_thresholds table:
ciliate_dominant_threshold_pct    NUMERIC DEFAULT 0.60, -- ciliates > 60% of total protozoa = ANAEROBIC_DOMINANT
overdue_sample_warning_days       INT DEFAULT 7,         -- days after readiness trigger before warning
```

---

## Linked Documentation

- RICA Market Authorisation: [plan-ricaMarketAuthorisation.prompt.md](DSAI_Africa_Ltd/plan-ricaMarketAuthorisation.prompt.md) — Section 4.0 maturity table (5 new rows) and Section 4.1 (second walk-through)
- C:N safety validation spec: [FEATURE_RECIPE_CN_SAFETY_VALIDATION.md](FEATURE_RECIPE_CN_SAFETY_VALIDATION.md) — companion pre-construction safety gate
- Pile cookbook schema: `DeepSoilAI/supabase/migrations/20260422130000_create_pile_cookbook.sql`
- Baseline schema (pile_recipes, plant_species C:N data): `DeepSoilAI/supabase/migrations/20250612102800_baseline.sql`
