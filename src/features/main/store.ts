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
  type Progress,
  type SyncError,
} from "../../ipc/bindings";
import { withAncestors, type View } from "./model";

export type Sync =
  | { state: "starting" }
  | { state: "downloading"; progress: Progress }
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
}

/** Notes that arrive between two updates of the list, in a long download. */
const REFRESH_EVERY = 50;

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
    set({ listing });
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
    const channel = new Channel<Progress>();
    let shown = 0;
    channel.onmessage = (progress) => {
      if (mine !== round || get().sync.state === "saved") return;
      // Nothing to bring: no message flashes by.
      if (progress.done < progress.total) set({ sync: { state: "downloading", progress } });
      if (progress.done - shown >= REFRESH_EVERY) {
        shown = progress.done;
        void refresh(mine);
      }
    };
    try {
      await commands.notesDownload(channel);
      if (mine !== round) return;
      set({ sync: { state: "saved", at: Date.now() } });
      await refresh(mine);
    } catch (e) {
      if (mine === round) set({ sync: { state: "failed", error: e as SyncError } });
    }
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
  };
});
