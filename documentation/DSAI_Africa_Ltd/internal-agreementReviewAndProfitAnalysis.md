# Internal Strategy Review — Authorized Partner Agreement (Post-Round-0 State)

**Prepared by:** Micro Bio Grow LLC  
**Date:** April 30, 2026  
**Status:** Internal — strategy memo, not for distribution to Partner  
**Companion Files:**
- [plan-authorizedPartnerAgreement.prompt.md](plan-authorizedPartnerAgreement.prompt.md)
- [internal-larryNegotiationLog.md](internal-larryNegotiationLog.md)
- [plan-aquaMatrixDPA.prompt.md](plan-aquaMatrixDPA.prompt.md)

---

## 1. Purpose

This memo is the post–Round-0 full-pass review requested before MBG sends the consolidated v5 markup back to Larry. It assesses:

1. **MBG's liability footprint** — where MBG remains exposed and what is already capped.
2. **Concession strategy assessment** — what we gave away across Rounds 0–3 and whether each concession was well-traded.
3. **Hold strategy** — clauses we will not move on, and why each must hold.
4. **Vulnerabilities** — places the agreement is still soft and could be tightened later.
5. **Profit projection** — head-to-head economics, MBG vs. Aqua-Matrix, per deal and per cohort.

---

## 2. MBG's Liability Footprint

### 2.1 Capped Exposure (Article 22.3(a))

| Item | Cap |
|---|---|
| MBG/Company aggregate liability to Partner | 12 months of fees paid to Partner immediately preceding the claim |
| MBG IP indemnity to Partner (Article 22.6) | Same cap (Article 22.3(a)); does not expand it |
| Consequential damages | Excluded except for wilful misconduct/fraud (Art 22.4(a)) |

**Concrete cap math.** If MBG had paid Aqua-Matrix $50K in Success Fees + $12K in Retainer in the trailing 12 months, MBG's total exposure to a Partner claim is **$62K**. That is a clean, proportionate, deal-size-scaled cap.

### 2.2 Uncapped or Soft-Cap Exposure

| Risk | Source | Mitigation |
|---|---|---|
| Wilful misconduct / fraud by MBG | Art 22.3(a) does not cap this | Standard exclusion — operationally controlled by MBG |
| Anti-corruption/sanctions violation | If an MBG director offered an improper payment in Rwanda | Mitigated by Article 25.1(g)/(h) reps applying to Partner side; MBG side governed by FCPA discipline internally |
| IP indemnity to Partner (Art 22.6) | Third-party patent/copyright infringement claim against the Platform | Capped via Art 22.3(a); standard carve-outs (modification, unauthorized combination) |
| Rwandan data protection regulator action against MBG Ubuzima as Controller | Art 13 designates Partner as Processor | The Processor designation is the **single most important liability shift in the agreement** — it pushes Partner-caused data breach exposure onto Aqua-Matrix under the DPA |

### 2.3 Pre-Revenue Cash Exposure (Round 0 result)

| Milestone | Amount | Trigger |
|---|---|---|
| Art 7.4 RICA Application | $1,000 | Submission of MBG-approved package |
| Art 7.5 RAB MOU | $2,000 | Execution of MBG-approved MOU |
| Art 7.6 Data Localisation Dossier | $3,000 | Authority acceptance of MBG-approved dossier |
| Art 7.7 DPO Registration | $500 | NCSA written confirmation |
| Art 7.10 Deferred Operational Stipend | $6,000 cap | **Only payable after $40K cumulative license fees received** |

**Key feature:** Stipend is cash-flow-safe — it cannot trigger before $40K of license revenue lands. The four event-milestones total **$6,500 maximum**, all conditioned on MBG written approval at every stage. **Pre-revenue worst-case cash bleed = $6,500.** All of it is also forfeitable if the Named Principal exits before payment trigger (stipend) or if MBG never approves the package (event milestones).

### 2.4 Insurance Exposure (Article 25.3)

Phased: Partner only required to carry full $1M/$2M GL and $500K/$1M E&O coverage **after first Enterprise License is executed**. Pre-revenue period requires only "commercially available basic liability." This is balanced — MBG was protected against the absurdity of demanding US-standard insurance from a pre-revenue Rwandan SME, while still locking in the protection MBG actually needs from the moment money starts flowing.

---

## 3. Concession Strategy Assessment — What We Traded Away

Across all 8 negotiation rounds, MBG made the following concessions. Each is rated for whether it was a good trade.

| # | Round | Concession | Trade Quality |
|---|---|---|---|
| 1 | R0 | RAB MOU milestone added at $2,000 | **Good.** Event-triggered, MBG-approval-conditioned. RAB MOU is a hard, real deliverable that Larry will work months for. $2K is a fair labour-recognition price. |
| 2 | R0 | DPO Registration milestone added at $500 | **Good.** Token amount on a real regulatory event. Cheap relationship glue. |
| 3 | R1 | DPA scope tightened to authorized API endpoints (farmer enrollment, location, erasure) | **Excellent.** This was actually MBG's win, not a concession — narrower processing scope = less Processor liability exposure flowing back through Art 22.2(c). |
| 4 | R1c | Art 11.6 — Indicative Pricing Reference document permission | **Good.** Solved the unworkability complaint without ceding pricing authority. MBG controls every number on the reference document. |
| 5 | R1c | Art 11.3 — Preliminary renewal discussions allowed with 5-day notification | **Good.** Preserved MBG involvement in substantive negotiation. Larry gets relationship continuity without contract authority. |
| 6 | R1d | Art 4.6 — 5-business-day MBG notification of direct client approaches + pre-execution engagement | **Good.** This is actually pro-Partner but cheap for MBG to deliver. Builds trust. |
| 7 | R1d | Art 4.11 — Renewal Continuity (Partner engaged in renewals where active Retainer holder) | **Good.** Codified what would have been the practical reality anyway. Renewal Facilitation Fee remains discretionary (Art 4.8). |
| 8 | R1e | Art 4.3 — Payment timing 15 → 10 business days | **Good.** Cash flow signal to Larry; MBG has to pay anyway. |
| 9 | R2 | Art 18 non-compete narrowed to data/AI/compliance platforms in Rwanda | **Excellent.** Original draft was over-broad and arguably unenforceable in Rwanda. Narrower clause is more defensible in court. |
| 10 | R2 | Art 22.3(c) carve-out for inadvertent vs intentional IP/data breach | **Good.** Three-tier liability (uncapped fraud / 3× cap or $100K / regular cap) is more defensible and proportionate than an unconditional uncap. |
| 11 | R3 | Art 16 Performance Minimum tied to Regulatory Start Date with 6-month RICA fallback | **Good.** Addressed Larry's "I can't sell before RICA approval" complaint without giving up the performance hammer. |
| 12 | R3 | Art 7.10 stipend payment trigger ($40K cumulative) and forfeiture on exit | **Excellent.** This is the single best concession structure in the agreement — pays Larry only out of revenue, never out of pre-revenue cash, and disappears if he walks. |

**Concession discipline summary:** No concession this round expanded MBG's pre-revenue cash exposure beyond ~$6.5K. No concession transferred IP, data, or carbon rights. No concession created an uncapped liability for MBG. **Every meaningful Partner ask was either accepted on MBG-controlled terms or held.**

---

## 4. Hold Strategy — What MBG Will Not Move On

These are the lines that, if Larry comes back to them, must hold:

| # | Article | What's Held | Why It Cannot Move |
|---|---|---|---|
| H1 | Art 12 (all clauses) | MBG owns all Aggregate Data, Tier 5 Derivative Mapping Products, AI training rights, carbon rights | **This is the entire commercial thesis.** Without Tier 2/3/5 ownership, the AI moat is gone; without carbon rights, future revenue stream from Article 6 Paris mechanisms is gone. Non-negotiable. |
| H2 | Art 13 (all clauses) | Partner is Data Processor, not Joint Controller; no independent data collection | Joint Controller status would expose MBG Ubuzima jointly with Partner under Rwanda Law 058/2021 — and the Processor designation is what shifts Partner-caused breach liability under Art 22.2(c). |
| H3 | Art 14.5 | Regulatory authorisations held on trust for MBG Ubuzima; no leverage in disputes | Larry's RICA license must never become a hostage. This is the single biggest leverage risk in the entire deal. |
| H4 | Art 4.1(c) / 4.5 / 4.10 | $30K minimum Enterprise License floor | Without this, Larry can drag-and-close cheap deals that pollute MBG pricing across the African market. The floor is a market-discipline tool, not a Larry-discipline tool. |
| H5 | Art 22.2 (all sub-clauses) | Additional Partner indemnification scope | These are all real risks Larry creates and MBG should not absorb (unauthorized representations, data processing breach, regulatory enforcement triggered by Partner conduct). |
| H6 | Art 22.3(c)(i) | Uncapped liability for wilful misconduct, fraud, intentional IP misappropriation | This is the deterrent against bad-faith conduct. Fraud should never be capped. |
| H7 | Art 17 + Art 23.4 | 5-year confidentiality + cumulative personal obligations on Larry under Director Agreement | Larry is the conduit for nearly all of MBG's competitive intelligence in Rwanda. A clean 5-year confidentiality obligation, surviving termination, layered with personal Director Agreement obligations, is the minimum. |
| H8 | Art 18.1(a) | Rwanda non-compete during term + 12 months | Larry would otherwise be free to take everything he learned and pivot to a competitor with intimate knowledge of MBG's pipeline. |
| H9 | Art 24.5 | MBG LLC US federal court emergency relief for IP misappropriation | If Larry attempts IP exfiltration, KIAC arbitration is too slow to stop it. US federal court ex parte injunctive relief is the only realistic remedy. |
| H10 | Art 26.7 | Partner cannot assign without MBG consent; MBG can assign to affiliate freely | Aqua-Matrix Ltd is appointed because of Larry, not because of any independent capability. Assignment to an unknown third party would destroy the rationale for the appointment. |

**If Larry returns to any of H1–H10, the answer is "no, and here's why" — never a counter-offer.**

---

## 5. Remaining Vulnerabilities (Where the Agreement Is Still Soft)

These are spots where the agreement is operationally workable but not as tight as it could be.

**Update (April 30, 2026):** V2 and V6 below were resolved by an internal tightening pass alongside a deal-floor increase (see §5.1).

**Update (May 1, 2026):** A pre-send final audit identified four additional exploitable items (V11–V14) plus three drafting-consistency errors (A1–A3, see §5.2). All seven were resolved before v5 was sent to Larry.

The original entries are retained for negotiation-history continuity; current status is shown in the Status column.

| # | Where | Vulnerability | Risk Level | Status / Fix |
|---|---|---|---|---|
| V1 | Art 4.6 | "Could reasonably qualify as a prospective Enterprise License client" — subjective standard | Low | Open. Operationally workable as drafted. |
| V2 | Art 6.2 | $12K/yr Retainer floor applies regardless of license value | Medium | **RESOLVED.** Art 6.2 restructured: $12K floor applies only to deals ≥ $50K Y1 value; deals below $50K receive 10% flat with no floor. |
| V3 | Art 9.1 | "Provided the Partner is meeting its performance obligations under Article 16" — but Art 16 only kicks in 12 months after Regulatory Start Date | Medium | Open. Pre-RICA, Partner is exclusive with no performance obligation. Monitor; address if delay tactics emerge. |
| V4 | Art 11.6(d) | "Promptly notify" — undefined timing | Low | Open. Tighten if abuse appears. |
| V5 | Art 22.3(b) | Partner general-claims cap = trailing 12 months of fees received | Medium | Open. The 3×/$100K alternative under (c)(ii) covers the listed key breaches. |
| V6 | Art 21.3(b) | 24-month Retainer wind-down on no-cause termination by Company | Medium-High | **RESOLVED.** Art 21.3(b) reduced to 6 months with USD $50,000 aggregate cap. Worst-case exposure dropped from ~$200K to $50K. |
| V7 | Art 5.1 | Partner retains 100% of Services Revenue | Medium | Open. Deliberate alignment decision; not a defect. Monitor scale. |
| V8 | Art 26.6 | Force Majeure 90-day termination | Low | Open. Standard; no fix needed. |
| V9 | DPA reference | Schedule B is summary only; standalone DPA is the controlling document | Low | Open. Procedural — ensure concurrent execution. |
| V10 | No express MBG audit right on Partner's Client billing | Art 26.11 covers this | Low | Already covered. |
| **V11** | **Art 11.6** | **MBG silent on its own failure to provide/update Indicative Pricing Reference; Larry could claim breach** | **Medium** | **RESOLVED (May 1).** Added explicit clause that MBG failure to provide/update is not a breach; default Articles 11.1/11.2 apply in absence of current reference. |
| **V12** | **Art 6.9** | **Retainer suspension required affirmative MBG arrears notice; if MBG forgot, Retainer kept accruing on deadbeat clients** | **Medium** | **RESOLVED (May 1).** Auto-suspension on day 61 of arrears regardless of notice; Partner notification within 5 business days. |
| **V13** | **Art 4.6** | **Pre-execution engagement obligation could be hostage-taken by Partner unavailability** | **Medium** | **RESOLVED (May 1).** Added reasonable-availability proviso, anti-stall clause, and 10-business-day failure-to-respond cure permitting MBG to proceed. |
| **V14** | **Art 21.3(b)** | **"Material breach" carve-out for no-cause wind-down — undefined, exploitable in either direction** | **Medium-High** | **RESOLVED (May 1).** Tied to Article 20.4 process (written notice + uncured cure period) with Article 24 dispute path and provisional-payment true-up. |

### 5.1 Internal Tightening Pass (April 30, 2026)

Three linked changes applied to address V2, V6, and the underlying floor-deal economics:

**Change A — Deal floor raised: $20,000 → $30,000 (Articles 4.1(c), 4.5, 4.10, 16.1).** Restores Y1 margin on smallest qualifying deals. Minor escalation versus Larry's Round 1e position; justified by deal-economics modelling presented in §6.

**Change B — Retainer floor conditional on deal size ≥ $50K (Article 6.2).** $12K floor preserved for substantive deals; sub-$50K deals scale proportionally at 10% with no floor. Resolves V2.

**Change C — No-cause Retainer wind-down: 24 months → 6 months + $50K aggregate cap (Article 21.3(b)).** Resolves V6. Aqua-Matrix retains meaningful no-cause protection (industry-aligned with executive severance norms), MBG's worst-case disconnection cost capped at $50K instead of $200K.

### 5.2 Pre-Send Final Audit Pass (May 1, 2026)

Seven items resolved before v5 was sent to Larry:

**A1 — Defined-term consistency (Art 7.10(f)).** "Larry Paul" → "the Named Principal (Mr Wasswa Larry Ssebagala)" — eliminates ambiguity over stipend obligee.

**A2 — Illustrative table reconciliation (Art 6.8).** Updated Retainer ranges to reflect the new two-tier Article 6.2 structure (sub-floor band and at-or-above-floor band).

**A3 — Email body typo.** Cover email "30 business days" corrected to "five business days" for Art 4.6 notification.

**V11 — Indicative Pricing Reference fallback (Art 11.6).** MBG protected from claim of breach for non-delivery/non-update.

**V12 — Automatic Retainer suspension on arrears (Art 6.9).** Removes operational-oversight foot-gun; auto-suspends on day 61 regardless of MBG action.

**V13 — Engagement-obligation anti-stall (Art 4.6).** Reasonable-availability proviso + 10-business-day cure for Partner non-response.

**V14 — Material-breach definition for wind-down carve-out (Art 21.3(b)).** Tied to Article 20.4 process with Article 24 dispute path and provisional-payment true-up.

### 5.3 Awareness Items (Not Fixed, Held by Design)

- **DPA Art 13.2 vs Partner Agreement Art 22.3(c)(ii).** DPA's "full amount" Supervisory Authority fine indemnification is uncapped and prevails over the Partner Agreement's 3×/$100K cap (per DPA Art 2.4 conflict-prevails clause). Strategically beneficial; hold unless Larry raises.
- **Stipend trigger at $30K floor.** Single floor deal won't trigger stipend ($40K cumulative threshold). Larry may push to lower trigger to $30K to align with new floor; acceptable concession territory if pressed.

**Top-priority vulnerabilities to monitor going forward:** V3 (pre-RICA performance gap), V5 (general-claims cap), V7 (services-revenue asymmetry).

---

## 6. Profit Projection — MBG vs. Aqua-Matrix

This is the central commercial question: **Does MBG actually profit more than Aqua-Matrix per deal?**

### 6.1 Revenue Streams Side-by-Side

| Revenue Stream | MBG | Aqua-Matrix |
|---|---|---|
| Enterprise License fee (Y1) | 100% to MBG, less Success Fee + Retainer to AM | 10% Success Fee (Y1 only) |
| Enterprise License fee (Y2+) | 100% to MBG, less Retainer to AM | $0 (no renewal Success Fee unless materially expanded scope) |
| Annual Support Retainer | (cost) | greater of 10% of annual license fee OR $12K/yr |
| Services Revenue (training, onboarding, field) | $0 | 100% |
| Renewal Facilitation Fee | (discretionary cost) | up to 5% of incremental expanded scope, MBG's discretion |
| Carbon / sustainability credits | 100% MBG | $0 |
| Tier 5 Derivative Mapping Products | 100% MBG | $0 |
| AI model training rights | 100% MBG | $0 |
| Data licensing to third parties | 100% MBG | $0 |

### 6.2 Per-Deal Cash Flow — Three Scenarios

#### Scenario A: RAB Provincial License — $150K first-year value

**Year 1:**
| Line Item | MBG (Gross) | Aqua-Matrix |
|---|---|---|
| License fee received | +$150,000 | — |
| Success Fee (10%) | -$15,000 | +$15,000 |
| Retainer (greater of 10% × $150K = $15K, or $12K → $15K), accruing M7–M12 | -$7,500 | +$7,500 |
| Services Revenue (estimated, e.g., $30K of onboarding + training over Y1) | $0 | +$30,000 |
| **Year 1 cash position** | **+$127,500** | **+$52,500** |

**Year 2 (renewal at same $150K):**
| Line Item | MBG | Aqua-Matrix |
|---|---|---|
| License fee | +$150,000 | $0 |
| Retainer (full year) | -$15,000 | +$15,000 |
| Services Revenue (steady-state field support, ~$10–20K) | $0 | +$15,000 |
| **Year 2 cash position** | **+$135,000** | **+$30,000** |

**3-Year Cumulative (Provincial):** MBG **~$397.5K**, Aqua-Matrix **~$112.5K**. MBG wins **3.5×** on cash, before MBG's own COGS.

#### Scenario B: RAB National License — $750K first-year value

**Year 1:**
| Line Item | MBG | Aqua-Matrix |
|---|---|---|
| License fee | +$750,000 | — |
| Success Fee | -$75,000 | +$75,000 |
| Retainer (10% × $750K = $75K, M7–M12 = $37,500) | -$37,500 | +$37,500 |
| Services Revenue (national rollout, ~$80–120K) | $0 | +$100,000 |
| **Year 1 cash position** | **+$637,500** | **+$212,500** |

**Year 2:**
| Line Item | MBG | Aqua-Matrix |
|---|---|---|
| License fee | +$750,000 | $0 |
| Retainer | -$75,000 | +$75,000 |
| Services Revenue | $0 | +$50,000 |
| **Year 2 cash position** | **+$675,000** | **+$125,000** |

**3-Year Cumulative (National):** MBG **~$1.99M**, Aqua-Matrix **~$462.5K**. MBG wins **4.3×** on cash.

#### Scenario C: Floor Deal — $30K first-year value (post-tightening)

**Year 1 (under updated Articles 4.1(c)/4.5/4.10 floor of $30K and updated Art 6.2 no-floor proportional Retainer):**
| Line Item | MBG | Aqua-Matrix |
|---|---|---|
| License fee | +$30,000 | — |
| Success Fee (10%) | -$3,000 | +$3,000 |
| Retainer (10% × $30K = $3,000/yr; M7–M12 = $1,500) | -$1,500 | +$1,500 |
| Services Revenue (small deployment, ~$10K) | $0 | +$10,000 |
| **Year 1 cash position** | **+$25,500** | **+$14,500** |

**Pre-tightening comparison (the old $20K + $12K-floor structure):** MBG was +$12K, AM was +$18K — AM out-earned MBG by 50% on every floor deal, structurally unprofitable for MBG.

**Post-tightening:** MBG +$25.5K vs AM +$14.5K — MBG now wins **1.76×** even at the floor. The deal is sustainable for both Parties at every legal deal size.

**Year 2 (renewal at $30K):** MBG +$27K (license − $3K full-year Retainer), AM +$3K + services ~$5K = +$8K.

**Operational implication:** The $30K floor combined with the proportional-only Retainer below $50K means even the smallest legal deal makes financial sense for both sides. The floor is no longer a profit trap — it is a meaningful protection point.

### 6.3 Services Revenue — The Hidden Asymmetry (V7)

Aqua-Matrix's services business is invisible to MBG's books but real. Modeling: with one National + two Provincial licenses active concurrently, plausible AM services revenue is **$100K–$200K/yr** on top of Success Fees and Retainers. This is structurally fine — it aligns Larry to expand deployments — but it means:

> **Aqua-Matrix's actual annual income at scale could be 35–45% of MBG's gross Rwanda revenue**, not the 10% headline Success Fee suggests.

This is not necessarily wrong, but it should be understood. Larry is being compensated as a high-margin services business with a license-revenue commission rider, not as a sales agent.

### 6.4 Why MBG Still Wins

Despite §6.3, MBG's economic position is materially stronger because:

1. **MBG retains the IP asset** (Article 14). The agreement's per-deal cash flow is one piece of MBG's value; the platform itself is the other and is worth multiples of any single contract.
2. **MBG retains all carbon/sustainability future revenue** (Article 12.5). On a national rollout covering 100K+ farms, the carbon credit revenue alone could exceed the license revenue stream over a 10-year horizon.
3. **MBG retains all Tier 2/3/5 data and AI training rights** (Article 12.1, 12.3, 12.8). Aggregate Rwanda data combined with deployments in other territories becomes a global AI training corpus.
4. **MBG retains all renewal revenue (Article 4.7).** No Success Fee on renewals — Year 2 onward, MBG's per-deal margin steps up sharply.
5. **MBG's cap on Partner-side claims is small ($14K–$60K typically); Partner's cap on MBG-side claims is the same (Art 22.3(a)/(b)).** Symmetric, but MBG's platform value is far greater than what Partner can put at risk, so the symmetric cap protects MBG more.

### 6.5 The No-Cause Wind-Down Risk (V6) — Resolved

**Pre-tightening:** Up to **$200K** exposure on a National-license no-cause termination (24 months of continuing Retainer).

**Post-tightening (Art 21.3(b) updated):** Maximum **$50,000** aggregate across all active licenses, paid over no more than 6 months. This brings the no-cause exit cost in line with industry-typical executive-severance practice and removes the headline disconnection-cost risk from the agreement.

**Operational guidance still applies:** if MBG ever needs to remove Aqua-Matrix, for-cause grounds (Art 16, 18, 19, 20.5) trigger only a 90-day wind-down (Art 21.3(a)). For-cause remains the lowest-cost path; no-cause is now bounded but no longer financially catastrophic.

---

## 7. Bottom-Line Strategic Read

1. **MBG profits more than Aqua-Matrix on every scenario including the $30K floor (post-tightening).** At Provincial scale, MBG wins 3.5×. At National scale, 4.3×. At the $30K floor, MBG wins 1.76×. (Pre-tightening at the old $20K floor, AM out-earned MBG — that has been corrected.)
2. **MBG's structural moat (IP, data, carbon, AI training) is fully intact.** Every protective clause held.
3. **Pre-revenue cash exposure is bounded at $6,500.** Stipend cannot trigger before $40K of license revenue lands.
4. **Liability cap is symmetric and proportionate.** Uncapped exposure exists only for fraud/wilful misconduct on either side, which is standard.
5. **Larry's economic upside is real and aligned.** At National scale, AM clears ~$200K+/yr — a meaningful, business-building amount. This is the alignment we want; he should be motivated to close and expand.
6. **The biggest residual risk is V6 (24-month no-cause Retainer wind-down).** Manage it operationally by ensuring any future termination of Aqua-Matrix is grounded in Art 16/18/19/20.5 cause, not no-cause.

---

## 8. Recommended Next Steps

- [x] Review this memo against the live agreement and confirm no scenario is mis-modeled.
- [x] Tighten V2 — Retainer floor conditional on deal size ≥ $50K (Art 6.2 updated April 30, 2026).
- [x] Raise the deal floor from $20K to $30K (Articles 4.1(c), 4.5, 4.10, 16.1 updated April 30, 2026).
- [x] Tighten V6 — No-cause wind-down 24mo → 6mo + $50K aggregate cap (Art 21.3(b) updated April 30, 2026).
- [ ] Draft consolidated v5 cover email to Larry summarizing all Round 1c/1d/1e/0 changes plus the three internal tightening fixes, with full financial justification.
- [ ] Confirm Larry has no further emails before sending v5.
- [ ] Build the Indicative Pricing Reference document (committed under Art 11.6 — due 30 days from Effective Date).

---

*This memo is internal to Micro Bio Grow LLC and is not intended for disclosure to Aqua-Matrix Ltd, the Named Principal, or any third party.*
