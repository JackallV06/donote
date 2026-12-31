/**
 * Links between notes, `[[Title]]` as in Obsidian (docs/04, D69): the syntax,
 * and what the editor asks the app about them.
 */
import { Facet } from "@codemirror/state";
import type { MarkdownConfig } from "@lezer/markdown";

const BRACKET = "[".charCodeAt(0);
const OPEN_LENGTH = 2;

/**
 * What is inside `[[…]]`, right after the opening.
 * Accepts "Title]]", "Folder/Title#Part|shown]]"; rejects "]]", "a\nb]]", "a[b]]".
 */
const INSIDE = /^([^[\]\n]+)\]\]/;

export const noteLinkSyntax: MarkdownConfig = {
  defineNodes: ["NoteLink"],
  parseInline: [
    {
      name: "NoteLink",
      before: "Link",
      parse(cx, next, pos) {
        if (next !== BRACKET || cx.char(pos + 1) !== BRACKET) return -1;
        const inside = INSIDE.exec(cx.slice(pos + OPEN_LENGTH, cx.end))?.[0];
        if (!inside?.trim()) return -1;
        return cx.addElement(cx.elt("NoteLink", pos, pos + OPEN_LENGTH + inside.length));
      },
    },
  ],
};

export type NoteLinkParts = {
  /** The note it points to, without the part of the note ("#…"). */
  target: string;
  /** Where the shown text starts, inside the link. */
  shownFrom: number;
};

/** The parts of a whole link, brackets included. */
export function noteLinkParts(link: string): NoteLinkParts {
  const inside = link.slice(OPEN_LENGTH, -OPEN_LENGTH);
  const bar = inside.indexOf("|");
  const address = bar === -1 ? inside : inside.slice(0, bar);
  return {
    target: address.split("#")[0]?.trim() ?? "",
    shownFrom: OPEN_LENGTH + (bar === -1 ? 0 : bar + 1),
  };
}

/** What the app does for the editor. */
export type EditorHost = {
  /** Whether the note a link points to exists. */
  noteExists: (target: string) => boolean;
  openNote: (target: string) => void;
  /** Copies through the core (rule Z9). */
  copy: (text: string) => void;
};

const NOTHING: EditorHost = {
  noteExists: () => true,
  openNote: () => {},
  copy: () => {},
};

export const editorHost = Facet.define<EditorHost, EditorHost>({
  combine: (hosts) => hosts[0] ?? NOTHING,
});
