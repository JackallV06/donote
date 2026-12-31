/** Sidebar of the main screen (App-13): views, notebooks and the account. */
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { FileText, Plus, Settings } from "lucide-react";
import { commands, type Listing } from "../../ipc/bindings";
import { t } from "../../i18n";
import { altShortcut, shortcut } from "../../lib/platform";
import { WindowDrag } from "../../components/WindowDrag";
import { clampSidebar, contentsOf, SIDEBAR, type View } from "./model";
import { DeleteNotebookDialog, MoveNotebookDialog } from "./NotebookDialogs";
import { NotebookTree, type Naming, type NotebookActions } from "./NotebookTree";
import { useMain } from "./store";

const HTTPS = "https://";
/** Pixels each arrow key moves the border. */
const KEY_STEP = 8;

export function Sidebar({
  listing,
  view,
  expanded,
  server,
  folder,
  width,
  onSelect,
  onToggle,
  onResize,
  naming,
  onNaming,
}: {
  listing: Listing | null;
  view: View;
  expanded: ReadonlySet<string>;
  server: string;
  folder: string;
  width: number;
  onSelect: (view: View) => void;
  onToggle: (path: string) => void;
  onResize: (width: number) => void;
  naming: Naming | null;
  onNaming: (naming: Naming | null) => void;
}) {
  const { createNotebook, renameNotebook, moveNotebook, trashNotebook } = useMain.getState();
  const settingsLabel = t("main.settingsHint", { shortcut: shortcut(",") });
  const newLabel = t("notebook.newHint", { shortcut: altShortcut("N") });
  const [refocus, setRefocus] = useState<{ path: string } | null>(null);
  const [dialog, setDialog] = useState<{ kind: "move" | "delete"; path: string } | null>(null);

  /** The line of the notebook takes the focus back, wherever it is now. */
  const focusOn = (path: string | null) => {
    if (path) setRefocus({ path });
  };
  const actions: NotebookActions = {
    onSelect: (path) => onSelect({ kind: "notebook", path }),
    onToggle,
    onNaming,
    onNamingCancelled: focusOn,
    onCreate: (parent, name) => void createNotebook(parent, name).then(focusOn),
    onRename: (path, name) => void renameNotebook(path, name).then((now) => focusOn(now ?? path)),
    onMove: (path, drop) => void moveNotebook(path, drop.parent, drop.order),
    onAskMove: (path) => setDialog({ kind: "move", path }),
    onAskDelete: (path) => {
      const { notes, inside } = listing ? contentsOf(listing, path) : { notes: 0, inside: [] };
      // Nothing in it, nothing to ask (docs/07, principle 3).
      if (notes === 0 && inside.length === 0) void trashNotebook(path);
      else setDialog({ kind: "delete", path });
    },
  };
  return (
    <nav className="side" aria-label={t("main.navigation")} style={{ width }}>
      <WindowDrag className="side-drag" />
      <button
        type="button"
        className={view.kind === "all" ? "nav on" : "nav"}
        aria-current={view.kind === "all" ? "true" : undefined}
        onClick={() => onSelect({ kind: "all" })}
      >
        <FileText size={16} strokeWidth={1.5} aria-hidden />
        <span className="name">{t("main.allNotes")}</span>
        <span className="cnt">{listing?.notes.length.toLocaleString("pt-BR") ?? ""}</span>
      </button>
      <div className="side-scroll">
        <div className="sect">
          <span className="name" id="notebooks">
            {t("main.notebooks")}
          </span>
          <button
            type="button"
            className="ib"
            aria-label={newLabel}
            title={newLabel}
            onClick={() => onNaming({ kind: "new", parent: "" })}
          >
            <Plus size={15} strokeWidth={1.5} aria-hidden />
          </button>
        </div>
        {listing && (
          <NotebookTree
            listing={listing}
            selected={view.kind === "notebook" ? view.path : null}
            expanded={expanded}
            naming={naming}
            refocus={refocus}
            actions={actions}
          />
        )}
      </div>
      <div className="side-foot">
        <div className="account">
          <div className="host">
            {server.startsWith(HTTPS) ? server.slice(HTTPS.length) : server}
          </div>
          <div className="place">{t("main.folder", { folder })}</div>
        </div>
        <button
          type="button"
          className="ib"
          aria-label={settingsLabel}
          title={settingsLabel}
          onClick={() => void commands.settingsOpen()}
        >
          <Settings size={17} strokeWidth={1.5} aria-hidden />
        </button>
      </div>
      <Resizer width={width} onResize={onResize} />
      {listing && dialog?.kind === "move" && (
        <MoveNotebookDialog
          listing={listing}
          path={dialog.path}
          onMove={(parent) => {
            void moveNotebook(dialog.path, parent, null).then(focusOn);
          }}
          onClose={() => {
            setDialog(null);
            focusOn(dialog.path);
          }}
        />
      )}
      {listing && dialog?.kind === "delete" && (
        <DeleteNotebookDialog
          listing={listing}
          path={dialog.path}
          onDelete={() => void trashNotebook(dialog.path)}
          onClose={() => {
            setDialog(null);
            focusOn(dialog.path);
          }}
        />
      )}
    </nav>
  );
}

/** The right border: drag it, or use the arrows; double click resets it. */
function Resizer({ width, onResize }: { width: number; onResize: (width: number) => void }) {
  const start = useRef<{ x: number; width: number } | null>(null);

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { x: e.clientX, width };
  }
  function onPointerMove(e: PointerEvent) {
    if (start.current) onResize(clampSidebar(start.current.width + e.clientX - start.current.x));
  }
  function onKeyDown(e: KeyboardEvent) {
    const step = { ArrowLeft: -KEY_STEP, ArrowRight: KEY_STEP }[e.key];
    if (step) onResize(clampSidebar(width + step));
  }
  const stop = () => {
    start.current = null;
  };
  return (
    <div
      className="side-resizer"
      role="separator"
      aria-orientation="vertical"
      aria-label={t("main.sidebarWidth")}
      aria-valuemin={SIDEBAR.min}
      aria-valuemax={SIDEBAR.max}
      aria-valuenow={width}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={stop}
      onPointerCancel={stop}
      onDoubleClick={() => onResize(SIDEBAR.initial)}
      onKeyDown={onKeyDown}
    />
  );
}
