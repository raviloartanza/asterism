// @vitest-environment jsdom
/** The sky as a drawing: what stands where the living one cannot be drawn. */
import { beforeEach, describe, expect, it } from "vitest";
import { drawStars, standTrails } from "./still";
import { makeTrails, shownTrails, type Trail } from "./trails";

let host: HTMLElement;
beforeEach(() => {
  document.body.innerHTML = `<div class="sky">
    <div class="sky-depth"><svg></svg></div>
    <div class="sky-depth"><svg></svg></div>
    <div class="sky-depth"><svg></svg></div>
    <div class="sky-depth sky-pages"><svg><g id="page-stars"></g></svg></div>
  </div>`;
  host = document.querySelector<HTMLElement>(".sky")!;
  Object.assign(window, { innerWidth: 1440, innerHeight: 900 });
});

type Arc = { from: [number, number]; radius: number; large: number; sweep: number; to: [number, number]; opacity: number };

/** Every arc in a piece of the drawing. */
function arcsIn(element: ParentNode): Arc[] {
  return [...element.querySelectorAll("path")].flatMap((path) =>
    [...path.getAttribute("d")!.matchAll(/M(-?\d+) (-?\d+)A(\d+) \3 0 (\d) (\d) (-?\d+) (-?\d+)/g)].map((found) => {
      const [x0, y0, radius, large, sweep, x1, y1] = found.slice(1).map(Number);
      return { from: [x0, y0], radius, large, sweep, to: [x1, y1], opacity: Number(path.getAttribute("stroke-opacity")) };
    }),
  );
}
const parse = (markup: string) => {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.innerHTML = markup;
  return svg;
};
const headOf = ({ r, head }: Trail) => [r * Math.cos(head), r * Math.sin(head)];
const near = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 2;

describe("the standing sky of a browser without WebGL 2", () => {
  it("draws the trail of every star a window of its size shows, in that star's depth", async () => {
    await standTrails(host, false);
    const trails = makeTrails();
    const depths = [...host.querySelectorAll(".sky-depth:not(.sky-pages) > svg")].map(arcsIn);
    for (const at of shownTrails(trails, Infinity, 900)) {
      const star = trails[at];
      expect(depths[star.depth].some((arc) => near(arc.to, headOf(star)))).toBe(true);
    }
    // Three arcs a trail.
    expect(depths.flat()).toHaveLength(900 * 3);
  });

  it("draws fewer on a phone", async () => {
    Object.assign(window, { innerWidth: 390, innerHeight: 844 });
    await standTrails(host, true);
    expect(arcsIn(host)).toHaveLength(350 * 3);
  });

  it("leaves no trail too faint to see on the day's paper", () => {
    const [star] = makeTrails();
    const [head] = arcsIn(parse(drawStars([{ ...star, strength: 0 }], true)));
    expect(head.opacity).toBeGreaterThanOrEqual(0.3);
  });

  it("stands a phone's trails as much stronger and wider as the living ones are", async () => {
    const mean = (element: ParentNode, name: string) => {
      const arcs = [...element.querySelectorAll("path")].flatMap((path) =>
        Array(path.getAttribute("d")!.split("A").length - 1).fill(Number(path.getAttribute(name))),
      );
      return arcs.reduce((sum, value) => sum + value, 0) / arcs.length;
    };
    const wide = parse(drawStars(makeTrails().slice(0, 350), true));
    Object.assign(window, { innerWidth: 390, innerHeight: 844 });
    await standTrails(host, true);
    const strength = mean(host, "stroke-opacity") / mean(wide, "stroke-opacity");
    const width = mean(host, "stroke-width") / mean(wide, "stroke-width");
    // 1.6 times as strong where that stays under full, 1.3 times as wide.
    expect(strength).toBeGreaterThan(1.35);
    expect(strength).toBeLessThan(1.65);
    expect(width).toBeGreaterThan(1.2);
    expect(width).toBeLessThan(1.4);
  });

  it("runs every trail clockwise up to its star, brightest there and fainter toward its end", () => {
    const [star] = makeTrails();
    const arcs = arcsIn(parse(drawStars([star], true)));
    expect(arcs).toHaveLength(3);
    for (const arc of arcs) {
      // On a screen, whose y grows downward, the positive way round is clockwise.
      expect(arc).toMatchObject({ sweep: 1, large: 0 });
      expect(arc.radius).toBeCloseTo(star.r, -1);
    }
    const [atStar, middle, end] = arcs;
    expect(near(atStar.to, headOf(star))).toBe(true);
    expect(near(middle.to, atStar.from)).toBe(true);
    expect(near(end.to, middle.from)).toBe(true);
    expect(atStar.opacity).toBeGreaterThan(middle.opacity);
    expect(middle.opacity).toBeGreaterThan(end.opacity);
    // The whole of it is as long as the star's trail.
    const tail = star.head - star.sweep;
    expect(near(end.from, [star.r * Math.cos(tail), star.r * Math.sin(tail)])).toBe(true);
  });

  it("draws one depth at a time, each in a task of its own, so that a phone stays answering", async () => {
    const done = standTrails(host, false);
    const drawn = () => host.querySelectorAll(".sky-depth:not(.sky-pages) path").length;
    expect(drawn()).toBe(0);
    const depths: number[] = [];
    const watch = new MutationObserver(() => depths.push(host.querySelectorAll(".sky-depth > svg:has(path)").length));
    watch.observe(host, { childList: true, subtree: true });
    await done;
    watch.disconnect();
    expect(depths).toEqual([1, 2, 3]);
  });

  it("leaves the page stars alone, and is the same however often it is asked", async () => {
    await standTrails(host, false);
    const first = host.innerHTML;
    await standTrails(host, false);
    expect(host.innerHTML).toBe(first);
    expect(host.querySelector("#page-stars")).not.toBeNull();
  });
});
