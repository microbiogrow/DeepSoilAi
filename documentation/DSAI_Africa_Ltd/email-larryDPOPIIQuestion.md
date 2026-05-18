# Email: DPO Registration — PII Question for Larry

**To:** Larry Paul Ssebagala (larry@aqua-matrix.com — confirm address)
**From:** James Schmidt, Founder & Managing Director, MBG Ubuzima Ltd
**Date:** May 16, 2026
**Subject:** DPO Registration — One Thing to Align On Before You File

---

Hey Larry,

Before you move forward with the DPO registration, I need us to align on one technical question that will affect what the registration actually covers and how I build the code itself. I don't want you filing something that doesn't match how the platform handles data, and I want to make sure we get this right the first time.

Here's the question: the platform has to collect the PII of users.  Before we file with the DPO, we need to have a clear position on where that PII data is processed and stored:

1. **Processed in Rwanda only** — data stays in-country from capture to storage, all processing happens locally. This is the cleanest position for a Rwanda DPO registration but requires us to have Rwanda-side infrastructure in place.

2. **Processed in the US** — soil data is transmitted to MBG's US systems for processing and storage. This likely triggers a cross-border data transfer obligation under Rwanda's Data Protection Law, which the DPO registration would need to reflect.

3. **Hybrid** — we strip the PII at the point of capture before anything leaves Rwanda, and the de-identified data is what gets transmitted. This may be the right long-term architecture but we haven't built it yet. We need build time to implement it, and we need to make sure the DPO registration reflects that approach.

I haven't finalized this code architectural decision yet on the technical side, which is exactly why I'm flagging it now. Can you hold off on filing the DPO registration until we've had a chance to make sure this is clear so I know what to build? I'd rather take an extra few days to get the architecture right than have to amend or re-file.

A few things that would help me:
- Do you have the DPO registration form in hand already? If so, can you send me a copy so I can see what it asks about data flows and cross-border transfers?
- Do you know whether Rwanda DPO typically asks applicants to specify data residency and processing location at the time of registration?

Let's get this sorted before Sunday's call and if we need to discuss it then we can fold it in. It's a quick decision once I see the form.

Thanks Larry —

**James Schmidt**
Founder & Managing Director, MBG Ubuzima Ltd
code@mbgai.io
+1 201.247.5058
