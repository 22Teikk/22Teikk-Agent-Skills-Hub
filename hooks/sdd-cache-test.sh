#!/bin/bash
set -euo pipefail
command -v jq >/dev/null || { echo 'sdd-cache-test: jq required' >&2; exit 1; }
HOOKS=$(cd "$(dirname "$0")" && pwd)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
export CLAUDE_PROJECT_DIR="$TMP/project" PATH="$TMP:$PATH" CURL_LOG="$TMP/curl.log"
cat > "$TMP/curl" <<'STUB'
#!/bin/bash
set -eu
[[ "$1" == -q && " $* " == *" --proto =https --max-redirs 0 "* ]]
[[ " $* " != *' -L '* ]]
printf '%s\n' "$*" >> "$CURL_LOG"
[[ "$STATUS" != error ]] || exit 7
if [[ " $* " == *' -w '* ]]; then
  printf '%s' "$STATUS"
else
  printf 'HTTP/2 %s\r\nETag: test-tag\r\n\r\n' "$STATUS"
fi
STUB
chmod +x "$TMP/curl"
input() { jq -nc --arg url "$1" '{tool_input:{url:$url},tool_response:{url:$url,result:"offline fixture body"}}'; }
run() {
  local result=0
  input "$3" | STATUS="$2" bash "$HOOKS/sdd-cache-$1.sh" 2> "$TMP/stderr" || result=$?
  [[ "$result" == "$4" ]]
}
url=https://docs.example.com/reference
run post 200 http://docs.example.com/reference 0
run post 200 https://docs.internal/reference 0
[[ ! -e "$CURL_LOG" ]]
cache="$CLAUDE_PROJECT_DIR/.teikk/cache/sdd"
for status in 302 error; do
  run post "$status" "$url" 0
  [[ -z "$(find "$cache" -name '*.json' -print)" ]]
done
run post 200 "$url" 0
jq -e '.etag == "test-tag" and .content == "offline fixture body"' "$cache"/*.json >/dev/null
run pre 304 "$url" 2
[[ "$(<"$TMP/stderr")" == *'offline fixture body'* ]]
[[ "$(<"$CURL_LOG")" == *'If-None-Match: test-tag'* ]]
for status in 200 302 error; do
  run pre "$status" "$url" 0
  [[ "$(<"$TMP/stderr")" != *'offline fixture body'* ]]
done
echo 'sdd-cache-test: offline origin and bypass cases passed'
