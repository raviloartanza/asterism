import { describe, expect, it } from "vitest";
import { drawRoom, type Card } from "./drawing";
import { framingFor, project, shelfPose, type Point } from "./framing";
import { parsePath } from "./path";
import { BOOK, rowOf } from "./rows";

const SCREENS = [
  { name: "laptop", width: 1440, height: 900 },
  { name: "tablet", width: 820, height: 1180 },
  { name: "phone", width: 390, height: 844 },
];

/** What stands about the shelf and could stand before it. */
const STANDING = ["ladder", "cactus", "plant"];

describe.each(SCREENS)("the niches on the $name", ({ width, height }) => {
  const view = { width, height };
  const framing = framingFor(view);
  const room = drawRoom(framing);
  const pose = shelfPose(framing, view);
  const on = (point: Point) => project(pose, view, point);

  /** Where a card shows on the screen, its hinge at rest. */
  const shows = (card: Card) => {
    const { at, axis, rest } = room.hinges[card.hinge];
    const [hy, hz] = [-at[1] / 100, at[2] / 100];
    const points = parsePath(card.d)
      .flat()
      .flatMap((command) => {
        const values = command.slice(1) as number[];
        return Array.from({ length: values.length / 2 }, (_, i) => {
          const [x, v] = [values[2 * i] / 100, values[2 * i + 1] / 100];
          const [y, z] = card.plane === "floor" ? [card.z / 100, v] : [-v, card.z / 100];
          if (axis !== "x") return on([x, y, z]);
          // Its rest tips it about the hinge.
          const [cos, sin] = [Math.cos(rest), Math.sin(rest)];
          return on([x, hy + (y - hy) * cos - (z - hz) * sin, hz + (y - hy) * sin + (z - hz) * cos]);
        });
      });
    const [xs, ys] = [points.map((p) => p.x), points.map((p) => p.y)];
    return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
  };

  it.each([0, 1] as const)("has nothing standing before a book of row %i, however far it slid", (row) => {
    // A book may stand anywhere between the niche's sides once its row has slid.
    const { left, right, stands } = rowOf(framing, room, row, 1);
    const { y, z } = stands[0];
    const niche = {
      left: on([left, y, z]).x,
      right: on([right, y, z]).x,
      top: on([0, y + BOOK.height, z]).y,
      bottom: on([0, y, z]).y,
    };
    const before = room.cards
      .filter((card) => STANDING.includes(card.piece))
      .filter((card) => {
        const at = shows(card);
        return at.left < niche.right && at.right > niche.left && at.top < niche.bottom && at.bottom > niche.top;
      })
      .map((card) => card.piece);
    expect([...new Set(before)]).toEqual([]);
  });

  // Moved out of the way, not out of the room.
  it.each(STANDING)("still shows most of the %s", (piece) => {
    const all = room.cards.filter((card) => card.piece === piece).map(shows);
    const [left, right] = [Math.min(...all.map((card) => card.left)), Math.max(...all.map((card) => card.right))];
    expect(Math.min(right, width) - Math.max(left, 0)).toBeGreaterThan(0.75 * (right - left));
  });
});
