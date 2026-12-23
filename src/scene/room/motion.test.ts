import { describe, expect, it } from "vitest";
import { lag, parallax, sway, SWAYS } from "./motion";

const DEGREE = Math.PI / 180;

describe("what moves while the room rests", () => {
  it("sways what hangs by under 2 degrees, each to its own time", () => {
    for (const name of Object.keys(SWAYS) as (keyof typeof SWAYS)[]) {
      const angles = Array.from({ length: 400 }, (_, i) => sway(name, i * 0.05));
      expect(Math.max(...angles.map(Math.abs)), name).toBeLessThan(2 * DEGREE);
      expect(Math.max(...angles.map(Math.abs)), name).toBeGreaterThan(0.4 * DEGREE);
    }
    const periods = Object.values(SWAYS).map((each) => each.period);
    expect(new Set(periods).size).toBe(periods.length);
  });

  it("shifts the view with the pointer by under 1.5 degrees", () => {
    for (const x of [-4, -1, 0, 0.3, 1, 4]) {
      for (const y of [-4, 0, 1]) {
        const { yaw, pitch } = parallax(x, y);
        expect(Math.hypot(yaw, pitch)).toBeLessThanOrEqual(1.5 * DEGREE + 1e-9);
      }
    }
    expect(parallax(0, 0)).toEqual({ yaw: 0, pitch: 0 });
    expect(parallax(1, 0).yaw).toBeGreaterThan(0);
  });

  it("comes to rest where it is heading, and says when it has", () => {
    let value = 0;
    let frames = 0;
    while (value !== 1 && frames < 1000) {
      value = lag(value, 1, 16, 250);
      frames++;
    }
    expect(value).toBe(1);
    expect(frames).toBeLessThan(200);
    expect(lag(1, 1, 16, 250)).toBe(1);
  });
});
