/** Differences between the two systems that show on the screen. */
export const isMac = /Mac/.test(navigator.userAgent);

/** A shortcut as each system writes it (docs/06, "Tags e teclas"). */
export function shortcut(key: string): string {
  return isMac ? `⌘${key}` : `Ctrl+${key}`;
}

/** With Option on macOS and Alt on Windows (docs/07, "Atalhos"). */
export function altShortcut(key: string): string {
  return isMac ? `⌘⌥${key}` : `Ctrl+Alt+${key}`;
}

/** ⌘⌥ on macOS, Ctrl+Alt on Windows. */
export function hasCommandAlt(event: KeyboardEvent): boolean {
  const [command, other] = isMac ? [event.metaKey, event.ctrlKey] : [event.ctrlKey, event.metaKey];
  // AltGr on the ABNT2 keyboard also arrives as Ctrl+Alt: it types characters.
  return (
    command && !other && event.altKey && !event.shiftKey && !event.getModifierState("AltGraph")
  );
}

/** ⌘ on macOS, Ctrl on Windows, alone or with Shift. */
export function hasCommand(event: KeyboardEvent, shift = false): boolean {
  const [command, other] = isMac ? [event.metaKey, event.ctrlKey] : [event.ctrlKey, event.metaKey];
  return command && !other && !event.altKey && event.shiftKey === shift;
}
