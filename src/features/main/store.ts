/**
 * State of the main screen: the listing of the local copy, the note shown and
 * how the exchange with the Nextcloud is going. Only in memory (rule 1).
 */
import { create } from "zustand";
import { Channel } from "@tauri-apps/api/core";
import {
  commands,
  type Listing,
  type LoginError,
  type NotebookChange,
  type Progress,
  type SyncError,
} from "../../ipc/bindings";
import { localTimestamp, parentOf, remap, visibleTree, withAncestors, type View } from "./model";

export type Sync =
  | { state: "starting" }
  | { state: "downloading"; progress: Progress }
  | { state: "sending" }
  | { state: "saved"; at: number }
  | { state: "failed"; error: SyncError }
  | { state: "loggedOut" };

export interface OpenNote {
  path: string;
  /** null while it is being read. */
  body: string | null;
}

interface MainState {
  listing: Listing | null;
  sync: Sync;
  view: View;
  expanded: ReadonlySet<string>;
  note: OpenNote | null;
  /** The local copy first, at once; then what changed in the Nextcloud. */
  start: () => Promise<void>;
  /** Forgets everything; what is still running stops counting. */
  reset: () => void;
  login: (server: string) => Promise<void>;
  selectView: (view: View) => void;
  toggleNotebook: (path: string) => void;
  openNote: (path: string) => Promise<void>;
  // Changes to the notebooks: here at once, then sent to the Nextcloud. They
  // give where the notebook is now, or null when nothing changed.
  createNotebook: (parent: string, name: string) => Promise<string | null>;
  renameNotebook: (path: string, name: string) => Promise<string | null>;
  moveNotebook: (path: string, parent: string, order: string[] | null) => Promise<string | null>;
  trashNotebook: (path: string) => Promise<void>;
}

/** Notes that arrive between two updates of the list, in a long download. */
const REFRESH_EVERY = 50;

/** Sending shows on the status bar only when it takes longer (D36). */
const SLOW_MS = 1000;

const initial = {
  listing: null,
  sync: { state: "starting" },
  view: { kind: "all" },
  expanded: new Set<string>(),
  note: null,
} satisfies Partial<MainState>;

export const useMain = create<MainState>()((set, get) => {
  /** Which start counts: a newer one, or a reset, makes the others stop. */
  let round = 0;

  async function refresh(mine: number) {
    const listing = await commands.notesList();
    if (mine !== round) return;
    const { view } = get();
    const gone =
      view.kind === "notebook" && !visibleTree(listing).some((item) => item.path === view.path);
    set(gone ? { listing, view: { kind: "all" } } : { listing });
    const open = get().note;
    if (!open) return;
    if (!listing.notes.some((n) => n.path === open.path)) set({ note: null });
    else await read(open.path);
  }

  async function read(path: string) {
    const body = await commands.noteOpen(path).catch(() => null);
    if (body !== null && get().note?.path === path) set({ note: { path, body } });
  }

  async function start() {
    const mine = ++round;
    await refresh(mine);
    if (mine !== round) return;
    const session = await commands.sessionRestore();
    if (mine !== round) return;
    if (!session) {
      set({ sync: { state: "loggedOut" } });
      return;
    }
    await exchange(mine);
  }

  /** The exchange running for `round`, and whether a change came during it. */
  let running: number | null = null;
  let again = false;

  /** Sends what is pending and brings what is new; one at a time. */
  async function exchange(mine: number) {
    if (running === mine) {
      again = true;
      return;
    }
    running = mine;
    const slow = window.setTimeout(() => {
      const { listing, sync } = get();
      if (mine === round && listing?.pending && sync.state !== "downloading")
        set({ sync: { state: "sending" } });
    }, SLOW_MS);
    try {
      do {
        again = false;
        await commands.notesSync(progressChannel(mine));
        if (mine !== round) return;
        await refresh(mine);
        // A change that came as the exchange ended waits for another one.
      } while (again && mine === round && get().listing?.pending);
      if (mine === round) set({ sync: { state: "saved", at: Date.now() } });
    } catch (e) {
      if (mine !== round) return;
      set({ sync: { state: "failed", error: e as SyncError } });
      await refresh(mine);
    } finally {
      window.clearTimeout(slow);
      if (running === mine) running = null;
    }
  }

  function progressChannel(mine: number): Channel<Progress> {
    const channel = new Channel<Progress>();
    let shown = 0;
    channel.onmessage = (progress) => {
      if (mine !== round || running !== mine) return;
      // Nothing to bring: no message flashes by.
      if (progress.done < progress.total) set({ sync: { state: "downloading", progress } });
      if (progress.done - shown >= REFRESH_EVERY) {
        shown = progress.done;
        void refresh(mine);
      }
    };
    return channel;
  }

  /** Shows a change to a notebook, follows it (`from` is where it was) and sends it. */
  async function change(from: string | null, request: Promise<NotebookChange>) {
    const mine = round;
    let now: string;
    try {
      const { path, listing } = await request;
      if (mine !== round) return null;
      now = path;
      const { view, expanded, note } = get();
      const follow = (p: string) => (from === null ? p : remap(p, from, path));
      set({
        listing,
        view: view.kind === "notebook" ? { kind: "notebook", path: follow(view.path) } : view,
        expanded: new Set([...expanded].map(follow)),
        note: note && { ...note, path: follow(note.path) },
      });
    } catch {
      // Nothing changed: the disk refused, or the notebook is gone.
      if (mine === round) {
        await refresh(mine);
        set({ sync: { state: "failed", error: { kind: "Disk" } } });
      }
      return null;
    }
    if (get().sync.state !== "loggedOut" && get().listing?.pending) void exchange(mine);
    return now;
  }

  return {
    ...initial,
    start,
    reset: () => {
      round += 1;
      set(initial);
    },
    login: async (server) => {
      try {
        await commands.loginStart(server, null);
        await start();
      } catch (e) {
        const { kind } = e as LoginError;
        if (kind === "Cancelled") return;
        const known = kind === "NoConnection" || kind === "InvalidCertificate";
        set({ sync: { state: "failed", error: { kind: known ? kind : "Unexpected" } } });
      }
    },
    selectView: (view) => {
      const open = view.kind === "notebook" ? withAncestors(view.path).slice(0, -1) : [];
      set({ view, expanded: new Set([...get().expanded, ...open]) });
    },
    toggleNotebook: (path) => {
      const expanded = new Set(get().expanded);
      if (!expanded.delete(path)) expanded.add(path);
      set({ expanded });
    },
    openNote: async (path) => {
      if (get().note?.path === path) return;
      set({ note: { path, body: null } });
      await read(path);
    },
    createNotebook: async (parent, name) => {
      const request = commands.notebookCreate(parent, name);
      if (parent) set({ expanded: new Set([...get().expanded, ...withAncestors(parent)]) });
      return change(null, request);
    },
    renameNotebook: (path, name) => change(path, commands.notebookRename(path, name)),
    moveNotebook: async (path, parent, order) => {
      if (parent) set({ expanded: new Set([...get().expanded, ...withAncestors(parent)]) });
      return change(path, commands.notebookMove(path, parent, order));
    },
    trashNotebook: async (path) => {
      const { view, note, listing } = get();
      const inside = (p: string) => remap(p, path, "") !== p;
      const open = listing?.notes.find((n) => n.path === note?.path);
      if (view.kind === "notebook" && inside(view.path)) {
        const parent = parentOf(path);
        set({ view: parent ? { kind: "notebook", path: parent } : { kind: "all" } });
      }
      if (open && inside(open.notebook)) set({ note: null });
      await change(null, commands.notebookTrash(path, localTimestamp(new Date())));
    },
  };
});
