import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cut, HEAVY, LIGHT, parse, type Stroke } from "./burin.mts";
import * as closed from "./closed";
import { CLOSED, OPEN } from "./drawings.mts";
import * as open from "./open";

const sets = [
  ["closed", CLOSED as Record<string, Stroke[]>, closed],
  ["open", OPEN as Record<string, Stroke[]>, open],
] as const;

/** Every number of a cut outline, as points. */
const points = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

describe.each(sets)("the %s icons", (_, drawings, shipped) => {
  it("are cut as they are drawn (npm run cut-icons)", () => {
    expect(Object.keys(shipped)).toEqual(Object.keys(drawings));
    for (const [name, strokes] of Object.entries(drawings)) {
      expect((shipped as Record<string, unknown>)[name], name).toEqual(cut(strokes));
    }
  });

  it("stay on the grid of 24, with one stroke each that is drawn anew", () => {
    for (const [name, strokes] of Object.entries(drawings)) {
      expect(strokes.filter((stroke) => stroke.anew).length, name).toBe(1);
      const [rest, anew] = cut(strokes);
      expect(anew, name).not.toBe("");
      for (const n of points(rest + anew)) {
        expect(n, name).toBeGreaterThanOrEqual(0.5);
        expect(n, name).toBeLessThanOrEqual(23.5);
      }
    }
  });
});

describe("the burin", () => {
  /** How wide the cut of a straight line is at its middle. */
  const wide = (d: string) => {
    const [rest] = cut([{ d }, { star: [12, 12, 1], anew: true }]);
    const [path] = parse(rest.replace(/Z.*/, "Z"));
    const [one, two] = parse(d)[0].segs[0].p.filter((_, i) => i === 0 || i === 3);
    const along = [two[0] - one[0], two[1] - one[1]];
    const long = Math.hypot(along[0], along[1]);
    const off = path.segs.flatMap((seg) =>
      Array.from({ length: 21 }, (_, i) => {
        const t = i / 20;
        const [a, b, c, e] = seg.p;
        const at = [0, 1].map(
          (k) => (1 - t) ** 3 * a[k] + 3 * (1 - t) ** 2 * t * b[k] + 3 * (1 - t) * t * t * c[k] + t ** 3 * e[k],
        );
        const share = ((at[0] - one[0]) * along[0] + (at[1] - one[1]) * along[1]) / long ** 2;
        const across = ((at[0] - one[0]) * -along[1] + (at[1] - one[1]) * along[0]) / long;
        return share > 0.4 && share < 0.6 ? Math.abs(across) : 0;
      }),
    );
    return 2 * Math.max(...off);
  };

  it("cuts a line that goes down to the right heavier than one that goes up", () => {
    const down = wide("M4 4 L20 20");
    const up = wide("M4 20 L20 4");
    expect(down).toBeGreaterThan(up);
    for (const width of [down, up]) {
      expect(width).toBeGreaterThanOrEqual(LIGHT - 0.15);
      expect(width).toBeLessThanOrEqual(HEAVY + 0.15);
    }
  });
});

describe("the set of another", () => {
  it("is nowhere in the application", () => {
    const manifest = JSON.parse(readFileSync("package.json", "utf8"));
    expect(Object.keys({ ...manifest.dependencies, ...manifest.devDependencies })).not.toContain("lucide-react");
    const sources = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory() ? sources(join(dir, entry.name)) : [join(dir, entry.name)],
      );
    const borrowed = sources("src")
      .filter((file) => !file.endsWith(".test.ts"))
      .filter((file) => /from "lucide/.test(readFileSync(file, "utf8")));
    expect(borrowed).toEqual([]);
  });
});
