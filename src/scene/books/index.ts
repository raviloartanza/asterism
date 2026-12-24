/** Each model's geometry and materials, by its name in a book. */
import type { Model } from "@/book/types";
import { Board } from "./board";
import { Kraft } from "./kraft";
import { Linen } from "./linen";
import { Marbled } from "./marbled";
import type { BookModel } from "./model";

export { BOOK_COLOURS } from "./colours";

export const BOOK_MODELS: Record<Model, BookModel> = { linen: Linen, kraft: Kraft, marbled: Marbled, board: Board };
