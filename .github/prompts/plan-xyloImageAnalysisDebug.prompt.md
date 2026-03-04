# Plan: Debug & Fix Xylo Image Analysis

## Root Cause Analysis

The primary failure path for OpenAI (GPT-4o):

1. User attaches an image → frontend routes through non-streaming `sendMessageToApi()` (correct)
2. FormData is built with `image` field → multer on the backend receives `req.file` (correct)
3. Image is base64-encoded into an Anthropic-style `LlmContentBlock` → OpenAI adapter converts it to `data:` URL format (correct)
4. **FAILURE POINT**: `KNOWLEDGE_SEARCH_TOOL_DEFINITION` (and optionally `WEB_SEARCH_TOOL_DEFINITION`) is always included in the tools array. GPT-4o frequently responds to image+tool requests with `finish_reason: 'tool_calls'` instead of a text answer — it tries to look up KB context before answering. The OpenAI non-streaming adapter has **no tool-use loop** (unlike the Anthropic adapter), so the tool-call response is returned as-is with no text content.
5. The outer `catch` in `xyloChatHandler` swallows the failure into a soft `200` with `"The AI service is busy right now"`. Frontend sees 200, no error modal fires, the reply field is empty or undefined → nothing appears in chat.

Secondary issues:
- `max_tokens` is capped at **256** for free-plan image calls — not enough for a meaningful vision response
- `selectedImage` is never cleared after a successful send — the same image re-sends on subsequent messages
- multer `fileFilter` rejections are unformatted `Error` objects, not JSON 400s

---

## Step 1 — Backend Diagnostics: Structured Image Request Logging

**File**: `deepsoilbackendv4/src/routes/xylo.ts`

Add a `[Xylo:Image]` structured log block immediately after multer runs, inside `xyloChatHandler`. Emit:
- `hasImage`, `imageMimetype`, `imageSizeBytes`, `requestIsMultipart`
- `webSearchEnabled`, `planTier`, `derivedMaxTokens`
- `toolNames` (array of tool definition names being passed to LLM)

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

Add a second log just before `callLlm(...)`:

```ts
logger.info('[Xylo:LLM] pre-call payload', {
  llmProvider: providerId,
  modelId: resolvedModel,
  messageCount: messagesForLlm.length,
  userContentBlockTypes: (userMessageContent as any[]).map((b) => b.type),
});
```

Add a third log after `callLlm(...)` returns, before constructing the response:

```ts
logger.info('[Xylo:LLM] raw response shape', {
  stopReason: llmResponse.stop_reason ?? llmResponse.choices?.[0]?.finish_reason ?? 'unknown',
  contentBlockCount: Array.isArray(llmResponse.content)
    ? llmResponse.content.length
    : llmResponse.choices?.length ?? 0,
  firstBlockType: Array.isArray(llmResponse.content)
    ? llmResponse.content[0]?.type
    : llmResponse.choices?.[0]?.message?.role ?? 'unknown',
  inputTokens: llmResponse.usage?.input_tokens ?? llmResponse.usage?.prompt_tokens ?? null,
  outputTokens: llmResponse.usage?.output_tokens ?? llmResponse.usage?.completion_tokens ?? null,
});
```

Change the outer `catch` block from `logger.warn` to `logger.error` and include `err.stack`:

```ts
// Before
logger.warn('[Xylo] error in chat handler', { message: err.message });

// After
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

Around the non-streaming `sendMessageToApi(...)` call, add:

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

// After awaiting the response
console.debug('[Xylo:Frontend] Non-stream response received', {
  replyPreview: response?.reply?.slice(0, 120) ?? null,
  sessionId: response?.session_id,
  responseType: typeof response,
  keys: response ? Object.keys(response) : [],
});
```

In the catch block:
```ts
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

The Anthropic adapter already has a tool-use loop. Replicate the pattern for the OpenAI non-streaming path.

Current (broken) OpenAI non-streaming path (pseudo):
```ts
const response = await openai.chat.completions.create({ messages, tools, ... });
return extractTextContent(response); // returns empty if finish_reason === 'tool_calls'
```

New pattern:
```ts
let messages = [...initialMessages];
const MAX_TOOL_ITERATIONS = 3;
let iteration = 0;

while (iteration < MAX_TOOL_ITERATIONS) {
  const response = await openai.chat.completions.create({ messages, tools, tool_choice: 'auto', ... });
  const choice = response.choices[0];

  if (choice.finish_reason === 'stop' || !choice.message.tool_calls?.length) {
    // Done — return text content
    return choice.message.content ?? '';
  }

  // Tool call requested — execute each tool
  const toolCallResults = await Promise.all(
    choice.message.tool_calls.map(async (tc) => {
      const toolResult = await executeTool(tc.function.name, JSON.parse(tc.function.arguments), context);
      return {
        role: 'tool' as const,
        tool_call_id: tc.id,
        content: JSON.stringify(toolResult),
      };
    })
  );

  // Append assistant message + tool results and loop
  messages = [
    ...messages,
    choice.message,              // assistant turn with tool_calls
    ...toolCallResults,          // tool result turns
  ];
  iteration++;
}

// Max iterations reached — ask for a plain text summary
const summaryResponse = await openai.chat.completions.create({
  messages: [...messages, { role: 'user', content: 'Please provide your final answer as text.' }],
  // No tools on final pass
  ...
});
return summaryResponse.choices[0].message.content ?? '';
```

The existing `executeTool` helper (or equivalent) already handles `knowledge_search` and `web_search` calls; the Anthropic loop calls it — use the same function here.

---

## Step 4 — Defensive Fix: System Prompt Addendum for Image + OpenAI

**File**: `deepsoilbackendv4/src/routes/xylo.ts`

When `imageFile` is present and the provider resolves to an OpenAI model, append to the system prompt:

```ts
if (imageFile && resolvedProvider === 'openai') {
  systemPrompt += '\n\nYou have been given an image to analyze. Provide a direct, detailed response about the image contents. Only invoke tools if the user explicitly asks you to search for or look up additional information beyond what is visible in the image.';
}
```

This reduces the probability of GPT-4o choosing a tool call before answering image content, acting as a belt-and-suspenders alongside the tool loop fix.

---

## Step 5 — Fix: Clear Selected Image After Successful Send

**File**: `frontendv4/src/components/features/xylo/XyloChatInterface.tsx`

After a successful `sendMessageToApi(...)` call where the reply is appended to messages, clear the image state:

```ts
// After successfully handling response
setSelectedImage(null);
setImagePreviewUrl(null);
```

Currently the image is only cleared if the user manually clicks the X in the footer — it re-sends on every subsequent message until cleared, consuming tokens and potentially confusing the LLM.

---

## Step 6 — Fix: Bump Free-plan Image `max_tokens`

**File**: `deepsoilbackendv4/src/routes/xylo.ts`

The current image token caps:

```ts
// Current (too low)
const IMAGE_MAX_TOKENS = {
  free: 256,        // ← barely 2 sentences
  beginner: 512,
  pro: 1024,
  enterprise: 2048,
};
```

Bump free and beginner tiers:

```ts
// Updated
const IMAGE_MAX_TOKENS = {
  free: 1024,       // minimum viable image analysis response
  beginner: 1536,
  pro: 2048,
  enterprise: 4096,
};
```

---

## Step 7 — Fix: Multer Error → Clean JSON 400

**File**: `deepsoilbackendv4/src/routes/xylo.ts`

Add a multer error handler between the `upload.single('image')` middleware and `xyloChatHandler`:

```ts
const handleMulterError = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
) => {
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

// Route registration
router.post(
  '/',
  authenticateToken,
  authorizeLlmRequest,
  upload.single('image'),
  handleMulterError,   // ← inserted here
  xyloChatHandler
);
```

---

## Verification Checklist

- [ ] Attach an image + text in Xylo → server logs emit `[Xylo:Image]` block with `hasImage: true`
- [ ] Server logs emit `[Xylo:LLM] raw response shape` with `stopReason` visible
- [ ] Before fix: `stopReason: 'tool_calls'` confirms the suspected root cause
- [ ] After fix (Step 3): `stopReason: 'stop'` and a non-empty reply appear in the response
- [ ] Frontend console shows `[Xylo:Frontend] Non-stream response received` with `replyPreview` populated
- [ ] Reply appears in the chat message thread
- [ ] After send, the image indicator in the footer clears (not re-sent on next message)
- [ ] Upload a file > 10 MB → receive a clean `400 { error: 'Image file too large.' }` response
- [ ] Upload a non-image (e.g. PDF) → receive a clean `400 { error: 'Only image files are accepted.' }`
- [ ] Free-plan user receives a meaningful multi-sentence image analysis (not truncated)
- [ ] Knowledge Base tool still works on text-only messages (no regression)
- [ ] Web search toggle still works on text-only messages (no regression)

---

## Future Work

- Remove diagnostic `console.debug` logs from frontend once root cause is confirmed (or gate behind `process.env.NEXT_PUBLIC_DEBUG_XYLO === 'true'`)
- Add a proper image thumbnail preview in `XyloChatFooter` (the blob URL `imagePreviewUrl` is already available, just not rendered as `<img>`)
- Store `processedImageUrlForTurn` in DB so images persist across chat history reloads (currently `undefined` and never saved)
- Ollama: surface a user-facing warning when an image is attached and the selected model doesn't support vision, rather than silently substituting `[Image content omitted]`
- Streaming + image: evaluate whether OpenAI streaming with vision is feasible; currently `sendMessageStream` type excludes `image` explicitly
