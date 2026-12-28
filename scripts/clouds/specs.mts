// What is painted on each ring's picture: the near ring's towers the largest and fewest, the
// far ring's many and small, each with more wisps the farther it stands.
import { SHEETS, type SheetName } from "../../src/sky/whirl.ts";
import type { Spec } from "./sheet.mts";

export const SPECS: Record<SheetName, Spec> = {
  near: {
    ...SHEETS.near,
    seed: 11,
    towers: { columns: 10, rows: 3, width: [0.07, 0.13], tall: [0.95, 1.4], skip: 0.24, lean: 0.3, back: 1 },
    wisps: 16,
  },
  mid: {
    ...SHEETS.mid,
    seed: 23,
    towers: { columns: 14, rows: 3, width: [0.045, 0.085], tall: [0.85, 1.3], skip: 0.36, lean: 0.35, back: 1 },
    wisps: 26,
  },
  far: {
    ...SHEETS.far,
    seed: 37,
    towers: { columns: 20, rows: 3, width: [0.028, 0.056], tall: [0.7, 1.1], skip: 0.46, lean: 0.4, back: 1 },
    wisps: 36,
  },
};
