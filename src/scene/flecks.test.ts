import { describe, expect, it } from "vitest";
import { CLOSED_BOOK } from "@/book/closed-book";
import { createFlecks, fleckPose, flashOf, onCover } from "./flecks";
import { reachedAt } from "./opening";

const figure = {
  stars: [
    { x: 147, y: 113 },
    { x: 875, y: 129 },
    { x: 564, y: 526 },
  ],
  lines: [
    [0, 1],
    [1, 2],
  ] as [number, number][],
};
const GILDING = 900;

/** Every fleck at a moment, those in the air only. */
function aloft(flecks: ReturnType<typeof createFlecks>, ms: number) {
  const pose = fleckPose();
  return Array.from({ length: flecks.count }, (_, i) => (flecks.place(i, ms, pose) ? { i, ...pose } : null)).filter(
    (one) => one !== null,
  );
}

describe("the flecks of leaf", () => {
  const flecks = createFlecks(figure, 60, GILDING);

  it("are as many as asked for", () => {
    expect(flecks.count).toBe(60);
    expect(createFlecks(figure, 24, GILDING).count).toBe(24);
  });

  it("are none before the wave sets out, and none within a second of its end", () => {
    expect(aloft(flecks, 0)).toEqual([]);
    expect(aloft(flecks, GILDING + 1000)).toEqual([]);
  });

  it("lift off where the wave passes, one after another", () => {
    const early = aloft(flecks, reachedAt(0.25, GILDING)).length;
    const later = aloft(flecks, reachedAt(0.9, GILDING)).length;
    expect(early).toBeGreaterThan(0);
    expect(later).toBeGreaterThan(early);
  });

  it("start on the figure's lines and come up off the leather", () => {
    const [from, to] = [onCover(figure.stars[0]), onCover(figure.stars[1])];
    let born = 0;
    const pose = fleckPose();
    // The first moment each is in the air, it is still where it was born.
    for (let i = 0; i < flecks.count; i++) {
      for (let ms = 0; ms < GILDING; ms += 4) {
        if (!flecks.place(i, ms, pose)) continue;
        expect(pose.z).toBeGreaterThanOrEqual(0);
        expect(pose.z).toBeLessThan(0.02);
        born++;
        break;
      }
    }
    expect(born).toBe(flecks.count);
    expect(from.x).toBeCloseTo((CLOSED_BOOK.figure.x + 147 * 0.94) / 1080, 6);
    expect(to.y).toBeCloseTo((CLOSED_BOOK.height / 2 - (CLOSED_BOOK.figure.y + 129 * 0.94)) / 1080, 6);
  });

  it("live less than a second, rising and turning", () => {
    const pose = fleckPose();
    for (let i = 0; i < flecks.count; i++) {
      const alive: { ms: number; z: number; angle: number }[] = [];
      for (let ms = 0; ms < GILDING + 1100; ms += 10) if (flecks.place(i, ms, pose)) alive.push({ ms, z: pose.z, angle: pose.angle });
      expect(alive.length).toBeGreaterThan(10);
      expect(alive.at(-1)!.ms - alive[0].ms).toBeLessThan(1000);
      expect(Math.max(...alive.map(({ z }) => z))).toBeGreaterThan(alive[0].z + 0.01);
      expect(alive.at(-1)!.angle).not.toBe(alive[0].angle);
    }
  });

  it("shrink away rather than vanish", () => {
    const pose = fleckPose();
    let last = 0;
    for (let ms = 0; ms < GILDING + 1100; ms += 5) if (flecks.place(0, ms, pose)) last = pose.scale;
    expect(last).toBeLessThan(0.15);
  });

  it("are the same each time they are made, and another seed gives others", () => {
    const at = 500;
    expect(aloft(createFlecks(figure, 60, GILDING), at)).toEqual(aloft(flecks, at));
    expect(aloft(createFlecks(figure, 60, GILDING, 9), at)).not.toEqual(aloft(flecks, at));
  });
});

describe("how a fleck catches the light", () => {
  it("flashes for a moment as it turns through it, and is dull the rest of the turn", () => {
    const pose = { ...fleckPose(), ax: 1, ay: 0, az: 0 };
    const flashes = Array.from({ length: 360 }, (_, degree) => flashOf({ ...pose, angle: (degree * Math.PI) / 180 }));
    expect(Math.max(...flashes)).toBeGreaterThan(0.8);
    const bright = flashes.filter((flash) => flash > 0.5).length / flashes.length;
    expect(bright).toBeGreaterThan(0.02);
    expect(bright).toBeLessThan(0.25);
    for (const flash of flashes) expect(flash).toBeGreaterThanOrEqual(0);
  });
});
