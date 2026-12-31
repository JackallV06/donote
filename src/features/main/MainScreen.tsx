/**
 * Main screen (App-13 and App-14; story 0.3-01): sidebar, list and editor.
 * What does not work yet is not shown (D77).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { FileText, PanelLeft } from "lucide-react";
import { commands } from "../../ipc/bindings";
import { t } from "../../i18n";
import { withViewTransition } from "../../lib/motion";
import { hasCommand, hasCommandAlt, isMac, shortcut } from "../../lib/platform";
import { WindowDrag } from "../../components/WindowDrag";
import { FolderStep } from "../firstUse/steps/FolderStep";
import type { EditorHost } from "../../editor/noteLinks";
import { linkedNote, listFits, notesOf, SIDEBAR } from "./model";
import { NoteEditor } from "./NoteEditor";
import { NoteList } from "./NoteList";
import type { Naming } from "./NotebookTree";
import { Sidebar } from "./Sidebar";
import { StatusBar, SyncBanner, useNow } from "./SyncStatus";
import { useMain } from "./store";
import "./main.css";

const MINUTE = 60_000;

function useWindowWidth(): number {
  const [width, setWidth] = useState(window.innerWidth);
  useEffect(() => {
    const update = () => setWidth(window.innerWidth);
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return width;
}

export function MainScreen({
  server,
  folder,
  onFolderChanged,
}: {
  server: string;
  folder: string;
  onFolderChanged: () => void;
}) {
  const { listing, sync, view, expanded, note } = useMain();
  const { start, reset, login, selectView, toggleNotebook, openNote } = useMain.getState();
  const root = useRef<HTMLDivElement>(null);
  const now = useNow(MINUTE);
  const windowWidth = useWindowWidth();
  const [sidebarWidth, setSidebarWidth] = useState(SIDEBAR.initial);
  const [sidebarShown, setSidebarShown] = useState(true);
  const [focusMode, setFocusMode] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [naming, setNaming] = useState<Naming | null>(null);
  const [choosingFolder, setChoosingFolder] = useState(false);

  useEffect(() => {
    void start();
    return reset;
  }, [start, reset]);

  // Back at the window after the connection failed: try again.
  useEffect(() => {
    const retry = () => {
      const { sync: last } = useMain.getState();
      if (last.state === "failed" && last.error.kind === "NoConnection") void start();
    };
    window.addEventListener("focus", retry);
    window.addEventListener("online", retry);
    return () => {
      window.removeEventListener("focus", retry);
      window.removeEventListener("online", retry);
    };
  }, [start]);

  const openPath = note?.path ?? "";
  const host = useMemo<EditorHost>(() => {
    const find = (target: string) => linkedNote(listing?.notes ?? [], target, openPath);
    return {
      noteExists: (target) => find(target) !== null,
      openNote: (target) => {
        const path = find(target);
        if (path !== null) void openNote(path);
      },
      copy: (text) => void commands.clipboardCopyText(text).catch(() => {}),
    };
  }, [listing, openPath, openNote]);

  const showSidebar = sidebarShown && !focusMode;
  const fits = listFits(windowWidth, showSidebar ? sidebarWidth : 0);
  const showList = fits && !focusMode;
  const drawerOpen = drawer && !fits && !focusMode;

  const focusOn = (selector: string) => root.current?.querySelector<HTMLElement>(selector)?.focus();

  useEffect(() => {
    const focusEditor = () => focusOn("[data-note-scroll]");
    const actions: Record<string, () => void> = {
      Comma: () => void commands.settingsOpen(),
      Backslash: () => withViewTransition(() => setSidebarShown((on) => !on)),
      Digit1: () => focusOn(".side .nav.on") ?? focusOn(".side .nav"),
      Digit2: () => (fits ? focusOn(".items") : setDrawer(true)),
      Digit3: focusEditor,
    };
    const toggleFocus = () => withViewTransition(() => setFocusMode((on) => !on), "vt-focus");
    const newNotebook = () => {
      setFocusMode(false);
      setSidebarShown(true);
      setNaming({ kind: "new", parent: "" });
    };
    const onKeyDown = (event: KeyboardEvent) => {
      // By the physical key (D45); the ABNT2 keyboard has a second backslash.
      const code = event.code === "IntlBackslash" ? "Backslash" : event.code;
      let action: (() => void) | undefined;
      if (hasCommand(event)) action = actions[code];
      else if (hasCommand(event, true) && code === "Backslash") action = toggleFocus;
      else if (hasCommandAlt(event) && code === "KeyN") action = newNotebook;
      else if (event.key === "Escape" && focusMode && !event.defaultPrevented) action = toggleFocus;
      if (!action) return;
      event.preventDefault();
      if (!event.repeat) action();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fits, focusMode]);

  const notes = useMemo(() => (listing ? notesOf(listing, view) : null), [listing, view]);
  const open = note && listing?.notes.find((n) => n.path === note.path);

  if (choosingFolder) {
    return (
      <div className="ob">
        <WindowDrag />
        <FolderStep
          server={server}
          setServer={() => undefined}
          back={() => setChoosingFolder(false)}
          next={onFolderChanged}
        />
      </div>
    );
  }

  let emptyText: string | null = null;
  if (notes?.length === 0) {
    if (view.kind === "notebook") emptyText = t("main.empty.notebook");
    // Only when the Nextcloud confirms there is nothing to bring.
    else if (sync.state === "saved") emptyText = t("main.empty.folder");
  }
  const list = {
    notes,
    view,
    selected: note?.path ?? null,
    now,
    emptyText,
    onEnter: () => {
      setDrawer(false);
      focusOn("[data-note-scroll]");
    },
    onOpen: (path: string, how: "pointer" | "keyboard") => {
      if (how === "pointer") setDrawer(false);
      void openNote(path);
    },
  };
  const crumbs = open && open.notebook !== "" ? open.notebook.split("/") : [];
  const dragRegion = isMac ? { "data-tauri-drag-region": true } : {};

  return (
    <div
      ref={root}
      className="app"
      data-mac={isMac || undefined}
      data-first={showSidebar ? "side" : showList ? "list" : "editor"}
    >
      {showSidebar && (
        <Sidebar
          listing={listing}
          view={view}
          expanded={expanded}
          server={server}
          folder={folder}
          width={sidebarWidth}
          onSelect={(next) => {
            selectView(next);
            // Without its own column, the list opens to show the choice.
            if (!fits) setDrawer(true);
          }}
          onToggle={toggleNotebook}
          onResize={setSidebarWidth}
          naming={naming}
          onNaming={setNaming}
        />
      )}
      {showList && (
        <section className="list" aria-label={t("main.notes")}>
          {!showSidebar && <WindowDrag className="side-drag" />}
          <NoteList {...list} />
        </section>
      )}
      <main className="main">
        <div className="tb" {...dragRegion}>
          {!fits && !focusMode && (
            <button
              type="button"
              className="ib show-list"
              aria-label={t("main.showList")}
              title={t("main.showList")}
              aria-expanded={drawerOpen}
              onClick={() => setDrawer((on) => !on)}
            >
              <PanelLeft size={17} strokeWidth={1.5} aria-hidden />
            </button>
          )}
          {crumbs.map((name, i) => (
            <span key={i} className="crumb">
              {name}
            </span>
          ))}
        </div>
        <SyncBanner
          sync={sync}
          server={server}
          folder={folder}
          onRetry={() => void start()}
          onLogin={() => void login(server)}
          onChooseFolder={() => setChoosingFolder(true)}
        />
        {open ? (
          <NoteEditor key={open.path} note={open} body={note.body} now={now} host={host} />
        ) : (
          <div className="empty no-note">
            {listing && (
              <>
                <FileText size={26} strokeWidth={1.5} aria-hidden />
                <p>{t("main.empty.editor", { shortcut: shortcut("N") })}</p>
              </>
            )}
          </div>
        )}
        <StatusBar sync={sync} notes={listing?.notes.length ?? 0} pending={listing?.pending ?? 0} />
      </main>
      {!fits && !focusMode && (
        <div
          className="list-overlay"
          data-state={drawerOpen ? "open" : "closed"}
          style={{ left: showSidebar ? sidebarWidth : 0 }}
        />
      )}
      <Dialog.Root open={drawerOpen} onOpenChange={setDrawer} modal={false}>
        <Dialog.Content
          className="list-drawer"
          aria-describedby={undefined}
          style={{ left: showSidebar ? sidebarWidth : 0 }}
          onInteractOutside={(e) => {
            // The button closes it by itself; the sidebar changes what it shows.
            const target = e.target as HTMLElement;
            if (target.closest(".show-list, .side")) e.preventDefault();
          }}
        >
          <NoteList {...list} Title={Dialog.Title} />
        </Dialog.Content>
      </Dialog.Root>
    </div>
  );
}
