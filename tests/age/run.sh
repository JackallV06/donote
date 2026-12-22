#!/usr/bin/env bash
# Story 0.1-08 (docs/09): the DoNote's files open with the official age tool
# and the other way round (src-tauri/src/vault/interop_test.rs). Runs in CI
# (job "rust", Linux and Windows). Downloads age from its GitHub release and
# checks the file against the hash written here before using it.
set -euo pipefail

version="v1.4.0"
if [ "${RUNNER_OS:-}" = "Windows" ]; then
  archive="age-$version-windows-amd64.zip"
  sha256="127128b0b996b289f83515cf623665c720260cbfbb3546fbf5954e5f50b7b45f"
else
  archive="age-$version-linux-amd64.tar.gz"
  sha256="63d2f666efd5456eff86c956449ecb322f2b6eb6c5a5af4714ebb318650867cd"
fi

work="$RUNNER_TEMP/age"
rm -rf "$work" && mkdir -p "$work"
curl --fail --silent --show-error --location --max-time 120 \
  -o "$work/$archive" "https://github.com/FiloSottile/age/releases/download/$version/$archive"
echo "$sha256  $work/$archive" | sha256sum --check

if [ "${RUNNER_OS:-}" = "Windows" ]; then
  (cd "$work" && 7z x -y "$archive" > /dev/null)
else
  tar -xzf "$work/$archive" -C "$work"
fi
"$work/age/age" --version

DONOTE_AGE_DIR="$work/age" cargo test --manifest-path src-tauri/Cargo.toml --locked \
  --lib interop -- --ignored
