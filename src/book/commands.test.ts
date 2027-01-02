import { describe, expect, it } from "vitest";
import { applyCommand, pagesTouched, type Command } from "./commands";
import { drawingOf } from "./drawing";
import { filledPages } from "./filled";
import { newBook, newPage, newTextBox } from "./new";
import { inkOn, MAX_PAGES, PAPER_TONES, type Book, type Cutout, type Item, type Paper } from "./types";

function book(): Book {
  let next = 0;
  return newBook({ title: "", now: 1, makeId: () => `id${next++}` });
}

const box = (id: string, text = "hello") => newTextBox({ id, x: 540, y: 200, width: 600, text, lines: [text] });

/** Applies a command and then its undo; the pages must be what they were. */
function roundTrip(start: Book, command: Command) {
  const done = applyCommand(start, command);
  expect(done.undo).not.toBeNull();
  const back = applyCommand(done.book, done.undo!);
  expect(back.book.pages).toEqual(start.pages);
  return done.book;
}

describe("a new book", () => {
  it("has twelve blank plain white pages", () => {
    const made = book();
    expect(made.pages).toHaveLength(12);
    expect(made.pages.every((page) => page.items.length === 0)).toBe(true);
    expect(made.pages[0].paper).toEqual({ kind: "plain", tone: "white" });
    expect(new Set(made.pages.map((page) => page.id)).size).toBe(12);
    expect(made.pages.every((page) => page.bookId === made.id)).toBe(true);
  });
});

describe("text boxes", () => {
  it("starts in Caveat, 44 units, black, aligned left", () => {
    expect(box("a")).toMatchObject({
      kind: "text",
      typeface: "caveat",
      size: 44,
      weight: 400,
      italic: false,
      underline: false,
      colour: "paper-ink",
      align: "left",
      tilt: 0,
    });
  });

  it("is added to its page, and the undo takes it away", () => {
    const start = book();
    const after = roundTrip(start, { type: "add-item", pageId: start.pages[2].id, item: box("a") });
    expect(after.pages[2].items.map((item) => item.id)).toEqual(["a"]);
    expect(after.pages[1]).toBe(start.pages[1]);
  });

  it("is changed in place, keeping its order", () => {
    let start = book();
    const pageId = start.pages[0].id;
    start = applyCommand(start, { type: "add-item", pageId, item: box("a") }).book;
    start = applyCommand(start, { type: "add-item", pageId, item: box("b") }).book;
    const after = roundTrip(start, {
      type: "change-item",
      pageId,
      item: { ...box("a"), tilt: 12, x: 300 },
    });
    expect(after.pages[0].items.map((item) => [item.id, item.tilt])).toEqual([
      ["a", 12],
      ["b", 0],
    ]);
  });

  it("is removed, and the undo puts it back where it was in the order", () => {
    let start = book();
    const pageId = start.pages[0].id;
    for (const id of ["a", "b", "c"]) {
      start = applyCommand(start, { type: "add-item", pageId, item: box(id) }).book;
    }
    const after = roundTrip(start, { type: "remove-item", pageId, itemId: "b" });
    expect(after.pages[0].items.map((item) => item.id)).toEqual(["a", "c"]);
  });
});

describe("paper and pages", () => {
  it("changes one page's paper", () => {
    const start = book();
    const after = roundTrip(start, {
      type: "set-paper",
      pageId: start.pages[3].id,
      paper: { kind: "lined", tone: "white" },
    });
    expect(after.pages[3].paper.kind).toBe("lined");
    expect(after.pages[2].paper.kind).toBe("plain");
  });

  it("adds, removes, and moves pages", () => {
    const start = book();
    const page = { ...start.pages[0], id: "extra" };
    expect(roundTrip(start, { type: "add-page", page, index: 5 }).pages[5].id).toBe("extra");
    expect(roundTrip(start, { type: "remove-page", pageId: start.pages[4].id }).pages).toHaveLength(11);
    const moved = roundTrip(start, { type: "move-page", pageId: start.pages[0].id, to: 3 });
    expect(moved.pages[3].id).toBe(start.pages[0].id);
  });
});

describe("a command that does not fit changes nothing", () => {
  const unchanged = (start: Book, command: Command) => {
    const result = applyCommand(start, command);
    expect(result.book).toBe(start);
    expect(result.undo).toBeNull();
  };

  it("for a page or an item that is not there", () => {
    const start = book();
    unchanged(start, { type: "add-item", pageId: "nope", item: box("a") });
    unchanged(start, { type: "remove-item", pageId: start.pages[0].id, itemId: "nope" });
    unchanged(start, { type: "change-item", pageId: start.pages[0].id, item: box("nope") });
    unchanged(start, { type: "remove-page", pageId: "nope" });
  });

  it("for an item whose id is taken, or that the schema would refuse", () => {
    let start = book();
    const pageId = start.pages[0].id;
    start = applyCommand(start, { type: "add-item", pageId, item: box("a") }).book;
    unchanged(start, { type: "add-item", pageId, item: box("a") });
    unchanged(start, { type: "change-item", pageId, item: { ...box("a"), x: Number.NaN } });
    unchanged(start, { type: "change-item", pageId, item: { ...box("a"), size: 100000 } });
  });

  it("for more than 60 pages, fewer than one, or a move to nowhere", () => {
    let start = book();
    while (start.pages.length < MAX_PAGES) {
      const page = { ...start.pages[0], id: `p${start.pages.length}` };
      start = applyCommand(start, { type: "add-page", page, index: start.pages.length }).book;
    }
    unchanged(start, { type: "add-page", page: { ...start.pages[0], id: "over" }, index: 0 });
    unchanged(start, { type: "move-page", pageId: start.pages[0].id, to: 60 });
    unchanged(start, { type: "move-page", pageId: start.pages[0].id, to: 0 });
    const single = { ...start, pages: [start.pages[0]] };
    unchanged(single, { type: "remove-page", pageId: single.pages[0].id });
  });
});

describe("several changes as one", () => {
  const add = (pageId: string, id: string): Command => ({ type: "add-item", pageId, item: box(id) });

  it("are made in order and taken back as one", () => {
    const start = book();
    const [one, two] = start.pages;
    const done = roundTrip(start, { type: "batch", commands: [add(one.id, "a"), add(one.id, "b"), add(two.id, "c")] });
    expect(done.pages[0].items.map((item) => item.id)).toEqual(["a", "b"]);
    expect(pagesTouched({ type: "batch", commands: [add(two.id, "c"), add(one.id, "a")] }, start, done)).toEqual([1, 0]);
  });

  it("change nothing where any of them does not fit", () => {
    const start = book();
    const commands = [add(start.pages[0].id, "a"), add("no page", "b")];
    expect(applyCommand(start, { type: "batch", commands })).toEqual({ book: start, undo: null });
    expect(applyCommand(start, { type: "batch", commands: [] })).toEqual({ book: start, undo: null });
  });
});

describe("filled pages", () => {
  it("counts the pages that hold at least one item", () => {
    let made = book();
    expect(filledPages(made)).toBe(0);
    for (const [page, id] of [
      [0, "a"],
      [0, "b"],
      [7, "c"],
    ] as const) {
      made = applyCommand(made, { type: "add-item", pageId: made.pages[page].id, item: box(id) }).book;
    }
    expect(filledPages(made)).toBe(2);
  });
});

describe("the title", () => {
  it("is changed, and the change taken back", () => {
    const start = { ...book(), title: "Before" };
    const done = applyCommand(start, { type: "set-title", title: "After" });
    expect(done.book.title).toBe("After");
    expect(applyCommand(done.book, done.undo!).book.title).toBe("Before");
  });

  it("is left alone by a title that is the same, too long, or not tidied", () => {
    const start = { ...book(), title: "Days" };
    for (const title of ["Days", "x".repeat(61), " Days ", "two  spaces"]) {
      const done = applyCommand(start, { type: "set-title", title });
      expect(done.undo, title).toBeNull();
      expect(done.book).toBe(start);
    }
  });
});

describe("the figure", () => {
  const figure = {
    stars: [
      { x: 100, y: 100 },
      { x: 500, y: 300 },
      { x: 300, y: 700 },
    ],
    lines: [
      [0, 1],
      [1, 2],
    ] as [number, number][],
  };

  it("is put on a book that was never opened, and the change taken back", () => {
    const start = book();
    const done = applyCommand(start, { type: "set-constellation", constellation: figure });
    expect(done.book.constellation).toEqual(figure);
    expect(applyCommand(done.book, done.undo!).book.constellation).toBeUndefined();
  });

  it("stays on the cover for good: a second one changes nothing", () => {
    const first = applyCommand(book(), { type: "set-constellation", constellation: figure }).book;
    const second = applyCommand(first, { type: "set-constellation", constellation: { ...figure, lines: [[2, 0], [0, 1]] } });
    expect(second.undo).toBeNull();
    expect(second.book).toBe(first);
  });

  it("is refused when it does not fit a book", () => {
    const start = book();
    const two = { stars: figure.stars.slice(0, 2), lines: [[0, 1]] as [number, number][] };
    for (const constellation of [two, null]) {
      const done = applyCommand(start, { type: "set-constellation", constellation });
      expect(done.undo).toBeNull();
      expect(done.book).toBe(start);
    }
  });
});

describe("the order of the items of a page (FR-19)", () => {
  it("is changed by one place at a time, and the undo puts it back", () => {
    let start = book();
    const pageId = start.pages[0].id;
    for (const id of ["a", "b", "c"]) start = applyCommand(start, { type: "add-item", pageId, item: box(id) }).book;
    const after = roundTrip(start, { type: "order-item", pageId, itemId: "a", to: 1 });
    expect(after.pages[0].items.map((item) => item.id)).toEqual(["b", "a", "c"]);
    for (const to of [0, -1, 3, 1.5]) {
      expect(applyCommand(start, { type: "order-item", pageId, itemId: "a", to }).undo).toBeNull();
    }
    expect(applyCommand(start, { type: "order-item", pageId, itemId: "z", to: 1 }).undo).toBeNull();
  });
});

describe("the paper of a page (FR-16)", () => {
  const black: Paper = { kind: "lined", tone: "black" };

  it("is set for every page at once, and one undo takes all of it back", () => {
    let start = book();
    start = applyCommand(start, { type: "set-paper", pageId: start.pages[3].id, paper: { kind: "dotted", tone: "grey" } }).book;
    const after = roundTrip(start, { type: "set-papers", papers: start.pages.map((page) => ({ pageId: page.id, paper: black })) });
    expect(after.pages.every((page) => page.paper === black)).toBe(true);
  });

  it("changes nothing where every page has it already, or a page is unknown", () => {
    const start = book();
    const same = start.pages.map((page) => ({ pageId: page.id, paper: { kind: "plain", tone: "white" } as Paper }));
    expect(applyCommand(start, { type: "set-papers", papers: same }).undo).toBeNull();
    expect(applyCommand(start, { type: "set-papers", papers: [{ pageId: "nowhere", paper: black }] }).undo).toBeNull();
    const bad = [{ pageId: start.pages[0].id, paper: { kind: "kraft", tone: "white" } as unknown as Paper }];
    expect(applyCommand(start, { type: "set-papers", papers: bad }).undo).toBeNull();
  });

  it("goes with a page that is added after it", () => {
    const start = applyCommand(book(), { type: "set-paper", pageId: book().pages[1].id, paper: black }).book;
    expect(newPage(start, 2, "new")).toEqual({ id: "new", bookId: start.id, paper: black, items: [] });
    expect(newPage(start, 1, "new").paper).toEqual({ kind: "plain", tone: "white" });
    // Before the first page there is none before it: it takes the paper of the one it stands before.
    expect(newPage(start, 0, "new").paper).toBe(start.pages[0].paper);
  });

  it("gives its own ink to writing that was left in it", () => {
    expect(PAPER_TONES.map((tone) => inkOn("paper-ink", tone))).toEqual(["black", "black", "black", "white"]);
    expect(inkOn("rubric", "black")).toBe("rubric");
    expect(inkOn("black", "black")).toBe("black");
  });
});

describe("which pages a change touches, so that an undo can be seen", () => {
  const touched = (start: Book, command: Command) => pagesTouched(command, start, applyCommand(start, command).book);

  it("names the page of an item, of a paper, and of a page added or moved, where it now is", () => {
    const start = book();
    const pageId = start.pages[4].id;
    expect(touched(start, { type: "add-item", pageId, item: box("a") })).toEqual([4]);
    expect(touched(start, { type: "set-paper", pageId, paper: { kind: "lined", tone: "cream" } })).toEqual([4]);
    expect(touched(start, { type: "move-page", pageId, to: 9 })).toEqual([9]);
    expect(touched(start, { type: "add-page", page: newPage(start, 2, "new"), index: 2 })).toEqual([2]);
  });

  it("names where a removed page was, and the last one where it was at the end", () => {
    const start = book();
    expect(touched(start, { type: "remove-page", pageId: start.pages[4].id })).toEqual([4]);
    expect(touched(start, { type: "remove-page", pageId: start.pages[11].id })).toEqual([10]);
  });

  it("names every page whose paper changed, and none for a title", () => {
    const start = book();
    const paper: Paper = { kind: "squared", tone: "white" };
    expect(touched(start, { type: "set-papers", papers: [5, 6].map((i) => ({ pageId: start.pages[i].id, paper })) })).toEqual([5, 6]);
    expect(touched(start, { type: "set-title", title: "Sea" })).toEqual([]);
  });
});

describe("cut-outs", () => {
  const cutout = (given: Partial<Cutout> = {}): Cutout => ({
    id: "c1",
    bookId: "id0",
    photo: "f1",
    line: [
      [0, 0],
      [40, 0],
      [20, 30],
    ],
    name: "Cut-out 1",
    kept: true,
    added: 3,
    ...given,
  });

  it("are added, and the undo takes them away", () => {
    const start = book();
    const done = applyCommand(start, { type: "set-cutout", cutout: cutout() });
    expect(done.book.cutouts).toEqual([cutout()]);
    expect(done.book.pages).toBe(start.pages);
    const back = applyCommand(done.book, done.undo!);
    expect(back.book.cutouts).toEqual([]);
    expect(applyCommand(back.book, back.undo!).book.cutouts).toEqual([cutout()]);
  });

  it("are renamed and taken out of My stickers where they stand, and the undo puts it back", () => {
    let made = applyCommand(book(), { type: "set-cutout", cutout: cutout() }).book;
    made = applyCommand(made, { type: "set-cutout", cutout: cutout({ id: "c2", name: "Two" }) }).book;
    const done = applyCommand(made, { type: "set-cutout", cutout: cutout({ name: "Heron", kept: false }) });
    expect(done.book.cutouts.map(({ name }) => name)).toEqual(["Heron", "Two"]);
    expect(applyCommand(done.book, done.undo!).book.cutouts).toEqual(made.cutouts);
  });

  it("refuse what would not be read again, and a change that changes nothing", () => {
    const start = applyCommand(book(), { type: "set-cutout", cutout: cutout() }).book;
    for (const bad of [cutout({ name: "x".repeat(61) }), cutout({ line: [[0, 0]] }), cutout()]) {
      expect(applyCommand(start, { type: "set-cutout", cutout: bad })).toEqual({ book: start, undo: null });
    }
    expect(applyCommand(start, { type: "remove-cutout", id: "none" }).undo).toBeNull();
  });

  it("go with the change that makes the sticker of them, as one step", () => {
    let start = book();
    const pageId = start.pages[0].id;
    start = applyCommand(start, { type: "add-item", pageId, item: box("a") }).book;
    const sticker: Item = { id: "a", kind: "sticker", x: 500, y: 200, width: 100, height: 100, tilt: 0, cutout: "c1" };
    const done = applyCommand(start, {
      type: "batch",
      commands: [
        { type: "set-cutout", cutout: cutout() },
        { type: "change-item", pageId, item: sticker },
      ],
    });
    expect(done.book.pages[0].items).toEqual([sticker]);
    expect(pagesTouched({ type: "set-cutout", cutout: cutout() }, start, done.book)).toEqual([]);
    const back = applyCommand(done.book, done.undo!);
    expect(back.book.pages).toEqual(start.pages);
    expect(back.book.cutouts).toEqual([]);
  });
});

describe("what a page may hold", () => {
  const line = { tool: "marker" as const, width: 40, colour: "ochre" as const, points: Array.from({ length: 8000 }, (_, at) => 1000 + (at % 100)) };
  const drawing = (id: string, strokes: number): Item => drawingOf(id, Array(strokes).fill(line));

  it("is never passed by a change, so that what is written can be read again", () => {
    let start = book();
    const pageId = start.pages[0].id;
    const add = (on: Book, item: Item) => applyCommand(on, { type: "add-item", pageId, item });
    // 200,000 places of ink are the most of a page; 40,000 more are the eraser's.
    for (const [id, strokes] of [["a", 15], ["b", 15], ["c", 15], ["d", 5]] as const) start = add(start, drawing(id, strokes)).book;
    expect(start.pages[0].items).toHaveLength(4);
    expect(add(start, drawing("e", 1))).toEqual({ book: start, undo: null });
    const rubbed = { ...drawingOf("d", Array(5).fill(line)), strokes: [...Array(5).fill(line), ...Array(10).fill({ tool: "eraser", width: 48, points: line.points })] };
    const full = applyCommand(start, { type: "change-item", pageId, item: rubbed });
    expect(full.undo).not.toBeNull();
    // Past the eraser's room too, nothing is added; what takes away is always taken.
    const over = { ...rubbed, strokes: [...rubbed.strokes, rubbed.strokes.at(-1)!] };
    expect(applyCommand(full.book, { type: "change-item", pageId, item: over }).undo).toBeNull();
    expect(applyCommand(full.book, { type: "change-item", pageId, item: drawing("a", 1) }).undo).not.toBeNull();
    expect(applyCommand(full.book, full.undo!).book.pages).toEqual(start.pages);
  });

  it("holds no more items than its reader takes", () => {
    let start = book();
    const pageId = start.pages[0].id;
    start = { ...start, pages: start.pages.with(0, { ...start.pages[0], items: Array.from({ length: 500 }, (_, at) => box(`i${at}`)) }) };
    expect(applyCommand(start, { type: "add-item", pageId, item: box("more") }).undo).toBeNull();
  });
});
