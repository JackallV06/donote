// Extra checks of the canary run (story 0.1-03): inventory of what the app and
// its embedded browser leave on disk, and Windows registry checks.

import { spawnSync } from "node:child_process";
import { readdir, stat } from "node:fs/promises";
import { join, relative } from "node:path";
import os from "node:os";

/** Folders of the app are named after its identifier (D54). @param {string} path */
export const isAppFile = (path) => /[\\/]com\.donote\.desktop(\.savedState)?([\\/]|$)/i.test(path);

/** Where each system keeps data under the app identifier. */
export function appDataFolders() {
  const id = "com.donote.desktop";
  if (process.platform === "win32") {
    return [process.env.LOCALAPPDATA, process.env.APPDATA]
      .filter((v) => typeof v === "string")
      .map((v) => join(/** @type {string} */ (v), id));
  }
  const lib = join(os.homedir(), "Library");
  return [
    "Application Support",
    "Caches",
    "WebKit",
    "HTTPStorages",
    "Preferences",
    "Saved Application State",
    "Logs",
  ].map((sub) => join(lib, sub, sub === "Saved Application State" ? `${id}.savedState` : id));
}

/**
 * Lists every file under the app folders, grouped by the first two levels.
 * Names and sizes only; contents are what the canary scan checks.
 */
export async function inventory() {
  /** @type {Map<string, { files: number, bytes: number }>} */
  const groups = new Map();
  /** @type {string[]} */
  const present = [];

  /** @param {string} base @param {string} dir */
  async function walk(base, dir) {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(base, path);
      } else if (entry.isFile()) {
        const rel = relative(base, path).split(/[\\/]/);
        const group = join(base, ...rel.slice(0, Math.min(2, rel.length - 1)));
        const g = groups.get(group) ?? { files: 0, bytes: 0 };
        g.files++;
        try {
          g.bytes += (await stat(path)).size;
        } catch {
          // Vanished between listing and stat.
        }
        groups.set(group, g);
      }
    }
  }

  for (const folder of appDataFolders()) {
    try {
      await stat(folder);
    } catch {
      continue;
    }
    present.push(folder);
    await walk(folder, folder);
  }
  return { present, groups: [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)) };
}

/** @param {Awaited<ReturnType<typeof inventory>>} inv */
export function printInventory(inv) {
  console.log(
    `[inventário] pastas do app: ${inv.present.length ? inv.present.join(", ") : "nenhuma"}`,
  );
  for (const [group, g] of inv.groups) {
    console.log(`  ${group}: ${g.files} arquivo(s), ${(g.bytes / 1024).toFixed(0)} KB`);
  }
}

/**
 * Windows only: searches the user's registry (HKCU) for the canary. The
 * registry files themselves stay locked while Windows runs, so the file scan
 * cannot read them (docs/04).
 * @param {string} canary
 * @returns {{ checked: boolean, found: boolean, detail: string }}
 */
export function registryHasCanary(canary) {
  if (process.platform !== "win32")
    return { checked: false, found: false, detail: "não é Windows" };
  const r = spawnSync("reg", ["query", "HKCU", "/s", "/f", canary, "/d"], {
    encoding: "utf8",
    windowsHide: true,
    maxBuffer: 64 * 1024 * 1024,
  });
  const out = `${r.stdout ?? ""}`;
  const match = /End of search:\s*(\d+)/i.exec(out) ?? /Fim da pesquisa:\s*(\d+)/i.exec(out);
  if (match) {
    const count = Number(match[1]);
    return { checked: true, found: count > 0, detail: `${count} ocorrência(s)` };
  }
  // reg returns 1 and no summary when nothing matches.
  if (r.status === 1 && !out.trim())
    return { checked: true, found: false, detail: "0 ocorrência(s)" };
  return { checked: false, found: false, detail: `saída inesperada do reg (código ${r.status})` };
}

/** Windows only: DoNote must be on the Windows Error Reporting exclusion list (Z6). */
export function werExcluded() {
  if (process.platform !== "win32") return { checked: false, excluded: false };
  const r = spawnSync(
    "reg",
    [
      "query",
      "HKCU\\Software\\Microsoft\\Windows\\Windows Error Reporting\\ExcludedApplications",
      "/v",
      "donote.exe",
    ],
    { encoding: "utf8", windowsHide: true },
  );
  return { checked: true, excluded: r.status === 0 };
}
