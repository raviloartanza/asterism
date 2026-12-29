// The painter of the day's clouds (docs/ARCHITECTURE.md, The sky by day), on a small picture.
import { describe, expect, it } from "vitest";
import { cirrus } from "./cirrus.mts";
import { fine } from "./fine.mts";
import { half, paint, type Spec } from "./sheet.mts";

const SPEC: Spec = {
  width: 256,
  height: 96,
  seed: 3,
  towers: { columns: 4, rows: 2, width: [0.1, 0.17], tall: [0.8, 1.1], skip: 0.1, lean: 0.3, back: 1 },
  wisps: 5,
};

type Picture = { width: number; height: number; data: Uint8Array };
const sheet = paint(SPEC);

const at = ({ width, height, data }: Picture, x: number, y: number, channel: number) =>
  data[((((y % height) + height) % height) * width + (((x % width) + width) % width)) * 3 + channel];

/** How much a column differs from the next, or a row, on average. */
function step(picture: Picture, along: "x" | "y", from: number) {
  const many = along === "x" ? picture.height : picture.width;
  let sum = 0;
  for (let i = 0; i < many; i++)
    for (let channel = 0; channel < 3; channel++)
      sum +=
        along === "x"
          ? Math.abs(at(picture, from, i, channel) - at(picture, from + 1, i, channel))
          : Math.abs(at(picture, i, from, channel) - at(picture, i, from + 1, channel));
  return sum / many / 3;
}
/** The roughest step anywhere within: a seam is no rougher. */
const roughest = (picture: Picture, along: "x" | "y") => {
  const many = along === "x" ? picture.width : picture.height;
  return Math.max(...Array.from({ length: many - 1 }, (_, i) => step(picture, along, i)));
};

describe("a ring's picture", () => {
  it("is its size, and the same each time it is painted", () => {
    expect(sheet.data).toHaveLength(256 * 96 * 3);
    expect(paint(SPEC).data).toEqual(sheet.data);
    expect(paint({ ...SPEC, seed: 4 }).data).not.toEqual(sheet.data);
  });

  it("closes on itself both ways, so that a ring turns and is drawn in without a seam", () => {
    for (const along of ["x", "y"] as const) {
      const last = along === "x" ? sheet.width - 1 : sheet.height - 1;
      expect(step(sheet, along, last)).toBeLessThanOrEqual(roughest(sheet, along) * 1.1);
    }
  });

  it("holds both cloud and open sky", () => {
    let covered = 0;
    for (let y = 0; y < sheet.height; y++) for (let x = 0; x < sheet.width; x++) if (at(sheet, x, y, 0) > 128) covered++;
    const share = covered / sheet.width / sheet.height;
    expect(share).toBeGreaterThan(0.2);
    expect(share).toBeLessThan(0.85);
  });

  it("lights its clouds on the side toward the eye, which is up in the picture", () => {
    const edge = (toward: number) => {
      let sum = 0;
      let many = 0;
      for (let y = 0; y < sheet.height; y++)
        for (let x = 0; x < sheet.width; x++)
          if (at(sheet, x, y, 0) > 160 && at(sheet, x, y + toward, 0) < 100) {
            sum += at(sheet, x, y, 1);
            many++;
          }
      expect(many).toBeGreaterThan(50);
      return sum / many;
    };
    expect(edge(-4)).toBeGreaterThan(edge(4) + 20);
  });
});

describe("a phone's picture", () => {
  it("is half each way, each pixel the mean of the four it stands for", () => {
    const small = half({ width: 4, height: 2, data: Uint8Array.from({ length: 24 }, (_, at) => at * 4) });
    expect([small.width, small.height]).toEqual([2, 1]);
    // The first four pixels of the first channel: 0, 12, 48, 60.
    expect([...small.data]).toEqual([30, 34, 38, 54, 58, 62]);
  });
});

describe("the fine picture", () => {
  const picture = fine(128);

  it("is grey on average, so that it only roughens what it lies on", () => {
    for (let channel = 0; channel < 3; channel++) {
      let sum = 0;
      for (let at = channel; at < picture.data.length; at += 3) sum += picture.data[at];
      expect(sum / (128 * 128)).toBeGreaterThan(108);
      expect(sum / (128 * 128)).toBeLessThan(148);
    }
  });

  it("tiles without a seam", () => {
    for (const along of ["x", "y"] as const) expect(step(picture, along, 127)).toBeLessThanOrEqual(roughest(picture, along) * 1.1);
  });
});

describe("the cirrus's picture", () => {
  const picture = cirrus(512, 192, 5);
  const share = (over: number) => {
    let many = 0;
    for (let at = 0; at < picture.data.length; at += 3) if (picture.data[at] > over) many++;
    return many / (512 * 192);
  };

  it("is its size, and the same each time it is painted", () => {
    expect([picture.width, picture.height, picture.data.length]).toEqual([512, 192, 512 * 192 * 3]);
    expect(cirrus(512, 192, 5).data).toEqual(picture.data);
    expect(cirrus(512, 192, 6).data).not.toEqual(picture.data);
  });

  it("closes on itself both ways, so that it turns and is drawn in without a seam", () => {
    for (const along of ["x", "y"] as const) {
      const last = along === "x" ? picture.width - 1 : picture.height - 1;
      expect(step(picture, along, last)).toBeLessThanOrEqual(roughest(picture, along) * 1.1);
    }
  });

  it("lies over about a third of the blue, some strands dense and some hardly there", () => {
    expect(share(24)).toBeGreaterThan(0.24);
    expect(share(24)).toBeLessThan(0.45);
    expect(share(180)).toBeGreaterThan(0.01);
    expect(share(180)).toBeLessThan(0.15);
    expect(share(230)).toBeLessThan(0.05);
  });

  it("is combed: its strands run along the stream, so that it differs far more across them than along", () => {
    const mean = (along: "x" | "y") => {
      const many = along === "x" ? picture.width - 1 : picture.height - 1;
      let sum = 0;
      for (let at = 0; at < many; at++) sum += step(picture, along, at);
      return sum / many;
    };
    expect(mean("y")).toBeGreaterThan(mean("x") * 1.6);
  });
});
