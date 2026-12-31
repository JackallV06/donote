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
  "Parágrafo com *ênfase*, **negrito**, ~~tachado~~, `código` e texto comum.",
  "## Título 2",
  "Um [link externo](https://a.com), [[Plano]], [[Sumiu]] e \\* só.",
  "- item da lista",
  "- outro item",
  "  - item de dentro",
  "    - mais dentro",
  "### Título 3",
  "- [ ] tarefa aberta",
  "- [x] tarefa feita",
  "  - [ ] de dentro",
  "",
  "1. primeiro passo",
  "2. segundo passo",
  "",
  "> A melhor nota é a que você encontra de novo.",
  "> *De novo.*",
  "",
  "```rust",
  "let nota = copia.ler(&arquivo)?;",
  "// só na memória",
  "```",
  "",
  "| Conta | Vencimento | Valor |",
  "| --- | --- | ---: |",
  "| **Condomínio** | dia 10 | R$ 820,00 |",
  "| Internet | `dia 15` | R$ 119,90 |",
  "",
  "---",
  "",
  "#### Título 4",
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
    /** What the editor asked the app to open or copy. */
    opened: string[];
  }
}
window.opened = [];
window.donoteEditor = createEditor(parent, doc, {
  readOnly: params.has("reading"),
  label: "Prova",
  host: {
    noteExists: (target) => target !== "Sumiu",
    openNote: (target) => void window.opened.push(target),
    copy: (text) => void window.opened.push(text),
  },
});
