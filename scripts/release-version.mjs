#!/usr/bin/env node
// Sets the app version in the three files that must always agree
// (docs/14-versoes.md, section 1): package.json, src-tauri/Cargo.toml and
// src-tauri/tauri.conf.json.
//
// Usage: pnpm release:version 0.2.0

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const SEMVER =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?$/;

/** @param {string} version */
export function isValidVersion(version) {
  return SEMVER.test(version);
}

/** @param {string} text @param {string} version */
export function setJsonVersion(text, version) {
  const data = JSON.parse(text);
  if (typeof data.version !== "string") throw new Error("no top-level version");
  data.version = version;
  const indent = /^\{\n( +)"/.exec(text)?.[1]?.length ?? 2;
  return JSON.stringify(data, null, indent) + "\n";
}

/** @param {string} text @param {string} version */
export function setCargoVersion(text, version) {
  const lines = text.split("\n");
  let section = "";
  let done = false;
  const out = lines.map((line) => {
    const header = /^\s*\[([^\]]+)\]\s*$/.exec(line);
    if (header) section = header[1] ?? "";
    if (!done && section === "package" && /^version\s*=/.test(line)) {
      done = true;
      return `version = "${version}"`;
    }
    return line;
  });
  if (!done) throw new Error("no [package] version in Cargo.toml");
  return out.join("\n");
}

function main() {
  const version = process.argv[2];
  if (!version || !isValidVersion(version)) {
    console.error("Uso: pnpm release:version <x.y.z>  (ex.: 0.2.0 ou 1.0.0-rc.1)");
    process.exit(1);
  }
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const files = {
    "package.json": setJsonVersion,
    "src-tauri/tauri.conf.json": setJsonVersion,
    "src-tauri/Cargo.toml": setCargoVersion,
  };
  for (const [rel, update] of Object.entries(files)) {
    const path = join(root, rel);
    writeFileSync(path, update(readFileSync(path, "utf8"), version));
    console.log(`${rel}: ${version}`);
  }
  console.log("Cargo.lock é atualizado no próximo build.");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main();
}
