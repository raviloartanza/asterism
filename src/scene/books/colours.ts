/** The colour tokens a model is made with, by name without `--color-`. */
export const BOOK_COLOURS = [
  "white",
  "black",
  "sky",
  "chili",
  "kraft",
  ...["chili", "kraft", "cream", "cream-deep", "ink", "sky-deep"].map((paint) => `day-${paint}`),
  "corn",
  "glint",
  "day-hill-far",
  "night-slate",
  "lamplight",
];
