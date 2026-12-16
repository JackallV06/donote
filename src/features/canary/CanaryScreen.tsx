/**
 * Provisional screen of the canary build (story 0.1-02). It exists only in the
 * canary build (VITE_DONOTE_CANARY=1) and is not part of the app's interface.
 *
 * It receives a note containing the canary from the core, puts it in the DOM
 * (text box and rendered copy), edits it like a person typing would, and sends
 * the edit back. Everything stays in memory; the canary test checks the disk.
 */
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { t } from "../../i18n";

/** Must match EDIT_SUFFIX in src-tauri/src/canary.rs. */
export const EDIT_SUFFIX = " editado";

export function CanaryScreen() {
  const [text, setText] = useState("");

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const note = await invoke<string>("canary_note_text");
      if (cancelled) return;
      setText(note);
      // Let the original text render once before editing it.
      await new Promise((resolve) => setTimeout(resolve, 50));
      if (cancelled) return;
      const edited = note + EDIT_SUFFIX;
      setText(edited);
      await invoke("canary_report_edit", { text: edited });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main style={{ padding: 24, display: "grid", gap: 16 }}>
      <h1 style={{ margin: 0, fontSize: 18 }}>{t("canary.title")}</h1>
      <textarea
        aria-label={t("canary.noteLabel")}
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={12}
        style={{ fontFamily: "var(--font-note)", fontSize: 16 }}
      />
      <article data-testid="canary-preview" style={{ whiteSpace: "pre-wrap" }}>
        {text}
      </article>
    </main>
  );
}
