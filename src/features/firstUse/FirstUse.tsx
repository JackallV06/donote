/**
 * First use (docs/07-ux.md, "Primeiro uso"; screens Acesso-01 to Acesso-05 of
 * docs/11-telas.md). Until v0.6 there is no import step: five steps
 * (docs/09-plano.md, 0.2-02). Each step is a card; Continuar and Voltar move
 * the card as in docs/13-movimento.md ("Acesso e primeiro uso").
 */
import { useEffect, useRef, useState, type AnimationEvent, type ComponentType } from "react";
import { WindowDrag } from "../../components/WindowDrag";
import { t } from "../../i18n";
import { ComputerStep } from "./steps/ComputerStep";
import { FolderStep } from "./steps/FolderStep";
import { LoginStep } from "./steps/LoginStep";
import { ServerStep } from "./steps/ServerStep";
import { WelcomeStep } from "./steps/WelcomeStep";
import "./firstUse.css";

export const STEPS = ["welcome", "computer", "server", "login", "folder"] as const;
export type StepId = (typeof STEPS)[number];

type Direction = "fwd" | "back";
type Anim = `in-${Direction}` | `out-${Direction}` | undefined;

/** Longest card exit, slow-motion included (motion.css: --d-fast × 5). */
const EXIT_FALLBACK_MS = 800;

export interface StepProps {
  next: () => void;
  back: () => void;
  server: string;
  setServer: (server: string) => void;
}

const VIEWS: Record<StepId, ComponentType<StepProps>> = {
  welcome: WelcomeStep,
  computer: ComputerStep,
  server: ServerStep,
  login: LoginStep,
  folder: FolderStep,
};

export function FirstUse({
  onDone,
  initialServer = "",
}: {
  onDone: () => void;
  initialServer?: string;
}) {
  const [index, setIndex] = useState(0);
  const [anim, setAnim] = useState<Anim>(undefined);
  const [filled, setFilled] = useState<number | null>(null);
  const [server, setServer] = useState(initialServer);
  const pending = useRef<{ to: number; dir: Direction } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const heading = useRef<HTMLDivElement>(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function finishExit() {
    const move = pending.current;
    if (!move) return;
    pending.current = null;
    window.clearTimeout(timer.current);
    setIndex(move.to);
    setFilled(move.dir === "fwd" ? move.to : null);
    setAnim(`in-${move.dir}`);
    window.requestAnimationFrame(() => heading.current?.querySelector("h1")?.focus());
  }

  function go(to: number, dir: Direction) {
    if (pending.current) return;
    pending.current = { to, dir };
    setAnim(`out-${dir}`);
    timer.current = window.setTimeout(finishExit, EXIT_FALLBACK_MS);
  }

  function onAnimationEnd(event: AnimationEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    if (anim?.startsWith("out")) finishExit();
    else setAnim(undefined);
  }

  const step = STEPS[index] ?? "welcome";
  const View = VIEWS[step];
  const props: StepProps = {
    server,
    setServer,
    next: () => (index + 1 < STEPS.length ? go(index + 1, "fwd") : onDone()),
    back: () => index > 0 && go(index - 1, "back"),
  };
  const total = STEPS.length;
  const label = t("firstUse.step", { n: String(index + 1), total: String(total) });

  return (
    <div className={step === "login" ? "ob wide" : "ob"}>
      <WindowDrag />
      <div
        className="steps"
        role="progressbar"
        aria-label={label}
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={index + 1}
      >
        {STEPS.map((id, i) => (
          <i
            key={id}
            className={[i <= index ? "on" : "", i === filled ? "fill" : ""].join(" ").trim()}
          />
        ))}
      </div>
      <div className="ob-count">{label}</div>
      <div
        ref={heading}
        className="step"
        data-anim={anim}
        data-step={step}
        onAnimationEnd={onAnimationEnd}
        style={{ width: "100%", display: "flex", justifyContent: "center" }}
      >
        <View {...props} />
      </div>
    </div>
  );
}
