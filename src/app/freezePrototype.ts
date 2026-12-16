/**
 * Freezes `Object.prototype` before any other code of the app runs, so no
 * library can pollute it.
 *
 * Tauri's own `freezePrototype` option injects this into every window,
 * including the Nextcloud login window, whose page stops working with it
 * (blank page). So it is off in `tauri.conf.json` and done here, only in the
 * app's own pages. This module must stay the first import of `main.tsx`.
 */
Object.freeze(Object.prototype);
