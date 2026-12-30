import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import process from "node:process";

const host = process.env.TAURI_DEV_HOST;

// Vite for Tauri: fixed port, no screen clearing, src-tauri not watched.
export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: "ws", host, port: 1421 } : undefined,
    watch: { ignored: ["**/src-tauri/**"] },
  },
  build: {
    // No source maps in the shipped app: nothing that helps rebuild the UI state.
    sourcemap: false,
    // Every font stays a file: the CSP refuses `data:` (tests/config.rs).
    assetsInlineLimit: 0,
    target: ["es2022", "chrome120", "safari17"],
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}", "tests/unit/**/*.test.{ts,tsx}"],
  },
});
