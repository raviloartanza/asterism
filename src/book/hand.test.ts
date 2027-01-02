// From what a pointer says to the places of a stroke (DESIGN.md, Drawing: the hand): how hard
// it bears on by its speed or its stylus, where the page ends, and a line without end.
import { describe, expect, it } from "vitest";
import { takeUp, type Reading } from "./hand";
import { STROKE_POINTS } from "./types";

/** A reading at a place in page units, a time in milliseconds; a mouse's unless a pressure is given. */
const at = (x: number, y: number, time = 0, pressure?: number): Reading => ({ x, y, time, pressure: pressure ?? 0.5, stylus: pressure !== undefined });

/** The places of a piece as [x, y, pressure] in page units. */
const places = (points: number[], stride = 3) =>
  Array.from({ length: points.length / stride }, (_, i) => [points[i * stride] / 10, points[i * stride + 1] / 10, ...points.slice(i * stride + 2, i * stride + stride)]);

describe("the hand with the pen", () => {
  it("keeps a place where it came down, and those at least two units on", () => {
    const hand = takeUp("pen", 0.5, at(100, 100));
    hand.move(at(100.5, 100, 8));
    hand.move(at(103, 100, 16));
    hand.move(at(103.4, 100, 24));
    hand.move(at(108, 100, 32));
    expect(places(hand.lift()[0]).map(([x]) => x)).toEqual([100, 103, 108]);
  });

  it("ends where it lifted, however near that is", () => {
    const hand = takeUp("pen", 0.5, at(100, 100));
    hand.move(at(110, 100, 10));
    expect(places(hand.lift(at(111, 100, 20))[0]).map(([x]) => x)).toEqual([100, 110, 111]);
  });

  it("is one dot for a tap", () => {
    const hand = takeUp("pen", 0.5, at(100, 100));
    expect(places(hand.lift(at(100.2, 100, 60))[0])).toEqual([[100, 100, 50]]);
  });

  it("bears harder where it is slow than where it is quick", () => {
    // 0.5 px to a unit: 20 units are 10 px.
    const slow = takeUp("pen", 0.5, at(0, 100));
    for (let step = 1; step <= 20; step++) slow.move(at(step * 20, 100, step * 100));
    const quick = takeUp("pen", 0.5, at(0, 200));
    for (let step = 1; step <= 20; step++) quick.move(at(step * 20, 200, step * 4));
    const last = (hand: typeof slow) => hand.lift()[0].at(-1)!;
    expect(last(slow)).toBeGreaterThan(60);
    expect(last(quick)).toBeLessThan(30);
  });

  it("takes a stylus's own pressure", () => {
    const hand = takeUp("pen", 0.5, at(100, 100, 0, 0.1));
    hand.move(at(120, 100, 10, 0.9));
    expect(places(hand.lift()[0]).map(([, , pressure]) => pressure)).toEqual([10, 90]);
  });

  it("changes its bearing gently, not from one place to the next", () => {
    const hand = takeUp("pen", 1, at(0, 100));
    hand.move(at(3, 100, 100));
    hand.move(at(43, 100, 101));
    const pressures = places(hand.lift()[0]).map(([, , pressure]) => pressure);
    expect(pressures[1]).toBeGreaterThan(50);
    expect(pressures[1]).toBeLessThan(65);
    expect(pressures[2]).toBeLessThan(25);
  });

  it("ends where the page ends, and begins there again when it comes back", () => {
    const hand = takeUp("pen", 0.5, at(1060, 100));
    hand.move(at(1100, 100, 10));
    hand.move(at(1200, 100, 20));
    hand.move(at(1060, 140, 30));
    const pieces = hand.lift().map((piece) => places(piece).map(([x, y]) => [x, y]));
    expect(pieces).toHaveLength(2);
    expect(pieces[0]).toEqual([[1060, 100], [1080, 100]]);
    expect(pieces[1]).toEqual([[1080, 134.3], [1060, 140]]);
  });

  it("draws nothing outside the page", () => {
    const hand = takeUp("pen", 0.5, at(-20, -20));
    hand.move(at(-10, -10, 10));
    expect(hand.lift()).toEqual([]);
  });

  it("goes on as another line where one is as long as one may be, joined to it", () => {
    const hand = takeUp("pen", 0.5, at(0, 0));
    for (let step = 1; step <= STROKE_POINTS + 10; step++) hand.move(at((step % 500) * 2, Math.floor(step / 500) * 4, step));
    const pieces = hand.lift();
    expect(pieces).toHaveLength(2);
    expect(pieces[0]).toHaveLength(STROKE_POINTS * 3);
    expect(pieces[1].slice(0, 2)).toEqual(pieces[0].slice(-3, -1));
  });
});

describe("the hand with the marker and the eraser", () => {
  it("keeps places without pressure", () => {
    for (const tool of ["marker", "eraser"] as const) {
      const hand = takeUp(tool, 0.5, at(10, 10));
      hand.move(at(30, 10, 10));
      expect(hand.lift()).toEqual([[100, 100, 300, 100]]);
    }
  });
});
