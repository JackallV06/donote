import { describe, expect, it } from "vitest";
import type { Listing } from "../../ipc/bindings";
import {
  changedAt,
  contentsOf,
  destinations,
  dropOf,
  elapsed,
  linkedNote,
  listFits,
  localTimestamp,
  notesOf,
  remap,
  shortDate,
  visibleTree,
} from "./model";
import { note } from "./testNote";

const LISTING: Listing = {
  notebooks: ["Projetos", "Projetos/DoNote", "Pessoal", "Pessoal/Casa", "água", "Projetos-2"],
  notes: [
    note("solta.md"),
    note("Pessoal/Casa/Reforma.md", { updated: "2026-12-15T17:20:40-03:00" }),
    note("Pessoal/Agenda.md", { updated: "2026-12-16T10:00:00-03:00" }),
    note("Projetos-2/x.md"),
    note("Projetos/DoNote/Ideias.md", { modified: "Wed, 16 Dec 2026 17:00:00 GMT" }),
  ],
  order: {},
  pending: 0,
};

describe("notebook tree", () => {
  const lines = (expanded: string[]) =>
    visibleTree(LISTING, new Set(expanded)).map((i) => `${i.level} ${i.name} ${i.count}`);

  it("starts closed, in alphabetical order, counting the notebooks inside", () => {
    expect(lines([])).toEqual(["1 água 0", "1 Pessoal 2", "1 Projetos 1", "1 Projetos-2 1"]);
  });

  it("shows the notebooks inside an open one right below it", () => {
    expect(lines(["Projetos", "Pessoal"])).toEqual([
      "1 água 0",
      "1 Pessoal 2",
      "2 Casa 1",
      "1 Projetos 1",
      "2 DoNote 1",
      "1 Projetos-2 1",
    ]);
  });
});

it("notebooks side by side align, and nobody has room for an arrow in vain (App-13)", () => {
  const room = visibleTree(LISTING, new Set(["Projetos"])).map((i) => [i.name, i.arrowRoom]);
  expect(room).toEqual([
    ["água", true],
    ["Pessoal", true],
    ["Projetos", true],
    ["DoNote", false],
    ["Projetos-2", true],
  ]);
});

describe("changes to the notebooks", () => {
  const top = ["água", "Pessoal", "Projetos", "Projetos-2"];

  it("the manual order comes first, and what it does not know last", () => {
    const listing = { ...LISTING, order: { "": ["Projetos", "Sumiu", "água"] } };
    const names = visibleTree(listing, new Set()).map((i) => i.name);
    expect(names).toEqual(["Projetos", "água", "Pessoal", "Projetos-2"]);
  });

  it("dropping between two notebooks changes the order", () => {
    expect(dropOf(LISTING, "Projetos-2", "água", "before")).toEqual({
      parent: "",
      order: ["Projetos-2", "água", "Pessoal", "Projetos"],
    });
    expect(dropOf(LISTING, "água", "Pessoal", "after")).toEqual({
      parent: "",
      order: ["Pessoal", "água", "Projetos", "Projetos-2"],
    });
    expect(dropOf(LISTING, "Pessoal/Casa", "Projetos", "before")).toEqual({
      parent: "",
      order: ["água", "Pessoal", "Casa", "Projetos", "Projetos-2"],
    });
  });

  it("dropping on a notebook goes inside; where it is or into itself, nothing", () => {
    expect(dropOf(LISTING, "água", "Pessoal", "inside")).toEqual({
      parent: "Pessoal",
      order: null,
    });
    expect(dropOf(LISTING, "Pessoal/Casa", "Pessoal", "inside")).toBeNull();
    expect(dropOf(LISTING, "Pessoal", "Pessoal/Casa", "inside")).toBeNull();
    expect(dropOf(LISTING, "Pessoal", "Pessoal", "before")).toBeNull();
    expect(dropOf(LISTING, "água", "Pessoal", "before")).toBeNull();
    expect(top).toEqual(visibleTree(LISTING, new Set()).map((i) => i.name));
  });

  it("a name that starts like another is not inside it", () => {
    expect(remap("Projetos/DoNote", "Projetos", "Trabalho")).toBe("Trabalho/DoNote");
    expect(remap("Projetos-2", "Projetos", "Trabalho")).toBe("Projetos-2");
    expect(destinations(LISTING, "Projetos").map((i) => i.path)).toEqual([
      "água",
      "Pessoal",
      "Pessoal/Casa",
      "Projetos-2",
    ]);
    expect(contentsOf(LISTING, "Projetos")).toEqual({ notes: 1, inside: ["DoNote"] });
  });

  it("writes the date with the local offset", () => {
    const written = localTimestamp(new Date(1_767_225_600_000));
    expect(written).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d$/);
    expect(Date.parse(written)).toBe(1_767_225_600_000);
  });
});

describe("links between notes", () => {
  const notes = ["Casa/Plano.md", "Trabalho/Antigo/Plano.md", "Trabalho/Meu plano.md"].map((p) =>
    note(p),
  );
  it("finds by title, without minding capitals", () => {
    expect(linkedNote(notes, "plano", "Pessoal/Outra.md")).toBe("Casa/Plano.md");
    expect(linkedNote(notes, "Meu plano", "Casa/Plano.md")).toBe("Trabalho/Meu plano.md");
  });
  it("prefers the one in the same notebook, and accepts the path", () => {
    expect(linkedNote(notes, "Plano", "Trabalho/Antigo/Outra.md")).toBe("Trabalho/Antigo/Plano.md");
    expect(linkedNote(notes, "Antigo/Plano", "Casa/Outra.md")).toBe("Trabalho/Antigo/Plano.md");
  });
  it("part of a title is not the title", () => {
    expect(linkedNote(notes, "lano", "Casa/Outra.md")).toBeNull();
    expect(linkedNote(notes, "", "Casa/Outra.md")).toBeNull();
  });
});

describe("notes of a view", () => {
  const paths = (view: Parameters<typeof notesOf>[1]) => notesOf(LISTING, view).map((n) => n.path);

  it("all of them, last changed first, undated last", () => {
    expect(paths({ kind: "all" })).toEqual([
      "Projetos/DoNote/Ideias.md",
      "Pessoal/Agenda.md",
      "Pessoal/Casa/Reforma.md",
      "solta.md",
      "Projetos-2/x.md",
    ]);
  });

  it("a notebook has the notes of the ones inside it, as its count says", () => {
    expect(paths({ kind: "notebook", path: "Pessoal" })).toEqual([
      "Pessoal/Agenda.md",
      "Pessoal/Casa/Reforma.md",
    ]);
    expect(paths({ kind: "notebook", path: "Projetos" })).toEqual(["Projetos/DoNote/Ideias.md"]);
  });

  it("the later date wins, and a date nobody understands is no date", () => {
    const modified = "Wed, 16 Dec 2026 17:00:00 GMT";
    expect(changedAt({ updated: "2026-12-15T17:20:40-03:00", modified })).toBe(
      Date.parse(modified),
    );
    expect(changedAt({ updated: "anteontem", modified: null })).toBe(0);
  });
});

describe("dates (docs/07, Guia de redação)", () => {
  const now = new Date(2026, 11, 16, 17, 25, 30).getTime();
  const at = (...parts: [number, number, number, number, number]) => new Date(...parts).getTime();

  it("in the list", () => {
    expect(shortDate(at(2026, 11, 16, 9, 5), now)).toBe("09:05");
    expect(shortDate(at(2026, 11, 15, 23, 59), now)).toBe("Ontem");
    expect(shortDate(at(2026, 11, 12, 8, 0), now)).toBe("12 dez.");
    expect(shortDate(at(2025, 11, 12, 8, 0), now)).toBe("12/12/2025");
    expect(shortDate(0, now)).toBe("");
  });

  it("time passed, up to 24 hours", () => {
    expect(elapsed(now - 3_000, now)).toBe("3 s");
    expect(elapsed(now - 125_000, now)).toBe("2 min");
    expect(elapsed(now - 5 * 3_600_000, now)).toBe("5 h");
    expect(elapsed(now - 24 * 3_600_000, now)).toBeNull();
    expect(elapsed(now + 5_000, now)).toBe("0 s");
  });
});

it("the list leaves the layout when the editor would have less than 560 px (D34)", () => {
  expect(listFits(1108, 248)).toBe(true);
  expect(listFits(1107, 248)).toBe(false);
  expect(listFits(960, 0)).toBe(true);
});
