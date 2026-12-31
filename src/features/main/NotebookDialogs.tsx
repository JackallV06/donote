/** "Mover para…" and "Excluir caderno" (Comp-25). */
import { useRef, useState } from "react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import * as Dialog from "@radix-ui/react-dialog";
import { Folder, Search } from "lucide-react";
import type { Listing } from "../../ipc/bindings";
import { t } from "../../i18n";
import { contentsOf, destinations, nameOf, parentOf, plain } from "./model";

/** The top level, as a destination. */
const TOP = "";

export function MoveNotebookDialog({
  listing,
  path,
  onClose,
  onMove,
}: {
  listing: Listing;
  path: string;
  onClose: () => void;
  onMove: (parent: string) => void;
}) {
  const [open, setOpen] = useState(true);
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<string | null>(null);
  const current = parentOf(path);
  const wanted = plain(query.trim());
  const all = destinations(listing, path);
  const matches = all.filter((item) => plain(item.name).includes(wanted));
  // What contains a match stays, to say where it is.
  const shown = all.filter((item) => matches.some((m) => `${m.path}/`.startsWith(`${item.path}/`)));
  const visible = chosen === TOP ? wanted === "" : shown.some((item) => item.path === chosen);
  const target = visible ? chosen : null;

  const option = (value: string, name: string, level: number) => (
    <label key={value} className="nav" style={{ paddingLeft: 10 + (level - 1) * 18 }}>
      <input
        type="radio"
        name="destination"
        checked={target === value}
        disabled={value === current}
        onChange={() => setChosen(value)}
      />
      {value !== TOP && <Folder size={16} strokeWidth={1.5} aria-hidden />}
      <span className="name">{name}</span>
    </label>
  );

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="dlg" onCloseAutoFocus={onClose}>
          <Dialog.Title>{t("notebook.move.title", { name: nameOf(path) })}</Dialog.Title>
          <Dialog.Description>{t("notebook.move.text")}</Dialog.Description>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (target === null) return;
              onMove(target);
              setOpen(false);
            }}
          >
            <div className="field search">
              <Search size={16} strokeWidth={1.5} aria-hidden />
              <input
                aria-label={t("notebook.move.search")}
                placeholder={t("notebook.move.search")}
                autoComplete="off"
                spellCheck={false}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="destinations" role="radiogroup" aria-label={t("main.notebooks")}>
              {wanted === "" && option(TOP, t("notebook.move.top"), 1)}
              {shown.map((item) => option(item.path, item.name, item.level))}
            </div>
            <div className="dlg-actions">
              <Dialog.Close asChild>
                <button type="button" className="btn gho">
                  {t("dialog.cancel")}
                </button>
              </Dialog.Close>
              <button type="submit" className="btn pri" disabled={target === null}>
                {target === null || target === TOP
                  ? t(target === null ? "notebook.move" : "notebook.move.confirmTop")
                  : t("notebook.move.confirm", { name: nameOf(target) })}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** "As 9 notas e o subcaderno “Lisboa” vão para a lixeira. …" */
function whatGoes(listing: Listing, path: string): string {
  const { notes, inside } = contentsOf(listing, path);
  const count = (n: number) => n.toLocaleString("pt-BR");
  const parts: string[] = [];
  if (notes === 1) parts.push(t("notebook.delete.notes.one"));
  if (notes > 1) parts.push(t("notebook.delete.notes.many", { count: count(notes) }));
  if (inside.length === 1) parts.push(t("notebook.delete.inside.one", { name: inside[0] ?? "" }));
  if (inside.length > 1)
    parts.push(t("notebook.delete.inside.many", { count: count(inside.length) }));
  const [first = "", second] = parts;
  const what = second ? t("notebook.delete.both", { notes: first, inside: second }) : first;
  return t(notes + inside.length === 1 ? "notebook.delete.text.one" : "notebook.delete.text.many", {
    what: what.charAt(0).toLocaleUpperCase("pt-BR") + what.slice(1),
  });
}

export function DeleteNotebookDialog({
  listing,
  path,
  onClose,
  onDelete,
}: {
  listing: Listing;
  path: string;
  onClose: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(true);
  const cancel = useRef<HTMLButtonElement>(null);
  return (
    <AlertDialog.Root open={open} onOpenChange={setOpen}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="overlay" />
        <AlertDialog.Content
          className="dlg"
          onOpenAutoFocus={(e) => {
            // The destructive button is never the default of Enter (Comp-25).
            e.preventDefault();
            cancel.current?.focus();
          }}
          onCloseAutoFocus={onClose}
        >
          <AlertDialog.Title>
            {t("notebook.delete.title", { name: nameOf(path) })}
          </AlertDialog.Title>
          <AlertDialog.Description>{whatGoes(listing, path)}</AlertDialog.Description>
          <div className="dlg-actions">
            <AlertDialog.Cancel asChild>
              <button ref={cancel} type="button" className="btn gho">
                {t("dialog.cancel")}
              </button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <button type="button" className="btn dng" onClick={onDelete}>
                {t("notebook.delete.confirm")}
              </button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
