import { describe, expect, it } from "vitest";
import { MODELS } from "@/book/types";
import * as kit from "@/scene";
import { labelAcross, shelfSpots } from "./shelf-layout";

// The shelf's labels are painted ahead, the hand's when a book is taken. Painted to another
// width, a spine's picture changes as the book is taken (DESIGN.md, Seamless hand-over).
describe("the labels of the shelf", () => {
  it.each([
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ])("are painted as wide as the spine each lies on, at $width by $height", (view) => {
    const { spots } = shelfSpots(kit, view, [], false, view);
    for (const model of MODELS) {
      const { across } = spots.find((spot) => spot.key === model)!;
      expect(labelAcross(kit, view, model), model).toBeCloseTo(across, 10);
    }
  });
});
