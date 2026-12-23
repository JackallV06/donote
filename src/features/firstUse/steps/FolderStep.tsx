/**
 * Acesso-05 Pasta das notas (docs/07-ux.md, step 5). Lists the folders of the
 * user's Nextcloud; double click enters a folder and the path above becomes
 * clickable. "Nova pasta" adds an editable row marked "Será criada"; the
 * folder is created only on Continuar. A shared folder asks first.
 */
import { useEffect, useState } from "react";
import { ChevronRight, Folder, FolderPlus, Info } from "lucide-react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { commands, type FolderError, type FolderItem } from "../../../ipc/bindings";
import { t } from "../../../i18n";
import type { StepProps } from "../FirstUse";
import { folderMessage } from "../messages";

const ICON = 16;
const SMALL_ICON = 14;

type Choice = { kind: "existing"; folder: FolderItem } | { kind: "new" };

const join = (parent: string, name: string) => (parent ? `${parent}/${name}` : name);

export function FolderStep({ next, back, server }: StepProps) {
  const [path, setPath] = useState("");
  const [folders, setFolders] = useState<FolderItem[] | null>(null);
  const [error, setError] = useState<FolderError | null>(null);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [newName, setNewName] = useState<string | null>(null);
  const [confirmShared, setConfirmShared] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let current = true;
    async function load() {
      setFolders(null);
      setError(null);
      try {
        const list = await commands.foldersList(path);
        if (current) setFolders(list);
      } catch (e) {
        if (current) setError(e as FolderError);
      }
    }
    void load();
    return () => {
      current = false;
    };
  }, [path]);

  function enter(target: string) {
    setChoice(null);
    setNewName(null);
    setPath(target);
  }

  function addNew() {
    setNewName(t("firstUse.folder.newName"));
    setChoice({ kind: "new" });
  }

  const trimmedNew = newName?.trim() ?? "";
  const chosenName = choice?.kind === "existing" ? choice.folder.name : trimmedNew;
  const ready = choice !== null && chosenName !== "" && !saving;

  async function save() {
    if (!choice) return;
    setConfirmShared(false);
    setSaving(true);
    setError(null);
    try {
      if (choice.kind === "existing") await commands.notesFolderChoose(choice.folder.path, false);
      else await commands.notesFolderChoose(join(path, trimmedNew), true);
      next();
    } catch (e) {
      setError(e as FolderError);
    } finally {
      setSaving(false);
    }
  }

  function onContinue() {
    if (choice?.kind === "existing" && choice.folder.shared) setConfirmShared(true);
    else void save();
  }

  const crumbs = path ? path.split("/") : [];

  return (
    <section className="obc">
      <h1 tabIndex={-1}>{t("firstUse.folder.title")}</h1>
      <p>{t("firstUse.folder.text")}</p>
      <div className="folder-head">
        <nav aria-label={t("firstUse.folder.root")} className="folder-head">
          <button type="button" className="crumb" onClick={() => enter("")} disabled={!path}>
            {t("firstUse.folder.root")}
          </button>
          {crumbs.map((name, i) => (
            <span key={crumbs.slice(0, i + 1).join("/")} className="folder-head">
              <ChevronRight size={SMALL_ICON} aria-hidden="true" />
              <button
                type="button"
                className="crumb"
                disabled={i === crumbs.length - 1}
                onClick={() => enter(crumbs.slice(0, i + 1).join("/"))}
              >
                {name}
              </button>
            </span>
          ))}
        </nav>
        <button
          type="button"
          className="btn sec sm-b ml"
          onClick={addNew}
          disabled={newName !== null}
        >
          <FolderPlus size={SMALL_ICON} aria-hidden="true" />
          {t("firstUse.folder.new")}
        </button>
      </div>
      <div
        className="folders"
        role="listbox"
        aria-label={t("firstUse.folder.list")}
        aria-busy={folders === null}
      >
        {folders === null && !error && <i className="spin" aria-hidden="true" />}
        {folders?.map((f) => (
          <button
            key={f.path}
            type="button"
            className="folder"
            role="option"
            aria-selected={choice?.kind === "existing" && choice.folder.path === f.path}
            onClick={() => setChoice({ kind: "existing", folder: f })}
            onDoubleClick={() => enter(f.path)}
            onKeyDown={(e) => e.key === "ArrowRight" && enter(f.path)}
          >
            <Folder size={ICON} aria-hidden="true" />
            <span>{f.name}</span>
          </button>
        ))}
        {newName !== null && (
          <div
            className="folder"
            role="option"
            aria-selected={choice?.kind === "new"}
            onClick={() => setChoice({ kind: "new" })}
          >
            <FolderPlus size={ICON} aria-hidden="true" />
            <input
              aria-label={t("firstUse.folder.new")}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onFocus={(e) => {
                e.target.select();
                setChoice({ kind: "new" });
              }}
              autoFocus
            />
            <span className="chip ml">{t("firstUse.folder.willCreate")}</span>
          </div>
        )}
      </div>
      {error ? (
        <div className="ob-note bad" role="alert">
          {folderMessage(error, server)}
        </div>
      ) : (
        <div className="ob-help">
          <Info size={SMALL_ICON} aria-hidden="true" />
          {t("firstUse.folder.help")}
        </div>
      )}
      <div className="ob-actions">
        <button type="button" className="btn gho" onClick={back}>
          {t("firstUse.back")}
        </button>
        <button type="button" className="btn pri ml" disabled={!ready} onClick={onContinue}>
          {t("firstUse.continue")}
        </button>
      </div>
      <AlertDialog.Root open={confirmShared} onOpenChange={setConfirmShared}>
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="overlay" />
          <AlertDialog.Content className="dlg">
            <AlertDialog.Title>
              {t("firstUse.folder.sharedTitle", { folder: chosenName })}
            </AlertDialog.Title>
            <AlertDialog.Description>{t("firstUse.folder.sharedText")}</AlertDialog.Description>
            <div className="dlg-actions">
              <AlertDialog.Cancel asChild>
                <button type="button" className="btn gho">
                  {t("firstUse.folder.cancel")}
                </button>
              </AlertDialog.Cancel>
              <AlertDialog.Action asChild>
                <button type="button" className="btn pri" onClick={() => void save()}>
                  {t("firstUse.folder.useAnyway")}
                </button>
              </AlertDialog.Action>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </section>
  );
}
