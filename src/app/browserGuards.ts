/**
 * Turns off what the embedded browser would do on its own: the default context
 * menu (Z10: it offers "Add to dictionary") and the browser shortcuts that print,
 * save the page, reload, open DevTools or navigate (D46, Z12).
 *
 * The native side also disables them where the WebView allows it (WebView2
 * `AreBrowserAcceleratorKeysEnabled`); this layer covers both systems.
 *
 * Only `preventDefault` is called: the event keeps propagating, so the app's own
 * shortcuts (for example ⌘P for "Go to note") still receive it.
 * Keys are matched by `KeyboardEvent.code`, the physical key (D45).
 */

type Mods = { mod: boolean; shift: boolean; alt: boolean };

const BLOCK_ALWAYS = new Set([
  "F3", // find next
  "F5", // reload
  "F7", // caret browsing
  "F12", // DevTools
  "BrowserBack",
  "BrowserForward",
  "BrowserRefresh",
  "BrowserSearch",
]);

// Ctrl (Windows) or ⌘ (macOS) plus these keys: print, save, reload, find,
// find next, view source, open file, downloads.
const BLOCK_WITH_MOD = new Set(["KeyP", "KeyS", "KeyR", "KeyF", "KeyG", "KeyU", "KeyO", "KeyJ"]);

// DevTools: Ctrl+Shift+I/J/C on Windows, ⌘⌥I/J/C on macOS.
const DEVTOOLS_KEYS = new Set(["KeyI", "KeyJ", "KeyC"]);

export function isBlockedBrowserShortcut(code: string, m: Mods): boolean {
  if (BLOCK_ALWAYS.has(code)) return true;
  if (m.mod && (m.shift || m.alt) && DEVTOOLS_KEYS.has(code)) return true;
  if (m.mod && BLOCK_WITH_MOD.has(code)) return true;
  // Alt+Left / Alt+Right navigate back and forward in WebView2.
  if (m.alt && !m.mod && !m.shift && (code === "ArrowLeft" || code === "ArrowRight")) return true;
  return false;
}

/**
 * Marks what opens a menu of the app. Radix opens it only when nobody stopped
 * the event before, so there the browser's menu is turned off last.
 */
const OWN_MENU = "[data-own-menu]";

export function installBrowserGuards(target: Window): () => void {
  const onContextMenu = (event: MouseEvent) => {
    const opensOurs = event.target instanceof Element && event.target.closest(OWN_MENU);
    if (!opensOurs || event.eventPhase !== Event.CAPTURING_PHASE) event.preventDefault();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const mods: Mods = {
      mod: event.ctrlKey || event.metaKey,
      shift: event.shiftKey,
      alt: event.altKey,
    };
    if (isBlockedBrowserShortcut(event.code, mods)) {
      event.preventDefault();
    }
  };

  target.addEventListener("contextmenu", onContextMenu, { capture: true });
  target.addEventListener("contextmenu", onContextMenu);
  target.addEventListener("keydown", onKeyDown, { capture: true });

  return () => {
    target.removeEventListener("contextmenu", onContextMenu, { capture: true });
    target.removeEventListener("contextmenu", onContextMenu);
    target.removeEventListener("keydown", onKeyDown, { capture: true });
  };
}
