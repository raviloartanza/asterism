// The selection frame of a sticker: its handles on the outline of its own shape.
import { describe, expect, it } from "vitest";
import type { Cutout, Sticker } from "@/book/types";
import { serveCutouts } from "./cutouts";
import { stickerFrame } from "./sticker-frame";

/** A pot: a straight top, no point along it, and a point in the middle of the foot. */
const cutout: Cutout = {
  id: "pot",
  bookId: "book",
  photo: "p",
  line: [
    [0, 0],
    [400, 0],
    [340, 300],
    [200, 320],
    [60, 300],
  ],
  name: "Pot",
  kept: true,
  added: 1,
};
const item: Sticker = { id: "one", kind: "sticker", cutout: "pot", x: 500, y: 500, width: 400, height: 320, tilt: 0 };

describe("the handles of a sticker", () => {
  it("stand on its outline: the corners at its furthest points, the star over the middle", () => {
    serveCutouts(() => cutout);
    const { places } = stickerFrame(item, 1, false);
    expect(places!.tilt!.y).toBeLessThan(-150);
    expect(Math.abs(places!.tilt!.x)).toBeLessThan(2);
    expect(places!.nw!.x).toBeLessThan(-180);
    expect(places!.nw!.y).toBeLessThan(-150);
    expect(places!.se!.x).toBeGreaterThan(100);
    expect(places!.se!.y).toBeGreaterThan(130);
  });
});
