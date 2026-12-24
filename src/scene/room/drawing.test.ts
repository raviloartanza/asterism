import { describe, expect, it } from "vitest";
import { drawRoom, PIECES } from "./drawing";
import { framingFor } from "./framing";
import { GROUPS } from "./opening";
import { parsePath } from "./path";

const rooms = [
  ["laptop", drawRoom(framingFor({ width: 1440, height: 900 }))],
  ["tablet", drawRoom(framingFor({ width: 820, height: 1180 }))],
  ["phone", drawRoom(framingFor({ width: 390, height: 844 }))],
] as const;

describe.each(rooms)("the room on a %s", (_, room) => {
  it("holds every piece of the room, each of several layers", () => {
    for (const piece of PIECES) {
      const cards = room.cards.filter((card) => card.piece === piece);
      expect(cards.length, piece).toBeGreaterThanOrEqual(3);
      expect(new Set(cards.map((card) => card.z)).size, piece).toBeGreaterThan(1);
    }
  });

  it("cuts every card along a path that can be cut, on a hinge that exists", () => {
    for (const card of room.cards) {
      expect(() => parsePath(card.d + (card.holes ?? "")), card.piece).not.toThrow();
      expect(room.hinges[card.hinge], `${card.piece} on ${card.hinge}`).toBeDefined();
    }
  });

  it("moves every piece of the opening", () => {
    const moved = new Set(Object.values(room.hinges).map((hinge) => hinge.move));
    for (const name of GROUPS) {
      // The cover and the sheet are the picture of the first paint, not drawn cards.
      if (name !== "cover" && name !== "sheet") expect(moved, name).toContain(name);
    }
  });

  it("leaves two rows on the shelf, each high and deep enough for books standing spine out", () => {
    expect(room.rows).toHaveLength(2);
    for (const row of room.rows) {
      const height = row.floor - row.ceiling;
      expect(height).toBeGreaterThanOrEqual(80);
      // A book is 3:4 upright: its cover's width goes into the depth of the shelf.
      expect(row.front - row.back).toBeGreaterThanOrEqual(0.75 * 70);
      expect(row.right - row.left).toBeGreaterThanOrEqual(150);
    }
    expect(room.rows[0].floor).toBeLessThan(room.rows[1].floor);
  });

  it("hangs no shelf hem above the board it hangs from, where it would cut the books' feet", () => {
    // The first row stands on the middle board, the second on the lowest.
    for (const [row, hinge] of ["boardHigh", "boardLow"].entries()) {
      const hem = room.cards.find((card) => card.hinge === hinge && card.paint === "chili")!;
      const top = parsePath(hem.d)[0]
        .slice(0, 3)
        .map((command) => command.at(-1) as number);
      // Down is positive: nothing of its top edge is higher than the floor of the niche.
      expect(Math.min(...top), hinge).toBeGreaterThanOrEqual(room.rows[row].floor);
    }
  });

  it("cuts no two halves of the shelf alike", () => {
    const [left, right] = ["left", "right"].map(
      (side) => room.cards.find((card) => card.name === `upright ${side}`)!.d,
    );
    const xs = (d: string) => parsePath(d)[0].flatMap((c) => (c.length > 1 ? [Math.abs(c.at(-2) as number)] : []));
    expect(xs(left).sort()).not.toEqual(xs(right).sort());
  });

  it("is cut the same way every time", () => {
    expect(drawRoom(room.framing)).toEqual(room);
  });
});
