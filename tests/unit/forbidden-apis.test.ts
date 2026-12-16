// @vitest-environment node
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

// Proves the Z2 lint rule really fires on webview code (src/**).
async function lintSnippet(code: string) {
  const eslint = new ESLint({ cwd: process.cwd() });
  const [result] = await eslint.lintText(code, { filePath: "src/forbidden-probe.ts" });
  return (result?.messages ?? []).map((m) => m.ruleId);
}

describe("lint rule for Z2 and rule 2", () => {
  it.each([
    "localStorage.setItem('a', 'b');",
    "window.localStorage.getItem('a');",
    "sessionStorage.clear();",
    "indexedDB.open('db');",
    "caches.open('c');",
    "document.cookie = 'a=b';",
    "navigator.serviceWorker.register('/sw.js');",
    "navigator.storage.persist();",
    "fetch('https://example.org');",
    "new WebSocket('wss://example.org');",
    "new Worker('/w.js');",
  ])("rejects %s", async (code) => {
    const rules = await lintSnippet(`export {};\n${code}\n`);
    expect(
      rules.some((r) => r === "no-restricted-globals" || r === "no-restricted-properties"),
    ).toBe(true);
  });

  it("accepts ordinary code", async () => {
    const rules = await lintSnippet("export const x: number = 1;\n");
    expect(rules).toEqual([]);
  });
});
