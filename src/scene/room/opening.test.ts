import { describe, expect, it } from "vitest";
import { easeOf } from "../ease";
import { GROUPS, isUp, MOVES, NOMINAL, STEPS, travel, unfolded, type GroupName } from "./opening";

// The pop curve of tokens.css: it overshoots by 8% and settles once.
const pop = easeOf("cubic-bezier(0.34, 1.5, 0.64, 1)");
const open = easeOf("cubic-bezier(0.4, 0, 0.2, 1)");
const at = (name: GroupName, p: number) => unfolded(name, p, pop, open);

describe("the opening", () => {
  it("has five steps of equal length", () => {
    expect(STEPS).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
  });

  it("starts with everything folded and ends with everything at rest, exactly", () => {
    for (const name of GROUPS) {
      expect(at(name, 0), name).toBe(0);
      expect(at(name, 1), name).toBe(1);
    }
  });

  it("opens the sheet, flattens the floor, stands the walls, the window, the plants, the shelf", () => {
    const first = (name: GroupName) => MOVES[name].from;
    const order: GroupName[] = ["cover", "floorLeft", "wallMid", "shutterLeft", "pot", "shelf"];
    order.reduce((before, name) => {
      expect(first(name), name).toBeGreaterThan(before);
      return first(name);
    }, -1);
    // The shelf is last: nothing starts to move after it but its own parts.
    const later = GROUPS.filter((name) => first(name) > first("shelf"));
    expect(later.sort()).toEqual(["boardHigh", "boardLow", "boardTop", "pediment"]);
  });

  it("moves neighbours 60 ms apart, each over 500 to 700 ms (DESIGN.md, Motion)", () => {
    const boards: GroupName[] = ["boardLow", "boardHigh", "boardTop"];
    for (let i = 1; i < boards.length; i++) {
      expect((MOVES[boards[i]].from - MOVES[boards[i - 1]].from) * NOMINAL).toBeCloseTo(60);
    }
    for (const name of GROUPS) {
      const lasts = (MOVES[name].to - MOVES[name].from) * NOMINAL;
      expect(lasts, name).toBeGreaterThanOrEqual(499);
      // The camera and the falling open of the sheet are long movements, not a piece popping up.
      if (MOVES[name].ease === "pop") expect(lasts, name).toBeLessThanOrEqual(701);
    }
  });

  it("lets a standing piece overshoot by at most 8% and settle", () => {
    const { from, to } = MOVES.shelf;
    const trip = Array.from({ length: 101 }, (_, i) => at("shelf", from + ((to - from) * i) / 100));
    expect(Math.max(...trip)).toBeGreaterThan(1.04);
    expect(Math.max(...trip)).toBeLessThanOrEqual(1.085);
    expect(trip.at(-1)).toBe(1);
  });

  it("is a function of the place alone, so scrolling back folds it the same way", () => {
    const forward = [0.1, 0.35, 0.62, 0.9].map((p) => GROUPS.map((name) => at(name, p)));
    const back = [0.9, 0.62, 0.35, 0.1].map((p) => GROUPS.map((name) => at(name, p))).reverse();
    expect(back).toEqual(forward);
  });

  it("shows a piece only once its turn has come", () => {
    expect(isUp("shelf", 0.5)).toBe(false);
    expect(isUp("shelf", 1)).toBe(true);
  });

  it("travels from the sheet, close to the window, back for the furniture, and in to the shelf", () => {
    expect(travel(0)).toEqual({ away: 0, atWindow: 0, back: 0, toShelf: 0 });
    expect(travel(1)).toEqual({ away: 1, atWindow: 1, back: 1, toShelf: 1 });
    // While the shutters open the camera stands at the window and nowhere else yet.
    const opening = travel(MOVES.shutterRight.to - 0.02);
    expect(opening).toMatchObject({ away: 1, atWindow: 1, toShelf: 0 });
    expect(opening.back).toBeLessThan(0.05);
    for (let p = 0; p < 1; p += 0.01) {
      for (const leg of ["away", "atWindow", "back", "toShelf"] as const) {
        expect(travel(p + 0.01)[leg], leg).toBeGreaterThanOrEqual(travel(p)[leg]);
      }
    }
  });

  it("draws back as the furniture arrives, and goes in as the shelf rises", () => {
    for (const name of ["rug", "pot", "lamp", "cactus"] as const) {
      expect(travel(MOVES[name].from).back, name).toBeLessThan(0.25);
      expect(travel(MOVES[name].to).back, name).toBeGreaterThan(0.75);
    }
    expect(travel(MOVES.shelf.from).toShelf).toBe(0);
    expect(travel(MOVES.shelf.to).toShelf).toBeGreaterThan(0.2);
  });
});
