/**
 * List of notes of the selected view (App-13, docs/06 "Item da lista de
 * notas"). Only the visible lines exist in the page, so a thousand notes cost
 * the same as ten.
 */
import { useEffect, useRef, type ElementType, type KeyboardEvent } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { FileText } from "lucide-react";
import type { ListedNote } from "../../ipc/bindings";
import { t } from "../../i18n";
import { changedAt, shortDate, type View } from "./model";

/** Height of a line with two lines of text, before it is measured. */
const ESTIMATED = 106;
const GAP = 2;
const SKELETONS = 5;

export function countText(count: number): string {
  return count === 1
    ? t("main.count.one")
    : t("main.count.many", { count: count.toLocaleString("pt-BR") });
}

export function NoteList({
  notes,
  view,
  selected,
  now,
  emptyText,
  onOpen,
  onEnter,
  Title = "h2",
}: {
  /** null while the local copy is being read. */
  notes: ListedNote[] | null;
  view: View;
  selected: string | null;
  now: number;
  emptyText: string | null;
  onOpen: (path: string, how: "pointer" | "keyboard") => void;
  /** Enter: goes on to the editor. */
  onEnter: () => void;
  Title?: ElementType;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const items = notes ?? [];
  // The React Compiler is not in use; the hook's functions are not memoized.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtual = useVirtualizer({
    count: items.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => ESTIMATED,
    getItemKey: (i) => items[i]?.path ?? i,
    gap: GAP,
    overscan: 6,
  });
  const at = items.findIndex((n) => n.path === selected);

  const viewKey = view.kind === "all" ? "" : view.path;
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
  }, [viewKey]);

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      if (at !== -1) onEnter();
      return;
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    e.preventDefault();
    const next = at === -1 ? 0 : at + step;
    const note = items[next];
    if (!note) return;
    onOpen(note.path, "keyboard");
    virtual.scrollToIndex(next);
  }

  const parts = view.kind === "notebook" ? view.path.split("/") : [];
  const parent = parts[parts.length - 2];
  const count = countText(items.length);
  return (
    <>
      <div className="lh">
        <Title>{parts[parts.length - 1] ?? t("main.allNotes")}</Title>
        {notes && <div className="sub">{parent ? t("main.inside", { parent, count }) : count}</div>}
      </div>
      {notes === null && (
        <div className="skeletons" aria-hidden>
          {Array.from({ length: SKELETONS }, (_, i) => (
            <div key={i} />
          ))}
        </div>
      )}
      {emptyText && (
        <div className="empty">
          <FileText size={26} strokeWidth={1.5} aria-hidden />
          <p>{emptyText}</p>
        </div>
      )}
      <div
        ref={scroller}
        className="items"
        role="listbox"
        aria-label={t("main.notes")}
        aria-activedescendant={at === -1 ? undefined : `note-${at}`}
        tabIndex={0}
        hidden={items.length === 0}
        onKeyDown={onKeyDown}
      >
        <div className="items-all" role="presentation" style={{ height: virtual.getTotalSize() }}>
          {virtual.getVirtualItems().map((line) => {
            const note = items[line.index];
            if (!note) return null;
            return (
              <div
                key={line.key}
                ref={virtual.measureElement}
                data-index={line.index}
                id={`note-${line.index}`}
                role="option"
                aria-selected={line.index === at}
                aria-setsize={items.length}
                aria-posinset={line.index + 1}
                className={line.index === at ? "item on" : "item"}
                style={{ top: line.start }}
                onClick={() => onOpen(note.path, "pointer")}
              >
                <span className="t">{note.title || t("main.untitled")}</span>
                {note.snippet && <span className="snip">{note.snippet}</span>}
                <span className="meta">{shortDate(changedAt(note), now)}</span>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
