/**
 * The still aura's streamers (DESIGN.md, Effects: Aura): where no canvas draws the aura, what
 * stands on the styles' soft light round the book (sky.css). Faint ellipses, swept the way the
 * aura flows, each soft to every edge by its own gradient, so that no filter is needed and a processor paints them once.
 * Fetched with the standing sky (still.ts).
 */
import { chance } from "./chance";

/** The book the aura stands round, in book heights from its middle: half its width and height,
    and how round its corners are. As in the living one (aura-shader.ts). */
const HALF = { wide: 0.37, tall: 0.5, corner: 0.14 };
const ARC = (Math.PI / 2) * HALF.corner;
const [ACROSS, DOWN] = [2 * (HALF.wide - HALF.corner), 2 * (HALF.tall - HALF.corner)];
const ROUND = 2 * (ACROSS + DOWN) + 4 * ARC;

/** At least and at most so many streamers, and so many more of the crown. */
const MANY = { least: 18, most: 58 };
const CROWN = 16;

/** How far a streamer is swept from the straight way out, clockwise: enough that they read as
    folds that flow and not as rays. */
const SWEPT = 0.55;

/** Numbers of their own for each streamer, drawn once, so that one more moves none. */
const roll = Float32Array.from({ length: (MANY.most + CROWN) * 4 }, chance(2203));

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const frac = (x: number) => x - Math.floor(x);

/** The point of the book's outline `at` 0 to 1 of the way round it, clockwise, and the way out
    from the book there. */
function onOutline(at: number): [x: number, y: number, outX: number, outY: number] {
  let way = frac(at) * ROUND;
  const { wide, tall, corner } = HALF;
  // Each side, then the corner that ends it.
  const sides = [
    { long: ACROSS, x: -ACROSS / 2, y: -tall, dx: 1, dy: 0, turn: -Math.PI / 2 },
    { long: DOWN, x: wide, y: -DOWN / 2, dx: 0, dy: 1, turn: 0 },
    { long: ACROSS, x: ACROSS / 2, y: tall, dx: -1, dy: 0, turn: Math.PI / 2 },
    { long: DOWN, x: -wide, y: DOWN / 2, dx: 0, dy: -1, turn: Math.PI },
  ];
  for (const side of sides) {
    const out = [Math.round(Math.cos(side.turn)), Math.round(Math.sin(side.turn))];
    if (way < side.long) return [side.x + side.dx * way, side.y + side.dy * way, out[0], out[1]];
    way -= side.long;
    if (way < ARC) {
      const turn = side.turn + way / corner;
      const [ex, ey] = [side.x + side.dx * side.long - out[0] * corner, side.y + side.dy * side.long - out[1] * corner];
      return [ex + Math.cos(turn) * corner, ey + Math.sin(turn) * corner, Math.cos(turn), Math.sin(turn)];
    }
    way -= ARC;
  }
  return [-ACROSS / 2, -tall, 0, -1];
}

/** One streamer: it leaves the outline at `at`, leaning the way the aura flows. */
function streamer(at: number, long: number, wide: number, out: number, seen: number, of: string) {
  const [x, y, outX, outY] = onOutline(at);
  const lean = Math.atan2(outY, outX) + SWEPT;
  // Less below the book, where the words are.
  const length = long * (1 - 0.45 * Math.max(0, Math.sin(lean)));
  const n = (value: number) => Math.round(value * 1000) / 1000;
  const [cx, cy] = [n(x + Math.cos(lean) * length * out), n(y + Math.sin(lean) * length * out)];
  return (
    `<ellipse transform="translate(${cx} ${cy}) rotate(${n((lean * 180) / Math.PI)})" ` +
    `rx="${n(length * 0.68)}" ry="${n(wide)}" opacity="${n(seen)}" fill="url(#aura-${of})"/>`
  );
}

/** A colour of the aura's, strongest at a streamer's middle and gone at its edges. */
const gradient = (of: string) =>
  `<radialGradient id="aura-${of}">` +
  `<stop class="aura-${of}" offset="0"/><stop class="aura-${of}" offset="0.5" stop-opacity="0.45"/>` +
  `<stop class="aura-${of}" offset="1" stop-opacity="0"/></radialGradient>`;

/** The streamers of an aura as strong as `strength`, in the styles' still aura in `host`. */
export function standAura(host: HTMLElement, strength: number) {
  const still = host.querySelector(".sky-aura");
  if (!still) return;
  still.textContent = "";
  if (!strength) return;
  const grown = clamp((strength - 0.22) / 0.78);
  const reach = 0.08 + 0.37 * grown;
  const count = MANY.least + (MANY.most - MANY.least) * grown;
  const drawn: string[] = [];
  for (let i = 0; i < count; i++) {
    const [long, wide, strong, aside] = roll.subarray(i * 4, i * 4 + 4);
    drawn.push(
      streamer(
        // Each takes the next place of a row that never comes round even.
        i * 0.618034 + (aside - 0.5) * 0.05,
        reach * (0.45 + 1.1 * long * long),
        0.05 + 0.09 * wide * wide,
        0.34,
        Math.min(1, count - i) * (0.2 + 0.36 * strong),
        i % 4 === 1 ? "pale" : "near",
      ),
    );
  }
  // The crown: finer and farther, coming up as the book fills.
  const crown = clamp((strength - 0.62) / 0.38);
  for (let i = 0; crown > 0 && i < CROWN; i++) {
    const [long, wide, strong] = roll.subarray((MANY.most + i) * 4, (MANY.most + i) * 4 + 3);
    drawn.push(
      streamer(i * 0.618034 + 0.31, reach * (0.5 + 0.55 * long), 0.03 + 0.03 * wide, 0.68, crown * (0.24 + 0.3 * strong), "far"),
    );
  }
  const picture = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  picture.setAttribute("viewBox", "-0.87 -1 1.74 2");
  picture.setAttribute("focusable", "false");
  picture.innerHTML = `<defs>${["near", "pale", "far"].map(gradient).join("")}</defs>${drawn.join("")}`;
  still.append(picture);
}
