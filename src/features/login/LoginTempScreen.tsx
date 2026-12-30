/**
 * Provisional login screen of v0.1 (story 0.1-05). It proves the Login Flow v2
 * on the owner's server and is replaced in v0.2 by the screens Acesso-03 and
 * Acesso-04 (docs/11-telas.md). Texts reuse docs/07-ux.md where they exist.
 *
 * The login page itself opens in a separate anonymous window of the core
 * (Z15); this screen never sees the password.
 */
import { useEffect, useState, type FormEvent } from "react";
import { commands, type LoginError, type LoginInfo } from "../../ipc/bindings";
import { t } from "../../i18n";

type Phase = "idle" | "waiting" | "connected";

export function LoginTempScreen() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [server, setServer] = useState("");
  const [remember, setRemember] = useState(false);
  const [info, setInfo] = useState<LoginInfo | null>(null);
  const [error, setError] = useState<LoginError | null>(null);

  useEffect(() => {
    void commands.loginInfo().then((current) => {
      if (current) {
        setInfo(current);
        setPhase("connected");
      }
    });
  }, []);

  async function enter(event?: FormEvent) {
    event?.preventDefault();
    setError(null);
    setPhase("waiting");
    try {
      const session = await commands.loginStart(server, remember);
      setInfo(session);
      setPhase("connected");
    } catch (e) {
      setPhase("idle");
      const failure = e as LoginError;
      if (failure.kind !== "Cancelled") setError(failure);
    }
  }

  async function logout() {
    setError(null);
    try {
      await commands.logout(false);
      setInfo(null);
      setPhase("idle");
    } catch (e) {
      setError(e as LoginError);
    }
  }

  return (
    <main style={{ padding: 24, display: "grid", gap: 16, maxWidth: 520 }}>
      <h1 style={{ margin: 0, fontSize: 18 }}>{t("loginTemp.title")}</h1>

      {phase === "connected" && info ? (
        <>
          <p role="status">
            {t("loginTemp.connected", { user: info.loginName, server: info.server })}
          </p>
          <button type="button" onClick={() => void logout()}>
            {t("loginTemp.logout")}
          </button>
        </>
      ) : (
        <form onSubmit={(e) => void enter(e)} style={{ display: "grid", gap: 12 }}>
          <label style={{ display: "grid", gap: 4 }}>
            {t("loginTemp.serverLabel")}
            <input
              value={server}
              onChange={(e) => setServer(e.target.value)}
              placeholder="nuvem.exemplo.com.br"
              disabled={phase === "waiting"}
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              disabled={phase === "waiting"}
            />{" "}
            {t("loginTemp.remember")}
          </label>
          {phase === "waiting" ? (
            <p role="status">
              {t("loginTemp.waiting")}{" "}
              <button type="button" onClick={() => void commands.loginCancel()}>
                {t("loginTemp.cancel")}
              </button>
            </p>
          ) : (
            <button type="submit" disabled={server.trim() === ""}>
              {error?.kind === "TimedOut" ? t("loginTemp.tryAgain") : t("loginTemp.enter")}
            </button>
          )}
        </form>
      )}

      {error && <p role="alert">{message(error, server.trim())}</p>}
    </main>
  );
}

export function message(error: LoginError, server: string): string {
  switch (error.kind) {
    case "NotNextcloud":
    case "InvalidAddress":
      return t("loginTemp.error.notNextcloud", { server });
    case "NoConnection":
      return t("loginTemp.error.noConnection", { server });
    case "InvalidCertificate":
      return t("loginTemp.error.invalidCertificate");
    case "TimedOut":
      return t("loginTemp.error.timedOut");
    case "NotHttps":
      return t("loginTemp.error.notHttps");
    case "Keychain":
      return t("loginTemp.error.keychain");
    default:
      return t("loginTemp.error.other");
  }
}
