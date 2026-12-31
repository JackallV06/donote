/**
 * The notebook tree of the sidebar (docs/06, "Itens da barra lateral"): one Tab
 * stop and the Tree View keys (docs/07), the menu of each notebook, renaming in
 * place and dragging.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import * as ContextMenu from "@radix-ui/react-context-menu";
import { ChevronRight, FolderInput, FolderPlus, PencilLine, Trash2 } from "lucide-react";
import type { Listing } from "../../ipc/bindings";
import { t } from "../../i18n";
import { dropOf, plain, visibleTree, type Drop, type DropZone, type TreeItem } from "./model";

/** What is being named: a notebook that exists, or a new one in `parent`. */
export type Naming = { kind: "rename"; path: string } | { kind: "new"; parent: string };

export interface NotebookActions {
  onSelect: (path: string) => void;
  onToggle: (path: string) => void;
  onNaming: (naming: Naming | null) => void;
  /** The field closed without a new name. */
  onNamingCancelled: (path: string) => void;
  onCreate: (parent: string, name: string) => void;
  onRename: (path: string, name: string) => void;
  onMove: (path: string, drop: Drop) => void;
  onAskMove: (path: string) => void;
  onAskDelete: (path: string) => void;
}

interface Drag {
  path: string;
  name: string;
  x: number;
  y: number;
  over: string | null;
  zone: DropZone;
  drop: Drop | null;
}

/** Pixels the pointer moves before a click becomes a drag. */
const DRAG_START = 5;
/** The top and the bottom quarter of a line drop beside it. */
const EDGE = 0.25;
/** Letters typed within this time make one search. */
const TYPING_MS = 700;
const INDENT = 18;
const icon = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

const lineOf = (path: string) =>
  document.querySelector<HTMLElement>(`[data-notebook="${CSS.escape(path)}"]`);

export function NotebookTree({
  listing,
  selected,
  expanded,
  naming,
  refocus,
  actions,
}: {
  listing: Listing;
  selected: string | null;
  expanded: ReadonlySet<string>;
  naming: Naming | null;
  /** The notebook that takes the focus back after a field or a dialog. */
  refocus: { path: string } | null;
  actions: NotebookActions;
}) {
  const items = visibleTree(listing, expanded);
  const [focused, setFocused] = useState<string | null>(null);
  const typed = useRef({ text: "", at: 0 });
  const { drag, justDragged, dragHandlers } = useNotebookDrag(listing, actions.onMove);
  /** The one line Tab reaches. */
  const stop =
    items.find((i) => i.path === focused) ?? items.find((i) => i.path === selected) ?? items[0];

  useEffect(() => {
    if (refocus) lineOf(refocus.path)?.focus();
  }, [refocus]);

  const focus = (item: TreeItem | undefined) => {
    if (item) lineOf(item.path)?.focus();
  };

  function onKeyDown(event: KeyboardEvent, item: TreeItem) {
    if (event.target !== event.currentTarget) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const at = items.indexOf(item);
    const isOpen = expanded.has(item.path);
    const keys: Record<string, () => void> = {
      ArrowDown: () => focus(items[at + 1]),
      ArrowUp: () => focus(items[at - 1]),
      Home: () => focus(items[0]),
      End: () => focus(items[items.length - 1]),
      Enter: () => actions.onSelect(item.path),
      F2: () => actions.onNaming({ kind: "rename", path: item.path }),
      ArrowRight: () => {
        if (!item.hasChildren) return;
        if (isOpen) focus(items[at + 1]);
        else actions.onToggle(item.path);
      },
      ArrowLeft: () => {
        if (item.hasChildren && isOpen) actions.onToggle(item.path);
        else focus(items.find((i) => i.path === item.parent));
      },
    };
    const run = keys[event.key];
    if (run) {
      event.preventDefault();
      run();
      return;
    }
    if (event.key.length !== 1 || event.key === " ") return;
    const now = event.timeStamp;
    const fresh = now - typed.current.at > TYPING_MS;
    const text = plain((fresh ? "" : typed.current.text) + event.key);
    typed.current = { text, at: now };
    // A new search starts after this line; more letters may stay on it.
    const from = text.length === 1 ? at + 1 : at;
    const round = [...items.slice(from), ...items.slice(0, from)];
    focus(round.find((i) => plain(i.name).startsWith(text)));
  }

  const newField = (parent: string, level: number) =>
    naming?.kind === "new" &&
    naming.parent === parent && (
      <NameField
        level={level}
        arrowRoom={items.some((i) => i.parent === parent && i.arrowRoom)}
        initial={t("notebook.new")}
        onDone={(name) => {
          actions.onNaming(null);
          if (name === null) actions.onNamingCancelled(parent);
          else actions.onCreate(parent, name);
        }}
      />
    );

  return (
    <>
      <div role="tree" aria-labelledby="notebooks">
        {items.map((item) => {
          if (naming?.kind === "rename" && naming.path === item.path) {
            return (
              <div key={item.path} role="none">
                <NameField
                  level={item.level}
                  arrowRoom={item.arrowRoom}
                  initial={item.name}
                  onDone={(name) => {
                    actions.onNaming(null);
                    if (name === null || name === item.name) actions.onNamingCancelled(item.path);
                    else actions.onRename(item.path, name);
                  }}
                />
              </div>
            );
          }
          const over = drag?.over === item.path && drag.drop ? drag.zone : undefined;
          return (
            <div key={item.path} role="none">
              <ContextMenu.Root modal={false}>
                <ContextMenu.Trigger asChild>
                  <div
                    role="treeitem"
                    data-notebook={item.path}
                    data-own-menu
                    data-drop={over}
                    aria-level={item.level}
                    aria-selected={selected === item.path}
                    aria-expanded={item.hasChildren ? expanded.has(item.path) : undefined}
                    className={selected === item.path ? "nav on" : "nav"}
                    style={{ paddingLeft: 10 + (item.level - 1) * INDENT }}
                    tabIndex={item === stop ? 0 : -1}
                    onFocus={() => setFocused(item.path)}
                    onClick={() => {
                      if (!justDragged()) actions.onSelect(item.path);
                    }}
                    onKeyDown={(e) => onKeyDown(e, item)}
                    {...dragHandlers(item)}
                  >
                    {item.hasChildren ? (
                      <ChevronRight
                        className="chev"
                        size={12}
                        strokeWidth={1.5}
                        aria-hidden
                        onClick={(e) => {
                          e.stopPropagation();
                          actions.onToggle(item.path);
                        }}
                      />
                    ) : (
                      item.arrowRoom && <span className="chev-space" />
                    )}
                    <span className="name">{item.name}</span>
                    <span className="cnt">{item.count.toLocaleString("pt-BR")}</span>
                  </div>
                </ContextMenu.Trigger>
                <NotebookMenu item={item} actions={actions} />
              </ContextMenu.Root>
              {newField(item.path, item.level + 1)}
            </div>
          );
        })}
        {newField("", 1)}
      </div>
      {drag &&
        createPortal(
          <div className="drag-ghost" aria-hidden style={{ left: drag.x, top: drag.y }}>
            {drag.name}
          </div>,
          document.body,
        )}
    </>
  );
}

/** The menu of a notebook (Comp-25), without what does not work yet (D77). */
function NotebookMenu({ item, actions }: { item: TreeItem; actions: NotebookActions }) {
  // The name field and the dialogs take the focus themselves.
  const keepFocus = useRef(false);
  const taking = (run: () => void) => () => {
    keepFocus.current = true;
    run();
  };
  return (
    <ContextMenu.Portal>
      <ContextMenu.Content
        className="pop menu"
        onCloseAutoFocus={(e) => {
          if (keepFocus.current) e.preventDefault();
          keepFocus.current = false;
        }}
      >
        <ContextMenu.Item
          className="mi"
          onSelect={taking(() => actions.onNaming({ kind: "new", parent: item.path }))}
        >
          <FolderPlus {...icon} />
          {t("notebook.newInside")}
        </ContextMenu.Item>
        <ContextMenu.Separator className="msep" />
        <ContextMenu.Item
          className="mi"
          onSelect={taking(() => actions.onNaming({ kind: "rename", path: item.path }))}
        >
          <PencilLine {...icon} />
          {t("notebook.rename")}
        </ContextMenu.Item>
        <ContextMenu.Item className="mi" onSelect={taking(() => actions.onAskMove(item.path))}>
          <FolderInput {...icon} />
          {t("notebook.move")}
        </ContextMenu.Item>
        <ContextMenu.Separator className="msep" />
        <ContextMenu.Item className="mi d" onSelect={taking(() => actions.onAskDelete(item.path))}>
          <Trash2 {...icon} />
          {t("notebook.delete")}
        </ContextMenu.Item>
      </ContextMenu.Content>
    </ContextMenu.Portal>
  );
}

/** Enter or leaving the field confirms, Esc cancels; an empty name too. */
function NameField({
  level,
  arrowRoom,
  initial,
  onDone,
}: {
  level: number;
  /** Keeps the name where it was, beside the ones with an arrow. */
  arrowRoom: boolean;
  initial: string;
  onDone: (name: string | null) => void;
}) {
  const field = useRef<HTMLInputElement>(null);
  const finished = useRef(false);
  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);
  const finish = (confirm: boolean) => {
    if (finished.current) return;
    finished.current = true;
    onDone((confirm && field.current?.value.trim()) || null);
  };
  return (
    <div className="nav naming" style={{ paddingLeft: 10 + (level - 1) * INDENT }}>
      {arrowRoom && <span className="chev-space" />}
      <input
        ref={field}
        defaultValue={initial}
        aria-label={t("notebook.name")}
        autoComplete="off"
        spellCheck={false}
        onBlur={() => finish(true)}
        onKeyDown={(e) => {
          if (e.key !== "Enter" && e.key !== "Escape") return;
          if (e.nativeEvent.isComposing) return;
          e.preventDefault();
          e.stopPropagation();
          finish(e.key === "Enter");
        }}
      />
    </div>
  );
}

/** Dragging with the pointer: over a notebook, or between two (docs/07). */
function useNotebookDrag(listing: Listing, onMove: NotebookActions["onMove"]) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const start = useRef<{ item: TreeItem; x: number; y: number } | null>(null);
  const ended = useRef(0);

  const stop = () => {
    start.current = null;
    setDrag(null);
  };

  const active = drag !== null;
  useEffect(() => {
    if (!active) return;
    const cancel = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      stop();
    };
    window.addEventListener("keydown", cancel, true);
    return () => window.removeEventListener("keydown", cancel, true);
  }, [active]);

  function place(e: PointerEvent, item: TreeItem): Drag {
    const line = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest<HTMLElement>("[data-notebook]");
    const over = line?.dataset.notebook ?? null;
    let zone: DropZone = "inside";
    if (line) {
      const box = line.getBoundingClientRect();
      const at = (e.clientY - box.top) / box.height;
      if (at < EDGE) zone = "before";
      else if (at > 1 - EDGE && line.getAttribute("aria-expanded") !== "true") zone = "after";
    }
    const drop = over === null ? null : dropOf(listing, item.path, over, zone);
    return { path: item.path, name: item.name, x: e.clientX, y: e.clientY, over, zone, drop };
  }

  const dragHandlers = (item: TreeItem) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button === 0 && e.pointerType !== "touch")
        start.current = { item, x: e.clientX, y: e.clientY };
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const from = start.current;
      if (!from) return;
      if (!drag) {
        if (Math.hypot(e.clientX - from.x, e.clientY - from.y) < DRAG_START) return;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      setDrag(place(e, from.item));
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const from = start.current;
      if (from && drag) {
        ended.current = e.timeStamp;
        const { drop } = place(e, from.item);
        if (drop) onMove(from.item.path, drop);
      }
      stop();
    },
    onPointerCancel: stop,
  });

  /** The click that ends a drag does not open the notebook. */
  const justDragged = () => performance.now() - ended.current < 50;

  return { drag, justDragged, dragHandlers };
}
