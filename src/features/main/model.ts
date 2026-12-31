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
  /** Path of the notebook it is in; empty at the top. */
  parent: string;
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

export function parentOf(path: string): string {
  return path.slice(0, Math.max(0, path.lastIndexOf(SEPARATOR)));
}

export function nameOf(path: string): string {
  return path.slice(path.lastIndexOf(SEPARATOR) + 1);
}

/** `path` after the notebook `from` became `to`. */
export function remap(path: string, from: string, to: string): string {
  return isInside(path, from) ? to + path.slice(from.length) : path;
}

/**
 * The note a `[[link]]` points to: by title or by the end of the path, as in
 * Obsidian. Among notes of the same name, the one in the same notebook, then
 * the one with the shortest path.
 */
export function linkedNote(notes: ListedNote[], target: string, from: string): string | null {
  const plainPath = (path: string) =>
    path.normalize("NFC").replace(/\.md$/i, "").toLocaleLowerCase("pt-BR");
  const wanted = SEPARATOR + plainPath(target).replace(/^\/+/, "");
  const found = notes
    .map((n) => n.path)
    .filter((path) => (SEPARATOR + plainPath(path)).endsWith(wanted))
    .sort((a, b) => a.length - b.length || collator.compare(a, b));
  return found.find((path) => parentOf(path) === parentOf(from)) ?? found[0] ?? null;
}

/** Parents first; inside each, the manual order and then the alphabet. */
function inOrder(order: Listing["order"]): (a: string, b: string) => number {
  return (a, b) => {
    const [left, right] = [a.split(SEPARATOR), b.split(SEPARATOR)];
    const at = left.findIndex((part, i) => part !== right[i]);
    if (at === -1) return left.length - right.length;
    const [one, other] = [left[at] ?? "", right[at]];
    if (other === undefined) return 1;
    const names = order[left.slice(0, at).join(SEPARATOR)] ?? [];
    const place = (name: string) => {
      const index = names.indexOf(name);
      return index === -1 ? names.length : index;
    };
    return place(one) - place(other) || collator.compare(one, other) || (a < b ? -1 : 1);
  };
}

/** The visible lines of the tree; without `expanded`, all of them. */
export function visibleTree(listing: Listing, expanded?: ReadonlySet<string>): TreeItem[] {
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
  const withArrows = new Set([...parents].map(parentOf));
  return [...paths]
    .sort(inOrder(listing.order))
    .filter((path) =>
      withAncestors(path)
        .slice(0, -1)
        .every((p) => !expanded || expanded.has(p)),
    )
    .map((path) => {
      const parts = path.split(SEPARATOR);
      return {
        path,
        name: nameOf(path),
        parent: parentOf(path),
        level: parts.length,
        count: counts.get(path) ?? 0,
        hasChildren: parents.has(path),
        arrowRoom: withArrows.has(parentOf(path)),
      };
    });
}

/** Where a dragged notebook would land on `over`. */
export type DropZone = "before" | "inside" | "after";
export interface Drop {
  parent: string;
  /** The names in `parent` after the drop; null when the order is as it was. */
  order: string[] | null;
}

/** null when `path` cannot go there: into itself, or where it already is. */
export function dropOf(listing: Listing, path: string, over: string, zone: DropZone): Drop | null {
  if (isInside(over, path)) return null;
  if (zone === "inside") return over === parentOf(path) ? null : { parent: over, order: null };
  const parent = parentOf(over);
  const before = visibleTree(listing)
    .filter((item) => item.parent === parent)
    .map((item) => item.name);
  const name = nameOf(path);
  const moving = parentOf(path) !== parent;
  // Moving in beside one of the same name: the core gives it another.
  const order = before.filter((n) => n !== name || nameOf(over) === n);
  order.splice(order.indexOf(nameOf(over)) + (zone === "after" ? 1 : 0), 0, name);
  if (!moving && order.every((n, i) => n === before[i])) return null;
  return { parent, order };
}

/** Where "Mover para…" can take a notebook: not into itself. */
export function destinations(listing: Listing, path: string): TreeItem[] {
  return visibleTree(listing).filter((item) => !isInside(item.path, path));
}

/** Without accents and case, as the search will be (docs/03, "Busca"). */
export function plain(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** What goes to the trash with a notebook. */
export function contentsOf(listing: Listing, path: string): { notes: number; inside: string[] } {
  return {
    notes: listing.notes.filter((n) => isInside(n.notebook, path)).length,
    inside: visibleTree(listing)
      .filter((item) => item.path !== path && isInside(item.path, path))
      .map((item) => item.name),
  };
}

/** Now, as the notes write it: "2026-12-15T17:20:40-03:00". */
export function localTimestamp(date: Date): string {
  const offset = -date.getTimezoneOffset();
  const [hours, minutes] = [Math.floor(Math.abs(offset) / 60), Math.abs(offset) % 60];
  const shifted = new Date(date.getTime() + offset * MINUTE).toISOString().slice(0, 19);
  return `${shifted}${offset < 0 ? "-" : "+"}${pad(hours)}:${pad(minutes)}`;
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
