# Photo-Based Compost Material Identification

**TL;DR:** Add a vision-powered material identification feature that lets users snap/upload a photo of compost materials. The system uses Claude 3.7 Sonnet (best vision accuracy) to identify all visible materials, their categories (Greens/Hi-Nitrogen/Woody), and C:N ratios — then offers to add them directly to the recipe. The feature integrates into Xylo chat as a first-class capability (compost photo → auto-identify), plus quick-access buttons on the Recipe Wizard and PileRecipeForm. Photos persist to Supabase Storage for training data value. Token costs are pre-deducted and reconciled using the existing billing flow.

## Steps

### Backend — Material Identification Service

1. Create `deepsoilbackendv4/src/services/materialIdentificationService.ts`:
   - Export `identifyCompostMaterials(imageBase64: string, mimeType: string, userId: string)` function
   - Construct a structured prompt referencing the known `MATERIAL_LIBRARY` (25+ materials with C:N ratios), asking the AI to: identify all visible materials, assign a category (`Hi-Nitrogen` / `Greens` / `Woody`), estimate a C:N ratio, give a confidence score (0-1), and suggest an amount
   - Call `dispatchLlmRequest()` from `llmService.ts` with image content blocks (following pattern at `aiAnalysisService.ts L250-L270`)
   - Use `anthropic_claude-3-7-sonnet` as the model (best accuracy for visual identification, 14 tokens/image — user explicitly wants "best tool for the job")
   - Parse JSON response with regex extraction + Zod validation (matching pattern in `aiAnalysisService.ts L464-L485`)
   - Return typed `IdentifiedMaterial[]` with fields: `materialName`, `materialCategory`, `cnRatio`, `confidence`, `suggestedAmount`, `description`

2. Define Zod schema for AI response validation:
   - `IdentifiedMaterialSchema` — validates each material entry
   - `MaterialIdentificationResponseSchema` — wraps array + overall image assessment (clarity, identifiable, notes)
   - Handle edge cases: "no materials found," low confidence, unidentifiable photos

### Backend — API Route

3. Create `POST /api/compost/identify-material` in a new file `deepsoilbackendv4/src/routes/compostMaterialRoutes.ts`:
   - Middleware: `authenticateToken`, `authorizeLlmRequest`, `upload.single('image')` (reuse multer config from `xylo.ts L82-L89`)
   - Convert `req.file.buffer` to base64
   - Call `identifyCompostMaterials()` service
   - Token deduction happens inside `dispatchLlmRequest()` via `checkAndDeductTokens()` → reconciliation flow (no extra billing code needed)
   - **Persist image**: Upload to Supabase Storage bucket `compost-materials` using the existing storage client, then insert into `media_assets` table with `entity_type: 'material_identification'`
   - Return `{ materials: IdentifiedMaterial[], imageUrl: string, transactionId: string }`

4. Register route in `deepsoilbackendv4/src/routes/index.ts` (or wherever routes are mounted) at `/api/compost/identify-material`

### Backend — Supabase Storage Bucket

5. Uncomment and configure the storage bucket in `supabase/config.toml`:
   - Bucket name: `compost-materials`
   - `public = false` (signed URLs only)
   - `file_size_limit = "10MiB"` (match multer limit)
   - `allowed_mime_types = ["image/png", "image/jpeg", "image/webp"]`

6. Create a Supabase migration for RLS policies on the `compost-materials` bucket — users can only read their own uploads

### Backend — Xylo MCP Tool Integration

7. Add new MCP tool `identifyCompostMaterial` to the tool definitions in `llmService.ts L113-L118`:
   - Tool description: "Identify compost materials from an attached image. Returns material names, categories, and C:N ratios."
   - Input schema: `{ imageProvided: boolean }` (the image is already in the message content blocks)
   - When Xylo is in compost pile context (`mcpContext.type === 'compostPile'`) and an image is attached, the system prompt should instruct Xylo it can identify compost materials from photos
   - Tool execution handler: calls `identifyCompostMaterials()` with the image from the message content

8. Update the system prompt builder in `contextService.ts L420-L475` to include guidance: when a user sends an image in compost context, Xylo should proactively identify materials, report their C:N ratios, and suggest adding them to the pile's recipe

### Frontend — Photo Identifier Component

9. Create `frontendv4/src/components/features/compost/PhotoMaterialIdentifier.tsx`:
   - Uses `react-dropzone` (already a dependency) for drag-and-drop
   - Also includes `<input accept="image/*" capture="environment">` for mobile camera
   - States: `idle` → `uploading` → `analyzing` → `results` (with loading spinner during AI analysis)
   - Results display: Card per identified material showing name, category badge, C:N ratio, confidence bar, suggested amount
   - "Add to Recipe" button per material (or "Add All" button)
   - Callback prop `onMaterialsIdentified(materials: IdentifiedMaterial[])` for parent integration
   - Error state handling: "Could not identify materials" with retry button

### Frontend — API Client

10. Add `identifyMaterialFromPhoto(imageFile: File)` function to `frontendv4/src/lib/api/compost.ts`:
    - Build `FormData` with `image` field (matching multer field name)
    - `POST` to `constructApiUrl('compost/identify-material')`
    - Return typed `MaterialIdentificationResponse`

### Frontend — Recipe Wizard Integration

11. In `wizard/page.tsx` Step 3 ("Build Your Recipe"):
    - Add a "Identify from Photo" button alongside "Add Ingredient" and "Browse Library"
    - Opens `PhotoMaterialIdentifier` in a Dialog
    - On identification, append each selected material to the `ingredients` field array via `append()`
    - Show toast: "X materials identified and added to your recipe"

### Frontend — PileRecipeForm Integration

12. In `PileRecipeForm.tsx`:
    - Add same "Identify from Photo" button in the ingredient actions row
    - Same Dialog + PhotoMaterialIdentifier pattern
    - Same append-to-form-fields flow

### Frontend — Xylo Enhancement (Under the Hood)

13. No frontend changes needed for Xylo — image upload already works via `XyloChatFooter.tsx`. The backend MCP tool + system prompt changes (steps 7-8) handle everything. When a user sends a photo in compost context, Xylo will automatically identify materials and respond with structured results + the option to add them to the recipe via the existing `logTurn` tool or a new recipe-update tool.

## Verification

- **Unit test**: Test `materialIdentificationService.ts` with a mock image → verify Zod schema validation and response shape
- **Integration test**: POST a real image to `/api/compost/identify-material` → verify token deduction, storage persistence, and valid response
- **Frontend manual test**: Open wizard → click "Identify from Photo" → upload image → verify materials appear → click "Add All" → verify ingredients populate in form → submit recipe → confirm save
- **Xylo test**: Navigate to Xylo with compost pile context → upload photo of compost materials → verify Xylo identifies and describes materials with C:N ratios
- **Token test**: Verify 14 tokens deducted per identification call (Claude 3.7 Sonnet image price)
- **Storage test**: After identification, verify image persisted in `compost-materials` bucket and linked in `media_assets` table

## Decisions

- **Model: Claude 3.7 Sonnet** — chosen for accuracy over GPT-4o Mini; user explicitly wants "best tool for the job" and users pay tokens covering the cost (14 tokens/image with 45% margin)
- **Storage: Persist to Supabase** — user wants training data accumulation and future reference value
- **Multi-material**: AI returns all visible materials from a single photo with individual confidence scores
- **Xylo integration: System prompt + MCP tool** — no separate "mode"; Xylo auto-detects compost photo context and proactively identifies materials (consistent with existing context-adaptive architecture)
- **No new dependencies** — react-dropzone, multer, sharp, Anthropic SDK, Supabase storage all already installed
