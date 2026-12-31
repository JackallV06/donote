/**
 * The open note (App-13). Read-only until the app can save (story 0.3-04):
 * nothing typed here could be kept (CLAUDE.md, rule 5).
 */
import { useEffect, useRef } from "react";
import type { EditorView } from "@codemirror/view";
import type { ListedNote } from "../../ipc/bindings";
import { createEditor, setHost } from "../../editor/createEditor";
import type { EditorHost } from "../../editor/noteLinks";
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
  host,
}: {
  note: ListedNote;
  body: string | null;
  now: number;
  host: EditorHost;
}) {
  return (
    <div className="scroll" data-note-scroll tabIndex={-1}>
      <article className="art">
        <h1 className={note.title ? "h1n" : "h1n untitled"}>{note.title || t("main.untitled")}</h1>
        <div className="edited">{editedText(changedAt(note), now)}</div>
        {body !== null && <Body key={note.path} label={note.title} text={body} host={host} />}
      </article>
    </div>
  );
}

function Body({ label, text, host }: { label: string; text: string; host: EditorHost }) {
  const parent = useRef<HTMLDivElement>(null);
  const editor = useRef<EditorView | null>(null);
  const first = useRef({ text, label, host });

  useEffect(() => {
    if (!parent.current) return;
    const view = createEditor(parent.current, first.current.text, {
      readOnly: true,
      label: first.current.label,
      host: first.current.host,
    });
    editor.current = view;
    return () => {
      view.destroy();
      editor.current = null;
    };
  }, []);

  // A note was created, renamed or deleted: links may lead somewhere else.
  useEffect(() => {
    if (editor.current) setHost(editor.current, host);
  }, [host]);

  // The note changed in the Nextcloud: the text changes in place, so the
  // scroll stays where it was.
  useEffect(() => {
    const view = editor.current;
    if (!view || view.state.doc.eq(view.state.toText(text))) return;
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
  }, [text]);

  return <div ref={parent} className="body" />;
}
