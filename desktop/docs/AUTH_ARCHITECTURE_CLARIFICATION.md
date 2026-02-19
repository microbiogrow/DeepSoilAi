# Desktop vs Cloud Authentication Architecture

**Date:** February 18, 2026

---

## The Confusion

**Question:** "Do users need to be signed into the cloud AND the desktop at the same time?"

**Short Answer:** No, but your accounts need to match.

---

## How It Works

### Two Types of Auth

1. **API Key (Scoped/Anonymous)**
   - Used for: Basic API access, storage operations
   - Who has it: Everyone (embedded in the app)
   - What it accesses: Public/shared resources
   - Problem: Can't identify which user's data to return

2. **JWT (User-Specific)**
   - Used for: User-specific data, sync operations
   - Who has it: Logged-in users only
   - What it accesses: Only YOUR samples, YOUR farms, YOUR data
   - Problem: Must match the account that owns the data

---

## The Issue You're Experiencing

**Scenario:**
1. You create samples in Desktop while logged in as **User A** (or offline)
2. Samples get stored locally with `user_id: <User A's ID>`
3. You log into Desktop as **User B**
4. Desktop sends JWT for **User B** to cloud
5. Cloud looks for User B's samples (but the samples belong to User A)
6. Result: ❌ Sync fails or returns empty data

**Why It Fails:**
- Cloud backend filters data by the JWT's user ID
- If you log in as a different user, you can't see the previous user's samples
- This is by design (security/privacy), but confusing during development

---

## Solutions

### Option 1: Always Use the Same Account (Recommended for Now)
- Pick one email/account for testing
- Always log into Desktop with that account
- Always log into cloud admin panel with that account
- All samples will be associated with this one user

### Option 2: Multi-User Account Linking (Future Feature)
- Allow Desktop to "adopt" existing local samples when you log in
- Prompt: "Found 11 local samples. Link them to your account?"
- This is what enterprise apps do (Dropbox, OneDrive, etc.)

### Option 3: Lab Mode (Multi-Farm Architecture)
- Desktop acts as a lab workstation
- Can process samples from multiple users/farms
- Requires lab account with elevated permissions
- This is the "GroPro" feature you're planning

---

## Current Behavior

**What Desktop Does Now:**
1. Login → Gets JWT with `user_id: <your-uuid>`
2. Migrate old samples: Changes `user_id: 'user-123'` → `user_id: <your-uuid>`
3. Sync: Sends JWT, cloud returns only YOUR samples

**What Breaks This:**
- Logging in as User A, creating samples
- Logging out and logging in as User B
- User B's JWT won't match User A's samples
- Cloud correctly refuses to return User A's data to User B

---

## Making Sync More Stable

### Short-Term Fixes (Today)

1. **Fix the `since` parameter** ✅ (just did this)
   - Backend now requires `since` on every request
   - Desktop now always sends it

2. **Better error messages**
   - Show clear message when account mismatch detected
   - Tell user which account owns the local data

3. **Account consistency check**
   - When logging in, Desktop checks if local samples belong to a different user
   - Warn: "You have samples from user@example.com, but you're logging in as other@example.com"

4. **JWT vs API Key clarity**
   - Sync operations MUST use JWT (user-specific)
   - Storage uploads can use API key (anonymous/shared)

### Medium-Term Improvements (This Week)

1. **Fix cloud JWT validation**
   - Cloud team needs to configure Supabase JWT validation properly
   - Remove the fallback once JWT works

2. **Account transfer flow**
   - "You have 11 local samples. Would you like to:
     - [Link to current account]
     - [Keep as local-only]
     - [Delete and start fresh]"

3. **Offline-first architecture**
   - Desktop works fully offline
   - Sync is optional enhancement, not requirement
   - Local data is primary, cloud is backup/collaboration

### Long-Term (Multi-Farm Lab Mode)

1. **Lab operator accounts**
   - Special JWT claims: `role: "lab_operator"`
   - Can see samples from multiple farms
   - Desktop doesn't migrate samples, just displays what cloud returns

2. **Farm switcher**
   - Desktop UI shows dropdown: "Currently viewing: Farm A"
   - Switch between farms without logging out
   - Each farm's data stays separate

---

## Debugging Current Issue

**Your Error:** `422 — INVALID_REQUEST: since query param is required (ISO8601) (auth: api-key)`

**Cause:** Backend changed to require `since` parameter on all requests (even with cursor)

**Fix:** Updated Desktop to always send `since` ✅

**Test:**
1. Relaunch Desktop
2. Log in with same account as before
3. Click Sync
4. Should now work without 422 error

---

## Key Takeaways

1. **Account Consistency:** Use the same login for Desktop and cloud admin panel
2. **JWT Identifies User:** Your JWT tells cloud "return MY data only"
3. **Sync Requires Auth:** Can't sync without being logged in (by design)
4. **API Key is Anonymous:** Can't be used for user-specific operations

---

## Questions to Answer

1. **Is Desktop meant to be single-user or multi-user?**
   - Single-user: One person, one account, syncs their own data
   - Multi-user: Lab workstation, multiple people/farms, needs special permissions

2. **Should local samples always belong to the logged-in user?**
   - Yes: Simple, but breaks if you switch accounts
   - No: Complex, but supports lab workflow

3. **Should Desktop work offline-first or cloud-first?**
   - Offline-first: Local is primary, sync is backup (current behavior)
   - Cloud-first: Cloud is source of truth, Desktop is viewer (requires always-online)

---

**Recommendation:** Stick with single-user, offline-first for now. Once cloud JWT is fixed and sync is stable, then add multi-user lab features.
