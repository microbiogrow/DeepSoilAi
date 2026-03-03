# Plan: Integrate Web Search into Xylo + Xylo Settings Page

## Context & Decisions

- Web search already technically works inside Xylo — `WEB_SEARCH_TOOL_DEFINITION` is unconditionally passed to the LLM on every request — but there is no user-facing toggle and no per-user preference stored anywhere.
- **Web search default**: OFF — Xylo is private-data-first; users opt in explicitly.
- **Toggle scope**: Dual — Xylo Settings page saves the persistent default; the footer pill overrides per session without auto-persisting.
- **/web-search nav link**: Removed from the sidebar. The route itself stays (no 404s), just de-listed.
- **Xylo Settings page**: Architected now for future LLM model pickers (chat, utility, web browser, embedding), MCPs, and agentic utilities — DB schema and UI sections scaffolded today with "Coming Soon" where not yet implemented.

---

## Step 1 — Database: `user_xylo_settings` table

Create a Supabase migration in `supabase/migrations/` (and mirror in `deepsoilbackendv4/migrations/`) adding a new table:

```sql
create table if not exists public.user_xylo_settings (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  web_search_enabled  boolean not null default false,
  chat_model          text,       -- null = system default
  utility_model       text,
  web_browser_model   text,
  embedding_model     text,
  updated_at          timestamptz not null default now()
);

alter table public.user_xylo_settings enable row level security;

create policy "Users can read own xylo settings"
  on public.user_xylo_settings for select
  using (auth.uid() = user_id);

create policy "Users can upsert own xylo settings"
  on public.user_xylo_settings for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
```

Schema accounts for future LLM model choices per agentic role without requiring a second migration.

---

## Step 2 — Backend: Xylo Settings API routes

**File**: `deepsoilbackendv4/src/routes/xyloSettings.ts` (new file)

Routes:
- `GET /api/xylo/settings` — fetch current user's row; upsert defaults on first call
- `PUT /api/xylo/settings` — accept partial body, update only provided fields, return full updated row

Register in the main Express entry point (`deepsoilbackendv4/src/index.ts` or `app.ts`):
```ts
import xyloSettingsRouter from './routes/xyloSettings';
app.use('/api/xylo', xyloSettingsRouter);
```

---

## Step 3 — Backend: Conditional web search tool in Xylo route

**File**: `deepsoilbackendv4/src/routes/xylo.ts` (~L650 tools array)

Currently `WEB_SEARCH_TOOL_DEFINITION` is always pushed. Change to:
- Accept `webSearchEnabled: boolean` in the request body for both `POST /api/xylo` and `POST /api/xylo/stream`
- Only include `WEB_SEARCH_TOOL_DEFINITION` in the tools array when `webSearchEnabled === true`
- `KNOWLEDGE_SEARCH_TOOL_DEFINITION` remains unconditional (Xylo always has access to user's KB)

```ts
// Before (unconditional)
const tools = [WEB_SEARCH_TOOL_DEFINITION, KNOWLEDGE_SEARCH_TOOL_DEFINITION, ...mcpTools];

// After (conditional)
const tools = [
  ...(webSearchEnabled ? [WEB_SEARCH_TOOL_DEFINITION] : []),
  KNOWLEDGE_SEARCH_TOOL_DEFINITION,
  ...mcpTools,
];
```

---

## Step 4 — Frontend: `XyloSettingsContext`

**File**: `frontendv4/src/contexts/XyloSettingsContext.tsx` (new file)

- On mount: `GET /api/xylo/settings` → populate state
- Exports: `xyloSettings`, `updateXyloSettings(patch)` (calls `PUT /api/xylo/settings` + optimistic local update)
- Wrap the Xylo page in this provider inside `frontendv4/src/app/xylo/page.tsx`

```tsx
interface XyloSettings {
  web_search_enabled: boolean;
  chat_model: string | null;
  utility_model: string | null;
  web_browser_model: string | null;
  embedding_model: string | null;
}
```

---

## Step 5 — Frontend: Web search toggle in `XyloChatFooter.tsx`

**File**: `frontendv4/src/components/features/xylo/XyloChatFooter.tsx`

Changes:
- Add props: `webSearchEnabled: boolean`, `onWebSearchToggle: (val: boolean) => void`
- Render a toggle pill next to the existing context toggle
  - Globe icon + "Web Search" label
  - Styled consistently with the existing `userWantsContext` context pill
- Session state initialized from `xyloSettings.web_search_enabled`; session-override does NOT auto-call `updateXyloSettings` (saving is done only via the Settings page or an explicit in-footer "Save as default" affordance — TBD)
- Tooltip: "When ON, Xylo can search the web for current information. When OFF, Xylo only uses your data and company knowledge."

---

## Step 6 — Frontend: Wire `webSearchEnabled` through `XyloChatInterface.tsx`

**File**: `frontendv4/src/components/features/xylo/XyloChatInterface.tsx`

Changes:
- Add `webSearchEnabled` state, initialized from `useXyloSettings().xyloSettings.web_search_enabled`
- Handler `handleWebSearchToggle(val)` updates local state only (session override)
- Pass `webSearchEnabled` into the `sendMessage()` / `sendMessageStream()` calls in `frontendv4/src/lib/api/xyloApi.ts` as a request body field
- Pass `webSearchEnabled` + `onWebSearchToggle` down to `XyloChatFooter`
- Existing `WebSearchIndicator` component already handles status display — no changes needed

**File**: `frontendv4/src/lib/api/xyloApi.ts`

Add `webSearchEnabled: boolean` to the `SendMessageOptions` / request body of `sendMessage()` and `sendMessageStream()`.

---

## Step 7 — Frontend: New `/settings/xylo` page

**File**: `frontendv4/src/app/settings/xylo/page.tsx` (new file)

Layout — card sections, same visual language as `frontendv4/src/app/settings/page.tsx`:

### Section: Xylo AI — Web Search
- Toggle switch: "Enable Web Search" + description
- Calls `updateXyloSettings({ web_search_enabled })` on change
- Note: "This sets your default. You can also toggle it per session in the chat."

### Section: AI Models (scaffolded, Coming Soon)
Four model-picker cards (disabled, badged "Coming Soon"):
- **Chat Model** — the LLM used for Xylo conversations (currently from global LLMProviderSelector)
- **Utility Model** — smaller/faster model for agentic sub-tasks
- **Web Browser Model** — model paired with the web search tool
- **Embedding Model** — model used when indexing your documents into the Knowledge Base

### Section: MCPs (scaffolded, Coming Soon)
- Placeholder card: "Connect external tools and data sources to Xylo via Model Context Protocol"

### Section: Agentic Utilities (scaffolded, Coming Soon)
- Placeholder card: "Configure Xylo's autonomous agent behaviors, task runners, and scheduled workflows"

---

## Step 8 — Frontend: Link Xylo Settings from main Settings page

**File**: `frontendv4/src/app/settings/page.tsx`

- Add a "Xylo AI" card/section with a brief description and a `Link` → `/settings/xylo`
- If a settings layout/tab strip (`frontendv4/src/app/settings/layout.tsx`) doesn't exist yet, consider creating one so Settings, Xylo Settings, and Labs share a consistent sub-nav
- Also check `frontendv4/src/components/layouts/SidebarNav.tsx` to see if "Settings" sub-items are rendered there and add "Xylo" as a child item

---

## Step 9 — Frontend: Remove Web Search from sidebar nav

**File**: `frontendv4/src/components/layouts/SidebarNav.tsx`

- Remove the Web Search entry from `mainNavItems`
- The `/web-search` route remains intact (no redirect needed) — it's simply de-listed from navigation
- Before removing: confirm no other sidebar item, shortcut, or deep link references `/web-search` (search codebase for `web-search`)

---

## Verification Checklist

- [ ] Toggle OFF → send Xylo message → backend receives `webSearchEnabled: false` → `WEB_SEARCH_TOOL_DEFINITION` absent from tools sent to LLM → `WebSearchIndicator` stays idle
- [ ] Toggle ON → ask a current-events question → web search tool is invoked → `WebSearchIndicator` cycles `searching → processing → completed`
- [ ] Persistent preference: set via Settings page → refresh → Xylo footer initializes with saved state
- [ ] Per-session override: flip footer toggle without going to Settings → session uses override → after refresh reverts to saved default
- [ ] Main Settings page has "Xylo AI" card linking to `/settings/xylo`
- [ ] `/settings/xylo` renders all four sections, Coming Soon badges on model pickers/MCPs/agentic
- [ ] Sidebar: Web Search nav item gone
- [ ] `/web-search` URL still loads (no 404)
- [ ] No regression on Knowledge Base tool (always-on, unaffected by this change)

---

## Future Work (accounted for in schema/UI but not implemented now)

- **Chat Model selector** — per-user override of the global LLMProviderSelector, scoped to Xylo chat
- **Utility Model selector** — for agentic sub-tasks (summarization, routing, classification)
- **Web Browser Model selector** — paired with the web search tool instance
- **Embedding Model selector** — affects Knowledge Base ingestion and RAG retrieval quality
- **MCP Connections** — UI to authorize and configure external MCP servers the user wants Xylo to access
- **Agentic Utilities** — scheduled tasks, memory controls, autonomous workflows
- Consider moving `LLMProviderSelector` from main Settings into Xylo Settings once the per-role model pickers are live
