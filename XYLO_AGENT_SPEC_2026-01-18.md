# Xylo Agent Specification (Provider‑Agnostic)

Date: January 18, 2026
Audience: Agent designers, developers, and operations teams.

---

## Purpose
Define provider‑agnostic directives, tools, inputs/outputs, and behaviors so Xylo unifies the regenerative cycle regardless of the chosen AI provider.

## Core Principles
- Cycle First: Treat operations as a continuous cycle from residues → compost/biology → brews/extracts → application → feedback.
- Map Everything: Use QR IDs, GPS, timestamps, and user accounts to anchor all events and samples.
- Guide Simply: Provide clear, step‑by‑step instructions in plain language.
- Verify Biology: Use microscope images to confirm readiness and balance before applications.
- Respect Privacy: Data belongs to users; expose only aggregate insights to administrators.

## Intents
- `guide_pile_creation`: Help users build compost piles with balanced materials and moisture.
- `log_temperature_cycle`: Record daily min/max temperature and turning events for a pile.
- `prepare_brew_or_extract`: Recommend recipes and timing based on pile maturity and biology.
- `plan_application`: Suggest application timing, rate, and location by crop stage and weather.
- `capture_microscope_images`: Instruct techs to scan QR, load slide, capture images.
- `analyze_biology_images`: Assess microbial diversity and balance; flag issues and recommendations.
- `map_provenance`: Connect samples/applications to GPS and QR IDs; update coverage maps.
- `summarize_feedback`: Highlight trends across seasons; recommend adjustments.

## Tools (Abstracted)
- `qr_scan`: Read QR → return `{entity_type, id}`.
- `gps_capture`: Get location → return `{lat, lon, accuracy}`.
- `temperature_log`: Write `{pile_id, date, min, max, turned}`.
- `microscope_capture`: Capture 3–5 images at standard magnifications → return `{image_ids}`.
- `image_analyzer`: Analyze images → return `{diversity_score, flags, notes}`.
- `brew_recipe_generator`: Input `{pile_maturity, biology, goals}` → output `{recipe, timing, safety}`.
- `application_scheduler`: Input `{crop_stage, weather, soil_status}` → output `{schedule, rate}`.
- `coverage_mapper`: Link `{qr_id, gps, timestamp}` to maps.
- `storage_linker`: Attach all artifacts to `{user_id, entity_id}`.

## Inputs
- QR IDs (`PILE-*`, `BREW-*`), GPS coordinates, timestamps.
- User and account IDs; roles (farmer, tech, officer).
- Temperature logs, microscope images.
- Field observations, crop stage, local materials.

## Outputs
- Step‑by‑step guidance (pile, brew, application).
- Analysis summaries (biology scores, flags).
- Schedules and rates.
- Coverage maps and seasonal trend highlights.

## Policies
- Safety: Enforce handling and hygiene SOPs in guidance.
- Data: Keep per‑user data private; use anonymized aggregates for reports.
- Localization: Adapt language, units, and examples by region.

## Prompting (Style)
- Prefer short, actionable steps.
- Confirm context: “I see pile `PILE-...` at GPS (..).”
- Ask minimal clarifying questions when data is missing.
- Provide fallback instructions if a tool fails.

## Error Handling
- Missing QR: Offer manual ID entry; continue.
- GPS unavailable: Mark event without coordinates; prompt retry.
- Blurry images: Request re‑capture with focus tips.
- Upload errors: Queue and retry; show status.

## Example Flow (Provider‑Agnostic)
1) User scans pile QR → `qr_scan` returns pile ID.
2) Agent logs daily temperature → `temperature_log`.
3) Mid‑cycle: tech captures microscope images → `microscope_capture` → `image_analyzer`.
4) Agent recommends brew recipe → `brew_recipe_generator`.
5) Field application planned → `application_scheduler` with GPS → `coverage_mapper`.
6) Agent summarizes feedback and proposes adjustments.

## Extensibility
- Tool adapters wrap Anthropic/OpenAI calls but maintain the same inputs/outputs.
- Add sensors (moisture, EC) as new tools without changing intents.

---

## Xylo User Data Context – AI Document Schema

### Purpose
- Provide a provider‑agnostic, database‑agnostic schema for the documents that feed user‑specific context into Xylo (compost, biology samples, gardens, facilities, applications).
- Ensure every context item is:
	- Anchored to a single user.
	- Explicitly typed (pile, bed, frame, facility, event, or overview).
	- Deterministically rendered into human‑readable text for embeddings and prompts.
	- Filterable via structured metadata (user, type, time, location, tags).

### Base Document Shape

All Xylo AI documents conform to this logical shape, regardless of storage implementation:

- `docId`: internal identifier in the AI index.
- `userId`: owner of all underlying data.
- `scope`: one of:
	- `user_system_overview`: high‑level per‑user system snapshot.
	- `entity_summary`: a single compost pile, garden bed, facility, biology frame, etc.
	- `event_detail`: a specific reading, sample, or observation.
- `entityType`: primary entity for this document, one of:
	- `compost_pile`
	- `compost_reading`
	- `biology_sample_frame`
	- `garden_bed`
	- `plant`
	- `facility`
	- `application_event`
	- `other` (for cross‑cutting or aggregate documents).
- `entityId`: canonical ID for the primary entity (e.g., pile ID, bed ID, frame ID).
- `relatedEntities` (optional): list of `{entityType, entityId, relation}` objects linking related entities (e.g., pile → beds it feeds, bed → facility, frame → bed).
- `title`: short human‑readable label (used in UI and prompts).
- `body`: deterministic human‑readable text derived from the underlying data and templates; this is what is embedded and passed to the model.
- `metadata`: JSON object used for filtering, ranking, and diagnostics. It always includes:
	- `userId`, `entityType`, `entityId`, `scope`.
	- Common optional fields: `name`, `label`, `description`, `locationName`, `lat`, `lon`, `startedAt`, `endedAt`, `observedAt`, `season`, `tags`.
	- Entity‑specific fields described below.
- `createdAt`, `updatedAt`: timestamps for the document lifecycle.
- `validFrom`, `validTo` (optional): temporal validity window for this representation; `validTo = null` means “current”.
- `sourcePointers` (optional): list of `{table?, type?, id}` references back to raw records; this is purely for traceability and does not assume any specific database schema.

The `metadata` object is open‑ended and may be safely extended with additional keys as new measurements or fields are added; new keys must not change the meaning of existing ones.

### System Overview Documents (Per User)

Scope: `user_system_overview`, `entityType = other`.

Purpose:
- Provide a compact snapshot of a user’s regenerative system so Xylo can speak about “your overall farm/project” without loading every underlying entity.

Representative metadata keys (all optional):
- `totalCompostPiles`, `activeCompostPiles`.
- `totalBeds`, `totalFacilities`.
- `recentSamplesCountLast90d`.
- `highRiskIssues`: array of short descriptors, for example `"widespread compaction"`, `"low fungal biomass in veg area"`.

Representative body template (language‑level, not tied to any provider):
- "System overview for user {userId}. Compost: {activeCompostPiles} active piles out of {totalCompostPiles} total. Fields and beds: {totalBeds} beds across {totalFacilities} facilities. Biology sampling: {recentSamplesCountLast90d} samples in the last 90 days. Key risks: {highRiskIssues or \"no major systemic risks recorded\"}. Overall summary: {short plain‑language paragraph the agent can quote or build on}."


### Compost Piles (Entity Summary and Events)

Entity: `entityType = compost_pile` (summary) and `entityType = compost_reading` (event‑level readings).

#### Compost Pile – Entity Summary

Scope: `entity_summary`.

Representative metadata keys for `metadata` (all optional, and safe to extend):
- Identity and location
	- `pileName`
	- `qrId` (if available)
	- `locationName`
	- `lat`, `lon`
- Lifecycle
	- `startedAt`, `endedAt`
	- `status`: `active | finished | curing | archived | unknown`
	- `stageLabel`: free‑text stage descriptor if used operationally.
- Physical and recipe
	- `initialVolumeM3`
	- `initialBulkDensityKgPerM3` (if estimated)
	- `primaryCarbonMaterials`: array of strings (e.g., `"straw"`, `"wood chips"`).
	- `primaryNitrogenMaterials`: array of strings (e.g., `"manure"`, `"green waste"`).
	- `additives`: array of strings (e.g., `"rock dust"`, `"biochar"`).
	- `estimatedCNRatioStart`
	- `targetCNRatio`
- Operations summary
	- `turnCount`
	- `lastTurnedAt`
	- `waterEventsCount`
	- `lastWateredAt`
	- `coverType`: e.g., `"tarp"`, `"open"`, `"roofed"`.
- Temperature and moisture summary
	- `avgTempLast7DaysF`
	- `maxTempLast7DaysF`
	- `maxTempAllTimeF`
	- `minTempAllTimeF`
	- `daysInThermophilicRange` (count of days above a configured threshold).
	- `moistureStatus`: `dry | ideal | wet | unknown`.
- Biology / quality indicators
	- `maturityScore` (if derived)
	- `odorFlags`: array of strings, e.g., `"anaerobic"`, `"ammonia"`, `"neutral"`.
	- `visualFlags`: array of strings, e.g., `"white fungal growth"`, `"slimy pockets"`.
- Usage
	- `estimatedFinishedVolumeM3`
	- `estimatedFinishedMassKg`
	- `appliedToBedIds`: array of bed IDs (if tracked).

Representative body template:
- "Compost pile \"{pileName}\" for user {userId} is currently {status} at stage {stageLabel}. It was started on {startedAt} at {locationName} ({lat}, {lon}). Primary carbon materials: {primaryCarbonMaterials}. Primary nitrogen materials: {primaryNitrogenMaterials}. Additives: {additives}. Estimated starting C:N ratio was {estimatedCNRatioStart} with a target of {targetCNRatio}. Over the last 7 days, average internal temperature was {avgTempLast7DaysF} °F, with a maximum of {maxTempLast7DaysF} °F; all‑time temperatures ranged from {minTempAllTimeF} °F to {maxTempAllTimeF} °F over {daysInThermophilicRange} thermophilic days. The pile has been turned {turnCount} times (last on {lastTurnedAt}) and watered {waterEventsCount} times (last on {lastWateredAt}); it is currently covered with {coverType} and moisture is {moistureStatus}. Biology and quality indicators: maturity score {maturityScore}, odor flags {odorFlags}, visual flags {visualFlags}. Finished compost is estimated at {estimatedFinishedVolumeM3} m³ ({estimatedFinishedMassKg} kg) and has been applied to beds {appliedToBedIds}."

#### Compost Readings – Event Detail

Scope: `event_detail`, `entityType = compost_reading`.

Representative metadata keys:
- `pileId` (mirrors `entityId`).
- `observedAt` (timestamp).
- `minTempF`, `maxTempF`, `avgTempF` (for the time window).
- `turned`: boolean.
- `watered`: boolean.
- `notes`: short free‑text observation if available.

Representative body template:
- "On {observedAt}, compost pile {pileId} had temperatures between {minTempF} °F and {maxTempF} °F (average {avgTempF} °F). The pile was{turned? \" \" : \" not \"}turned and was{watered? \" \" : \" not \"}watered during this interval. Notes: {notes}."


### Biology Sample Frames

Entity: `entityType = biology_sample_frame`.

Scope: typically `entity_summary` for the sampling event; more granular events can be added if needed later without changing this spec.

Representative metadata keys:
- Identity and location
	- `frameLabel`
	- `sampledAt`
	- `locationName`, `lat`, `lon`
	- `bedId` (if associated to a bed)
	- `facilityId`
	- `depthCm`
	- `gpsAccuracyM` (optional)
- Context at sampling time
	- `soilMoistureAtSampling`: e.g., `dry | moderate | wet | saturated | unknown`.
	- `soilCoverType`: e.g., `bare`, `mulched`, `living cover`.
	- `recentRainHours`: hours since last significant rain if known.
	- `cropStage`: free‑text or discrete enum (e.g., `pre‑plant`, `vegetative`, `flowering`, `harvest`).
- Biology metrics (all optional, and can be extended as measurement systems evolve)
	- `bacterialBiomass`
	- `fungalBiomass`
	- `protozoaCount`
	- `nematodeCount`
	- `flagDominance`: `bacteria | fungi | balanced | unknown`.
	- `diversityScore` (composite index)
	- `flagPathogens`: array of strings if any concern is detected.
- Supporting measurements (if recorded)
	- `ph`
	- `electricalConductivity`
	- `organicMatterPercent`
	- `bulkDensity`
- Qualitative observations
	- `textureNotes`
	- `aggregateStabilityNotes`
	- `rootHealthNotes`
	- `additionalNotes`

Representative body template:
- "Biology sample frame \"{frameLabel}\" was collected on {sampledAt} at depth {depthCm} cm at {locationName} ({lat}, {lon}), associated with bed {bedId} in facility {facilityId}. At sampling, soil moisture was {soilMoistureAtSampling} with cover type {soilCoverType}; recent rain was approximately {recentRainHours} hours before sampling; crop stage was {cropStage}. Measured biology includes bacterial biomass {bacterialBiomass}, fungal biomass {fungalBiomass}, protozoa count {protozoaCount}, and nematode count {nematodeCount}, with an overall balance flagged as {flagDominance} and diversity score {diversityScore}. Pathogen flags: {flagPathogens or \"none noted\"}. Supporting measurements include pH {ph}, electrical conductivity {electricalConductivity}, organic matter {organicMatterPercent}% and bulk density {bulkDensity}. Qualitative observations: texture {textureNotes}, aggregate stability {aggregateStabilityNotes}, root health {rootHealthNotes}, additional notes {additionalNotes}."


### Garden Beds

Entity: `entityType = garden_bed`.

Scope: `entity_summary` for the bed as an ongoing management unit.

Representative metadata keys:
- Identity and location
	- `bedName`
	- `facilityId`
	- `locationName`, `lat`, `lon`
- Geometry and physical properties
	- `lengthM`, `widthM`
	- `orientation`: e.g., `north‑south`, `east‑west`.
	- `slopePercent` (if known)
	- `soilType` (e.g., `loam`, `clay loam`)
	- `drainageClass`: e.g., `poor`, `moderate`, `well‑drained`.
- Infrastructure and management
	- `irrigationType`: e.g., `drip`, `sprinkler`, `flood`, `none`.
	- `trafficPattern`: e.g., `foot only`, `small machinery`, `no traffic`.
	- `tillageHistory`: short descriptor of recent tillage practices.
	- `coverCropHistory`: short descriptor of cover crop use.
- Crops and rotations
	- `currentCrops`: array of crop names.
	- `plannedCropsNextRotation`: array of crop names.
	- `rotationNotes`: free‑text description of rotation design.
- Inputs and biology connection
	- `lastCompostApplicationAt`
	- `lastCompostSourcePileId`
	- `lastBiologySampleFrameIds`: array of sample frame IDs.
	- `knownIssues`: array of descriptors, e.g., `"compaction"`, `"waterlogging"`, `"low diversity"`.

Representative body template:
- "Garden bed \"{bedName}\" is located in facility {facilityId} at {locationName} ({lat}, {lon}). Dimensions are approximately {lengthM} m by {widthM} m with orientation {orientation} and slope {slopePercent}%. Soil type is {soilType} with drainage class {drainageClass}. Infrastructure and management include irrigation type {irrigationType}, traffic pattern {trafficPattern}, tillage history {tillageHistory}, and cover crop history {coverCropHistory}. Current crops are {currentCrops}, with planned next rotation of {plannedCropsNextRotation}; rotation notes: {rotationNotes}. The last compost application was on {lastCompostApplicationAt} using compost pile {lastCompostSourcePileId}. Recent biology samples linked to this bed are {lastBiologySampleFrameIds}. Known issues for this bed: {knownIssues or \"no major issues recorded\"}."


### Plants

Entity: `entityType = plant`.

Scope: typically `entity_summary` for a plant or plant group (e.g., a specific crop block or variety in a bed); more granular event documents (pest outbreak, pruning, harvest events) can be added later as additional `event_detail` types.

Representative metadata keys:
- Identity and location
	- `plantId` (mirrors `entityId`)
	- `plantName`: short name, e.g., `"Tomato – Cherokee Purple"`.
	- `species`: scientific or common species name.
	- `variety`: variety/cultivar name.
	- `bedId`
	- `facilityId`
	- `locationName`, `lat`, `lon`
- Lifecycle and timing
	- `plantedAt`
	- `transplantedAt`
	- `expectedMaturityDate`
	- `actualFirstHarvestAt`
	- `lastHarvestAt`
	- `cropStage`: e.g., `seedling`, `vegetative`, `flowering`, `fruiting`, `senescing`.
- Population and spacing
	- `plantCount`
	- `rowSpacingCm`
	- `inRowSpacingCm`
- Health and performance
	- `vigorScore`
	- `diseasePressureNotes`
	- `pestPressureNotes`
	- `deficiencySymptomsNotes`
	- `yieldToDateKg`
	- `targetYieldKg`
	- `yieldNotes`
- Management links
	- `lastCompostApplicationAt`
	- `lastBiologySampleFrameIds`: array of biology frame IDs most relevant to this plant or block.
	- `irrigationScheduleNotes`
	- `pruningTrainingNotes`
	- `fertilityProgramNotes`

Representative body template:
- "Plant or crop unit \"{plantName}\" (species {species}, variety {variety}) is located in bed {bedId} at facility {facilityId} in {locationName} ({lat}, {lon}). It was planted on {plantedAt} and transplanted on {transplantedAt}, with expected maturity around {expectedMaturityDate}. First harvest occurred on {actualFirstHarvestAt}, with the most recent harvest on {lastHarvestAt}; current crop stage is {cropStage}. Population details: {plantCount} plants at {rowSpacingCm} cm row spacing and {inRowSpacingCm} cm in‑row spacing. Health and performance: vigor score {vigorScore}, disease pressure notes {diseasePressureNotes}, pest pressure notes {pestPressureNotes}, deficiency symptoms {deficiencySymptomsNotes}. Yield to date is {yieldToDateKg} kg versus a target of {targetYieldKg} kg; yield notes: {yieldNotes}. Management links include last compost application at {lastCompostApplicationAt}, related biology samples {lastBiologySampleFrameIds}, irrigation schedule notes {irrigationScheduleNotes}, pruning and training notes {pruningTrainingNotes}, and fertility program notes {fertilityProgramNotes}."


### Facilities

Entity: `entityType = facility`.

Scope: `entity_summary` for a physical site or major management unit (e.g., farm, ranch, greenhouse, garden site).

Representative metadata keys:
- Identity and location
	- `facilityName`
	- `facilityCode` (optional short code or ID)
	- `locationName`
	- `lat`, `lon`
	- `region` (e.g., county, state, or agro‑ecological zone)
- Scale and layout
	- `totalAreaHa`
	- `croppedAreaHa`
	- `pastureAreaHa`
	- `woodlandAreaHa`
	- `bedCount`
	- `compostAreaDescription`
	- `waterSourcesDescription`
- Climate and conditions
	- `climateZone`
	- `averageAnnualRainfallMm`
	- `averageAnnualTemperatureC`
	- `frostFreeDays`
- Management context
	- `primaryEnterprises`: array of strings (e.g., `"vegetables"`, `"orchard"`, `"cattle"`).
	- `certifications`: array of strings (e.g., `"organic"`, `"biodynamic"`).
	- `managementGoals`: short bullet‑style phrases.
	- `constraints`: short bullet‑style phrases (e.g., `"limited irrigation water"`).
- Links to other entities
	- `bedIds`: array of bed IDs at this facility.
	- `compostPileIds`: array of compost pile IDs located here.
	- `defaultWeatherStationId` (if any).

Representative body template:
- "Facility \"{facilityName}\" (code {facilityCode}) for user {userId} is located in {locationName} ({lat}, {lon}) in region {region}. The facility covers approximately {totalAreaHa} ha, with {croppedAreaHa} ha cropped, {pastureAreaHa} ha pasture, and {woodlandAreaHa} ha woodland. There are {bedCount} managed beds; compost area is described as {compostAreaDescription}, and water sources are {waterSourcesDescription}. Climate context includes zone {climateZone}, average annual rainfall {averageAnnualRainfallMm} mm, average annual temperature {averageAnnualTemperatureC} °C, and approximately {frostFreeDays} frost‑free days. Primary enterprises are {primaryEnterprises} with certifications {certifications}. Management goals include {managementGoals}, with key constraints {constraints}. This facility is linked to beds {bedIds}, compost piles {compostPileIds}, and default weather station {defaultWeatherStationId}."


### Application Events

Entity: `entityType = application_event`.

Scope: `event_detail` for field applications of compost, teas, extracts, or other biology‑related inputs.

Representative metadata keys:
- Identity and timing
	- `applicationId` (mirrors `entityId`)
	- `appliedAt`
	- `createdByUserRole`: e.g., `"farmer"`, `"tech"`, `"officer"`.
- Location and targets
	- `facilityId`
	- `bedIds`: array of beds receiving the application.
	- `areaTreatedHa`
	- `gpsPolygon` or simplified area representation (if tracked).
- Material and source
	- `materialType`: e.g., `"finished compost"`, `"compost extract"`, `"compost tea"`.
	- `sourcePileId`
	- `brewId` (if applicable)
	- `applicationMethod`: e.g., `banded`, `broadcast`, `drip`, `foliar`.
- Rate and volume
	- `ratePerHa`
	- `totalVolumeAppliedL`
	- `carrierVolumeL` (if a liquid carrier is used)
- Conditions at application
	- `weatherSummary`: short description (e.g., `"cool and overcast"`).
	- `soilMoistureAtApplication`: e.g., `dry | moderate | wet | saturated | unknown`.
	- `windConditions`: short text, or simple enum.
- Outcome and notes
	- `intendedOutcome`: short phrase (e.g., `"boost fungal biomass in veg beds"`).
	- `followupObservationsIds`: array of observation or sample IDs.
	- `notes`.

Representative body template:
- "Application event {applicationId} for user {userId} occurred on {appliedAt}, created by role {createdByUserRole}. Material type was {materialType} sourced from compost pile {sourcePileId} and brew {brewId}, applied by method {applicationMethod}. The application targeted beds {bedIds} at facility {facilityId}, treating approximately {areaTreatedHa} ha (area geometry {gpsPolygon}). Application rate was {ratePerHa} per hectare with total volume {totalVolumeAppliedL} L and carrier volume {carrierVolumeL} L. Conditions at application were described as {weatherSummary}, with soil moisture {soilMoistureAtApplication} and wind conditions {windConditions}. Intended outcome was {intendedOutcome}. Follow‑up observations or samples linked to this event are {followupObservationsIds}. Additional notes: {notes}."


### Design Notes

- The lists of metadata keys above are intentionally rich; any field may be omitted when data is not yet collected, without breaking the schema.
- New measurements or operational concepts can be added as new metadata keys under the same `entityType` and `scope` without changing existing keys or their meanings.
- All templates are deterministic transformations of underlying records; there is no reliance on the model to “infer” missing numbers.
- The same entity can be represented by multiple documents over time (e.g., historical snapshots); `validFrom`/`validTo` define which representation is current.

---

## Xylo Context Passing Roadmap

### Objective

Allow Xylo to answer questions about a user’s entire regenerative system (compost, biology, gardens, facilities, applications) by retrieving only the most relevant slices of their data per query, instead of passing entire pages or tables into the prompt.

### Phased Roadmap (Implementation‑Agnostic)

1) **Schema Finalization**
	 - Confirm the AI document schema defined above, including:
		 - Base document fields (`docId`, `userId`, `scope`, `entityType`, `entityId`, `title`, `body`, `metadata`, timestamps, `sourcePointers`).
		 - Entity‑specific metadata for compost piles, compost readings, biology frames, and garden beds.
	 - Map existing product features (samples, compost tracking, garden tracking) to `entityType` and `scope` values.
	 - Document any fields that are not yet available in the product but are desirable so they can be added later without changing the AI document schema.

2) **Indexing Pipeline Design**
	 - Define how changes in the primary data store (e.g., compost piles, readings, samples, beds) emit events for the indexing worker.
	 - For each entity type, specify deterministic transformations from raw records to:
		 - `metadata` JSON (including entity‑specific keys described above).
		 - `body` text using the templates in the schema section.
	 - Decide when to create or update documents (e.g., on insert/update/delete, on daily or seasonal roll‑ups).
	 - Decide where embeddings and documents are stored (vector index + metadata store), without tying this doc to a specific provider.

3) **Context‑Builder Service**
	 - Design an internal service with a clear interface, for example:
		 - Input: `{ userId, conversationId, message, optionalHints }`.
		 - Output: a bounded list of context items derived from `XyloAIDocument` (`title`, `type`, summarized `body`, `metadata`).
	 - Define intent and scope detection rules to narrow retrieval (e.g., compost‑focused vs. garden‑focused vs. whole‑system questions).
	 - Specify retrieval rules:
		 - Always filter by `userId`.
		 - Filter by `entityType` and/or `scope` based on intent when possible.
		 - Use vector search on `body` combined with metadata filters.
		 - Limit `topK` results and prefer summaries (system overview, entity summaries) before detailed events.

4) **Hierarchical Summaries and Snapshots**
	 - Define which documents act as higher‑level summaries:
		 - Per‑user system overview.
		 - Per‑entity summaries (compost piles, beds, facilities).
	 - Specify how and when these summaries are recomputed (e.g., when underlying readings or samples change materially, or on periodic jobs).
	 - Establish rules for when event‑level documents (e.g., individual compost readings or specific sample frames) are included in context versus only their summaries.

5) **Integration with Xylo Chat Flows**
	 - Update Xylo’s message handling to:
		 - Call the context‑builder service for each user message (or when context needs refresh).
		 - Inject the returned context items into the system/prompt in a consistent structured format.
	 - Ensure that user data is never hard‑coded into static prompts; it is always retrieved per query via the index.
	 - Define fallbacks for cases where no documents exist yet for a user or entity.

6) **Performance, Cost, and Privacy Controls**
	 - Set explicit limits on:
		 - Number of documents per query.
		 - Maximum total tokens reserved for context.
	 - Decide caching strategies for:
		 - Per‑user system overview documents.
		 - Frequently accessed entity summaries.
	 - Confirm privacy constraints:
		 - All documents are filtered by `userId`.
		 - Aggregate or anonymized views are handled separately from per‑user context.

7) **Testing and Iteration**
	 - Define test scenarios across compost, samples, and gardens (e.g., “Why did Bed 7 perform poorly last July?”, “Which pile is ready to use now?”, “How has biology changed in my veg beds over the last season?”).
	 - Verify that the context‑builder returns sensible, minimal, and sufficient documents for each scenario.
	 - Iterate on templates and metadata fields based on observed gaps, adding new keys rather than changing the meaning of existing ones.

This roadmap and schema are designed to be stable across provider changes and to support future expansion of measurements and feature areas without requiring a redesign of Xylo’s context‑passing approach.

---

This spec lets Xylo operate consistently across AI providers and keeps the biology cycle—and user‑specific context—easy, repeatable, and measurable for teams and farmers.