import { describe, expect, it } from "vitest";
import { newBook, newTextBox } from "./new";
import { recordOf } from "./record";
import { readBook, readItem, readPage, readRecord } from "./schema";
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
    ["pages.0.items.0.id", undefined],
    ["pages.0.id", ""],
    ["createdAt", "yesterday"],
    ["backedUpAt", -5],
  ])("refuses %s = %j and says where", (path, value) => {
    const read = readBook(changed(path, value));
    expect(read.ok).toBe(false);
    if (!read.ok) expect(read.at).toBe(path.split(".").slice(0, read.at.split(".").length).join("."));
  });

  it.each(["black", "white", "rubric", "rose", "ochre", "verdigris", "dusk", "midnight"])(
    "accepts the colour %s of DESIGN.md by its name",
    (colour) => {
      expect(readBook(changed("pages.0.items.0.colour", colour)).ok).toBe(true);
    },
  );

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

  it.each([
    ["schemaVersion", 2],
    ["title", 7],
    ["pageIds", []],
    ["pageIds", Array.from({ length: 61 }, (_, i) => `p${i}`)],
    ["pageIds", ["a", "a"]],
    ["pageIds", [""]],
    ["lastPage", 60],
    ["mostFilledPages", -1],
    ["openedAt", "yesterday"],
    ["id", undefined],
  ])("sets aside a record whose %s is %j", (field, value) => {
    expect(readRecord({ ...stored(), [field]: value }).ok).toBe(false);
  });
});
