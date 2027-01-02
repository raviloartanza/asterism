import { describe, expect, it } from "vitest";
import { newBook, newTextBox } from "./new";
import { recordOf } from "./record";
import { readBook, readCutout, readItem, readPage, readRecord } from "./schema";
import { PAPER_KINDS, PAPER_TONES } from "./types";
import { TYPEFACES } from "./typefaces";

const make = () => {
  let next = 0;
  const book = newBook({ title: "Diary", now: 5, makeId: () => `id${next++}` });
  book.pages[0].items.push(
    newTextBox({ id: "t", x: 540, y: 120, width: 600, text: "one\ntwo", lines: ["one", "two"] }),
  );
  return book;
};

/** A copy with one value changed, addressed by a path like "pages.0.items.0.x". */
function changed(path: string, value: unknown) {
  const copy = JSON.parse(JSON.stringify(make()));
  const keys = path.split(".");
  let at = copy;
  for (const key of keys.slice(0, -1)) at = at[key];
  if (value === undefined) delete at[keys.at(-1)!];
  else at[keys.at(-1)!] = value;
  return copy;
}

describe("the schema of a stored or imported book", () => {
  it("reads a book it wrote", () => {
    const book = make();
    expect(readBook(JSON.parse(JSON.stringify(book)))).toEqual({ ok: true, value: book });
  });

  it("drops a field it does not know", () => {
    const read = readBook(changed("pages.0.items.0.onclick", "alert(1)"));
    expect(read.ok && read.value).toEqual(make());
  });

  it.each([
    ["schemaVersion", 2],
    ["title", 7],
    ["title", "x".repeat(121)],
    ["pages", []],
    ["pages", Array(61).fill(null)],
    ["pages.0.paper.kind", "isometric"],
    ["pages.0.paper.kind", "gingham"],
    ["pages.0.paper.tone", "neon"],
    ["pages.0.paper.tone", "kraft"],
    ["pages.0.items.0.kind", "video"],
    ["pages.0.items.0.x", -1],
    ["pages.0.items.0.y", 1441],
    ["pages.0.items.0.width", 1e9],
    ["pages.0.items.0.tilt", 181],
    ["pages.0.items.0.text", "x".repeat(5001)],
    ["pages.0.items.0.lines", Array(201).fill("")],
    ["pages.0.items.0.lines.0", 3],
    ["pages.0.items.0.typeface", "comic-sans"],
    ["pages.0.items.0.size", 0],
    ["pages.0.items.0.weight", "bold"],
    ["pages.0.items.0.italic", "yes"],
    ["pages.0.items.0.colour", "url(https://example.com)"],
    ["pages.0.items.0.colour", "#12345"],
    ["pages.0.items.0.colour", "chili"],
    ["pages.0.items.0.align", "justify"],
    ["pages.0.items.0.lineSpacing", Number.POSITIVE_INFINITY],
    ["pages.0.items.0.follows", 1],
    ["pages.0.items.0.finish", "bronze"],
    ["pages.0.items.0.letterSpacing", -0.06],
    ["pages.0.items.0.letterSpacing", 0.41],
    ["pages.0.items.0.letterSpacing", "4%"],
    ["pages.0.items.0.id", undefined],
    ["pages.0.id", ""],
    ["createdAt", "yesterday"],
    ["backedUpAt", -5],
  ])("refuses %s = %j and says where", (path, value) => {
    const read = readBook(changed(path, value));
    expect(read.ok).toBe(false);
    if (!read.ok) expect(read.at).toBe(path.split(".").slice(0, read.at.split(".").length).join("."));
  });

  // Books saved before writing had a finish, letter spacing, or a width that follows its words.
  it("reads a box from before as it looked then", () => {
    const before = JSON.parse(JSON.stringify(make()));
    const box = before.pages[0].items[0];
    delete box.follows;
    delete box.finish;
    delete box.letterSpacing;
    const read = readBook(before);
    expect(read.ok && read.value).toEqual(make());
    expect(read.ok && read.value.pages[0].items[0]).toMatchObject({ follows: false, finish: "ink", letterSpacing: 0 });
  });

  it.each(["black", "white", "rubric", "rose", "ochre", "verdigris", "dusk", "midnight"])(
    "accepts the colour %s of DESIGN.md by its name",
    (colour) => {
      expect(readBook(changed("pages.0.items.0.colour", colour)).ok).toBe(true);
    },
  );

  it("accepts writing left in its paper's own ink, and every paper there is", () => {
    expect(readBook(changed("pages.0.items.0.colour", "paper-ink")).ok).toBe(true);
    for (const kind of PAPER_KINDS) {
      for (const tone of PAPER_TONES) expect(readBook(changed("pages.0.paper", { kind, tone })).ok).toBe(true);
    }
  });

  it("accepts a free colour from the picker", () => {
    expect(readBook(changed("pages.0.items.0.colour", "#a1B2c3")).ok).toBe(true);
  });

  it("refuses two pages or two items of one page with the same id", () => {
    expect(readBook(changed("pages.1.id", "id1")).ok).toBe(false);
    const copy = make();
    copy.pages[0].items.push(copy.pages[0].items[0]);
    expect(readBook(copy).ok).toBe(false);
  });

  it("reads a page and an item by themselves", () => {
    expect(readPage(make().pages[0]).ok).toBe(true);
    expect(readItem(make().pages[0].items[0]).ok).toBe(true);
    expect(readItem(null).ok).toBe(false);
    expect(readPage([]).ok).toBe(false);
  });

  it("knows the typefaces of DESIGN.md in their five groups", () => {
    const named = (group: string) => TYPEFACES.filter((face) => face.group === group).map((face) => face.name);
    expect([...new Set(TYPEFACES.map((face) => face.group))]).toEqual(["handwriting", "marker", "old-print", "typewriter", "plain"]);
    expect(named("handwriting")).toEqual(["Caveat", "Kalam", "Reenie Beanie", "Shadows Into Light", "Homemade Apple"]);
    expect(named("marker")).toEqual(["Permanent Marker", "Rock Salt", "Covered By Your Grace"]);
    expect(named("old-print")).toEqual(["IM Fell English", "IM Fell Double Pica", "Cinzel", "Playfair Display", "Lora", "Young Serif"]);
    expect(named("typewriter")).toEqual(["Special Elite", "Courier Prime", "Cutive Mono"]);
    expect(named("plain")).toEqual(["Instrument Sans", "Nunito", "Bagel Fat One", "Shrikhand", "Chango"]);
  });
});

describe("the schema of a photo on a page (docs/SECURITY.md, Input Validation)", () => {
  const photo = () => ({
    id: "p",
    kind: "photo",
    x: 540,
    y: 720,
    width: 560,
    height: 420,
    tilt: -3,
    photo: "f1",
    crop: { x: 0, y: 12, width: 2048, height: 1536 },
    mount: "torn",
    seed: 4294967295,
    description: "A lake under a grey sky",
  });

  it("reads one it wrote, and drops a field it does not know", () => {
    expect(readItem({ ...photo(), src: "https://example.com/x.svg" })).toEqual({ ok: true, value: photo() });
  });

  it("reads it among writing in a book", () => {
    const book = make();
    book.pages[0].items.push(photo() as never);
    expect(readBook(JSON.parse(JSON.stringify(book)))).toEqual({ ok: true, value: book });
  });

  it.each<[string, object]>([
    ["photo", { photo: "" }],
    ["photo", { photo: "x".repeat(65) }],
    ["width", { width: 0 }],
    ["height", { height: 1e9 }],
    ["crop", { crop: undefined }],
    ["crop.x", { crop: { x: -1, y: 0, width: 10, height: 10 } }],
    ["crop.width", { crop: { x: 0, y: 0, width: 0, height: 10 } }],
    ["crop.height", { crop: { x: 0, y: 0, width: 10, height: 2049 } }],
    ["crop.y", { crop: { x: 0, y: 0.5, width: 10, height: 10 } }],
    ["crop", { crop: { x: 100, y: 0, width: 2048, height: 10 } }],
    ["crop", { crop: { x: 0, y: 1000, width: 10, height: 1100 } }],
    ["mount", { mount: "frame" }],
    ["seed", { seed: 1.5 }],
    ["seed", { seed: -1 }],
    ["seed", { seed: 4294967296 }],
    ["description", { description: "x".repeat(501) }],
    ["description", { description: 3 }],
  ])("refuses a wrong %s", (at, wrong) => {
    expect(readItem({ ...photo(), ...wrong })).toEqual({ ok: false, at });
  });
});

describe("the schema of a constellation (docs/SECURITY.md, Input Validation)", () => {
  const figure = () => ({
    stars: [
      { x: 0, y: 0 },
      { x: 1000, y: 40.5 },
      { x: 500, y: 1000 },
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 0],
    ] as [number, number][],
  });
  const carrying = (constellation: unknown) => ({ ...JSON.parse(JSON.stringify(make())), constellation });
  const changedFigure = (change: (copy: ReturnType<typeof figure>) => unknown) => {
    const copy = figure();
    change(copy);
    return carrying(copy);
  };

  it("is absent on a book that was never opened, as on the books made before there was one", () => {
    const read = readBook(JSON.parse(JSON.stringify(make())));
    expect(read.ok && "constellation" in read.value).toBe(false);
    const record = readRecord(JSON.parse(JSON.stringify(recordOf(make()))));
    expect(record.ok && "constellation" in record.value).toBe(false);
  });

  it("is read with the book and with its record", () => {
    const book = readBook(carrying(figure()));
    expect(book.ok && book.value.constellation).toEqual(figure());
    const record = readRecord({ ...JSON.parse(JSON.stringify(recordOf(make()))), constellation: figure() });
    expect(record.ok && record.value.constellation).toEqual(figure());
  });

  it("drops a field it does not know", () => {
    const read = readBook(carrying({ ...figure(), name: "Orion", stars: figure().stars.map((star) => ({ ...star, onload: "x" })) }));
    expect(read.ok && read.value.constellation).toEqual(figure());
  });

  const many = (count: number) => Array.from({ length: count }, (_, at) => ({ x: at * 10, y: at * 10 }));
  const path = (count: number) => Array.from({ length: count - 1 }, (_, at) => [at, at + 1]);

  it("takes twelve stars", () => {
    expect(readBook(carrying({ stars: many(12), lines: path(12) })).ok).toBe(true);
  });

  it.each<[string, unknown]>([
    ["nothing", null],
    ["a list", []],
    ["two stars", { stars: many(2), lines: path(2) }],
    ["thirteen stars", { stars: many(13), lines: path(13) }],
    ["a million stars", { stars: Array(1_000_000).fill({ x: 1, y: 1 }), lines: path(3) }],
    ["no lines", { stars: many(3), lines: [] }],
    ["more lines than twelve stars have", { stars: many(12), lines: Array(67).fill([0, 1]) }],
    ["a star with no line", { stars: many(4), lines: path(3) }],
  ])("refuses %s", (_name, constellation) => {
    expect(readBook(carrying(constellation)).ok).toBe(false);
  });

  it.each<[string, (copy: ReturnType<typeof figure>) => unknown]>([
    ["a star left of the square", (f) => (f.stars[0].x = -1)],
    ["a star below the square", (f) => (f.stars[0].y = 1000.5)],
    ["a star at no number", (f) => (f.stars[0].x = Number.NaN)],
    ["a star at a text", (f) => (f.stars[0].x = "12" as never)],
    ["two stars in one place", (f) => (f.stars[1] = { ...f.stars[0] })],
    ["a line to a star that is not there", (f) => (f.lines[0] = [0, 3])],
    ["a line from before the first", (f) => (f.lines[0] = [-1, 1])],
    ["a line between halves", (f) => (f.lines[0] = [0.5, 1])],
    ["a line from a star to itself", (f) => (f.lines[0] = [1, 1])],
    ["a line laid twice", (f) => (f.lines[2] = [1, 0])],
    ["a line of three", (f) => (f.lines[0] = [0, 1, 2] as never)],
    ["a line of one", (f) => (f.lines[0] = [0] as never)],
  ])("refuses %s", (_name, change) => {
    expect(readBook(changedFigure(change)).ok).toBe(false);
  });
});

describe("the schema of a book's own record", () => {
  const stored = () => JSON.parse(JSON.stringify(recordOf(make()))) as Record<string, unknown>;

  it("lists the pages by their ids, in the book's order, and holds none of them", () => {
    const book = make();
    const record = recordOf(book);
    expect(record.pageIds).toEqual(book.pages.map((page) => page.id));
    expect(record).not.toHaveProperty("pages");
  });

  it("reads a record it wrote", () => {
    expect(readRecord(stored())).toEqual({ ok: true, value: recordOf(make()) });
  });

  it("drops a field it does not know", () => {
    const read = readRecord({ ...stored(), owner: "someone" });
    expect(read.ok && read.value).toEqual(recordOf(make()));
  });

  it("reads a record from before, which kept the most pages the book ever had filled, without it", () => {
    for (const most of [0, 7, "many"]) {
      const read = readRecord({ ...stored(), mostFilledPages: most });
      expect(read.ok && read.value).toEqual(recordOf(make()));
      expect(read.ok && read.value).not.toHaveProperty("mostFilledPages");
    }
  });

  it.each([
    ["schemaVersion", 2],
    ["title", 7],
    ["pageIds", []],
    ["pageIds", Array.from({ length: 61 }, (_, i) => `p${i}`)],
    ["pageIds", ["a", "a"]],
    ["pageIds", [""]],
    ["lastPage", 60],
    ["openedAt", "yesterday"],
    ["id", undefined],
  ])("sets aside a record whose %s is %j", (field, value) => {
    expect(readRecord({ ...stored(), [field]: value }).ok).toBe(false);
  });
});

describe("the deep and light tones (DESIGN.md, Color)", () => {
  it("are colours a saved book may hold", () => {
    expect(readBook(changed("pages.0.items.0.colour", "dusk-deep")).ok).toBe(true);
  });
});

describe("the schema of a cut-out and of the sticker it makes (docs/SECURITY.md, Input Validation)", () => {
  const cutout = () => ({
    id: "c",
    bookId: "id0",
    photo: "f",
    line: [
      [0, 0],
      [10, 0],
      [10, 10.5],
    ],
    name: "Cut-out 1",
    kept: true,
    added: 7,
  });
  const sticker = () => ({ id: "s", kind: "sticker", x: 540, y: 120, width: 200, height: 180, tilt: 0, cutout: "c" });
  const withCutout = (change: Record<string, unknown> = {}) => ({ ...JSON.parse(JSON.stringify(make())), cutouts: [{ ...cutout(), ...change }] });

  it("reads a book with its cut-outs and a sticker on a page", () => {
    const book = withCutout();
    book.pages[0].items.push(sticker());
    expect(readBook(book)).toEqual({ ok: true, value: book });
    expect(readCutout(cutout())).toEqual({ ok: true, value: cutout() });
  });

  it("reads a book written before there were cut-outs as holding none", () => {
    const before = JSON.parse(JSON.stringify(make()));
    delete before.cutouts;
    const read = readBook(before);
    expect(read.ok && read.value.cutouts).toEqual([]);
  });

  it.each([
    ["id", ""],
    ["bookId", 4],
    ["photo", ""],
    ["line", [[0, 0]]],
    ["line", [[0, 0], [1, 1], [2]]],
    ["line", [[0, 0], [1, 1], [2, 2049]]],
    ["line", [[0, 0], [1, 1], [2, -1]]],
    ["line", Array(2001).fill([1, 1])],
    ["name", "x".repeat(61)],
    ["kept", "yes"],
    ["added", -1],
  ])("refuses a cut-out whose %s does not fit", (key, value) => {
    expect(readCutout({ ...cutout(), [key]: value }).ok).toBe(false);
    expect(readBook(withCutout({ [key]: value })).ok).toBe(false);
  });

  it.each([
    ["cutout", ""],
    ["cutout", undefined],
    ["width", 0],
    ["tilt", 200],
  ])("refuses a sticker whose %s is %j", (key, value) => {
    expect(readItem({ ...sticker(), [key]: value }).ok).toBe(false);
  });

  it("refuses two cut-outs with one id", () => {
    const book = withCutout();
    book.cutouts.push(cutout());
    expect(readBook(book).ok).toBe(false);
  });
});
