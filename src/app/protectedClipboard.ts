/**
 * Rule Z9: the browser never writes to the clipboard by itself. Copy and cut
 * are intercepted and the text goes to the core, which marks it so Windows
 * clipboard history, the cloud clipboard and macOS clipboard managers do not
 * keep it (src-tauri/src/security/clipboard.rs).
 *
 * Paste is not affected. CodeMirror (from story 0.1-09 on) emits the same
 * copy/cut events, so it is covered too.
 */

export type CopyThroughCore = (text: string) => Promise<void>;

type TextBox = HTMLTextAreaElement | HTMLInputElement;

const isTextBox = (t: EventTarget | null): t is TextBox =>
  t instanceof HTMLTextAreaElement || t instanceof HTMLInputElement;

export function installProtectedClipboard(target: Window, copy: CopyThroughCore): () => void {
  const handler = (event: Event) => {
    // Never let the browser put anything on the clipboard.
    event.preventDefault();
    const origin = event.target;

    if (isTextBox(origin)) {
      const start = origin.selectionStart ?? 0;
      const end = origin.selectionEnd ?? 0;
      const before = origin.value;
      const text = before.slice(start, end);
      if (!text) return;
      void copy(text).then(
        () => {
          // Rule 5: cut removes the text only after the copy succeeded, and
          // only if the box was not changed in the meantime.
          if (event.type !== "cut" || origin.readOnly || origin.disabled) return;
          if (origin.value !== before) return;
          origin.setRangeText("", start, end, "end");
          origin.dispatchEvent(new Event("input", { bubbles: true }));
        },
        () => {
          // Clipboard busy: nothing copied, nothing removed. The message for
          // this case comes with the editor (v0.3, docs/07-ux.md).
        },
      );
      return;
    }

    const text = target.document.getSelection()?.toString() ?? "";
    if (text) void copy(text).catch(() => {});
  };

  target.addEventListener("copy", handler, { capture: true });
  target.addEventListener("cut", handler, { capture: true });
  return () => {
    target.removeEventListener("copy", handler, { capture: true });
    target.removeEventListener("cut", handler, { capture: true });
  };
}
