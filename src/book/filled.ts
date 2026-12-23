import type { Book, Page } from "./types";

export const isFilled = (page: Page) => page.items.length > 0;

/** How many pages hold at least one item. */
export const filledPages = (book: Book) => book.pages.filter(isFilled).length;
