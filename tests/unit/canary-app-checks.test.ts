// @vitest-environment node
import { describe, expect, it } from "vitest";
import { appDataFolders, isAppFile } from "../canary/app-checks.mjs";

describe("canary app checks", () => {
  it("recognizes files inside the app folders on both systems", () => {
    expect(isAppFile("C:\\Users\\x\\AppData\\Local\\com.donote.desktop\\EBWebView\\Cookies")).toBe(
      true,
    );
    expect(isAppFile("/Users/x/Library/WebKit/com.donote.desktop/WebsiteData/x")).toBe(true);
    expect(
      isAppFile("/Users/x/Library/Saved Application State/com.donote.desktop.savedState/data.data"),
    ).toBe(true);
    expect(isAppFile("C:\\Users\\x\\AppData\\Local\\com.donote.desktop.old\\a")).toBe(false);
    expect(isAppFile("C:\\Users\\x\\AppData\\Local\\Microsoft\\Edge\\a")).toBe(false);
  });

  it("lists data folders named after the app identifier", () => {
    const folders = appDataFolders();
    expect(folders.length).toBeGreaterThan(0);
    for (const f of folders) expect(f).toMatch(/com\.donote\.desktop/);
  });
});
