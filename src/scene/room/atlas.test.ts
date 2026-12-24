// @vitest-environment jsdom
import { beforeAll, describe, expect, it, vi } from "vitest";
import { labelAtlas } from "./atlas";

/** What was drawn: the picture's part taken, and where it went. */
const drawn: number[][] = [];

beforeAll(() => {
  vi.stubGlobal(
    "OffscreenCanvas",
    class {
      constructor(
        public width: number,
        public height: number,
      ) {}
      getContext = () => ({ clearRect: () => {}, drawImage: (_: unknown, ...at: number[]) => drawn.push(at) });
    },
  );
});

/** A label's picture, as the page paints it. */
const picture = (width: number, height: number) => ({ width, height }) as ImageBitmap;

describe("the labels' atlas", () => {
  // The hand samples the picture's own halvings. A copy squeezed out of shape is another
  // picture, and the eye sees it change as the book is taken (DESIGN.md, Seamless hand-over).
  it.each([
    [348, 594],
    [395, 684],
    [225, 612],
  ])("keeps a spine of %i by %i at exactly half its size, on the grid its halvings share", (width, height) => {
    drawn.length = 0;
    const atlas = labelAtlas(18);
    const out = new Float32Array(8);
    for (let place = 0; place < 18; place++) atlas.paint(place, picture(width, height), null, out);
    for (const [sx, sy, sw, sh, x, y, w, h] of drawn) {
      expect([sx, sy]).toEqual([0, 0]);
      expect([w, h]).toEqual([Math.floor(width / 2), Math.floor(height / 2)]);
      expect([sw, sh]).toEqual([2 * w, 2 * h]);
      expect([x % 4, y % 4]).toEqual([0, 0]);
    }
    const { width: across, height: down } = atlas.map.image;
    expect(out[2] * across).toBeCloseTo(Math.floor(width / 2), 3);
    expect(out[3] * down).toBeCloseTo(Math.floor(height / 2), 3);
  });

  it("keeps a cover, which is seen on the shelf only edge on, at a quarter", () => {
    drawn.length = 0;
    labelAtlas(18).paint(0, null, picture(648, 594), new Float32Array(8));
    const [[, , sw, sh, , , w, h]] = drawn;
    expect([w, h]).toEqual([162, 148]);
    expect([sw, sh]).toEqual([648, 592]);
  });

  it("holds every place without one picture lying on another, in a texture any phone takes", () => {
    drawn.length = 0;
    const atlas = labelAtlas(22);
    for (let place = 0; place < 22; place++) atlas.paint(place, picture(395, 684), picture(648, 594), new Float32Array(8));
    const boxes = drawn.map(([, , , , x, y, w, h]) => [x, y, x + w, y + h]);
    for (const [i, a] of boxes.entries()) {
      for (const b of boxes.slice(i + 1)) expect(a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]).toBe(false);
      expect(a[2]).toBeLessThanOrEqual(atlas.map.image.width);
      expect(a[3]).toBeLessThanOrEqual(atlas.map.image.height);
    }
    expect(Math.max(atlas.map.image.width, atlas.map.image.height)).toBeLessThanOrEqual(2048);
  });
});
