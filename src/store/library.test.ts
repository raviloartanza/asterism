import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { newBook, newTextBox } from "@/book/new";
import { recordOf } from "@/book/record";
import type { Book } from "@/book/types";
import { createMemoryStorage } from "@/storage/memory";
import { createLibrary, type Library, type Session } from "./library";
import { createMemoryLocks } from "./memory-locks";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function book(title: string, openedAt = 1): Book {
  let next = 0;
  return newBook({ model: "linen", title, now: openedAt, makeId: () => `${title}-${next++}` });
}

/** A browser: what it keeps, and the tabs that are open on it. */
async function browser(...books: Book[]) {
  const storage = createMemoryStorage();
  for (const made of books) await storage.saveBook(recordOf(made), made.pages);
  const locks = createMemoryLocks();
  let time = 100;
  const tab = async () => {
    const library = createLibrary({ storage, locks, now: () => time++ });
    await library.read();
    return library;
  };
  return { storage, tab };
}

const titles = (library: Library) => library.books().map((held) => held.title);

async function hold(library: Library, target: Book | string, like?: Book) {
  const session = await library.hold(target, like);
  if (typeof session === "string") throw new Error(`refused: ${session}`);
  return session;
}

function write(session: Session, value: string, page = 0) {
  const id = session.store.book()!.pages[page].id;
  const item = newTextBox({ id: `text-${value}`, x: 540, y: 120, width: 600, text: value, lines: [value] });
  expect(session.store.apply({ type: "add-item", pageId: id, item })).toBe(true);
}

/** What the database holds on the pages of a book, by page. */
async function onPages(storage: ReturnType<typeof createMemoryStorage>, id: string) {
  const loaded = await storage.loadBook(id);
  return loaded.ok ? loaded.value!.pages.map((page) => page.items.map((item) => item.text).join()) : [];
}

const settle = () => vi.advanceTimersByTimeAsync(1100);

describe("the shelf's books", () => {
  it("are those in storage, the last opened first, read from their records alone", async () => {
    const { storage, tab } = await browser(book("old", 1), book("new", 3), book("middle", 2));
    const loaded = vi.spyOn(storage, "loadBook");
    const library = await tab();
    expect(titles(library)).toEqual(["new", "middle", "old"]);
    expect(library.answered()).toBe(true);
    expect(loaded).not.toHaveBeenCalled();
  });

  it("are not known before the database has answered", async () => {
    const storage = createMemoryStorage();
    const library = createLibrary({ storage, locks: createMemoryLocks() });
    expect(library.answered()).toBe(false);
    expect(library.books()).toEqual([]);
  });

  it("takes a new book in, and moves a book that is opened to the front", async () => {
    const { tab } = await browser(book("first", 1), book("second", 2));
    const library = await tab();
    const told = vi.fn();
    library.subscribe(told);
    const session = await hold(library, book("third", 3));
    expect(titles(library)).toEqual(["third", "second", "first"]);
    await session.close();
    const again = await hold(library, library.books()[2].id);
    again.opened();
    await settle();
    expect(titles(library)).toEqual(["first", "third", "second"]);
    expect(told).toHaveBeenCalled();
  });

  it("is the same list while nothing on the shelf changes", async () => {
    const { tab } = await browser(book("one"));
    const library = await tab();
    const session = await hold(library, library.books()[0].id);
    const before = library.books();
    write(session, "words");
    session.see(3);
    await settle();
    expect(library.books()).toBe(before);
  });

  it("shows a title changed in the hand, where the book stood", async () => {
    const { storage, tab } = await browser(book("first", 1), book("second", 2));
    const library = await tab();
    const session = await hold(library, library.books()[1].id);
    session.store.apply({ type: "set-title", title: "renamed" });
    await session.close();
    expect(titles(library)).toEqual(["second", "renamed"]);
    expect(storage.stores.books.get(session.id)).toMatchObject({ title: "renamed", openedAt: 1 });
  });
});

describe("a book in this tab", () => {
  it("is written as it changes, with the page it was left at and the most pages ever filled", async () => {
    const { storage, tab } = await browser(book("one"));
    const library = await tab();
    const session = await hold(library, library.books()[0].id);
    session.opened();
    write(session, "a", 0);
    write(session, "b", 1);
    session.see(4);
    await settle();
    expect(await onPages(storage, session.id)).toEqual(["a", "b", ...Array(10).fill("")]);
    expect(storage.stores.books.get(session.id)).toMatchObject({ lastPage: 4, mostFilledPages: 2, openedAt: 100 });
  });

  it("is written with what is being typed, before writing ends", async () => {
    const { storage, tab } = await browser(book("one"));
    const library = await tab();
    const session = await hold(library, library.books()[0].id);
    const pageId = session.store.book()!.pages[0].id;
    const item = newTextBox({ id: "draft", x: 540, y: 120, width: 600, text: "half a", lines: ["half a"] });
    session.sketch({ type: "add-item", pageId, item });
    await settle();
    expect((await onPages(storage, session.id))[0]).toBe("half a");
    // It is not yet a change of the book's: nothing of it is there to undo.
    expect(session.store.book()!.pages[0].items).toEqual([]);
    // Given up without a word: the page is as it was.
    session.sketch(null);
    await settle();
    expect((await onPages(storage, session.id))[0]).toBe("");
  });

  it("asks the browser to keep what is kept after the first real change, and never before", async () => {
    const { storage, tab } = await browser(book("one"));
    const library = await tab();
    const id = library.books()[0].id;
    await library.load(id);
    const session = await hold(library, id);
    session.opened();
    session.see(2);
    await settle();
    expect(storage.kept()).toBe(0);
    write(session, "a");
    expect(storage.kept()).toBe(1);
    write(session, "b");
    await settle();
    expect(storage.kept()).toBe(1);
  });

  it.each([
    ["a name", "Summer", 1],
    ["no name", "", 0],
  ])("counts a new book with %s as %s", async (_, title, times) => {
    const { storage, tab } = await browser();
    await hold(await tab(), book(title));
    await settle();
    expect(storage.kept()).toBe(times);
  });

  it("keeps the objects of the pages that read the same as those painted ahead", async () => {
    const { tab } = await browser(book("one"));
    const library = await tab();
    const id = library.books()[0].id;
    const painted = (await library.load(id)) as Book;
    const other = await tab();
    const theirs = await hold(other, id);
    write(theirs, "theirs", 3);
    await theirs.close();
    const session = await hold(library, id, painted);
    const pages = session.store.book()!.pages;
    expect(pages[0]).toBe(painted.pages[0]);
    expect(pages[3]).not.toBe(painted.pages[3]);
    expect(pages[3].items).toHaveLength(1);
  });
});

describe("two tabs", () => {
  it("do not both hold one book", async () => {
    const { tab } = await browser(book("one"));
    const [first, second] = [await tab(), await tab()];
    const id = first.books()[0].id;
    const session = await hold(first, id);
    expect(await second.hold(id)).toBe("elsewhere");
    expect(second.notices()).toEqual(["elsewhere"]);
    second.dismiss("elsewhere");
    expect(second.notices()).toEqual([]);
    await session.close();
    expect((await hold(second, id)).id).toBe(id);
  });

  it("never write an old copy over what the other saved", async () => {
    const { storage, tab } = await browser(book("one"));
    const [first, second] = [await tab(), await tab()];
    const id = first.books()[0].id;
    // Read while it was pulled, before the other tab wrote.
    const old = (await first.load(id)) as Book;
    const theirs = await hold(second, id);
    write(theirs, "theirs", 0);
    await theirs.close();
    const mine = await hold(first, id, old);
    // On the very page the other wrote on: an old copy of it would lose what is there.
    write(mine, "mine", 0);
    await mine.close();
    expect((await onPages(storage, id))[0]).toBe("theirs,mine");
  });

  it("leave a book with the tab whose changes are not yet written, until they are", async () => {
    const { storage, tab } = await browser(book("one"));
    const [first, second] = [await tab(), await tab()];
    const id = first.books()[0].id;
    const session = await hold(first, id);
    storage.fail("full");
    write(session, "kept", 0);
    await session.close();
    expect(await second.hold(id)).toBe("elsewhere");
    // Opened again in its own tab, it is as it was left there.
    const again = await hold(first, id);
    expect(again.store.book()!.pages[0].items).toHaveLength(1);
    await again.close();
    storage.fail(null);
    first.flush();
    await settle();
    expect((await onPages(storage, id))[0]).toBe("kept");
    expect((await hold(second, id)).store.book()!.pages[0].items).toHaveLength(1);
  });

  it("take in what the other did when the list is read again", async () => {
    const { tab } = await browser(book("one"));
    const [first, second] = [await tab(), await tab()];
    await (await hold(second, book("two", 9))).close();
    expect(titles(first)).toEqual(["one"]);
    await first.read();
    expect(titles(first)).toEqual(["two", "one"]);
  });

  it("show a book the other has renamed by its new name once its pages are read", async () => {
    const { tab } = await browser(book("one"));
    const [first, second] = [await tab(), await tab()];
    const other = await hold(second, first.books()[0].id);
    other.store.apply({ type: "set-title", title: "two" });
    await other.close();
    await first.load(first.books()[0].id);
    expect(titles(first)).toEqual(["two"]);
  });

  it("find a book gone that the other removed", async () => {
    const { tab } = await browser(book("one"));
    const [first, second] = [await tab(), await tab()];
    const id = first.books()[0].id;
    expect(await second.remove(id)).toBe("removed");
    expect(await first.load(id)).toBe("gone");
    expect(await first.hold(id)).toBe("gone");
    expect(titles(first)).toEqual([]);
  });

  it("do not remove a book the other has open", async () => {
    const { storage, tab } = await browser(book("one"));
    const [first, second] = [await tab(), await tab()];
    const id = first.books()[0].id;
    await hold(first, id);
    expect(await second.remove(id)).toBe("elsewhere");
    expect(second.notices()).toEqual(["elsewhere"]);
    expect(storage.stores.books.has(id)).toBe(true);
  });
});

describe("removing a book", () => {
  it("takes it off the shelf and out of storage, and nothing of it comes back", async () => {
    const { storage, tab } = await browser(book("one"), book("two", 2));
    const library = await tab();
    const id = library.books()[1].id;
    const session = await hold(library, id);
    write(session, "unwritten");
    expect(await library.remove(id)).toBe("removed");
    await settle();
    expect(titles(library)).toEqual(["two"]);
    expect(storage.stores.books.has(id)).toBe(false);
    expect([...storage.stores.pages.values()]).toHaveLength(12);
  });

  it("keeps the book where the database will not let go of it", async () => {
    const { storage, tab } = await browser(book("one"));
    const library = await tab();
    storage.fail("full");
    expect(await library.remove(library.books()[0].id)).toBe("failed");
    expect(titles(library)).toEqual(["one"]);
    expect(library.notices()).toEqual(["full"]);
  });
});

describe("when the browser will not keep", () => {
  it("lets a book of this visit be removed", async () => {
    const storage = createMemoryStorage();
    storage.fail("refused");
    const library = createLibrary({ storage, locks: createMemoryLocks() });
    await library.read();
    const session = await hold(library, book("unkept"));
    await session.close();
    expect(await library.remove(session.id)).toBe("removed");
    expect(library.books()).toEqual([]);
  });

  it("says so once the list cannot be read, and holds the books in memory", async () => {
    const storage = createMemoryStorage();
    storage.fail("refused");
    const library = createLibrary({ storage, locks: createMemoryLocks() });
    await library.read();
    expect(library.answered()).toBe(true);
    expect(library.notices()).toEqual(["refused"]);
    const session = await hold(library, book("unkept"));
    write(session, "words");
    await session.close();
    await library.read();
    expect(titles(library)).toEqual(["unkept"]);
    expect(((await library.load(session.id)) as Book).pages[0].items).toHaveLength(1);
    expect((await hold(library, session.id)).store.book()!.pages[0].items).toHaveLength(1);
  });

  it("says that there is no room at the first write that fails, and again only after one went through", async () => {
    const { storage, tab } = await browser(book("one"));
    const library = await tab();
    const session = await hold(library, library.books()[0].id);
    storage.fail("full");
    write(session, "a");
    await settle();
    expect(library.notices()).toEqual(["full"]);
    library.dismiss("full");
    write(session, "b");
    await settle();
    expect(library.notices()).toEqual([]);
    storage.fail(null);
    write(session, "c");
    await settle();
    expect(session.saver.state()).toBe("saved");
    storage.fail("full");
    write(session, "d");
    await settle();
    expect(library.notices()).toEqual(["full"]);
  });

  it("tries the books it could not write again once another goes through", async () => {
    const { storage, tab } = await browser(book("one"), book("two", 2));
    const library = await tab();
    const [two, one] = library.books().map((held) => held.id);
    const first = await hold(library, one);
    storage.fail("full");
    write(first, "waiting");
    await first.close();
    storage.fail(null);
    const second = await hold(library, two);
    write(second, "through");
    await settle();
    expect((await onPages(storage, one))[0]).toBe("waiting");
  });
});

describe("records that do not fit", () => {
  it("are left out of the shelf, counted, and told of, and left as they are", async () => {
    const { storage, tab } = await browser(book("good"), book("bad", 2));
    const broken = { ...recordOf(book("bad", 2)), model: "scroll" };
    storage.stores.books.set(broken.id, broken);
    const library = await tab();
    expect(titles(library)).toEqual(["good"]);
    expect(library.setAside()).toBe(1);
    expect(library.notices()).toEqual(["damaged"]);
    library.dismiss("damaged");
    await library.read();
    expect(library.notices()).toEqual([]);
    expect(storage.stores.books.get(broken.id)).toBe(broken);
  });

  it("take a book off the shelf whose pages do not fit, once it is taken", async () => {
    const { storage, tab } = await browser(book("good"), book("bad", 2));
    const page = { id: "bad-3", bookId: "bad-0", paper: null, items: [] };
    storage.stores.pages.set(page.id, page);
    const library = await tab();
    expect(await library.load("bad-0")).toBe("damaged");
    expect(titles(library)).toEqual(["good"]);
    expect(library.setAside()).toBe(1);
    expect(library.notices()).toEqual(["damaged"]);
    await library.read();
    expect(titles(library)).toEqual(["good"]);
    expect(storage.stores.pages.get(page.id)).toBe(page);
  });
});
