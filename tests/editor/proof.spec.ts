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

async function lineBoxes(page: Page): Promise<Box[]> {
  return page.$$eval(".cm-line", (lines) =>
    lines.map((line) => {
      const rect = line.getBoundingClientRect();
      return { top: rect.top, height: rect.height, text: line.textContent ?? "" };
    }),
  );
}

test("markers appear and disappear without moving any line (D37)", async ({ page }) => {
  await openProof(page, "sample");
  const lineCount = await page.evaluate(() => window.donoteEditor.state.doc.lines);
  // Baseline: cursor on the empty last line, every marker hidden.
  await cursorOnLine(page, lineCount);
  const baseline = await lineBoxes(page);
  expect(baseline[0].text).toBe("Título 1"); // "# " hidden

  const lines = Array.from({ length: lineCount - 1 }, (_, i) => i + 1);
  const compare = async (line: number) => {
    await cursorOnLine(page, line);
    const boxes = await lineBoxes(page);
    boxes.forEach((box, i) => {
      const where = `line ${i + 1} with the cursor on line ${line}`;
      expect
        .soft(Math.abs(box.height - baseline[i].height), `height of ${where}`)
        .toBeLessThanOrEqual(SAME_PLACE_PX);
      expect
        .soft(Math.abs(box.top - baseline[i].top), `top of ${where}`)
        .toBeLessThanOrEqual(SAME_PLACE_PX);
    });
  };
  // One line after the other: the cursor can only be in one place.
  await lines.reduce((previous, line) => previous.then(() => compare(line)), Promise.resolve());
  // On the heading line being edited, the marker shows.
  await cursorOnLine(page, 1);
  expect((await lineBoxes(page))[0].text).toBe("# Título 1");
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
