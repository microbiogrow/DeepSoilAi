# Plan: Xylo Image Analysis — Debug, Fix & KB Embedding

## Architecture Decision

Two consecutive flows — Flow B never blocks Flow A.

**Flow A — Ephemeral Vision Analysis (always runs)**
Image bytes → multipart POST → multer → base64 vision block → GPT-4o inline → text reply. Image never persisted. Charged as chat tokens only.

**Flow B — Persistent KB Embedding (opt-in, background)**
Only runs when user enables "Save to Knowledge Base" footer toggle (hidden until image is attached). Fires after Flow A returns: image → GPT-4o-mini captioning → embedding vector → user's pgvector KB with `{ source: 'xylo_chat_image', filename, timestamp }`. Charged separately. Toast confirms save.

Flow B is opt-in because: (a) not every image belongs in the KB, (b) lower-tier users shouldn't get surprise embedding charges, (c) soil sample photos and lab reports are the target use case — one-off question images are not.

---

## Root Cause Analysis

The primary failure path for OpenAI (GPT-4o):

1. User attaches image → frontend correctly routes to non-streaming `sendMessageToApi()` ✓
2. FormData built with `image` field → multer receives `req.file` ✓
3. Image base64-encoded into `LlmContentBlock` → OpenAI adapter converts to `data:` URL format ✓
4. **FAILURE POINT**: `KNOWLEDGE_SEARCH_TOOL_DEFINITION` (and optionally `WEB_SEARCH_TOOL_DEFINITION`) is always in the tools array. GPT-4o responds to image + tools with `finish_reason: 'tool_calls'` instead of text — it tries to KB-search before answering. The OpenAI non-streaming adapter has **no tool-use loop** (unlike the Anthropic adapter), so the tool-call response is returned as-is with no text content.
5. The outer `catch` in `xyloChatHandler` swallows the failure into a soft `200` with `"The AI service is busy right now"`. Frontend sees 200, no error modal fires, nothing appears in chat.

Secondary bugs:
- `max_tokens` capped at `256` for free-plan image calls — not enough for a meaningful vision response
- `selectedImage` never cleared after successful send — same image re-sends on every subsequent message
- multer `fileFilter` rejections are raw `Error` objects, not JSON `400`s

---

## Step 1 — Backend Diagnostics: Structured Image Request Logging

**File**: `deepsoilbackendv4/src/routes/xylo.ts`

Add three structured log blocks inside `xyloChatHandler`:

**After multer runs** — `[Xylo:Image]`:
```ts
logger.info('[Xylo:Image] inbound request context', {
  hasImage: !!imageFile,
  imageMimetype: imageFile?.mimetype ?? null,
  imageSizeBytes: imageFile?.size ?? null,
  requestIsMultipart: req.is('multipart/form-data'),
  webSearchEnabled,
  planTier: userSubscriptionTier,
  derivedMaxTokens: maxTokens,
  toolNames: tools.map((t: any) => t.name ?? t.function?.name ?? 'unknown'),
});
```

**Just before `callLlm(...)`** — `[Xylo:LLM pre-call]`:
```ts
logger.info('[Xylo:LLM] pre-call payload', {
  llmProvider: providerId,
  modelId: resolvedModel,
  messageCount: messagesForLlm.length,
  userContentBlockTypes: (userMessageContent as any[]).map((b) => b.type),
});
```

**Just after `callLlm(...)` returns** — `[Xylo:LLM response]`:
```ts
logger.info('[Xylo:LLM] raw response shape', {
  stopReason: llmResponse.stop_reason ?? llmResponse.choices?.[0]?.finish_reason ?? 'unknown',
  contentBlockCount: Array.isArray(llmResponse.content)
    ? llmResponse.content.length
    : llmResponse.choices?.length ?? 0,
  firstBlockType: Array.isArray(llmResponse.content)
    ? llmResponse.content[0]?.type
    : llmResponse.choices?.[0]?.message?.tool_calls ? 'tool_calls' : 'text',
  inputTokens: llmResponse.usage?.input_tokens ?? llmResponse.usage?.prompt_tokens ?? null,
  outputTokens: llmResponse.usage?.output_tokens ?? llmResponse.usage?.completion_tokens ?? null,
});
```

**Outer `catch` block** — upgrade from `logger.warn` to `logger.error` with full stack:
```ts
logger.error('[Xylo:ImageError] chat handler failure', {
  message: err.message,
  stack: err.stack,
  hasImage: !!req.file,
  provider: req.body?.llm_provider ?? 'unknown',
});
```

---

## Step 2 — Frontend Diagnostics: Console Logging in Image Send Path

**File**: `frontendv4/src/components/features/xylo/XyloChatInterface.tsx`

Wrap the non-streaming `sendMessageToApi(...)` call:
```ts
// Before the call
if (selectedImage) {
  console.debug('[Xylo:Frontend] Sending image request', {
    imageFileName: selectedImage.name,
    imageSizeMB: (selectedImage.size / 1024 / 1024).toFixed(2),
    messageLength: sanitizedMessage.length,
    webSearchEnabled,
    provider: safeProviderId,
  });
}

// After response
console.debug('[Xylo:Frontend] Non-stream response received', {
  replyPreview: response?.reply?.slice(0, 120) ?? null,
  sessionId: response?.session_id,
  responseType: typeof response,
  keys: response ? Object.keys(response) : [],
});

// In catch
console.error('[Xylo:Frontend] Image send error', {
  message: (error as any)?.message,
  status: (error as any)?.status,
  responseBody: (error as any)?.body ?? null,
});
```

**File**: `frontendv4/src/lib/api/xyloApi.ts`

In the multipart branch of `sendMessage()`:
```ts
// Before fetchWithAuth
const formDataKeys: string[] = [];
formData.forEach((_val, key) => formDataKeys.push(key));
console.debug('[Xylo:API] FormData keys being sent:', formDataKeys);

// After response
console.debug('[Xylo:API] Raw response', { status: rawResponse.status, ok: rawResponse.ok });
```

---

## Step 3 — Root-cause Fix: Tool-use Loop for OpenAI Non-streaming

**File**: `deepsoilbackendv4/src/services/llmService.ts`

The Anthropic adapter already has a tool-use loop. Replicate the pattern for the OpenAI non-streaming path:

```ts
let currentMessages = [...initialMessages];
const MAX_TOOL_ITERATIONS = 3;
let iteration = 0;

while (iteration < MAX_TOOL_ITERATIONS) {
  const response = await openai.chat.completions.create({
    messages: currentMessages,
    tools,
    tool_choice: 'auto',
    ...otherParams,
  });
  const choice = response.choices[0];

  if (choice.finish_reason === 'stop' || !choice.message.tool_calls?.length) {
    // Done — text content ready
    return choice.message.content ?? '';
  }

  // Execute each requested tool call
  const toolResults = await Promise.all(
    choice.message.tool_calls.map(async (tc) => {
      const result = await executeTool(tc.function.name, JSON.parse(tc.function.arguments), context);
      return {
        role: 'tool' as const,
        tool_call_id: tc.id,
        content: JSON.stringify(result),
      };
    })
  );

  // Append assistant turn + tool results and continue
  currentMessages = [...currentMessages, choice.message, ...toolResults];
  iteration++;
}

// Max iterations reached — force a plain-text final answer
const fallback = await openai.chat.completions.create({
  messages: [...currentMessages, { role: 'user', content: 'Please provide your final answer as plain text.' }],
  // No tools on final pass
  ...otherParams,
});
return fallback.choices[0].message.content ?? '';
```

`executeTool()` is the same helper already used by the Anthropic loop — no duplication.

---

## Step 4 — Defensive Fix: System Prompt Addendum for Image + OpenAI

**File**: `deepsoilbackendv4/src/routes/xylo.ts`

When `imageFile` is present and provider resolves to OpenAI, append to the system prompt:

```ts
if (imageFile && resolvedProvider === 'openai') {
  systemPrompt +=
    '\n\nYou have been given an image to analyze. Provide a direct, detailed response about the image contents. Only invoke tools if the user explicitly asks you to search for or look up additional information beyond what is visible in the image.';
}
```

Belt-and-suspenders alongside Step 3 — lowers the probability of an initial tool-call detour consuming the response budget.

---

## Step 5 — Fix: Clear Selected Image After Successful Send

**File**: `frontendv4/src/components/features/xylo/XyloChatInterface.tsx`

After the non-streaming `sendMessageToApi()` call successfully returns and the reply is appended to messages:

```ts
setSelectedImage(null);
setImagePreviewUrl(null);
```

Currently these are only cleared when the user manually clicks the X. Without this fix, the same image re-fires on every subsequent message until the user manually removes it.

---

## Step 6 — Fix: Bump Free-plan Image `max_tokens`

**File**: `deepsoilbackendv4/src/routes/xylo.ts`

| Plan | Before | After |
| --- | --- | --- |
| free | 256 | 1024 |
| beginner | 512 | 1536 |
| pro | 1024 | 2048 |
| enterprise | 2048 | 4096 |

256 tokens is enough for one sentence at most. 1024 is the floor for a useful vision analysis response.

---

## Step 7 — Fix: Multer Errors → Clean JSON 400

**File**: `deepsoilbackendv4/src/routes/xylo.ts`

Add a 4-argument Express error handler between `upload.single('image')` and `xyloChatHandler`:

```ts
const handleMulterError = (err: any, req: Request, res: Response, next: NextFunction) => {
  if (err) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'Image file too large. Maximum size is 10 MB.' });
    }
    if (err.message?.includes('Not an image')) {
      return res.status(400).json({ error: 'Only image files are accepted.' });
    }
    return res.status(400).json({ error: err.message ?? 'File upload error.' });
  }
  next();
};

router.post(
  '/',
  authenticateToken,
  authorizeLlmRequest,
  upload.single('image'),
  handleMulterError,  // ← inserted here
  xyloChatHandler
);
```

---

## Step 8 — Frontend: "Save to Knowledge Base" Opt-in Toggle

**File**: `frontendv4/src/components/features/xylo/XyloChatFooter.tsx`

Add props: `saveImageToKB: boolean`, `onSaveImageToKBToggle: (val: boolean) => void`, `hasImageSelected: boolean`.

Render an emerald pill toggle **only when `hasImageSelected === true`** — invisible otherwise. Tooltip: "Save this image to your Knowledge Base so Xylo can reference it in future conversations."

```tsx
{hasImageSelected && (
  <button
    type="button"
    onClick={() => onSaveImageToKBToggle(!saveImageToKB)}
    title="Save this image to your Knowledge Base so Xylo can reference it in future conversations."
    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
      saveImageToKB
        ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400'
        : 'bg-white/5 border-white/10 text-white/40 hover:text-white/60'
    }`}
  >
    💾 Save to Knowledge Base
  </button>
)}
```

**File**: `frontendv4/src/components/features/xylo/XyloChatInterface.tsx`

Add `saveImageToKB` state (default `false`). After successful Flow A send:
- If `saveImageToKB && selectedImage` → fire `embedImageToKB(selectedImage)` non-blocking (`.catch()` guarded)
- Show toast on success: `"Image saved to Knowledge Base."`
- Reset `saveImageToKB` to `false` alongside `setSelectedImage(null)`

---

## Step 9 — Backend: `POST /api/knowledge/embed-image` Endpoint

**New file**: `deepsoilbackendv4/src/routes/knowledgeImageEmbed.ts`

Logic:
1. Accept `multipart/form-data` with `image` field (reuse existing multer config)
2. GPT-4o-mini vision call, max 512 tokens: `"Describe this image in full detail for use as a searchable knowledge base entry. Include all visible data, labels, numbers, and observations."`
3. Take the caption string → call the existing KB embedding service (same function used elsewhere in the KB routes)
4. Upsert into the user's KB vector table with metadata: `{ source: 'xylo_chat_image', filename: req.file.originalname, timestamp: new Date().toISOString() }`
5. Return `{ success: true, caption, kb_entry_id }`

Register in `deepsoilbackendv4/src/server.ts` under `/api/knowledge`.

**File**: `frontendv4/src/lib/api/xyloApi.ts`

Add:
```ts
export async function embedImageToKB(image: File): Promise<void> {
  const formData = new FormData();
  formData.append('image', image);
  formData.append('source', 'xylo_chat');
  const res = await fetchWithAuth('/api/knowledge/embed-image', { method: 'POST', body: formData });
  if (!res.ok) throw new Error(`Image KB embed failed: ${res.status}`);
}
```

---

## Step 10 — Frontend: Image Thumbnail Preview in Footer

**File**: `frontendv4/src/components/features/xylo/XyloChatFooter.tsx`

The `imagePreviewUrl` blob URL is already passed in as a prop but currently only renders text. Replace with an actual thumbnail:

```tsx
{imagePreviewUrl && (
  <div className="flex items-center gap-2 px-3 pb-1">
    <img
      src={imagePreviewUrl}
      alt="Attached image preview"
      className="w-10 h-10 object-cover rounded-md border border-white/10"
    />
    <span className="text-xs text-white/50 truncate max-w-[160px]">{selectedImageName}</span>
    <button onClick={onClearImage} className="text-white/30 hover:text-white/60 ml-auto">
      <X className="w-3.5 h-3.5" />
    </button>
  </div>
)}
```

---

## Verification Checklist

- [ ] Attach image + text → server logs emit `[Xylo:Image]` block with `hasImage: true`
- [ ] Server logs emit `[Xylo:LLM response]` with `stopReason` visible
- [ ] Before Step 3 fix: `stopReason: 'tool_calls'` — root cause confirmed
- [ ] After Step 3 fix: `stopReason: 'stop'`, frontend console shows `replyPreview` populated, reply appears in chat
- [ ] Second message after image send: footer image indicator is gone, no image in new request
- [ ] Free-plan user receives multi-sentence image analysis (not truncated)
- [ ] Upload file > 10 MB → `400 { error: 'Image file too large. Maximum size is 10 MB.' }`
- [ ] Upload non-image (PDF) → `400 { error: 'Only image files are accepted.' }`
- [ ] Footer shows thumbnail preview when image is attached
- [ ] "Save to KB" pill only visible when image is attached; disappears after send
- [ ] Enable "Save to KB" → send image → toast fires → KB entry queryable in next Xylo session
- [ ] Text-only messages: no regression on KB search or web search toggle

---

## Future Work

- Gate all frontend `console.debug` image logs behind `NEXT_PUBLIC_DEBUG_XYLO=true` env flag rather than always-on
- Store `processedImageUrlForTurn` in conversation history DB so images persist across chat history reloads (currently always `undefined`, never saved)
- Ollama: surface a user-facing warning when an image is attached and the selected model doesn't support vision (currently silently substitutes `[Image content omitted]`)
- Evaluate OpenAI streaming + image: `sendMessageStream` currently excludes `image` at the type level — assess feasibility
- Billing page: surface KB embedding charges as a separate line item from chat tokens
