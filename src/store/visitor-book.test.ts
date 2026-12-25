import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { newBook, newTextBox } from "@/book/new";
import { recordOf } from "@/book/record";
import type { Book } from "@/book/types";
import { createMemoryStorage } from "@/storage/memory";
import { createMemoryLocks } from "./memory-locks";
import { createVisitorBook, type Session, type VisitorBook } from "./visitor-book";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

/** A book that was kept before this visit. */
function stored(title: string): Book {
  let next = 0;
  return newBook({ title, now: 1, makeId: () => `${title}-${next++}` });
}

/** A browser: what it keeps, and the tabs that are open on it. */
async function browser(made?: Book) {
  const storage = createMemoryStorage();
  if (made) await storage.saveBook(recordOf(made), made.pages);
  storage.written.length = 0;
  const locks = createMemoryLocks();
  let time = 100;
  let id = 0;
  const tab = async () => {
    const visitor = createVisitorBook({ storage, locks, now: () => time++, makeId: () => `made-${id++}` });
    await visitor.read();
    return visitor;
  };
  return { storage, tab };
}

async function hold(visitor: VisitorBook) {
  const session = await visitor.hold();
  if (typeof session === "string") throw new Error(`refused: ${session}`);
  return session;
}

function write(session: Session, value: string, page = 0) {
  const id = session.store.book()!.pages[page].id;
  const item = newTextBox({ id: `text-${value}`, x: 540, y: 120, width: 600, text: value, lines: [value] });
  expect(session.store.apply({ type: "add-item", pageId: id, item })).toBe(true);
}

/** What the database holds on the pages of the visitor's book, by page. */
async function onPages(storage: ReturnType<typeof createMemoryStorage>) {
  const loaded = await storage.loadBook();
  return loaded.ok ? loaded.value!.pages.map((page) => page.items.map((item) => item.text).join()) : [];
}

const settle = () => vi.advanceTimersByTimeAsync(1100);

describe("the visitor's book before it is opened", () => {
  it("is what storage holds, read without taking it", async () => {
    const { storage, tab } = await browser(stored("Diary"));
    const visitor = await tab();
    expect(visitor.book()!.title).toBe("Diary");
    expect(storage.written).toEqual([]);
  });

  it("is none where nothing was kept, and reading makes none", async () => {
    const { storage, tab } = await browser();
    const visitor = await tab();
    expect(visitor.book()).toBeNull();
    expect(storage.stores.books.size).toBe(0);
  });

  it("is told of as it changes", async () => {
    const { tab } = await browser();
    const visitor = await tab();
    const told = vi.fn();
    visitor.subscribe(told);
    await visitor.rename("Days");
    expect(told).toHaveBeenCalled();
    expect(visitor.book()!.title).toBe("Days");
  });
});

describe("opening it", () => {
  it("makes the first book, twelve blank pages, and keeps it", async () => {
    const { storage, tab } = await browser();
    const session = await hold(await tab());
    await settle();
    const loaded = await storage.loadBook();
    expect(loaded.ok && loaded.value).toEqual(session.store.book());
    expect(session.store.book()!.pages).toHaveLength(12);
    // Nothing of the visitor's is in it yet.
    expect(storage.kept()).toBe(0);
  });

  it("gives the same book again, with nothing to undo from before it was closed", async () => {
    const { tab } = await browser();
    const visitor = await tab();
    const first = await hold(visitor);
    write(first, "a");
    await first.close();
    const again = await hold(visitor);
    again.store.undo();
    expect(again.store.book()!.pages[0].items).toHaveLength(1);
  });

  it("asks for the lock once, however many ask for the book at the same time", async () => {
    const { tab } = await browser();
    const visitor = await tab();
    const [one, two] = await Promise.all([visitor.hold(), visitor.hold()]);
    expect(one).toBe(two);
    expect(typeof one).toBe("object");
    expect(visitor.notices()).toEqual([]);
  });

  it("writes it as it changes, with the page it was left at and the most pages ever filled", async () => {
    const { storage, tab } = await browser(stored("one"));
    const session = await hold(await tab());
    session.opened();
    write(session, "a", 0);
    write(session, "b", 1);
    session.see(4);
    await settle();
    expect(await onPages(storage)).toEqual(["a", "b", ...Array(10).fill("")]);
    expect(storage.stores.books.get("one-0")).toMatchObject({ lastPage: 4, mostFilledPages: 2, openedAt: 100 });
  });

  it("writes what is being typed, before writing ends", async () => {
    const { storage, tab } = await browser(stored("one"));
    const session = await hold(await tab());
    const pageId = session.store.book()!.pages[0].id;
    const item = newTextBox({ id: "draft", x: 540, y: 120, width: 600, text: "half a", lines: ["half a"] });
    session.sketch({ type: "add-item", pageId, item });
    await settle();
    expect((await onPages(storage))[0]).toBe("half a");
    // It is not yet a change of the book's: nothing of it is there to undo.
    expect(session.store.book()!.pages[0].items).toEqual([]);
    // Given up without a word: the page is as it was.
    session.sketch(null);
    await settle();
    expect((await onPages(storage))[0]).toBe("");
  });

  it("asks the browser to keep what is kept after the first real change, and never before", async () => {
    const { storage, tab } = await browser(stored("one"));
    const session = await hold(await tab());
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
});

describe("its title", () => {
  it("is written on a book that is closed, tidied, and the book is made for it where there is none", async () => {
    const { storage, tab } = await browser();
    const visitor = await tab();
    await visitor.rename("  Summer   by the sea ");
    await visitor.settle();
    await settle();
    expect(visitor.book()!.title).toBe("Summer by the sea");
    expect([...storage.stores.books.values()]).toMatchObject([{ title: "Summer by the sea" }]);
    expect(storage.kept()).toBe(1);
  });

  it("is given up once written, so that another tab may have the book", async () => {
    const { tab } = await browser(stored("one"));
    const [first, second] = [await tab(), await tab()];
    await first.rename("two");
    expect(await second.hold()).toBe("elsewhere");
    await first.settle();
    expect((await hold(second)).store.book()!.title).toBe("two");
  });

  it("keeps every letter of one typed faster than the book is read", async () => {
    const { tab } = await browser(stored("one"));
    const visitor = await tab();
    const typed = ["S", "Su", "Sun"].map((title) => visitor.rename(title));
    await Promise.all([...typed, visitor.settle()]);
    await settle();
    expect(visitor.book()!.title).toBe("Sun");
    expect(visitor.notices()).toEqual([]);
  });

  it("leaves the book held where it is opened before the title has been given up", async () => {
    const { tab } = await browser(stored("Diary"));
    const [first, second] = [await tab(), await tab()];
    await first.rename("Days");
    await settle();
    // The field is left by the very press that opens the book.
    const leaving = first.settle();
    await hold(first);
    await leaving;
    await settle();
    expect(await second.hold()).toBe("elsewhere");
  });

  it("is renamed in the open book by a command, which can be undone", async () => {
    const { tab } = await browser(stored("one"));
    const visitor = await tab();
    const session = await hold(visitor);
    await visitor.rename("two");
    expect(session.store.book()!.title).toBe("two");
    session.store.undo();
    expect(session.store.book()!.title).toBe("one");
  });
});

describe("two tabs", () => {
  it("do not both hold the book, and the second says so", async () => {
    const { tab } = await browser(stored("one"));
    const [first, second] = [await tab(), await tab()];
    const session = await hold(first);
    expect(await second.hold()).toBe("elsewhere");
    expect(second.notices()).toEqual(["elsewhere"]);
    second.dismiss("elsewhere");
    expect(second.notices()).toEqual([]);
    await session.close();
    await hold(second);
  });

  it("never write an old copy over what the other saved", async () => {
    const { storage, tab } = await browser(stored("one"));
    const [first, second] = [await tab(), await tab()];
    const theirs = await hold(second);
    write(theirs, "theirs", 0);
    await theirs.close();
    const mine = await hold(first);
    // On the very page the other wrote on: an old copy of it would lose what is there.
    write(mine, "mine", 0);
    await mine.close();
    expect((await onPages(storage))[0]).toBe("theirs,mine");
  });

  it("take in what the other did when the closed book is read again", async () => {
    const { tab } = await browser(stored("one"));
    const [first, second] = [await tab(), await tab()];
    await second.rename("two");
    await second.settle();
    expect(first.book()!.title).toBe("one");
    await first.read();
    expect(first.book()!.title).toBe("two");
  });

  it("leave the book with the tab whose changes are not yet written, until they are", async () => {
    const { storage, tab } = await browser(stored("one"));
    const [first, second] = [await tab(), await tab()];
    const session = await hold(first);
    storage.fail("full");
    write(session, "kept", 0);
    await session.close();
    expect(await second.hold()).toBe("elsewhere");
    // Read again, it is still as this tab has it, not as storage does.
    await first.read();
    expect(first.book()!.pages[0].items).toHaveLength(1);
    // Opened again in its own tab, it is as it was left there.
    const again = await hold(first);
    expect(again.store.book()!.pages[0].items).toHaveLength(1);
    await again.close();
    storage.fail(null);
    first.flush();
    await settle();
    expect((await onPages(storage))[0]).toBe("kept");
    expect((await hold(second)).store.book()!.pages[0].items).toHaveLength(1);
  });
});

describe("when the browser will not keep", () => {
  it("says so at once, and holds a book in memory for as long as the tab", async () => {
    const { storage, tab } = await browser();
    storage.fail("refused");
    const visitor = await tab();
    expect(visitor.notices()).toEqual(["refused"]);
    const session = await hold(visitor);
    write(session, "words");
    await session.close();
    await visitor.read();
    expect(visitor.book()!.pages[0].items).toHaveLength(1);
    expect((await hold(visitor)).store.book()!.pages[0].items).toHaveLength(1);
  });

  it("never writes a blank book over one it could not read", async () => {
    const { storage, tab } = await browser(stored("one"));
    storage.fail("refused");
    const visitor = await tab();
    const session = await hold(visitor);
    // The browser answers again: the book made meanwhile is not the visitor's kept one.
    storage.fail(null);
    write(session, "words");
    await session.close();
    await settle();
    expect(storage.written).toEqual([]);
    expect([...storage.stores.books.keys()]).toEqual(["one-0"]);
  });

  it("says that there is no room at the first write that fails, and again only after one went through", async () => {
    const { storage, tab } = await browser(stored("one"));
    const visitor = await tab();
    const session = await hold(visitor);
    storage.fail("full");
    write(session, "a");
    await settle();
    expect(visitor.notices()).toEqual(["full"]);
    visitor.dismiss("full");
    write(session, "b");
    await settle();
    expect(visitor.notices()).toEqual([]);
    storage.fail(null);
    write(session, "c");
    await settle();
    expect(session.saver.state()).toBe("saved");
    storage.fail("full");
    write(session, "d");
    await settle();
    expect(visitor.notices()).toEqual(["full"]);
  });
});

describe("a book that cannot be read", () => {
  async function spoiled() {
    const made = await browser(stored("one"));
    made.storage.stores.books.set("one-0", { id: "one-0", title: 7 });
    return made;
  }

  it("is said, is not opened, and is left as it is", async () => {
    const { storage, tab } = await spoiled();
    const visitor = await tab();
    expect(visitor.notices()).toEqual(["damaged"]);
    expect(visitor.damaged()).toBe(true);
    expect(await visitor.hold()).toBe("damaged");
    await visitor.rename("two");
    await settle();
    expect(storage.written).toEqual([]);
  });

  it("is said again when the visitor tries to open it again", async () => {
    const { tab } = await spoiled();
    const visitor = await tab();
    visitor.dismiss("damaged");
    expect(await visitor.hold()).toBe("damaged");
    expect(visitor.notices()).toEqual(["damaged"]);
  });

  it("gives way to a new one when the visitor asks, and stays in storage beside it", async () => {
    const { storage, tab } = await spoiled();
    const visitor = await tab();
    await visitor.startNew();
    expect(visitor.notices()).toEqual([]);
    expect(visitor.damaged()).toBe(false);
    expect(visitor.book()!.title).toBe("");
    expect(storage.stores.books.get("one-0")).toEqual({ id: "one-0", title: 7 });
    expect((await hold(visitor)).store.book()!.id).toBe(visitor.book()!.id);
  });

  it("does not start a second new one where another tab has started one", async () => {
    const { storage, tab } = await spoiled();
    const [first, second] = [await tab(), await tab()];
    await first.startNew();
    await second.startNew();
    expect(second.book()!.id).toBe(first.book()!.id);
    expect(storage.stores.books.size).toBe(2);
  });
});
