import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { newBook, newTextBox } from "@/book/new";
import { newPhoto } from "@/book/photo";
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
  return loaded.ok ? loaded.value!.pages.map((page) => page.items.map((item) => (item.kind === "text" ? item.text : item.kind)).join()) : [];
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
    expect(storage.stores.books.get("one-0")).toMatchObject({ lastPage: 4, openedAt: 100 });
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
  it("has the second say so from the start, and take the book back by itself when it is free", async () => {
    const { tab } = await browser(stored("one"));
    const first = await tab();
    const session = await hold(first);
    const second = await tab();
    expect(second.elsewhere()).toBe(true);
    await first.rename("two");
    await session.close();
    await settle();
    expect(second.elsewhere()).toBe(false);
    expect(second.book()!.title).toBe("two");
  });

  it("does not say it of the tab that holds the book", async () => {
    const { tab } = await browser(stored("one"));
    const visitor = await tab();
    const holding = visitor.hold();
    await visitor.read();
    await holding;
    await visitor.read();
    expect(visitor.elsewhere()).toBe(false);
  });

  it("do not both hold the book, and the second says so", async () => {
    const { tab } = await browser(stored("one"));
    const [first, second] = [await tab(), await tab()];
    const session = await hold(first);
    expect(await second.hold()).toBe("elsewhere");
    expect(second.elsewhere()).toBe(true);
    await session.close();
    await hold(second);
    expect(second.elsewhere()).toBe(false);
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

describe("starting a new book", () => {
  const titled = () => stored("Summer in Bandung");

  it("puts a blank book, named nowhere else, in the place of the visitor's", async () => {
    const { storage, tab } = await browser(titled());
    const visitor = await tab();
    const told = vi.fn();
    visitor.subscribe(told);
    await expect(visitor.replace()).resolves.toBe(true);
    const book = visitor.book()!;
    expect(book).toMatchObject({ title: "" });
    expect(book.constellation).toBeUndefined();
    expect(book.pages.every((page) => !page.items.length)).toBe(true);
    expect(told).toHaveBeenCalled();
    expect([...storage.stores.books.keys()]).toEqual([book.id]);
    expect(storage.stores.pages.size).toBe(12);
  });

  it("gives the book up, so that another tab can open the new one, and shows it there on return", async () => {
    const { tab } = await browser(titled());
    const [first, second] = [await tab(), await tab()];
    await first.replace();
    // The second tab comes back into view.
    await second.read();
    expect(second.book()!.id).toBe(first.book()!.id);
    expect((await hold(second)).store.book()!.title).toBe("");
  });

  it("is not done to a book that is open in another tab, and the tab says so", async () => {
    const { storage, tab } = await browser(titled());
    const [first, second] = [await tab(), await tab()];
    await hold(first);
    await settle();
    storage.written.length = 0;
    await expect(second.replace()).resolves.toBe(false);
    expect(second.elsewhere()).toBe(true);
    expect(second.book()!.title).toBe("Summer in Bandung");
    expect(storage.written).toEqual([]);
  });

  it.each(["full", "refused"] as const)("leaves all as it was where the browser is %s, and says so every time", async (how) => {
    const { storage, tab } = await browser(titled());
    const visitor = await tab();
    const before = visitor.book()!.id;
    storage.fail(how);
    await expect(visitor.replace()).resolves.toBe(false);
    expect(visitor.notices()).toEqual([how]);
    visitor.dismiss(how);
    await expect(visitor.replace()).resolves.toBe(false);
    expect(visitor.notices()).toEqual([how]);
    expect(visitor.book()!.id).toBe(before);
    storage.fail(null);
    expect([...storage.stores.books.keys()]).toEqual([before]);
    // The lock was given up with it.
    expect((await hold(await tab())).store.book()!.id).toBe(before);
  });

  it("leaves nothing of the old book, though a title was still on its way", async () => {
    const { storage, tab } = await browser(titled());
    const visitor = await tab();
    let land = () => {};
    const gate = new Promise<void>((resolve) => (land = resolve));
    const save = storage.saveBook;
    vi.spyOn(storage, "saveBook").mockImplementationOnce(async (...args) => {
      await gate;
      return save(...args);
    });
    await visitor.rename("Bali");
    await visitor.rename("Bali again");
    const replaced = visitor.replace();
    // The field is left as the dialog opens: what that asks for is not to bring the old book back.
    const settled = visitor.settle();
    land();
    await expect(replaced).resolves.toBe(true);
    await settled;
    visitor.flush();
    await settle();
    expect([...storage.stores.books.keys()]).toEqual([visitor.book()!.id]);
    expect(storage.stores.pages.size).toBe(12);
  });

  it("goes on writing what had not been written where there was no room for a new one", async () => {
    const { storage, tab } = await browser(titled());
    const visitor = await tab();
    const session = await hold(visitor);
    storage.fail("full");
    write(session, "kept");
    await settle();
    await expect(visitor.replace()).resolves.toBe(false);
    storage.fail(null);
    write(session, "and more", 1);
    await settle();
    expect((await onPages(storage)).slice(0, 2)).toEqual(["kept", "and more"]);
  });

  it("is done in memory where the browser never let itself be read, and writes over nothing there", async () => {
    const { storage, tab } = await browser(titled());
    storage.fail("refused");
    const visitor = await tab();
    write(await hold(visitor), "words");
    // The browser answers again: a book is there that was never seen.
    storage.fail(null);
    const replacing = vi.spyOn(storage, "replaceBook");
    await expect(visitor.replace()).resolves.toBe(true);
    expect(replacing).not.toHaveBeenCalled();
    expect(visitor.book()!.pages.every((page) => !page.items.length)).toBe(true);
    expect([...storage.stores.books.keys()]).toEqual(["Summer in Bandung-0"]);
    expect((await hold(visitor)).store.book()!.id).toBe(visitor.book()!.id);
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
    expect(visitor.damaged()).toBe(true);
    // The view says it, not a notice that could be put away.
    expect(visitor.notices()).toEqual([]);
    expect(await visitor.hold()).toBe("damaged");
    await visitor.rename("two");
    await settle();
    expect(storage.written).toEqual([]);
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

describe("the last ink and typeface (docs/ARCHITECTURE.md, Data Model)", () => {
  it("are kept with the settings for the next visit", async () => {
    const { tab } = await browser();
    const first = await hold(await tab());
    expect(first.writing).toBeUndefined();
    first.keepWriting({ typeface: "lora" });
    await settle();
    await first.close();
    expect((await hold(await tab())).writing).toEqual({ typeface: "lora" });
  });

  it("keeps what the drawing tools are set to beside them", async () => {
    const { tab } = await browser();
    const first = await hold(await tab());
    expect(first.tools).toBeUndefined();
    first.keepTools({ tool: "marker" });
    await settle();
    await first.close();
    const second = await hold(await tab());
    expect(second.tools).toEqual({ tool: "marker" });
    expect(second.writing).toBeUndefined();
  });

  it("that cannot be kept are said, as a book that cannot", async () => {
    const { storage, tab } = await browser();
    const visitor = await tab();
    const session = await hold(visitor);
    await settle();
    storage.fail("full");
    session.keepWriting({ typeface: "lora" });
    await settle();
    expect(visitor.notices()).toEqual(["full"]);
  });
});

const picture = { blob: new Blob(["whole"]), small: new Blob(["small"]), width: 800, height: 600 };

/** Puts a kept photo on a page, as the catalogue does. */
async function place(session: Session, page = 0) {
  const kept = await session.photos.add(picture);
  if (!kept.ok) throw new Error(kept.failure);
  const item = newPhoto({ id: `item-${kept.value.id}`, photo: kept.value.id, natural: picture, x: 540, y: 720, mount: "border", seed: 1 });
  expect(session.store.apply({ type: "add-item", pageId: session.store.book()!.pages[page].id, item })).toBe(true);
  return item;
}

describe("the photos of the book (docs/ARCHITECTURE.md, Data Model)", () => {
  const ids = (storage: ReturnType<typeof createMemoryStorage>) => [...storage.stores.photos.keys()];
  const closed = async (session: Session) => {
    await session.close();
    await vi.runAllTimersAsync();
  };

  it("are kept for this book, the newest first, with those no page holds", async () => {
    const { tab } = await browser(stored("Tides"));
    const session = await hold(await tab());
    const first = await session.photos.add(picture);
    const second = await session.photos.add(picture);
    const listed = await session.photos.list();
    expect(listed.map((photo) => photo.id)).toEqual([second.ok && second.value.id, first.ok && first.value.id]);
    expect(listed[0]).toMatchObject({ bookId: "Tides-0", width: 800, height: 600 });
    expect(await session.photos.get(listed[0].id)).toMatchObject({ id: listed[0].id });
    expect(await session.photos.get("none")).toBeNull();
  });

  it("stay while the book is open, so that undo can bring one back, and go once it is closed and no page uses them", async () => {
    const { storage, tab } = await browser(stored("Tides"));
    const session = await hold(await tab());
    const stays = await place(session);
    const goes = await place(session, 1);
    const unused = await session.photos.add(picture);
    session.store.apply({ type: "remove-item", pageId: "Tides-2", itemId: goes.id });
    expect(ids(storage)).toHaveLength(3);
    await closed(session);
    expect(ids(storage)).toEqual([stays.photo]);
    expect(unused.ok).toBe(true);
  });

  it("that a tab which died left behind go at the next opening", async () => {
    const { storage, tab } = await browser(stored("Tides"));
    await storage.putPhoto({ ...picture, id: "left", bookId: "Tides-0", added: 1 });
    await storage.putPhoto({ ...picture, id: "not mine", bookId: "a damaged book", added: 1 });
    await hold(await tab());
    await vi.runAllTimersAsync();
    expect(ids(storage)).toEqual(["not mine"]);
  });

  it("are not deleted while what uses them is not yet written", async () => {
    const { storage, tab } = await browser(stored("Tides"));
    const session = await hold(await tab());
    const item = await place(session);
    await vi.runAllTimersAsync();
    storage.fail("full");
    session.store.apply({ type: "remove-item", pageId: "Tides-1", itemId: item.id });
    await closed(session);
    expect(ids(storage)).toEqual([item.photo]);
  });

  it("that could not be kept are said to the visitor, each time", async () => {
    const { storage, tab } = await browser(stored("Tides"));
    const visitor = await tab();
    const session = await hold(visitor);
    storage.fail("full");
    expect(await session.photos.add(picture)).toEqual({ ok: false, failure: "full" });
    expect(visitor.notices()).toEqual(["full"]);
    visitor.dismiss("full");
    await session.photos.add(picture);
    expect(visitor.notices()).toEqual(["full"]);
  });
});
