/**
 * Editor proof page (story 0.1-09), opened by Playwright in Chromium (the
 * engine of WebView2) and WebKit (the engine of WKWebView). Test only.
 *   ?doc=sample  every element of the proof, one per line
 *   ?doc=big     a note of 50 thousand characters
 */
import "../../src/styles/global.css";
import { createEditor } from "../../src/editor/createEditor";

export const SAMPLE = [
  "# Título 1",
  "Parágrafo com *ênfase*, **negrito** e texto comum.",
  "## Título 2",
  "- item da lista",
  "- outro item",
  "### Título 3",
  "- [ ] tarefa aberta",
  "- [x] tarefa feita",
  "1. primeiro passo",
  "Última linha de texto.",
  "",
].join("\n");

/** At least this many characters in the big note (docs/09, 0.1-09). */
export const BIG_NOTE_CHARS = 50_000;

function bigNote(): string {
  const block = `${SAMPLE}\n`;
  const copies = Math.ceil(BIG_NOTE_CHARS / block.length);
  return block.repeat(copies);
}

const params = new URLSearchParams(location.search);
const doc = params.get("doc") === "big" ? bigNote() : SAMPLE;
const parent = document.getElementById("editor");
if (!parent) throw new Error("missing #editor");

declare global {
  interface Window {
    donoteEditor: ReturnType<typeof createEditor>;
  }
}
window.donoteEditor = createEditor(parent, doc);
