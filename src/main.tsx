import "./app/freezePrototype";
import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import { installBrowserGuards } from "./app/browserGuards";
import { installProtectedClipboard } from "./app/protectedClipboard";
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
} else {
  show(<App />);
}
