/**
 * The material of the controls (DESIGN.md, Interface Components: Material, Focus ring): each
 * plate is one small drawing that the styles stretch round its piece (border-image), so that
 * it has cut corners, an engraved edge that catches the light at the upper left, and a second
 * hairline inside. A drawing cannot read the page's colours, so they are cut in here from the
 * tokens, for night and for day. Run by `npm run cut-plates`; it writes src/ui/plates.css.
 */
import { readFileSync, writeFileSync } from "node:fs";

const tokens = readFileSync(new URL("../src/app/tokens.css", import.meta.url), "utf8");
/** The token's colour by day, or by night where the dark mode says another. */
function token(name: string, night = false): string {
  const [day, dark] = [tokens.split(':root[data-theme="dark"]')[0], tokens.split(':root[data-theme="dark"]')[1]];
  const found = (part: string) => new RegExp(`--color-${name}: ([^;]+);`).exec(part)?.[1];
  const value = (night && found(dark)) || found(day);
  if (!value) throw new Error(`No colour token ${name}.`);
  const other = /^var\(--color-([\w-]+)\)$/.exec(value);
  return other ? token(other[1], night) : value;
}

/** A colour of the token's hue, lighter or darker. */
const shaded = (colour: string, lightness: number) => colour.replace(/oklch\([\d.]+/, `oklch(${lightness}`);

const figure = (n: number) => String(Math.round(n * 100) / 100);

/**
 * The outline of a plate in a square `size` wide: its corners cut inward by a quarter circle of
 * radius `r`, `inset` inside the edge, the line `half` its width in. `lit` is the part that
 * faces the light: the left and the upper side.
 */
function corners(size: number, r: number, inset = 0, half = 0.5) {
  const radius = r + inset;
  const near = half + inset;
  const along = half + Math.sqrt(radius * radius - inset * inset);
  const [a, b, c, d, R] = [near, along, size - along, size - near, radius].map(figure);
  const turn = (x: string, y: string) => `A${R} ${R} 0 0 0 ${x} ${y}`;
  return {
    all: `M${b} ${a}H${c}${turn(d, b)}V${c}${turn(c, d)}H${b}${turn(a, c)}V${b}${turn(b, a)}Z`,
    lit: `M${a} ${c}V${b}${turn(b, a)}H${c}`,
  };
}

const star = (x: number, y: number, r: number) => {
  const k = r * 0.18;
  const [a, b, c, d, e, f, g, h] = [y - r, x + k, y - k, x + r, y + k, y + r, x - k, x - r].map(figure);
  return `M${figure(x)} ${a}Q${b} ${c} ${d} ${figure(y)}Q${b} ${e} ${figure(x)} ${f}Q${g} ${e} ${h} ${figure(y)}Q${g} ${c} ${figure(x)} ${a}Z`;
};

const svg = (size: number, body: string) =>
  `url("data:image/svg+xml,${`<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}' fill='none'>${body}</svg>`
    .replace(/%/g, "%25")
    .replace(/</g, "%3C")
    .replace(/>/g, "%3E")}")`;

const path = (d: string, paint: string) => `<path d='${d}' ${paint}/>`;
const line = (d: string, colour: string, more = "") => path(d, `stroke='${colour}'${more}`);
const faint = (share: number) => ` stroke-opacity='${share}'`;

/** What the page's shadow is made of. */
const dusk = /--shadow-2:[^;]*?(oklch\([^/)]+)\//.exec(tokens)?.[1].trim();
if (!dusk) throw new Error("No shadow colour in --shadow-2.");

/**
 * The shadow in the cut corners of a large plate. Its shadow is cast round its square, so without
 * this each corner would be a pale patch of unshaded sky. As much of it as falls there: less
 * above, where the shadow has been moved away from, than below. A small piece's is too slight to
 * miss, and it loses its shadow when pressed, disabled, or let in.
 */
function notches(size: number, r: number) {
  const b = figure(0.5 + r);
  const R = figure(r);
  const far = figure(size - 0.5 - r);
  const end = figure(size - 0.5);
  const fill = (share: number) => `fill='${dusk})' fill-opacity='${share}'`;
  return (
    path(`M0 0H${b}V.5A${R} ${R} 0 0 1 .5 ${b}H0ZM${size} 0V${b}H${end}A${R} ${R} 0 0 1 ${far} .5V0Z`, fill(0.04)) +
    path(`M${size} ${size}H${far}V${end}A${R} ${R} 0 0 1 ${end} ${far}H${size}ZM0 ${size}V${far}H.5A${R} ${R} 0 0 1 ${b} ${end}V${size}Z`, fill(0.1))
  );
}

type Face = { fill?: string; lit: string; shade: string; hair?: string; hairShare?: number; cast?: boolean };

/** A plate `size` wide with corners of `r`, its edge lit from the upper left. */
function plate(size: number, r: number, inset: number, { fill, lit, shade, hair, hairShare = 0.5, cast = false }: Face, extra = "") {
  const outer = corners(size, r);
  return svg(
    size,
    (cast ? notches(size, r) : "") +
      (fill ? path(outer.all, `fill='${fill}'`) : "") +
      line(outer.all, shade) +
      line(outer.lit, lit) +
      (hair ? line(corners(size, r, inset).all, hair, faint(hairShare)) : "") +
      extra,
  );
}

function faces(night: boolean) {
  const gold = token("gold");
  const brass = token("brass");
  const black = token("black");
  const surface = token("surface", night);
  const raised = token("surface-raised", night);
  const danger = token("danger", night);
  const focus = token("focus", night);
  const lit = night ? gold : shaded(brass, 0.66);
  const shade = night ? brass : shaded(brass, 0.5);
  const bright = night ? shaded(gold, 0.9) : shaded(brass, 0.45);

  /** The large plate, with a small star cut at each corner. */
  const ornament = [6.3, 33.7]
    .flatMap((x) => [6.3, 33.7].map((y) => path(star(x, y, 2), `fill='${lit}'`)))
    .join("");
  const ringed = corners(40, 4, 0, 1.5);
  return {
    plate: plate(40, 6, 4, { fill: surface, lit, shade, hair: shade, hairShare: night ? 0.6 : 0.45, cast: true }, ornament),
    piece: plate(32, 4, 3, { fill: raised, lit, shade, hair: shade, hairShare: 0.4 }),
    "piece-hover": plate(32, 4, 3, { fill: raised, lit: bright, shade: night ? gold : bright, hair: lit, hairShare: 0.85 }),
    primary: plate(32, 4, 3, {
      fill: gold,
      lit: night ? shaded(gold, 0.92) : shaded(brass, 0.6),
      shade: brass,
      hair: black,
      hairShare: 0.3,
    }),
    "primary-hover": plate(32, 4, 3, {
      fill: shaded(gold, 0.82),
      lit: night ? shaded(gold, 0.97) : shaded(brass, 0.42),
      shade: night ? shaded(gold, 0.92) : shaded(brass, 0.42),
      hair: black,
      hairShare: 0.55,
    }),
    danger: plate(32, 4, 3, { fill: danger, lit: shaded(danger, night ? 0.88 : 0.62), shade: shaded(danger, night ? 0.6 : 0.38), hair: surface, hairShare: 0.45 }),
    quiet: plate(32, 4, 3, { lit, shade, hair: undefined }),
    /* Gold let into the plate: its edge is in shade at the upper left, and lit below. */
    inlay: plate(32, 4, 3, { fill: gold, lit: shaded(brass, 0.42), shade: shaded(gold, 0.9), hair: black, hairShare: 0.4 }),
    /* The pointer of Write: a quill of gold, its nib where it writes. */
    quill: svg(
      24,
      path(
        "M8.6 15.4C7.8 10 11.8 4.3 20.6 3.4C20.3 8.1 18 11.1 14.6 12.2L16.7 12.7C14.8 14.7 12 15.7 8.6 15.4Z",
        `fill='${gold}' stroke='${black}' stroke-width='1.25'`,
      ) +
        line("M3 21L9.4 14.4", black, " stroke-width='3' stroke-linecap='round'") +
        line("M3 21L9.4 14.4", gold, " stroke-width='1.25' stroke-linecap='round'"),
    ),
    ring: svg(
      40,
      line(ringed.all, focus, " stroke-width='3'") +
        path(star(33.5, 6.5, 6.5), `fill='${focus}' stroke='${surface}' stroke-width='1'`),
    ),
  };
}

const rules = (night: boolean) =>
  Object.entries(faces(night))
    .map(([name, image]) => `  --cut-${name}: ${image};`)
    .join("\n");

const css = `/* Cut by scripts/cut-plates.mts from the tokens. Not to be changed by hand. */
:root {
${rules(false)}
}

:root[data-theme="dark"] {
${rules(true)}
}
`;

writeFileSync(new URL("../src/ui/plates.css", import.meta.url), css);
console.log(`src/ui/plates.css: ${css.length} characters`);
