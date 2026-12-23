/**
 * Acesso-02 Este computador. No option comes checked; Continuar waits for a
 * choice. ↑ ↓ change the option, Enter continues (docs/11-telas.md).
 */
import { useState, type KeyboardEvent } from "react";
import { commands, type Computer } from "../../../ipc/bindings";
import { t, type MessageKey } from "../../../i18n";
import type { StepProps } from "../FirstUse";

const OPTIONS: ReadonlyArray<{ value: Computer; title: MessageKey; text: MessageKey }> = [
  {
    value: "personal",
    title: "firstUse.computer.personal",
    text: "firstUse.computer.personalText",
  },
  { value: "shared", title: "firstUse.computer.shared", text: "firstUse.computer.sharedText" },
];

const MOVES: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

export function ComputerStep({ next, back }: StepProps) {
  const [choice, setChoice] = useState<Computer | null>(null);
  const [saving, setSaving] = useState(false);

  async function confirm() {
    if (!choice || saving) return;
    setSaving(true);
    try {
      await commands.settingsSetComputer(choice);
      next();
    } finally {
      setSaving(false);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      void confirm();
      return;
    }
    const move = MOVES[event.key];
    if (move === undefined) return;
    event.preventDefault();
    const current = OPTIONS.findIndex((o) => o.value === choice);
    const target = OPTIONS[(current + move + OPTIONS.length) % OPTIONS.length] ?? OPTIONS[0];
    if (!target) return;
    setChoice(target.value);
    event.currentTarget.querySelector<HTMLElement>(`[data-value="${target.value}"]`)?.focus();
  }

  return (
    <section className="obc">
      <h1 tabIndex={-1}>{t("firstUse.computer.title")}</h1>
      <p>{t("firstUse.computer.text")}</p>
      <div
        role="radiogroup"
        aria-label={t("firstUse.computer.group")}
        className="opt-list"
        onKeyDown={onKeyDown}
      >
        {OPTIONS.map((o, i) => (
          <button
            key={o.value}
            type="button"
            className="opt"
            role="radio"
            data-value={o.value}
            aria-checked={choice === o.value}
            tabIndex={choice === o.value || (choice === null && i === 0) ? 0 : -1}
            onClick={() => setChoice(o.value)}
          >
            <span className="radio" />
            <span className="opt-text">
              <span className="opt-title">{t(o.title)}</span>
              <span className="opt-sub">{t(o.text)}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="ob-actions">
        <button type="button" className="btn gho" onClick={back}>
          {t("firstUse.back")}
        </button>
        <button
          type="button"
          className="btn pri ml"
          disabled={!choice || saving}
          onClick={() => void confirm()}
        >
          {t("firstUse.continue")}
        </button>
      </div>
    </section>
  );
}
