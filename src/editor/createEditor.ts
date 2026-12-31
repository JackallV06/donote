/**
 * The note editor: CodeMirror 6 with Markdown and the live preview
 * (story 0.1-09). Everything stays in memory: CodeMirror keeps no copy
 * anywhere else (rule 1; the canary covers the webview).
 */
import { EditorState } from "@codemirror/state";
import { EditorView, keymap, drawSelection } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { livePreview } from "./livePreview";
import "./editor.css";

/** What the CSP accepts for the styles CodeMirror adds to the page. */
function styleNonce(): string {
  return document.querySelector("style")?.nonce ?? "";
}

export function createEditor(
  parent: HTMLElement,
  doc: string,
  { readOnly = false, label = "" }: { readOnly?: boolean; label?: string } = {},
): EditorView {
  return new EditorView({
    parent,
    state: EditorState.create({
      doc,
      extensions: [
        history(),
        drawSelection(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        markdown({ base: markdownLanguage }),
        EditorView.lineWrapping,
        livePreview,
        EditorView.cspNonce.of(styleNonce()),
        EditorView.contentAttributes.of({ "aria-label": label }),
        readOnly ? [EditorState.readOnly.of(true), EditorView.editable.of(false)] : [],
      ],
    }),
  });
}
