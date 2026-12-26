import { describe, expect, it } from "vitest";
import { CLOSED_BOOK } from "@/book/closed-book";
import { constellationOf, COVER_STARS, NO_FIGURE, SQUARE, step } from "@/book/constellation";
import { pressedInto, waveOf, type Pressed } from "./gold";

const { figure: place, sheet, spine, title } = CLOSED_BOOK;
const none = { lines: [], scale: 1 };
const UNIT = place.side / SQUARE;
const onSheet = (at: number) => ({
  x: place.x + COVER_STARS[at].x * UNIT,
  y: place.y + COVER_STARS[at].y * UNIT,
});
const figure = constellationOf([0, 4, 7].reduce(step, NO_FIGURE));

const stars = (shapes: Pressed[]) => shapes.filter((shape) => shape.kind === "star");
const lines = (shapes: Pressed[]) => shapes.filter((shape) => shape.kind === "line");
const words = (shapes: Pressed[]) => shapes.filter((shape) => shape.kind === "text");

describe("what is pressed into the leather", () => {
  it("is the sixteen stars alone, blind, on a book never opened", () => {
    const shapes = pressedInto(null, none, none);
    expect(shapes).toHaveLength(16);
    expect(stars(shapes).every((star) => !star.metal)).toBe(true);
    expect(stars(shapes).map(({ x, y }) => ({ x, y }))).toEqual(COVER_STARS.map((_, at) => onSheet(at)));
    expect(stars(shapes)[0].magnitude).toBe(COVER_STARS[0].magnitude);
  });

  it("lays the figure's stars and lines in gold, and leaves the rest blind", () => {
    const shapes = pressedInto(figure, none, none);
    expect(stars(shapes)).toHaveLength(16);
    const gold = stars(shapes).filter((star) => star.metal);
    expect(gold.map(({ x, y }) => ({ x, y }))).toEqual([0, 4, 7].map(onSheet));
    // As large as the drawing lays them.
    expect(gold.every((star) => star.scale > stars(shapes).find((one) => !one.metal)!.scale)).toBe(true);
    expect(lines(shapes).map((line) => [line.from, line.to])).toEqual([
      [onSheet(0), onSheet(4)],
      [onSheet(4), onSheet(7)],
    ]);
    // A star is stamped over the lines that meet at it.
    expect(shapes.indexOf(lines(shapes)[1])).toBeLessThan(shapes.indexOf(gold[0]));
  });

  it("stamps the title below the figure, a line box to each line, as the page sets it", () => {
    const set = { lines: ["Summer in", "Bandung"], scale: 1 };
    const [first, second] = words(pressedInto(figure, set, none));
    const box = title.size * title.leading;
    expect(first).toMatchObject({ text: "Summer in", x: title.x, y: title.y - box / 2, size: title.size, turned: false, metal: true });
    expect(second.y).toBeCloseTo(title.y + box / 2);
    const small = words(pressedInto(figure, { lines: ["A"], scale: 0.5 }, none))[0];
    expect(small.size).toBeCloseTo(title.size / 2);
  });

  it("runs the title down the spine, in the middle of its longest panel", () => {
    const shapes = words(pressedInto(figure, none, { lines: ["Summer"], scale: 1 }));
    expect(shapes).toHaveLength(1);
    expect(shapes[0]).toMatchObject({ text: "Summer", turned: true, metal: true });
    expect(shapes[0].x).toBeCloseTo(sheet.spine.x + sheet.spine.width / 2);
    expect(shapes[0].y).toBeCloseTo((spine.title.from + spine.title.to) / 2);
    // Of two lines the first reads first: to the reader's right, across the spine.
    const [one, two] = words(pressedInto(figure, none, { lines: ["A", "B"], scale: 1 }));
    expect(one.x).toBeGreaterThan(two.x);
  });
});

describe("what the gilding's wave is told", () => {
  const waved = waveOf(figure);

  it("lays each line where the gold lies, from the share the wave sets out at to the one it leaves at", () => {
    const drawn = waved.filter((shape) => shape.kind === "line");
    const pressed = lines(pressedInto(figure, none, none));
    expect(drawn.map(({ from, to }) => [from, to])).toEqual(pressed.map(({ from, to }) => [from, to]).reverse());
    const [last, first] = drawn;
    expect(first.start).toBeCloseTo(0.02, 6);
    expect(last.end).toBeCloseTo(0.98, 6);
    expect(first.end).toBeCloseTo(last.start, 6);
  });

  it("reaches each star when the wave first does", () => {
    const stars = waved.filter((shape) => shape.kind === "star");
    expect(stars).toHaveLength(3);
    expect(Math.min(...stars.map((star) => star.at))).toBeCloseTo(0.02, 6);
    expect(Math.max(...stars.map((star) => star.at))).toBeCloseTo(0.98, 6);
    // Stars over lines, and each the later the sooner drawn: what the wave comes to first wins.
    expect(waved.findIndex((shape) => shape.kind === "star")).toBeGreaterThan(waved.findLastIndex((shape) => shape.kind === "line"));
    expect(stars.map((star) => star.at)).toEqual([...stars.map((star) => star.at)].sort((a, b) => b - a));
  });
});
