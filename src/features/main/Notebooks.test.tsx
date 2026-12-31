/** Notebooks on the main screen (story 0.3-02), against a small fake core. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import type { Listing } from "../../ipc/bindings";
import { installBrowserGuards } from "../../app/browserGuards";
import { MainScreen } from "./MainScreen";
import { nameOf, parentOf, remap } from "./model";
import { note } from "./testNote";

const SERVER = "https://nuvem.exemplo.com.br";
let core: Listing;
let removeGuards: () => void;
let calls: { cmd: string; args: Record<string, unknown> }[];
/** What `notes_sync` does; sends everything when it works. */
let sync: () => unknown;

const join = (parent: string, name: string) => (parent ? `${parent}/${name}` : name);

function relocate(from: string, to: string) {
  core = {
    ...core,
    pending: core.pending + 1,
    notebooks: core.notebooks.map((p) => remap(p, from, to)),
    notes: core.notes.map((n) => ({
      ...n,
      path: remap(n.path, from, to),
      notebook: remap(n.notebook, from, to),
    })),
  };
  return { path: to, listing: core };
}

const commands: Record<string, (args: Record<string, string>) => unknown> = {
  notes_list: () => core,
  session_restore: () => ({ server: SERVER, loginName: "usuario", remembered: true }),
  note_open: () => "Texto",
  notes_sync: () => sync(),
  notebook_create: ({ parent = "", name = "" }) => {
    const path = join(parent, name);
    core = { ...core, pending: core.pending + 1, notebooks: [...core.notebooks, path] };
    return { path, listing: core };
  },
  notebook_rename: ({ path = "", name = "" }) => relocate(path, join(parentOf(path), name)),
  notebook_move: ({ path = "", parent = "" }) => relocate(path, join(parent, nameOf(path))),
  notebook_trash: ({ path = "" }) => {
    const out = (p: string) => remap(p, path, "\0") === p;
    core = {
      ...core,
      pending: core.pending + 1,
      notebooks: core.notebooks.filter(out),
      notes: core.notes.filter((n) => out(n.notebook)),
    };
    return { path, listing: core };
  },
};

const called = (cmd: string) => calls.filter((c) => c.cmd === cmd).map((c) => c.args);
const tree = () => screen.getByRole("tree", { name: "Cadernos" });
const line = (name: RegExp | string) => within(tree()).getByRole("treeitem", { name });
const lines = () =>
  within(tree())
    .getAllByRole("treeitem")
    .map((i) => i.querySelector(".name")?.textContent);
const focused = () => document.activeElement?.querySelector(".name")?.textContent;

async function show() {
  window.innerWidth = 1280;
  render(<MainScreen server={SERVER} folder="DoNote" onFolderChanged={vi.fn()} />);
  await screen.findByText("Salvo no Nextcloud");
  return userEvent.setup();
}

async function openMenu(name: RegExp) {
  fireEvent.contextMenu(line(name));
  return screen.findByRole("menu");
}
async function choose(name: RegExp, item: string) {
  const menu = await openMenu(name);
  await userEvent.click(within(menu).getByRole("menuitem", { name: item }));
}

beforeEach(() => {
  core = {
    notebooks: ["Estudos", "Pessoal", "Pessoal/Casa", "Pessoal/Viagens", "Pessoal/Viagens/Lisboa"],
    notes: [
      note("Pessoal/Viagens/Malas.md"),
      note("Pessoal/Viagens/Lisboa/Roteiro.md"),
      note("Pessoal/Casa/Reforma.md"),
    ],
    order: {},
    pending: 0,
  };
  calls = [];
  // As in the app: they must not keep the menus of the app from opening.
  removeGuards = installBrowserGuards(window);
  sync = () => {
    core = { ...core, pending: 0 };
    return { downloaded: 0, removed: 0 };
  };
  mockIPC((cmd, args) => {
    calls.push({ cmd, args: args as Record<string, unknown> });
    const run = commands[cmd];
    if (!run) throw new Error(`unexpected ${cmd}`);
    return run(args as Record<string, string>);
  });
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(600);
});

afterEach(() => {
  removeGuards();
  cleanup();
  clearMocks();
  vi.restoreAllMocks();
});

describe("keyboard in the tree (docs/07)", () => {
  it("is one Tab stop, and every key of the table works", async () => {
    const user = await show();
    const stops = () =>
      within(tree())
        .getAllByRole("treeitem")
        .filter((i) => i.tabIndex === 0);
    expect(stops()).toHaveLength(1);
    act(() => stops()[0]?.focus());
    expect(focused()).toBe("Estudos");
    await user.keyboard("{ArrowDown}");
    expect(focused()).toBe("Pessoal");
    await user.keyboard("{ArrowRight}");
    expect(lines()).toEqual(["Estudos", "Pessoal", "Casa", "Viagens"]);
    expect(focused()).toBe("Pessoal");
    await user.keyboard("{ArrowRight}");
    expect(focused()).toBe("Casa");
    await user.keyboard("{End}");
    expect(focused()).toBe("Viagens");
    await user.keyboard("{ArrowLeft}");
    expect(focused(), "back to the notebook it is in").toBe("Pessoal");
    await user.keyboard("{ArrowLeft}");
    expect(lines()).toEqual(["Estudos", "Pessoal"]);
    await user.keyboard("{Home}{ArrowUp}");
    expect(focused()).toBe("Estudos");
    await user.keyboard("p{Enter}");
    expect(focused()).toBe("Pessoal");
    expect(line(/Pessoal/).getAttribute("aria-selected")).toBe("true");
    expect(stops()).toHaveLength(1);
  });
});

describe("naming", () => {
  it("creates at the top with the button, and gives the focus back", async () => {
    const user = await show();
    await user.click(screen.getByRole("button", { name: /Novo caderno/ }));
    const field = screen.getByRole<HTMLInputElement>("textbox", { name: "Nome do caderno" });
    expect(field.value).toBe("Novo caderno");
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, 12]);
    await user.keyboard("Receitas{Enter}");
    await waitFor(() => expect(focused()).toBe("Receitas"));
    expect(called("notebook_create")).toEqual([{ parent: "", name: "Receitas" }]);
    await waitFor(() => expect(called("notes_sync")).toHaveLength(2));
  });

  it("creates with the shortcut, also with the sidebar hidden", async () => {
    const user = await show();
    await user.keyboard("{Control>}\\{/Control}");
    fireEvent.keyDown(window, { code: "KeyN", key: "n", ctrlKey: true, altKey: true });
    await user.type(await screen.findByRole("textbox", { name: "Nome do caderno" }), "{Escape}");
    expect(called("notebook_create")).toEqual([]);
    expect(screen.queryByRole("textbox", { name: "Nome do caderno" })).toBeNull();
  });

  it("AltGr+N on the ABNT2 keyboard types, it does not create", async () => {
    await show();
    const event = new KeyboardEvent("keydown", { code: "KeyN", ctrlKey: true, altKey: true });
    vi.spyOn(event, "getModifierState").mockImplementation((key) => key === "AltGraph");
    act(() => void window.dispatchEvent(event));
    expect(screen.queryByRole("textbox", { name: "Nome do caderno" })).toBeNull();
  });

  it("a new notebook inside opens the one it is in", async () => {
    const user = await show();
    await choose(/Estudos/, "Novo subcaderno");
    await user.keyboard("Física{Enter}");
    await waitFor(() => expect(focused()).toBe("Física"));
    expect(lines()).toEqual(["Estudos", "Física", "Pessoal"]);
  });

  it("renaming follows the notebook on the screen and the note that is open", async () => {
    const user = await show();
    await user.click(line(/Pessoal/));
    await user.click(await screen.findByRole("option", { name: /Reforma/ }));
    act(() => line(/Pessoal/).focus());
    await user.keyboard("{F2}Vida{Enter}");
    await waitFor(() => expect(focused()).toBe("Vida"));
    expect(line(/Vida/).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("heading", { name: "Reforma" })).toBeTruthy();
    expect(called("notebook_rename")).toEqual([{ path: "Pessoal", name: "Vida" }]);
  });

  it("Esc, an empty name and the same name change nothing", async () => {
    const user = await show();
    for (const keys of ["Outro{Escape}", "{Backspace}{Enter}", "{Enter}"]) {
      act(() => line(/Pessoal/).focus());
      await user.keyboard(`{F2}${keys}`);
      await waitFor(() => expect(focused()).toBe("Pessoal"));
    }
    expect(called("notebook_rename")).toEqual([]);
  });
});

describe("Mover para…", () => {
  it("offers every other place, finds without accents and moves", async () => {
    const user = await show();
    await choose(/Pessoal/, "Mover para…");
    const dialog = await screen.findByRole("dialog", { name: "Mover “Pessoal” para…" });
    const places = () =>
      within(dialog)
        .getAllByRole<HTMLInputElement>("radio")
        .map((r) => `${r.labels?.[0]?.textContent ?? ""}${r.disabled ? " (aqui)" : ""}`);
    expect(places()).toEqual(["Nível principal (aqui)", "Estudos"]);
    await user.type(within(dialog).getByRole("textbox", { name: "Buscar caderno" }), "ESTÚ");
    await user.click(within(dialog).getByRole("radio", { name: "Estudos" }));
    await user.click(within(dialog).getByRole("button", { name: "Mover para Estudos" }));
    await waitFor(() => expect(lines()).toEqual(["Estudos", "Pessoal"]));
    expect(line(/Pessoal/).getAttribute("aria-level")).toBe("2");
    expect(called("notebook_move")).toEqual([{ path: "Pessoal", parent: "Estudos", order: null }]);
  });

  it("a hidden choice does not count", async () => {
    const user = await show();
    await choose(/Estudos/, "Mover para…");
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("radio", { name: "Casa" }));
    await user.type(within(dialog).getByRole("textbox"), "lisboa");
    const confirm = within(dialog).getByRole<HTMLButtonElement>("button", { name: /^Mover/ });
    expect(confirm.disabled).toBe(true);
    await user.keyboard("{Enter}");
    expect(called("notebook_move")).toEqual([]);
  });
});

describe("Excluir caderno", () => {
  it("says how much goes to the trash; Enter alone cancels", async () => {
    const user = await show();
    await user.click(line(/Pessoal/).querySelector(".chev") as Element);
    await choose(/Viagens/, "Excluir caderno…");
    const dialog = await screen.findByRole("alertdialog", {
      name: "Excluir o caderno “Viagens”?",
    });
    expect(dialog.textContent).toContain(
      "As 2 notas e o subcaderno “Lisboa” vão para a lixeira. Dá para restaurar por 30 dias.",
    );
    await user.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(called("notebook_trash")).toEqual([]);

    await choose(/Viagens/, "Excluir caderno…");
    await user.click(await screen.findByRole("button", { name: "Excluir caderno" }));
    await waitFor(() => expect(lines()).toEqual(["Estudos", "Pessoal", "Casa"]));
    expect(called("notebook_trash")[0]?.path).toBe("Pessoal/Viagens");
  });

  it("one note alone is in the singular; the open notebook gives way to the one it is in", async () => {
    const user = await show();
    await user.click(line(/Pessoal/).querySelector(".chev") as Element);
    await user.click(line(/Casa/));
    await user.click(await screen.findByRole("option", { name: /Reforma/ }));
    await choose(/Casa/, "Excluir caderno…");
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog.textContent).toContain("A nota vai para a lixeira.");
    await user.click(within(dialog).getByRole("button", { name: "Excluir caderno" }));
    await waitFor(() => expect(line(/Pessoal/).getAttribute("aria-selected")).toBe("true"));
    expect(screen.queryByRole("heading", { name: "Reforma" })).toBeNull();
  });

  it("an empty notebook goes without a question", async () => {
    await show();
    await choose(/Estudos/, "Excluir caderno…");
    await waitFor(() => expect(lines()).toEqual(["Pessoal"]));
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});

describe("dragging", () => {
  function drag(from: HTMLElement, over: HTMLElement, y: number, end: "up" | "esc" = "up") {
    from.setPointerCapture = vi.fn();
    document.elementFromPoint = () => over;
    vi.spyOn(over, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 100, 200, 32));
    const at = { button: 0, pointerId: 1, pointerType: "mouse", clientX: 50 };
    fireEvent.pointerDown(from, { ...at, clientY: 10 });
    fireEvent.pointerMove(from, { ...at, clientY: 60 });
    fireEvent.pointerMove(from, { ...at, clientY: y });
    const target = over.dataset.drop;
    if (end === "esc") fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.pointerUp(from, { ...at, clientY: y });
    return target;
  }

  it("on a notebook goes inside; between two changes the order", async () => {
    await show();
    expect(drag(line(/Pessoal/), line(/Estudos/), 116)).toBe("inside");
    expect(drag(line(/Pessoal/), line(/Estudos/), 102)).toBe("before");
    await waitFor(() =>
      expect(called("notebook_move")).toEqual([
        { path: "Pessoal", parent: "Estudos", order: null },
        { path: "Pessoal", parent: "", order: ["Pessoal", "Estudos"] },
      ]),
    );
  });

  it("Esc gives up", async () => {
    await show();
    expect(drag(line(/Pessoal/), line(/Estudos/), 116, "esc")).toBe("inside");
    expect(called("notebook_move")).toEqual([]);
  });
});

describe("sending", () => {
  it("offline, the change stays and the status bar counts it", async () => {
    await show();
    sync = () => {
      throw { kind: "NoConnection" };
    };
    await choose(/Estudos/, "Excluir caderno…");
    expect(await screen.findByText("1 alteração aguardando envio")).toBeTruthy();
    expect(lines()).toEqual(["Pessoal"]);
    // Back at the window: tries again.
    sync = () => {
      core = { ...core, pending: 0 };
      return { downloaded: 0, removed: 0 };
    };
    fireEvent.focus(window);
    expect(await screen.findByText("Salvo no Nextcloud")).toBeTruthy();
  });

  it("a change during an exchange is sent by the next one", async () => {
    await show();
    let answer: (() => void) | undefined;
    sync = () =>
      new Promise((resolve) => {
        const pending = core.pending;
        answer = () => {
          core = { ...core, pending: core.pending - pending };
          resolve({ downloaded: 0, removed: 0 });
        };
      });
    await choose(/Estudos/, "Excluir caderno…");
    await waitFor(() => expect(answer).toBeDefined());
    const first = answer;
    answer = undefined;
    await choose(/Pessoal/, "Renomear");
    await userEvent.keyboard("Vida{Enter}");
    await waitFor(() => expect(lines()).toEqual(["Vida"]));
    act(() => first?.());
    await waitFor(() => expect(answer).toBeDefined());
    act(() => answer?.());
    await waitFor(() => expect(core.pending).toBe(0));
    expect(called("notes_sync")).toHaveLength(3);
  });
});
