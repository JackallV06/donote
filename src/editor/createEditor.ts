/**
 * The note editor: CodeMirror 6 with Markdown and the live preview
 * (story 0.1-09). Everything stays in memory: CodeMirror keeps no copy
 * anywhere else (rule 1; the canary covers the webview).
 */
import { Compartment, EditorState } from "@codemirror/state";
import { EditorView, keymap, drawSelection } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { syntaxHighlighting } from "@codemirror/language";
import { languages } from "@codemirror/language-data";
import { tagHighlighter, tags } from "@lezer/highlight";
import { livePreview } from "./livePreview";
import { type EditorHost, editorHost, noteLinkSyntax } from "./noteLinks";
import "./editor.css";

/** Highlighted code uses only the text colors (Comp-23). */
const codeColors = tagHighlighter([
  { tag: tags.keyword, class: "cm-md-keyword" },
  { tag: tags.comment, class: "cm-md-comment" },
]);

const hostSlot = new Compartment();

/** Gives the editor a new version of what the app does for it. */
export function setHost(view: EditorView, host: EditorHost): void {
  view.dispatch({ effects: hostSlot.reconfigure(editorHost.of(host)) });
}

/** What the CSP accepts for the styles CodeMirror adds to the page. */
function styleNonce(): string {
  return document.querySelector("style")?.nonce ?? "";
}

export function createEditor(
  parent: HTMLElement,
  doc: string,
  {
    readOnly = false,
    label = "",
    host,
  }: { readOnly?: boolean; label?: string; host?: EditorHost } = {},
): EditorView {
  return new EditorView({
    parent,
    state: EditorState.create({
      doc,
      extensions: [
        history(),
        drawSelection(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        // The language of a block of code is loaded from the app when it appears.
        markdown({
          base: markdownLanguage,
          extensions: noteLinkSyntax,
          codeLanguages: languages,
        }),
        syntaxHighlighting(codeColors),
        hostSlot.of(host ? editorHost.of(host) : []),
        EditorView.lineWrapping,
        livePreview,
        EditorView.cspNonce.of(styleNonce()),
        EditorView.contentAttributes.of({ "aria-label": label }),
        readOnly ? [EditorState.readOnly.of(true), EditorView.editable.of(false)] : [],
      ],
    }),
  });
}
