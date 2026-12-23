#!/usr/bin/env bash
# Checks that the test Nextcloud is up, is the expected version and answers
# WebDAV. Used by CI after `docker compose ... up -d --wait`.
set -euo pipefail

BASE="${NEXTCLOUD_URL:-http://127.0.0.1:8080}"
USER_NAME="donote-test"
PASSWORD="${DONOTE_TEST_PASSWORD:?set DONOTE_TEST_PASSWORD}"
EXPECTED="35.0.4"

status="$(curl -fsS "$BASE/status.php")"
echo "status.php: $status"
version="$(printf '%s' "$status" | sed -n 's/.*"versionstring":"\([^"]*\)".*/\1/p')"
if [ "$version" != "$EXPECTED" ]; then
  echo "Expected Nextcloud $EXPECTED, got '$version'" >&2
  exit 1
fi

# WebDAV: create the test folder, list it, remove it.
dav="$BASE/remote.php/dav/files/$USER_NAME"
curl -fsS -u "$USER_NAME:$PASSWORD" -X MKCOL "$dav/DoNote-testes" -o /dev/null
code="$(curl -sS -u "$USER_NAME:$PASSWORD" -X PROPFIND -H 'Depth: 1' \
  -o /dev/null -w '%{http_code}' "$dav/DoNote-testes")"
if [ "$code" != "207" ]; then
  echo "PROPFIND answered $code, expected 207" >&2
  exit 1
fi
curl -fsS -u "$USER_NAME:$PASSWORD" -X DELETE "$dav/DoNote-testes" -o /dev/null

echo "OK: Nextcloud $version with WebDAV working."
