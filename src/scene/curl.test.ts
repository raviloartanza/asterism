import { describe, expect, it } from "vitest";
import { bendPoint, foldFor, follow, newBent, newFold, pathAt, type Sheet } from "./curl";

const sheet: Sheet = { width: 1, height: 4 / 3, gutter: 0.008 };
const reach = sheet.gutter + sheet.width;

const bent = (cornerY: number, x: number, y: number, target: { x: number; y: number }) =>
  bendPoint(foldFor(sheet, cornerY, target, newFold()), x, y, newBent());

const grid = () => {
  const points: [number, number][] = [];
  for (let i = 0; i <= 20; i++) {
    for (let j = 0; j <= 20; j++) {
      points.push([sheet.gutter + (sheet.width * i) / 20, (sheet.height * j) / 20]);
    }
  }
  return points;
};

describe("the bending sheet", () => {
  it("lies flat on its own side before the turn", () => {
    for (const [x, y] of grid()) {
      const point = bent(0, x, y, { x: reach, y: 0 });
      expect([point.x, point.y, point.z]).toEqual([x, y, 0]);
      expect([point.nx, point.ny, point.nz]).toEqual([0, 0, 1]);
    }
  });

  it("lies flat on the other side after it, mirrored about the spine", () => {
    for (const [x, y] of grid()) {
      const point = bent(0, x, y, pathAt(sheet, 0, 1));
      expect(point.x).toBeCloseTo(-x, 9);
      expect(point.y).toBeCloseTo(y, 9);
      expect(point.z).toBeCloseTo(0, 9);
      expect(point.nz).toBeCloseTo(-1, 9);
    }
  });

  it.each([
    [0, { x: 0.7, y: 0.2 }],
    [0, { x: 0.2, y: 0.35 }],
    [0, { x: -0.5, y: 0.15 }],
    [sheet.height, { x: 0.4, y: 1.0 }],
    [sheet.height, { x: -0.8, y: 1.2 }],
  ])("takes the held corner to the pointer (corner %d to %o)", (cornerY, target) => {
    const corner = bent(cornerY, reach, cornerY, target);
    expect(corner.x).toBeCloseTo(target.x, 6);
    expect(corner.y).toBeCloseTo(target.y, 6);
  });

  it("never lets the corner leave the reach of the spine", () => {
    for (const target of [{ x: -3, y: -1 }, { x: 0, y: 4 }, { x: 0.5, y: -2 }, { x: 2, y: 0.3 }]) {
      const corner = bent(0, reach, 0, target);
      expect(Math.hypot(corner.x, corner.y)).toBeLessThanOrEqual(reach + 1e-6);
      expect(Math.hypot(corner.x, corner.y - sheet.height)).toBeLessThanOrEqual(
        Math.hypot(reach, sheet.height) + 1e-6,
      );
    }
  });

  it("stays bound at the spine while it turns", () => {
    for (let t = 0; t <= 1; t += 0.05) {
      for (let y = 0; y <= sheet.height; y += sheet.height / 8) {
        const point = bent(0, sheet.gutter, y, pathAt(sheet, 0, t));
        expect(Math.abs(point.x)).toBeLessThanOrEqual(sheet.gutter + 1e-6);
        expect(point.z).toBeLessThan(sheet.gutter * 2);
      }
    }
  });

  it("bends without stretching the paper", () => {
    const step = 0.004;
    for (const t of [0.15, 0.35, 0.5, 0.65, 0.85]) {
      const target = pathAt(sheet, 0, t);
      const fold = foldFor(sheet, 0, target, newFold());
      for (let x = sheet.gutter; x < reach - step; x += 0.05) {
        for (let y = 0; y < sheet.height - step; y += 0.07) {
          const a = bendPoint(fold, x, y, newBent());
          for (const [dx, dy] of [
            [step, 0],
            [0, step],
          ]) {
            const b = bendPoint(fold, x + dx, y + dy, newBent());
            const length = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
            expect(length).toBeLessThanOrEqual(step * 1.01 + 0.0001);
            expect(length).toBeGreaterThan(step * 0.95 - 0.0001);
          }
        }
      }
    }
  });

  it("gives each point a unit normal and says how far round the curl it is", () => {
    const fold = foldFor(sheet, 0, pathAt(sheet, 0, 0.5), newFold());
    let curled = 0;
    for (const [x, y] of grid()) {
      const point = bendPoint(fold, x, y, newBent());
      expect(Math.hypot(point.nx, point.ny, point.nz)).toBeCloseTo(1, 9);
      expect(point.round).toBeGreaterThanOrEqual(0);
      expect(point.round).toBeLessThanOrEqual(1);
      if (point.round > 0.1 && point.round < 0.9) curled++;
    }
    expect(curled).toBeGreaterThan(20);
    expect(fold.strength).toBeGreaterThan(0.9);
  });

  it("turns along a path that lifts the corner toward the middle of the page", () => {
    expect(pathAt(sheet, 0, 0)).toEqual({ x: reach, y: 0 });
    expect(pathAt(sheet, 0, 0.5).y).toBeGreaterThan(0.15);
    expect(pathAt(sheet, sheet.height, 0.5).y).toBeLessThan(sheet.height - 0.15);
  });
});

describe("a held corner", () => {
  it("closes on the pointer, and says when nothing is left to move", () => {
    const at = { x: 1, y: 0 };
    const goal = { x: 0.5, y: 0.2 };
    expect(follow(at, goal, 0.8)).toBe(true);
    expect(at.x).toBeCloseTo(0.6);
    expect(at.y).toBeCloseTo(0.16);
    let frames = 1;
    while (follow(at, goal, 0.8)) frames++;
    expect(frames).toBeLessThan(10);
    expect(at).toEqual(goal);
  });
});
