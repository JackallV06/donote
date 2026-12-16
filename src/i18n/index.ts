import ptBR from "./pt-BR.json";

export type MessageKey = keyof typeof ptBR;

/**
 * Every interface text comes from pt-BR.json (CLAUDE.md, conventions).
 * `{name}` in a text is replaced by `vars.name`.
 */
export function t(key: MessageKey, vars?: Record<string, string>): string {
  let text: string = ptBR[key];
  for (const [name, value] of Object.entries(vars ?? {})) {
    text = text.split(`{${name}}`).join(value);
  }
  return text;
}
