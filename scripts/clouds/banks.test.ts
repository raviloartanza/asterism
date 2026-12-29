// The far clouds' picture (DESIGN.md, Effects: Far clouds and haze), on a small one.
import { describe, expect, it } from "vitest";
import { banks } from "./banks.mts";

const W = 512;
const H = 192;
const picture = banks(W, H, 5);
const at = (x: number, y: number, channel: number) => picture.data[((((y % H) + H) % H) * W + (((x % W) + W) % W)) * 3 + channel];

/** The places thicker than half, gathered into the pieces they make, round both ways. */
function pieces() {
  const seen = new Uint8Array(W * H);
  const found: { places: [number, number][] }[] = [];
  for (let start = 0; start < W * H; start++) {
    if (seen[start] || at(start % W, Math.floor(start / W), 0) <= 127) continue;
    seen[start] = 1;
    // Followed without coming round, so that a piece's breadth is its own.
    const places: [number, number][] = [[start % W, Math.floor(start / W)]];
    for (let next = 0; next < places.length; next++) {
      const [x, y] = places[next];
      for (const [i, j] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
        const here = ((((j % H) + H) % H) * W) + (((i % W) + W) % W);
        if (seen[here] || at(i, j, 0) <= 127) continue;
        seen[here] = 1;
        places.push([i, j]);
      }
    }
    found.push({ places });
  }
  return found;
}
const spanOf = (places: [number, number][], k: 0 | 1) =>
  places.reduce((most, p) => Math.max(most, p[k]), -Infinity) - places.reduce((least, p) => Math.min(least, p[k]), Infinity) + 1;

describe("the far clouds' picture", () => {
  it("is its size, and the same each time it is painted", () => {
    expect([picture.width, picture.height, picture.data.length]).toEqual([W, H, W * H * 3]);
    expect(banks(W, H, 5).data).toEqual(picture.data);
    expect(banks(W, H, 6).data).not.toEqual(picture.data);
    // It paints the picture twice over: seconds, on a busy machine more than a test is given.
  }, 30_000);

  it("holds six banks, each wide, round, and full, none drawn out into a line, with open sky between", () => {
    const found = pieces();
    expect(found).toHaveLength(6);
    // Together with the haze they are to lie over about half the blue: the banks themselves
    // over a quarter to two fifths.
    const share = found.reduce((sum, { places }) => sum + places.length, 0) / (W * H);
    expect(share).toBeGreaterThan(0.2);
    expect(share).toBeLessThan(0.4);
    for (const { places } of found) {
      const wide = spanOf(places, 0);
      const tall = spanOf(places, 1);
      // Wider than any tower of the rings, which have 0.17 of the way round at most, and no
      // wall across a quarter of the sky.
      expect(wide / W).toBeGreaterThan(0.17);
      expect(wide / W).toBeLessThan(0.24);
      expect(wide / tall).toBeLessThan(3.2);
      expect(places.length / (wide * tall)).toBeGreaterThan(0.55);
    }
  });

  it("has soft edges and no detail", () => {
    let roughest = 0;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        roughest = Math.max(roughest, Math.abs(at(x, y, 0) - at(x + 1, y, 0)), Math.abs(at(x, y, 0) - at(x, y + 1, 0)));
    expect(roughest).toBeLessThan(36);
  });

  it("closes on itself both ways, so that it turns and is drawn in without a seam", () => {
    for (let y = 0; y < H; y++) expect(Math.abs(at(W - 1, y, 0) - at(0, y, 0))).toBeLessThan(36);
    for (let x = 0; x < W; x++) expect(Math.abs(at(x, H - 1, 0) - at(x, 0, 0))).toBeLessThan(36);
  });

  it("gives each bank a moment of its own to swell at, one all over it", () => {
    const moments = pieces().map(({ places }) => new Set(places.map(([x, y]) => at(x, y, 1))));
    for (const of of moments) expect(of.size).toBe(1);
    expect(new Set(moments.map((of) => [...of][0])).size).toBe(6);
  });

  it("is lighter at its heads than at its foot: up is toward the eye", () => {
    for (const { places } of pieces()) {
      const rows = [...places].sort((a, b) => a[1] - b[1]);
      const mean = (some: [number, number][]) => some.reduce((sum, [x, y]) => sum + at(x, y, 2), 0) / some.length;
      const fifth = Math.floor(rows.length / 5);
      expect(mean(rows.slice(0, fifth))).toBeGreaterThan(mean(rows.slice(-fifth)) + 40);
    }
  });
});
