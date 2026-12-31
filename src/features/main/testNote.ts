import type { ListedNote } from "../../ipc/bindings";

/** A listed note for the tests, from its path. */
export function note(path: string, extra: Partial<ListedNote> = {}): ListedNote {
  const at = path.lastIndexOf("/");
  return {
    path,
    notebook: at === -1 ? "" : path.slice(0, at),
    title: path.slice(at + 1, -".md".length),
    tags: [],
    snippet: "",
    updated: null,
    modified: null,
    ...extra,
  };
}
