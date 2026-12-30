import "./app/freezePrototype";
import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { App } from "./app/App";
import { installBrowserGuards } from "./app/browserGuards";
import { installProtectedClipboard } from "./app/protectedClipboard";
import { SettingsWindow } from "./features/settings/SettingsWindow";
import { commands } from "./ipc/bindings";
import "./styles/global.css";

installBrowserGuards(window);
installProtectedClipboard(window, async (text) => {
  await commands.clipboardCopyText(text);
});

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("missing #root");
const root = createRoot(rootElement);

function show(node: ReactNode) {
  root.render(<StrictMode>{node}</StrictMode>);
}

// The canary screen only exists in the canary build (story 0.1-02); in the
// normal build this branch and its module are removed at build time.
if (import.meta.env.VITE_DONOTE_CANARY === "1") {
  void import("./features/canary/CanaryScreen").then(({ CanaryScreen }) => show(<CanaryScreen />));
} else if (getCurrentWindow().label === "settings") {
  // The settings window (docs/06, section 9) loads the same page.
  show(<SettingsWindow onClose={() => void commands.settingsClose()} />);
} else {
  show(<App />);
}
