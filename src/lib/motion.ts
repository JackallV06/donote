/** Motion helpers (docs/13-movimento.md, section 8). */
import { useEffect } from "react";
import { flushSync } from "react-dom";

const REDUCED = "(prefers-reduced-motion: reduce)";

/** Writes `data-motion` on `<html>`, which all the motion CSS obeys. */
export function useMotionPreference(): void {
  useEffect(() => {
    const query = window.matchMedia(REDUCED);
    const apply = () => {
      if (query.matches) document.documentElement.dataset.motion = "reduced";
      else delete document.documentElement.dataset.motion;
    };
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);
}

/**
 * Changes the layout with a View Transition; without support, just changes it.
 * `kind` is a class on `<html>` while it runs (`vt-focus` in motion.css).
 */
export function withViewTransition(update: () => void, kind?: string): void {
  if (!("startViewTransition" in document)) {
    update();
    return;
  }
  const root = document.documentElement;
  if (kind) root.classList.add(kind);
  const transition = document.startViewTransition(() => flushSync(update));
  const done = () => {
    if (kind) root.classList.remove(kind);
  };
  transition.finished.then(done, done);
}
