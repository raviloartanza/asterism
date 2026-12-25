/**
 * Whether the visitor arrives at the shelf (PRD FR-03): known before the first paint, when the
 * database has not answered yet, so that the folded sheet is never shown to one who has a book.
 * As with the theme mode, localStorage holds what is needed that early: here only that there is
 * a book, never which. The database is the truth where the two differ.
 */
export const BOOKS_KEY = "asterism.hasBooks";

/** `books`: a book is remembered. `view`: the page was reloaded at the shelf or with a book off it. */
export type Arrival = "books" | "view";

// It also runs as source text in <head>, so it uses nothing from this file but what it is given.
function applyArrival(key: string) {
  let why: string | undefined;
  const view = window.history.state?.asterism;
  if (view === "shelf" || view === "book") why = "view";
  try {
    if (localStorage.getItem(key)) why = "books";
  } catch {
    // The browser refuses storage: it has no books to arrive at.
  }
  if (why) document.documentElement.dataset.arrival = why;
}

/** The inline script that runs before the first paint. */
export const arrivalScript = () => `(${applyArrival})(${JSON.stringify(BOOKS_KEY)})`;

/** Why this page arrives at the shelf; null where it starts at the folded sheet. */
export const arrivedFor = () => (document.documentElement.dataset.arrival as Arrival | undefined) ?? null;

/** The shelf stands, or there is nothing to arrive at: the page's own state takes over. */
export const endArrival = () => void delete document.documentElement.dataset.arrival;

export function rememberBooks(any: boolean) {
  try {
    if (any) localStorage.setItem(BOOKS_KEY, "1");
    else localStorage.removeItem(BOOKS_KEY);
  } catch {
    // Not remembered: the next visit learns it from the database.
  }
}
