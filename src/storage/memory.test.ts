import { describe, expect, it } from "vitest";
import { newBook, newTextBox } from "@/book/new";
import { recordOf } from "@/book/record";
import type { Book } from "@/book/types";
import { createMemoryStorage } from "./memory";

function book(id = "b", title = "Diary"): Book {
  let next = 0;
  const made = newBook({ model: "linen", title, now: 5, makeId: () => `${id}-${next++}` });
  made.pages[1].items.push(newTextBox({ id: "t", x: 540, y: 120, width: 600, text: "one", lines: ["one"] }));
  return made;
}

async function filled(...books: Book[]) {
  const storage = createMemoryStorage();
  for (const made of books) await storage.saveBook(recordOf(made), made.pages);
  return storage;
}

const value = <T>(result: { ok: true; value: T } | { ok: false }) => (result.ok ? result.value : undefined);

describe("storage", () => {
  it("gives back a book it was given, as a copy of its own", async () => {
    const made = book();
    const storage = await filled(made);
    const loaded = value(await storage.loadBook(made.id))!;
    expect(loaded).toEqual(made);
    expect(loaded.pages[0]).not.toBe(made.pages[0]);
    expect(value(await storage.listBooks())).toEqual({ books: [recordOf(made)], setAside: 0 });
  });

  it("has no book it was not given", async () => {
    expect(await createMemoryStorage().loadBook("nobody")).toEqual({ ok: true, value: null });
  });

  it("writes one page without the others", async () => {
    const made = book();
    const storage = await filled(made);
    const changed = { ...made.pages[2], paper: { kind: "lined" as const, tone: "white" as const } };
    await storage.savePage(changed);
    expect(value(await storage.loadBook(made.id))!.pages[2]).toEqual(changed);
    expect(storage.written.at(-1)).toEqual([`page ${changed.id}`]);
  });

  it("sets a record that does not fit aside, counts it, and leaves it as it was", async () => {
    const storage = await filled(book("a"), book("b"));
    const broken = { ...recordOf(book("b")), title: 7 };
    storage.stores.books.set(broken.id, broken);
    const listed = value(await storage.listBooks())!;
    expect(listed.books.map((held) => held.id)).toEqual([recordOf(book("a")).id]);
    expect(listed.setAside).toBe(1);
    expect(storage.stores.books.get(broken.id)).toBe(broken);
  });

  it.each([
    ["a page that does not fit", { id: "b-2", bookId: "b-0", paper: { kind: "isometric", tone: "white" }, items: [] }],
    ["a page of another book", { id: "b-2", bookId: "x", paper: { kind: "plain", tone: "white" }, items: [] }],
    ["a missing page", undefined],
  ])("will not give a book with %s, and leaves it as it was", async (_, page) => {
    const made = book();
    const storage = await filled(made);
    if (page) storage.stores.pages.set("b-2", page);
    else storage.stores.pages.delete("b-2");
    expect(await storage.loadBook(made.id)).toEqual({ ok: false, failure: "damaged" });
    expect(storage.stores.pages.get("b-2")).toBe(page);
    expect(storage.stores.pages.size).toBe(page ? 12 : 11);
  });

  it("removes a book with every page of it, and no other", async () => {
    const [one, two] = [book("a"), book("b")];
    const storage = await filled(one, two);
    // A page the book no longer lists goes with it.
    storage.stores.pages.set("stray", { id: "stray", bookId: one.id, paper: one.pages[0].paper, items: [] });
    await storage.removeBook(one.id);
    expect(storage.stores.books.has(one.id)).toBe(false);
    expect([...storage.stores.pages.values()].every((page) => (page as { bookId: string }).bookId === two.id)).toBe(true);
    expect(storage.stores.pages.size).toBe(12);
  });

  it("writes nothing when it is full, and still reads", async () => {
    const made = book();
    const storage = await filled(made);
    storage.fail("full");
    expect(await storage.saveBook(recordOf(book("c")), book("c").pages)).toEqual({ ok: false, failure: "full" });
    expect(await storage.savePage(made.pages[0])).toEqual({ ok: false, failure: "full" });
    expect(await storage.removeBook(made.id)).toEqual({ ok: false, failure: "full" });
    expect(storage.stores.books.size).toBe(1);
    expect(value(await storage.loadBook(made.id))).toEqual(made);
  });

  it("answers nothing when the browser refuses it", async () => {
    const storage = createMemoryStorage();
    storage.fail("refused");
    const refused = { ok: false, failure: "refused" };
    expect(await storage.listBooks()).toEqual(refused);
    expect(await storage.loadBook("a")).toEqual(refused);
    expect(await storage.savePage(book().pages[0])).toEqual(refused);
  });
});
