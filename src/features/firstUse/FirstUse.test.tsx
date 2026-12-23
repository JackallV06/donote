import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { FirstUse } from "./FirstUse";

afterEach(() => {
  cleanup();
  clearMocks();
});

const SERVER = "https://nuvem.exemplo.com.br";
const SETTINGS = {
  v: 1,
  server: null,
  loginName: null,
  notesFolder: null,
  computer: null,
  rememberLogin: null,
};
const FOLDERS = [
  { name: "Documentos", path: "Documentos", shared: false },
  { name: "Equipe", path: "Equipe", shared: true },
];

/** The login step waits 600 ms after the approval before moving on. */
const LOGIN_WAIT_MS = 2000;

type Handler = (cmd: string, args: Record<string, unknown>) => unknown;

/** Records every IPC call; `overrides` replaces the default answers. */
function core(overrides: Record<string, Handler> = {}) {
  const calls: Array<[string, unknown]> = [];
  const defaults: Record<string, Handler> = {
    settings_set_computer: () => ({ ...SETTINGS, computer: "shared" }),
    server_check: () => SERVER,
    login_start: () => ({ server: SERVER, loginName: "usuario", remembered: false }),
    login_cancel: () => null,
    folders_list: () => FOLDERS,
    notes_folder_choose: () => SETTINGS,
  };
  mockIPC((cmd, args) => {
    calls.push([cmd, args]);
    const handler = overrides[cmd] ?? defaults[cmd];
    if (!handler) throw new Error(`unexpected ${cmd}`);
    return handler(cmd, (args ?? {}) as Record<string, unknown>);
  });
  return calls;
}

/** The card leaves with an animation; jsdom never fires it, so the test does. */
function finishMove() {
  const step = document.querySelector(".step");
  if (!step) return;
  // jsdom has no AnimationEvent, so React listens to the prefixed name.
  fireEvent(step, new Event("webkitAnimationEnd", { bubbles: true }));
  fireEvent.animationEnd(step);
}

function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
  finishMove();
}

async function toServerStep() {
  click("Começar");
  fireEvent.click(
    screen.getByRole("radio", { name: (n) => n.startsWith("Computador do trabalho") }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
  await screen.findByText("Qual é o endereço do seu Nextcloud?");
  finishMove();
}

describe("first use (0.2-02)", () => {
  it("goes through the five steps and keeps each choice in the core", async () => {
    const calls = core();
    const done = vi.fn();
    render(<FirstUse onDone={done} />);

    expect(screen.getByText("Suas notas, só suas")).toBeTruthy();
    expect(screen.getByText("Passo 1 de 5")).toBeTruthy();
    await toServerStep();

    fireEvent.change(screen.getByLabelText("Endereço do servidor"), {
      target: { value: "nuvem.exemplo.com.br" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    await screen.findByText("Entre no Nextcloud");
    finishMove();

    await screen.findByText("Onde ficam as suas notas?", undefined, { timeout: LOGIN_WAIT_MS });
    finishMove();
    expect(await screen.findByText("Documentos")).toBeTruthy();
    click("Nova pasta");
    expect(screen.getByText("Será criada")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    await vi.waitFor(() => expect(done).toHaveBeenCalled());

    expect(calls).toContainEqual(["settings_set_computer", { computer: "shared" }]);
    expect(calls).toContainEqual(["server_check", { address: "nuvem.exemplo.com.br" }]);
    expect(calls).toContainEqual(["login_start", { server: SERVER, remember: null }]);
    expect(calls).toContainEqual(["folders_list", { path: "" }]);
    expect(calls).toContainEqual(["notes_folder_choose", { path: "DoNote", create: true }]);
  });

  it("keeps Continuar off until the kind of computer is chosen", () => {
    core();
    render(<FirstUse onDone={() => {}} />);
    click("Começar");
    const proceed = screen.getByRole("button", { name: "Continuar" }) as HTMLButtonElement;
    expect(proceed.disabled).toBe(true);
    expect(
      screen.getAllByRole("radio").every((r) => r.getAttribute("aria-checked") === "false"),
    ).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: (n) => n.startsWith("Meu computador") }));
    expect(proceed.disabled).toBe(false);
  });

  it("shows the server error from docs/07 and stays on the step", async () => {
    core({
      server_check: () => {
        throw { kind: "NotNextcloud" };
      },
    });
    render(<FirstUse onDone={() => {}} />);
    await toServerStep();
    fireEvent.change(screen.getByLabelText("Endereço do servidor"), {
      target: { value: "exemplo.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(
      await screen.findByText(
        "Não encontramos um Nextcloud em “exemplo.com”. Confira o endereço que você usa no navegador.",
      ),
    ).toBeTruthy();
    expect(screen.getByText("Passo 3 de 5")).toBeTruthy();
  });

  it("goes back a step when the login is cancelled", async () => {
    core({
      login_start: () => {
        throw { kind: "Cancelled" };
      },
    });
    render(<FirstUse initialServer={SERVER} onDone={() => {}} />);
    await toServerStep();
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    await screen.findByText("Entre no Nextcloud");
    finishMove();
    await vi.waitFor(() => expect(screen.getByText("Passo 3 de 5")).toBeTruthy());
  });

  it("asks before using a shared folder", async () => {
    const calls = core({
      login_start: () => ({ server: SERVER, loginName: "u", remembered: false }),
    });
    render(<FirstUse initialServer={SERVER} onDone={() => {}} />);
    await toServerStep();
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    await screen.findByText("Entre no Nextcloud");
    finishMove();
    await screen.findByText("Onde ficam as suas notas?", undefined, { timeout: LOGIN_WAIT_MS });
    finishMove();
    fireEvent.click(await screen.findByRole("option", { name: "Equipe" }));
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(
      await screen.findByText("A pasta “Equipe” está compartilhada com outras pessoas."),
    ).toBeTruthy();
    expect(calls.some(([cmd]) => cmd === "notes_folder_choose")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Usar mesmo assim" }));
    await vi.waitFor(() =>
      expect(calls).toContainEqual(["notes_folder_choose", { path: "Equipe", create: false }]),
    );
  });
});
