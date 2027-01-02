// A drawing as it is read from storage or from a file (docs/SECURITY.md, Input Validation):
// every range and every limit, and what lies beyond them refused.
import { describe, expect, it } from "vitest";
import { readItem, readPage } from "./schema";
import { DRAWING_STROKES, PAGE_POINTS, STROKE_POINTS, type Drawing, type Stroke } from "./types";

const pen: Stroke = { tool: "pen", width: 8, colour: "paper-ink", finish: "ink", points: [1000, 2000, 50, 1100, 2040, 60] };
const marker: Stroke = { tool: "marker", width: 40, colour: "ochre-light", points: [0, 0, 500, 0] };
const gold: Stroke = { tool: "gold", width: 12, finish: "gold", points: [-40, -40, 100] };
const eraser: Stroke = { tool: "eraser", width: 48, points: [1000, 2000] };

const drawing: Drawing = {
  kind: "drawing",
  id: "d",
  x: 540,
  y: 720,
  width: 300,
  height: 200,
  tilt: 0,
  frame: { x: 0, y: 0, width: 300, height: 200 },
  strokes: [pen, marker, gold, eraser],
  description: "A map of the harbour",
};

/** `count` places of a stroke of the pen. */
const long = (count: number): Stroke => ({ ...pen, points: Array.from({ length: count * 3 }, (_, at) => at % 3) });

describe("a drawing as it is read", () => {
  it("reads what was written, every kind of stroke among it", () => {
    expect(readItem(JSON.parse(JSON.stringify(drawing)))).toEqual({ ok: true, value: drawing });
  });

  it("drops a field it does not know, of the drawing and of a stroke", () => {
    const read = readItem({ ...drawing, onload: "x", strokes: [{ ...pen, html: "<b>" }] });
    expect(read).toEqual({ ok: true, value: { ...drawing, strokes: [pen] } });
  });

  it("reads a stroke of as many places as one may have", () => {
    expect(readItem({ ...drawing, strokes: [long(STROKE_POINTS)] }).ok).toBe(true);
  });

  it.each<[string, Partial<Record<keyof Drawing, unknown>>]>([
    ["no strokes at all", { strokes: [] }],
    ["too many strokes", { strokes: Array(DRAWING_STROKES + 1).fill(marker) }],
    ["a stroke too long", { strokes: [long(STROKE_POINTS + 1)] }],
    ["too many places in all", { strokes: Array(Math.ceil(60001 / STROKE_POINTS)).fill(long(STROKE_POINTS)) }],
    ["a tool there is none of", { strokes: [{ ...pen, tool: "spray" }] }],
    ["no places", { strokes: [{ ...pen, points: [] }] }],
    ["a place half given", { strokes: [{ ...pen, points: [1, 2] }] }],
    ["a place of the marker with a number to spare", { strokes: [{ ...marker, points: [1, 2, 3] }] }],
    ["a place that is no whole number", { strokes: [{ ...marker, points: [1.5, 2] }] }],
    ["a place that is no number", { strokes: [{ ...marker, points: ["1", 2] }] }],
    ["a place beyond the plane", { strokes: [{ ...marker, points: [1_000_001, 2] }] }],
    ["a pressure past all", { strokes: [{ ...pen, points: [1, 2, 101] }] }],
    ["a pressure below none", { strokes: [{ ...pen, points: [1, 2, -1] }] }],
    ["a line of no width", { strokes: [{ ...pen, width: 0 }] }],
    ["a line too wide", { strokes: [{ ...eraser, width: 2001 }] }],
    ["a colour that is none", { strokes: [{ ...marker, colour: "url(x)" }] }],
    ["a finish that is none", { strokes: [{ ...pen, finish: "bronze" }] }],
    ["gold of ink", { strokes: [{ ...gold, finish: "ink" }] }],
    ["strokes that are no list", { strokes: "all of them" }],
    ["a frame of no width", { frame: { x: 0, y: 0, width: 0, height: 10 } }],
    ["a frame beyond the plane", { frame: { x: 200_000, y: 0, width: 10, height: 10 } }],
    ["no frame", { frame: undefined }],
    ["a description too long", { description: "x".repeat(501) }],
    ["a place off the page", { x: -1 }],
    ["no height", { height: 0 }],
  ])("refuses %s", (_, change) => {
    expect(readItem({ ...drawing, ...change }).ok).toBe(false);
  });

  it("refuses a page with more places drawn on it than a page may hold", () => {
    const full = { ...drawing, strokes: Array(Math.floor(60000 / STROKE_POINTS)).fill(long(STROKE_POINTS)) };
    const page = (count: number) => ({
      id: "p",
      bookId: "b",
      paper: { kind: "plain", tone: "white" },
      items: Array.from({ length: count }, (_, at) => ({ ...full, id: `d${at}` })),
    });
    const fits = Math.floor(PAGE_POINTS / 60000);
    expect(readPage(page(fits)).ok).toBe(true);
    expect(readPage(page(fits + 1))).toEqual({ ok: false, at: "items" });
  });
});
