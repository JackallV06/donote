#!/usr/bin/env node
// Canary test runner (docs/04-armazenamento-e-seguranca.md, "Teste do canário").
//
//   pnpm test:canary            run the canary build and scan the disk
//   pnpm test:canary --control  prove the scanner works: write the canary to a
//                               file on purpose and require the scan to find it
//
// The canary is generated here and passed to the app only through an
// environment variable: it is never written to a file, a log or the console.
// Exit code 0 = passed, 1 = failed.

import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { realpath, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import os from "node:os";
import { createInterface } from "node:readline";
import { buildPatterns, defaultRoots, scanFolders } from "./scan.mjs";
import {
  inventory,
  isAppFile,
  printInventory,
  registryHasCanary,
  werExcluded,
} from "./app-checks.mjs";

const MARK_READY = "DONOTE_CANARY_READY";
const MARK_EDITED = "DONOTE_CANARY_EDITED";
const MARK_ERROR = "DONOTE_CANARY_ERROR";
const MARK_CRASHED = "DONOTE_CANARY_CRASH_REQUESTED";
const CRASH_SETTLE_MS = 15_000;

const EDIT_TIMEOUT_MS = 120_000;
const EXIT_TIMEOUT_MS = 60_000;
const SETTLE_MS = 5_000;

const args = process.argv.slice(2);
const control = args.includes("--control");
// --crash: after the edit, crash the page process with the canary in memory
// and check that no memory dump reaches the disk (Z6). Windows only.
const crash = args.includes("--crash");
const appArg = args.indexOf("--app");
const appPath = resolve(
  appArg >= 0 && args[appArg + 1]
    ? args[appArg + 1]
    : join(
        "src-tauri",
        "target",
        "release",
        process.platform === "win32" ? "donote.exe" : "donote",
      ),
);

const canary = `canario-${randomBytes(8).toString("hex")}`;
const patterns = buildPatterns(canary);

/** @param {number} ms */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** @param {string} label */
async function scan(label) {
  const roots = defaultRoots();
  const started = Date.now();
  const result = await scanFolders(roots, patterns);
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  const gb = (result.bytes / 1024 ** 3).toFixed(2);
  console.log(
    `[${label}] ${result.files} arquivos, ${gb} GB em ${seconds} s; ilegíveis: ${result.unreadable.length}; ocorrências: ${result.hits.length}`,
  );
  for (const u of result.unreadable) console.log(`  ilegível (${u.error}): ${u.path}`);
  for (const h of result.hits)
    console.log(`  CANÁRIO ENCONTRADO (${h.patterns.join(", ")}): ${h.path}`);
  return result;
}

async function runControl() {
  console.log(
    "Teste de controle: grava o canário de propósito e exige que a varredura o encontre.",
  );
  const leak = join(os.tmpdir(), `donote-canary-control-${randomBytes(4).toString("hex")}.txt`);
  await writeFile(leak, `vazamento proposital: ${canary}\n`, "utf8");
  try {
    const result = await scan("controle");
    const leakReal = (await realpath(leak)).toLowerCase();
    const found = result.hits.some((h) => resolve(h.path).toLowerCase() === leakReal);
    if (!found) {
      console.log("FALHOU: a varredura não encontrou o arquivo gravado de propósito.");
      return 1;
    }
    console.log("PASSOU: o controle reprovou como esperado (o arquivo foi encontrado).");
    return 0;
  } finally {
    await rm(leak, { force: true });
  }
}

async function runApp() {
  if (!existsSync(appPath)) {
    console.log(`App não encontrado: ${appPath}. Rode o build do canário antes.`);
    return 1;
  }
  console.log(`Abrindo o build do canário: ${appPath}`);
  const child = spawn(appPath, [], {
    env: { ...process.env, DONOTE_CANARY: canary },
    stdio: ["pipe", "pipe", "inherit"],
  });

  /** @type {Promise<number | null>} */
  const exited = new Promise((r) => child.on("exit", (code) => r(code)));

  /** @type {string[]} */
  const seen = [];
  /** @type {((line: string) => void)[]} */
  const listeners = [];
  createInterface({ input: /** @type {import("node:stream").Readable} */ (child.stdout) }).on(
    "line",
    (line) => {
      seen.push(line);
      for (const l of listeners) l(line);
    },
  );

  /**
   * Resolves with the first of the expected markers, MARK_ERROR, "exit" or
   * "timeout".
   * @param {string[]} expected @param {number} timeoutMs
   * @returns {Promise<string>}
   */
  const waitFor = (expected, timeoutMs) =>
    new Promise((done) => {
      const already = seen.find((l) => expected.includes(l) || l === MARK_ERROR);
      if (already) return done(already);
      const timer = setTimeout(() => done("timeout"), timeoutMs);
      listeners.push((line) => {
        if (expected.includes(line) || line === MARK_ERROR) {
          clearTimeout(timer);
          done(line);
        }
      });
      void exited.then(() => {
        clearTimeout(timer);
        done("exit");
      });
    });

  const editResult = await waitFor([MARK_EDITED], EDIT_TIMEOUT_MS);
  if (editResult !== MARK_EDITED) {
    console.log(
      `FALHOU: o app não completou a edição (${editResult}; núcleo pronto: ${seen.includes(MARK_READY)}).`,
    );
    child.kill();
    return 1;
  }
  console.log(
    "O app mostrou e editou a nota com o canário. Aguardando o navegador interno gravar o que gravaria…",
  );
  await sleep(SETTLE_MS);
  const during = await scan("app aberto");

  if (crash) {
    /** @type {import("node:stream").Writable} */ (child.stdin).write("crash\n");
    const crashResult = await waitFor([MARK_CRASHED], 30_000);
    if (crashResult !== MARK_CRASHED) {
      console.log(`FALHOU: não foi possível derrubar a página de propósito (${crashResult}).`);
      child.kill();
      return 1;
    }
    console.log("Página derrubada de propósito. Aguardando um eventual relatório de falha…");
    await sleep(CRASH_SETTLE_MS);
    printInventory(await inventory());
    const crashed = await scan("depois da falha");
    during.hits.push(...crashed.hits);
  }

  /** @type {import("node:stream").Writable} */ (child.stdin).write("quit\n");
  const code = await Promise.race([exited, sleep(EXIT_TIMEOUT_MS).then(() => "timeout")]);
  if (code !== 0) {
    console.log(`FALHOU: o app não fechou corretamente (código: ${String(code)}).`);
    child.kill();
    return 1;
  }
  await sleep(2_000);
  const after = await scan("app fechado");
  printInventory(await inventory());

  let failed = false;
  if (process.platform === "win32") {
    const reg = registryHasCanary(canary);
    console.log(`[registro HKCU] ${reg.checked ? reg.detail : `não verificado: ${reg.detail}`}`);
    if (!reg.checked || reg.found) failed = true;
    const wer = werExcluded();
    console.log(`[relatório de erros do Windows] DoNote excluído: ${wer.excluded ? "sim" : "não"}`);
    if (!wer.excluded) failed = true;
  }

  if (during.hits.length || after.hits.length) {
    console.log("FALHOU: texto do canário encontrado no disco.");
    return 1;
  }
  if (failed) {
    console.log("FALHOU: verificação do registro do Windows.");
    return 1;
  }
  // With the app closed, every file of the app must be readable: a file the
  // scan cannot open is a file it cannot vouch for.
  const unverified = after.unreadable.filter((u) => isAppFile(u.path));
  if (unverified.length) {
    console.log("FALHOU: arquivos do DoNote que a varredura não conseguiu ler com o app fechado:");
    for (const u of unverified) console.log(`  ${u.path} (${u.error})`);
    return 1;
  }
  console.log("PASSOU: nenhuma ocorrência do canário no disco.");
  return 0;
}

process.exitCode = control ? await runControl() : await runApp();
