/**
 * "Sair da conta neste computador?" (Comp-25, D74). The box about the notes
 * kept on this computer always starts unchecked. The dialog stays open while
 * the access is revoked, and says why when it could not be.
 */
import { useState } from "react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { commands, type LoginError } from "../../ipc/bindings";
import { t } from "../../i18n";
import { loginMessage } from "../firstUse/messages";

export function SignOutDialog({
  open,
  onOpenChange,
  host,
  onSignedOut,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  host: string;
  onSignedOut: () => void;
}) {
  const [erase, setErase] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<LoginError | null>(null);

  function change(next: boolean) {
    if (busy) return;
    setErase(false);
    setError(null);
    onOpenChange(next);
  }

  async function signOut() {
    setBusy(true);
    setError(null);
    try {
      await commands.logout(erase);
      onSignedOut();
    } catch (e) {
      setError(e as LoginError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AlertDialog.Root open={open} onOpenChange={change}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="overlay" />
        <AlertDialog.Content className="dlg">
          <AlertDialog.Title>{t("settings.signOut.title")}</AlertDialog.Title>
          <AlertDialog.Description>{t("settings.signOut.text")}</AlertDialog.Description>
          <label className="tk">
            <input
              type="checkbox"
              checked={erase}
              disabled={busy}
              onChange={(e) => setErase(e.target.checked)}
            />
            {t("settings.signOut.erase")}
          </label>
          {error && (
            <div className="ob-note bad" role="alert">
              {loginMessage(error, host)}
            </div>
          )}
          <div className="dlg-actions">
            <AlertDialog.Cancel asChild>
              <button type="button" className="btn gho" disabled={busy}>
                {t("settings.signOut.cancel")}
              </button>
            </AlertDialog.Cancel>
            <button
              type="button"
              className="btn dng"
              disabled={busy}
              onClick={() => void signOut()}
            >
              {t("settings.signOut.confirm")}
            </button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
