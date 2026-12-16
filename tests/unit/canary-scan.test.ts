// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtemp, mkdir, realpath, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import os from "node:os";
import { buildPatterns, scanFile, scanFolders, uniqueRoots } from "../canary/scan.mjs";

// A fixed test value, not a real canary run.
const CANARY = "canario-00ff00ff00ff00ff";
let dir: string;

beforeAll(async () => {
  // realpath: on Windows os.tmpdir() may use the short 8.3 name of the user folder.
  dir = await realpath(await mkdtemp(join(os.tmpdir(), "donote-scan-test-")));
});

afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

async function fileWith(name: string, content: Buffer) {
  const path = join(dir, name);
  await writeFile(path, content);
  return path;
}

describe("canary scanner", () => {
  const patterns = buildPatterns(CANARY);

  it("finds the canary in UTF-8", async () => {
    const path = await fileWith("a.txt", Buffer.from(`xx ${CANARY} yy`, "utf8"));
    expect(await scanFile(path, patterns)).toContain("utf-8");
  });

  it("finds the canary in UTF-16 LE (Windows strings)", async () => {
    const path = await fileWith("b.bin", Buffer.from(`--${CANARY}--`, "utf16le"));
    expect(await scanFile(path, patterns)).toContain("utf-16le");
  });

  it("finds the canary in UTF-16 BE", async () => {
    const le = Buffer.from(`--${CANARY}--`, "utf16le");
    const be = Buffer.from(le);
    be.swap16();
    const path = await fileWith("c.bin", be);
    expect(await scanFile(path, patterns)).toContain("utf-16be");
  });

  it.each([0, 1, 2])("finds the canary inside Base64 with %i bytes before it", async (pad) => {
    const raw = Buffer.concat([Buffer.alloc(pad, 0x41), Buffer.from(`${CANARY} resto`)]);
    const path = await fileWith(`d${pad}.txt`, Buffer.from(`data:${raw.toString("base64")}`));
    const found = await scanFile(path, patterns);
    expect(found.some((n) => n.startsWith("base64-"))).toBe(true);
  });

  it("finds a match that crosses the 8 MB chunk boundary", async () => {
    const big = Buffer.alloc(8 * 1024 * 1024 + 64, 0x2e);
    Buffer.from(CANARY).copy(big, 8 * 1024 * 1024 - 5);
    const path = await fileWith("big.bin", big);
    expect(await scanFile(path, patterns)).toContain("utf-8");
  });

  it("finds extra byte patterns (test image)", async () => {
    const image = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    const path = await fileWith("img.bin", Buffer.concat([Buffer.alloc(10), image]));
    const found = await scanFile(path, buildPatterns(CANARY, [{ name: "png", bytes: image }]));
    expect(found).toEqual(["png"]);
  });

  it("reports nothing for a clean folder and the file for a dirty one", async () => {
    const clean = join(dir, "clean");
    await mkdir(join(clean, "sub"), { recursive: true });
    await writeFile(join(clean, "sub", "x.txt"), "nada aqui canario-00ff00ff00ff00f");
    let result = await scanFolders([clean], patterns);
    expect(result.hits).toEqual([]);
    expect(result.files).toBe(1);

    await writeFile(join(clean, "sub", "leak.txt"), CANARY);
    result = await scanFolders([clean], patterns);
    expect(result.hits.map((h) => h.path)).toEqual([join(clean, "sub", "leak.txt")]);
  });

  it("scans each folder once, even when one is inside another or listed twice", async () => {
    const outer = join(dir, "outer");
    const inner = join(outer, "Temp");
    await mkdir(inner, { recursive: true });
    await writeFile(join(inner, "f.txt"), "x");
    const roots = await uniqueRoots([inner, outer, outer, join(dir, "missing")]);
    expect(roots).toHaveLength(1);
    const result = await scanFolders([inner, outer], patterns);
    expect(result.files).toBe(1);
  });

  it("skips excluded folders", async () => {
    const root = join(dir, "excl");
    await mkdir(join(root, "skip"), { recursive: true });
    await writeFile(join(root, "skip", "leak.txt"), CANARY);
    const result = await scanFolders([root], patterns, { exclude: [join(root, "skip")] });
    expect(result.hits).toEqual([]);
  });
});
