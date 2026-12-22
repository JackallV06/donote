// Disk scanner of the canary test (docs/04-armazenamento-e-seguranca.md, "Teste do canário").
// Looks for the canary in every file under the given folders, in UTF-8,
// UTF-16 (both byte orders) and Base64, and for extra byte patterns (for
// example the unique bytes of a test image, from v0.5 on).
//
// Known limit: text stored compressed (gzip, Brotli) is not found. Recorded in
// docs/04 as a limit of the test.

import { open, lstat, readdir, realpath } from "node:fs/promises";
import { join, sep } from "node:path";
import os from "node:os";

const CHUNK = 8 * 1024 * 1024;

/** @param {string} text */
function utf16be(text) {
  const le = Buffer.from(text, "utf16le");
  const be = Buffer.alloc(le.length);
  for (let i = 0; i < le.length; i += 2) {
    be[i] = le[i + 1] ?? 0;
    be[i + 1] = le[i] ?? 0;
  }
  return be;
}

/**
 * Base64 of the canary as it would appear inside a longer Base64 string:
 * for each of the 3 alignments, the characters that do not depend on the
 * neighbouring bytes.
 * @param {string} text
 */
function base64Variants(text) {
  const bytes = Buffer.from(text, "utf8");
  /** @type {Buffer[]} */
  const out = [];
  for (let pad = 0; pad < 3; pad++) {
    const padded = Buffer.concat([Buffer.alloc(pad), bytes]);
    const b64 = padded.toString("base64");
    // Base64 character k holds bits [6k, 6k+6). Keep only the characters whose
    // bits all come from the canary: not from the bytes before it (padding)
    // nor from the unknown bytes after it.
    const start = Math.ceil((pad * 4) / 3);
    const end = Math.floor((padded.length * 4) / 3);
    const core = b64.slice(start, end);
    if (core.length >= 12) out.push(Buffer.from(core, "latin1"));
  }
  return out;
}

/**
 * @param {string} canary
 * @param {{ name: string, bytes: Buffer }[]} [extra]
 * @returns {{ name: string, bytes: Buffer }[]}
 */
export function buildPatterns(canary, extra = []) {
  return [
    { name: "utf-8", bytes: Buffer.from(canary, "utf8") },
    { name: "utf-16le", bytes: Buffer.from(canary, "utf16le") },
    { name: "utf-16be", bytes: utf16be(canary) },
    ...base64Variants(canary).map((bytes, i) => ({ name: `base64-${i}`, bytes })),
    ...extra,
  ];
}

/**
 * Searches one file in chunks, with an overlap so a match across two chunks
 * is not missed.
 * @param {string} path
 * @param {{ name: string, bytes: Buffer }[]} patterns
 * @returns {Promise<string[]>} names of the patterns found
 */
export async function scanFile(path, patterns) {
  const longest = Math.max(...patterns.map((p) => p.bytes.length));
  const found = new Set();
  const handle = await open(path, "r");
  try {
    const buffer = Buffer.alloc(CHUNK + longest);
    let carry = 0;
    let position = 0;
    for (;;) {
      const { bytesRead } = await handle.read(buffer, carry, CHUNK, position);
      if (bytesRead === 0) break;
      position += bytesRead;
      const view = buffer.subarray(0, carry + bytesRead);
      for (const p of patterns) {
        if (!found.has(p.name) && view.indexOf(p.bytes) !== -1) found.add(p.name);
      }
      if (found.size === patterns.length) break;
      carry = Math.min(longest - 1, view.length);
      view.copy(buffer, 0, view.length - carry);
    }
  } finally {
    await handle.close();
  }
  return [...found];
}

/**
 * Resolves short names and links (Windows reports TEMP as C:\Users\RUNNER~1\…)
 * and drops folders that are inside another folder of the list (%TEMP% is
 * inside %LOCALAPPDATA%), so nothing is scanned twice.
 * @param {string[]} roots
 */
export async function uniqueRoots(roots) {
  /** @type {string[]} */
  const resolved = [];
  for (const root of roots) {
    try {
      resolved.push(await realpath(root));
    } catch {
      // Missing folder: nothing to scan.
    }
  }
  const key = (/** @type {string} */ p) =>
    (process.platform === "win32" || process.platform === "darwin" ? p.toLowerCase() : p) + sep;
  const sorted = [...new Set(resolved)].sort((a, b) => a.length - b.length);
  /** @type {string[]} */
  const out = [];
  for (const root of sorted) {
    if (!out.some((kept) => key(root).startsWith(key(kept)))) out.push(root);
  }
  return out;
}

/**
 * Walks the folders without following links.
 * @param {string[]} roots
 * @param {{ name: string, bytes: Buffer }[]} patterns
 * @param {{ exclude?: string[] }} [options]
 */
export async function scanFolders(roots, patterns, options = {}) {
  /** @type {string[]} */
  const exclude = [];
  for (const p of options.exclude ?? []) {
    exclude.push(p.toLowerCase());
    try {
      exclude.push((await realpath(p)).toLowerCase());
    } catch {
      // Missing folder: nothing to exclude beyond the given name.
    }
  }
  /** @type {{ path: string, patterns: string[] }[]} */
  const hits = [];
  /** @type {{ path: string, error: string }[]} */
  const unreadable = [];
  let files = 0;
  let bytes = 0;

  /** @param {string} dir */
  async function walk(dir) {
    if (exclude.some((e) => dir.toLowerCase().startsWith(e))) return;
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch (error) {
      unreadable.push({
        path: dir,
        error: /** @type {NodeJS.ErrnoException} */ (error).code ?? "?",
      });
      return;
    }
    for (const entry of entries) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(path);
      } else if (entry.isFile()) {
        try {
          const info = await lstat(path);
          files++;
          bytes += info.size;
          if (info.size === 0) continue;
          const found = await scanFile(path, patterns);
          if (found.length) hits.push({ path, patterns: found });
        } catch (error) {
          unreadable.push({
            path,
            error: /** @type {NodeJS.ErrnoException} */ (error).code ?? "?",
          });
        }
      }
    }
  }

  for (const root of await uniqueRoots(roots)) await walk(root);
  return { hits, unreadable, files, bytes };
}

/** Folders of docs/04, step 3, for the current system. */
export function defaultRoots() {
  if (process.platform === "win32") {
    return [process.env.LOCALAPPDATA, process.env.APPDATA, process.env.TEMP].filter(
      /** @returns {v is string} */ (v) => typeof v === "string" && v.length > 0,
    );
  }
  if (process.platform === "darwin") {
    return [join(os.homedir(), "Library"), process.env.TMPDIR ?? "/tmp"];
  }
  // Linux is not a target; used only to run the scanner's own tests.
  return [join(os.homedir(), ".local"), join(os.homedir(), ".cache"), os.tmpdir()];
}
