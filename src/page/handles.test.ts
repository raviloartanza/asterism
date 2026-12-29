import { describe, expect, it } from "vitest";
import { newTextBox } from "@/book/new";
import { corners, topLeft } from "./geometry";
import { frameOf, GRIPS, pinched, reachOf, scaled, targetsOf, turnedToward, widened, type Grip } from "./handles";

const box = (more: Partial<ReturnType<typeof newTextBox>> = {}) => ({
  ...newTextBox({ id: "a", x: 540, y: 600, width: 400, text: "a", lines: ["a"] }),
  ...more,
});
const names = Object.keys(GRIPS) as Grip[];
const apart = (a: { x: number; y: number }, b: { x: number; y: number }, by: number) =>
  Math.abs(a.x - b.x) >= by || Math.abs(a.y - b.y) >= by;

describe("the frame of a selected item (DESIGN.md, Selection frame)", () => {
  it("lies on the item's own edge where the item is large enough for its handles", () => {
    expect(frameOf(box({ width: 400, height: 200, tilt: 10 }), 0.5, false)).toEqual({
      x: 270,
      y: 300,
      width: 206,
      height: 106,
      tilt: 10,
    });
  });

  it.each([
    ["a mouse", false, 24],
    ["a finger", true, 44],
  ])("keeps %s's targets from covering each other on a very small item", (_, touch, target) => {
    const frame = frameOf(box({ width: 120, height: 20 }), 0.3, touch);
    const all = targetsOf(frame, touch);
    expect(all.map((one) => one.grip)).toEqual(names);
    for (const a of all)
      for (const b of all) if (a !== b) expect(apart(a, b, target), `${a.grip} ${b.grip}`).toBe(true);
    // None of them covers the middle of the item, which is where it is dragged.
    for (const one of all) expect(apart(one, frame, target / 2 - 2), one.grip).toBe(true);
  });

  it("lies a hair out of the item, so that its marks cover none of the writing", () => {
    const frame = frameOf(box({ width: 400, height: 200 }), 0.5, false);
    expect([frame.width, frame.height]).toEqual([206, 106]);
    // Small writing keeps its corners clear of the two sides' handles.
    expect(frameOf(box({ width: 400, height: 55 }), 0.5, false).height).toBe(44);
  });

  it("says how far its handles reach, turned with it", () => {
    const flat = reachOf(frameOf(box({ width: 400, height: 200 }), 1, false), false);
    expect(flat).toEqual({ left: 540 - 203 - 18, top: 600 - 103 - 18, right: 540 + 203 + 18, bottom: 600 + 103 + 18 });
    const turned = reachOf(frameOf(box({ width: 400, height: 200, tilt: 90 }), 1, false), false);
    expect(turned.top).toBeCloseTo(600 - 221, 6);
  });
});

describe("sizing by a corner", () => {
  it("keeps the corner across where it was, and the lines as they break", () => {
    const start = box({ tilt: 20 });
    const [, , bottomRight] = corners(start);
    const next = scaled(start, "se", { x: bottomRight.x - topLeft(start).x, y: bottomRight.y - topLeft(start).y });
    // Dragged by its own diagonal again: twice as large.
    expect([next.size, next.width, next.height]).toEqual([88, 800, start.height * 2]);
    expect(topLeft(next).x).toBeCloseTo(topLeft(start).x, 6);
    expect(topLeft(next).y).toBeCloseTo(topLeft(start).y, 6);
  });

  // A box as wide as its words can be narrower than any a handle makes.
  it("lets a box narrower than a handle makes one keep its size until it is dragged", () => {
    expect(scaled(box({ width: 60 }), "se", { x: 0, y: 0 }).size).toBe(44);
    expect(scaled(box({ width: 60 }), "se", { x: -500, y: -500 }).width).toBeGreaterThanOrEqual(59);
  });

  it("stops at the smallest and the largest a box may be, in whole sizes", () => {
    expect(scaled(box(), "se", { x: -5000, y: -5000 }).width).toBeGreaterThanOrEqual(120);
    expect(scaled(box(), "se", { x: 5000, y: 5000 }).width).toBeLessThanOrEqual(1080);
    expect(Number.isInteger(scaled(box(), "se", { x: 33, y: 7 }).size)).toBe(true);
  });
});

describe("the width, by the handle at a side", () => {
  const reflow = (from: ReturnType<typeof box>, width: number) => ({ ...from, width, height: width < 300 ? 110 : 55 });

  it("moves that side and leaves the other, the first line where it stood", () => {
    const east = widened(box(), "east", { x: 100, y: 0 }, reflow);
    expect([east.width, topLeft(east)]).toEqual([500, topLeft(box())]);
    const west = widened(box(), "west", { x: 150, y: 0 }, reflow);
    expect(west.width).toBe(250);
    expect(west.x + west.width / 2).toBeCloseTo(box().x + box().width / 2, 6);
    expect(west.y - west.height / 2).toBeCloseTo(box().y - box().height / 2, 6);
  });
});

describe("tilting", () => {
  it("turns the upper side to the pointer, in whole degrees", () => {
    expect(turnedToward(box(), { x: 540, y: 300 })).toBe(0);
    expect(turnedToward(box(), { x: 840, y: 600 })).toBe(90);
    expect(turnedToward(box(), { x: 540, y: 900 })).toBe(-180);
  });
});

describe("two fingers", () => {
  const at = (x: number, y: number) => ({ x, y });

  it("size by how far apart they go, tilt by how they turn, and carry the item with them", () => {
    const next = pinched(box(), [at(440, 600), at(640, 600)], [at(550, 440), at(550, 840)]);
    expect([next.size, next.width, next.tilt]).toEqual([88, 800, 90]);
    // The middle between them went by (10, 40), and the item's middle with it.
    expect([next.x, next.y]).toEqual([550, 640]);
  });
});
