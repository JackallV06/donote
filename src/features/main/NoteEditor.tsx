/**
 * The open note (App-13). Read-only until the app can save (story 0.3-04):
 * nothing typed here could be kept (CLAUDE.md, rule 5).
 */
import { useEffect, useRef } from "react";
import type { EditorView } from "@codemirror/view";
import type { ListedNote } from "../../ipc/bindings";
import { createEditor } from "../../editor/createEditor";
import { t } from "../../i18n";
import { changedAt, elapsed, shortDate } from "./model";

function editedText(at: number, now: number): string {
  const time = elapsed(at, now);
  if (time) return t("main.editedAgo", { time });
  const date = shortDate(at, now);
  if (date === "") return "";
  return date === "Ontem" ? t("main.editedYesterday") : t("main.editedOn", { date });
}

export function NoteEditor({
  note,
  body,
  now,
}: {
  note: ListedNote;
  body: string | null;
  now: number;
}) {
  return (
    <div className="scroll" data-note-scroll tabIndex={-1}>
      <article className="art">
        <h1 className={note.title ? "h1n" : "h1n untitled"}>{note.title || t("main.untitled")}</h1>
        <div className="edited">{editedText(changedAt(note), now)}</div>
        {body !== null && <Body key={note.path} label={note.title} text={body} />}
      </article>
    </div>
  );
}

function Body({ label, text }: { label: string; text: string }) {
  const parent = useRef<HTMLDivElement>(null);
  const editor = useRef<EditorView | null>(null);
  const first = useRef({ text, label });

  useEffect(() => {
    if (!parent.current) return;
    const view = createEditor(parent.current, first.current.text, {
      readOnly: true,
      label: first.current.label,
    });
    editor.current = view;
    return () => {
      view.destroy();
      editor.current = null;
    };
  }, []);

  // The note changed in the Nextcloud: the text changes in place, so the
  // scroll stays where it was.
  useEffect(() => {
    const view = editor.current;
    if (!view || view.state.doc.eq(view.state.toText(text))) return;
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
  }, [text]);

  return <div ref={parent} className="body" />;
}
