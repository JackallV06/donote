/** Differences between the two systems that show on the screen. */
export const isMac = /Mac/.test(navigator.userAgent);

/** A shortcut as each system writes it (docs/06, "Tags e teclas"). */
export function shortcut(key: string): string {
  return isMac ? `⌘${key}` : `Ctrl+${key}`;
}

/** ⌘ on macOS, Ctrl on Windows, alone or with Shift. */
export function hasCommand(event: KeyboardEvent, shift = false): boolean {
  const [command, other] = isMac ? [event.metaKey, event.ctrlKey] : [event.ctrlKey, event.metaKey];
  return command && !other && !event.altKey && event.shiftKey === shift;
}
