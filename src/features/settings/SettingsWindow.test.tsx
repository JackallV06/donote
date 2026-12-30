import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import type { Settings_Serialize } from "../../ipc/bindings";
import { SettingsWindow } from "./SettingsWindow";

// jsdom has no layout, so there is nothing to observe.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    disconnect() {}
  },
);

afterEach(() => {
  cleanup();
  clearMocks();
});

const SERVER = "https://nuvem.exemplo.com.br";
const SETTINGS: Settings_Serialize = {
  v: 1,
  server: SERVER,
  loginName: "usuario",
  notesFolder: "DoNote",
  computer: "shared",
  rememberLogin: null,
};
const SESSION = { server: SERVER, loginName: "usuario", remembered: false };

type Args = Record<string, unknown>;

/** Records every IPC call; `answers` replaces the default ones. */
function core(answers: Record<string, (args: Args) => unknown> = {}) {
  const calls: Array<[string, Args]> = [];
  const defaults: Record<string, (args: Args) => unknown> = {
    settings_get: () => SETTINGS,
    login_info: () => SESSION,
    folders_list: () => [{ name: "Notas", path: "Notas", shared: false }],
    settings_set_remember_login: ({ remember }) => ({ ...SETTINGS, rememberLogin: remember }),
    settings_change_computer: ({ computer }) => ({ ...SETTINGS, computer }),
    notes_folder_choose: ({ path }) => ({ ...SETTINGS, notesFolder: path }),
    logout: () => null,
  };
  mockIPC((cmd, args) => {
    calls.push([cmd, (args ?? {}) as Args]);
    const answer = answers[cmd] ?? defaults[cmd];
    if (!answer) throw new Error(`unexpected ${cmd}`);
    return answer((args ?? {}) as Args);
  });
  const sent = (cmd: string) => calls.filter(([c]) => c === cmd).map(([, a]) => a);
  return { sent };
}

const remember = () => screen.findByRole("switch", { name: "Lembrar o login neste computador" });

async function openSignOut() {
  fireEvent.click(await screen.findByRole("button", { name: "Sair da conta…" }));
  return screen.findByRole("alertdialog", { name: "Sair da conta neste computador?" });
}

describe("settings, Conta (0.2-06, Config-27)", () => {
  it("shows the account and only the section that works", async () => {
    core();
    render(<SettingsWindow onClose={vi.fn()} />);
    expect(await screen.findByText("nuvem.exemplo.com.br")).toBeTruthy();
    expect(screen.getByText("usuario")).toBeTruthy();
    expect(screen.getByText("/DoNote")).toBeTruthy();
    expect(await screen.findByText("Conectado")).toBeTruthy();
    expect(screen.getByRole("navigation").querySelectorAll("button")).toHaveLength(1);
  });

  it("does not say it is connected when the Nextcloud refuses the access", async () => {
    const { sent } = core({
      folders_list: () => {
        throw { kind: "Unauthorized" };
      },
    });
    render(<SettingsWindow onClose={vi.fn()} />);
    await waitFor(() => expect(sent("folders_list")).toHaveLength(1));
    expect(screen.queryByText("Conectado")).toBeNull();
  });

  it("without a session asks nothing of the network and cannot change the folder", async () => {
    const { sent } = core({ login_info: () => null });
    render(<SettingsWindow onClose={vi.fn()} />);
    const change = await screen.findByRole("button", { name: "Trocar pasta…" });
    expect(change).toHaveProperty("disabled", true);
    expect(sent("folders_list")).toHaveLength(0);
  });

  it("applies 'Lembrar o login' at once", async () => {
    const { sent } = core();
    render(<SettingsWindow onClose={vi.fn()} />);
    const toggle = await remember();
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(toggle);
    await waitFor(() => expect(toggle.getAttribute("aria-checked")).toBe("true"));
    expect(sent("settings_set_remember_login")).toEqual([{ remember: true }]);
  });

  it("keeps the switch as it was when the system refuses to keep the password", async () => {
    core({
      settings_set_remember_login: () => {
        throw { kind: "Keychain" };
      },
    });
    render(<SettingsWindow onClose={vi.fn()} />);
    const toggle = await remember();
    fireEvent.click(toggle);
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Não foi possível guardar o login neste computador.",
    );
    expect(toggle.getAttribute("aria-checked")).toBe("false");
  });

  it("changes the kind of computer, also with the arrows", async () => {
    const { sent } = core();
    render(<SettingsWindow onClose={vi.fn()} />);
    fireEvent.keyDown(await screen.findByRole("radio", { name: "Trabalho" }), {
      key: "ArrowLeft",
    });
    await waitFor(() =>
      expect(screen.getByRole("radio", { name: "Meu" }).getAttribute("aria-checked")).toBe("true"),
    );
    expect(sent("settings_change_computer")).toEqual([{ computer: "personal" }]);
    // Never adjusted: the default of the new kind applies.
    expect((await remember()).getAttribute("aria-checked")).toBe("true");
  });

  it("changes the notes folder with the picker of the first use", async () => {
    let folder = "DoNote";
    const { sent } = core({
      settings_get: () => ({ ...SETTINGS, notesFolder: folder }),
      notes_folder_choose: ({ path }) => {
        folder = String(path);
        return { ...SETTINGS, notesFolder: folder };
      },
    });
    render(<SettingsWindow onClose={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: "Trocar pasta…" }));
    fireEvent.click(await screen.findByRole("option", { name: "Notas" }));
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(await screen.findByText("/Notas")).toBeTruthy();
    expect(sent("notes_folder_choose")).toEqual([{ path: "Notas", create: false }]);
  });

  it("signs out keeping the notes unless the box is checked", async () => {
    const { sent } = core();
    const close = vi.fn();
    render(<SettingsWindow onClose={close} />);
    await openSignOut();
    expect(screen.getByRole("checkbox")).toHaveProperty("checked", false);
    fireEvent.click(screen.getByRole("button", { name: "Sair da conta" }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(sent("logout")).toEqual([{ eraseLocalCopy: false }]);
  });

  it("erases the notes only when asked, and forgets the answer on cancel", async () => {
    const { sent } = core();
    render(<SettingsWindow onClose={vi.fn()} />);
    await openSignOut();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(sent("logout")).toHaveLength(0);
    await openSignOut();
    expect(screen.getByRole("checkbox")).toHaveProperty("checked", false);
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Apagar também as notas guardadas neste computador" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Sair da conta" }));
    await waitFor(() => expect(sent("logout")).toEqual([{ eraseLocalCopy: true }]));
  });

  it("stays open and says why when the access could not be revoked", async () => {
    core({
      logout: () => {
        throw { kind: "NoConnection" };
      },
    });
    const close = vi.fn();
    render(<SettingsWindow onClose={close} />);
    await openSignOut();
    fireEvent.click(screen.getByRole("button", { name: "Sair da conta" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Não foi possível conectar a “nuvem.exemplo.com.br”. Confira sua internet e o endereço.",
    );
    expect(close).not.toHaveBeenCalled();
  });
});
