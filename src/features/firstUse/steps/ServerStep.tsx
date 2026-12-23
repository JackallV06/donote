/**
 * Acesso-03 Servidor. The address is checked when the field loses focus or on
 * Continuar (docs/07-ux.md, step 3); the app keeps only the normalized
 * `https://host` the core returns.
 */
import { useState, type FormEvent } from "react";
import { CircleCheck } from "lucide-react";
import { commands, type LoginError } from "../../../ipc/bindings";
import { t } from "../../../i18n";
import type { StepProps } from "../FirstUse";
import { loginMessage } from "../messages";

const ICON_SIZE = 14;
const HTTPS = "https://";

/** What the field shows for a kept server: the address without `https://`. */
function withoutScheme(server: string): string {
  return server.startsWith(HTTPS) ? server.slice(HTTPS.length) : server;
}

type Check =
  | { state: "idle" }
  | { state: "checking"; address: string }
  | { state: "found"; address: string; server: string }
  | { state: "error"; address: string; error: LoginError };

export function ServerStep({ next, back, server, setServer }: StepProps) {
  const [address, setAddress] = useState(withoutScheme(server));
  const [check, setCheck] = useState<Check>(
    server ? { state: "found", address: withoutScheme(server), server } : { state: "idle" },
  );

  async function verify(): Promise<string | null> {
    const typed = address.trim();
    if (typed === "") return null;
    if (check.state === "found" && check.address === typed) return check.server;
    setCheck({ state: "checking", address: typed });
    try {
      const found = await commands.serverCheck(typed);
      setCheck({ state: "found", address: typed, server: found });
      return found;
    } catch (e) {
      setCheck({ state: "error", address: typed, error: e as LoginError });
      return null;
    }
  }

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    const found = await verify();
    if (!found) return;
    setServer(found);
    next();
  }

  const typed = address.trim();
  const shown =
    check.state !== "idle" && check.address === typed ? check : { state: "idle" as const };

  return (
    <form className="obc" onSubmit={(e) => void submit(e)}>
      <h1 tabIndex={-1}>{t("firstUse.server.title")}</h1>
      <p>{t("firstUse.server.text")}</p>
      <label className="lbl" htmlFor="srv">
        {t("firstUse.server.label")}
      </label>
      <div className={`field${shown.state === "error" ? " err" : ""}`}>
        <input
          id="srv"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          onBlur={() => void verify()}
          autoComplete="off"
          spellCheck={false}
          autoFocus
          aria-invalid={shown.state === "error"}
          aria-describedby="srv-note"
        />
        {shown.state === "checking" && <i className="spin" aria-hidden="true" />}
      </div>
      <div id="srv-note" aria-live="polite">
        {shown.state === "checking" && (
          <div className="ob-note wait">{t("firstUse.server.checking")}</div>
        )}
        {shown.state === "found" && (
          <div className="ob-note ok">
            <CircleCheck size={ICON_SIZE} aria-hidden="true" />
            {t("firstUse.server.found", { server: shown.server })}
          </div>
        )}
        {shown.state === "error" && (
          <div className="ob-note bad" role="alert">
            {loginMessage(shown.error, shown.address)}
          </div>
        )}
      </div>
      <div className="ob-actions">
        <button type="button" className="btn gho" onClick={back}>
          {t("firstUse.back")}
        </button>
        <button
          type="submit"
          className="btn pri ml"
          disabled={typed === "" || shown.state === "checking"}
        >
          {t("firstUse.continue")}
        </button>
      </div>
    </form>
  );
}
