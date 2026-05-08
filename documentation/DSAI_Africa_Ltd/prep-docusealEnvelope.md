# DocuSeal Envelope Prep — MBG Ubuzima / Aqua-Matrix Ltd Signing Package

*Prepared: May 5, 2026 — James Alfred Schmidt, MicroBioGrow Ubuzima Ltd*
*Signing date target: May 6, 2026*

---

## 1. Envelope Overview

| Item | Detail |
|---|---|
| **Envelope name** | MBG Ubuzima — Aqua-Matrix Partner & DPA Signing Package |
| **Documents in package** | 2 (Partner Agreement + DPA as Schedule B) |
| **Signers** | 2 (James Alfred Schmidt; Wasswa Larry Ssebagala) |
| **Signing order** | Sequential — James signs first, then Larry |
| **Expiry** | 7 days from send date (i.e., expires May 13, 2026) |
| **Electronic signature authority** | Partner Agreement Art. 26.9; DPA Art. 16.7 |

---

## 2. Pre-Signing Checklist

Complete all items before uploading to DocuSeal.

### Document Export

- [ ] Export `plan-authorizedPartnerAgreement.prompt.md` to PDF
  - Confirm page-break tags (`<p style="page-break-after: always;">`) render correctly in exported PDF
  - Confirm Schedule A (Rate Card) and DPA reference in signature block are visible
  - Note the last page number for signature field placement
- [ ] Export `plan-aquaMatrixDPA.prompt.md` to PDF
  - Confirm signature block renders on its own page
  - Note the last page number for signature field placement
- [ ] Verify both PDFs are text-selectable (not image-only scans) — required for DocuSeal field placement accuracy
- [ ] Save both PDFs to a secure local folder before upload

### Content Review

- [ ] Confirm Partner Agreement has no remaining `[BRACKETED]` placeholders — do a final Find on the exported PDF
- [ ] Confirm DPA has no remaining `[BRACKETED]` placeholders — do a final Find on the exported PDF
- [ ] Confirm Larry's signing email address to use: **plarry995@gmail.com** (DPA block) or **xylo@deepsoil.ai** (Partner Agreement block)
  - Recommendation: use **plarry995@gmail.com** as primary — it is Larry's personal email and more reliable for a first-time DocuSeal link
  - If Larry uses xylo@deepsoil.ai routinely, use that instead

### Counsel Note

- [ ] Per DPA drafting note: Rwandan counsel review recommended before execution. If that review has not yet occurred, note whether you are proceeding without it or whether execution is conditional on counsel sign-off.

---

## 3. Document Package

Upload as **two separate documents** within one DocuSeal submission. DocuSeal will number them Document 1 and Document 2.

| Doc # | Document | Source File | Role in package |
|---|---|---|---|
| 1 | Authorized Implementation Partner Agreement | `plan-authorizedPartnerAgreement.prompt.md` → PDF | Main agreement including Schedule A (Rate Card) |
| 2 | Data Processing Addendum (Schedule B) | `plan-aquaMatrixDPA.prompt.md` → PDF | Incorporated by reference into Doc 1 as Schedule B |

> **Sequencing note:** In DocuSeal, present Document 1 first, Document 2 second. Both signers must complete both documents.

---

## 4. Signer Configuration

### Signer 1 — James Alfred Schmidt (signs first)

| Field | Value |
|---|---|
| **Display name** | James Alfred Schmidt |
| **Email** | code@mbgai.io |
| **Role label** | MBG Ubuzima (Controller / Company) |
| **Signing order** | 1 (signs first) |
| **Authentication** | Email link — no additional ID verification needed |

### Signer 2 — Wasswa Larry Ssebagala (signs after James)

| Field | Value |
|---|---|
| **Display name** | Wasswa Larry Ssebagala |
| **Email** | plarry995@gmail.com *(confirm before sending)* |
| **Role label** | Aqua-Matrix Ltd (Processor / Partner) |
| **Signing order** | 2 (receives link only after James completes) |
| **Authentication** | Email link — no additional ID verification needed |

---

## 5. Field Placement Guide

DocuSeal field placement is done by dragging fields onto the document preview after upload. Use the page references below to navigate to the correct page in each document.

### 5.1 Document 1 — Partner Agreement

#### Signer 1 (James Alfred Schmidt) — Company signature block

Navigate to the **SIGNATURES** section (final pages, after Article 26.11). Place fields in the **PARTY ONE — COMPANY** block.

| Field type | Label | Pre-fill value | Notes |
|---|---|---|---|
| **Signature** | `mbg_signature` | *(James signs interactively)* | Place on the long blank line after "Signature:" |
| **Date** | `mbg_date` | `May 6, 2026` | Pre-fill; lock so James cannot change it |
| **Text** | `mbg_printed_name` | `James Alfred Schmidt` | Pre-fill; read-only |
| **Text** | `mbg_title` | `Managing Member, Micro Bio Grow LLC (sole shareholder)` | Pre-fill; read-only |

#### Signer 2 (Larry Ssebagala) — Partner signature block

Navigate to the **PARTY TWO — PARTNER** block immediately following.

| Field type | Label | Pre-fill value | Notes |
|---|---|---|---|
| **Signature** | `partner_signature` | *(Larry signs interactively)* | Place on the long blank line after "Signature:" |
| **Date** | `partner_date` | *(leave blank — auto-fill on completion)* | DocuSeal can auto-fill signing date on submission |
| **Text** | `partner_printed_name` | `Wasswa Larry Ssebagala` | Pre-fill; read-only |
| **Text** | `partner_title` | `General Manager, Aqua-Matrix Ltd` | Pre-fill; read-only |

---

### 5.2 Document 2 — DPA (Schedule B)

#### Signer 1 (James Alfred Schmidt) — Controller signature block

Navigate to the **SIGNATURE BLOCKS** section (final page). Place fields in the **MICROBIOGROW UBUZIMA LTD (Data Controller)** block.

| Field type | Label | Pre-fill value | Notes |
|---|---|---|---|
| **Signature** | `dpa_mbg_signature` | *(James signs interactively)* | Place on the blank line after "Signature:" |
| **Date** | `dpa_mbg_date` | `May 6, 2026` | Pre-fill; lock |

> All other MBG details (Printed Name, Title, RDB No., Address, Phone, Email) are already typed in the document body — no additional DocuSeal fields needed for those.

#### Signer 2 (Larry Ssebagala) — Processor signature block

Navigate to the **AQUA-MATRIX LTD (Data Processor)** block.

| Field type | Label | Pre-fill value | Notes |
|---|---|---|---|
| **Signature** | `dpa_partner_signature` | *(Larry signs interactively)* | Place on the blank line after "Signature:" |
| **Date** | `dpa_partner_date` | *(leave blank — auto-fill)* | Auto-fill on Larry's submission |

> Larry's Printed Name, Title, RDB No., Address, and Email are already typed in the document — no additional DocuSeal fields needed.

---

### 5.3 Optional — Page Initials

If you wish to require initials on every page (recommended for a 60+ page agreement):

- Add an **Initials** field assigned to each signer on **every page** in Document 1
- Place in the lower-right corner of each page, below the main body text
- DocuSeal's "stamp on all pages" feature may automate this — check your version
- For Document 2 (DPA, shorter), page initials are optional but advisable

---

## 6. DocuSeal Settings

| Setting | Value |
|---|---|
| **Submission title** | `MBG Ubuzima — Authorized Partner & DPA — May 2026` |
| **Allow decline** | Yes — if Larry clicks Decline, you receive an immediate email notification |
| **Allow reassign** | No — Larry cannot forward the signing link to someone else |
| **Completion email** | Send signed PDF copies to both parties automatically on completion |
| **Audit trail** | Enable — captures IP address, timestamp, and user agent for each signing event |
| **Expiry** | 7 days (May 13, 2026) |
| **Reminder** | Auto-remind Larry at 48 hours if not yet opened; again at 24 hours before expiry |

---

## 7. Email Invitation Text

### James's invitation (Signer 1 — sent by DocuSeal to code@mbgai.io)

This is sent to you first. Sign both documents, then the package automatically routes to Larry.

> *Standard DocuSeal email — no customization needed for your own invitation.*

---

### Larry's invitation (Signer 2 — customize in DocuSeal before sending)

Use the custom message field in DocuSeal to replace the generic invitation text. Suggested text:

---

```
Subject: Action Required — MBG Ubuzima Partner Agreement & Data Processing Addendum

Hi Larry,

Please find attached for your electronic signature the final versions of:

1. Authorized Implementation Partner Agreement — MicroBioGrow Ubuzima Ltd / Aqua-Matrix Ltd (Effective Date: May 6, 2026)
2. Data Processing Addendum (Schedule B) — governing Aqua-Matrix Ltd's data processing obligations under Rwandan data protection law

Both documents are ready for execution. Please review each document in full before signing. If you have any questions, contact me directly at code@mbgai.io or +1 201 247 5058 (WhatsApp).

To sign, click the button below. You will be asked to sign in two places — once in each document.

This signing link expires on May 13, 2026.

Best regards,
James Schmidt
Managing Member, Micro Bio Grow LLC
code@mbgai.io | +1 201 247 5058
```

---

---

## 8. Post-Signing Steps

Complete these immediately after both signatures are collected.

- [ ] **Download the executed package** — DocuSeal generates a single merged PDF with audit trail. Download and save to `DeepSoilAI/documentation/DSAI_Africa_Ltd/executed/` (create folder)
- [ ] **Save individual executed documents** — save Partner Agreement and DPA separately, named:
  - `executed-partnerAgreement-AquaMatrix-2026-05-06.pdf`
  - `executed-DPA-AquaMatrix-2026-05-06.pdf`
- [ ] **Email Larry a copy** — send both executed PDFs to Larry at his signing email address with a brief confirmation email
- [ ] **Update negotiation log** — mark agreement as fully executed in `internal-larryNegotiationLog.md`
- [ ] **Update STATUS.md** — mark Partner Agreement and DPA as "Executed May 6, 2026"
- [ ] **Send DPA drafting-note follow-up** — the DPA notes that Rwandan counsel review was recommended; if not done pre-execution, add to your post-execution to-do list
- [ ] **Calendar triggers** — immediately after execution, set calendar reminders for:
  - MBG Commitment form delivery to Larry (Art. 16.26): **July 5, 2026** (60 days from Effective Date)
  - Annual operating plan from Larry (Art. 16.29(g)): **December 2, 2026** (30 days before year-end)
  - Larry's Q1 retainer instalment due: **April 15, 2027** (15 days after Q1 close)
  - Rate Card joint review with Larry: **July 5, 2026** (60 days from Effective Date, per Schedule A)
- [ ] **Revoke old draft links** — if you shared any draft versions of either document with Larry by link or email prior to signing, note that those drafts are now superseded by the executed version

---

## 9. Contingency — If Larry Requests Changes After Receiving the DocuSeal Link

If Larry clicks "Decline" or contacts you to request changes:

1. **Do not re-upload a modified document** without reviewing the change request in full
2. Open `internal-larryNegotiationLog.md` and record the request with the date
3. Evaluate against `prep-dealDefenseRationale.md` — most terms are pre-defended there
4. If a change is acceptable: void the current DocuSeal submission, amend the relevant source file, re-export PDFs, and create a new submission
5. If a change is not acceptable: respond in writing with the rationale from the defense doc

---

*Prepared for internal use only. Not for distribution.*
*MicroBioGrow Ubuzima Ltd — code@mbgai.io*
