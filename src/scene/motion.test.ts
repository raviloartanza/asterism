import { describe, expect, it } from "vitest";
import { createFollower, shineAt, sway, tiltFor, toward, TILT_MAX } from "./motion";

const window_ = { width: 1440, height: 900 };
const book = { left: 494, top: 144, width: 453, height: 612 };
const middle = { x: book.left + book.width / 2, y: book.top + book.height / 2 };

describe("what the pointer asks of the closed book", () => {
  it("is nothing over its middle, and more the farther off, never past one", () => {
    expect(toward(middle, book, window_)).toEqual({ x: 0, y: 0 });
    const right = toward({ x: middle.x + 200, y: middle.y }, book, window_);
    expect(right.x).toBeGreaterThan(0);
    expect(right.y).toBe(0);
    expect(toward({ x: middle.x + 400, y: middle.y }, book, window_).x).toBeGreaterThan(right.x);
    for (const [x, y] of [
      [0, 0],
      [1440, 900],
      [5000, -5000],
    ]) {
      const at = toward({ x, y }, book, window_);
      expect(Math.hypot(at.x, at.y)).toBeLessThanOrEqual(1 + 1e-9);
    }
  });

  it("tilts the face toward the pointer, by six degrees at most", () => {
    expect(TILT_MAX).toBeCloseTo((6 * Math.PI) / 180);
    expect(tiltFor({ x: 1, y: 0 })).toEqual({ x: 0, y: TILT_MAX });
    // Up and to the left: the face turns up and to the left.
    const tilt = tiltFor({ x: -0.6, y: -0.8 });
    expect(tilt.x).toBeLessThan(0);
    expect(tilt.y).toBeLessThan(0);
    expect(Math.hypot(tilt.x, tilt.y)).toBeCloseTo(TILT_MAX);
  });
});

describe("the weight of the book", () => {
  it("starts gently, comes to where it is sent without passing it, and then rests", () => {
    const follower = createFollower(120);
    follower.aim(1, 0);
    let last = 0;
    let first = 0;
    for (let frame = 0; frame < 200; frame++) {
      follower.step(16);
      expect(follower.x).toBeGreaterThanOrEqual(last);
      expect(follower.x).toBeLessThanOrEqual(1);
      if (frame === 0) first = follower.x;
      last = follower.x;
    }
    // Weight: the first frame moves less than a tenth of what is left.
    expect(first).toBeLessThan(0.05);
    expect(follower.x).toBe(1);
    expect(follower.resting).toBe(true);
  });

  it("goes where the time takes it, however the frames fall", () => {
    const fine = createFollower(120);
    const coarse = createFollower(120);
    fine.aim(1, -1);
    coarse.aim(1, -1);
    for (let at = 0; at < 24; at++) fine.step(10);
    for (let at = 0; at < 4; at++) coarse.step(60);
    expect(coarse.x).toBeCloseTo(fine.x, 1);
    expect(coarse.y).toBeCloseTo(fine.y, 1);
  });

  it("can be put somewhere at once", () => {
    const follower = createFollower(120);
    follower.put(0.5, 0.25);
    expect([follower.x, follower.y, follower.resting]).toEqual([0.5, 0.25, true]);
  });
});

describe("the one sway on arriving by touch", () => {
  it("leaves rest, goes up and to the left, and comes back to it", () => {
    expect(sway(0)).toEqual({ x: 0, y: 0 });
    expect(sway(1)).toEqual({ x: 0, y: 0 });
    const far = sway(0.35);
    expect(far.x).toBeLessThan(-0.3);
    expect(far.y).toBeLessThan(-0.2);
    for (let at = 0; at <= 20; at++) {
      const point = sway(at / 20);
      expect(Math.hypot(point.x, point.y)).toBeLessThanOrEqual(1);
    }
  });
});

describe("what a frame asks of the movement", () => {
  it("is written where it is given, so that a frame allocates nothing", () => {
    const into = { x: 0, y: 0 };
    expect(tiltFor({ x: 1, y: 0 }, into)).toBe(into);
    expect(into).toEqual({ x: 0, y: TILT_MAX });
    expect(sway(0.5, into)).toBe(into);
    expect(into.x).toBeLessThan(0);
    expect(sway(1, into)).toEqual({ x: 0, y: 0 });
  });
});

describe("the light over a title just written", () => {
  it("runs from the spine to past the fore edge, rising and falling on its way", () => {
    expect(shineAt(0).glow).toBe(0);
    expect(shineAt(1).glow).toBeCloseTo(0);
    expect(shineAt(0).across).toBeLessThan(0);
    expect(shineAt(1).across).toBeGreaterThan(1);
    expect(shineAt(0.5).glow).toBeCloseTo(1);
    let last = -Infinity;
    for (let at = 0; at <= 20; at++) {
      const { across } = shineAt(at / 20);
      expect(across).toBeGreaterThanOrEqual(last);
      last = across;
    }
  });

  it("is written where it is given, so that a frame allocates nothing", () => {
    const into = { across: 0, glow: 0 };
    expect(shineAt(0.3, into)).toBe(into);
    expect(into.glow).toBeGreaterThan(0);
  });
});
