# Pilot Checklist — Field, Lab, Mapping, and Xylo Integration

Date: January 18, 2026
Audience: Program leads, extension officers, lab technicians, and Xylo agent designers.

---

## Objectives
- Unify the regenerative cycle: residues → compost/biology → brews/extracts → field application → feedback.
- Make tracking simple: QR codes, GPS provenance, temperature cycles, microscope images.
- Ensure Xylo analyzes, maps, and guides—agnostic to chosen AI provider.

## Roles
- Farmers: Capture field photos, scan QR, follow guidance.
- Extension Officers: Support setup, sampling, and training.
- Lab Technicians: Scan QR, prepare slides, capture images, submit to Xylo.
- Program Leads: Monitor dashboards, resolve blockers, coordinate reporting.

## Equipment & Setup
- QR stickers/labels and unique ID schema for piles and brews.
- Smartphones with camera and GPS (Android/iOS).
- Desktop microscope with capture software (DSAI).
- Sprayers/fertigation for field application.
- Internet access (low-bandwidth acceptable).

## Pre-Pilot Configuration
- Define ID schema: `PILE-<region>-<site>-<YYYYMMDD>-<seq>`; `BREW-<pile-id>-<YYYYMMDD>-<batch>`.
- Print/apply QR per pile and brew vessel.
- Set up mobile app for QR scanning and GPS capture.
- Configure user accounts and permissions (farmers, technicians, officers).
- Prepare compost SOPs and brew/extract recipes.

## Day 0 — Onboarding & Validation
- Train teams on QR scanning, GPS capture, and photo notes.
- Validate microscope capture flow and upload to user records.
- Test Xylo analysis on sample images; confirm recommendations appear.

## Field Sampling Workflow
- Scan pile QR → auto-log GPS → add notes (materials, moisture).
- Daily temperature logging: min/max; note turning events.
- Mid-cycle microscope capture for biology check (optional in-field capture).
- Pre-application scan: record GPS, crop stage, and planned rate.

## Lab Processing Workflow
- Scan QR for the sample (pile or brew); confirm user/batch.
- Prepare slide → insert into microscope → press Start.
- Capture 3–5 images at standard magnifications; system uploads automatically.
- Add optional notes (odor, texture, visible fungi) and submit.

## Data Ingestion & Mapping
- All scans (QR/GPS), temperatures, and images attach to the pile/batch record.
- Xylo maps images and events via metadata (IDs, GPS, timestamps).
- Provenance: sampling and application locations visualized on coverage maps.

## Xylo Analysis & Guidance
- Image analysis: assess microbial diversity and balance.
- Brew tuning: adjust aeration time, dilution, and application rate.
- Scheduling: recommend application timing by crop stage and weather.
- Feedback loop: highlight trends; propose recipe/time changes next cycle.

## Provider-Agnostic Agent Directives (for Xylo)
- Unify: Always treat the system as a cycle; link inputs, processes, outputs, and applications.
- Map: Use QR/GPS metadata to anchor every sample and application.
- Guide: Provide step-by-step, plain-language instructions at each stage.
- Verify: Leverage microscope images to validate biological readiness.
- Adapt: Adjust recommendations based on local materials and outcomes.
- Respect: Keep data private; share aggregate insights only.

## Automation Path (Funding-Enabled)
- One-click lab capture: scan QR → load slide → Start → auto-upload/analyze.
- Alerts: temperature deviations, turning reminders, brew readiness.
- Batch mode: queue multiple samples per technician with auto-ID mapping.
- Dashboards: GPS coverage, biology trends, yield and input efficiency.

## Quality Gates & Metrics
- Compost maturity confirmed by temperature cycles and biology indicators.
- Brew/extract quality via image checks and standard timing.
- Field application coverage via GPS.
- Outcomes: soil health indicators, yield consistency, input efficiency.

## Daily/Weekly Cadence
- Daily: temperature logging; scan events; note anomalies.
- Weekly: review Xylo recommendations; adjust schedules and recipes.
- Biweekly: microscope checks for key piles/batches; update dashboards.

## Success Criteria
- Smooth workflows with minimal steps for farmers and technicians.
- Clear, actionable guidance from Xylo throughout the cycle.
- Visible improvements in soil and crop metrics over the pilot.
- Confidence to scale with partial or full automation.

---
Use this checklist to configure Xylo’s global agents and to run the pilot consistently, regardless of the chosen AI provider. It ensures the biology is tracked as a cycle and makes microscopy an easy, routine part of the process.