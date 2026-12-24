/**
 * Puts the books in the drawn room: the models in their places above, the visitor's books
 * below, each with its labels painted (the typefaces are the page's).
 */
import { MARBLE, warmMarbling } from "@/book/marble";
import { MODELS, type Book, type Model } from "@/book/types";
import type { RoomScene } from "@/scene";
import { paintLabels } from "./labels";
import type { Spot } from "./shelf-layout";

/** The latest asked for: an earlier list whose pictures arrive late is dropped. */
let asked = 0;

export async function shelve(room: RoomScene, books: readonly Book[], away: string | null, across: (model: Model) => number) {
  const mine = ++asked;
  const bookOf = async (key: string, model: Model, title: string, row: Spot["row"], place: number) => {
    const { spine, cover } = await paintLabels(model, title, across(model));
    const [spinePicture, coverPicture] = await Promise.all([createImageBitmap(spine), createImageBitmap(cover)]);
    return { key, model, title, row, place, spine: spinePicture, cover: coverPicture };
  };
  const list = await Promise.all([
    ...MODELS.map((model, place) => bookOf(model, model, "", 0, place)),
    ...books.map((book, place) => bookOf(book.id, book.model, book.title, 1, place)),
  ]);
  if (mine !== asked) return;
  await room.shelve(list, away);
  // The book in hand is drawn by this thread: its marbled paper is worked out ahead, in slices.
  void warmMarbling(MARBLE.seed, () => new Promise((resume) => setTimeout(resume)));
}
