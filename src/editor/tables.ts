/**
 * Tables (Comp-23): drawn as a table while the cursor is outside, as text
 * while it is inside. Both have the same height (D37): the header and the
 * line of dashes together measure what the drawn header does, and every
 * other line what a drawn row does (editor.css).
 */
import { syntaxTree } from "@codemirror/language";
import { type EditorState, Prec, type Range, StateField } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, keymap, WidgetType } from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import { drawInline } from "./inline";
import { editorHost } from "./noteLinks";

/** Heights in editor.css. */
const HEADER_PX = 39;
const ROW_PX = 44;

type Align = "left" | "center" | "right";

/**
 * How each column is aligned, from the line of dashes.
 * "| :-- | --: | :-: |" gives left, right, center.
 */
export function alignments(dashes: string): Align[] {
  return dashes
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((cell) => {
      const c = cell.trim();
      if (!c.endsWith(":")) return "left";
      return c.startsWith(":") ? "center" : "right";
    });
}

/** The cells of a row by column; an empty one has no node in the tree. */
export function cellsOf(row: SyntaxNode, state: EditorState): (SyntaxNode | null)[] {
  const cells: (SyntaxNode | null)[] = [];
  let current: SyntaxNode | null = null;
  let started = false;
  for (let child = row.firstChild; child; child = child.nextSibling) {
    if (child.name === "TableCell") {
      current = child;
      started = true;
    } else if (child.name === "TableDelimiter") {
      // The bar that opens the row closes no cell.
      if (started || state.sliceDoc(row.from, child.from).trim() !== "") cells.push(current);
      current = null;
      started = true;
    }
  }
  if (current) cells.push(current);
  return cells;
}

class TableWidget extends WidgetType {
  constructor(
    readonly source: string,
    readonly node: SyntaxNode,
    readonly state: EditorState,
    readonly rows: number,
  ) {
    super();
  }

  eq(other: TableWidget) {
    return (
      other.source === this.source && other.state.facet(editorHost) === this.state.facet(editorHost)
    );
  }

  get estimatedHeight() {
    return HEADER_PX + ROW_PX * this.rows;
  }

  toDOM() {
    const { node, state } = this;
    const wrap = document.createElement("div");
    wrap.className = "cm-md-table";
    const table = wrap.appendChild(document.createElement("table"));
    const dashes = node.getChild("TableDelimiter");
    const align = alignments(dashes ? state.sliceDoc(dashes.from, dashes.to) : "");
    const draw = (row: SyntaxNode, section: HTMLElement, tag: "th" | "td") => {
      const tr = section.appendChild(document.createElement("tr"));
      const cells = cellsOf(row, state);
      // As in GFM, the header decides how many columns there are.
      align.forEach((side, i) => {
        const cell = tr.appendChild(document.createElement(tag));
        if (side !== "left") cell.classList.add(`cm-md-${side}`);
        const from = cells[i];
        if (from) drawInline(cell, from, state);
        // Where a click on this cell puts the cursor, from the table's start.
        cell.dataset.at = String((from?.from ?? row.from) - node.from);
      });
    };
    const header = node.getChild("TableHeader");
    if (header) draw(header, table.appendChild(document.createElement("thead")), "th");
    const body = table.appendChild(document.createElement("tbody"));
    for (const row of node.getChildren("TableRow")) draw(row, body, "td");
    return wrap;
  }

  // The click has to reach `editOnClick` and the links.
  ignoreEvent() {
    return false;
  }
}

/** Class of each line of a table that is being edited. */
function sourceLines(state: EditorState, table: SyntaxNode): Range<Decoration>[] {
  const first = state.doc.lineAt(table.from).number;
  const last = state.doc.lineAt(table.to).number;
  return Array.from({ length: last - first + 1 }, (_, i) => {
    const kind = i === 0 ? "head" : i === 1 ? "dashes" : "row";
    return Decoration.line({ class: `cm-md-table-${kind}` }).range(state.doc.line(first + i).from);
  });
}

export function tableDecorations(state: EditorState): DecorationSet {
  const found: Range<Decoration>[] = [];
  // Only tables of the note itself: inside a list or a quote they stay as text.
  for (let node = syntaxTree(state).topNode.firstChild; node; node = node.nextSibling) {
    if (node.name !== "Table") continue;
    const { from, to } = node;
    const editing =
      !state.readOnly && state.selection.ranges.some((r) => r.from <= to && r.to >= from);
    if (editing) {
      found.push(...sourceLines(state, node));
      continue;
    }
    const rows = node.getChildren("TableRow").length;
    const widget = new TableWidget(state.sliceDoc(from, to), node, state, rows);
    found.push(Decoration.replace({ widget, block: true }).range(state.doc.lineAt(from).from, to));
  }
  return Decoration.set(found);
}

const field = StateField.define<DecorationSet>({
  create: tableDecorations,
  update(tables, tr) {
    const changed =
      tr.docChanged ||
      tr.selection ||
      tr.reconfigured ||
      syntaxTree(tr.startState) !== syntaxTree(tr.state);
    return changed ? tableDecorations(tr.state) : tables;
  },
  provide: (f) => EditorView.decorations.from(f),
});

/** Clicking a cell starts editing the table there. */
const editOnClick = EditorView.domEventHandlers({
  mousedown(event, view) {
    if (view.state.readOnly || event.button !== 0 || !(event.target instanceof Element)) {
      return false;
    }
    const cell = event.target.closest<HTMLElement>("[data-at]");
    const table = cell?.closest<HTMLElement>(".cm-md-table");
    if (!cell || !table || event.target.closest("[data-note]")) return false;
    const at = view.posAtDOM(table) + Number(cell.dataset.at);
    view.dispatch({ selection: { anchor: at } });
    view.focus();
    event.preventDefault();
    return true;
  },
});

/** ↑ and ↓ go into a drawn table instead of jumping over it. */
function enterTable(view: EditorView, down: boolean): boolean {
  const { doc, selection } = view.state;
  const { main } = selection;
  if (!main.empty || view.state.readOnly) return false;
  const line = doc.lineAt(main.head);
  const landing = view.moveVertically(main, down).head;
  const [from, to] = down ? [line.to, landing] : [landing, line.from];
  let edge: number | null = null;
  view.state.field(field).between(from, to, (tableFrom, tableTo, deco) => {
    const drawn = (deco.spec as { block?: boolean }).block === true;
    if (drawn && tableFrom > from && tableTo < to) edge = down ? tableFrom : tableTo;
  });
  if (edge === null) return false;
  const row = doc.lineAt(edge);
  const anchor = Math.min(row.from + main.head - line.from, row.to);
  view.dispatch({ selection: { anchor }, scrollIntoView: true, userEvent: "select" });
  return true;
}

const arrows = Prec.high(
  keymap.of([
    { key: "ArrowUp", run: (view) => enterTable(view, false) },
    { key: "ArrowDown", run: (view) => enterTable(view, true) },
  ]),
);

export const tables = [field, editOnClick, arrows];
