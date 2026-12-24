/** Each model's geometry and materials, by its name in a book. */
import type { Model } from "@/book/types";
import { Linen } from "./linen";
import type { BookModel } from "./model";

export const BOOK_MODELS: Record<Model, BookModel> = { linen: Linen };

/** The colour tokens a model is made with, by name without `--color-`. */
export const BOOK_COLOURS = [
  "white",
  "black",
  "sky",
  "chili",
  "kraft",
  ...["chili", "kraft", "cream"].flatMap((paint) => [`day-${paint}`, `night-${paint}`]),
  "corn",
  "glint",
  "day-hill-far",
];
