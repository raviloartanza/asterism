import { describe, expect, it } from "vitest";
import { paintQuilt, QUILT } from "./quilt";

describe.each(["cover", "spine"] as const)("the Patchwork book's %s (DESIGN.md, Book Models)", (part) => {
  const { cloths, columns, rows } = QUILT[part];

  it("is pieced so that no two scraps side by side or one over the other match", () => {
    const matching: string[] = [];
    cloths.forEach((row, j) =>
      row.forEach(([ground, , pattern], i) => {
        for (const [beside, where] of [
          [row[i + 1], `${j},${i} and its right`],
          [cloths[j + 1]?.[i], `${j},${i} and the one below`],
        ] as const) {
          if (beside && (beside[0] === ground || beside[2] === pattern)) matching.push(where);
        }
      }),
    );
    expect(matching).toEqual([]);
  });

  it("has a scrap for every place, its rows and columns filling it", () => {
    expect(cloths).toHaveLength(rows.length);
    for (const row of cloths) expect(row).toHaveLength(columns.length);
    for (const shares of [rows, columns]) expect(shares.reduce((sum, share) => sum + share, 0)).toBeCloseTo(1, 5);
  });
});

describe("the Patchwork book", () => {
  it("is made of all the card colours", () => {
    const grounds = new Set([...QUILT.cover.cloths, ...QUILT.spine.cloths].flat().map(([ground]) => ground));
    for (const colour of ["sky", "chili", "corn", "pandan", "aubergine", "kraft"]) expect(grounds).toContain(colour);
  });
});

describe("the Patchwork book's padding", () => {
  it("swells as a pillow does, lower into a corner than along a seam, so that no crease runs from its corners", () => {
    const [width, height] = QUILT.cover.size;
    const painted = () => ({ data: new Uint8ClampedArray(4 * width * height) });
    const context = new Proxy({}, { get: (_, key) => (key === "getImageData" ? painted : () => {}), set: () => true });
    const rise = paintQuilt(context as unknown as CanvasRenderingContext2D, "cover", 1, () => "");
    const at = (x: number, y: number) => rise[y * width + x];
    // The first scrap, as far in from one seam as from the other, and the same from one alone.
    expect(at(20, 20)).toBeLessThan(at(20, 90) * 0.9);
    expect(at(20, 90)).toBeGreaterThan(0);
  });
});
