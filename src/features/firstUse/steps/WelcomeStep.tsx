/** Acesso-01 Boas-vindas (texts approved by the owner on 23/12/2026). */
import { Cloud, FileText, WifiOff, type LucideIcon } from "lucide-react";
import { t, type MessageKey } from "../../../i18n";
import type { StepProps } from "../FirstUse";

const ICON_SIZE = 18;
const LOGO_SIZE = 40;

const POINTS: ReadonlyArray<[LucideIcon, MessageKey]> = [
  [Cloud, "firstUse.welcome.place"],
  [FileText, "firstUse.welcome.files"],
  [WifiOff, "firstUse.welcome.offline"],
];

export function WelcomeStep({ next }: StepProps) {
  return (
    <section className="obc">
      <div className="ob-logo">
        <svg width={LOGO_SIZE} height={LOGO_SIZE} viewBox="0 0 22 22" aria-hidden="true">
          <path d="M4 2.5h9.5l4.5 4.5v12.5H4z" fill="var(--accent)" />
          <path d="M13.5 2.5V7H18" fill="none" stroke="var(--bg-raised)" strokeWidth="1.5" />
        </svg>
      </div>
      <h1 tabIndex={-1}>{t("firstUse.welcome.title")}</h1>
      <p>{t("firstUse.welcome.text")}</p>
      <ul className="ob-points">
        {POINTS.map(([Icon, key]) => (
          <li key={key}>
            <Icon size={ICON_SIZE} strokeWidth={1.5} aria-hidden="true" />
            <span>{t(key)}</span>
          </li>
        ))}
      </ul>
      <div className="ob-actions">
        <button type="button" className="btn pri ml" onClick={next} autoFocus>
          {t("firstUse.welcome.start")}
        </button>
      </div>
    </section>
  );
}
