import { defineConfig } from "vite";

// Serves the editor proof page (story 0.1-09) to Playwright. Test only:
// this page never goes into the app.
export default defineConfig({
  root: "tests/editor",
  clearScreen: false,
  server: { port: 1430, strictPort: true },
});
