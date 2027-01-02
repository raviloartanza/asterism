// A drawing (DESIGN.md, Drawing): its strokes lie in a plane of its own, so that moving,
// tilting, and enlarging it never rewrite them, and the eraser takes away exactly what it
// passes over, of the strokes that were there before it.
import { describe, expect, it } from "vitest";
import { applyCommand } from "./commands";
import { drawingOf, drawnOn, erased, inkOf, linesLeft, nearlyFull, planeOf, recoloured, refinished, rewidened, rubbedOut, shareWithin, withStrokes } from "./drawing";
import { newBook } from "./new";
import { readItem } from "./schema";
import { STROKE_POINTS, type Drawing, type Stroke } from "./types";

/** A stroke of the pen through places given in page units, borne on evenly. */
const pen = (places: [number, number][], width = 8): Stroke => ({
  tool: "pen",
  width,
  colour: "paper-ink",
  finish: "ink",
  points: places.flatMap(([x, y]) => [x * 10, y * 10, 50]),
});
const marker = (places: [number, number][], width = 40): Stroke => ({
  tool: "marker",
  width,
  colour: "ochre-light",
  points: places.flatMap(([x, y]) => [x * 10, y * 10]),
});
const eraser = (places: [number, number][], width = 48): Stroke => ({
  tool: "eraser",
  width,
  points: places.flatMap(([x, y]) => [x * 10, y * 10]),
});
/** A straight line from one place to another, a place every two units. */
const run = (from: [number, number], to: [number, number]): [number, number][] => {
  const steps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 2);
  return Array.from({ length: steps + 1 }, (_, at) => [
    Math.round((from[0] + ((to[0] - from[0]) * at) / steps) * 10) / 10,
    Math.round((from[1] + ((to[1] - from[1]) * at) / steps) * 10) / 10,
  ]);
};
/** What the drawing's box covers of the page, unturned. */
const covers = (drawing: Drawing) => ({
  left: drawing.x - drawing.width / 2,
  top: drawing.y - drawing.height / 2,
  right: drawing.x + drawing.width / 2,
  bottom: drawing.y + drawing.height / 2,
});
/** The places of a stroke where they lie on the page. */
const onPage = (drawing: Drawing, at: number) => {
  const plane = planeOf(drawing);
  const { points, tool } = drawing.strokes[at];
  const stride = tool === "pen" || tool === "gold" ? 3 : 2;
  const places: number[][] = [];
  for (let i = 0; i < points.length; i += stride) places.push(plane.toPage(points[i] / 10, points[i + 1] / 10));
  return places;
};

describe("a new drawing", () => {
  it("covers its ink, and its strokes lie where the hand drew them", () => {
    const drawing = drawingOf("d", [pen([[100, 200], [300, 200]])]);
    const box = covers(drawing);
    expect(box.left).toBeCloseTo(96, 0);
    expect(box.right).toBeCloseTo(304, 0);
    expect(box.top).toBeCloseTo(196, 0);
    expect(box.bottom).toBeCloseTo(204, 0);
    expect(onPage(drawing, 0)).toEqual([[100, 200], [300, 200]]);
    expect(drawing).toMatchObject({ kind: "drawing", id: "d", tilt: 0, description: "" });
    expect(readItem(drawing).ok).toBe(true);
  });

  it("covers a dot", () => {
    const drawing = drawingOf("d", [pen([[50, 60]], 12)]);
    expect(drawing.width).toBeCloseTo(12, 0);
    expect(drawing.height).toBeCloseTo(12, 0);
    expect(drawing.x).toBeCloseTo(50, 0);
    expect(drawing.y).toBeCloseTo(60, 0);
  });
});

describe("a stroke more", () => {
  it("leaves the ink that was there where it was, and the box grows round both", () => {
    const first = drawingOf("d", [pen([[100, 200], [300, 200]])]);
    const both = withStrokes(first, [pen([[500, 700], [520, 900]])]);
    expect(both.strokes[0]).toBe(first.strokes[0]);
    expect(onPage(both, 0)).toEqual([[100, 200], [300, 200]]);
    expect(onPage(both, 1)).toEqual([[500, 700], [520, 900]]);
    expect(covers(both).left).toBeCloseTo(96, 0);
    expect(covers(both).bottom).toBeCloseTo(904, 0);
  });

  it("lands where it is drawn on a drawing moved, enlarged, and tilted since, and is as wide there", () => {
    const first = drawingOf("d", [pen([[100, 200], [300, 200]])]);
    const moved: Drawing = { ...first, x: 600, y: 800, width: first.width * 2, height: first.height * 2, tilt: 90 };
    const both = withStrokes(moved, [pen([[400, 500], [440, 500]], 16)]);
    for (const [at, want] of [[0, [400, 500]], [1, [440, 500]]] as const) {
      expect(onPage(both, 1)[at][0]).toBeCloseTo(want[0], 0);
      expect(onPage(both, 1)[at][1]).toBeCloseTo(want[1], 0);
    }
    expect(both.strokes[1].width * planeOf(both).scale).toBeCloseTo(16, 2);
    // What was there has not moved.
    onPage(both, 0).forEach(([x, y], at) => {
      expect(x).toBeCloseTo(onPage(moved, 0)[at][0], 1);
      expect(y).toBeCloseTo(onPage(moved, 0)[at][1], 1);
    });
    expect(readItem(both).ok).toBe(true);
  });
});

describe("the eraser", () => {
  const line = () => drawingOf("d", [pen(run([100, 200], [500, 200]))]);

  it("takes the middle out of a line and leaves both ends", () => {
    const left = erased(line(), eraser([[300, 150], [300, 250]]))!;
    const pieces = linesLeft(left);
    expect(pieces).toHaveLength(2);
    const plane = planeOf(left);
    const ends = pieces.map(({ points }) => [plane.toPage(points[0], points[1])[0], plane.toPage(points.at(-2)!, points.at(-1)!)[0]]);
    // Cut where the eraser's edge was, 24 units to either side of its way.
    expect(ends[0][1]).toBeGreaterThan(270);
    expect(ends[0][1]).toBeLessThan(278);
    expect(ends[1][0]).toBeGreaterThan(322);
    expect(ends[1][0]).toBeLessThan(330);
    expect(covers(left).left).toBeCloseTo(96, 0);
    expect(covers(left).right).toBeCloseTo(504, 0);
    expect(readItem(left).ok).toBe(true);
  });

  it("leaves a frame round what is left", () => {
    const left = erased(line(), eraser([[400, 200], [560, 200]]))!;
    expect(covers(left).right).toBeLessThan(380);
    expect(covers(left).right).toBeGreaterThan(372);
    expect(covers(left).left).toBeCloseTo(96, 0);
    expect(onPage(left, 0)[0]).toEqual([100, 200]);
  });

  it("takes a side of a broad line and leaves the other", () => {
    const broad = drawingOf("d", [marker(run([100, 300], [400, 300]), 80)]);
    const left = erased(broad, eraser([[60, 260], [440, 260]], 60))!;
    expect(covers(left).top).toBeGreaterThan(286);
    expect(covers(left).top).toBeLessThan(296);
    expect(covers(left).bottom).toBeCloseTo(340, 0);
  });

  it("gives nothing back where nothing is left", () => {
    expect(erased(line(), eraser(run([90, 200], [520, 200])))).toBeNull();
  });

  it("changes nothing where it meets no ink", () => {
    expect(erased(line(), eraser([[300, 500], [320, 500]]))).toBeUndefined();
    const cut = erased(line(), eraser([[300, 150], [300, 250]]))!;
    // Nor where what it passes over is gone already.
    expect(erased(cut, eraser([[300, 180], [300, 220]], 16))).toBeUndefined();
  });

  it("drops a stroke it has taken whole, and itself with it where it met no other", () => {
    const two = withStrokes(line(), [pen([[800, 900], [820, 900]])]);
    const left = erased(two, eraser([[800, 900], [820, 900]], 60))!;
    expect(left.strokes.map((stroke) => stroke.tool)).toEqual(["pen"]);
    expect(covers(left).right).toBeCloseTo(504, 0);
  });

  it("does not take what is drawn after it", () => {
    const cut = erased(line(), eraser([[300, 150], [300, 250]]))!;
    const again = withStrokes(cut, [pen(run([300, 180], [300, 220]))]);
    expect(linesLeft(again)).toHaveLength(3);
  });

  it("takes the place it passes over on a drawing enlarged and tilted", () => {
    const first = line();
    const turned: Drawing = { ...first, width: first.width * 2, height: first.height * 2, tilt: 90 };
    // The line stands upright now, 816 units long, about the same middle.
    const left = erased(turned, eraser([[turned.x - 40, turned.y], [turned.x + 40, turned.y]]))!;
    expect(linesLeft(left)).toHaveLength(2);
  });
});

describe("the pieces a press is met by", () => {
  const first = () => drawingOf("d", [pen([[100, 100], [200, 100]]), pen([[100, 300], [200, 300]])]);

  // The flat page draws one path for each, and builds anew only those that are new.
  it("are the very ones of before for a line that nothing has taken from since", () => {
    const before = linesLeft(first());
    const drawing = first();
    const pieces = linesLeft(drawing);
    const more = linesLeft(withStrokes(drawing, [pen([[100, 500], [200, 500]])]));
    expect(more).toHaveLength(3);
    expect(more[0]).toBe(pieces[0]);
    expect(more[1]).toBe(pieces[1]);
    expect(before[0]).not.toBe(pieces[0]);
  });

  it("are found anew for a line an eraser has since passed over", () => {
    const drawing = first();
    const pieces = linesLeft(drawing);
    const left = linesLeft(erased(drawing, eraser([[150, 50], [150, 150]]))!);
    expect(left).toHaveLength(3);
    expect(left[0]).not.toBe(pieces[0]);
  });
});

describe("a drawing afterwards", () => {
  const all = () =>
    withStrokes(drawingOf("d", [pen([[100, 100], [200, 100]])]), [
      marker([[100, 200], [200, 200]]),
      { tool: "gold", width: 12, finish: "gold", points: [1000, 3000, 50, 2000, 3000, 50] },
    ]);

  it("changes the colour of its pen and marker strokes, not of its gold", () => {
    const red = recoloured(all(), "rubric");
    expect(red.strokes.map((stroke) => ("colour" in stroke ? stroke.colour : "none"))).toEqual(["rubric", "rubric", "none"]);
  });

  it("turns its pen strokes into foil and back", () => {
    const foil = refinished(all(), "silver");
    expect(foil.strokes.map((stroke) => ("finish" in stroke ? stroke.finish : "none"))).toEqual(["silver", "none", "gold"]);
    expect(refinished(foil, "ink").strokes[0]).toMatchObject({ finish: "ink" });
  });

  it("makes every stroke wider by the same share, and its box with them, the ink not moving", () => {
    const before = all();
    const wide = rewidened(before, 2);
    expect(wide.strokes.map((stroke) => stroke.width)).toEqual([16, 80, 24]);
    expect(covers(wide).left).toBeLessThan(covers(before).left - 10);
    expect(onPage(wide, 0)).toEqual(onPage(before, 0));
  });
});

describe("how full a drawing is", () => {
  it("is not nearly full with a few strokes, and is once a third of its places are taken", () => {
    const few = drawingOf("d", [pen([[1, 1], [2, 2]])]);
    expect(nearlyFull(few)).toBe(false);
    const long = pen(Array.from({ length: STROKE_POINTS }, (_, at) => [10 + (at % 100), 10 + Math.floor(at / 100)]));
    expect(nearlyFull({ ...few, strokes: Array(5).fill(long) })).toBe(true);
  });
});

describe("a stroke on a page", () => {
  const book = () => {
    let next = 0;
    return newBook({ title: "", now: 0, makeId: () => `id${next++}` });
  };
  const line = pen([[100, 200], [300, 200]]);

  it("begins a drawing, and the next joins it, each a step to take back", () => {
    const start = book();
    const page = start.pages[0];
    const first = drawnOn(page, undefined, [line], () => "d1");
    expect(first).toMatchObject({ id: "d1", command: { type: "add-item", pageId: page.id } });
    const one = applyCommand(start, first.command).book;
    const second = drawnOn(one.pages[0], first.id, [pen([[100, 300], [300, 300]])], () => "d2");
    expect(second).toMatchObject({ id: "d1", command: { type: "change-item" } });
    const two = applyCommand(one, second.command);
    expect(two.book.pages[0].items).toHaveLength(1);
    expect((two.book.pages[0].items[0] as Drawing).strokes).toHaveLength(2);
    expect(applyCommand(two.book, two.undo!).book.pages[0].items).toEqual(one.pages[0].items);
  });

  it("begins another drawing where the one it was in is gone, or full", () => {
    const start = book();
    expect(drawnOn(start.pages[0], "gone", [line], () => "d2").id).toBe("d2");
    const long = pen(Array.from({ length: STROKE_POINTS }, (_, at) => [10 + (at % 100), 10 + Math.floor(at / 100)]));
    const full = { ...drawingOf("d1", [line]), strokes: Array(5).fill(long) };
    expect(drawnOn({ ...start.pages[0], items: [full] }, "d1", [line], () => "d2").id).toBe("d2");
  });

  it("of the eraser takes from every drawing it meets, in one step", () => {
    const start = book();
    const page = {
      ...start.pages[0],
      items: [
        drawingOf("a", [pen(run([100, 200], [500, 200]))]),
        drawingOf("b", [pen(run([300, 100], [300, 400]))]),
        drawingOf("c", [pen([[900, 900], [920, 900]])]),
        drawingOf("d", [pen([[300, 200], [304, 200]])]),
      ],
    };
    const full = { ...start, pages: [page, ...start.pages.slice(1)] };
    const command = rubbedOut(page, [eraser([[300, 180], [300, 220]])])!;
    expect(command.type).toBe("batch");
    const done = applyCommand(full, command);
    // The third is not met, and of the fourth nothing is left.
    expect(done.book.pages[0].items.map((item) => item.id)).toEqual(["a", "b", "c"]);
    expect(done.book.pages[0].items[2]).toBe(page.items[2]);
    expect(applyCommand(done.book, done.undo!).book.pages[0].items).toEqual(page.items);
    expect(rubbedOut(page, [eraser([[700, 100], [720, 100]])])).toBeNull();
  });
});

describe("what a drawing's lines can be given", () => {
  const drawn = pen([[100, 200], [300, 200]]);
  const marked: Stroke = { tool: "marker", width: 40, colour: "ochre", points: [1000, 3000, 3000, 3000] };
  const leafed: Stroke = { tool: "gold", width: 12, finish: "gold", points: [1000, 4000, 50, 3000, 4000, 50] };

  it("is a colour and a finish: of the latest pen line, else of the latest marker", () => {
    const first = drawingOf("d", [marked, drawn, leafed]);
    expect(inkOf(first)).toEqual({ colour: "paper-ink", finish: "ink", pen: true });
    expect(inkOf(drawingOf("d", [marked, leafed]))).toEqual({ colour: "ochre", finish: "ink", pen: false });
    // Foil of the gold tool has neither: its metal is its own.
    expect(inkOf(drawingOf("d", [leafed]))).toBeNull();
  });

  it("is a width within what a line may be, all lines by the same share", () => {
    const drawing = drawingOf("d", [drawn, marked]);
    expect(shareWithin(drawing, 1.25)).toBe(1.25);
    expect(shareWithin(drawing, 100)).toBeCloseTo(240 / 40);
    expect(shareWithin(drawing, 0.01)).toBeCloseTo(2 / drawn.width);
    // One that is past a bound already is not pulled back by a step the other way.
    const wide = rewidened(drawing, 6);
    expect(shareWithin(wide, 1.25)).toBeCloseTo(1);
  });
});
