/** Each model's geometry and materials, by its name in a book. */
import type { Model } from "@/book/types";
import { Board } from "./board";
import { Flannel } from "./flannel";
import { Kraft } from "./kraft";
import { Leather } from "./leather";
import { Linen } from "./linen";
import { Marbled } from "./marbled";
import type { BookModel } from "./model";
import { Patchwork } from "./patchwork";
import { Ring } from "./ring";

export { BOOK_COLOURS } from "./colours";

export const BOOK_MODELS: Record<Model, BookModel> = {
  linen: Linen,
  leather: Leather,
  flannel: Flannel,
  kraft: Kraft,
  marbled: Marbled,
  ring: Ring,
  patchwork: Patchwork,
  board: Board,
};
