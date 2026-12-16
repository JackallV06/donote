#!/usr/bin/env node
// Builds the canary version of the app (story 0.1-02): release profile, no
// installer, with the `canary` Cargo feature and VITE_DONOTE_CANARY=1.
// Output: src-tauri/target/release/donote(.exe)

import { spawnSync } from "node:child_process";

const result = spawnSync("pnpm", ["tauri", "build", "--no-bundle", "--features", "canary"], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: { ...process.env, VITE_DONOTE_CANARY: "1" },
});
process.exit(result.status ?? 1);
