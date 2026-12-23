/**
 * What the app shows at start (docs/03-arquitetura.md, "Abrir o app"):
 * the first use until a notes folder is chosen; then the provisional session
 * screen of v0.1, until the provisional list of story 0.2-05 replaces it.
 * Without a remembered login, the first use opens again from its start; the
 * login-only screen arrives with the main screens.
 */
import { useEffect, useState } from "react";
import { commands } from "../ipc/bindings";
import { FirstUse } from "../features/firstUse/FirstUse";
import { LoginTempScreen } from "../features/login/LoginTempScreen";

type View = "loading" | "firstUse" | "ready";

export function App() {
  const [view, setView] = useState<View>("loading");
  const [server, setServer] = useState("");

  useEffect(() => {
    async function boot() {
      const settings = await commands.settingsGet();
      const session = await commands.sessionRestore();
      setServer(settings.server ?? "");
      setView(settings.notesFolder && session ? "ready" : "firstUse");
    }
    void boot();
  }, []);

  if (view === "loading") return null;
  if (view === "firstUse")
    return <FirstUse initialServer={server} onDone={() => setView("ready")} />;
  return <LoginTempScreen />;
}
