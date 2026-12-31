/**
 * Provisional list of v0.2 (story 0.2-05, D73): notebooks and notes of the
 * local copy, read-only, so the owner can see the folder arrived. It opens at
 * once from the local copy, also without internet, and then brings what
 * changed in the Nextcloud. It goes away in v0.3 with the main screen.
 * Texts come from docs/07-ux.md; the title marks the screen as provisional.
 */
import { useEffect, useState } from "react";
import { Channel } from "@tauri-apps/api/core";
import {
  commands,
  type Listing,
  type LoginError,
  type Progress,
  type SyncError,
} from "../../ipc/bindings";
import { t, type MessageKey } from "../../i18n";
import { FolderStep } from "../firstUse/steps/FolderStep";

const HTTPS = "https://";

const ERRORS: Partial<Record<SyncError["kind"], MessageKey>> = {
  NoConnection: "firstUse.error.noConnection",
  InvalidCertificate: "listTemp.error.invalidCertificate",
  Unauthorized: "listTemp.error.revoked",
  FolderNotFound: "listTemp.error.folderNotFound",
  NewerFormat: "listTemp.error.newerFormat",
};

export function syncMessage(error: SyncError, server: string, folder: string): string {
  const host = server.startsWith(HTTPS) ? server.slice(HTTPS.length) : server;
  return t(ERRORS[error.kind] ?? "firstUse.error.other", { server: host, folder });
}

type Phase =
  | { state: "idle" }
  | { state: "downloading"; progress: Progress | null }
  | { state: "failed"; error: SyncError }
  | { state: "loggedOut" };

/** ⌘, / Ctrl+, (docs/07-ux.md), by the physical key (D45). */
function isSettingsShortcut(event: KeyboardEvent): boolean {
  return (
    event.code === "Comma" && (event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey
  );
}

export function ListTempScreen({
  server,
  folder,
  onFolderChanged,
}: {
  server: string;
  folder: string;
  onFolderChanged: () => void;
}) {
  const [listing, setListing] = useState<Listing | null>(null);
  const [phase, setPhase] = useState<Phase>({ state: "idle" });
  const [round, setRound] = useState(0);
  const [choosingFolder, setChoosingFolder] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isSettingsShortcut(event)) return;
      event.preventDefault();
      void commands.settingsOpen();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    let current = true;
    async function run() {
      // The local copy first, at once (docs/03, "Abrir o app", step 2).
      const local = await commands.notesList();
      if (!current) return;
      setListing(local);
      const session = await commands.sessionRestore();
      if (!current) return;
      if (!session) {
        setPhase({ state: "loggedOut" });
        return;
      }
      setPhase({ state: "downloading", progress: null });
      const channel = new Channel<Progress>();
      channel.onmessage = (progress) => {
        if (current) setPhase({ state: "downloading", progress });
      };
      try {
        await commands.notesDownload(channel);
        if (!current) return;
        setListing(await commands.notesList());
        setPhase({ state: "idle" });
      } catch (e) {
        if (current) setPhase({ state: "failed", error: e as SyncError });
      }
    }
    void run();
    return () => {
      current = false;
    };
  }, [round]);

  async function login() {
    try {
      await commands.loginStart(server, null);
      setRound((n) => n + 1);
    } catch (e) {
      const error = e as LoginError;
      if (error.kind !== "Cancelled") setPhase({ state: "failed", error: { kind: "Unexpected" } });
    }
  }

  if (choosingFolder) {
    return (
      <div className="ob">
        <FolderStep
          server={server}
          setServer={() => undefined}
          back={() => setChoosingFolder(false)}
          next={onFolderChanged}
        />
      </div>
    );
  }

  const byNotebook = new Map<string, string[]>();
  listing?.notes.forEach((note) => {
    byNotebook.set(note.notebook, [...(byNotebook.get(note.notebook) ?? []), note.title]);
  });
  const rootNotes = byNotebook.get("") ?? [];
  const empty = listing !== null && listing.notes.length === 0 && listing.notebooks.length === 0;

  return (
    <main className="list-temp">
      <h1>{t("listTemp.title")}</h1>
      <p>
        <button type="button" onClick={() => void commands.settingsOpen()}>
          {t("listTemp.settings")}
        </button>
      </p>
      {phase.state === "downloading" && phase.progress && phase.progress.total > 0 && (
        <p role="status">
          {t("listTemp.downloading", {
            done: String(phase.progress.done),
            total: String(phase.progress.total),
          })}
        </p>
      )}
      {phase.state === "failed" && (
        <p role="alert">
          {syncMessage(phase.error, server, folder)}{" "}
          {phase.error.kind === "Unauthorized" ? (
            <button type="button" onClick={() => void login()}>
              {t("listTemp.loginAgain")}
            </button>
          ) : phase.error.kind === "FolderNotFound" ? (
            <button type="button" onClick={() => setChoosingFolder(true)}>
              {t("listTemp.chooseFolder")}
            </button>
          ) : phase.error.kind === "NewerFormat" ? null : (
            <button type="button" onClick={() => setRound((n) => n + 1)}>
              {t("listTemp.tryAgain")}
            </button>
          )}
        </p>
      )}
      {phase.state === "loggedOut" && (
        <p>
          <button type="button" onClick={() => void login()}>
            {t("listTemp.login")}
          </button>
        </p>
      )}
      {empty && phase.state === "idle" && <p>{t("listTemp.empty")}</p>}
      {rootNotes.length > 0 && (
        <ul>
          {rootNotes.map((title) => (
            <li key={title}>{title}</li>
          ))}
        </ul>
      )}
      {listing?.notebooks.map((notebook) => (
        <section key={notebook}>
          <h2>{notebook}</h2>
          <ul>
            {(byNotebook.get(notebook) ?? []).map((title) => (
              <li key={title}>{title}</li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
