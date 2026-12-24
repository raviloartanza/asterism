/** Each model's geometry and materials, by its name in a book. */
import type { Model } from "@/book/types";
import { Board } from "./board";
import { Kraft } from "./kraft";
import { Linen } from "./linen";
import { Marbled } from "./marbled";
import type { BookModel } from "./model";

export const BOOK_MODELS: Record<Model, BookModel> = { linen: Linen, kraft: Kraft, marbled: Marbled, board: Board };

/** The colour tokens a model is made with, by name without `--color-`. */
export const BOOK_COLOURS = [
  "white",
  "black",
  "sky",
  "chili",
  "kraft",
  ...["chili", "kraft", "cream", "cream-deep", "ink", "sky-deep"].flatMap((paint) => [`day-${paint}`, `night-${paint}`]),
  "corn",
  "glint",
  "day-hill-far",
  "night-slate",
];
