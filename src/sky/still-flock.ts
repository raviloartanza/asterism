/**
 * The page birds where no canvas flies them (DESIGN.md, Effects: Birds): a bird for each filled
 * page, standing round the book in the drawn chart. Fetched with the standing sky (still.ts).
 */
import { CHART_BOX } from "./chart-box";
import { aFlock, BIRD, MOST_BIRDS, placeFlock } from "./flock";

/** A bird with its wings spread, seen from below, its head up; 124 across. */
const WINGS = "M-62-6Q-30-36 0-2Q30-36 62-6Q30-18 0 16Q-30-18-62-6Z";
/** The moment of the flock's round at which the standing birds are taken. */
const STANDS_AT = 11;
/** A standing bird is this much larger in the chart's units than the flying one in px. */
const LARGER = 1.8;
/** No hand is on the standing flock. */
const NO_HAND = { wake: new Float32Array(0), glow: new Float32Array(0), dust: new Float32Array(0), reach: 0 };

/**
 * By day where no canvas flies them: a bird for each of `count` filled pages, standing in the
 * middle depth's chart. One that would stand in a text stands above the book instead.
 */
export function standFlock(host: HTMLElement, count: number) {
  host.querySelector(".sky-flock")?.remove();
  const chart = host.querySelectorAll(".sky-depth > svg")[1];
  if (!chart || !count) return;
  const box = chart.getBoundingClientRect();
  const unit = box.width / CHART_BOX.width;
  // Each text, in the chart's units.
  const texts = unit
    ? Array.from(document.querySelectorAll("[data-keep-clear]"), (text) => {
        const at = text.getBoundingClientRect();
        const x = (v: number) => (v - box.left) / unit + CHART_BOX.left;
        const y = (v: number) => (v - box.top) / unit + CHART_BOX.top;
        return [x(at.left) - 30, y(at.top) - 30, x(at.right) + 30, y(at.bottom) + 30] as const;
      })
    : [];
  const flock = aFlock();
  flock.count = flock.was = count;
  const into = new Float32Array(MOST_BIRDS * BIRD);
  const many = placeFlock(into, flock, STANDS_AT, { x: 0, y: 0, scale: 1, width: 0, height: 0 }, [], NO_HAND, -1);
  const birds = Array.from({ length: many }, (_, index) => {
    const [x, at, heading, size] = into.subarray(index * BIRD, index * BIRD + 4);
    const inText = texts.some(([left, top, right, bottom]) => x > left && x < right && at > top && at < bottom);
    const y = inText ? -Math.abs(at) : at;
    const turn = Math.round((heading * 180) / Math.PI + 90);
    return `<path transform="translate(${Math.round(x)} ${Math.round(y)}) rotate(${turn}) scale(${((size * LARGER) / 124).toFixed(3)})" d="${WINGS}"/>`;
  });
  const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
  group.setAttribute("class", "sky-flock");
  group.innerHTML = birds.join("");
  chart.append(group);
}
