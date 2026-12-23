/**
 * Acesso-04 Entrar no Nextcloud. The login page opens in an anonymous window
 * of the app (Z15, D72); this card waits for the approval. When the app
 * password arrives, the spinner becomes a drawn check and the step moves on
 * by itself (docs/13-movimento.md). Cancelar goes back a step.
 */
import { useEffect, useRef, useState } from "react";
import { Check, Globe, LogIn } from "lucide-react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { commands, type LoginError } from "../../../ipc/bindings";
import { t } from "../../../i18n";
import type { StepProps } from "../FirstUse";
import { loginMessage } from "../messages";

/** docs/13-movimento.md: the step advances 600 ms after the check appears. */
export const APPROVED_DELAY_MS = 600;
const SMALL_ICON = 14;
const PAGE_ICON = 28;
const FLOW_PATH = "/login/v2/flow";

type Phase = "waiting" | "approved" | { error: LoginError };

export function LoginStep({ next, back, server }: StepProps) {
  const [phase, setPhase] = useState<Phase>("waiting");
  const [attempt, setAttempt] = useState(0);
  const [asking, setAsking] = useState(false);
  const started = useRef(-1);
  // The latest callbacks, so a re-render never restarts or cancels the wait.
  const moves = useRef({ next, back });
  useEffect(() => {
    moves.current = { next, back };
  });
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    // Once per attempt, also under React's double effects in development.
    if (started.current === attempt) return;
    started.current = attempt;
    setPhase("waiting");
    async function run() {
      try {
        await commands.loginStart(server, null);
        setPhase("approved");
        timer.current = window.setTimeout(() => moves.current.next(), APPROVED_DELAY_MS);
      } catch (e) {
        const error = e as LoginError;
        if (error.kind === "Cancelled") moves.current.back();
        else setPhase({ error });
      }
    }
    void run();
  }, [attempt, server]);

  async function openInBrowser() {
    setAsking(false);
    try {
      await commands.loginOpenInBrowser();
    } catch {
      // The login window stays open: nothing is lost.
    }
  }

  const failed = typeof phase === "object" ? phase.error : null;

  return (
    <section className="obc wide">
      <h1 tabIndex={-1}>{t("firstUse.login.title")}</h1>
      <p>{t("firstUse.login.text")}</p>
      <div className="login-frame">
        <div className="login-frame-bar">
          <Globe size={SMALL_ICON} aria-hidden="true" />
          {server + FLOW_PATH}
        </div>
        <div className="login-frame-body">
          <LogIn size={PAGE_ICON} aria-hidden="true" />
          <p>{t("firstUse.login.window")}</p>
        </div>
      </div>
      {failed ? (
        <div className="login-wait">
          <span className="ob-note bad" role="alert">
            {loginMessage(failed, server)}
          </span>
          <button type="button" className="btn gho ml" onClick={back}>
            {t("firstUse.back")}
          </button>
          <button type="button" className="btn pri" onClick={() => setAttempt((n) => n + 1)}>
            {t("firstUse.login.tryAgain")}
          </button>
        </div>
      ) : (
        <div className="login-wait" role="status">
          {phase === "approved" ? (
            <Check className="draw" size={SMALL_ICON} aria-hidden="true" />
          ) : (
            <i className="spin" aria-hidden="true" />
          )}
          <span>{t("firstUse.login.waiting")}</span>
          <button
            type="button"
            className="btn gho ml"
            disabled={phase === "approved"}
            onClick={() => void commands.loginCancel()}
          >
            {t("firstUse.login.cancel")}
          </button>
          <AlertDialog.Root open={asking} onOpenChange={setAsking}>
            <AlertDialog.Trigger asChild>
              <button type="button" className="btn sec" disabled={phase === "approved"}>
                {t("firstUse.login.openBrowser")}
              </button>
            </AlertDialog.Trigger>
            <AlertDialog.Portal>
              <AlertDialog.Overlay className="overlay" />
              <AlertDialog.Content className="dlg">
                <AlertDialog.Title>{t("firstUse.login.browserTitle")}</AlertDialog.Title>
                <AlertDialog.Description>{t("firstUse.login.browserText")}</AlertDialog.Description>
                <div className="dlg-actions">
                  <AlertDialog.Cancel asChild>
                    <button type="button" className="btn gho">
                      {t("firstUse.login.cancel")}
                    </button>
                  </AlertDialog.Cancel>
                  <AlertDialog.Action asChild>
                    <button type="button" className="btn pri" onClick={() => void openInBrowser()}>
                      {t("firstUse.login.openBrowser")}
                    </button>
                  </AlertDialog.Action>
                </div>
              </AlertDialog.Content>
            </AlertDialog.Portal>
          </AlertDialog.Root>
        </div>
      )}
    </section>
  );
}
