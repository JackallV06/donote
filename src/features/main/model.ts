/**
 * What the main screen shows, worked out from the listing of the core: the
 * notebook tree, the notes of the selected view, dates and which regions fit
 * in the window. Pure functions, no state.
 */
import type { ListedNote, Listing } from "../../ipc/bindings";

/** The view selected in the sidebar. */
export type View = { kind: "all" } | { kind: "notebook"; path: string };

export interface TreeItem {
  path: string;
  name: string;
  /** 1 at the top, as in `aria-level`. */
  level: number;
  /** Notes in it and in the notebooks inside it (App-13). */
  count: number;
  hasChildren: boolean;
  /** Room for the arrow: this one or a notebook beside it has others inside. */
  arrowRoom: boolean;
}

const SEPARATOR = "/";
const collator = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true });

function isInside(notebook: string, path: string): boolean {
  return notebook === path || notebook.startsWith(path + SEPARATOR);
}

/** The path and every path above it: "a/b" gives "a" and "a/b". */
export function withAncestors(path: string): string[] {
  const parts = path.split(SEPARATOR);
  return parts.map((_, i) => parts.slice(0, i + 1).join(SEPARATOR));
}

function byName(a: string, b: string): number {
  const [left, right] = [a.split(SEPARATOR), b.split(SEPARATOR)];
  const at = left.findIndex((part, i) => part !== right[i]);
  if (at === -1) return left.length - right.length;
  if (right[at] === undefined) return 1;
  return collator.compare(left[at] ?? "", right[at]) || (a < b ? -1 : 1);
}

/** The visible lines of the tree, in alphabetical order, parents first. */
export function visibleTree(listing: Listing, expanded: ReadonlySet<string>): TreeItem[] {
  const paths = new Set(listing.notebooks.flatMap(withAncestors));
  const counts = new Map<string, number>();
  const parents = new Set<string>();
  for (const note of listing.notes) {
    if (note.notebook === "") continue;
    for (const path of withAncestors(note.notebook)) {
      paths.add(path);
      counts.set(path, (counts.get(path) ?? 0) + 1);
    }
  }
  for (const path of paths)
    withAncestors(path)
      .slice(0, -1)
      .forEach((p) => parents.add(p));
  const parentOf = (path: string) => withAncestors(path).slice(0, -1).pop() ?? "";
  const withArrows = new Set([...parents].map(parentOf));
  return [...paths]
    .sort(byName)
    .filter((path) =>
      withAncestors(path)
        .slice(0, -1)
        .every((p) => expanded.has(p)),
    )
    .map((path) => {
      const parts = path.split(SEPARATOR);
      return {
        path,
        name: parts[parts.length - 1] ?? path,
        level: parts.length,
        count: counts.get(path) ?? 0,
        hasChildren: parents.has(path),
        arrowRoom: withArrows.has(parentOf(path)),
      };
    });
}

function time(text: string | null | undefined): number {
  const value = Date.parse(text ?? "");
  return Number.isNaN(value) ? 0 : value;
}

/**
 * When the note last changed, in milliseconds; 0 when nothing says it. The
 * later of the two dates, since another app may edit the note and leave the
 * front matter as it was.
 */
export function changedAt(note: Pick<ListedNote, "updated" | "modified">): number {
  return Math.max(time(note.updated), time(note.modified));
}

/** The notes of a view, last changed first (docs/02, "Notas"). */
export function notesOf(listing: Listing, view: View): ListedNote[] {
  return listing.notes
    .filter((note) => view.kind === "all" || isInside(note.notebook, view.path))
    .map((note) => ({ note, at: changedAt(note) }))
    .sort((a, b) => b.at - a.at || collator.compare(a.note.title, b.note.title))
    .map(({ note }) => note);
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const MONTHS = "jan. fev. mar. abr. mai. jun. jul. ago. set. out. nov. dez.".split(" ");
const pad = (n: number) => String(n).padStart(2, "0");

function daysBetween(from: Date, to: Date): number {
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((day(to) - day(from)) / DAY);
}

/**
 * The date of a note (docs/07, "Guia de redação"): the time today, "Ontem",
 * "12 dez." and, over a year ago, "12/12/2025".
 */
export function shortDate(at: number, now: number): string {
  if (at === 0) return "";
  const [date, today] = [new Date(at), new Date(now)];
  const days = daysBetween(date, today);
  if (days <= 0) return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  if (days === 1) return "Ontem";
  if (now - at < 365 * DAY) return `${date.getDate()} ${MONTHS[date.getMonth()] ?? ""}`;
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

/** "3 s", "2 min" or "5 h"; null from 24 hours on, when the date takes over. */
export function elapsed(at: number, now: number): string | null {
  const passed = Math.max(0, now - at);
  if (at === 0 || passed >= DAY) return null;
  if (passed < MINUTE) return `${Math.floor(passed / 1000)} s`;
  if (passed < HOUR) return `${Math.floor(passed / MINUTE)} min`;
  return `${Math.floor(passed / HOUR)} h`;
}

// docs/06, section 1.
export const SIDEBAR = { min: 200, max: 360, initial: 248 };
const LIST_MIN = 300;
const EDITOR_MIN = 560;

export function clampSidebar(width: number): number {
  return Math.min(SIDEBAR.max, Math.max(SIDEBAR.min, Math.round(width)));
}

/** Whether the list has its own column or opens as a layer (D34). */
export function listFits(windowWidth: number, sidebarWidth: number): boolean {
  return sidebarWidth + LIST_MIN + EDITOR_MIN <= windowWidth;
}
