import { describe, expect, it } from "vitest";
import mainSource from "../main.tsx?raw";
import tauriConfig from "../../src-tauri/tauri.conf.json";

describe("Object.prototype freeze", () => {
  it("runs first in the app's own pages", () => {
    const firstImport = mainSource.split("\n").find((line) => line.startsWith("import "));
    expect(firstImport).toBe('import "./app/freezePrototype";');
  });

  it("is not injected by Tauri into the login window", () => {
    expect(tauriConfig.app.security.freezePrototype).toBe(false);
  });
});
