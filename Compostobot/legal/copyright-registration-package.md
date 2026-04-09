# Xylo Compostobot — Copyright Registration Package

**Document Type:** Copyright Registration Preparation — Internal Reference
**Entity:** Micro Bio Grow LLC, 5 Timber Drive, Caldwell, NJ 07006
**Claimant / Author:** James Alfred Schmidt (individual works) and/or Micro Bio Grow LLC (works made for hire)
**Prepared:** March 2026
**Status:** Pending review before filing

> **Attorney note:** Please advise on (1) whether the works below should be registered separately or as a group under a single application; (2) authorship designation — James Schmidt as individual author vs. MBG LLC as employer/work-for-hire claimant; and (3) whether to file before or after the provisional patent application.

---

## 1. Why Register — Quick Reference

| Protection | Automatic? | Registration Required? | Benefit of Registration |
|-----------|-----------|----------------------|------------------------|
| Copyright exists | Yes, upon creation | No | Basic protection exists without filing |
| Statutory damages (up to $150,000/infringement for willful) | No | Yes | Only available if registered before infringement (or within 3 months of publication) |
| Attorney's fees recovery | No | Yes | Only available if registered timely |
| Public record of ownership | No | Yes | Creates presumption of validity in litigation |
| Customs recordation | No | Yes | Enables US Customs enforcement |

**Registration fee:** $65 per application (online eCO system) or $85 (paper). Group registration of related unpublished works may cover multiple files under one application.

**Registration system:** US Copyright Office eCO at copyright.gov/registration

---

## 2. Works to Register

### 2.1 Software Code

| Work | Description | Format | Recommended Form Type |
|------|-------------|--------|----------------------|
| BioBalanced Compliance Rule Engine | TypeScript implementation of the BioBalanced composting compliance logic — minimum turn counts, pathogen-kill temperature thresholds, moisture targets, turn urgency escalation, organic certification mode. Production file: `compostTurnLogic.ts` | .ts source files | TX (Computer Program) |
| Compost Pile Management Data Layer | Database schema, API routes, and service modules for compost pile records, recipe management, ingredient tracking, turn event logging, temperature/moisture storage. Production files across `src/` in DSAI_backend | .ts, .sql source files | TX (Computer Program) |
| Xylo Compostobot Agent Module | AI agent configuration, MCP tool definitions for compost pile data access, agentic workflow orchestration for compost management commands. Production integration within Xylo agent framework | .ts source files | TX (Computer Program) |
| Robot Integration Layer — Driver Interface | Platform-agnostic driver interface supporting ROS 2, REST API, MQTT, and Custom SDK robot communication. Abstract driver interface + protocol adapters | .ts source files | TX (Computer Program) |
| Compliance State Machine Engine | Finite state machine implementation tracking pile lifecycle: CONSTRUCTION through CERTIFIED/REMEDIATION, with full transition logging and audit trail generation | .ts source files | TX (Computer Program) |
| Automated Sample Collection Trigger | Logic module detecting ambient temperature return (core within 5°F of ambient for 48h+), generating sample collection requests, and dispatching to XyloDrone/robot/manual notification | .ts source files | TX (Computer Program) |

### 2.2 Written Documentation

| Work | Description | Format | Recommended Form Type |
|------|-------------|--------|----------------------|
| Compostobot Patent Technical Description | Standalone provisional patent technical specification (~400 lines, PHOSITA-level) | .md | TX (Literary Work) |
| Compostobot Figures and Diagrams Descriptions | Patent figure specifications for 6 system diagrams | .md | TX (Literary Work) |
| Compostobot Prior Art Summary | Prior art survey covering 4 categories of prior art | .md | TX (Literary Work) |
| Compostobot Invention Disclosure Statement | Invention disclosure with novelty points, reduction to practice, relationship to other filings | .md | TX (Literary Work) |
| Compost Production Guidelines | MBG proprietary compost production methodology, BioBalanced compliance standards, pile management protocols | .md | TX (Literary Work) |

### 2.3 Database Schema and Configuration

| Work | Description | Format | Recommended Form Type |
|------|-------------|--------|----------------------|
| Compost pile database schema | Supabase/PostgreSQL schema defining piles, turns, temperature_readings, moisture_readings, recipes, ingredients, compliance_events tables with RLS policies | .sql | TX (Computer Program) |
| BioBalanced compliance parameter configurations | Configurable threshold files for multiple certification standards (BioBalanced, NOP, RAB, EU Organic) | .json / .ts | TX (Computer Program) |

---

## 3. Registration Information

### 3.1 Applicant / Claimant Information

```
Claimant Name:     Micro Bio Grow LLC
Address:           5 Timber Drive, Caldwell, NJ 07006
Contact:           James Alfred Schmidt
Email:             code@mbgai.io
Phone:             201.247.5058
```

### 3.2 Author Information

```
Author:            James Alfred Schmidt
Citizenship:       United States
Domicile:          New Jersey, United States
Year of Birth:     [REDACTED — required on form]
Nature of Authorship: Computer program; text of written documentation
```

### 3.3 Work Information

```
Title:             Xylo Compostobot Software and Documentation Collection
Year of Completion: 2026
Date of First Publication: Unpublished (if registering before release)
                           OR [publication date] if already released
Nation of First Publication: United States
```

---

## 4. Group Registration Strategy

**Recommended approach:** Register as a group of unpublished works under a single application ($65 total):

- **Group eligibility requirements:**
  1. All works must be unpublished (or published on the same date)
  2. All works must have the same copyright claimant
  3. The group must contain no more than 10 works (or use the "group of unpublished works" option)

- **Grouping strategy:**
  - **Application 1 (Software):** Group all 8 software/code works (§2.1 + §2.3) as a "group of unpublished works" — $65
  - **Application 2 (Documentation):** Group all 5 written documentation works (§2.2) — could be included in Application 1 if under 10 total works, or filed separately for $65

- **Budget-optimized approach:** Combine all 13 works into one or two group applications at $65 each. Maximum cost: $130. Minimum cost if all fit in one group: $65.

---

## 5. Deposit Requirements

For electronic registration via eCO:
- **Computer programs:** Upload identifying portions — first 25 pages and last 25 pages of source code, with trade secrets (if any) redacted. If the entire work is less than 50 pages, upload the entire work.
- **Written documentation:** Upload complete copy in PDF format.

---

## 6. Relationship to Other Registrations

| Registration | Relationship |
|-------------|-------------|
| **StagePilot Copyright** | The StagePilot software and documentation are registered separately. The Compostobot integrates with StagePilot for microbial analysis but is independently authored software. |
| **XyloDrone Copyright** | The XyloDrone software is registered separately. The Compostobot triggers XyloDrone for sample collection but uses independent code. |
| **Compostobot Provisional Patent** | The patent covers the functional invention; the copyright covers the specific expression (source code, documentation text). Both should be filed. |

---

*This document is confidential and intended for copyright registration preparation only.*
*Micro Bio Grow LLC — March 12, 2026*
