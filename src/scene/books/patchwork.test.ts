import { describe, expect, it } from "vitest";
import { paddingNormals } from "./patchwork";

describe("the light on the quilt's padding", () => {
  // A height that rises toward the picture's right and toward its foot.
  const size = 8;
  const rise = Float32Array.from({ length: size * size }, (_, i) => (i % size) + Math.floor(i / size));
  /** How a texel in the middle leans, as the card reads it: across, and up the card. */
  const lean = (mirrored: boolean) => {
    const data = paddingNormals(rise, size, size, mirrored).image.data as Uint8Array;
    const at = 4 * (3 * size + 3);
    return { across: data[at] - 127.5, up: data[at + 1] - 127.5 };
  };

  it("lies the right way up, the picture's rows running down and the card's coordinates up", () => {
    // Higher toward the foot: the ground faces up the card. Higher to the right: it faces left.
    expect(lean(false).up).toBeGreaterThan(10);
    expect(lean(false).across).toBeLessThan(-10);
  });

  it("lies the right way across where the picture is mirrored onto the card", () => {
    expect(lean(true).up).toBeGreaterThan(10);
    expect(lean(true).across).toBeGreaterThan(10);
  });
});
