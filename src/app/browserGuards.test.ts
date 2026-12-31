import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { installBrowserGuards } from "./browserGuards";

function press(init: KeyboardEventInit): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
  document.body.dispatchEvent(event);
  return event;
}

describe("browser guards (D46, Z10, Z12)", () => {
  let uninstall: () => void;

  beforeEach(() => {
    uninstall = installBrowserGuards(window);
  });

  afterEach(() => {
    uninstall();
  });

  it("suppresses the default context menu", () => {
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    document.body.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });

  it("a menu of the app gets the event first, and the browser's still does not open", () => {
    document.body.innerHTML = "<div data-own-menu><span></span></div>";
    let stoppedBefore = true;
    const ours = document.querySelector("[data-own-menu]");
    ours?.addEventListener("contextmenu", (e) => {
      stoppedBefore = e.defaultPrevented;
    });
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    document.querySelector("span")?.dispatchEvent(event);
    expect(stoppedBefore).toBe(false);
    expect(event.defaultPrevented).toBe(true);
    document.body.innerHTML = "";
  });

  it.each([
    ["print (Ctrl+P)", { code: "KeyP", key: "p", ctrlKey: true }],
    ["print (Cmd+P)", { code: "KeyP", key: "p", metaKey: true }],
    ["save page (Ctrl+S)", { code: "KeyS", key: "s", ctrlKey: true }],
    ["save page (Cmd+S)", { code: "KeyS", key: "s", metaKey: true }],
    ["reload (F5)", { code: "F5", key: "F5" }],
    ["reload (Ctrl+R)", { code: "KeyR", key: "r", ctrlKey: true }],
    ["hard reload (Ctrl+Shift+R)", { code: "KeyR", key: "R", ctrlKey: true, shiftKey: true }],
    ["browser find (Ctrl+F)", { code: "KeyF", key: "f", ctrlKey: true }],
    ["browser find next (F3)", { code: "F3", key: "F3" }],
    ["find next (Ctrl+G)", { code: "KeyG", key: "g", ctrlKey: true }],
    ["view source (Ctrl+U)", { code: "KeyU", key: "u", ctrlKey: true }],
    ["open file (Ctrl+O)", { code: "KeyO", key: "o", ctrlKey: true }],
    ["downloads (Ctrl+J)", { code: "KeyJ", key: "j", ctrlKey: true }],
    ["caret browsing (F7)", { code: "F7", key: "F7" }],
    ["devtools (F12)", { code: "F12", key: "F12" }],
    ["devtools (Ctrl+Shift+I)", { code: "KeyI", key: "I", ctrlKey: true, shiftKey: true }],
    ["devtools (Cmd+Alt+I)", { code: "KeyI", key: "i", metaKey: true, altKey: true }],
    ["back (Alt+Left)", { code: "ArrowLeft", key: "ArrowLeft", altKey: true }],
    ["forward (Alt+Right)", { code: "ArrowRight", key: "ArrowRight", altKey: true }],
    ["back key", { code: "BrowserBack", key: "BrowserBack" }],
  ])("blocks the browser shortcut %s", (_name, init) => {
    expect(press(init).defaultPrevented).toBe(true);
  });

  it.each([
    ["plain letter", { code: "KeyP", key: "p" }],
    ["shifted letter", { code: "KeyS", key: "S", shiftKey: true }],
    ["copy (Ctrl+C)", { code: "KeyC", key: "c", ctrlKey: true }],
    ["paste (Cmd+V)", { code: "KeyV", key: "v", metaKey: true }],
    ["undo (Ctrl+Z)", { code: "KeyZ", key: "z", ctrlKey: true }],
    [
      "word left (Alt+Left on macOS keeps working with Shift)",
      { code: "ArrowLeft", key: "ArrowLeft", altKey: true, shiftKey: true },
    ],
    ["Enter", { code: "Enter", key: "Enter" }],
  ])("lets %s through", (_name, init) => {
    expect(press(init).defaultPrevented).toBe(false);
  });

  it("recognizes shortcuts by physical key, not by character (D45)", () => {
    // ABNT2 or another layout may report a different character for the same key.
    expect(press({ code: "KeyP", key: "π", ctrlKey: true }).defaultPrevented).toBe(true);
  });

  it("does not stop the event, so app handlers still see it", () => {
    let seen = false;
    const listener = () => {
      seen = true;
    };
    document.addEventListener("keydown", listener);
    press({ code: "KeyP", key: "p", ctrlKey: true });
    document.removeEventListener("keydown", listener);
    expect(seen).toBe(true);
  });

  it("stops guarding after uninstall", () => {
    uninstall();
    expect(press({ code: "KeyP", key: "p", ctrlKey: true }).defaultPrevented).toBe(false);
    uninstall = installBrowserGuards(window);
  });
});
