import { describe, expect, it } from "vitest";
import { EditorSelection, EditorState } from "@codemirror/state";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { ensureSyntaxTree } from "@codemirror/language";
import { activeLines, previewDecorations } from "./livePreview";

const DOC = [
  "## Atalhos", // line 1
  "Texto com *ênfase* e **negrito**.", // line 2
  "- item", // line 3
  "- [ ] tarefa aberta", // line 4
  "- [x] tarefa feita", // line 5
  "1. primeiro", // line 6
].join("\n");

const FULL_PARSE_MS = 1000;

/** Line numbers of DOC. */
const LINE = { heading: 1, emphasis: 2, bullet: 3, openTask: 4, doneTask: 5, ordered: 6 } as const;

function stateWithCursorOn(line: number) {
  const base = EditorState.create({ doc: DOC, extensions: [markdown({ base: markdownLanguage })] });
  const pos = base.doc.line(line).from;
  const state = base.update({ selection: EditorSelection.cursor(pos) }).state;
  ensureSyntaxTree(state, state.doc.length, FULL_PARSE_MS);
  return state;
}

type Shown = { text: string; kind: string };

/** Each decorated range, as the text it covers and what happens to it. */
function decorated(line: number): Shown[] {
  const state = stateWithCursorOn(line);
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
    expect(kindOf(shown, "-")).toEqual(["BulletWidget"]);
    expect(kindOf(shown, "[ ]")).toEqual(["TaskWidget"]);
    expect(kindOf(shown, "[x]")).toEqual(["TaskWidget"]);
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
    expect(kindOf(decorated(LINE.heading), "1.")).toEqual([]);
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
