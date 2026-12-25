/**
 * Puts the books in the drawn room: the models in their places above, the visitor's books
 * below, each with its labels painted (the typefaces are the page's).
 */
import { MODELS, type Model } from "@/book/types";
import type { RoomScene } from "@/scene";
import { paintLabels } from "./labels";
import type { ShelfEntry, Spot } from "./shelf-layout";

/** The latest asked for: an earlier list whose pictures arrive late is dropped. */
let asked = 0;

/** Lets the page's thread go, for whatever the visitor does meanwhile. */
const breath = () => new Promise((resume) => setTimeout(resume));

/** True once the books are in the room; false where a later list took this one's place. */
export async function shelve(room: RoomScene, books: readonly ShelfEntry[], away: string | null, across: (model: Model) => number) {
  const mine = ++asked;
  const bookOf = async (key: string, model: Model, title: string, row: Spot["row"], place: number) => {
    const { spine, cover } = await paintLabels(model, title, across(model));
    // A canvas's drawing is at last done where a picture is taken of it: one at a time.
    await breath();
    const spinePicture = await createImageBitmap(spine);
    await breath();
    const coverPicture = await createImageBitmap(cover);
    return { key, model, title, row, place, spine: spinePicture, cover: coverPicture };
  };
  // One book at a time, the page's thread let go between them: painted all at once, a full
  // shelf would hold up whatever the visitor does meanwhile.
  const list: Awaited<ReturnType<typeof bookOf>>[] = [];
  for (const wanted of [
    ...MODELS.map((model, place) => () => bookOf(model, model, "", 0, place)),
    ...books.map((book, place) => () => bookOf(book.id, book.model, book.title, 1, place)),
  ]) {
    await breath();
    if (mine !== asked) return false;
    list.push(await wanted());
  }
  if (mine !== asked) return false;
  await room.shelve(list, away);
  return true;
}
