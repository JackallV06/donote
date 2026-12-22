#!/usr/bin/env bash
# Story 0.1-07, revised by D67 (docs/09): the DoNote works in a network that
# inspects HTTPS with an authority installed in the system. Runs only in CI (job "rust", Linux and Windows), because it installs
# a test authority in the system's trusted store.
#
# 1. Starts mitmproxy as the computer's proxy.
# 2. Installs its authority in the system store, like a company does.
# 3. Control: a system tool (curl) trusts the proxy and gets an answer.
#    If this fails, the test proves nothing, so it stops here.
# 4. The DoNote's core, through the same proxy, must get the answer too
#    (src-tauri/src/net/inspection_test.rs).
# 5. The DoNote's request must have reached the proxy.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
port=8080
proxy="http://127.0.0.1:$port"
log="$RUNNER_TEMP/donote-proxy.log"
: > "$log"
export DONOTE_PROXY_LOG="$log"

mitmdump --listen-host 127.0.0.1 --listen-port "$port" \
  --set connection_strategy=lazy -q -s "$here/answer.py" &
mitm=$!
trap 'kill "$mitm" 2>/dev/null || true' EXIT

ca="$HOME/.mitmproxy/mitmproxy-ca-cert.pem"
for _ in $(seq 1 60); do
  [ -s "$ca" ] && break
  sleep 1
done
[ -s "$ca" ] || { echo "mitmproxy did not create its authority"; exit 1; }

echo "== Authority of the proxy in the system store"
if [ "${RUNNER_OS:-}" = "Windows" ]; then
  certutil -addstore -f Root "$HOME/.mitmproxy/mitmproxy-ca-cert.cer"
  curl_bin="/c/Windows/System32/curl.exe" # Schannel: the Windows store
  curl_extra=(--ssl-no-revoke)            # the test authority has no revocation list
else
  sudo cp "$ca" /usr/local/share/ca-certificates/donote-test-proxy.crt
  sudo update-ca-certificates
  curl_bin=curl
  curl_extra=()
fi

echo "== Control: the system trusts the proxy"
"$curl_bin" "${curl_extra[@]}" --fail --silent --show-error --max-time 20 \
  --proxy "$proxy" https://nextcloud.donote.test/control | grep -q '"productname"'
echo "ok"

echo "== The DoNote trusts it too"
HTTPS_PROXY="$proxy" cargo test --manifest-path src-tauri/Cargo.toml --locked \
  --lib inspection -- --ignored

echo "== Requests that reached the proxy"
cat "$log"
if ! grep -q ' nextcloud.donote.test/status.php$' "$log"; then
  echo "The DoNote's request did not go through the inspecting proxy"
  exit 1
fi
echo "the DoNote's request went through"
