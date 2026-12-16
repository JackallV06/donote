import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installProtectedClipboard } from "./protectedClipboard";

function fire(type: "copy" | "cut", target: EventTarget = document.body) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}

describe("protected clipboard (Z9)", () => {
  let copied: string[];
  let uninstall: () => void;

  beforeEach(() => {
    copied = [];
    uninstall = installProtectedClipboard(window, async (text) => {
      copied.push(text);
    });
  });

  afterEach(() => {
    uninstall();
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("sends the selected page text through the core instead of the browser", () => {
    document.body.innerHTML = "<p id='p'>Texto da nota</p>";
    const p = document.getElementById("p") as HTMLElement;
    const range = document.createRange();
    range.selectNodeContents(p);
    window.getSelection()?.removeAllRanges();
    window.getSelection()?.addRange(range);

    expect(fire("copy").defaultPrevented).toBe(true);
    expect(copied).toEqual(["Texto da nota"]);
  });

  it("copies the selection inside a text box", () => {
    document.body.innerHTML = "<textarea id='t'>abc def ghi</textarea>";
    const t = document.getElementById("t") as HTMLTextAreaElement;
    t.focus();
    t.setSelectionRange(4, 7);
    expect(fire("copy", t).defaultPrevented).toBe(true);
    expect(copied).toEqual(["def"]);
    expect(t.value).toBe("abc def ghi");
  });

  it("cut copies through the core and then removes the text from the box", async () => {
    document.body.innerHTML = "<textarea id='t'>abc def ghi</textarea>";
    const t = document.getElementById("t") as HTMLTextAreaElement;
    const inputs: string[] = [];
    t.addEventListener("input", () => inputs.push(t.value));
    t.focus();
    t.setSelectionRange(4, 8);
    expect(fire("cut", t).defaultPrevented).toBe(true);
    expect(copied).toEqual(["def "]);
    await vi.waitFor(() => expect(t.value).toBe("abc ghi"));
    expect(inputs).toEqual(["abc ghi"]);
  });

  it("cut keeps the text when the copy fails (rule 5: nothing lost)", async () => {
    uninstall();
    uninstall = installProtectedClipboard(window, () => Promise.reject(new Error("busy")));
    document.body.innerHTML = "<textarea id='t'>abc def ghi</textarea>";
    const t = document.getElementById("t") as HTMLTextAreaElement;
    t.focus();
    t.setSelectionRange(4, 8);
    fire("cut", t);
    await new Promise((r) => setTimeout(r, 10));
    expect(t.value).toBe("abc def ghi");
  });

  it("cut does not remove text if the box changed before the copy finished", async () => {
    let release: () => void = () => {};
    uninstall();
    uninstall = installProtectedClipboard(window, () => new Promise<void>((r) => (release = r)));
    document.body.innerHTML = "<textarea id='t'>abc def ghi</textarea>";
    const t = document.getElementById("t") as HTMLTextAreaElement;
    t.focus();
    t.setSelectionRange(4, 8);
    fire("cut", t);
    t.value = "abc def ghi!";
    release();
    await new Promise((r) => setTimeout(r, 10));
    expect(t.value).toBe("abc def ghi!");
  });

  it("does nothing with an empty selection, and never lets the browser copy", () => {
    window.getSelection()?.removeAllRanges();
    expect(fire("copy").defaultPrevented).toBe(true);
    expect(copied).toEqual([]);
  });

  it("stops after uninstall", () => {
    uninstall();
    expect(fire("copy").defaultPrevented).toBe(false);
    uninstall = installProtectedClipboard(window, async () => {});
  });
});
