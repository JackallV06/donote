import { defineConfig, devices } from "@playwright/test";

// Editor proof (story 0.1-09): the same page in the engines of both
// systems. Chromium is the engine of WebView2 (Windows); WebKit is the
// engine of WKWebView (macOS).
export default defineConfig({
  testDir: "tests/editor",
  testMatch: "*.spec.ts",
  reporter: [["list"]],
  use: { baseURL: "http://localhost:1430" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: {
    command: "pnpm exec vite --config tests/editor/vite.config.ts",
    url: "http://localhost:1430/proof.html",
    reuseExistingServer: false,
  },
});
