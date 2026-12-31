/**
 * How the exchange with the Nextcloud is going: the status bar and the strip
 * at the top of the editor (docs/07, "Estados de salvamento e conexão";
 * Comp-24).
 */
import { useEffect, useState } from "react";
import {
  CloudCheck,
  CloudDownload,
  CloudOff,
  CloudUpload,
  Info,
  TriangleAlert,
} from "lucide-react";
import type { SyncError } from "../../ipc/bindings";
import { t, type MessageKey } from "../../i18n";
import { elapsed } from "./model";
import { countText } from "./NoteList";
import type { Sync } from "./store";

const HTTPS = "https://";

/** The current time, again every `every` milliseconds. */
export function useNow(every: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [every]);
  return now;
}

const icon = { size: 14, strokeWidth: 1.5, "aria-hidden": true } as const;

const FAILED: Partial<Record<SyncError["kind"], { tone: string; text: MessageKey }>> = {
  NoConnection: { tone: "wrn", text: "sync.offline" },
  InvalidCertificate: { tone: "wrn", text: "sync.certificate" },
  Unauthorized: { tone: "dgr", text: "sync.revoked" },
};

const plural = (key: "sync.sending" | "sync.waiting", count: number) =>
  count === 1 ? t(`${key}.one`) : t(`${key}.many`, { count: count.toLocaleString("pt-BR") });

function State({ sync, pending }: { sync: Sync; pending: number }) {
  if (sync.state === "sending" && pending > 0) {
    return (
      <span>
        <CloudUpload {...icon} />
        {plural("sync.sending", pending)}
      </span>
    );
  }
  if (sync.state === "downloading") {
    const { done, total } = sync.progress;
    return (
      <span>
        <CloudDownload {...icon} />
        {t("sync.downloading", {
          done: done.toLocaleString("pt-BR"),
          total: total.toLocaleString("pt-BR"),
        })}
      </span>
    );
  }
  if (sync.state === "saved") {
    return (
      <span className="acc">
        <CloudCheck {...icon} />
        {t("sync.saved")}
        <Ago at={sync.at} />
      </span>
    );
  }
  const failed = sync.state === "failed" ? FAILED[sync.error.kind] : undefined;
  const offline = sync.state === "loggedOut" || failed?.text === "sync.offline";
  if (offline && pending > 0) {
    return (
      <span className="wrn">
        <CloudOff {...icon} />
        {plural("sync.waiting", pending)}
      </span>
    );
  }
  if (!failed) return null;
  const Icon = failed.text === "sync.offline" ? CloudOff : TriangleAlert;
  return (
    <span className={failed.tone}>
      <Icon {...icon} />
      {t(failed.text)}
    </span>
  );
}

/** Hidden from screen readers, which would read it every second. */
function Ago({ at }: { at: number }) {
  const time = elapsed(at, useNow(1000));
  return time ? <span aria-hidden>{t("sync.savedAgo", { time })}</span> : null;
}

export function StatusBar({
  sync,
  notes,
  pending,
}: {
  sync: Sync;
  notes: number;
  pending: number;
}) {
  return (
    <footer className="status">
      <div role="status">
        {/* A new state fades in; the numbers in it change without motion. */}
        <div key={sync.state} className="status-swap">
          <State sync={sync} pending={pending} />
        </div>
      </div>
      <span className="total">{countText(notes)}</span>
    </footer>
  );
}

const MESSAGES: Partial<Record<SyncError["kind"], MessageKey>> = {
  InvalidCertificate: "sync.error.invalidCertificate",
  Unauthorized: "sync.error.revoked",
  FolderNotFound: "sync.error.folderNotFound",
  NewerFormat: "sync.error.newerFormat",
};

interface Strip {
  tone: "w" | "e" | "i";
  text: string;
  button?: { label: MessageKey; action: "retry" | "login" | "folder" };
}

function stripOf(sync: Sync, server: string, folder: string): Strip | null {
  if (sync.state === "loggedOut") {
    return {
      tone: "i",
      text: t("sync.login"),
      button: { label: "sync.loginButton", action: "login" },
    };
  }
  // Offline and with nothing waiting to go, the status bar is enough.
  if (sync.state !== "failed" || sync.error.kind === "NoConnection") return null;
  const { kind } = sync.error;
  const host = server.startsWith(HTTPS) ? server.slice(HTTPS.length) : server;
  const text = t(MESSAGES[kind] ?? "firstUse.error.other", { server: host, folder });
  switch (kind) {
    case "InvalidCertificate":
      return { tone: "w", text, button: { label: "sync.tryAgain", action: "retry" } };
    case "Unauthorized":
    case "NotLoggedIn":
      return { tone: "e", text, button: { label: "sync.loginAgain", action: "login" } };
    case "FolderNotFound":
      return { tone: "e", text, button: { label: "sync.chooseFolder", action: "folder" } };
    case "NewerFormat":
      return { tone: "w", text };
    default:
      return { tone: "e", text, button: { label: "sync.tryAgain", action: "retry" } };
  }
}

export function SyncBanner({
  sync,
  server,
  folder,
  onRetry,
  onLogin,
  onChooseFolder,
}: {
  sync: Sync;
  server: string;
  folder: string;
  onRetry: () => void;
  onLogin: () => void;
  onChooseFolder: () => void;
}) {
  const strip = stripOf(sync, server, folder);
  // Kept while it closes, so the text does not vanish before the strip does.
  const [last, setLast] = useState(strip);
  if (strip && (strip.text !== last?.text || strip.tone !== last.tone)) setLast(strip);
  const shown = strip ?? last;
  const Icon = shown?.tone === "i" ? Info : TriangleAlert;
  const run = { retry: onRetry, login: onLogin, folder: onChooseFolder };
  const button = shown?.button;
  return (
    <div className="reveal" data-state={strip ? "open" : "closed"} inert={!strip}>
      <div>
        {shown && (
          <div className={`banner ${shown.tone}`} role={shown.tone === "e" ? "alert" : undefined}>
            <Icon size={17} strokeWidth={1.5} aria-hidden />
            <span>{shown.text}</span>
            {button && (
              <button type="button" className="btn sec sm-b" onClick={() => run[button.action]()}>
                {t(button.label)}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
