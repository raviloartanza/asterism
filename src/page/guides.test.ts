// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { newTextBox } from "@/book/new";
import { bounds } from "./geometry";
import { FREE, guideTilt, guideMove, guidesOf, lean } from "./guides";

// next/font is a step of the build; here a family name is enough.
vi.mock("./typefaces", () => ({ fontOf: () => "44px serif" }));

const box = (x: number, y: number, more: object = {}) => ({
  ...newTextBox({ id: "a", x, y, width: 200, text: "a", lines: ["a"] }),
  ...more,
});
const plain = { kind: "plain", tone: "white" } as const;
const lined = { kind: "lined", tone: "white" } as const;
const mouse = { hold: 8, release: 12 };

describe("leaning onto a line (DESIGN.md, Effects: Guide line)", () => {
  it("holds within 8 units and lets go past 12", () => {
    expect(lean([532], [540], null, mouse)).toEqual({ by: 8, at: 540 });
    expect(lean([531], [540], null, mouse)).toBeNull();
    // Once held, it stays a little longer.
    expect(lean([529], [540], 540, mouse)).toEqual({ by: 11, at: 540 });
    expect(lean([527], [540], 540, mouse)).toBeNull();
  });

  it("takes the nearest of the lines, by the nearest of the box's edges and middle", () => {
    expect(lean([100, 200, 300], [204, 298], null, mouse)).toEqual({ by: -2, at: 298 });
  });
});

describe("what a moved item meets", () => {
  const page = { others: [box(300, 1000)], paper: plain };

  it("is the middle of the page both ways, its margins, and other items", () => {
    const { x, y } = guidesOf(page);
    expect(x).toEqual(expect.arrayContaining([540, 72, 1008, 200, 300, 400]));
    expect(y).toEqual(expect.arrayContaining([720, 72, 1368, 1000]));
  });

  it("leans the box onto them and says where the lines stand", () => {
    const next = guideMove(box(545, 716), page, FREE, mouse);
    expect([next.box.x, next.box.y]).toEqual([540, 720]);
    expect(next.held).toMatchObject({ x: 540, y: 720 });
    const beside = guideMove(box(305, 400), page, FREE, mouse);
    expect(beside.box.x).toBe(300);
    expect(beside.held).toMatchObject({ x: 300, y: null });
  });

  it("follows the paper's lines first on lined paper, and draws none of its own there", () => {
    const next = guideMove(box(545, 716), { others: [], paper: lined }, FREE, mouse);
    expect(next.held.y).toBeNull();
    // Whatever is near the middle of the page, only a line of the paper may hold it upward or down.
    const at = guideMove(box(400, 729), { others: [], paper: lined }, FREE, mouse).box;
    expect(Math.abs(bounds(at).top - bounds(box(400, 729)).top)).toBeLessThanOrEqual(12);
  });
});

describe("tilting", () => {
  it("leans at level, at the diagonal, and upright", () => {
    expect(guideTilt(2, FREE.tilt)).toBe(0);
    expect(guideTilt(43, FREE.tilt)).toBe(45);
    expect(guideTilt(-92, FREE.tilt)).toBe(-90);
    expect(guideTilt(10, FREE.tilt)).toBe(10);
    expect(guideTilt(4, 0)).toBe(0);
    expect(guideTilt(6, 0)).toBe(6);
  });
});
