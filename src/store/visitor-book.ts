/**
 * The visitor's book in this tab (docs/ARCHITECTURE.md, Data Model and Two tabs): the one the
 * settings name. A tab changes it only while it holds it by its lock, and reads it again as it
 * takes it, so that an old copy is never written over what another tab saved (PRD FR-37).
 */
import { applyCommand, type Command } from "@/book/commands";
import type { Constellation } from "@/book/constellation";
import { newBook } from "@/book/new";
import { usedCutouts, usedPhotos } from "@/book/photo";
import { recordOf } from "@/book/record";
import { cleanTitle } from "@/book/title";
import type { Book } from "@/book/types";
import { done, failed, type Failure, type Listed, type Result, type Storage, type StoredPhoto } from "@/storage/storage";
import { createBookStore, type BookStore } from "./book-store";
import type { Locks, Release } from "./locks";
import { createSaver, type Saver } from "./saver";

/** What the visitor is to be told (DESIGN.md, Voice and Tone). */
export type Notice = "full" | "refused";

/** Why the book is not given: another tab has it, or it could not be read. */
export type Refusal = "elsewhere" | "damaged" | "failed";

/** A picture written anew and ready to be kept. */
export type Picture = Pick<StoredPhoto, "blob" | "small" | "width" | "height">;

/** The photos added to the book: kept until it is closed and nothing uses them. */
export type Photos = {
  add(picture: Picture): Promise<Result<StoredPhoto>>;
  /** The newest first, those no page holds among them. */
  list(): Promise<Listed[]>;
  get(id: string): Promise<StoredPhoto | null>;
};

/** The book as this tab holds it, to be changed. */
export type Session = {
  photos: Photos;
  store: BookStore;
  saver: Pick<Saver, "state" | "subscribe">;
  /** The ink and the typeface last used, as an earlier visit kept them. */
  writing: unknown;
  keepWriting(writing: unknown): void;
  /** What the drawing tools were set to at an earlier visit. */
  tools: unknown;
  keepTools(tools: unknown): void;
  /** It is opened: now is the last time it was. */
  opened(): void;
  /** The page it lies open at. */
  see(page: number): void;
  /** What writing would change if it ended now: saved, though the book itself has not changed. */
  sketch(command: Command | null): void;
  /** Writes what is left, and gives the book up once all of it is written. */
  close(): Promise<void>;
};

export type VisitorBook = ReturnType<typeof createVisitorBook>;

const LOCK = "asterism.book";

export function createVisitorBook({
  storage,
  locks,
  now = Date.now,
  makeId = () => crypto.randomUUID(),
}: {
  storage: Storage;
  locks: Locks;
  now?: () => number;
  makeId?: () => string;
}) {
  /** The book as it was last read or given up. */
  let known: Book | null = null;
  let notices: readonly Notice[] = [];
  /** Whether the database has ever said what it holds. */
  let answered = false;
  /** The record that is named does not fit a book: it is left as it is. */
  let damaged = false;
  /** What writes are failing for, until one goes through: said once each time. */
  const failing = new Set<Failure>();
  let asked = false;
  let mine: { session: Session; saver: Saver; release: Release; closed: boolean } | null = null;
  /** The lock is being asked for. */
  let taking: Promise<Session | Refusal> | null = null;
  /** How often the book has been asked for. */
  let asks = 0;
  /** Another book is taking its place: the one held is neither given up nor asked for. */
  let replacing = false;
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

  const fail = (failure: Failure) => {
    if (failing.has(failure)) return;
    failing.add(failure);
    if (failure !== "damaged") raise(failure);
  };

  const unreadable = () => {
    if (damaged) return;
    damaged = true;
    tell();
  };

  /** Another tab has the book. */
  let away = false;
  /** This tab is waiting for it to be given up. */
  let waiting = false;

  const here = () => {
    if (!away) return;
    away = false;
    tell();
  };

  /** Said until the book is free, when it is read again (PRD FR-37). */
  function elsewhere() {
    if (!away) {
      away = true;
      tell();
    }
    if (waiting) return;
    waiting = true;
    void locks.freed(LOCK).then(async () => {
      waiting = false;
      away = false;
      await read();
      tell();
    });
  }

  /** Reads the closed book again, without taking it. */
  async function read() {
    if (mine) return;
    // Asked before reading: a tab that gives it up meanwhile has written it by then.
    const taken = !taking && !replacing && (await locks.held(LOCK));
    const result = await storage.loadBook();
    // Taken meanwhile: what is held is newer than what was read.
    if (mine) return;
    if (result.ok) readable(result.value);
    else if (result.failure === "damaged") unreadable();
    else fail(result.failure);
    // Not where it is this tab that has it by now.
    if (taken && !taking && !replacing) elsewhere();
  }

  /** The database answered with the book it holds. */
  const readable = (book: Book | null) => {
    answered = true;
    known = book;
    damaged = false;
    tell();
  };

  const fresh = () => newBook({ title: "", now: now(), makeId });

  const keep = () => {
    if (asked) return;
    asked = true;
    storage.keep();
  };

  /**
   * Deletes the cut-outs and photos that neither a page of the book nor "My stickers" uses. Only
   * where the book as it is has been written: an older page in storage may still hold one.
   */
  async function tidy(book: Book) {
    await storage.deleteUnused(book.id, usedPhotos(book), usedCutouts(book));
  }

  /** A closed book is given up once nothing of it is left to write. */
  const letGo = () => {
    if (replacing || !mine?.closed || mine.saver.pending()) return;
    known = mine.session.store.book();
    const { release } = mine;
    mine = null;
    release();
  };

  const ended = (failure: Failure | null) => {
    if (failure) return fail(failure);
    failing.clear();
    letGo();
  };

  function take(book: Book, stored: Book | null, release: Release, into: Storage, writing?: unknown, tools?: unknown) {
    const store = createBookStore();
    store.open(book);
    const saver = createSaver({ storage: into, book, stored, ended });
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
      const changed = next.pages !== before.pages || next.cutouts !== before.cutouts;
      if (changed || next.title !== before.title || next.constellation !== before.constellation) keep();
      before = next;
      // The book holds it now, or has moved on from it.
      sketched = null;
      compose();
      tell();
    });

    /**
     * The photos no page holds are deleted as a stored book is taken, which clears what a tab
     * that died left behind, and as it is closed. What is asked of the photos waits for it.
     */
    let tidying: Promise<void> = stored ? tidy(stored) : Promise.resolve();

    const photos: Photos = {
      async add(picture) {
        await tidying;
        const { blob, small, width, height } = picture;
        const photo = { id: makeId(), bookId: store.book()!.id, blob, small, width, height, added: now() };
        const result = await into.putPhoto(photo);
        if (result.ok) return { ok: true, value: photo };
        // Said each time: a picture was asked for, and is not there.
        failing.add(result.failure);
        if (result.failure !== "damaged") raise(result.failure);
        return result;
      },
      async list() {
        await tidying;
        const result = await into.listPhotos(store.book()!.id);
        return result.ok ? result.value : [];
      },
      async get(id) {
        const result = await into.getPhoto(id);
        return result.ok ? result.value : null;
      },
    };

    const held = {
      release,
      saver,
      closed: false,
      session: {
        photos,
        store,
        saver,
        writing,
        keepWriting(next: unknown) {
          void into.saveWriting(next).then((result) => void (result.ok || fail(result.failure)));
        },
        tools,
        keepTools(next: unknown) {
          void into.saveTools(next).then((result) => void (result.ok || fail(result.failure)));
        },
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
          held.closed = true;
          sketched = null;
          compose();
          // Nothing can bring a removed photo back once the book is closed: undo ends here.
          if (await saver.flush()) {
            if (held.closed) await (tidying = tidy(store.book()!));
          }
          letGo();
        },
      } satisfies Session,
    };
    mine = held;
    tell();
    if (!stored) {
      if (book.title) keep();
      void saver.flush();
    }
    return held.session;
  }

  async function claim(): Promise<Session | Refusal> {
    const release = await locks.take(LOCK);
    if (!release) {
      elsewhere();
      return "elsewhere";
    }
    here();
    const [result, writing, tools] = await Promise.all([storage.loadBook(), storage.loadWriting(), storage.loadTools()]);
    if (result.ok) {
      readable(result.value);
      // Where they cannot be read, writing and drawing begin as they did the first time.
      const kept = (setting: typeof writing) => (setting.ok ? setting.value : undefined);
      return take(result.value ?? fresh(), result.value, release, storage, kept(writing), kept(tools));
    }
    if (result.failure === "refused" && !answered) {
      // A browser that never let itself be read: the book lasts as long as the tab, and is never
      // written, since there may be a book there that was not seen.
      fail("refused");
      const nowhere = async () => failed("refused");
      const unkept = { saveBook: nowhere, savePage: nowhere, saveWriting: nowhere, saveTools: nowhere, putPhoto: nowhere, deleteUnused: nowhere };
      return take(known ?? fresh(), null, release, { ...storage, ...unkept });
    }
    release();
    if (result.failure === "damaged") {
      unreadable();
      return "damaged";
    }
    fail(result.failure);
    return "failed";
  }

  /** The book, taken to be changed: once, however many ask at the same time. */
  function hold(): Promise<Session | Refusal> {
    asks++;
    if (!mine) return (taking ??= claim().finally(() => (taking = null)));
    if (mine.closed) {
      mine.closed = false;
      const { store } = mine.session;
      // Undo and redo cover what is changed from here on (PRD FR-20).
      store.open({ ...store.book()! });
    }
    return Promise.resolve(mine.session);
  }

  return {
    /** The book as this tab has it, or as it was last read; null where there is none. */
    book: () => (mine ? mine.session.store.book() : known),
    /** Whether that answer is the database's: before it has spoken, nothing is known. */
    answered: () => answered,
    damaged: () => damaged,
    /** Whether another tab has the book, so that it cannot be filled here. */
    elsewhere: () => away,
    notices: () => notices,
    dismiss,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    hold,

    read,

    /** The figure finished on the cover becomes part of the book, which is taken to be opened. */
    async join(constellation: Constellation) {
      const session = await hold();
      if (typeof session !== "string") session.store.apply({ type: "set-constellation", constellation });
      return session;
    },

    /** Writes a title, on the closed book or the open one (PRD FR-08). */
    async rename(title: string) {
      const session = await hold();
      if (typeof session !== "string") session.store.apply({ type: "set-title", title: cleanTitle(title) });
    },

    /** The closed book has had its say: it is written, and given up unless asked for again. */
    async settle() {
      const before = asks;
      await taking;
      if (asks === before) await mine?.session.close();
    },

    /** In place of a book that cannot be read, which stays where it is. */
    async startNew() {
      const release = await locks.take(LOCK);
      if (!release) return elsewhere();
      let result = await storage.loadBook();
      // Another tab may have started one already.
      if (!result.ok && result.failure === "damaged") {
        const book = fresh();
        const saved = await storage.saveBook(recordOf(book), book.pages);
        result = saved.ok ? { ok: true, value: book } : saved;
      }
      release();
      if (result.ok) readable(result.value);
      else fail(result.failure);
    },

    /**
     * A new book, or `next`, in the place of the visitor's (PRD FR-09): all of it or nothing.
     * True once it is there; false where it is not, the old one as it was, and why is said.
     */
    async replace(next: Book = fresh()): Promise<boolean> {
      await taking;
      if (replacing) return false;
      replacing = true;
      try {
        const held = mine;
        const release = held?.release ?? (await locks.take(LOCK));
        if (!release) {
          elsewhere();
          return false;
        }
        here();
        // Nothing of the old book is to be written after the new one: what has gathered stays
        // here, and what is under way lands first.
        held?.saver.stop();
        await held?.saver.flush();
        // A browser that never let itself be read: the new book lasts as long as the tab, as
        // the old one would have, and nothing is written over a book that may be there unseen.
        const result = answered ? await storage.replaceBook(next) : done;
        if (!result.ok) {
          held?.saver.resume();
          if (!held) release();
          failing.add(result.failure);
          // Said each time it is asked for, dismissed or not.
          if (result.failure === "damaged") unreadable();
          else raise(result.failure);
          return false;
        }
        mine = null;
        release();
        known = next;
        damaged = false;
        if (answered) {
          failing.clear();
          dismiss("full");
          dismiss("refused");
        }
        tell();
        return true;
      } finally {
        replacing = false;
        letGo();
      }
    },

    /** Writes at once what is not yet written: the page is being hidden. */
    flush() {
      void mine?.saver.flush();
    },
  };
}
