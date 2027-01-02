// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Stroke } from "@/book/types";
import { paintOwn, paintSheet } from "./ink";

/** Each leaf that was laid: how many lines lay under it. */
const leaves: number[] = [];
vi.mock("./foil", () => ({
  paintLineFoil: (_: unknown, { paths }: { paths: unknown[] }) => leaves.push(paths.length) > 0,
}));
vi.mock("./colours", () => ({ pageColour: () => "#000000", between: () => "#000000" }));

// jsdom has no paths and no picture: what is asked for is all these tests look at.
vi.stubGlobal(
  "Path2D",
  class {
    moveTo() {}
    lineTo() {}
    quadraticCurveTo() {}
    closePath() {}
  },
);
const context = new Proxy({} as Record<string, unknown>, {
  get: (kept, name: string) => (kept[name] ??= () => {}),
}) as unknown as CanvasRenderingContext2D;
vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as never);

/** A short gold line from a place, in page units. */
const gold = (x: number, y: number): Stroke => ({
  tool: "gold",
  width: 12,
  finish: "gold",
  points: [x * 10, y * 10, 500, (x + 60) * 10, y * 10, 500],
});

const page = { x: 0, y: 0, width: 1080, height: 1440 };
const paint = (strokes: Stroke[]) => {
  const canvas = Object.assign(document.createElement("canvas"), { width: 1080, height: 1440 });
  paintOwn(canvas, { id: "d", strokes, frame: page, width: page.width }, "ink", "white", 1);
};

beforeEach(() => void (leaves.length = 0));

describe("foil on a drawing", () => {
  it("lies as one leaf over lines that touch, and on lines apart each its own", () => {
    paintSheet(context, [gold(100, 100), gold(700, 900), gold(130, 100)], "ink", "white", 1, "d");
    expect(leaves.sort()).toEqual([1, 2]);
  });

  it("is laid anew on the flat page only where a line has been added", () => {
    const first = [gold(100, 300), gold(700, 500)];
    paint(first);
    expect(leaves).toEqual([1, 1]);
    leaves.length = 0;
    paint([...first, gold(730, 500)]);
    expect(leaves).toEqual([2]);
  });
});
