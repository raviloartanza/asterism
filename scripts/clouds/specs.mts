// What is painted on each ring's picture: the near ring's towers the largest and fewest, the
// far ring's many and small, each with more wisps the farther it stands.
import { TOWERS } from "../../src/sky/heaps.ts";
import { SHEETS, type SheetName } from "../../src/sky/whirl.ts";
import type { Spec } from "./sheet.mts";

export const SPECS: Record<SheetName, Spec> = {
  near: {
    ...SHEETS.near,
    seed: TOWERS.near.seed,
    towers: TOWERS.near,
    wisps: 16,
  },
  mid: {
    ...SHEETS.mid,
    seed: TOWERS.mid.seed,
    towers: TOWERS.mid,
    wisps: 26,
  },
  far: {
    ...SHEETS.far,
    seed: TOWERS.far.seed,
    towers: TOWERS.far,
    wisps: 36,
  },
};
