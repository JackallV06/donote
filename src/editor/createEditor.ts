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

export function createEditor(parent: HTMLElement, doc: string): EditorView {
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
      ],
    }),
  });
}
