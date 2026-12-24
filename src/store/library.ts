/**
 * The visitor's books (PRD FR-05): held in memory until storage comes, so a reload loses
 * them. The last opened is first.
 */
import type { Book } from "@/book/types";

export type Library = ReturnType<typeof createLibrary>;

export function createLibrary() {
  let books: readonly Book[] = [];
  const listeners = new Set<() => void>();

  return {
    /** The same list until a book is put. */
    books: () => books,
    /** Keeps a book, in place of the one of its id where there is one. */
    put(book: Book) {
      books = [book, ...books.filter((held) => held.id !== book.id)].sort((a, b) => b.openedAt - a.openedAt);
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
