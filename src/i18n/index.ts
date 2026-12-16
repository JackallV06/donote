import ptBR from "./pt-BR.json";

export type MessageKey = keyof typeof ptBR;

/** Every interface text comes from pt-BR.json (CLAUDE.md, conventions). */
export function t(key: MessageKey): string {
  return ptBR[key];
}
