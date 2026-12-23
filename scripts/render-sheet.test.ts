// The pictures of the folded sheet must be of the drawing as it is now, or the room would
// not take over from the first paint without a jump.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sheetSource } from "./render-sheet.mts";

const file = (path: string) => new URL(`../public/room/${path}`, import.meta.url);

describe("the pictures of the folded sheet", () => {
  it("are of the drawing and the colours as they are now (npm run sheet)", () => {
    expect(JSON.parse(readFileSync(file("sheet.json"), "utf8")).source).toBe(sheetSource());
  });

  it.each(["light", "dark"])("has every layer in %s", (theme) => {
    for (const layer of ["back", "inside", "cover", "flap"]) {
      expect(existsSync(file(`sheet-${layer}-${theme}.webp`)), layer).toBe(true);
    }
  });
});
