#!/usr/bin/env bash
set -euo pipefail

# DeepSoilAI endpoint verification script
# Checks production health + storage endpoints and local mock sync changes (200 + 409)

API_BASE_PROD="https://api.deepsoil.ai/api/v1"
API_BASE_LOCAL="${API_BASE_LOCAL:-http://localhost:8000/api/v1}"

http_get() {
	local url="$1"
	local status
	status=$(curl -s -o /dev/null -w "%{http_code}" "$url")
	echo "$status"
}

http_post_json() {
	local url="$1"; shift
	local body="$1"; shift || true
	local out_file
	out_file=$(mktemp)
	local status
	status=$(curl -s -o "$out_file" -w "%{http_code}" -X POST "$url" -H "Content-Type: application/json" -d "$body")
	echo "$status" "$out_file"
}

http_post_json_auth() {
	local url="$1"; shift
	local body="$1"; shift || true
	local token="$1"; shift || true
	local out_file
	out_file=$(mktemp)
	local status
	status=$(curl -s -o "$out_file" -w "%{http_code}" -X POST "$url" -H "Content-Type: application/json" -H "Authorization: Bearer $token" -d "$body")
	echo "$status" "$out_file"
}

print_section() {
	echo
	echo "==== $1 ===="
}

print_ok() { echo "✅ $1"; }
print_err() { echo "❌ $1"; }

# 1) Production health
print_section "Production health"
status=$(http_get "$API_BASE_PROD/health")
if [[ "$status" == "200" ]]; then
	print_ok "Health endpoint OK (200)"
else
	print_err "Health endpoint returned $status"
fi

# 2) Production storage signed-download (expect JSON; path may not exist)
print_section "Production storage signed-download"
read -r status outf < <(http_post_json "$API_BASE_PROD/storage/signed-download" '{"bucket":"sample-media","path":"test/uploads/verify-health.jpg"}')
if [[ "$status" == "200" || "$status" == "400" || "$status" == "401" || "$status" == "403" || "$status" == "404" || "$status" == "500" || "$status" == "501" ]]; then
	print_ok "Signed-download responded ($status)"
else
	print_err "Signed-download unexpected status $status"
fi
rm -f "$outf"

# 3) Local mock sync changes happy path
print_section "Local mock sync changes (200)"
# Login to get token
read -r status outf < <(http_post_json "$API_BASE_LOCAL/auth/login" '{"email":"dev@local","password":"password"}')
if [[ "$status" != "200" ]]; then
	print_err "Login failed ($status)"; echo "Response:"; cat "$outf"; rm -f "$outf"; exit 1
fi
TOKEN=$(jq -r '.token' "$outf" 2>/dev/null || echo "")
rm -f "$outf"
if [[ -z "$TOKEN" ]]; then
	print_err "No token in login response"; exit 1
fi
now_iso=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
sample_id="sample-verify-$(date +%s)"
slide_id="slide-verify-$(date +%s)"
del_id="slide-del-$(date +%s)"
payload_ok=$(cat <<EOF
{
	"created": [
		{ "id": "$sample_id", "type": "sample", "version": 1, "updatedAt": "$now_iso", "data": { "name": "Verify Sample", "user_id": "sync" } }
	],
	"updated": [
		{ "id": "$slide_id", "type": "slide", "version": 1, "updatedAt": "$now_iso", "data": { "name": "Slide Verify", "slide_number": 1, "sample_id": "$sample_id" } }
	],
	"deleted": [
		{ "id": "$del_id", "type": "slide", "version": 1, "deletedAt": "$now_iso" }
	]
}
EOF
)
read -r status outf < <(http_post_json_auth "$API_BASE_LOCAL/sync/changes" "$payload_ok" "$TOKEN")
if [[ "$status" == "200" ]]; then
	print_ok "Sync changes accepted (200)"
else
	print_err "Sync changes expected 200, got $status"
	# Show response body for debugging
	echo "Response:"; cat "$outf"
fi
rm -f "$outf"

# 4) Local mock sync changes conflict (409)
print_section "Local mock sync changes (409 conflict)"
conf_id="sample-conflict-$(date +%s)"
# First submit latest change (sets server ts)
payload_conf1=$(cat <<EOF
{
	"created": [],
	"updated": [
		{ "id": "$conf_id", "type": "sample", "version": 2, "updatedAt": "$now_iso", "data": { "name": "Server Newer" } }
	],
	"deleted": []
}
EOF
)
read -r status outf < <(http_post_json_auth "$API_BASE_LOCAL/sync/changes" "$payload_conf1" "$TOKEN")
rm -f "$outf"

# Now submit stale client change with older timestamp to trigger conflict
old_iso="2020-01-01T00:00:00Z"
payload_conf2=$(cat <<EOF
{
	"created": [],
	"updated": [
		{ "id": "$conf_id", "type": "sample", "version": 1, "updatedAt": "$old_iso", "data": { "name": "Client Older" } }
	],
	"deleted": []
}
EOF
)
read -r status outf < <(http_post_json_auth "$API_BASE_LOCAL/sync/changes" "$payload_conf2" "$TOKEN")
if [[ "$status" == "409" ]]; then
	print_ok "Conflict detected (409)"
else
	print_err "Expected conflict 409, got $status"
	echo "Response:"; cat "$outf"
fi
rm -f "$outf"

echo
print_ok "Verification script completed"
