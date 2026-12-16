import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { CanaryScreen, EDIT_SUFFIX } from "./CanaryScreen";

const NOTE = "# Nota canario-0123456789abcdef\n\nTexto.\n";

afterEach(() => {
  cleanup();
  clearMocks();
});

describe("canary screen (0.1-02)", () => {
  it("shows the note from the core, edits it and reports the exact edit", async () => {
    const reported: string[] = [];
    mockIPC((cmd, args) => {
      if (cmd === "canary_note_text") return NOTE;
      if (cmd === "canary_report_edit") {
        reported.push((args as { text: string }).text);
        return null;
      }
      throw new Error(`unexpected command ${cmd}`);
    });

    render(<CanaryScreen />);

    const editor = await screen.findByRole("textbox");
    await waitFor(() => expect(reported).toEqual([NOTE + EDIT_SUFFIX]));
    expect((editor as HTMLTextAreaElement).value).toBe(NOTE + EDIT_SUFFIX);
    // The text is also rendered outside the text box, as a note would be.
    expect(screen.getByTestId("canary-preview").textContent).toContain("canario-0123456789abcdef");
  });
});
