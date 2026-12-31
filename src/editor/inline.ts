/**
 * How the elements inside a line look: emphasis, code, links. Used by the
 * live preview (on the text itself) and by tables (which draw their cells).
 */
import type { EditorState } from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";
import { editorHost, noteLinkParts } from "./noteLinks";

type Span = { from: number; to: number };

export type InlineLook = {
  className: string;
  /** The syntax: hidden outside the line being edited. */
  syntax: Span[];
  attributes: Record<string, string>;
};

const byMark = (className: string, markName: string) => (node: SyntaxNode) => ({
  className,
  syntax: node.getChildren(markName).map(({ from, to }) => ({ from, to })),
  attributes: {},
});

const looks: Record<string, (node: SyntaxNode, state: EditorState) => InlineLook | null> = {
  Emphasis: byMark("cm-md-em", "EmphasisMark"),
  StrongEmphasis: byMark("cm-md-strong", "EmphasisMark"),
  Strikethrough: byMark("cm-md-strike", "StrikethroughMark"),
  InlineCode: byMark("cm-md-code", "CodeMark"),
  Autolink: byMark("cm-md-link", "LinkMark"),

  // `[text](address)`. A reference such as `[text]` stays as it was written:
  // it may be just text between brackets.
  Link: (node) => {
    const [open, close] = node.getChildren("LinkMark");
    if (!open || !close || !node.getChild("URL")) return null;
    return {
      className: "cm-md-link",
      syntax: [
        { from: open.from, to: open.to },
        { from: close.from, to: node.to },
      ],
      attributes: {},
    };
  },

  // An address written by itself. Inside the elements above it is syntax.
  URL: (node) =>
    ["Link", "Autolink", "Image", "LinkReference"].includes(node.parent?.name ?? "")
      ? null
      : { className: "cm-md-link", syntax: [], attributes: {} },

  NoteLink: (node, state) => {
    const { target, shownFrom } = noteLinkParts(state.sliceDoc(node.from, node.to));
    const exists = state.facet(editorHost).noteExists(target);
    return {
      className: exists ? "cm-md-note-link" : "cm-md-note-link cm-md-missing",
      syntax: [
        { from: node.from, to: node.from + shownFrom },
        { from: node.to - 2, to: node.to },
      ],
      attributes: { role: "link", "data-note": target },
    };
  },

  // `\*`: only the bar is syntax.
  Escape: (node) => ({
    className: "",
    syntax: [{ from: node.from, to: node.from + 1 }],
    attributes: {},
  }),
};

export function inlineLook(node: SyntaxNode, state: EditorState): InlineLook | null {
  return looks[node.name]?.(node, state) ?? null;
}

/** Elements drawn elsewhere or shown as written: nothing inside them changes. */
export const isOpaque = (name: string) => name === "Image" || name === "LinkReference";

/** Draws the text of a node, without its syntax. */
export function drawInline(parent: HTMLElement, node: SyntaxNode, state: EditorState): void {
  const look = inlineLook(node, state);
  let into = parent;
  if (look?.className) {
    into = document.createElement("span");
    into.className = look.className;
    for (const [name, value] of Object.entries(look.attributes)) {
      into.setAttribute(name, value);
    }
    parent.append(into);
  }
  const hidden = look?.syntax ?? [];
  let at = node.from;
  const text = (to: number) => {
    // The syntax inside this stretch is skipped.
    for (const s of hidden) {
      if (s.from >= to || s.to <= at) continue;
      into.append(state.sliceDoc(at, Math.max(at, s.from)));
      at = Math.min(s.to, to);
    }
    if (at < to) into.append(state.sliceDoc(at, to));
    at = Math.max(at, to);
  };
  for (let child = node.firstChild; child; child = child.nextSibling) {
    if (hidden.some((s) => s.from <= child.from && child.to <= s.to)) continue;
    if (isOpaque(child.name)) continue;
    text(child.from);
    drawInline(into, child, state);
    at = child.to;
  }
  text(node.to);
}
