# Invention Disclosure Statement — Xylo Compostobot™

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
| **Phone** | 973-865-6433 |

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
| **Reduction to Practice** | Partial — the BioBalanced Compliance rule engine is implemented and deployed in the DeepSoilAI production platform (`compostTurnLogic.ts`); the compost pile database schema (piles, turns, temperature readings, recipes, ingredients) is operational; the Xylo AI agent framework is deployed in production. Robot integration and physical compost management are in design phase. |

The invention was conceived in the context of building the DeepSoilAI platform — MBG's proprietary soil microbiology analysis system. The specific need identified was closing the feedback loop between biological soil analysis (what the StagePilot imaging system measures) and the agronomic practice that analysis should inform: the production of biologically optimized compost.

**Partial reduction to practice:**
- The **BioBalanced Compliance Rule Engine** — including minimum turn counts (3), pathogen-kill temperature thresholds (131°F for 72h), moisture targets (50%), turning urgency escalation (temperature-triggered turn decisions) — is implemented in `compostTurnLogic.ts` and deployed in the production DeepSoilAI platform.
- The **compost pile production database** — including pile records, recipe management, ingredient tracking, turn event logging, temperature reading storage, and moisture readings — is operational in the production Supabase/PostgreSQL database.
- The **Xylo AI agent platform** — including chat interface, MCP (Model Context Protocol) tool integration for compost pile data access, and agentic workflow orchestration — is deployed in production.
- The **StagePilot microscopy pipeline** — the biological verification component that would analyze compost samples — is described in the companion StagePilot provisional patent application.

---

## 4. Title of Invention

**AI-Directed Autonomous Compost Production System with Compliance Rule Engine, Sensor-Driven Process Management, and Closed-Loop Microbial Quality Verification**

---

## 5. Problem Statement

### 5.1 What Problem Does the Invention Solve?

Compost production is a biological process critically sensitive to temperature, moisture, aeration, and time management. Current practice relies on manual monitoring (inserting thermometers, recording by hand), subjective assessment (squeeze test for moisture), and informal operator knowledge for turn timing decisions. This produces:
- Inconsistent biological quality across batches
- No continuous monitoring — critical events missed between manual checks
- No automated compliance documentation for certification programs
- No biological verification of finished product quality
- Labor-intensive physical pile management
- No systematic feedback loop from biology results to process improvement

### 5.2 How Does the Invention Solve It?

1. **Continuous sensor monitoring** replaces intermittent manual checks
2. **AI compliance rule engine** replaces human turn-timing decisions
3. **Robot-executed physical operations** replaces manual labor
4. **Automated sample collection trigger** on process completion replaces ad-hoc sampling (or no sampling)
5. **Integrated microscopy and AI analysis pipeline** replaces the absence of biological verification
6. **Machine learning feedback loop** replaces informal operator learning

---

## 6. Novelty Points

The following features, individually and in combination, are believed to be novel:

1. **AI agent directing compost production**: An AI agent (not a simple timer or threshold controller) operating a full compliance rule engine with configurable standards, evaluating continuous sensor data and issuing action commands to a robot.

2. **BioBalanced Compliance as codified machine-readable rules**: MBG's proprietary composting standards encoded as configurable parameters in a software rule engine, enforceable by autonomous systems rather than human operators.

3. **Compliance state machine with full audit trail**: A finite state machine tracking pile state from construction through certification, with every transition logged with sensor context — constituting verifiable compliance documentation.

4. **Automated sample collection trigger on ambient return**: The system detects process completion (ambient temperature return) and automatically initiates biological quality verification — no human decision to sample required.

5. **Closed-loop biological verification**: Compost production is validated not by process compliance alone (temperature/time/turns) but by actual measured biological outcomes through microscopy and AI organism detection. The system verifies that the process produced the desired biological result.

6. **ML feedback from biology to recipe**: Machine learning models trained on the accumulating recipe-to-biology dataset optimize future production parameters. Each cycle's biological results improve the next cycle.

7. **Platform-agnostic robot integration**: The AI agent is decoupled from any specific robot hardware via pluggable drivers (ROS 2, REST, MQTT, custom SDK). Robot manufacturers are interchangeable.

8. **Multi-standard compliance evaluation**: Simultaneous evaluation of a single pile against multiple certification standards (BioBalanced, NOP, RAB, EU Organic), with the most stringent governing — reducing the need for separate process management per standard.

9. **Integration with upstream sample collection and downstream microscopy**: The Compostobot triggers the XyloDrone for sample collection and the StagePilot for analysis, creating an end-to-end automated ecosystem from compost production through biological verification without separate manual workflows.

---

## 7. Relationship to Other MBG Filings

| Filing | Relationship |
|--------|-------------|
| **StagePilot Provisional Patent** | The Compostobot is also described as §7.12 alternative embodiment in the StagePilot filing. This standalone filing provides independent patent priority. |
| **XyloDrone Provisional Patent** | XyloDrone is one of the sample collection mechanisms the Compostobot triggers. The XyloDrone has its own standalone filing. |
| **DeepSoilAI Platform Provisional Patent** | A fourth provisional covers the DeepSoilAI platform as an integrated system. The platform provisional captures liquid amendment production (tea brewing, extract production), equipment sanitation gate, B:F ratio plant successional qualification, and enterprise compliance certification — capabilities that extend beyond this Compostobot standalone filing and that require platform-level priority. The liquid amendment sections in this Compostobot filing (§5.10) and in the platform filing are complementary: this filing establishes the Compostobot's individual priority for liquid amendment production; the platform filing establishes the integration-level priority for the full pipeline. |
| **StagePilot Copyright Registration** | The StagePilot firmware and software (the microscopy pipeline the sample would flow through) is covered by copyright registration. |
| **Compostobot Copyright Registration** | The Xylo Compostobot agent software, BioBalanced rule engine code, and robot integration code will be registered separately. |
| **Platform Copyright Registration** | The platform-level backend, frontend, mobile, and database works are covered by a separate platform copyright registration package. |
| **XYLO Trademark** | "XYLO" is the umbrella AI agent brand under which the Compostobot agent operates. |
| **COMPOSTOBOT Trademark** | "COMPOSTOBOT" is the product name trademark for this specific product. |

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
| **Companion Filings** | StagePilot provisional (separate), XyloDrone provisional (separate), DeepSoilAI Platform provisional (separate) |

---

*This document is confidential and protected by attorney-client privilege and work product doctrine.*
*Micro Bio Grow LLC — March 12, 2026*
