/**
 * Live preview (story 0.1-09, docs/07 "Prévia ao vivo", D37).
 *
 * Outside the lines being edited the Markdown syntax disappears; on them the
 * markers show in `--text-subtle`. The size of a line never depends on
 * whether it is being edited: headings get their size from a line
 * decoration that is always there, and a shown marker inherits it. So
 * showing or hiding markers cannot change the height of a line or push the
 * text below it.
 *
 * Proof scope (docs/09): headings 1 to 3, emphasis, lists and task lists.
 */
import { type EditorState, type Range, RangeSetBuilder } from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  EditorView,
  ViewPlugin,
  type ViewUpdate,
  WidgetType,
} from "@codemirror/view";
import { syntaxTree } from "@codemirror/language";
import type { SyntaxNodeRef } from "@lezer/common";

/** Length of a task box in the text: "[ ]" or "[x]". */
const TASK_BOX_LENGTH = 3;
/** The space after "##" or "-" that hides with the mark. */
const TRAILING_SPACE = 1;
const UNCHECKED_BOX = "[ ]";
const CHECKED_BOX = "[x]";

/**
 * A task box as written in Markdown.
 * Accepts "[ ]", "[x]" and "[X]"; rejects "[]" and "[-]".
 * Tester: https://regex101.com/?regex=%5E%5C%5B%5B%20xX%5D%5C%5D%24&testString=%5Bx%5D
 */
const TASK_BOX = /^\[[ xX]\]$/;

/**
 * The marked state inside a task box.
 * Accepts "[x]" and "[X]"; rejects "[ ]".
 * Tester: https://regex101.com/?regex=x&flags=i&testString=%5BX%5D
 */
const CHECKED = /x/i;

/**
 * Line numbers touched by the selection: there the syntax shows. None in a
 * note that cannot be edited.
 */
export function activeLines(state: EditorState): Set<number> {
  if (state.readOnly) return new Set();
  const lineSpan = (from: number, to: number) => {
    const first = state.doc.lineAt(from).number;
    const last = state.doc.lineAt(to).number;
    return Array.from({ length: last - first + 1 }, (_, i) => first + i);
  };
  return new Set(state.selection.ranges.flatMap((r) => lineSpan(r.from, r.to)));
}

class BulletWidget extends WidgetType {
  eq() {
    return true;
  }
  toDOM() {
    const span = document.createElement("span");
    span.className = "cm-md-bullet";
    span.textContent = "•";
    return span;
  }
}

class TaskWidget extends WidgetType {
  constructor(readonly checked: boolean) {
    super();
  }
  eq(other: TaskWidget) {
    return other.checked === this.checked;
  }
  toDOM() {
    const box = document.createElement("span");
    box.className = this.checked ? "cm-md-task cm-md-task-done" : "cm-md-task";
    box.setAttribute("role", "checkbox");
    box.setAttribute("aria-checked", String(this.checked));
    return box;
  }
  // The click is handled by `toggleTaskOnClick`, not by the editor.
  ignoreEvent() {
    return true;
  }
}

const hidden = Decoration.replace({});
const marker = Decoration.mark({ class: "cm-md-marker" });
const bullet = Decoration.replace({ widget: new BulletWidget() });
const taskBox = (checked: boolean) => Decoration.replace({ widget: new TaskWidget(checked) });
const emphasis = Decoration.mark({ class: "cm-md-em" });
const strong = Decoration.mark({ class: "cm-md-strong" });
const headingLine: Record<string, Decoration> = {
  ATXHeading1: Decoration.line({ class: "cm-md-h1" }),
  ATXHeading2: Decoration.line({ class: "cm-md-h2" }),
  ATXHeading3: Decoration.line({ class: "cm-md-h3" }),
};

type Context = {
  state: EditorState;
  isActive: (pos: number) => boolean;
  /** End of a mark plus the space after it, never past the line. */
  withSpace: (from: number, to: number) => number;
};

/** What each syntax node becomes. Nodes not listed get nothing. */
const rules: Record<string, (node: SyntaxNodeRef, c: Context) => Range<Decoration>[]> = {
  ...Object.fromEntries(
    Object.entries(headingLine).map(([name, deco]) => [
      name,
      (node: SyntaxNodeRef, c: Context) => [deco.range(c.state.doc.lineAt(node.from).from)],
    ]),
  ),
  // "## ": the mark and the space after it.
  HeaderMark: (node, c) => [
    (c.isActive(node.from) ? marker : hidden).range(node.from, c.withSpace(node.from, node.to)),
  ],
  Emphasis: (node) => [emphasis.range(node.from, node.to)],
  StrongEmphasis: (node) => [strong.range(node.from, node.to)],
  EmphasisMark: (node, c) => [(c.isActive(node.from) ? marker : hidden).range(node.from, node.to)],
  ListMark: (node, c) => {
    if (c.isActive(node.from)) return [marker.range(node.from, node.to)];
    const item = node.node.parent;
    // "- [ ] ": the list mark goes away with the box.
    if (item?.getChild("Task")) {
      return [hidden.range(node.from, c.withSpace(node.from, node.to))];
    }
    // Numbers of ordered lists stay as they are: they are the content.
    return item?.parent?.name === "BulletList" ? [bullet.range(node.from, node.to)] : [];
  },
  TaskMarker: (node, c) => {
    if (c.isActive(node.from)) return [marker.range(node.from, node.to)];
    const checked = CHECKED.test(c.state.sliceDoc(node.from, node.to));
    return [taskBox(checked).range(node.from, node.to)];
  },
};

type Span = { from: number; to: number };

/**
 * The decorations of the live preview for this state, in `ranges` (the
 * visible part of the note; the whole note by default). Pure, for tests.
 */
export function previewDecorations(
  state: EditorState,
  ranges: readonly Span[] = [{ from: 0, to: state.doc.length }],
): DecorationSet {
  const active = activeLines(state);
  const context: Context = {
    state,
    isActive: (pos) => active.has(state.doc.lineAt(pos).number),
    withSpace: (from, to) => Math.min(to + TRAILING_SPACE, state.doc.lineAt(from).to),
  };
  const tree = syntaxTree(state);
  const found: Range<Decoration>[] = ranges.flatMap(({ from, to }) => {
    const inRange: Range<Decoration>[] = [];
    tree.iterate({
      from,
      to,
      enter: (node) => {
        inRange.push(...(rules[node.name]?.(node, context) ?? []));
      },
    });
    return inRange;
  });
  const sorted = [...found].sort(
    (a, b) => a.from - b.from || a.value.startSide - b.value.startSide,
  );
  return sorted
    .reduce((builder, r) => {
      builder.add(r.from, r.to, r.value);
      return builder;
    }, new RangeSetBuilder<Decoration>())
    .finish();
}

/** Clicking a box marks or unmarks the task without entering editing. */
const toggleTaskOnClick = EditorView.domEventHandlers({
  mousedown(event, view) {
    const target = event.target as HTMLElement;
    if (!target.classList.contains("cm-md-task") || view.state.readOnly) return false;
    const pos = view.posAtDOM(target);
    const box = view.state.sliceDoc(pos, pos + TASK_BOX_LENGTH);
    if (!TASK_BOX.test(box)) return false;
    const next = box === UNCHECKED_BOX ? CHECKED_BOX : UNCHECKED_BOX;
    view.dispatch({ changes: { from: pos, to: pos + TASK_BOX_LENGTH, insert: next } });
    event.preventDefault();
    return true;
  },
});

const plugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = previewDecorations(view.state, view.visibleRanges);
    }
    update(update: ViewUpdate) {
      if (update.docChanged || update.selectionSet || update.viewportChanged) {
        this.decorations = previewDecorations(update.state, update.view.visibleRanges);
      }
    }
  },
  { decorations: (v) => v.decorations },
);

export const livePreview = [plugin, toggleTaskOnClick];
