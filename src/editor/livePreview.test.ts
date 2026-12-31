import { describe, expect, it } from "vitest";
import { EditorSelection, EditorState } from "@codemirror/state";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { ensureSyntaxTree } from "@codemirror/language";
import type { EditorView, WidgetType } from "@codemirror/view";
import { activeLines, previewDecorations } from "./livePreview";
import { type EditorHost, editorHost, noteLinkParts, noteLinkSyntax } from "./noteLinks";
import { alignments, tableDecorations } from "./tables";

const DOC = [
  "## Atalhos", // line 1
  "Texto com *ênfase* e **negrito**.", // line 2
  "- item", // line 3
  "- [ ] tarefa aberta", // line 4
  "- [x] tarefa feita", // line 5
  "1. primeiro", // line 6
].join("\n");

const EVERYTHING = [
  "Texto ~~velho~~, `código`, [link](https://exemplo.com), https://a.com e [ideia].", // 1
  "Ver [[Plano]], [[Casa/Reforma#Sala|a obra]] e [[Sumiu]]. Um \\* só.", // 2
  "> citação", // 3
  "", // 4
  "- um", // 5
  "  - dois", // 6
  "    continua", // 7
  "", // 8
  "---", // 9
  "", // 10
  "```js", // 11
  "const a = 1;", // 12
  "```", // 13
  "", // 14
  "| Conta | Valor |", // 15
  "| --- | ---: |", // 16
  "| **Água** | [[Plano]] |", // 17
  "| | 2 |", // 18
  "", // 19
  "fim", // 20
].join("\n");

const FULL_PARSE_MS = 1000;

/** Line numbers of DOC. */
const LINE = { heading: 1, emphasis: 2, bullet: 3, openTask: 4, doneTask: 5, ordered: 6 } as const;

const host: EditorHost = {
  noteExists: (target) => target !== "Sumiu",
  openNote: () => {},
  copy: () => {},
};

function stateWithCursorOn(line: number, doc = DOC, readOnly = false) {
  const base = EditorState.create({
    doc,
    extensions: [
      markdown({ base: markdownLanguage, extensions: noteLinkSyntax }),
      editorHost.of(host),
      EditorState.readOnly.of(readOnly),
    ],
  });
  const pos = base.doc.line(line).from;
  const state = base.update({ selection: EditorSelection.cursor(pos) }).state;
  ensureSyntaxTree(state, state.doc.length, FULL_PARSE_MS);
  return state;
}

type Shown = { text: string; kind: string };

/** Each decorated range, as the text it covers and what happens to it. */
function decorated(line: number, doc = DOC): Shown[] {
  const state = stateWithCursorOn(line, doc);
  const shown: Shown[] = [];
  previewDecorations(state).between(0, state.doc.length, (from, to, deco) => {
    const spec = deco.spec as { class?: string; widget?: { constructor: { name: string } } };
    const kind = spec.widget
      ? spec.widget.constructor.name
      : (spec.class ?? (from === to ? "line" : "hidden"));
    shown.push({ text: state.sliceDoc(from, to), kind });
  });
  return shown;
}

const kindOf = (shown: Shown[], text: string) =>
  shown.filter((s) => s.text === text).map((s) => s.kind);

describe("live preview (0.1-09)", () => {
  it("hides the syntax outside the line being edited", () => {
    const shown = decorated(LINE.ordered); // cursor on the last line
    expect(kindOf(shown, "## ")).toEqual(["hidden"]);
    expect(kindOf(shown, "*")).toEqual(["hidden", "hidden"]);
    expect(kindOf(shown, "**")).toEqual(["hidden", "hidden"]);
    expect(kindOf(shown, "- ")).toEqual(["BulletWidget", "hidden", "hidden"]);
    expect(kindOf(shown, "[ ] ")).toEqual(["TaskWidget"]);
    expect(kindOf(shown, "[x] ")).toEqual(["TaskWidget"]);
    expect(kindOf(shown, "tarefa feita")).toEqual(["cm-md-done"]);
  });

  it("shows the markers on the line being edited, in the marker style", () => {
    expect(kindOf(decorated(LINE.heading), "## ")).toEqual(["cm-md-marker"]);
    expect(kindOf(decorated(LINE.emphasis), "*")).toEqual(["cm-md-marker", "cm-md-marker"]);
    expect(kindOf(decorated(LINE.openTask), "[ ]")).toEqual(["cm-md-marker"]);
  });

  it("keeps the heading size whether or not the line is being edited (D37)", () => {
    const headingClasses = (line: number) =>
      decorated(line)
        .filter((s) => s.kind === "line")
        .map((s) => s.text);
    // The line decoration is the same in both cases: the size cannot change.
    expect(headingClasses(LINE.heading)).toEqual(headingClasses(LINE.bullet));
    const lineDecos = (line: number) => {
      const state = stateWithCursorOn(line);
      const classes: string[] = [];
      previewDecorations(state).between(0, 0, (_f, _t, deco) => {
        classes.push(String((deco.spec as { class?: string }).class));
      });
      return classes;
    };
    expect(lineDecos(LINE.heading)).toContain("cm-md-h2");
    expect(lineDecos(LINE.bullet)).toContain("cm-md-h2");
  });

  it("leaves the numbers of ordered lists, which are content", () => {
    expect(kindOf(decorated(LINE.heading), "1. ")).toEqual(["cm-md-list-mark"]);
  });

  it("treats every line touched by a selection as being edited", () => {
    const base = EditorState.create({ doc: DOC });
    const state = base.update({
      selection: EditorSelection.range(
        base.doc.line(LINE.emphasis).from,
        base.doc.line(LINE.openTask).from,
      ),
    }).state;
    expect([...activeLines(state)]).toEqual([LINE.emphasis, LINE.bullet, LINE.openTask]);
  });
});

/** Lines of EVERYTHING. */
const AT = { text: 1, links: 2, nested: 6, more: 7, rule: 9, fence: 11, row: 17, end: 20 } as const;

/** The classes of a whole line. */
function lineClasses(line: number, cursorOn: number = AT.end): string {
  const state = stateWithCursorOn(cursorOn, EVERYTHING);
  const { from } = state.doc.line(line);
  const classes: string[] = [];
  previewDecorations(state).between(from, from, (start, end, deco) => {
    const spec = deco.spec as { class?: string; widget?: unknown };
    if (start === from && end === from && !spec.widget) classes.push(spec.class ?? "");
  });
  return classes.join(" ");
}

describe("every element of Comp-23 (0.3-03)", () => {
  const shown = decorated(AT.end, EVERYTHING);

  it("hides the syntax of strikethrough, code and links", () => {
    expect(kindOf(shown, "~~velho~~")).toEqual(["cm-md-strike"]);
    expect(kindOf(shown, "~~")).toEqual(["hidden", "hidden"]);
    expect(kindOf(shown, "`código`")).toEqual(["cm-md-code"]);
    expect(kindOf(shown, "](https://exemplo.com)")).toEqual(["hidden"]);
    expect(kindOf(shown, "https://a.com")).toEqual(["cm-md-link"]);
    expect(kindOf(shown, "\\")).toEqual(["hidden"]);
  });

  it("text between brackets is only text", () => {
    expect(shown.filter((s) => s.text.includes("ideia"))).toEqual([]);
  });

  it("shows only the name of a link to a note, and which ones lead nowhere", () => {
    expect(kindOf(shown, "[[Plano]]")).toEqual(["cm-md-note-link"]);
    expect(kindOf(shown, "[[Casa/Reforma#Sala|")).toEqual(["hidden"]);
    expect(kindOf(shown, "[[Sumiu]]")).toEqual(["cm-md-note-link cm-md-missing"]);
    const editing = decorated(AT.links, EVERYTHING);
    expect(kindOf(editing, "[[Casa/Reforma#Sala|")).toEqual(["cm-md-marker"]);
  });

  it("reads the parts of a link to a note", () => {
    expect(noteLinkParts("[[Casa/Reforma#Sala|a obra]]")).toEqual({
      target: "Casa/Reforma",
      shownFrom: "[[Casa/Reforma#Sala|".length,
    });
    expect(noteLinkParts("[[ Plano ]]").target).toBe("Plano");
  });

  it("the padding of a line says how deep it is, not the spaces", () => {
    expect(lineClasses(AT.nested)).toContain("cm-md-list-2");
    expect(lineClasses(AT.more)).toContain("cm-md-list-2");
    expect(lineClasses(AT.more)).not.toContain("cm-md-list-first");
    expect(kindOf(shown, "  ")).toEqual(["hidden"]);
  });

  it("the lines of a block look the same with and without the cursor", () => {
    for (const line of [3, AT.nested, AT.fence, AT.fence + 1, AT.fence + 2]) {
      expect(lineClasses(line, line), `line ${line}`).toBe(lineClasses(line));
    }
    expect(lineClasses(AT.fence)).toBe("cm-md-code-head");
    expect(lineClasses(AT.rule, AT.rule)).toBe("");
  });

  it("draws a table outside the cursor, and leaves the text while editing", () => {
    const tablesAt = (line: number, readOnly = false) => {
      const state = stateWithCursorOn(line, EVERYTHING, readOnly);
      const found: { rows: string[][]; right: number }[] = [];
      let lines = 0;
      tableDecorations(state).between(0, state.doc.length, (_f, _t, deco) => {
        const widget = (deco.spec as { widget?: WidgetType }).widget;
        if (!widget) return void (lines += 1);
        const dom = widget.toDOM(null as unknown as EditorView);
        found.push({
          rows: [...dom.querySelectorAll("tr")].map((tr) =>
            [...tr.children].map((cell) => cell.textContent ?? ""),
          ),
          right: dom.querySelectorAll(".cm-md-right").length,
        });
      });
      return { found, lines };
    };
    const drawn = [
      {
        rows: [
          ["Conta", "Valor"],
          ["Água", "Plano"],
          ["", "2"],
        ],
        right: 3,
      },
    ];
    expect(tablesAt(AT.end)).toEqual({ found: drawn, lines: 0 });
    expect(tablesAt(AT.row)).toEqual({ found: [], lines: 4 });
    expect(tablesAt(AT.row, true)).toEqual({ found: drawn, lines: 0 });
  });

  it("reads how the columns are aligned", () => {
    expect(alignments("| :-- | --: | :-: | --- |")).toEqual(["left", "right", "center", "left"]);
    expect(alignments("--- | --:")).toEqual(["left", "right"]);
  });
});
