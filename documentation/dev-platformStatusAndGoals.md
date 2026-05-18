# DeepSoilAI — Platform Status, Feature Goals & Open Work

**Last updated:** May 16, 2026
**Purpose:** Internal working doc to track what's built, what's in progress, and what needs to happen next. Not for external distribution.

---

## Status Key
- ✅ Working / shipped
- 🔄 In progress / partially implemented
- ⬜ Not started / needs to be built
- ❓ Open question / decision needed

---

## Core Platform Features

### Microscope / farmLab Layer
| Feature | Status | Notes |
|---|---|---|
| Microscope software integration | ✅ | Working |
| Auto-log media to cloud / user account | ✅ | Working — included in briefing |
| Auto-measure biology from image (AI) | ⬜ | **Next priority.** Not active yet. This is the core AI measurement feature — needs to be built and woven into Xylo |

### Regulatory / Compliance Layer
| Feature | Status | Notes |
|---|---|---|
| Safety, certification, compliance framework | 🔄 | Partially implemented — some features not fully live |
| Compost flagging system | 🔄 | Designed. Needs testing before it can be relied on |
| Dangerous temperature flagging → notification chain | 🔄 | Designed. Chain of events triggers notification to Aqua-Matrix and regulatory chain. Not fully implemented |
| Cell phone push notifications | ⬜ | Not done yet. Required for the flagging → alert system to work end-to-end |

### Communications / Alert System
| Feature | Status | Notes |
|---|---|---|
| AM rapid response trigger (phone / video / text) | 🔄 | Designed. When flagging fires, Aqua-Matrix is notified and reaches out to farmer/producer directly |
| All comms flow through DSAI (controlled ecosystem) | ⬜ | Goal: control as much of the comms chain as possible so all alerts, messages, and responses route through the platform. Not built yet |

### Infrastructure
| Feature | Status | Notes |
|---|---|---|
| Xylo in own container | ✅ | Done — recently moved |
| PII layer in own container | ⬜ | Should mirror what was done for Xylo. Not done yet |
| PII stripping (user data) | ❓ | See open questions below |

### Xylo (AI Assistant Layer)
| Feature | Status | Notes |
|---|---|---|
| Core Xylo | ✅ | Running in own container |
| Auto-measure integration (biology from image) | ⬜ | The AI measurement feature needs to be woven into Xylo |
| Xylo learning feature | ⬜ | Needs to be built. Should handle: AM training on flagging responses, what to do when compost is at risk, how to not make the problem worse. This is the "auto-learning" layer |

---

## Aqua-Matrix Training Alignment

AM needs substantive training on the rapid response procedures — what to do and how to do it when the flagging system fires. This is not a light lift. Key scenarios:

- Dangerous compost temperature detected → what AM tells the farmer, step by step
- What actions make the problem worse (fire risk) vs. correct it
- How AM confirms the issue is resolved and closes the loop in DSAI

**This training content needs to be built and then woven into the Xylo learning feature so Xylo can help answer these questions in the field.**

Action: Align with AM on training requirements before building the Xylo learning module. Don't build the module in a vacuum.

---

## Open Questions / Decisions Needed

### PII Stripping — Where Does It Happen?
**Question:** The platform needs to strip PII off user data as required by Rwanda's data protection regulations. Three options:

1. **Build stateside (US)** — strip PII before data is transmitted to Rwanda. Cleanest for deployment; all compliance happens before data crosses borders.
2. **Build in Rwanda** — PII processing happens in-country, which may be required by NCSA/DPO depending on data residency rules.
3. **Both / hybrid** — strip at the point of capture, confirm clean before storage regardless of jurisdiction.

**Current state:** Not decided. Needs legal/regulatory input (DPO registration is a pending milestone under the IPA — this decision should inform what the DPO registration covers).

---

## Priority Build Order (Current Read)

1. **Auto-measure biology from image** — the core AI capability the platform is built around. Nothing downstream (regulatory layer, certification, Xylo answers) is as strong without this.
2. **Cell phone push notifications** — needed before the flagging → alert chain can go live end-to-end.
3. **Compost flagging testing** — system is designed, needs test runs before it can be relied on in production.
4. **PII layer containerization** — follow the Xylo pattern. Isolate before Rwanda deployment goes live.
5. **PII stripping architecture decision** — unblock this before DPO registration work proceeds.
6. **Comms ecosystem (all through DSAI)** — longer-term infrastructure goal. Needs scoping before build.
7. **Xylo learning feature** — build after training alignment with AM so the content is right the first time.

---

## Notes

- The briefing note sent to MINAGRI via RICA referral describes the platform's design intent and working capabilities. Auto-measure and push notifications were **not included** — they are not live yet. Do not represent them as live in external communications until they are.
- Xylo should not be named in external government-facing documents until it has a public-facing description that's been reviewed.
- All comms ecosystem work should be scoped with AM before build — AM needs to understand and commit to the workflow before DSAI builds the infrastructure around it.
