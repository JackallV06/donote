import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import type { Listing } from "../../ipc/bindings";
import { MainScreen } from "./MainScreen";
import { note } from "./testNote";

const SERVER = "https://nuvem.exemplo.com.br";
const SESSION = { server: SERVER, loginName: "usuario", remembered: true };
const LISTING: Listing = {
  notebooks: ["Pessoal", "Projetos", "Projetos/DoNote", "Vazio"],
  notes: [
    note("Projetos/DoNote/Ideias.md", {
      snippet: "Um app de notas",
      updated: "2026-12-15T17:20:40-03:00",
    }),
    note("Projetos/DoNote/Atalhos.md", { updated: "2026-12-14T17:20:40-03:00" }),
    note("Pessoal/Agenda.md", { updated: "2026-12-13T17:20:40-03:00" }),
  ],
};

type Handlers = Record<string, (args: Record<string, unknown>) => unknown>;
let calls: string[];

function ipc(handlers: Handlers = {}) {
  calls = [];
  const all: Handlers = {
    notes_list: () => LISTING,
    session_restore: () => SESSION,
    notes_download: () => ({ downloaded: 0, removed: 0 }),
    note_open: ({ path }) => `Texto de ${String(path)}\n- [ ] tarefa`,
    settings_open: () => null,
    ...handlers,
  };
  mockIPC((cmd, args) => {
    calls.push(cmd);
    const handler = all[cmd];
    if (!handler) throw new Error(`unexpected ${cmd}`);
    return handler(args as Record<string, unknown>);
  });
}

function show(width = 1280) {
  window.innerWidth = width;
  const onFolderChanged = vi.fn();
  const view = render(
    <MainScreen server={SERVER} folder="DoNote" onFolderChanged={onFolderChanged} />,
  );
  return { ...view, onFolderChanged };
}

const list = () => screen.getByRole("listbox", { name: "Notas" });
const titles = () =>
  within(list())
    .getAllByRole("option")
    .map((o) => o.querySelector(".t")?.textContent);
const failWith = (kind: string) => ({
  notes_download: () => {
    throw { kind };
  },
});

beforeEach(() => {
  // jsdom has no layout: give the list a height, so its lines exist.
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(106);
});

afterEach(() => {
  cleanup();
  clearMocks();
  vi.restoreAllMocks();
});

describe("main screen (0.3-01)", () => {
  it("opens from the local copy with every note, before the Nextcloud answers", async () => {
    ipc({ notes_download: () => new Promise(() => undefined) });
    show();
    expect(await screen.findByRole("heading", { name: "Todas as notas" })).toBeTruthy();
    expect(titles()).toEqual(["Ideias", "Atalhos", "Agenda"]);
    expect(screen.getByText("Um app de notas")).toBeTruthy();
    expect(screen.getByText("nuvem.exemplo.com.br")).toBeTruthy();
    expect(screen.getByText("Pasta DoNote")).toBeTruthy();
    expect(screen.queryByText("Salvo no Nextcloud")).toBeNull();
  });

  it("shows only what works (D77)", async () => {
    ipc();
    show();
    await screen.findByText("Salvo no Nextcloud");
    for (const name of [/Buscar/, /Tarefas/, /Tags/, /Lixeira/, /Nova nota/]) {
      expect(screen.queryByRole("button", { name })).toBeNull();
    }
  });

  it("a notebook shows its notes, with its parent and count, and opens and closes", async () => {
    ipc();
    show();
    const tree = await screen.findByRole("tree", { name: "Cadernos" });
    const names = () =>
      within(tree)
        .getAllByRole("treeitem")
        .map((i) => i.textContent);
    expect(names()).toEqual(["Pessoal1", "Projetos2", "Vazio0"]);
    const projects = within(tree).getByRole("treeitem", { name: /Projetos/ });
    expect(projects.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(projects.querySelector(".chev") as Element);
    expect(names()).toEqual(["Pessoal1", "Projetos2", "DoNote2", "Vazio0"]);
    expect(screen.getByRole("heading", { name: "Todas as notas" })).toBeTruthy();

    await userEvent.click(within(tree).getByRole("treeitem", { name: /DoNote/ }));
    expect(screen.getByRole("heading", { name: "DoNote" })).toBeTruthy();
    expect(screen.getByText("Em Projetos, 2 notas")).toBeTruthy();
    expect(titles()).toEqual(["Ideias", "Atalhos"]);

    await userEvent.click(within(tree).getByRole("treeitem", { name: /Vazio/ }));
    expect(screen.getByText("Este caderno ainda não tem notas.")).toBeTruthy();
  });

  it("opens a note by click and by the arrows, and cannot be edited yet", async () => {
    ipc();
    const { container } = show();
    expect(await screen.findByText("Selecione uma nota ou crie uma nova com Ctrl+N.")).toBeTruthy();
    await userEvent.click(await screen.findByText("Ideias"));
    expect(await screen.findByRole("heading", { level: 1, name: "Ideias" })).toBeTruthy();
    expect(await screen.findByText("Texto de Projetos/DoNote/Ideias.md")).toBeTruthy();
    expect([...container.querySelectorAll(".crumb")].map((c) => c.textContent)).toEqual([
      "Projetos",
      "DoNote",
    ]);
    const text = container.querySelector(".cm-content");
    expect(text?.getAttribute("contenteditable")).toBe("false");
    // A box cannot be marked either: nothing would keep it.
    fireEvent.mouseDown(container.querySelector(".cm-md-task") as Element);
    expect(container.querySelector(".cm-md-task")?.getAttribute("aria-checked")).toBe("false");

    fireEvent.keyDown(list(), { key: "ArrowDown" });
    expect(await screen.findByText("Texto de Projetos/DoNote/Atalhos.md")).toBeTruthy();
    fireEvent.keyDown(list(), { key: "Enter" });
    expect(document.activeElement?.hasAttribute("data-note-scroll")).toBe(true);
  });

  it("says how many notes came, and shows them as they arrive", async () => {
    let send: (p: unknown) => void = () => undefined;
    let arrived = false;
    ipc({
      notes_list: () => (arrived ? LISTING : { notebooks: [], notes: [] }),
      notes_download: ({ onProgress }) => {
        send = (onProgress as { onmessage: (p: unknown) => void }).onmessage;
        return new Promise(() => undefined);
      },
    });
    show();
    await waitFor(() => expect(calls).toContain("notes_download"));
    // Not "ready" while the notes are still coming.
    expect(screen.queryByText("Sua pasta de notas está pronta.")).toBeNull();
    arrived = true;
    send({ done: 120, total: 1312 });
    expect(await screen.findByText("Baixando 120 de 1.312 notas…")).toBeTruthy();
    expect(await screen.findByText("Ideias")).toBeTruthy();
  });

  it("an open note deleted in the Nextcloud closes; a changed one shows the new text", async () => {
    let finish: () => void = () => undefined;
    let text = "antes";
    let listing = LISTING;
    ipc({
      notes_list: () => listing,
      note_open: () => text,
      notes_download: () => new Promise((resolve) => (finish = () => resolve({}))),
    });
    show();
    await userEvent.click(await screen.findByText("Ideias"));
    expect(await screen.findByText("antes")).toBeTruthy();
    text = "depois";
    finish();
    expect(await screen.findByText("depois")).toBeTruthy();
    listing = { ...LISTING, notes: LISTING.notes.slice(1) };
    cleanup();
    show();
    await screen.findByText("Atalhos");
    expect(screen.queryByText("Ideias")).toBeNull();
  });

  it("an empty folder is ready only after the Nextcloud confirms it", async () => {
    ipc({ notes_list: () => ({ notebooks: [], notes: [] }) });
    show();
    expect(await screen.findByText("Sua pasta de notas está pronta.")).toBeTruthy();
    expect(screen.getAllByText("0 notas")).toHaveLength(2);
  });
});

describe("state of the exchange with the Nextcloud", () => {
  it("offline: the notes stay, the bar says it, and coming back tries again", async () => {
    ipc(failWith("NoConnection"));
    const { container } = show();
    expect(await screen.findByText("Sem conexão")).toBeTruthy();
    expect(titles()).toHaveLength(3);
    expect(container.querySelector(".banner")).toBeNull();
    ipc();
    fireEvent.focus(window);
    expect(await screen.findByText("Salvo no Nextcloud")).toBeTruthy();
  });

  it("access refused: asks to log in again and goes on after it", async () => {
    ipc(failWith("Unauthorized"));
    const { container } = show();
    expect(await screen.findByText("Entre de novo para salvar")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("não aceita mais o acesso");
    ipc({ login_start: () => SESSION });
    await userEvent.click(screen.getByRole("button", { name: "Entrar de novo" }));
    expect(await screen.findByText("Salvo no Nextcloud")).toBeTruthy();
    // The strip closes with a transition; until it ends nothing in it can be used.
    const strip = container.querySelector(".reveal");
    expect(strip?.getAttribute("data-state")).toBe("closed");
    expect(strip?.hasAttribute("inert")).toBe(true);
  });

  it("login not remembered: the notes show and the login is offered", async () => {
    ipc({ session_restore: () => null });
    show();
    expect(
      await screen.findByText("Entre no Nextcloud para enviar e receber alterações."),
    ).toBeTruthy();
    expect(titles()).toHaveLength(3);
    expect(calls).not.toContain("notes_download");
    ipc({
      login_start: () => {
        throw { kind: "Cancelled" };
      },
    });
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }));
    expect(screen.getByText("Entre no Nextcloud para enviar e receber alterações.")).toBeTruthy();
  });

  it("invalid certificate: says it in the bar and in the strip", async () => {
    ipc(failWith("InvalidCertificate"));
    show();
    expect(await screen.findByText("Certificado do Nextcloud inválido")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeTruthy();
  });

  it("notes folder gone: names it and offers another", async () => {
    ipc({ ...failWith("FolderNotFound"), folders_list: () => [] });
    show();
    expect(
      await screen.findByText(/A pasta DoNote não existe mais em nuvem\.exemplo\.com\.br\./),
    ).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Escolher outra pasta" }));
    expect(await screen.findByText("Onde ficam as suas notas?")).toBeTruthy();
  });

  it("folder of a newer version: says to update the app, with nothing to press", async () => {
    ipc(failWith("NewerFormat"));
    const { container } = show();
    expect(await screen.findByText(/versão mais nova do DoNote/)).toBeTruthy();
    expect(container.querySelector(".banner button")).toBeNull();
  });
});

describe("space rules (docs/06, section 1)", () => {
  const drawer = () => screen.queryByRole("dialog");

  it("without room, the list opens over the editor and a click on a note closes it", async () => {
    ipc();
    show(960);
    const button = await screen.findByRole("button", { name: "Mostrar lista" });
    expect(screen.queryByRole("listbox")).toBeNull();
    await userEvent.click(button);
    expect(drawer()).toBeTruthy();
    // The arrows open notes without closing it.
    fireEvent.keyDown(list(), { key: "ArrowDown" });
    expect(await screen.findByRole("heading", { level: 1, name: "Ideias" })).toBeTruthy();
    expect(drawer()).toBeTruthy();
    await userEvent.click(screen.getByText("Agenda"));
    expect(await screen.findByRole("heading", { level: 1, name: "Agenda" })).toBeTruthy();
    expect(drawer()).toBeNull();
  });

  it("Esc and the button close it; choosing a notebook opens it", async () => {
    ipc();
    show(960);
    const button = await screen.findByRole("button", { name: "Mostrar lista" });
    await userEvent.click(button);
    await userEvent.keyboard("{Escape}");
    expect(drawer()).toBeNull();
    await userEvent.click(button);
    await userEvent.click(button);
    expect(drawer()).toBeNull();
    await userEvent.click(await screen.findByRole("treeitem", { name: /Pessoal/ }));
    expect(within(drawer() as HTMLElement).getByText("Pessoal")).toBeTruthy();
    await userEvent.click(screen.getByRole("treeitem", { name: /Vazio/ }));
    expect(within(drawer() as HTMLElement).getByText("Vazio")).toBeTruthy();
  });

  it("Ctrl+\\ hides the sidebar, on both backslash keys", async () => {
    ipc();
    show();
    await screen.findByRole("tree");
    fireEvent.keyDown(window, { code: "Backslash", ctrlKey: true });
    expect(screen.queryByRole("tree")).toBeNull();
    expect(list()).toBeTruthy();
    fireEvent.keyDown(window, { code: "IntlBackslash", ctrlKey: true });
    expect(screen.getByRole("tree")).toBeTruthy();
  });

  it("Ctrl+Shift+\\ leaves only the editor; Esc brings the rest back", async () => {
    ipc();
    show();
    await screen.findByRole("tree");
    fireEvent.keyDown(window, { code: "Backslash", ctrlKey: true, shiftKey: true });
    expect(screen.queryByRole("tree")).toBeNull();
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(screen.queryByRole("button", { name: "Mostrar lista" })).toBeNull();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("tree")).toBeTruthy();
  });

  it("the sidebar goes from 200 to 360 px and a double click resets it", async () => {
    ipc();
    show();
    const border = await screen.findByRole("separator");
    const width = () => border.getAttribute("aria-valuenow");
    for (let i = 0; i < 20; i++) fireEvent.keyDown(border, { key: "ArrowRight" });
    expect(width()).toBe("360");
    for (let i = 0; i < 30; i++) fireEvent.keyDown(border, { key: "ArrowLeft" });
    expect(width()).toBe("200");
    fireEvent.doubleClick(border);
    expect(width()).toBe("248");
  });

  it("Ctrl+1, 2 and 3 go to each region, and Ctrl+, opens the settings", async () => {
    ipc();
    show();
    await userEvent.click(await screen.findByText("Ideias"));
    fireEvent.keyDown(window, { code: "Digit1", ctrlKey: true });
    expect(document.activeElement?.textContent).toContain("Todas as notas");
    fireEvent.keyDown(window, { code: "Digit2", ctrlKey: true });
    expect(document.activeElement).toBe(list());
    fireEvent.keyDown(window, { code: "Digit3", ctrlKey: true });
    expect(document.activeElement?.hasAttribute("data-note-scroll")).toBe(true);
    fireEvent.keyDown(window, { code: "Comma", ctrlKey: true });
    await waitFor(() => expect(calls).toContain("settings_open"));
  });
});
