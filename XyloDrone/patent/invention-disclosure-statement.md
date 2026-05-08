# Invention Disclosure Statement — XyloDrone™

**Submitted to:** Lawrence G. Fridman, Esq. (or self-filed by inventor)
**Submitting Entity:** Micro Bio Grow LLC, a New Jersey limited liability company ("MBG LLC")
**Submission Date:** March 12, 2026
**Confidential — Attorney-Client Privileged — Work Product**

---

## 1. Inventor Information

| Field | Information |
|-------|-------------|
| **Full Legal Name** | James Alfred Schmidt |
| **Title / Role** | Founder, Micro Bio Grow LLC |
| **Address** | 5 Timber Drive, Caldwell, NJ 07006 |
| **Citizenship** | United States |
| **Email** | code@mbgai.io |
| **Phone** | 201.247.5058 |

---

## 2. Assignee Information

**Assignee:** Micro Bio Grow LLC
**State of Organization:** New Jersey, United States
**Type:** Limited Liability Company
**Principal Place of Business:** 5 Timber Drive, Caldwell, NJ 07006

---

## 3. Date and Circumstances of Conception

| | |
|-|-|
| **Date of Conception** | March 2026 |
| **First Disclosure** | This document (attorney-client privileged) |
| **Reduction to Practice** | Partial — the GPS zone management concepts and cloud platform database schema for zones, samples, and collection events are implemented in the DeepSoilAI production platform; the StagePilot automated microscopy pipeline that would analyze collected samples is a functional prototype described in the companion StagePilot provisional patent application. The physical drone payload and onboard collection firmware are in design phase. |

The invention was conceived as a natural upstream extension of the DeepSoilAI biological soil analysis platform. After building the StagePilot automated microscopy system (which analyzes soil samples) and the Xylo AI agent (which interprets results), the identified bottleneck was the manual, error-prone, compaction-inducing process of getting soil samples from the field to the lab. The XyloDrone solves the first mile of the sample pipeline.

---

## 4. Title of Invention

**Unmanned Vehicle Soil Sample Collection and Aerial Survey System with GPS-Referenced Zone Management, Dual-Mode Collection (Autonomous Mission and Manual Operator-Directed), Multi-Depth Subsurface Biological Mapping, and Integrated Cloud-Based Microscopy Analysis Pipeline**

---

## 5. Problem Statement

### 5.1 What Problem Does the Invention Solve?

1. **Soil compaction from vehicle traffic** — conventional vehicle-based sample collection (pickup trucks, ATVs, tractors) exerts 20–40 PSI ground pressure at the collection point, compressing soil structure and producing biologically unrepresentative samples. The XyloDrone collects with zero ground pressure.

2. **Physical field marker dependency** — current practice requires placing QR tags, flags, or stakes at each sample location. Markers degrade, are displaced, and require human presence. The XyloDrone uses persistent GPS zones — no physical markers needed.

3. **Manual metadata transcription** — handwritten field notes linking a sample bag to a field location are error-prone and break the chain-of-custody between field and lab. The XyloDrone creates a digital chain-of-custody from GPS collection through laboratory analysis with no manual data entry.

4. **Inaccessible terrain** — steep hillsides, wetlands, dense canopy, research plots, smallholder farms, and remote areas cannot be reached by vehicles. The XyloDrone flies to them.

5. **No subsurface biological maps** — conventional sampling produces isolated point measurements with no spatial or vertical biological modeling. The XyloDrone's systematic multi-depth, multi-zone collection enables three-dimensional biological mapping.

6. **No longitudinal biological records** — re-sampling the same location across seasons or years is difficult when physical markers are lost or field conditions change. Persistent GPS zones ensure re-sampling precision indefinitely.

### 5.2 How Does the Invention Solve It?

The system integrates five innovations into a unified pipeline:
1. UAV-mounted soil coring payload with zero ground pressure;
2. GPS-referenced persistent zones managed in a cloud platform, replacing physical markers;
3. Automated digital chain-of-custody from GPS to barcode to lab scan to AI analysis;
4. Multi-depth collection enabling three-dimensional biological distribution modeling;
5. Longitudinal zone records enabling biological time-series analytics.

---

## 6. Novelty Points

1. **UAV soil sampling payload for biological analysis**: No known UAV system collects soil samples specifically for laboratory microscopy-based biological organism identification and quantification. Existing agricultural UAVs perform aerial imaging only.

2. **GPS zones replacing physical markers**: No known soil sampling system uses persistent GPS-bounded zones as the authoritative sample identity mechanism, eliminating physical field marker dependency entirely.

3. **Unified field-to-microscope spatial schema**: The system uses the same coordinate schema logic from field zones through to microscope grid positions, creating an unprecedented end-to-end spatial data model.

4. **Three-dimensional subsurface biological mapping**: Multi-depth UAV sampling combined with AI organism detection produces 3D biological models (horizontal heatmaps + vertical profiles + temporal overlays) not available from any known prior art.

5. **AI predictive interpolation of biological activity**: The system predicts biological activity at unsampled locations using measured neighbor data and agronomic covariates, producing full-field biological coverage maps from sparse physical samples.

6. **Compaction-free sampling preserving biological representativeness**: The explicit design goal of eliminating compaction as a biological sample integrity measure distinguishes MAV from vehicle-based collection.

7. **Longitudinal per-zone biological time-series**: Persistent zone records accumulating collection events over time create continuous biological monitoring records.

8. **Integration with autonomous compost verification**: The XyloDrone serves as the sample collection mechanism triggered by the Compostobot's compliance engine upon pile completion — an autonomy-to-autonomy pipeline.

9. **Manual operator-directed collection with on-the-fly GPS zone registration**: The system supports a manual flight mode in which the operator pilots the drone to any location in real time (no pre-defined flight plan required), initiates collection from the ground station, and the platform captures GPS coordinates at the moment of collection — automatically creating or updating a persistent GPS-referenced zone record on the spot. This enables reactive, opportunistic sampling during a concurrent aerial survey pass and allows pre-programmed mission mode and manual mode to be combined within a single flight session. No known soil sampling system provides this real-time GPS zone registration-at-collection capability.

---

## 7. Relationship to Other MBG Filings

| Filing | Relationship |
|--------|-------------|
| **StagePilot Provisional Patent** | The XyloDrone is described as §7.10 alternative embodiment in the StagePilot filing (branded as "XyloDrone™" in heading). This standalone filing provides independent patent priority. |
| **Compostobot Provisional Patent** | The Compostobot triggers the XyloDrone for compost sample collection upon pile completion. XyloDrone §5.11 describes this integration. |
| **StagePilot Copyright Registration** | StagePilot software analyzes samples collected by XyloDrone. |
| **XyloDrone Copyright Registration** | The XyloDrone onboard firmware, GPS zone management software, and biological mapping engine code will be registered separately. |
| **XYLO Trademark** | "XYLO" is the umbrella AI agent brand. |
| **XYLODRONE Trademark** | "XYLODRONE" is the product name trademark for this system. |

---

## 8. Drawings / Figures

See companion document: `figures-descriptions.md`

---

## 9. Prior Art Awareness

See companion document: `prior-art-summary.md`

---

## 10. Filing Strategy

| Item | Detail |
|------|--------|
| **Filing Type** | Provisional Patent Application (35 U.S.C. §111(b)) |
| **Filing Entity** | Self-filed by inventor via USPTO Patent Center (patentcenter.uspto.gov) |
| **Entity Status** | Micro entity ($160 filing fee) |
| **Non-Provisional Deadline** | 12 months from provisional filing date |
| **Companion Filings** | StagePilot provisional (separate), Compostobot provisional (separate) |

---

*This document is confidential and protected by attorney-client privilege and work product doctrine.*
*Micro Bio Grow LLC — March 12, 2026*
