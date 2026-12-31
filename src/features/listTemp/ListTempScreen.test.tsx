import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { ListTempScreen, syncMessage } from "./ListTempScreen";

afterEach(() => {
  cleanup();
  clearMocks();
});

const SERVER = "https://nuvem.exemplo.com.br";
const SESSION = { server: SERVER, loginName: "usuario", remembered: true };
const BEFORE = {
  notebooks: ["Notas", "Projetos", "Projetos/Casa"],
  notes: [
    { notebook: "", title: "Bem-vindo", tags: [] },
    { notebook: "Notas", title: "Ideias para o DoNote", tags: ["ideias"] },
  ],
};
const AFTER = {
  ...BEFORE,
  notes: [...BEFORE.notes, { notebook: "Projetos/Casa", title: "Reforma", tags: [] }],
};

describe("provisional list (0.2-05)", () => {
  it("shows the local copy at once and then what came down", async () => {
    let listed = 0;
    mockIPC((cmd) => {
      if (cmd === "notes_list") return listed++ === 0 ? BEFORE : AFTER;
      if (cmd === "session_restore") return SESSION;
      if (cmd === "notes_download") return { downloaded: 1, removed: 0 };
      throw new Error(`unexpected ${cmd}`);
    });
    render(<ListTempScreen server={SERVER} folder="DoNote" onFolderChanged={() => undefined} />);
    expect(await screen.findByText("Ideias para o DoNote")).toBeTruthy();
    expect(screen.getByText("Bem-vindo")).toBeTruthy();
    expect(await screen.findByText("Reforma")).toBeTruthy();
    expect(screen.getByText("Projetos/Casa")).toBeTruthy();
  });

  it("without internet keeps the local copy and says why", async () => {
    mockIPC((cmd) => {
      if (cmd === "notes_list") return BEFORE;
      if (cmd === "session_restore") return SESSION;
      if (cmd === "notes_download") throw { kind: "NoConnection" };
      throw new Error(`unexpected ${cmd}`);
    });
    render(<ListTempScreen server={SERVER} folder="DoNote" onFolderChanged={() => undefined} />);
    expect(
      await screen.findByText(
        "Não foi possível conectar a “nuvem.exemplo.com.br”. Confira sua internet e o endereço.",
        { exact: false },
      ),
    ).toBeTruthy();
    expect(screen.getByText("Ideias para o DoNote")).toBeTruthy();
  });

  it("without a remembered login shows the notes and offers to log in", async () => {
    const calls: string[] = [];
    mockIPC((cmd) => {
      calls.push(cmd);
      if (cmd === "notes_list") return BEFORE;
      if (cmd === "session_restore") return null;
      throw new Error(`unexpected ${cmd}`);
    });
    render(<ListTempScreen server={SERVER} folder="DoNote" onFolderChanged={() => undefined} />);
    expect(await screen.findByText("Ideias para o DoNote")).toBeTruthy();
    expect(await screen.findByRole("button", { name: "Entre no Nextcloud" })).toBeTruthy();
    expect(calls).not.toContain("notes_download");
  });

  it("when the access was revoked, offers to log in again and then downloads", async () => {
    let accepted = false;
    mockIPC((cmd) => {
      if (cmd === "notes_list") return BEFORE;
      if (cmd === "session_restore") return SESSION;
      if (cmd === "notes_download") {
        if (!accepted) throw { kind: "Unauthorized" };
        return { downloaded: 0, removed: 0 };
      }
      if (cmd === "login_start") {
        accepted = true;
        return SESSION;
      }
      throw new Error(`unexpected ${cmd}`);
    });
    render(<ListTempScreen server={SERVER} folder="DoNote" onFolderChanged={() => undefined} />);
    const again = await screen.findByRole("button", { name: "Entrar de novo" });
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).toBeNull();
    fireEvent.click(again);
    await waitFor(() => {
      expect(screen.queryByRole("alert")).toBeNull();
    });
    expect(accepted).toBe(true);
  });

  it("an empty folder says it is ready", async () => {
    mockIPC((cmd) => {
      if (cmd === "notes_list") return { notebooks: [], notes: [] };
      if (cmd === "session_restore") return SESSION;
      if (cmd === "notes_download") return { downloaded: 0, removed: 0 };
      throw new Error(`unexpected ${cmd}`);
    });
    render(<ListTempScreen server={SERVER} folder="DoNote" onFolderChanged={() => undefined} />);
    expect(await screen.findByText("Sua pasta de notas está pronta.")).toBeTruthy();
  });

  it("opens the settings by the button and by Ctrl+, or ⌘,", async () => {
    let opened = 0;
    mockIPC((cmd) => {
      if (cmd === "notes_list") return BEFORE;
      if (cmd === "session_restore") return null;
      if (cmd === "settings_open") return (opened += 1);
      throw new Error(`unexpected ${cmd}`);
    });
    render(<ListTempScreen server={SERVER} folder="DoNote" onFolderChanged={() => undefined} />);
    fireEvent.click(await screen.findByRole("button", { name: "Configurações" }));
    fireEvent.keyDown(window, { code: "Comma", ctrlKey: true });
    fireEvent.keyDown(window, { code: "Comma", metaKey: true });
    fireEvent.keyDown(window, { code: "Comma" });
    expect(opened).toBe(3);
  });

  it("when the folder is gone, offers another one", async () => {
    let changed = 0;
    mockIPC((cmd) => {
      if (cmd === "notes_list") return BEFORE;
      if (cmd === "session_restore") return SESSION;
      if (cmd === "notes_download") throw { kind: "FolderNotFound" };
      if (cmd === "folders_list") return [{ name: "Notas", path: "Notas", shared: false }];
      if (cmd === "notes_folder_choose") return null;
      throw new Error(`unexpected ${cmd}`);
    });
    render(<ListTempScreen server={SERVER} folder="DoNote" onFolderChanged={() => changed++} />);
    fireEvent.click(await screen.findByRole("button", { name: "Escolher outra pasta" }));
    fireEvent.click(await screen.findByRole("option", { name: "Notas" }));
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    await waitFor(() => expect(changed).toBe(1));
  });

  it("a folder of a newer version says to update the app, with nothing to try again", async () => {
    mockIPC((cmd) => {
      if (cmd === "notes_list") return BEFORE;
      if (cmd === "session_restore") return SESSION;
      if (cmd === "notes_download") throw { kind: "NewerFormat" };
      throw new Error(`unexpected ${cmd}`);
    });
    render(<ListTempScreen server={SERVER} folder="DoNote" onFolderChanged={() => undefined} />);
    expect(
      await screen.findByText(
        "Esta pasta foi atualizada por uma versão mais nova do DoNote. Atualize o app para continuar salvando nela.",
        { exact: false },
      ),
    ).toBeTruthy();
    expect(screen.getByText("Ideias para o DoNote")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).toBeNull();
  });

  it("names the folder and the server when the folder is gone", () => {
    expect(syncMessage({ kind: "FolderNotFound" }, SERVER, "DoNote")).toBe(
      "A pasta DoNote não existe mais em nuvem.exemplo.com.br. Ela pode ter sido renomeada ou apagada. Suas notas continuam neste computador.",
    );
  });
});
