import { describe, expect, it, vi } from "vitest";
import { newBook, newTextBox } from "@/book/new";
import { createBookStore } from "./book-store";

const make = () => {
  let next = 0;
  return newBook({ title: "", now: 1, makeId: () => `id${next++}` });
};

const writeOn = (pageId: string, id = "a") => ({
  type: "add-item" as const,
  pageId,
  item: newTextBox({ id, x: 500, y: 100, width: 400, text: "hi", lines: ["hi"] }),
});

describe("the open book", () => {
  it("is nothing until a book is opened, and nothing after it is closed", () => {
    const store = createBookStore();
    expect(store.book()).toBeNull();
    store.open(make());
    expect(store.book()?.pages).toHaveLength(12);
    store.close();
    expect(store.book()).toBeNull();
  });

  it("applies commands and tells whoever listens", () => {
    const store = createBookStore();
    store.open(make());
    const listener = vi.fn();
    const stop = store.subscribe(listener);
    const pageId = store.book()!.pages[0].id;

    expect(store.apply(writeOn(pageId))).toBe(true);
    expect(store.book()!.pages[0].items).toHaveLength(1);
    expect(listener).toHaveBeenCalledTimes(1);

    expect(store.apply(writeOn("nope"))).toBe(false);
    expect(listener).toHaveBeenCalledTimes(1);

    stop();
    store.apply(writeOn(pageId, "b"));
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("takes changes back and does them again (FR-20)", () => {
    const store = createBookStore();
    store.open(make());
    store.apply(writeOn(store.book()!.pages[0].id));
    store.undo();
    expect(store.book()!.pages[0].items).toHaveLength(0);
    store.redo();
    expect(store.book()!.pages[0].items).toHaveLength(1);
  });

  it("says whether there is anything to take back or do again, and what it did", () => {
    const store = createBookStore();
    expect([store.canUndo(), store.canRedo(), store.undo(), store.redo()]).toEqual([false, false, null, null]);
    store.open(make());
    const pageId = store.book()!.pages[0].id;
    store.apply(writeOn(pageId));
    expect([store.canUndo(), store.canRedo()]).toEqual([true, false]);
    expect(store.undo()).toEqual({ type: "remove-item", pageId, itemId: expect.any(String) });
    expect([store.canUndo(), store.canRedo()]).toEqual([false, true]);
    expect(store.redo()).toMatchObject({ type: "add-item", pageId });
  });

  it("takes all the steps of one hold back together (FR-20)", () => {
    const store = createBookStore();
    store.open(make());
    const pageId = store.book()!.pages[0].id;
    store.apply(writeOn(pageId));
    const tilted = (tilt: number) => ({
      type: "change-item" as const,
      pageId,
      item: { ...(writeOn(pageId).item as ReturnType<typeof newTextBox>), tilt },
    });
    const tilt = () => store.book()!.pages[0].items[0].tilt;
    const hold = {};
    store.apply(tilted(1), hold);
    store.apply(tilted(2), hold);
    store.apply(tilted(3), hold);
    store.undo();
    expect(tilt()).toBe(0);
    store.redo();
    expect(tilt()).toBe(3);
    // A hold that was broken into, and another hold, are steps of their own.
    store.apply(tilted(4), hold);
    store.apply(tilted(5));
    store.apply(tilted(6), hold);
    store.apply(tilted(7), {});
    for (const before of [6, 5, 4, 3]) {
      store.undo();
      expect(tilt()).toBe(before);
    }
  });

  it("forgets the history when a book is closed", () => {
    const store = createBookStore();
    const book = make();
    store.open(book);
    store.apply(writeOn(book.pages[0].id));
    const changed = store.book()!;
    store.close();
    store.open(changed);
    store.undo();
    expect(store.book()!.pages[0].items).toHaveLength(1);
  });

  it("does nothing without a book", () => {
    const store = createBookStore();
    expect(store.apply(writeOn("x"))).toBe(false);
    store.undo();
    store.redo();
    expect(store.book()).toBeNull();
  });
});
