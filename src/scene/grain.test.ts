import { describe, expect, it } from "vitest";
import { grainTile, mottleTile } from "./grain";

const SIZE = 128;

/** The mean step from one texel of a channel to the next, across and down, at a column or row. */
function steps(data: Uint8Array, size: number, channel: number) {
  const at = (x: number, y: number) => data[(y * size + x) * 4 + channel];
  const column = (x: number) => {
    let sum = 0;
    for (let y = 0; y < size; y++) sum += Math.abs(at((x + 1) % size, y) - at(x, y));
    return sum / size;
  };
  const row = (y: number) => {
    let sum = 0;
    for (let x = 0; x < size; x++) sum += Math.abs(at(x, (y + 1) % size) - at(x, y));
    return sum / size;
  };
  return { column, row };
}

function typical(values: (at: number) => number, size: number) {
  let sum = 0;
  for (let at = 0; at < size - 1; at++) sum += values(at);
  return sum / (size - 1);
}

describe("the grain of the leather", () => {
  const grain = grainTile(SIZE);

  it("is a square of normals, height, and crackle", () => {
    expect(grain).toHaveLength(SIZE * SIZE * 4);
  });

  it("is the same every time, so that the picture and the scene are of one book", () => {
    expect(grainTile(SIZE)).toEqual(grain);
  });

  it("repeats without a seam in every channel", () => {
    for (let channel = 0; channel < 4; channel++) {
      const { column, row } = steps(grain, SIZE, channel);
      expect(column(SIZE - 1)).toBeLessThan(typical(column, SIZE) * 1.8);
      expect(row(SIZE - 1)).toBeLessThan(typical(row, SIZE) * 1.8);
    }
  });

  it("has pebbles that stand up from their creases, and leans no way on the whole", () => {
    const mean = [0, 0, 0, 0];
    let low = 255;
    let high = 0;
    for (let at = 0; at < grain.length; at += 4) {
      for (let channel = 0; channel < 4; channel++) mean[channel] += grain[at + channel];
      low = Math.min(low, grain[at + 2]);
      high = Math.max(high, grain[at + 2]);
    }
    for (let channel = 0; channel < 4; channel++) mean[channel] /= SIZE * SIZE;
    expect(mean[0]).toBeGreaterThan(124);
    expect(mean[0]).toBeLessThan(132);
    expect(mean[1]).toBeGreaterThan(124);
    expect(mean[1]).toBeLessThan(132);
    expect(high - low).toBeGreaterThan(180);
    // Pebbles are most of the skin; the creases between them are the lesser part.
    expect(mean[2]).toBeGreaterThan(120);
  });

  it("repeats its mottling without a seam", () => {
    const mottle = mottleTile(64);
    for (let channel = 0; channel < 3; channel++) {
      const { column, row } = steps(mottle, 64, channel);
      expect(column(63)).toBeLessThan(typical(column, 64) * 1.8 + 1);
      expect(row(63)).toBeLessThan(typical(row, 64) * 1.8 + 1);
    }
  });
});
