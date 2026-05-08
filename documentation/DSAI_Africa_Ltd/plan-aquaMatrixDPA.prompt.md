# DATA PROCESSING AGREEMENT
## MicroBioGrow Ubuzima Ltd (Data Controller) and Aqua-Matrix Ltd (Data Processor)
### May 6, 2026 | Kigali, Republic of Rwanda
### Executed — Concurrent with the Authorized Implementation Partner Agreement

> **EXECUTED — AUTHORITATIVE VERSION.** This Data Processing Agreement was signed and executed on May 6, 2026, concurrently with the Authorized Implementation Partner Agreement between the same Parties. This is the authoritative executed version. All items previously marked `[BRACKETED]` were resolved and confirmed at execution. Rwandan counsel review was completed prior to signature.

---

## DATA PROCESSING AGREEMENT

**This Data Processing Agreement** (this **"Agreement"**) is entered into as of **May 6, 2026** by and between:

**MicroBioGrow Ubuzima Ltd** (trading as **MBG Ubuzima**), a private limited company registered in the Republic of Rwanda with the Rwanda Development Board, registration number **REG-2026-559208**, with its registered address at **KG 650 St, Kisimenti, Rukiri I, Remera, Gasabo, Umujyi wa Kigali, Rwanda**, acting as the local operating entity and wholly-owned subsidiary of **Micro Bio Grow LLC**, a Limited Liability Company organized under the laws of the State of New Jersey, United States of America (hereinafter referred to as the **"Controller"**);

**and**

**Aqua-Matrix Ltd**, a private limited company registered in the Republic of Rwanda with the Rwanda Development Board, registration number **121341553**, registered on 29 March 2023, with its registered address at **Remera, Gasabo, Umujyi wa Kigali, Republic of Rwanda** (hereinafter referred to as the **"Processor"**).

The Controller and the Processor are each referred to herein individually as a **"Party"** and collectively as the **"Parties."**

---

## RECITALS

**WHEREAS,** the Controller is the Data Controller for Personal Data collected in connection with the DeepSoilAI platform programme operated in the Republic of Rwanda, and is registered with or in the process of registering with Rwanda's competent data protection supervisory authority (the **"Supervisory Authority"**) as a data controller under Rwanda's Law No. 058/2021 on the Protection of Personal Data and Privacy in Rwanda (the **"Data Protection Law"**);

**WHEREAS,** the Processor has been appointed as the Controller's Authorized Implementation Partner in Rwanda under a separate Authorized Implementation Partner Agreement between the Parties (the **"Partner Agreement"**), and in that capacity will, on behalf of and under the instructions of the Controller, (i) onboard farmers and other Data Subjects onto the DeepSoilAI platform — assisting them in installing the platform on their own devices, creating their own accounts, and submitting their own enrollment data through the platform — (ii) submit Personal Data on behalf of Data Subjects via the Layer 1 API at the moment of onboarding where direct submission is not operationally possible, (iii) trigger Data Subject erasure workflows, and (iv) handle limited Personal Data incidental to threshold-alert field response and in-country support, all as further specified in this Agreement; the Parties acknowledge that ongoing programme data — including daily compost temperature readings, batch records, planting and harvest records, microscope imagery, and routine field activity — is entered by Data Subjects and other authorised platform users themselves and is not collected, retained, or handled by the Processor;

**WHEREAS,** the Data Protection Law requires that where a data controller engages a data processor, the arrangement must be governed by a written contract that specifies the processor's obligations regarding the processing of personal data;

**NOW, THEREFORE,** in consideration of the mutual covenants and agreements set out herein, and for other good and valuable consideration, the receipt and adequacy of which are acknowledged, the Parties agree as follows:

---

## ARTICLE 1 — DEFINITIONS

**1.1** In this Agreement:

**"Authorized Instructions"** means the written instructions issued by the Controller to the Processor from time to time specifying the processing activities the Processor is authorized to perform, as further described in Article 3.

**"Data Protection Law"** means Rwanda's Law No. 058/2021 of 13 October 2021 on the Protection of Personal Data and Privacy in Rwanda, together with any implementing regulations, ministerial orders, or Supervisory Authority guidance issued thereunder.

**"Data Subject"** means an identified or identifiable natural person whose Personal Data is processed under this Agreement — principally, individual farmers enrolled in the RAB programme through the DeepSoilAI platform.

**"DeepSoilAI Platform"** means the comprehensive regenerative agriculture production, compliance, and biological intelligence platform developed and owned by Micro Bio Grow LLC, including the Layer 1 API and farmer enrollment infrastructure, as described in the Partner Agreement.

**"Layer 1 API"** means the Controller's in-country Rwanda-hosted application programming interface, operated with technical support from MBG, through which the Processor submits Personal Data on behalf of the Controller, and which constitutes the sole authorized technical mechanism for Processor data handling under this Agreement.

**"Personal Data"** has the meaning given to it under the Data Protection Law — any information relating to an identified or identifiable natural person.

**"Personal Data Breach"** means a breach of security leading to the accidental or unlawful destruction, loss, alteration, unauthorized disclosure of, or access to, Personal Data.

**"Processing"** and **"Process"** have the meanings given to them under the Data Protection Law.

**"Supervisory Authority"** means Rwanda's competent supervisory authority for data protection matters under the Data Protection Law.

**"Sub-Processor"** means any third party engaged by the Processor to process Personal Data on behalf of the Controller.

---

## ARTICLE 2 — ROLES AND SCOPE

**2.1 Controller.** The Controller determines the purposes and means of processing Personal Data in connection with the DeepSoilAI platform programme. The Controller is the registered Data Controller for the programme in Rwanda and bears primary accountability to the Supervisory Authority for the lawful processing of Personal Data.

**2.2 Processor.** The Processor processes Personal Data solely on behalf of and under the written instructions of the Controller, in its capacity as the Controller's Authorized Implementation Partner. The Processor has no independent right to determine the purposes or means of processing Personal Data.

**2.3 Scope.** This Agreement governs all processing of Personal Data by the Processor in connection with its obligations under the Partner Agreement, including but not limited to: farmer enrollment, farm location registration, farmer consent management, and data erasure request triggering.

**2.4 Relationship to Partner Agreement.** This Agreement forms part of and is incorporated by reference into the Partner Agreement (as Schedule B thereto). In the event of a conflict between this Agreement and the Partner Agreement on any matter relating to data processing obligations, this Agreement shall prevail.

---

## ARTICLE 3 — AUTHORIZED PROCESSING ACTIVITIES

**3.1 Permitted Processing.** The Processor is authorized to process Personal Data only for the following purposes, using only the technical mechanisms listed, and only to the minimum extent necessary for each purpose:

| Processing Purpose | Technical Mechanism | Data Categories Involved |
|---|---|---|
| Farmer enrollment in the RAB programme | `POST /v1/enroll` via Layer 1 API | Farmer full name, Rwanda National ID number, mobile phone number, GPS farm coordinates |
| Additional farm plot registration | `POST /v1/location` via Layer 1 API | GPS farm plot coordinates linked to existing `farmer_uuid` |
| Farmer data erasure request | `DELETE /v1/farmer/:farmer_uuid` via Layer 1 API | Reference to farmer UUID only; no PII held by Processor at time of erasure workflow request |
| Threshold-alert field response notes | DeepSoilAI platform UI (authenticated Aqua-Matrix staff session) | Farm reference (`farmer_uuid` / `location_uuid`), alert reference, dispatch and resolution notes; no farmer PII re-collected by the Processor |
| In-country Tier 1 user support | DeepSoilAI platform UI (authenticated Aqua-Matrix staff session); user-initiated contact channels | Farm reference and contact metadata necessary to assist the user; no farmer PII re-collected, exported, or stored outside the platform |
| System availability check | `GET /health` via Layer 1 API | No Personal Data involved |

**3.1.1 Direct-User Operating Model.** The Parties acknowledge that the DeepSoilAI platform is operated directly by Data Subjects and other authorised users — farmers and cooperative producers log their own compost piles, beds, and temperature readings on their own devices; lab technicians upload microscope imagery themselves; RAB extension workers review their districts themselves; regulators view the compliance picture themselves. Ongoing programme data is therefore not Personal Data collected, retained, or handled by the Processor. The Processor's processing activities are limited to those listed in Article 3.1 above.

**3.2 No Additional Processing.** The Processor shall not process Personal Data for any purpose other than those listed in Article 3.1 without prior written authorization from the Controller. The Processor shall not use Personal Data for its own commercial purposes, marketing, research, or any purpose beyond the delivery of authorized programme services.

**3.3 No Offline Storage.** The Processor shall not retain any copy of Personal Data in any offline system, mobile device storage (other than the transient collection moment within the DeepSoilAI app), spreadsheet, database, paper record, or third-party system. Personal Data collected in the field must be submitted to the Layer 1 API immediately upon collection. Any physical notes, paper forms, or offline records containing farmer PII must be securely destroyed within twenty-four (24) hours of the associated enrollment being confirmed in the DeepSoilAI app.

**3.4 Return of Farmer UUID.** Upon successful submission via the Layer 1 API, the API returns a `farmer_uuid` and `location_uuid` only. No Personal Data is returned by the API to the Processor. The Processor's record of an enrolled farmer consists solely of the `farmer_uuid` and any non-personal reference information (e.g., district, enrollment date).

---

## ARTICLE 4 — DATA CATEGORIES AND DATA SUBJECTS

**4.1 Categories of Personal Data.** The Processor processes the following categories of Personal Data on behalf of the Controller:

| Category | Data Elements | Sensitivity |
|---|---|---|
| Farmer identity | Full name, Rwanda National ID number | Standard personal data under Data Protection Law |
| Contact information | Mobile phone number | Standard personal data |
| Location data | GPS coordinates of enrolled farm plots | Location data — heightened care required |

**4.2 Categories of Data Subjects.** The Data Subjects are individual smallholder farmers enrolled in the Rwanda Agricultural Board programme through the DeepSoilAI platform. Data Subjects may also include agricultural extension workers whose contact information is captured in connection with programme administration.

**4.3 Volume.** The expected number of Data Subjects during the Validation Trial period is up to **[N]** farmers. Volume during the full programme term will depend on the scope of the enterprise license agreed with the Rwanda Agricultural Board.

**4.4 Data the Processor Does Not Access.** The Processor has no access to — and shall not attempt to access — the following:

- Soil analysis data, biological lab results, or AI-generated outputs (Layer 2 data, held in MBG's US infrastructure)
- Derivative Mapping Products (as defined in Article 4.5), including above-ground plant growth maps, below-ground soil biology maps, pest pressure intelligence, disease outbreak detection outputs, and living soil biological maps
- Aggregate programme data, national or provincial metrics, or cross-client analytics
- Farmer data records other than those enrolled by the Processor's own authorized field agents under its specific API key
- Any data held in the Layer 1 PostgreSQL database directly — the Processor holds no database credentials; access is via the Layer 1 API only

**4.5 Derivative Mapping Products.** The Parties acknowledge that the Controller and MBG intend to generate, from GPS-tagged farm enrollment data, soil samples, microscopy outputs, and aerial imagery collected through the DeepSoilAI Platform, a category of analytical products referred to as **"Derivative Mapping Products,"** including without limitation:

- (a) above-ground plant growth and vegetation index maps;
- (b) below-ground soil biology and microbial community maps ("living soil biological maps");
- (c) pest pressure intelligence and forecasting layers;
- (d) disease outbreak detection and risk maps; and
- (e) any successor or related geospatial intelligence products derived from Platform data.

Derivative Mapping Products are spatially indexed to GPS farm coordinates and, although intended to be pseudonymized or de-identified at the farmer level, may — alone or in combination with other reasonably available information — permit re-identification of individual farms or farmers. They are therefore treated as Personal-Data-derived outputs for the purposes of this Agreement and are subject to the cross-border transfer and Controller-obligation provisions of Article 11.

---

## ARTICLE 5 — LAWFUL BASIS FOR PROCESSING

**5.1** The Controller processes Personal Data on the following lawful bases under the Data Protection Law:

| Processing Activity | Lawful Basis |
|---|---|
| Farmer enrollment and programme registration | Performance of a programme under contract between the Controller and the Rwanda Agricultural Board; legitimate agricultural development interests |
| GPS farm location capture | Legitimate interests of the Controller and RAB in delivering location-specific soil analysis; farmer informed consent at point of enrollment |
| Farmer data erasure | Compliance with Data Subject rights under the Data Protection Law |

**5.2 Consent at Enrollment.** Prior to collecting any Personal Data, the Processor's field agents must present and obtain the farmer's informed consent using the approved consent script provided by the Controller. The Processor shall not enroll any farmer who does not provide informed consent. A consent confirmation step is built into the DeepSoilAI app enrollment flow — the Processor must not bypass or skip this step.

---

## ARTICLE 6 — PROCESSOR OBLIGATIONS

**6.1 Instructions.** The Processor shall process Personal Data only in accordance with this Agreement and the written instructions of the Controller. If the Processor believes any instruction would cause it to violate the Data Protection Law, it shall notify the Controller immediately in writing. The Processor shall not unilaterally deviate from the Controller's instructions.

**6.2 Confidentiality.** The Processor shall ensure that all personnel, agents, and field workers who access or handle Personal Data are bound by appropriate and enforceable confidentiality obligations. The Processor shall maintain a list of all personnel with access to the Layer 1 API key and make it available to the Controller on request.

**6.3 Security.** The Processor shall implement and maintain appropriate technical and organizational security measures to protect Personal Data, including:

- (a) Securing the Layer 1 API bearer token against unauthorized access, disclosure, or theft — including password protection of any device on which the token is stored;
- (b) Not sharing, transferring, or disclosing the API bearer token to any third party, sub-contractor, or agent without prior written consent from the Controller;
- (c) Ensuring field devices used with the DeepSoilAI app are protected by a device lock/PIN and that the app requires authentication before use;
- (d) Reporting lost or stolen devices containing the DeepSoilAI app or the API token to the Controller immediately and no later than one (1) hour of discovery; and
- (e) **Remote Wipe and Token Revocation on Device Loss.** Immediately upon reporting a lost or stolen device under sub-clause (d), the Processor shall: (i) request emergency bearer token revocation from the Controller by contacting code@mbgai.io and +1 201 247 5058 by WhatsApp simultaneously — the Controller shall revoke the token within two (2) hours of that request; (ii) remotely wipe the lost or stolen device using Android or iOS remote-wipe capability if technically available; and (iii) confirm to the Controller in writing within twenty-four (24) hours whether remote wipe was successfully completed or was not possible and the reason why. Where remote wipe was not possible and the device contained an active authenticated session in the DeepSoilAI app, the Controller shall treat the event as a suspected Personal Data Breach and the Processor shall comply with Article 9 accordingly. The Controller's obligation to revoke the token within two (2) hours is conditioned on the Processor having given timely notice under sub-clause (d); delay by the Processor in reporting does not delay the Processor's own obligations under this sub-clause (e) once reporting does occur.

**6.4 Purpose Limitation.** The Processor shall process Personal Data solely for the purposes listed in Article 3.1. The Processor shall not combine farmer Personal Data with any data from its own systems or any third-party system for any purpose.

**6.5 Data Minimization.** The Processor shall collect only the Personal Data fields required by the DeepSoilAI enrollment form. The Processor shall not instruct field agents to collect additional Personal Data beyond what the app requests.

**6.6 Data Subject Rights.** The Processor shall:

- (a) **Referral to Controller.** Promptly refer any Data Subject request (access, rectification, erasure, objection, restriction, or portability) to the Controller within two (2) business days of receipt. Referral shall be made by email to code@mbgai.io and shall include: the nature of the request; the date received; any identifying information the Data Subject provided (e.g., name, phone number, farm location — not National ID unless the farmer has already provided it as part of the request); and the channel through which the request was received (in person, phone, WhatsApp, other).

- (b) **Interim Acknowledgment to Data Subject.** Upon receiving a Data Subject request, the Processor shall provide the farmer with a standard written or verbal acknowledgment — in the farmer's preferred language — confirming that the request has been received and will be passed to the programme operator (MicroBioGrow Ubuzima Ltd) for response. The Processor shall not tell the farmer when or how their request will be resolved, shall not promise any specific outcome, and shall not tell the farmer that their request has been refused or denied — all such communications are the Controller's responsibility.

- (c) **Controller Response Obligation.** The Controller shall respond to referred Data Subject requests within fifteen (15) calendar days of receiving the Processor's referral, consistent with the response deadlines under the Data Protection Law. Where the Controller requires additional information from the Processor to respond, the Processor shall provide it within three (3) business days of the Controller's written request. The Controller shall notify the Processor of the outcome of each Data Subject request so that the Processor can, if the farmer follows up, direct them appropriately.

- (d) **No Independent Response.** The Processor shall not respond to a Data Subject request on behalf of the Controller without the Controller's prior written authorization for that specific request. Where a farmer applies pressure for an immediate answer, the Processor's authorized response is limited to confirming receipt and providing the Controller's contact information (code@mbgai.io).

- (e) **Erasure Requests.** Where a farmer requests deletion of their data — whether directly to the Processor in the field or by referral from the Controller — the Processor shall trigger the erasure workflow via the app's designated deletion flow (`DELETE /v1/farmer/:farmer_uuid`) when directed by the Controller, and shall confirm completion to the Controller within five (5) business days. The Processor shall not trigger a deletion workflow without the Controller's written direction, except where the farmer makes an unambiguous in-person demand and the Controller cannot be reached within twenty-four (24) hours, in which case the Processor may trigger the workflow and must immediately notify the Controller.

**6.7 Government and Law Enforcement Data Requests.** Where any government authority, law enforcement body, court, regulatory agency, or public official — including the NCSA, Rwanda National Police, a Rwandan court, RAB (other than in its capacity as a programme Client), or any other authority — contacts the Processor with a demand, order, request, or inquiry for access to, disclosure of, or information about any Personal Data processed under this Agreement, the Processor shall:

- (a) **Immediate Notification.** Notify the Controller immediately and in any event within four (4) hours of receiving the demand or request, by email to code@mbgai.io and by WhatsApp to +1 201 247 5058, providing a copy or description of the demand, the identity of the requesting authority, the stated legal basis for the demand, the data sought, and any response deadline specified in the demand;

- (b) **No Voluntary Disclosure.** Not disclose any Personal Data in response to any government or law enforcement request without the Controller's prior written authorization, unless the Processor is legally prohibited from notifying the Controller and is under an immediately enforceable court order or statutory obligation that does not permit any delay. In that case, the Processor shall disclose only the minimum data strictly required by the order, shall notify the Controller as soon as it is legally permitted to do so, and shall preserve a record of what was disclosed, to whom, and on what legal basis;

- (c) **Legal Challenge Support.** Where the Controller determines, on receiving the Processor's notification, that it wishes to challenge or seek judicial review of the government demand, the Processor shall provide all reasonable cooperation and shall not disclose data pending resolution of any such challenge to the extent it is legally able to withhold during that period;

- (d) **Record.** Maintain a written log of all government and law enforcement data requests received — whether or not data was ultimately disclosed — and make that log available to the Controller on request and at each annual audit under Article 10; and

- (e) **Supervisory Authority Requests.** For the avoidance of doubt, this Article 6.7 applies to demands from the NCSA in its capacity as Rwanda's data protection supervisory authority. The Controller is the primary point of contact for the NCSA in connection with this programme; where the NCSA contacts the Processor directly, the Processor shall notify the Controller under sub-clause (a) before responding and shall follow the Controller's instructions, except where an immediately enforceable legal order requires the Processor to respond directly without delay.

**6.8 Record of Processing.** The Processor shall maintain a written record of its processing activities under this Agreement, including the categories of data processed, the purposes of processing, and the technical security measures in place. This record shall be made available to the Controller or the Supervisory Authority upon request.

---

## ARTICLE 7 — API ACCESS AND TECHNICAL CONTROLS

**7.1 Bearer Token.** The Controller shall issue a unique API bearer token to the Processor for use with the Layer 1 API. The Processor acknowledges that:

- (a) The bearer token constitutes the Processor's sole technical credential for accessing the Layer 1 infrastructure;
- (b) The Controller may revoke the bearer token at any time, immediately terminating the Processor's access to the Layer 1 API;
- (c) Token revocation does not alter or delete any Personal Data held in the Layer 1 database — it affects access only;
- (d) The Processor has no right to generate, rotate, or replace its own token; all token management is the exclusive responsibility of the Controller.

**7.2 Scoped Access.** The bearer token issued to the Processor is scoped to the Processor's programme only. The Processor cannot access records enrolled by any other implementation partner or by the Controller directly. Each Processor API key creates a logical partition within the Layer 1 database.

**7.3 No Direct Database Access.** The Processor shall not attempt to access the Layer 1 PostgreSQL database directly. The Processor holds no database connection credentials and shall not seek or accept them. All data operations must be conducted via the Layer 1 API endpoints listed in Article 3.1.

---

## ARTICLE 8 — SUB-PROCESSING

**8.1 Prohibition.** The Processor shall not engage any Sub-Processor to process Personal Data on the Controller's behalf without the prior written consent of the Controller.

**8.2 Approved Sub-Processors.** As of the Effective Date, no Sub-Processors are approved. The Processor may not sub-contract any data processing activity without written authorization.

**8.3 Sub-Processor Requirements.** If the Controller approves a Sub-Processor, the Processor must:

- (a) Bind the Sub-Processor to data protection obligations at least as protective as those in this Agreement;
- (b) Remain fully liable to the Controller for the Sub-Processor's compliance with those obligations; and
- (c) Ensure the Sub-Processor does not receive the Layer 1 API bearer token — any approved Sub-Processor must operate under a separately issued, separately scoped token.

---

## ARTICLE 9 — PERSONAL DATA BREACH

**9.1 Notification.** The Processor shall notify the Controller without undue delay — and in any event within **twenty-four (24) hours** — upon becoming aware of any actual or suspected Personal Data Breach. Notification shall be made to: **code@mbgai.io** and by WhatsApp to James Schmidt (+1 201 247 5058).

**9.2 Content of Notification.** The Processor's breach notification shall include, to the extent then known:

- (a) A description of the nature of the breach (what happened, when, and how);
- (b) The categories and approximate number of Data Subjects affected;
- (c) The categories and approximate volume of Personal Data records involved;
- (d) The likely consequences of the breach;
- (e) The measures taken or proposed to address the breach and mitigate its effects.

**9.3 Cooperation.** The Processor shall cooperate fully with the Controller in investigating, remedying, and reporting the breach to the Supervisory Authority and any affected Data Subjects, as required by the Data Protection Law.

**9.4 Supervisory Authority Reporting.** The Controller is responsible for notifying the Supervisory Authority of any Personal Data Breach as required by the Data Protection Law. The Processor shall provide all information and cooperation needed by the Controller to fulfil this obligation within the legally required timeframe.

---

## ARTICLE 10 — AUDIT RIGHTS

**10.1 Annual Audit.** Upon not less than ten (10) business days' prior written notice, the Controller may audit the Processor's compliance with this Agreement once per calendar year.

**10.2 Post-Breach Audit.** The Controller may conduct an unscheduled audit at any time following a suspected or confirmed Personal Data Breach, a Supervisory Authority investigation, or a material breach of this Agreement.

**10.3 Scope.** Audits may include: review of the Processor's written records of processing activities; inspection of device security measures used by field agents; confirmation that no unauthorized copies of Personal Data are held; and interviews with field agent supervisors.

**10.4 Cooperation.** The Processor shall provide the Controller and any Supervisory Authority-appointed inspector with full and prompt access to all relevant records, personnel, and processes needed to conduct the audit.

---

## ARTICLE 11 — DATA TRANSFERS

**11.1 No Cross-Border Transfer.** The Processor shall not transfer Personal Data — or permit Personal Data to be accessed from — outside Rwanda or the East African Community without the prior written consent of the Controller.

**11.2 In-Country Processing Only.** All processing of Personal Data by the Processor must occur within Rwanda. The Layer 1 API is hosted on in-country Rwanda infrastructure. Field agents must not access the DeepSoilAI app from outside Rwanda.

**11.3 Layer 2 Clarification.** Soil science data, biological analysis outputs, sample results, and programme outputs generated by the DeepSoilAI platform (Layer 2) are intended to be pseudonymized or de-identified before transfer to MBG LLC's US-based infrastructure and should not include farmer names, national identification numbers, phone numbers, or other directly identifying fields. To the extent any Layer 2 data contains or can reasonably be linked to Personal Data, that data remains subject to the Controller's obligations under the Data Protection Law and may only be transferred or processed outside Rwanda in accordance with applicable cross-border transfer requirements. The Processor has no access to Layer 2.

**11.4 Derivative Mapping Products — Cross-Border Treatment.** The Controller and MBG expressly disclose that the Derivative Mapping Products defined in Article 4.5 — including above-ground plant growth maps, below-ground soil biology maps, pest pressure intelligence, disease outbreak detection outputs, and living soil biological maps — are produced in part on MBG's US-based infrastructure from Rwanda-sourced inputs. Because these products are GPS-indexed and may be reasonably linkable to specific farms or Data Subjects, the Controller commits that:

- (a) Direct identifiers (name, National ID, phone number) shall be stripped before any Layer 2 derivative processing occurs;
- (b) GPS coordinates included in Derivative Mapping Products shall, where operationally feasible, be coarsened, perturbed, or aggregated to administrative units (e.g., sector or cell) for any output that leaves the Controller's controlled environment for third-party use, publication, or commercialization;
- (c) Any cross-border transfer of Derivative Mapping Products that contains or could reasonably be linked to Personal Data shall be conducted in accordance with the cross-border transfer requirements of the Data Protection Law and any conditions imposed by the Supervisory Authority;
- (d) The existence and nature of Derivative Mapping Products has been disclosed to the Supervisory Authority and to RICA and RAB as part of the Controller's regulatory submissions, in keeping with the Controller's principle of proactive transparency; and
- (e) The Processor shall not generate, attempt to derive, or independently commercialize any Derivative Mapping Product, and shall promptly refer to the Controller any third-party request for such products.

---

## ARTICLE 12 — RETENTION AND DELETION

**12.1 Processor Retention.** The Processor shall not retain Personal Data beyond the moment of submission to the Layer 1 API, except for:

- (a) Farmer UUIDs (non-personal references) retained for operational programme management; and
- (b) Any data the Processor is legally required to retain under Rwandan law, for the minimum legally required period only.

**12.2 Post-Termination Deletion.** Within **fifteen (15) days** of the termination or expiry of the Partner Agreement (or this Agreement, whichever is earlier), the Processor shall:

- (a) Permanently delete all Personal Data (including any paper records, device-cached data, and any other copies) in its possession or under its control; and
- (b) Provide the Controller with a written certification confirming that deletion has been completed, including a description of what was deleted and how.

**12.3 Controller Retention.** The Controller retains Personal Data in the Layer 1 database for the duration required to fulfil its obligations to the Rwanda Agricultural Board and in compliance with the Data Protection Law. The Processor has no control over the Controller's retention schedule.

---

## ARTICLE 13 — LIABILITY AND INDEMNITY

**13.1 Processor Liability.** The Processor shall be liable to the Controller for any loss, damage, regulatory fine, or enforcement action suffered by the Controller as a direct result of the Processor's breach of this Agreement or the Data Protection Law.

**13.2 Supervisory Authority Fines.** In the event the Supervisory Authority imposes a fine or penalty on the Controller arising from a breach attributable to the Processor's actions or omissions under this Agreement, the Processor shall indemnify the Controller for the full amount of that fine, subject to the Processor having had the opportunity to make representations before the fine was confirmed.

**13.3 Proportionality.** Where a breach is attributable to the actions of both Parties, liability shall be apportioned between the Parties in proportion to their respective degrees of responsibility.

---

## ARTICLE 14 — SUPERVISORY AUTHORITY REGISTRATION AND COOPERATION

**14.1 Controller Registration.** The Controller is responsible for registering as a Data Controller with the Supervisory Authority and for maintaining that registration in good standing throughout the programme.

**14.2 Processor Registration.** The Processor shall determine, with the assistance of Rwandan counsel, whether it is required to register as a Data Processor with the Supervisory Authority in connection with its activities under this Agreement, and shall complete any such registration before farmer enrollment begins.

**14.3 Supervisory Authority Cooperation.** Both Parties agree to cooperate fully with any Supervisory Authority inspection, inquiry, or investigation relating to the processing of Personal Data under this Agreement, and to share with each other promptly any Supervisory Authority correspondence that relates to the programme.

**14.4 Dossier Support.** The Processor agrees to provide reasonable support to the Controller in preparing and submitting any data localization and data processing dossier required by the Supervisory Authority as part of the Controller's regulatory approval process, including confirming the Processor's role, the API-based processing mechanism, and the security measures described in this Agreement.

---

## ARTICLE 15 — TERM AND TERMINATION

**15.1 Term.** This Agreement commences on the Effective Date and continues in force for as long as the Partner Agreement remains in force, unless earlier terminated in accordance with this Article.

**15.2 Termination for Breach.** Either Party may terminate this Agreement immediately upon written notice if the other Party commits a material breach of this Agreement that is not remedied within ten (10) business days of written notice of the breach.

**15.3 Effect of Termination.** On termination of this Agreement for any reason:

- (a) The Processor's authorization to process Personal Data under this Agreement immediately ceases;
- (b) The Controller shall revoke the Processor's Layer 1 API bearer token;
- (c) The Processor must comply with the deletion obligations in Article 12.2 within the prescribed timeframe;
- (d) Articles 6, 9, 10, 12, 13, and 14 survive termination.

---

## ARTICLE 16 — GENERAL PROVISIONS

**16.1 Governing Law.** This Agreement is governed by the laws of the Republic of Rwanda, except that the intellectual property and data ownership provisions in Article 2 and Article 11 shall also be subject to the laws of the State of New Jersey to the extent they concern MBG LLC's US-held assets.

**16.2 Supervisory Authority.** The Parties acknowledge that this Agreement is subject to oversight by the Supervisory Authority to the extent required by the Data Protection Law.

**16.3 Entire Agreement.** This Agreement, together with the Partner Agreement, constitutes the complete agreement between the Parties regarding the processing of Personal Data and supersedes all prior discussions, drafts, and representations on that subject.

**16.4 Amendment.** This Agreement may only be amended by a written instrument signed by authorized representatives of both Parties.

**16.5 Severability.** If any provision is found to be unenforceable, the remaining provisions remain in full force.

**16.6 Language.** This Agreement is executed in English. If a Kinyarwanda or French translation is prepared, the English version prevails.

**16.7 Counterparts / Electronic Signature.** This Agreement may be executed in counterparts. Electronic signatures shall be valid and binding.

---

## ANNEX 1 — AUTHORIZED API ENDPOINTS

The following Layer 1 API endpoints are authorized for use by the Processor under this Agreement. Use of any endpoint not listed here constitutes unauthorized access and a breach of this Agreement.

| Endpoint | Method | Purpose | Personal Data Submitted |
|---|---|---|---|
| `/v1/enroll` | POST | Enroll a new farmer in the programme | Name, National ID, phone number, GPS coordinates |
| `/v1/location` | POST | Register an additional farm plot for an enrolled farmer | GPS coordinates; linked via `farmer_uuid` (non-personal) |
| `/v1/farmer/:farmer_uuid` | DELETE | Trigger the farmer PII erasure workflow | `farmer_uuid` only (no PII submitted by Processor in this call) |
| `/health` | GET | System availability check | None |

**Response data:** All successful API responses return UUIDs only (`farmer_uuid`, `location_uuid`). No Personal Data is returned by the API to the Processor. The Processor shall not attempt to reconstruct or derive Personal Data from UUID values.

---

## ANNEX 2 — CONSENT SCRIPT (FARMER ENROLLMENT)

*To be read by field agent to farmer before any Personal Data is collected. Available in English, Kinyarwanda, and French.*

---

> **[English version]**
>
> "My name is [Field Agent Name]. I work with Aqua-Matrix Ltd, which is the Rwanda partner of MicroBioGrow Ubuzima Ltd, a company operating DeepSoilAI — a government soil health programme supported by the Rwanda Agricultural Board.
>
> I would like to register your farm in this programme. To do that, I need to record your name, your national ID number, your phone number, and the GPS location of your farm. This information will be stored securely in a Rwanda-based database managed by MicroBioGrow Ubuzima Ltd. It will only be used to manage your farm's participation in the RAB soil health programme.
>
> You have the right to ask for your information to be corrected or deleted at any time. You can do this by contacting me directly or by contacting MicroBioGrow Ubuzima Ltd at [contact details].
>
> Your information will not be sold, shared with other companies, or used for any purpose outside this programme.
>
> Do you agree to register your farm in the programme?"

---

*[If yes — proceed to enrollment. If no — do not collect any data. Record refusal without recording name or any other PII.]*

---

*Kinyarwanda and French translations to be provided by Aqua-Matrix Ltd for MBG review and approval before field deployment.*

---

## SIGNATURE BLOCKS

**MICROBIOGROW UBUZIMA LTD** (Data Controller)

Signature: _____________________________ Date: May 6, 2026
Printed Name: James Alfred Schmidt
Title: Managing Member, Micro Bio Grow LLC (sole shareholder of MicroBioGrow Ubuzima Ltd)
RDB Registration No.: REG-2026-559208
Address: KG 650 St, Kisimenti, Rukiri I, Remera, Gasabo, Umujyi wa Kigali, Rwanda
Phone: +1 786-891-877
Email: code@mbgai.io

---

**AQUA-MATRIX LTD** (Data Processor)

Signature: _____________________________ Date: ________________
Printed Name: Wasswa Larry Ssebagala
Title: General Manager
RDB Registration No.: 121341553
Address: Remera, Gasabo, Umujyi wa Kigali, Rwanda
Email: plarry995@gmail.com

---

*This agreement is confidential. Prepared by Micro Bio Grow LLC for execution between MicroBioGrow Ubuzima Ltd and Aqua-Matrix Ltd. Not for distribution to any third party without MBG's prior written consent.*
*For review by Lawrence G. Fridman Esq. and Rwandan counsel before execution.*
*Draft Rev 2.0 — May 2026*
