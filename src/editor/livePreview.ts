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
 * Everything of Comp-23 except attachments (v0.5), which show as written.
 * Tables are in tables.ts; what happens inside a line, in inline.ts.
 */
import type { EditorState, Line, Range } from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  EditorView,
  ViewPlugin,
  type ViewUpdate,
  WidgetType,
} from "@codemirror/view";
import { syntaxTree } from "@codemirror/language";
import type { SyntaxNode } from "@lezer/common";
import { t } from "../i18n";
import { inlineLook, isOpaque } from "./inline";
import { editorHost } from "./noteLinks";
import { tables } from "./tables";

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

/** The mark of a list without numbers, by how deep it is (Comp-23). */
const BULLETS = ["•", "◦", "▪"];

class BulletWidget extends WidgetType {
  constructor(readonly depth: number) {
    super();
  }
  eq(other: BulletWidget) {
    return other.depth === this.depth;
  }
  toDOM() {
    const span = document.createElement("span");
    span.className = "cm-md-bullet";
    span.textContent = BULLETS[Math.min(this.depth, BULLETS.length) - 1] ?? "•";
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
  // The click has to reach `toggleTaskOnClick`.
  ignoreEvent() {
    return false;
  }
}

/** The "Copiar" of a block of code. */
class CopyWidget extends WidgetType {
  constructor(readonly code: string) {
    super();
  }
  eq(other: CopyWidget) {
    return other.code === this.code;
  }
  toDOM(view: EditorView) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn gho sm-b cm-md-copy";
    button.append(copyIcon(), t("editor.copyCode"));
    // Keeps the cursor, and the selection, where they were.
    button.addEventListener("mousedown", (event) => event.preventDefault());
    button.addEventListener("click", () => view.state.facet(editorHost).copy(this.code));
    return button;
  }
  ignoreEvent() {
    return true;
  }
}

/** Lucide's `copy` (docs/06, "Ícones"), outside React. */
function copyIcon(): SVGElement {
  const draw = (name: string, attributes: Record<string, string>) => {
    const element = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    return element;
  };
  const icon = draw("svg", {
    viewBox: "0 0 24 24",
    width: "14",
    height: "14",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "2",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
  });
  icon.append(
    draw("rect", { width: "14", height: "14", x: "8", y: "8", rx: "2", ry: "2" }),
    draw("path", { d: "M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" }),
  );
  return icon;
}

const hidden = Decoration.replace({});
const marker = Decoration.mark({ class: "cm-md-marker" });
const listMarker = Decoration.mark({ class: "cm-md-marker cm-md-list-mark" });
const listNumber = Decoration.mark({ class: "cm-md-list-mark" });
const doneTask = Decoration.mark({ class: "cm-md-done" });
const line = (name: string) => Decoration.line({ class: `cm-md-${name}` });

/** Titles 4 to 6 look like title 3: Comp-23 has three sizes. */
const HEADINGS: Record<string, Decoration> = {
  ATXHeading1: line("h1"),
  ATXHeading2: line("h2"),
  ATXHeading3: line("h3"),
  ATXHeading4: line("h3"),
  ATXHeading5: line("h3"),
  ATXHeading6: line("h3"),
  SetextHeading1: line("h1"),
  SetextHeading2: line("h2"),
};

/** Deeper lists stop moving to the right. */
const MAX_DEPTH = 8;
const listLines = Array.from({ length: MAX_DEPTH }, (_, i) => line(`list cm-md-list-${i + 1}`));
const listFirstLine = line("list-first");
const quoteLine = line("quote");
const ruleLine = line("rule");
const codeHead = line("code-head");
const codeLine = line("code-line");
/** Right below the bar. Not left to the CSS: the bar may be out of the page. */
const codeFirst = line("code-line cm-md-code-first");
const codeEnd = line("code-end");

type Span = { from: number; to: number };

/** Everything found so far for the visible part of a note. */
class Found {
  readonly ranges: Range<Decoration>[] = [];
  /** How deep in lists each line is, by where it starts. */
  readonly depths = new Map<number, number>();

  constructor(
    readonly state: EditorState,
    readonly visible: Span,
    private readonly active: Set<number>,
  ) {}

  isActive(pos: number) {
    return this.active.has(this.state.doc.lineAt(pos).number);
  }

  /** Syntax: hidden, or in the color of the markers on a line being edited. */
  syntax(from: number, to: number) {
    if (from < to) this.ranges.push((this.isActive(from) ? marker : hidden).range(from, to));
  }

  /** The end of a mark plus the space after it, never past the line. */
  withSpace(from: number, to: number) {
    const next = this.state.sliceDoc(to, to + TRAILING_SPACE);
    const end = next === " " ? to + TRAILING_SPACE : to;
    return Math.min(end, this.state.doc.lineAt(from).to);
  }

  /** The visible lines a node is on. */
  linesOf(node: Span): Line[] {
    const { doc } = this.state;
    const first = doc.lineAt(Math.max(node.from, this.visible.from)).number;
    const last = doc.lineAt(Math.min(node.to, this.visible.to)).number;
    return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => doc.line(first + i));
  }

  decorateLines(node: Span, deco: Decoration) {
    this.ranges.push(...this.linesOf(node).map((l) => deco.range(l.from)));
  }
}

function listDepth(item: SyntaxNode): number {
  let depth = 0;
  for (let node: SyntaxNode | null = item; node; node = node.parent) {
    if (node.name === "ListItem") depth += 1;
  }
  return depth;
}

/** The code inside a block, without the fences. */
function codeOf(state: EditorState, block: SyntaxNode): string {
  return block
    .getChildren("CodeText")
    .map((text) => state.sliceDoc(text.from, text.to))
    .join("");
}

/** What each block does. Returning false leaves everything inside as it is. */
const blocks: Record<string, (node: SyntaxNode, found: Found) => false | undefined> = {
  Blockquote: (node, found) => {
    // A quote inside another has the same border: one is enough.
    if (node.parent?.name !== "Blockquote") found.decorateLines(node, quoteLine);
    return undefined;
  },
  QuoteMark: (node, found) => {
    found.syntax(node.from, found.withSpace(node.from, node.to));
    return undefined;
  },
  HorizontalRule: (node, found) => {
    if (!found.isActive(node.from)) found.decorateLines(node, ruleLine);
    found.syntax(node.from, node.to);
    return undefined;
  },
  // "## ", and the ones that may close the title.
  HeaderMark: (node, found) => {
    found.syntax(node.from, found.withSpace(node.from, node.to));
    return undefined;
  },
  ListItem: (node, found) => {
    const depth = listDepth(node);
    // The items inside this one come later and take their lines.
    for (const l of found.linesOf(node)) found.depths.set(l.from, depth);
    return undefined;
  },
  ListMark: (node, found) => {
    const { state, ranges } = found;
    const item = node.parent;
    const at = state.doc.lineAt(node.from);
    const indent = state.sliceDoc(at.from, node.from);
    // The depth is shown by the padding of the line; the spaces only say it.
    if (indent.trim() === "" && indent !== "") ranges.push(hidden.range(at.from, node.from));
    ranges.push(listFirstLine.range(at.from));
    const end = found.withSpace(node.from, node.to);
    if (item?.parent?.name !== "BulletList") {
      // Numbers are content: they show always.
      ranges.push(listNumber.range(node.from, end));
    } else if (found.isActive(node.from)) {
      ranges.push(listMarker.range(node.from, end));
    } else if (item.getChild("Task")) {
      ranges.push(hidden.range(node.from, end));
    } else {
      const widget = new BulletWidget(listDepth(item));
      ranges.push(Decoration.replace({ widget }).range(node.from, end));
    }
    return undefined;
  },
  Task: (node, found) => {
    const box = node.getChild("TaskMarker");
    if (!box) return undefined;
    const checked = CHECKED.test(found.state.sliceDoc(box.from, box.to));
    const end = found.withSpace(box.from, box.to);
    if (found.isActive(box.from)) {
      found.ranges.push(marker.range(box.from, box.to));
    } else {
      const widget = new TaskWidget(checked);
      found.ranges.push(Decoration.replace({ widget }).range(box.from, end));
    }
    if (checked && end < node.to) found.ranges.push(doneTask.range(end, node.to));
    return undefined;
  },
  FencedCode: (node, found) => {
    const { state, ranges } = found;
    const [open, close] = node.getChildren("CodeMark");
    if (!open) return false;
    const head = state.doc.lineAt(open.from).number;
    const last = state.doc.lineAt(node.to).number;
    for (const l of found.linesOf(node)) {
      const isEnd = close !== undefined && l.number === last;
      const isFirst = l.number === head + 1;
      if (l.number !== head) {
        ranges.push((isEnd ? codeEnd : isFirst ? codeFirst : codeLine).range(l.from));
      } else {
        ranges.push(codeHead.range(l.from));
        const copy = Decoration.widget({ widget: new CopyWidget(codeOf(state, node)), side: 1 });
        ranges.push(copy.range(l.to));
      }
    }
    found.syntax(open.from, open.to);
    if (close) found.syntax(close.from, close.to);
    return false;
  },
  CodeBlock: (node, found) => {
    found.decorateLines(node, codeLine);
    return false;
  },
  // Drawn by tables.ts; being edited, it is text.
  Table: () => false,
};

function visit(node: SyntaxNode, found: Found): boolean {
  if (isOpaque(node.name)) return false;
  const heading = HEADINGS[node.name];
  if (heading) found.decorateLines(node, heading);
  if (blocks[node.name]?.(node, found) === false) return false;
  const look = inlineLook(node, found.state);
  if (look) {
    if (look.className) {
      const deco = Decoration.mark({ class: look.className, attributes: look.attributes });
      found.ranges.push(deco.range(node.from, node.to));
    }
    for (const s of look.syntax) found.syntax(s.from, s.to);
  }
  return true;
}

/**
 * The decorations of the live preview for this state, in `ranges` (the
 * visible part of the note; the whole note by default). Pure, for tests.
 */
export function previewDecorations(
  state: EditorState,
  ranges: readonly Span[] = [{ from: 0, to: state.doc.length }],
): DecorationSet {
  const active = activeLines(state);
  const tree = syntaxTree(state);
  const found = ranges.flatMap((visible) => {
    const part = new Found(state, visible, active);
    tree.iterate({ ...visible, enter: (ref) => visit(ref.node, part) });
    for (const [from, depth] of part.depths) {
      const deco = listLines[Math.min(depth, MAX_DEPTH) - 1];
      if (deco) part.ranges.push(deco.range(from));
    }
    return part.ranges;
  });
  return Decoration.set(found, true);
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
      // The note is parsed in parts, and what the app knows may change.
      const reparsed = syntaxTree(update.startState) !== syntaxTree(update.state);
      const reconfigured = update.transactions.some((tr) => tr.reconfigured);
      if (
        update.docChanged ||
        update.selectionSet ||
        update.viewportChanged ||
        reparsed ||
        reconfigured
      ) {
        this.decorations = previewDecorations(update.state, update.view.visibleRanges);
      }
    }
  },
  { decorations: (v) => v.decorations },
);

/**
 * A link to a note opens it. On the line being edited its syntax is showing,
 * and the click puts the cursor there instead.
 */
function linkOf(target: EventTarget | null, view: EditorView): string | null {
  const link = target instanceof Element ? target.closest<HTMLElement>("[data-note]") : null;
  if (!link) return null;
  const inTable = link.closest(".cm-md-table") !== null;
  const at = view.state.doc.lineAt(view.posAtDOM(link)).number;
  if (!inTable && activeLines(view.state).has(at)) return null;
  return link.dataset.note ?? null;
}

const openLinkOnClick = EditorView.domEventHandlers({
  mousedown(event, view) {
    if (event.button !== 0 || linkOf(event.target, view) === null) return false;
    event.preventDefault();
    return true;
  },
  click(event, view) {
    const target = linkOf(event.target, view);
    if (target === null) return false;
    const host = view.state.facet(editorHost);
    if (host.noteExists(target)) host.openNote(target);
    return true;
  },
});

export const livePreview = [plugin, tables, toggleTaskOnClick, openLinkOnClick];
