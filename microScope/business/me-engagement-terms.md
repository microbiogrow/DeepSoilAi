# Mechanical Engineering Engagement — Terms Sheet

**Document Type:** Non-Binding Term Sheet (for negotiation reference)
**Project**: DeepSoilAI microScope Controller — Hardware Development
**Engaging Party:** Micro Bio Grow LLC ("MBG" or "Company"), a New Jersey limited liability company
**ME Party:** [Mechanical Engineering Team / Individual Name] ("Engineer")
**Date Prepared:** March 12, 2026
**Status:** Draft for Discussion — Not a Binding Agreement

> **IMPORTANT LEGAL NOTICE**: This terms sheet is a non-binding summary of proposed deal terms for discussion purposes only. It does not constitute a binding contract. All binding obligations will be governed by a separately executed **Mechanical Engineering Services Agreement** drafted or reviewed by counsel. MBG will engage Lawrence G. Fridman, Esq., or other counsel to prepare the formal agreement based on these terms once mutually agreed. Neither party should proceed with any work or make any financial commitment based solely on this term sheet.

---

## 1. Parties and Relationship

| Item | Term |
|------|------|
| **Company** | Micro Bio Grow LLC (NJ) and/or any of its subsidiaries or assignees |
| **Engineer** | [Legal name / business name of ME team TBD] |
| **Relationship** | Independent contractor — not employee, agent, or partner |
| **No joint venture** | Nothing in this agreement creates a partnership, joint venture, or ownership arrangement between the parties |
| **No equity** | Engineer receives no ownership interest, membership interest, or equity stake in MBG, its subsidiaries, its products, or the licensed technology at any time |

---

## 2. Scope of Work — Phase 1

The initial engagement covers the following defined deliverables:

| Deliverable | Description | Target Date |
|-------------|-------------|-------------|
| **D1 — Review & Feasibility** | Review design specifications (`hardware-specification.md`) and provide written feasibility assessment, design modifications, and open-question responses | 2 weeks from agreement execution |
| **D2 — CAD Design Package** | Complete 3D CAD models (SolidWorks or STEP format) for all mechanical components: frame, XY assembly, Z-brush assembly, clamp, slide platform, Z-bracket. Includes all toleranced 2D drawings suitable for machining. | 6 weeks |
| **D3 — Prototype Build (3 units)** | Fabricate and assemble 3 functional prototype units per approved CAD design using BOM-equivalent materials. Perform basic functionality test (motor movement, limit switch operation, slide loading). | 10 weeks |
| **D4 — Test Report** | Written test report documenting: XY travel achieved, measured backlash, Z coupling performance, repeatability measurements (10-point test), compatibility with OMAX and AmScope reference microscopes, issues and recommended design changes. | 12 weeks |
| **D5 — Revised CAD (Post-Testing)** | Update CAD models based on D4 findings; provide final production-ready design package | 14 weeks |

Future phases (production tooling, injection mold design, pilot run management) are outside the scope of this initial agreement and require a separate SOW.

---

## 3. Compensation Structure — Deferred Payment + Capped Royalty

### 3.1 Why This Structure

MBG is a pre-revenue stage company actively developing the DeepSoilAI platform. The Company has insufficient current liquidity to pay standard engineering rates in full at time of service. In exchange for the financial risk the Engineer assumes by deferring payment, the Company offers:
- A risk premium on the deferred amount (1.25× multiplier)
- A per-unit royalty tied to commercial success, meaning the Engineer is compensated proportionally to the commercial success their work enables
- A **hard cap** on total royalty obligation — the engagement is finite; once the cap is reached, all royalty obligations terminate permanently

### 3.2 Good-Faith Deposit (Paid Upfront)

| Item | Value |
|------|-------|
| Amount | $[800] — $[1,500] (negotiable) |
| Timing | Within 5 business days of agreement execution |
| Purpose | Good-faith retainer; demonstrates Company commitment; offset against total project value |
| Nature | Non-refundable if Engineer completes Deliverable D1 |

### 3.3 Total Project Value

The parties will agree on a **Total Project Value ("TPV")** representing the fair-market value of the engineering services to be performed under this agreement. This becomes the basis for the deferred payment calculation.

**Proposed method for establishing TPV:**
- Engineer submits a time-and-materials estimate for all Deliverables (D1–D5)
- Company and Engineer agree on an effective hourly rate (suggested range: $75–125/hr for mechanical engineering design; $50–85/hr for fabrication labor)
- TPV = sum of estimated hours × agreed rate + materials cost (at cost, no markup beyond 10%)
- Good-faith deposit credited against TPV

*Example (illustrative only):*
> Design hours: 80 hrs × $100/hr = $8,000
> Fabrication labor: 40 hrs × $60/hr = $2,400
> Materials (3 prototypes): $900
> Less deposit: ($1,000)
> **Deferred Balance = $10,300**

### 3.4 Royalty Calculation

| Parameter | Term |
|-----------|------|
| **Base Royalty Rate** | **10% of Company's Net Wholesale Revenue per unit** — "Net Wholesale Revenue" defined as the invoice price charged to the first unaffiliated buyer of each unit, less returns, shipping, taxes, and customs. For direct-to-consumer sales, Net Wholesale Revenue = 55% of retail selling price. |
| **Royalty Cap** | **1.25 × Deferred Balance** (the "Cap"). Once cumulative royalties paid to Engineer equal the Cap, all royalty obligations terminate permanently and unconditionally. *Example: $10,300 × 1.25 = $12,875 total royalty cap.* |
| **Royalty Payment Period** | Quarterly. Within 30 days after each calendar quarter-end, Company remits accumulated royalties with a written royalty statement. |
| **Minimum Annual Royalty** | None — no payment obligation if no units are sold. |
| **Royalty Audit Right** | Engineer may, no more than once per calendar year, request a royalty audit at Engineer's expense from a mutually agreed CPA. Company will cooperate with reasonable requests. |
| **Assignment** | Royalty rights run with this agreement; Engineer may not assign them without written Company consent. |

### 3.5 Termination of Royalty Obligation

The royalty obligation shall terminate:
- (a) Upon payment of cumulative royalties equaling the Cap (automatic, no further action required); or
- (b) Upon mutual written agreement to terminate early (e.g., buyout); or
- (c) Upon complete non-performance by Engineer after written cure notice (breach — Company's remedy)

Once terminated under (a), the engineer has no further financial interest in the product and no right to any future revenue from the device.

### 3.6 Alternative: Buyout Option

At any time after the good-faith deposit is paid, the Company may elect to **buy out the remaining deferred balance** by paying Engineer the lesser of:
- The then-remaining deferred balance (unpaid TPV minus total royalties received to date); or
- The full Cap amount minus total royalties received to date

*This option protects the Company from long-tail royalty exposure if the product achieves rapid commercial success.*

---

## 4. Intellectual Property — Work For Hire and Assignment

This is the most critical provision of this agreement. **All rights in all work product are MBG's.**

### 4.1 Work Made for Hire

All Deliverables and any other work product created by Engineer in connection with this engagement — including but not limited to: CAD models, engineering drawings, design files, firmware code, prototypes, assembly procedures, test data, and design documentation — shall be **work made for hire** (as defined under 17 U.S.C. § 101) and shall be the exclusive property of Micro Bio Grow LLC from the moment of creation.

### 4.2 Assignment (Backup to Work-For-Hire)

To the extent any work product created by Engineer does not qualify as "work made for hire" under applicable law, **Engineer hereby irrevocably assigns to MBG all right, title, and interest** in and to such work product, including all patent rights, copyrights, trade secret rights, and any other intellectual property rights, worldwide.

### 4.3 Inventions and Improvements

Any inventions, discoveries, improvements, or innovations conceived or developed by Engineer during and in connection with this engagement, whether patentable or not, shall:
- Immediately vest in MBG upon conception
- Be promptly disclosed by Engineer to MBG in writing
- Be assigned by Engineer to MBG upon request (Engineer agrees to execute formal IP assignment documentation at no additional cost)

### 4.4 Pre-Existing IP

Engineer shall identify any pre-existing IP they intend to use in delivering the Deliverables before use. Any pre-existing IP incorporated into the Deliverables shall be licensed to MBG on a royalty-free, perpetual, irrevocable, sublicensable basis.

### 4.5 No License Back

Engineer retains no license to use, manufacture, sell, or otherwise exploit any work product developed under this agreement after the agreement concludes without MBG's prior written consent.

### 4.6 Prototype Ownership

All physical prototypes and tooling created under this agreement are the property of MBG. Upon completion of each deliverable, physical deliverables shall be shipped to MBG at MBG's expense or held by Engineer as a bailee (caretaker) for MBG's account.

---

## 5. Confidentiality

### 5.1 Definition

"Confidential Information" includes all non-public information disclosed by either party in connection with this engagement, including: product designs, software source code, business plans, financial information, customer lists, pricing data, technical specifications, and any information marked "Confidential" or that a reasonable person would understand to be confidential given the circumstances.

### 5.2 Engineer's Obligations

Engineer shall:
- Hold all MBG Confidential Information in strict confidence
- Not disclose MBG Confidential Information to any third party without MBG's prior written consent
- Use MBG Confidential Information only for the purpose of performing services under this agreement
- Promptly notify MBG of any actual or suspected unauthorized disclosure

### 5.3 Survival

Confidentiality obligations survive termination of this agreement for a period of **five (5) years**.

---

## 6. Non-Compete and Non-Solicitation

### 6.1 Non-Compete

During the term of this agreement and for **twenty-four (24) months** thereafter, Engineer shall not, directly or indirectly:
- Design, develop, manufacture, or sell any device that automates stage movement or focus control on compound light microscopes **for the purpose of biological or agricultural sample analysis**
- Contribute engineering services to any competitor developing such devices

*Note: This restriction is specifically carved to the application domain (microscope stage automation for biological/agricultural analysis) and does not restrict Engineer from working on CNC machines, 3D printers, semiconductor equipment, industrial automation, medical devices, or other legitimate engineering fields.*

### 6.2 Non-Solicitation

For **twelve (12) months** after termination, Engineer shall not solicit MBG's employees, contractors, or business relationships for competitive purposes.

---

## 7. Term and Termination

| Item | Term |
|------|------|
| **Agreement Term** | Commences on execution; continues until all Deliverables accepted or agreement terminated |
| **Termination for Convenience** | Either party may terminate with 30 days written notice; Company owes prorated payment for work completed to date; uncompleted deliverables are not owed |
| **Termination for Cause** | Immediate termination upon material breach; breaching party has 15-day cure period after written notice |
| **Effect of Termination** | IP assignment provisions survive; royalty obligation survives (based on work accepted as of termination date); confidentiality survives per Section 5.3 |

---

## 8. Relationship to Patent Filing

**MBG intends to file a provisional patent application** for the microScope Controller system before or concurrent with the execution of this engineering agreement. Engineer acknowledges:
- MBG is the sole patent applicant and assignee
- If Engineer makes any inventive contribution during the course of this engagement that may constitute patentable subject matter, Engineer agrees to promptly disclose such contribution to MBG and to assist MBG in documenting the contribution for patent prosecution purposes (including co-inventor disclosure if applicable)
- Engineer agrees to execute formal patent assignment documents upon request, at no additional cost
- MBG retains sole discretion on patent filing strategy and prosecution

---

## 9. Proposed Timeline Summary

| Milestone | Week | Action Required |
|-----------|------|----------------|
| Terms negotiation complete | Week 1 (by March 20) | MBG and Engineer agree on TPV, rates, deposit amount |
| Agreement executed | Week 2 (by March 26) | Formal ME Services Agreement signed; NDA executed |
| Good-faith deposit paid | Week 2 | MBG wires deposit to Engineer |
| Kickoff meeting | Week 2 | Review hardware-specification.md and open questions |
| D1 — Feasibility Report | Week 4 | Engineer delivers; MBG reviews within 5 business days |
| D2 — CAD Design Package | Week 8 | Engineer delivers complete 3D CAD + 2D drawings |
| D3 — Prototype Build | Week 12 | 3 units delivered to MBG |
| D4 — Test Report | Week 14 | Written test results delivered |
| D5 — Revised CAD | Week 16 | Final production-ready design package |

---

## 10. General Terms (For Discussion)

| Item | Proposed Term |
|------|--------------|
| **Governing Law** | State of New Jersey |
| **Dispute Resolution** | Commercial arbitration (AAA) before litigation; informal mediation first |
| **Venue** | New Jersey (if litigation necessary) |
| **Limitation of Liability** | Engineer's liability limited to fees paid under this agreement for direct damages only; no consequential damages |
| **Insurance** | Not required for individual engineer; required for business entity (general liability ≥ $1M) |
| **Subcontracting** | Engineer may not subcontract without written MBG approval |
| **Entire Agreement** | The executed formal agreement supersedes all prior oral or written discussions |

---

## 11. Summary of How This Deal Structure Protects MBG

| Risk | Protection |
|------|-----------|
| Engineer claims IP ownership | Work-for-hire + assignment language (Sections 4.1–4.2) |
| Engineer walks away mid-project | Deliverable-milestone structure; deposit creates mutual commitment |
| Engineer demands equity later | Explicit "no equity" clause (Section 1) |
| Perpetual royalty obligation | Hard cap at 1.25× deferred balance — obligation is finite and terminates (Section 3.4) |
| Engineer competes with product | 24-month domain-specific non-compete (Section 6.1) |
| Engineer discloses trade secrets | 5-year confidentiality obligation with survival clause (Section 5.3) |
| Engineer controls manufacturing | MBG retains right to use any manufacturer (no exclusivity) |
| Engineer blocks design changes | No approval rights for design changes post-acceptance; IP fully owned by MBG |
| Royalty rate is too high | 10% wholesale royalty is standard industry rate for deferred-patent-pending hardware |

---

## 12. Engineer's Perspective — Why This Deal Works for Them

*(Include this framing in your Monday meeting discussion to show good faith)*

- **1.25× premium** over their standard rate compensates for the time-value-of-money risk and cash flow inconvenience of deferral
- **Tied to commercial success** — the royalty model means they are only paid when MBG is making money; no risk of chase-to-collect
- **Good-faith deposit** demonstrates MBG's commitment and provides immediate cash
- **Finite obligation** — once the cap is reached, the royalty ends completely; no perpetual drag
- **Clean work relationship** — no equity, no board involvement, no ongoing operational entanglement; Engineer does their job, gets paid, and moves on
- **Build portfolio** — working on a patented product in the ag-tech space is a credential with engineering value

---

*This document is prepared by Micro Bio Grow LLC for negotiation purposes only. Consult counsel before executing the formal agreement. Micro Bio Grow LLC — March 12, 2026.*
