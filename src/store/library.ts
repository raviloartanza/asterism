/**
 * The visitor's books (PRD FR-05): those storage keeps, the last opened first, and those this
 * tab is changing. A tab changes a book only while it holds it by its lock, and reads it again
 * as it takes it, so that an old copy is never written over what another tab saved (FR-37).
 */
import { applyCommand, type Command } from "@/book/commands";
import { recordOf, type BookRecord } from "@/book/record";
import type { Book } from "@/book/types";
import type { Failure, Result, Storage } from "@/storage/storage";
import { createBookStore, type BookStore } from "./book-store";
import type { Locks, Release } from "./locks";
import { createSaver, type Saver } from "./saver";

/** What the visitor is to be told (DESIGN.md, Voice and Tone). */
export type Notice = "full" | "refused" | "damaged" | "elsewhere";

/** Why a book is not given: another tab has it, it is no longer kept, it does not fit, or it could not be read. */
export type Refusal = "elsewhere" | "gone" | "damaged" | "failed";

/** A book this tab holds, to be changed. */
export type Session = {
  id: string;
  store: BookStore;
  saver: Pick<Saver, "state" | "subscribe">;
  /** Its cover swings: it is now the last opened. */
  opened(): void;
  /** The page it lies open at. */
  see(page: number): void;
  /** What writing would change if it ended now: saved, though the book itself has not changed. */
  sketch(command: Command | null): void;
  /** Writes what is left, and gives the book up once all of it is written. */
  close(): Promise<void>;
};

export type Library = ReturnType<typeof createLibrary>;

const lockOf = (id: string) => `asterism.book.${id}`;

/** What the shelf shows of its books: the list is new only where this is. */
const shown = (books: readonly BookRecord[]) =>
  JSON.stringify(books.map(({ id, title, model, openedAt }) => [id, title, model, openedAt]));

/** Pages that read as those of `like` are given as `like` has them: what is painted of them holds. */
function asPainted(book: Book, like: Book | null | undefined): Book {
  if (!like) return book;
  const were = new Map(like.pages.map((page) => [page.id, page]));
  return {
    ...book,
    pages: book.pages.map((page) => {
      const was = were.get(page.id);
      return was && JSON.stringify(was) === JSON.stringify(page) ? was : page;
    }),
  };
}

export function createLibrary({ storage, locks, now = Date.now }: { storage: Storage; locks: Locks; now?: () => number }) {
  let shelf: readonly BookRecord[] = [];
  let notices: readonly Notice[] = [];
  let answered = false;
  /** The database would not be read: what is made now lasts as long as the tab. */
  let unkept = false;
  /** Records that do not fit, and books whose pages did not. */
  let unread = 0;
  const damaged = new Set<string>();
  let told = 0;
  /** What writes are failing for, until one goes through: said once each time. */
  const failing = new Set<Failure>();
  let asked = false;
  const held = new Map<string, { session: Session; saver: Saver; release: Release; closed: boolean }>();
  const listeners = new Set<() => void>();
  const tell = () => listeners.forEach((listener) => listener());

  const raise = (notice: Notice) => {
    if (notices.includes(notice)) return;
    notices = [...notices, notice];
    tell();
  };

  const dismiss = (notice: Notice) => {
    if (!notices.includes(notice)) return;
    notices = notices.filter((other) => other !== notice);
    tell();
  };

  const list = (books: readonly BookRecord[]) => {
    const next = books.toSorted((a, b) => b.openedAt - a.openedAt);
    if (shown(next) === shown(shelf)) return;
    shelf = next;
    tell();
  };
  const put = (record: BookRecord) => list([record, ...shelf.filter((book) => book.id !== record.id)]);
  const drop = (id: string) => list(shelf.filter((book) => book.id !== id));

  const setAside = () => unread + damaged.size;
  const count = () => {
    if (setAside() > told) raise("damaged");
    told = setAside();
    tell();
  };

  const keep = () => {
    if (asked) return;
    asked = true;
    storage.keep();
  };

  const failed = (failure: Failure) => {
    if (failing.has(failure)) return;
    failing.add(failure);
    if (failure !== "damaged") raise(failure);
  };

  /** A closed book is given up once nothing of it is left to write. */
  const letGo = (id: string) => {
    const mine = held.get(id);
    if (!mine?.closed || mine.saver.pending()) return;
    held.delete(id);
    mine.release();
  };

  const ended = (id: string, failure: Failure | null) => {
    if (failure) return failed(failure);
    failing.clear();
    // What another book could not write goes again now that there is room.
    held.forEach((other, key) => key !== id && other.saver.failing() && void other.saver.flush());
    letGo(id);
  };

  function take(book: Book, stored: Book | null, release: Release) {
    const id = book.id;
    const store = createBookStore();
    store.open(book);
    const saver = createSaver({ storage, book, stored, ended: (failure) => ended(id, failure) });
    let seen: number | null = null;
    let sketched: Command | null = null;
    let before = book;

    /** The book as it is to be kept. */
    const compose = () => {
      let next = store.book()!;
      if (sketched) next = applyCommand(next, sketched).book;
      if (seen !== null && seen !== next.lastPage) next = { ...next, lastPage: seen };
      saver.change(next);
    };

    store.subscribe(() => {
      const next = store.book()!;
      if (next.title !== before.title || next.pages !== before.pages) keep();
      before = next;
      // The book holds it now, or has moved on from it.
      sketched = null;
      compose();
      put(recordOf(next));
    });

    const mine = {
      release,
      saver,
      closed: false,
      session: {
        id,
        store,
        saver,
        opened: () => store.open({ ...store.book()!, openedAt: now() }),
        see(page: number) {
          seen = page;
          compose();
        },
        sketch(command: Command | null) {
          sketched = command;
          if (command) keep();
          compose();
        },
        async close() {
          mine.closed = true;
          sketched = null;
          compose();
          await saver.flush();
          letGo(id);
        },
      } satisfies Session,
    };
    held.set(id, mine);
    put(recordOf(book));
    if (!stored) {
      if (book.title) keep();
      void saver.flush();
    }
    return mine.session;
  }

  /** What a read that gave no book comes to. */
  const refusal = (id: string, result: Result<Book | null>): Refusal => {
    if (result.ok) {
      drop(id);
      return "gone";
    }
    if (result.failure !== "damaged") {
      failed(result.failure);
      return "failed";
    }
    damaged.add(id);
    drop(id);
    count();
    return "damaged";
  };

  return {
    /** The same list until what it shows changes. */
    books: () => shelf,
    notices: () => notices,
    setAside,
    /** Whether the database has said what it holds, or that it will not. */
    answered: () => answered,
    /** Whether it said what it holds: one that will not be read says nothing about that. */
    knows: () => answered && !unkept,
    dismiss,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },

    /** Reads the list of books, from their records alone. */
    async read() {
      const result = await storage.listBooks();
      answered = true;
      unkept = !result.ok;
      if (!result.ok) {
        failed(result.failure);
        return tell();
      }
      unread = result.value.setAside;
      // What this tab holds is newer than what is stored.
      const mine = new Map([...held].map(([id, { session }]) => [id, recordOf(session.store.book()!)]));
      const books = result.value.books.filter((book) => !damaged.has(book.id)).map((book) => mine.get(book.id) ?? book);
      mine.forEach((record, id) => books.some((book) => book.id === id) || books.push(record));
      list(books);
      count();
    },

    /** A book with its pages, to be shown; it is not held. */
    async load(id: string): Promise<Book | Refusal> {
      const mine = held.get(id);
      if (mine) return mine.session.store.book()!;
      const result = await storage.loadBook(id);
      if (!result.ok || !result.value) return refusal(id, result);
      // Another tab may have changed it since the list was read.
      put(recordOf(result.value));
      return result.value;
    },

    /**
     * Takes a book to be changed: a new one as it is, or one of the shelf's by its id, read
     * again now that no other tab can change it. `like` is the copy painted meanwhile.
     */
    async hold(target: Book | string, like?: Book | null): Promise<Session | Refusal> {
      const id = typeof target === "string" ? target : target.id;
      const already = held.get(id);
      if (already) {
        already.closed = false;
        const { store } = already.session;
        // Undo and redo cover what is changed from here on (PRD FR-20).
        store.open({ ...store.book()! });
        return already.session;
      }
      const release = await locks.take(lockOf(id));
      if (!release) {
        raise("elsewhere");
        return "elsewhere";
      }
      dismiss("elsewhere");
      if (typeof target !== "string") return take(target, null, release);
      const result = await storage.loadBook(id);
      if (!result.ok || !result.value) {
        release();
        return refusal(id, result);
      }
      const book = asPainted(result.value, like);
      return take(book, book, release);
    },

    async remove(id: string): Promise<"removed" | "elsewhere" | "failed"> {
      const mine = held.get(id);
      const release = mine?.release ?? (await locks.take(lockOf(id)));
      if (!release) {
        raise("elsewhere");
        return "elsewhere";
      }
      // Nothing of it is to be written after it is gone.
      mine?.saver.stop();
      const result = await storage.removeBook(id);
      if (!result.ok && !(unkept && result.failure === "refused")) {
        failed(result.failure);
        mine?.saver.resume();
        if (!mine) release();
        return "failed";
      }
      held.delete(id);
      release();
      drop(id);
      return "removed";
    },

    /** Writes at once what is not yet written: the page is being hidden. */
    flush() {
      held.forEach(({ saver }) => void saver.flush());
    },
  };
}
