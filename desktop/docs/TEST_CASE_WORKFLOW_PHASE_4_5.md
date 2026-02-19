# Test Case Workflow (Phase 4/5)

Date: 2026-02-03

## Objective
Exercise login → outbox writes → flush → monitor successes/conflicts and server events. Validate dashboard updates and error handling.

## Prereqs
- Mock API running (dev): `PORT=8000` or configured port.
- Desktop app running (renderer) and accessible.
- Vite env: `VITE_API_BASE_URL` points to mock/prod.

## Steps
1. Login (dev token)
```bash
curl -sS -X POST http://localhost:8000/api/v1/auth/login \
 -H "Content-Type: application/json" \
 -d '{"email":"test@example.com","password":"pass"}' | jq .
```
- Copy `token`, set in-app via Login page.

2. Enqueue writes in app
- Create a slide and frame or add media via UI.
- Confirm new items appear in Outbox (SyncTest → Outbox Pending).

3. Flush Outbox
- Click "Flush Outbox" in SyncTest or Monitoring.
- Expected: items move to `sent` or surface conflicts.

4. Observe Monitoring
- Open Monitoring page.
- Verify counters update: attempts, successes, conflicts.
- Check sparkline trend increases on success.
- Server events table shows 200/409 with counts.

5. Simulate 401/403
- Clear token (sign-out). Enqueue write, flush.
- Expected: auth banner on SyncTest/Monitoring; Outbox errors with `AUTH_REQUIRED`.

6. Conflict scenario
- Post a change with older `updatedAt` than server log.
- Expected: 409 response; conflict listed in UI.

## Optional: Server events
```bash
curl -sS "http://localhost:8000/api/v1/monitor/events?limit=20" | jq .
```
- Confirms structured event feed for dashboard.

## Pass Criteria
- Successes and conflicts reflected in UI and server events within ~5s.
- 401/403 paths show banners and do not drop writes silently.
- Outbox retries/cancel actions operate correctly.
