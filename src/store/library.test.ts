import { describe, expect, it, vi } from "vitest";
import { newBook } from "@/book/new";
import type { Book } from "@/book/types";
import { createLibrary } from "./library";

function book(title: string, openedAt: number): Book {
  let next = 0;
  return newBook({ model: "linen", title, now: openedAt, makeId: () => `${title}-${next++}` });
}

const titles = (books: readonly Book[]) => books.map((held) => held.title);

describe("the visitor's books", () => {
  it("has none at first", () => {
    expect(createLibrary().books()).toEqual([]);
  });

  it("lists the last opened first", () => {
    const library = createLibrary();
    library.put(book("old", 1));
    library.put(book("new", 3));
    library.put(book("middle", 2));
    expect(titles(library.books())).toEqual(["new", "middle", "old"]);
  });

  it("replaces a book it already holds, and moves it to where it now belongs", () => {
    const library = createLibrary();
    const first = book("first", 1);
    library.put(first);
    library.put(book("second", 2));
    library.put({ ...first, title: "first, again", openedAt: 3 });
    expect(titles(library.books())).toEqual(["first, again", "second"]);
  });

  it("tells who listens, and gives the same list while nothing changes", () => {
    const library = createLibrary();
    const told = vi.fn();
    const stop = library.subscribe(told);
    const before = library.books();
    expect(library.books()).toBe(before);
    library.put(book("one", 1));
    expect(told).toHaveBeenCalledTimes(1);
    expect(library.books()).not.toBe(before);
    stop();
    library.put(book("two", 2));
    expect(told).toHaveBeenCalledTimes(1);
  });
});
