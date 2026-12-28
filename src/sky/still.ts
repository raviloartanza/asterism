/**
 * The stars as a drawing (docs/ARCHITECTURE.md, First paint): the points of the first paint,
 * which scripts/draw-chart.mts writes into the page, and, where the browser cannot draw the
 * living sky, the whole standing one with its trails. A star and its trail are given the looks
 * the canvas gives them (shaders.ts), as near as lines and arcs can. Runs in Node too.
 */
import { isPhone, makeTrails, PHONE_LIFT, shownTrails, starsFor, type Trail } from "./trails.ts";

/** The parts a trail is drawn in, from its star back to its end: where each begins and ends,
    as shares of its length, and its share of the trail's strength and width. */
const PARTS = [
  { from: 0, to: 0.3, strength: 1, width: 1 },
  { from: 0.3, to: 0.62, strength: 0.55, width: 0.8 },
  { from: 0.62, to: 1, strength: 0.22, width: 0.6 },
];

/** A size or a strength, to the nearest of a few steps, so that like stars share a path. */
const step = (n: number, by: number) => Math.round(Math.round(n / by) * by * 100) / 100;

/** The stars as markup: a path for every look, holding every star or arc that has it. */
export function drawStars(stars: readonly Trail[], trails: boolean, lift = 1): string {
  const paths = new Map<string, { d: string; x: number; y: number }>();
  const add = (hue: number, width: number, strength: number, draw: (x: number, y: number) => [string, number, number]) => {
    const look = `class="st${hue}" stroke-width="${step(width, 0.4)}" stroke-opacity="${step(strength, 0.08)}"`;
    const path = paths.get(look) ?? { d: "", x: NaN, y: NaN };
    const [d, x, y] = draw(path.x, path.y);
    paths.set(look, { d: path.d + d, x, y });
  };
  const at = (r: number, angle: number) => [Math.round(r * Math.cos(angle)), Math.round(r * Math.sin(angle))];

  for (const { r, head, sweep, width, strength, hue } of stars) {
    if (trails)
      for (const part of PARTS) {
        const [x0, y0] = at(r, head - sweep * part.to);
        const [x1, y1] = at(r, head - sweep * part.from);
        // As strong as the living sky lays it by day: alone on the page, with no haze and no
        // dust round it, it needs no less by night.
        add(hue, (width * part.width * (1 + lift)) / 2, Math.min(1, (0.3 + 0.7 * strength) * lift) * part.strength, () => [
          `M${x0} ${y0}A${Math.round(r)} ${Math.round(r)} 0 0 1 ${x1} ${y1}`,
          x1,
          y1,
        ]);
      }
    // A point is a line of no length with a round end; after the first, written from the last.
    const [x, y] = at(r, head);
    const point = (fromX: number, fromY: number): [string, number, number] => [
      Number.isNaN(fromX) ? `M${x} ${y}h0` : `m${x - fromX} ${y - fromY}h0`,
      x,
      y,
    ];
    // The brighter ones have a wider, fainter one round them for their glow.
    if (strength > 0.5) add(hue, 4 + 10 * strength * strength, 0.12, point);
    add(hue, 1 + 2 * strength ** 1.4, Math.min(1, (0.16 + 0.84 * strength) * lift), point);
  }
  return [...paths].map(([look, { d }]) => `<path ${look} d="${d}"/>`).join("");
}

/** A turn for the page: what follows runs in a task of its own. */
const breathe = () => new Promise((done) => setTimeout(done));

/**
 * Puts the standing sky in the place of the drawing's points, for a window of this kind. One
 * depth at a time, each in a task of its own: a device that cannot draw the living sky is often a
 * slow one, and it is not to be held up by the drawing either.
 */
export async function standTrails(host: HTMLElement, touch: boolean) {
  await breathe();
  const trails = makeTrails();
  const count = starsFor(window.innerWidth, window.innerHeight, touch);
  const shown = shownTrails(trails, Infinity, count).map((index) => trails[index]);
  const depths = host.querySelectorAll(".sky-depth:not(.sky-pages) > svg");
  for (let depth = 0; depth < depths.length; depth++) {
    await breathe();
    depths[depth].innerHTML = drawStars(
      shown.filter((star) => star.depth === depth),
      true,
      isPhone(count) ? PHONE_LIFT : 1,
    );
  }
}
