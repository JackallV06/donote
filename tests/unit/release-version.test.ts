// @vitest-environment node
import { describe, expect, it } from "vitest";
import { isValidVersion, setCargoVersion, setJsonVersion } from "../../scripts/release-version.mjs";

describe("release:version (docs/14-versoes.md, section 1)", () => {
  it("accepts SemVer with optional pre-release", () => {
    expect(isValidVersion("0.3.0")).toBe(true);
    expect(isValidVersion("1.0.0-rc.1")).toBe(true);
    expect(isValidVersion("0.3")).toBe(false);
    expect(isValidVersion("v0.3.0")).toBe(false);
    expect(isValidVersion("01.2.3")).toBe(false);
  });

  it("changes only the top-level version of a JSON file, keeping formatting", () => {
    const before =
      '{\n  "name": "donote",\n  "version": "0.1.0",\n  "deps": { "x": { "version": "9.9.9" } }\n}\n';
    const after = setJsonVersion(before, "0.2.0");
    expect(JSON.parse(after).version).toBe("0.2.0");
    expect(JSON.parse(after).deps.x.version).toBe("9.9.9");
    expect(after.endsWith("\n")).toBe(true);
  });

  it("changes only the [package] version in Cargo.toml", () => {
    const before = [
      "[package]",
      'name = "donote"',
      'version = "0.1.0"',
      "",
      "[dependencies]",
      'tauri = { version = "2" }',
      "",
      "[build-dependencies]",
      'version = "should-not-change"',
      "",
    ].join("\n");
    const after = setCargoVersion(before, "0.2.0");
    expect(after).toContain('[package]\nname = "donote"\nversion = "0.2.0"');
    expect(after).toContain('tauri = { version = "2" }');
    expect(after).toContain('version = "should-not-change"');
  });

  it("fails when Cargo.toml has no [package] version", () => {
    expect(() => setCargoVersion('[dependencies]\nx = "1"\n', "0.2.0")).toThrow();
  });
});
