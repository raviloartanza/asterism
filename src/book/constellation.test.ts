import { describe, expect, it } from "vitest";
import { CLOSED_BOOK } from "./closed-book";
import {
  canOpen,
  constellationOf,
  COVER_STARS,
  crosses,
  NO_FIGURE,
  onRequest,
  SQUARE,
  startAt,
  step,
  takeBack,
  type Figure,
  type Point,
} from "./constellation";

/** A figure made by stepping to these stars one after another. */
const stepped = (...stars: number[]) => stars.reduce(step, NO_FIGURE);

const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
/** A distance in the figure's square, as a share of the cover's width (DESIGN.md, The Book). */
const ofCover = (length: number) => (length * CLOSED_BOOK.figure.side) / SQUARE / CLOSED_BOOK.width;

describe("the stars an unopened cover offers", () => {
  it("are sixteen whole places, numbered from the top down as a page is read", () => {
    expect(COVER_STARS).toHaveLength(16);
    for (const [at, star] of COVER_STARS.entries()) {
      expect(Number.isInteger(star.x) && Number.isInteger(star.y)).toBe(true);
      // None comes before a star that stands clearly above it.
      for (const later of COVER_STARS.slice(at + 1)) expect(later.y).toBeGreaterThan(star.y - 200);
    }
  });

  it("stand clear of each other: none closer than 15% of the cover's width", () => {
    for (const [i, a] of COVER_STARS.entries()) {
      for (const b of COVER_STARS.slice(i + 1)) expect(ofCover(apart(a, b))).toBeGreaterThanOrEqual(0.15);
    }
  });

  // DESIGN.md, Accessibility: closer than a control may stand, since the nearest one answers.
  it("are at least 38 px apart on a phone 360 px wide or wider", () => {
    for (const [i, a] of COVER_STARS.entries()) {
      for (const b of COVER_STARS.slice(i + 1)) {
        expect(ofCover(apart(a, b)) * CLOSED_BOOK.widthShare * 360).toBeGreaterThanOrEqual(38);
      }
    }
  });

  it("stand well inside the square, so that none is near the cover's edge", () => {
    for (const { x, y } of COVER_STARS) {
      expect(Math.min(x, y)).toBeGreaterThanOrEqual(60);
      expect(Math.max(x, y)).toBeLessThanOrEqual(SQUARE - 60);
    }
  });

  it("have no third on a line between two", () => {
    for (let i = 0; i < 16; i++) {
      for (let j = i + 1; j < 16; j++) {
        for (let k = j + 1; k < 16; k++) {
          const [a, b, c] = [COVER_STARS[i], COVER_STARS[j], COVER_STARS[k]];
          const twice = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
          // How far the middle star of the three stands from the line between the other two.
          const off = twice / Math.max(apart(a, b), apart(b, c), apart(a, c));
          expect(off, `${i}, ${j}, ${k}`).toBeGreaterThanOrEqual(30);
        }
      }
    }
  });
});

describe("joining", () => {
  it("starts at the first star, with no line yet", () => {
    expect(stepped(4)).toMatchObject({ joined: [4], lines: [], end: 4 });
  });

  it("lays a line from the end to the next star, which is then the end", () => {
    expect(stepped(4, 1, 7)).toMatchObject({
      joined: [4, 1, 7],
      lines: [
        [4, 1],
        [1, 7],
      ],
      end: 7,
    });
  });

  it("does nothing on a step to the end itself", () => {
    const figure = stepped(4, 1);
    expect(step(figure, 1)).toBe(figure);
  });

  it("closes a shape by a step to a star that is joined already", () => {
    expect(stepped(4, 1, 7, 4)).toMatchObject({
      joined: [4, 1, 7],
      lines: [
        [4, 1],
        [1, 7],
        [7, 4],
      ],
      end: 4,
    });
  });

  it("only moves the end where the line lies already, in either direction", () => {
    const figure = stepped(4, 1, 7);
    const back = step(figure, 1);
    expect(back.lines).toEqual(figure.lines);
    expect(back.end).toBe(1);
    expect(step(back, 7).lines).toEqual(figure.lines);
  });

  it("may start again from any joined star, so that a figure branches", () => {
    const branch = step(startAt(stepped(4, 1, 7), 1), 9);
    expect(branch.lines).toEqual([
      [4, 1],
      [1, 7],
      [1, 9],
    ]);
    expect(branch.end).toBe(9);
  });

  it("starts nowhere else than at a joined star", () => {
    const figure = stepped(4, 1);
    expect(startAt(figure, 9)).toBe(figure);
    expect(startAt(figure, 1)).toBe(figure);
  });

  it("takes twelve stars and no more, though lines between them are still laid", () => {
    const twelve = stepped(0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11);
    expect(step(twelve, 12)).toBe(twelve);
    expect(step(twelve, 0).lines).toHaveLength(12);
    expect(step(twelve, 0).joined).toHaveLength(12);
  });

  it("takes back the last step, one by one, to nothing", () => {
    const figure = stepped(4, 1, 7, 4);
    expect(takeBack(figure)).toEqual(stepped(4, 1, 7));
    expect(takeBack(takeBack(figure))).toEqual(stepped(4, 1));
    expect(takeBack(takeBack(takeBack(takeBack(figure))))).toBe(NO_FIGURE);
    expect(takeBack(NO_FIGURE)).toBe(NO_FIGURE);
  });

  it("takes back a branch to the star it started from", () => {
    const branch = step(startAt(stepped(4, 1, 7), 1), 9);
    expect(takeBack(branch)).toMatchObject({ joined: [4, 1, 7], end: 1 });
  });

  it("may be ended from the third star on", () => {
    expect([NO_FIGURE, stepped(4), stepped(4, 1)].map(canOpen)).toEqual([false, false, false]);
    expect(canOpen(stepped(4, 1, 7))).toBe(true);
  });

  it("gives the figure as the book keeps it: its stars, and lines between them", () => {
    const made = constellationOf(stepped(4, 1, 7, 4));
    expect(made.stars).toEqual([4, 1, 7].map((at) => ({ x: COVER_STARS[at].x, y: COVER_STARS[at].y })));
    expect(made.lines).toEqual([
      [0, 1],
      [1, 2],
      [2, 0],
    ]);
  });
});

describe("a figure made on request", () => {
  /** A repeatable chance, stirred first: the first numbers after a small seed are small. */
  const seeded = (seed: number) => {
    const next = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
    for (let at = 0; at < 8; at++) next();
    return next;
  };

  const figureOf = (seed: number, before?: Figure) => onRequest(seeded(seed), before).reduce(step, NO_FIGURE);

  const lines = (figure: Figure) =>
    figure.lines.map(([a, b]) => [Math.min(a, b), Math.max(a, b)].join("-")).sort();

  it("has 5 to 8 stars, and no two lines that cross", () => {
    const counts = new Set<number>();
    for (let seed = 1; seed <= 400; seed++) {
      const figure = figureOf(seed);
      counts.add(figure.joined.length);
      expect(figure.joined.length).toBeGreaterThanOrEqual(5);
      expect(figure.joined.length).toBeLessThanOrEqual(8);
      for (const [i, [a, b]] of figure.lines.entries()) {
        for (const [c, d] of figure.lines.slice(i + 1)) {
          const meet = a === c || a === d || b === c || b === d;
          const cross = crosses(COVER_STARS[a], COVER_STARS[b], COVER_STARS[c], COVER_STARS[d]);
          expect(!meet && cross, `seed ${seed}: ${a}-${b} and ${c}-${d}`).toBe(false);
        }
      }
    }
    expect([...counts].sort()).toEqual([5, 6, 7, 8]);
  });

  it("gives another when asked again", () => {
    for (let seed = 1; seed <= 100; seed++) {
      const first = figureOf(seed);
      expect(lines(figureOf(seed, first))).not.toEqual(lines(first));
    }
  });

  it("still gives one when chance never changes", () => {
    for (const fixed of [0, 0.5, 0.999999]) {
      const figure = onRequest(() => fixed).reduce(step, NO_FIGURE);
      expect(figure.joined.length).toBeGreaterThanOrEqual(5);
      expect(lines(onRequest(() => fixed, figure).reduce(step, NO_FIGURE))).not.toEqual(lines(figure));
    }
  });
});

describe("whether two lines cross", () => {
  const at = (x: number, y: number) => ({ x, y });
  it("is true where they pass through each other, and not where they only reach toward", () => {
    expect(crosses(at(0, 0), at(10, 10), at(0, 10), at(10, 0))).toBe(true);
    expect(crosses(at(0, 0), at(10, 10), at(20, 0), at(11, 10))).toBe(false);
    expect(crosses(at(0, 0), at(10, 0), at(0, 5), at(10, 5))).toBe(false);
  });
});
