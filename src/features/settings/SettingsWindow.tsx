/**
 * Settings window (docs/06-ui.md, section 9; D31, D74). In v0.2 it has only
 * "Conta" (Config-27); the other sections come when they work. The window
 * title stays "DoNote" (CLAUDE.md, rule 6): the navigation names the section.
 */
import { useEffect, useState } from "react";
import { Check, LogOut, User } from "lucide-react";
import {
  commands,
  type Computer,
  type LoginError,
  type LoginInfo,
  type Settings_Serialize,
} from "../../ipc/bindings";
import { t } from "../../i18n";
import { FolderStep } from "../firstUse/steps/FolderStep";
import { loginMessage } from "../firstUse/messages";
import { Segmented } from "./Segmented";
import { SignOutDialog } from "./SignOutDialog";
import "../firstUse/firstUse.css";
import "./settings.css";

const HTTPS = "https://";
const NAV_ICON = 16;
const SMALL_ICON = 14;

const COMPUTERS: ReadonlyArray<{ value: Computer; label: string }> = [
  { value: "personal", label: t("settings.account.computerPersonal") },
  { value: "shared", label: t("settings.account.computerShared") },
];

/** "Lembrar o login" as it applies now; same rule as the core (D25). */
function remembersLogin(settings: Settings_Serialize): boolean {
  return settings.rememberLogin ?? settings.computer === "personal";
}

export function SettingsWindow({ onClose }: { onClose: () => void }) {
  const [settings, setSettings] = useState<Settings_Serialize | null>(null);
  const [session, setSession] = useState<LoginInfo | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<LoginError | null>(null);
  const [changingFolder, setChangingFolder] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  // Read again when the window gets the focus: the login happens in the main
  // window and may change while this one is open.
  useEffect(() => {
    let current = true;
    async function load() {
      const [loaded, info] = await Promise.all([commands.settingsGet(), commands.loginInfo()]);
      if (!current) return;
      setSettings(loaded);
      setSession(info);
      // "Conectado" only when the Nextcloud accepts this access right now.
      const accepted = info !== null && (await commands.foldersList("").then(yes, no));
      if (current) setConnected(accepted);
    }
    const reload = () => void load();
    reload();
    window.addEventListener("focus", reload);
    return () => {
      current = false;
      window.removeEventListener("focus", reload);
    };
  }, []);

  async function apply(change: Promise<Settings_Serialize>) {
    setError(null);
    try {
      setSettings(await change);
    } catch (e) {
      setError(e as LoginError);
    }
  }

  if (!settings) return null;
  const server = settings.server ?? "";
  const host = server.startsWith(HTTPS) ? server.slice(HTTPS.length) : server;
  const remember = remembersLogin(settings);

  return (
    <div className="settings">
      <nav aria-label={t("settings.sections")}>
        <button type="button" className="nav on" aria-current="page">
          <User size={NAV_ICON} aria-hidden="true" />
          {t("settings.account")}
        </button>
      </nav>
      <main>
        {changingFolder ? (
          <FolderStep
            server={server}
            setServer={() => undefined}
            back={() => setChangingFolder(false)}
            next={() => {
              setChangingFolder(false);
              void apply(commands.settingsGet());
            }}
          />
        ) : (
          <>
            <h2 className="gt">{t("settings.account.nextcloud")}</h2>
            <div className="grp">
              <div className="set">
                <div className="grow">
                  <div className="b">{t("settings.account.server")}</div>
                  <div className="help">{host}</div>
                </div>
                {connected && (
                  <span className="connected">
                    <Check size={SMALL_ICON} aria-hidden="true" />
                    {t("settings.account.connected")}
                  </span>
                )}
              </div>
              <div className="set">
                <div className="grow">
                  <div className="b">{t("settings.account.user")}</div>
                  <div className="help">{settings.loginName}</div>
                </div>
              </div>
              <div className="set">
                <div className="grow">
                  <div className="b">{t("settings.account.folder")}</div>
                  <div className="help">/{settings.notesFolder}</div>
                </div>
                <button
                  type="button"
                  className="btn sec sm-b"
                  disabled={!session}
                  onClick={() => setChangingFolder(true)}
                >
                  {t("settings.account.changeFolder")}
                </button>
              </div>
            </div>

            <h2 className="gt">{t("settings.account.thisComputer")}</h2>
            <div className="grp">
              <div className="set">
                <div className="grow">
                  <div className="b">{t("settings.account.computer")}</div>
                  <div className="help">{t("settings.account.computerHelp")}</div>
                </div>
                <Segmented
                  label={t("settings.account.computer")}
                  options={COMPUTERS}
                  value={settings.computer}
                  onChange={(value) => void apply(commands.settingsChangeComputer(value))}
                />
              </div>
              <div className="set">
                <div className="grow">
                  <div className="b">{t("settings.account.remember")}</div>
                  <div className="help">{t("settings.account.rememberHelp")}</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  className={remember ? "sw on" : "sw"}
                  aria-checked={remember}
                  aria-label={t("settings.account.remember")}
                  onClick={() => void apply(commands.settingsSetRememberLogin(!remember))}
                />
              </div>
              {error && (
                <div className="set">
                  <div className="ob-note bad" role="alert">
                    {loginMessage(error, host)}
                  </div>
                </div>
              )}
            </div>

            <h2 className="gt">{t("settings.account.leave")}</h2>
            <div className="grp">
              <div className="set">
                <div className="grow">
                  <div className="b">{t("settings.account.signOut")}</div>
                  <div className="help">{t("settings.account.signOutHelp")}</div>
                </div>
                <button type="button" className="btn dgo sm-b" onClick={() => setSigningOut(true)}>
                  <LogOut size={SMALL_ICON} aria-hidden="true" />
                  {t("settings.account.signOutButton")}
                </button>
              </div>
            </div>
            <SignOutDialog
              open={signingOut}
              onOpenChange={setSigningOut}
              host={host}
              onSignedOut={onClose}
            />
          </>
        )}
      </main>
    </div>
  );
}

const yes = () => true;
const no = () => false;
