import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { LoginTempScreen, message } from "./LoginTempScreen";

afterEach(() => {
  cleanup();
  clearMocks();
});

const SESSION = { server: "https://nuvem.exemplo.com.br", loginName: "usuario", remembered: false };

describe("provisional login screen (0.1-05)", () => {
  it("logs in through the core and shows the session without any password", async () => {
    const calls: unknown[] = [];
    mockIPC((cmd, args) => {
      calls.push([cmd, args]);
      if (cmd === "login_info") return null;
      if (cmd === "login_start") return SESSION;
      throw new Error(`unexpected ${cmd}`);
    });
    render(<LoginTempScreen />);
    fireEvent.change(screen.getByLabelText("Endereço do Nextcloud"), {
      target: { value: "nuvem.exemplo.com.br" },
    });
    fireEvent.click(screen.getByText("Entrar"));
    expect(
      await screen.findByText("Conectado como usuario em https://nuvem.exemplo.com.br"),
    ).toBeTruthy();
    expect(calls).toContainEqual([
      "login_start",
      { server: "nuvem.exemplo.com.br", remember: false },
    ]);
  });

  it("shows the error from the core and stays on the form", async () => {
    mockIPC((cmd) => {
      if (cmd === "login_info") return null;
      if (cmd === "login_start") throw { kind: "NoConnection" };
      throw new Error(`unexpected ${cmd}`);
    });
    render(<LoginTempScreen />);
    fireEvent.change(screen.getByLabelText("Endereço do Nextcloud"), {
      target: { value: "x.com" },
    });
    fireEvent.click(screen.getByText("Entrar"));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Não foi possível conectar a “x.com”. Confira sua internet e o endereço.",
    );
  });

  it("a cancelled login shows no error", async () => {
    mockIPC((cmd) => {
      if (cmd === "login_info") return null;
      if (cmd === "login_start") throw { kind: "Cancelled" };
      throw new Error(`unexpected ${cmd}`);
    });
    render(<LoginTempScreen />);
    fireEvent.change(screen.getByLabelText("Endereço do Nextcloud"), {
      target: { value: "x.com" },
    });
    fireEvent.click(screen.getByText("Entrar"));
    expect(await screen.findByText("Entrar")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("logs out through the core", async () => {
    mockIPC((cmd) => {
      if (cmd === "login_info") return SESSION;
      if (cmd === "logout") return null;
      throw new Error(`unexpected ${cmd}`);
    });
    render(<LoginTempScreen />);
    fireEvent.click(await screen.findByText("Sair da conta"));
    expect(await screen.findByText("Entrar")).toBeTruthy();
  });

  it("uses the guideline texts for the network errors", () => {
    expect(message({ kind: "TimedOut" }, "x")).toBe("O tempo para entrar acabou. Tente de novo.");
    expect(message({ kind: "InvalidCertificate" }, "x")).toContain("certificado");
  });
});
