import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyCommand, type Command } from "@/book/commands";
import { newBook, newTextBox } from "@/book/new";
import { recordOf } from "@/book/record";
import type { Book } from "@/book/types";
import { createMemoryStorage } from "@/storage/memory";
import { createSaver } from "./saver";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function fresh(): Book {
  let next = 0;
  return newBook({ model: "linen", title: "Diary", now: 5, makeId: () => `id${next++}` });
}

const text = (value: string) => newTextBox({ id: "t", x: 540, y: 120, width: 600, text: value, lines: [value] });
const with_ = (book: Book, command: Command) => applyCommand(book, command).book;
/** The book with `value` in the one text box of page `page`. */
function written(book: Book, value: string, page = 0) {
  const { id, items } = book.pages[page];
  return with_(book, { type: items.length ? "change-item" : "add-item", pageId: id, item: text(value) });
}

/** A saver for a book that is stored already. */
async function saving(book = fresh()) {
  const storage = createMemoryStorage();
  await storage.saveBook(recordOf(book), book.pages);
  storage.written.length = 0;
  const saver = createSaver({ storage, book, stored: book });
  return { storage, saver, book };
}

const textIn = async (storage: ReturnType<typeof createMemoryStorage>, book: Book, page = 0) =>
  (storage.stores.pages.get(book.pages[page].id) as Book["pages"][number]).items.map((item) => item.text);

describe("saving a book by itself", () => {
  it("writes the one page that changed, 400 ms after the last change", async () => {
    const { storage, saver, book } = await saving();
    saver.change(written(book, "a", 2));
    await vi.advanceTimersByTimeAsync(300);
    saver.change(written(book, "ab", 2));
    await vi.advanceTimersByTimeAsync(399);
    expect(storage.written).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    // The page holds something for the first time, so the record counts it: one write.
    expect(storage.written).toEqual([[`book ${book.id}`, `page ${book.pages[2].id}`]]);
    expect(await textIn(storage, book, 2)).toEqual(["ab"]);
  });

  it("writes a page alone where the record says the same", async () => {
    const { storage, saver, book } = await saving();
    const first = written(book, "a");
    saver.change(first);
    await vi.advanceTimersByTimeAsync(400);
    storage.written.length = 0;
    saver.change(written(first, "ab"));
    await vi.advanceTimersByTimeAsync(400);
    expect(storage.written).toEqual([[`page ${book.pages[0].id}`]]);
  });

  it("writes at the latest a second after the first change not yet written", async () => {
    const { storage, saver, book } = await saving();
    let now = book;
    for (let at = 0; at < 1000; at += 250) {
      now = written(now, "x".repeat(at / 250 + 1));
      saver.change(now);
      await vi.advanceTimersByTimeAsync(249);
      expect(storage.written).toEqual([]);
      await vi.advanceTimersByTimeAsync(1);
    }
    expect(await textIn(storage, book)).toEqual(["xxxx"]);
  });

  it("writes at once when told to, and says whether all is written", async () => {
    const { storage, saver, book } = await saving();
    saver.change(written(book, "a"));
    await expect(saver.flush()).resolves.toBe(true);
    expect(await textIn(storage, book)).toEqual(["a"]);
    expect(saver.pending()).toBe(false);
  });

  it("asks for the write at once, not after a pause, so that it leaves with a page that is hidden", async () => {
    const { storage, saver, book } = await saving();
    saver.change(written(book, "a"));
    void saver.flush();
    expect(storage.written).toHaveLength(1);
  });

  it("says saved only once the write is complete", async () => {
    const { storage, saver, book } = await saving();
    let land = () => {};
    const gate = new Promise<void>((resolve) => (land = resolve));
    const write = storage.saveBook;
    vi.spyOn(storage, "saveBook").mockImplementation(async (...args) => {
      await gate;
      return write(...args);
    });
    const told: string[] = [];
    saver.subscribe(() => told.push(saver.state()));
    expect(saver.state()).toBe("saved");
    saver.change(written(book, "a"));
    expect(saver.state()).toBe("saving");
    await vi.advanceTimersByTimeAsync(5000);
    expect(saver.state()).toBe("saving");
    land();
    await vi.advanceTimersByTimeAsync(0);
    expect(saver.state()).toBe("saved");
    expect(told.at(-1)).toBe("saved");
  });

  it("keeps a change that could not be written, and writes it with the next one", async () => {
    const { storage, saver, book } = await saving();
    storage.fail("full");
    const first = written(book, "a", 0);
    saver.change(first);
    await vi.advanceTimersByTimeAsync(400);
    expect(saver.state()).toBe("failed");
    expect(saver.pending()).toBe(true);
    // No trying over and over by itself.
    await vi.advanceTimersByTimeAsync(60_000);
    storage.fail(null);
    expect(storage.written).toEqual([]);
    saver.change(written(first, "b", 1));
    // Not yet saved: what failed is still only in memory.
    expect(saver.state()).toBe("failed");
    await vi.advanceTimersByTimeAsync(400);
    expect(await textIn(storage, book, 0)).toEqual(["a"]);
    expect(await textIn(storage, book, 1)).toEqual(["b"]);
    expect(saver.state()).toBe("saved");
  });

  it("tells whoever asked how each write ended", async () => {
    const storage = createMemoryStorage();
    storage.fail("full");
    const ended = vi.fn();
    const saver = createSaver({ storage, book: fresh(), stored: null, ended });
    await saver.flush();
    expect(ended).toHaveBeenLastCalledWith("full");
    storage.fail(null);
    await saver.flush();
    expect(ended).toHaveBeenLastCalledWith(null);
  });

  it("writes a new book whole, record and pages in one", async () => {
    const storage = createMemoryStorage();
    const book = fresh();
    const saver = createSaver({ storage, book, stored: null });
    expect(saver.state()).toBe("saving");
    await saver.flush();
    expect(storage.written).toEqual([[`book ${book.id}`, ...book.pages.map((page) => `page ${page.id}`)]]);
  });

  it("keeps the page last seen without saying that it is saving", async () => {
    const { storage, saver, book } = await saving();
    saver.change({ ...book, lastPage: 4 });
    expect(saver.state()).toBe("saved");
    await vi.advanceTimersByTimeAsync(400);
    expect(storage.written).toEqual([[`book ${book.id}`]]);
    expect(storage.stores.books.get(book.id)).toMatchObject({ lastPage: 4 });
  });

  it("writes nothing for a book that reads the same", async () => {
    const { storage, saver, book } = await saving();
    saver.change({ ...book });
    await vi.advanceTimersByTimeAsync(5000);
    expect(storage.written).toEqual([]);
  });

  it("writes no more once it is stopped", async () => {
    const { storage, saver, book } = await saving();
    saver.change(written(book, "a"));
    saver.stop();
    await vi.advanceTimersByTimeAsync(5000);
    expect(storage.written).toEqual([]);
  });
});
