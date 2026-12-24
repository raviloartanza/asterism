import { describe, expect, it } from "vitest";
import { DESCRIPTIONS } from "@/book/models";
import { drawRoom } from "./drawing";
import { framingFor, project, shelfPose } from "./framing";
import { parsePath } from "./path";
import { BOOK, MODEL_PLACES, rowOf, spineRect } from "./rows";

const SCREENS = [
  { name: "laptop", width: 1440, height: 900, spine: 48 },
  { name: "tablet", width: 820, height: 1180, spine: 44 },
  { name: "phone", width: 390, height: 844, spine: 44 },
];

const shelfOf = (view: { width: number; height: number }) => {
  const framing = framingFor(view);
  const room = drawRoom(framing);
  return { framing, room, pose: shelfPose(framing, view) };
};

describe.each(SCREENS)("the two rows on the $name", ({ width, height, spine }) => {
  const view = { width, height };
  const { framing, room, pose } = shelfOf(view);
  const upper = rowOf(framing, room, 0, MODEL_PLACES);
  const lower = rowOf(framing, room, 1, 3);

  it("keeps eight places above, from left to right, none in another", () => {
    expect(MODEL_PLACES).toBe(8);
    expect(upper.stands).toHaveLength(8);
    for (let i = 1; i < 8; i++) {
      const [before, after] = [upper.stands[i - 1], upper.stands[i]];
      expect(after.x - before.x).toBeGreaterThan(before.thickness);
    }
  });

  it("stands every book on its board and under the one above", () => {
    for (const [row, { stands }] of [upper, lower].entries()) {
      const { floor, ceiling } = room.rows[row];
      for (const stand of stands) {
        expect(stand.y).toBeCloseTo(-floor / 100);
        // The hem of the board above hangs before the top of the row.
        expect(stand.y + BOOK.height).toBeLessThan(-ceiling / 100 - 0.06);
      }
    }
  });

  it("keeps the plant from before the books: one put back would jump behind it", () => {
    // Anywhere a book can stand in a row, slid or not: from side to side of its niche.
    const niches = [upper, rowOf(framing, room, 1, MODEL_PLACES)].map(({ stands, left, right }) => {
      const spines = stands.map((stand) => spineRect(stand, pose, view));
      const { y, z } = stands[0]!;
      return {
        left: project(pose, view, [left, y, z]).x,
        right: project(pose, view, [right, y, z]).x,
        top: Math.min(...spines.map((spine) => spine.y)),
        bottom: Math.max(...spines.map((spine) => spine.y + spine.height)),
      };
    });
    const before = room.cards.filter((card) => card.piece === "plant" && card.plane === "front");
    const covering = before.filter((card) => {
      const seen = parsePath(card.d)
        .flat()
        .flatMap(([, ...numbers]) =>
          numbers.flatMap((x, i) =>
            i % 2 ? [] : [project(pose, view, [x / 100, -(numbers[i + 1] as number) / 100, (card.z + card.t) / 100])],
          ),
        );
      const [xs, ys] = [seen.map((point) => point.x), seen.map((point) => point.y)];
      return niches.some(
        (niche) =>
          Math.min(...xs) < niche.right &&
          Math.max(...xs) > niche.left &&
          Math.min(...ys) < niche.bottom &&
          Math.max(...ys) > niche.top,
      );
    });
    expect(before.length).toBeGreaterThan(0);
    expect(covering.map((card) => `${card.piece} ${card.paint}`)).toEqual([]);
  });

  it("has a spine wide enough to be read and hit", () => {
    for (const stand of [...upper.stands, ...lower.stands]) {
      expect(spineRect(stand, pose, view).width).toBeGreaterThanOrEqual(spine);
    }
  });

  it("starts inside the left upright, the first book leaning against it", () => {
    const first = upper.stands[0];
    expect(first.lean).toBeGreaterThan(0);
    const top = first.x - first.thickness / 2 - BOOK.height * Math.sin(first.lean);
    expect(top).toBeGreaterThanOrEqual(room.rows[0].left / 100 - 0.001);
  });

  it("slides as far as its last book needs, and not at all when all are in sight", () => {
    for (const row of [upper, lower]) {
      const last = row.stands.at(-1)!;
      const beyond = last.x + last.thickness / 2 - row.right;
      expect(row.slides).toBeGreaterThanOrEqual(Math.max(0, beyond));
      if (beyond < -0.05) expect(row.slides).toBe(0);
    }
  });
});

describe("the rows", () => {
  it("slide under the finger on a phone, and only there at first", () => {
    const [laptop, tablet, phone] = SCREENS.map((view) => {
      const { framing, room } = shelfOf(view);
      return rowOf(framing, room, 0, MODEL_PLACES).slides;
    });
    expect(laptop).toBe(0);
    expect(tablet).toBe(0);
    expect(phone).toBeGreaterThan(0.3);
  });

  it("slide once the visitor's books no longer fit", () => {
    const { framing, room } = shelfOf(SCREENS[0]);
    expect(rowOf(framing, room, 1, 0)).toMatchObject({ stands: [], slides: 0 });
    expect(rowOf(framing, room, 1, 30).slides).toBeGreaterThan(1);
  });

  it("hold the same place for a book however many follow it", () => {
    const { framing, room } = shelfOf(SCREENS[0]);
    expect(rowOf(framing, room, 1, 2).stands[1]).toEqual(rowOf(framing, room, 1, 9).stands[1]);
  });

  it("give each model its own thickness, with the same gap between them", () => {
    const { framing, room } = shelfOf(SCREENS[0]);
    const { stands } = rowOf(framing, room, 1, ["linen", "kraft", "linen"]);
    const [linen, kraft, last] = stands;
    expect(kraft.thickness).toBeCloseTo(linen.thickness * DESCRIPTIONS.kraft.thickness);
    const gap = (a: (typeof stands)[0], b: (typeof stands)[0]) => b.x - b.thickness / 2 - (a.x + a.thickness / 2);
    expect(gap(linen, kraft)).toBeCloseTo(gap(kraft, last));
    expect(gap(linen, kraft)).toBeGreaterThan(0.02);
  });
});
