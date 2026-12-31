/**
 * Story 0.1-09 acceptance (docs/09):
 * 1. Showing and hiding the markers does not change the height of a line
 *    nor move any line (D37).
 * 2. Typing in a note of 50 thousand characters has no perceptible delay.
 * Runs in Chromium (WebView2's engine) and WebKit (WKWebView's engine).
 */
import { expect, test, type Page } from "@playwright/test";

type Box = { top: number; height: number; text: string };

/** Pixels of difference that still count as "the same place". */
const SAME_PLACE_PX = 0.5;
/** Characters typed in the big note. */
const TYPED_CHARS = 300;
/** Perceptible delay: well under the 100 ms people notice. */
const MAX_P95_MS = 50;
const P95 = 0.95;
/** The big note has at least this many characters (docs/09). */
const BIG_NOTE_MIN_CHARS = 50_000;
const HALF = 2;
const PHRASE = "a digitação continua fluida. ";
/** Keys typed before measuring: the engine warms up on the first ones. */
const WARM_UP = "aquecendo ";

async function openProof(page: Page, doc: "sample" | "big") {
  await page.goto(`/proof.html?doc=${doc}`);
  await page.waitForFunction(() => window.donoteEditor !== undefined);
  await page.evaluate(() => document.fonts.ready);
}

/** Puts the cursor at the start of a line and waits for the next frames. */
async function cursorOnLine(page: Page, line: number) {
  await page.evaluate((n) => {
    const view = window.donoteEditor;
    view.focus();
    view.dispatch({ selection: { anchor: view.state.doc.line(n).from } });
  }, line);
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
}

/** The boxes of the lines on the page, by line number. */
async function lineBoxes(page: Page): Promise<Map<number, Box>> {
  const boxes = await page.$$eval(".cm-line", (lines) => {
    const view = window.donoteEditor;
    return lines.map((line): [number, Box] => {
      const rect = line.getBoundingClientRect();
      const number = view.state.doc.lineAt(view.posAtDOM(line)).number;
      return [number, { top: rect.top, height: rect.height, text: line.textContent ?? "" }];
    });
  });
  return new Map(boxes);
}

const lineOf = (page: Page, start: string) =>
  page.evaluate((text) => {
    const { doc } = window.donoteEditor.state;
    return doc.lineAt(doc.toString().indexOf(text)).number;
  }, start);

test("markers appear and disappear without moving any line (D37)", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 2000 });
  await openProof(page, "sample");
  const lineCount = await page.evaluate(() => window.donoteEditor.state.doc.lines);
  // Baseline: cursor on the empty last line, every marker hidden.
  await cursorOnLine(page, lineCount);
  const baseline = await lineBoxes(page);
  expect(baseline.get(1)?.text).toBe("Título 1"); // "# " hidden

  for (let line = 1; line < lineCount; line += 1) {
    await cursorOnLine(page, line);
    const boxes = await lineBoxes(page);
    // A table is one block while it is not being edited: its lines have no
    // box in the baseline, and the ones below it tell whether it grew.
    for (const [number, box] of boxes) {
      const before = baseline.get(number);
      if (!before) continue;
      const where = `line ${number} with the cursor on line ${line}`;
      expect
        .soft(Math.abs(box.height - before.height), `height of ${where}`)
        .toBeLessThanOrEqual(SAME_PLACE_PX);
      expect
        .soft(Math.abs(box.top - before.top), `top of ${where}`)
        .toBeLessThanOrEqual(SAME_PLACE_PX);
    }
  }
  // On the heading line being edited, the marker shows.
  await cursorOnLine(page, 1);
  expect((await lineBoxes(page)).get(1)?.text).toBe("# Título 1");
});

test("a table is edited where it is clicked, and with the arrows", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 2000 });
  await openProof(page, "sample");
  await page.getByRole("cell", { name: "dia 10" }).click();
  const at = () =>
    page.evaluate(() => {
      const { state } = window.donoteEditor;
      const head = state.selection.main.head;
      return { line: state.doc.lineAt(head).number, next: state.sliceDoc(head, head + 6) };
    });
  const row = await lineOf(page, "| **Condomínio**");
  expect(await at()).toEqual({ line: row, next: "dia 10" });
  await expect(page.locator(".cm-md-table")).toHaveCount(0);

  const below = await lineOf(page, "---\n\n####");
  await cursorOnLine(page, below - 1);
  await expect(page.locator(".cm-md-table")).toHaveCount(1);
  await page.keyboard.press("ArrowUp");
  expect((await at()).line).toBe(row + 1);
  const above = await lineOf(page, "| Conta");
  await cursorOnLine(page, above - 1);
  await expect(page.locator(".cm-md-table")).toHaveCount(1);
  await page.keyboard.press("ArrowDown");
  expect((await at()).line).toBe(above);
  await expect(page.locator(".cm-md-table")).toHaveCount(0);
});

test("clicking a box marks the task without entering editing", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 2000 });
  await openProof(page, "sample");
  await cursorOnLine(page, 2);
  const line = await lineOf(page, "- [ ] tarefa aberta");
  const text = () => page.evaluate((n) => window.donoteEditor.state.doc.line(n).text, line);
  const box = page.getByRole("checkbox").first();
  await box.click();
  expect(await text()).toBe("- [x] tarefa aberta");
  await expect(box).toHaveAttribute("aria-checked", "true");
  await box.click();
  expect(await text()).toBe("- [ ] tarefa aberta");
});

test("links open the note, and the block of code copies", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 2000 });
  await openProof(page, "sample");
  await page.getByRole("link", { name: "Plano" }).click();
  await page.getByRole("link", { name: "Sumiu" }).click();
  await page.getByRole("button", { name: "Copiar" }).click();
  expect(await page.evaluate(() => window.opened)).toEqual([
    "Plano",
    "let nota = copia.ler(&arquivo)?;\n// só na memória",
  ]);
});

test("typing in a 50 thousand character note has no perceptible delay", async ({ page }, info) => {
  await openProof(page, "big");
  const length = await page.evaluate(() => window.donoteEditor.state.doc.length);
  expect(length).toBeGreaterThanOrEqual(BIG_NOTE_MIN_CHARS);

  // Cursor in the middle of the note; time from each key to the next frame.
  await page.evaluate((half) => {
    const view = window.donoteEditor;
    const middle = view.state.doc.lineAt(Math.floor(view.state.doc.length / half)).to;
    view.focus();
    view.dispatch({ selection: { anchor: middle }, scrollIntoView: true });
  }, HALF);
  await page.keyboard.type(WARM_UP);
  await page.evaluate(() => {
    const delays: number[] = [];
    (window as unknown as { delays: number[] }).delays = delays;
    window.donoteEditor.contentDOM.addEventListener("keydown", (event) => {
      const start = event.timeStamp;
      requestAnimationFrame(() => delays.push(performance.now() - start));
    });
  });
  await page.keyboard.type(PHRASE.repeat(Math.ceil(TYPED_CHARS / PHRASE.length)));
  const delays = await page.evaluate(() => (window as unknown as { delays: number[] }).delays);
  const sorted = [...delays].sort((a, b) => a - b);
  const p95 = sorted[Math.floor(sorted.length * P95)];
  const max = sorted[sorted.length - 1];
  const summary = `${info.project.name}: ${delays.length} keys, p95 ${p95.toFixed(1)} ms, max ${max.toFixed(1)} ms`;
  console.log(summary);
  info.annotations.push({ type: "delay", description: summary });
  expect(p95).toBeLessThanOrEqual(MAX_P95_MS);
});
