/**
 * Saving by itself (docs/ARCHITECTURE.md, Data Flow): a change is written 400 ms after the
 * last one, at the latest one second after the first one not yet written, and at once when
 * asked. One page is one write. What could not be written is kept, and goes again with the
 * next change.
 */
import { recordOf, type BookRecord } from "@/book/record";
import type { Book, Page } from "@/book/types";
import type { Failure, Storage } from "@/storage/storage";

const QUIET = 400;
const AT_LATEST = 1000;

/** What the visitor is told of the last change. */
export type SaveState = "saving" | "saved" | "failed";

/** What a record says of its book, apart from where it was left and when. */
const substance = ({ lastPage, openedAt, ...record }: BookRecord) => {
  void lastPage;
  void openedAt;
  return JSON.stringify(record);
};

export type Saver = ReturnType<typeof createSaver>;

export function createSaver({
  storage,
  book,
  stored,
  ended,
}: {
  storage: Storage;
  book: Book;
  /** The book as storage has it; null for one it does not have. */
  stored: Book | null;
  /** How each write ended: null where it went through. */
  ended?: (failure: Failure | null) => void;
}) {
  let latest = stored ?? book;
  /** What is not written yet: pages by id, and the record. */
  const pages = new Set<string>(stored ? [] : book.pages.map((page) => page.id));
  let record = !stored;
  /** Whether what is not written holds anything of the visitor's doing: words, not the page seen. */
  let content = !stored;
  let failing = false;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** When the first change not yet written was made. */
  let since: number | null = null;
  /** The writes under way, and whether each holds content. */
  const sending = new Map<Promise<void>, boolean>();
  const listeners = new Set<() => void>();
  let state: SaveState = content ? "saving" : "saved";

  const unwritten = () => record || pages.size > 0;

  const tell = () => {
    const next: SaveState =
      failing && (unwritten() || sending.size) ? "failed" : content || [...sending.values()].includes(true) ? "saving" : "saved";
    if (next === state) return;
    state = next;
    listeners.forEach((listener) => listener());
  };

  /** Asks for the writes at once, without a pause: a hidden page may have no later. */
  const send = () => {
    clearTimeout(timer);
    since = null;
    if (stopped || !unwritten()) return;
    const its = latest.pages.filter((page) => pages.has(page.id));
    const sent = { record, content };
    pages.clear();
    record = false;
    content = false;
    // The record goes with any pages that changed it, all or none; a page alone by itself.
    const asked = sent.record ? [storage.saveBook(recordOf(latest), its)] : its.map((page) => storage.savePage(page));
    const done: Promise<void> = Promise.all(asked).then((results) => {
      sending.delete(done);
      const failure = results.flatMap((result) => (result.ok ? [] : [result.failure]))[0] ?? null;
      failing = failure !== null;
      if (failure) {
        its.forEach((page) => pages.add(page.id));
        record ||= sent.record;
        content ||= sent.content;
      }
      ended?.(failure);
      tell();
    });
    sending.set(done, sent.content);
    tell();
  };

  const schedule = () => {
    clearTimeout(timer);
    since ??= Date.now();
    timer = setTimeout(send, Math.max(0, Math.min(QUIET, since + AT_LATEST - Date.now())));
  };

  if (!stored) schedule();

  return {
    state: () => state,
    /** Whether anything is not yet in storage. */
    pending: () => unwritten() || sending.size > 0,
    failing: () => failing,
    /** The book as it now is. */
    change(next: Book) {
      if (stopped || next === latest) return;
      const was = new Map<string, Page>(latest.pages.map((page) => [page.id, page]));
      const changed = next.pages.filter((page) => was.get(page.id) !== page);
      const [before, after] = [recordOf(latest), recordOf(next)];
      latest = next;
      const moved = JSON.stringify(before) !== JSON.stringify(after);
      if (!changed.length && !moved) return;
      changed.forEach((page) => pages.add(page.id));
      record ||= moved;
      content ||= changed.length > 0 || substance(before) !== substance(after);
      schedule();
      tell();
    },
    /** Writes what is left; true once all of it is in storage. */
    async flush() {
      send();
      await Promise.all(sending.keys());
      return !unwritten();
    },
    /** For a book that is being removed: nothing of it is to come back. */
    stop() {
      stopped = true;
      clearTimeout(timer);
    },
    resume() {
      stopped = false;
      if (unwritten()) schedule();
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
