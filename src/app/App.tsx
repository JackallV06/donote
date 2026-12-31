/**
 * What the app shows at start (docs/03-arquitetura.md, "Abrir e carregar"): the
 * first use until a notes folder is chosen; then the main screen, which opens
 * at once from the local copy, also without internet, and offers the login
 * when it is not remembered.
 */
import { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { commands, type Settings_Serialize } from "../ipc/bindings";
import { FirstUse } from "../features/firstUse/FirstUse";
import { MainScreen } from "../features/main/MainScreen";
import { useMotionPreference } from "../lib/motion";

export function App() {
  const [settings, setSettings] = useState<Settings_Serialize | null>(null);
  const [round, setRound] = useState(0);
  useMotionPreference();

  useEffect(() => {
    let current = true;
    async function load() {
      const loaded = await commands.settingsGet();
      if (current) setSettings(loaded);
    }
    void load();
    return () => {
      current = false;
    };
  }, [round]);

  // Signing out or changing the folder in the settings window (Config-27).
  useEffect(() => {
    const stop = listen("account-changed", () => setRound((n) => n + 1));
    return () => void stop.then((unlisten) => unlisten());
  }, []);

  if (!settings) return null;
  if (!settings.notesFolder || !settings.server) {
    return <FirstUse initialServer={settings.server ?? ""} onDone={() => setRound((n) => n + 1)} />;
  }
  return (
    <MainScreen
      key={round}
      server={settings.server}
      folder={settings.notesFolder}
      onFolderChanged={() => setRound((n) => n + 1)}
    />
  );
}
