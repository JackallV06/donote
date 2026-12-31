/**
 * macOS: the title bar is part of the page (docs/06-ui.md, section 1), so some
 * strip of the page has to move the window. Nothing on Windows.
 */
import { isMac } from "../lib/platform";

export function WindowDrag({ className = "window-drag" }: { className?: string }) {
  return isMac ? <div className={className} data-tauri-drag-region /> : null;
}
