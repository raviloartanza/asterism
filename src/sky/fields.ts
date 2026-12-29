/**
 * The fields of blue of either sky, and the light behind the book (DESIGN.md, Effects: Fields
 * of blue, Light behind the book): soft shapes, each of a few lobes laid over one another, that
 * turn round the pole and swell, part, and close. The first paint lays them as they are at their
 * first moment, from the strings written here (sky.css), and the canvas draws the same ones on a
 * small buffer and moves them on from there (fields-shaders.ts), so that the one meets the other.
 */

/** The book's middle down the window, as the styles place it (globals.css, --book-y). */
export const BOOK_Y = 0.5;
/** From this width of the window, CSS px, all the fields are in it (sky.css). */
export const WIDE = 1024;

export type Shade = "light" | "dark" | "warm";

export type Field = {
  /** Its middle from the pole, in shares of the window's width and height. */
  at: readonly [number, number];
  shade: Shade;
  /** One turn round the pole, s. */
  turn: number;
  /** Each lobe: where from the field's middle, and half its width and height, all in shares of
      the window's shorter side. */
  lobes: readonly (readonly [number, number, number, number])[];
  /** Left out of a narrow window. */
  wide?: true;
};

/** How strong a lobe is at its middle, by the sky and its shade. */
export const STRENGTH = {
  night: { light: 0.065, dark: 0.25, warm: 0 },
  day: { light: 0.12, dark: 0.3, warm: 0.34 },
} as const;

type Lobes = Field["lobes"];
const A: Lobes = [
  [0, 0, 0.3, 0.22],
  [0.14, 0.09, 0.22, 0.18],
  [-0.12, -0.11, 0.18, 0.23],
];
const B: Lobes = [
  [0, 0, 0.24, 0.3],
  [-0.13, 0.12, 0.23, 0.17],
  [0.11, -0.1, 0.19, 0.2],
];
const C: Lobes = [
  [0, 0, 0.32, 0.19],
  [-0.17, -0.06, 0.2, 0.2],
  [0.13, 0.11, 0.21, 0.24],
];
/** The warm light round the book, reaching out between the fields of the day. */
const WARM: Lobes = [
  [0, 0, 0.2, 0.17],
  [0.09, -0.08, 0.14, 0.19],
  [-0.1, 0.06, 0.17, 0.12],
];

/** Where the six lie, and how long each takes round: the inner ones sooner. Those of a wide
    window come last, so that the first paint of a narrow one can leave them out. */
const PLACES = [
  { at: [-0.3, -0.17], turn: 300, lobes: A },
  { at: [0.34, 0.14], turn: 330, lobes: B },
  { at: [0.22, -0.32], turn: 360, lobes: C },
  { at: [-0.27, 0.33], turn: 390, lobes: B },
  { at: [-0.45, 0.05], turn: 420, lobes: C, wide: true },
  { at: [0.1, 0.46], turn: 450, lobes: A, wide: true },
] as const;

export const NIGHT_FIELDS: readonly Field[] = PLACES.map((place, i) => ({ ...place, shade: i === 0 || i === 1 || i === 5 ? "light" : "dark" }));

export const DAY_FIELDS: readonly Field[] = [
  ...PLACES.map((place, i): Field => ({ ...place, shade: i === 1 || i === 2 || i === 4 ? "dark" : "light" })),
].sort((a, b) => Number(a.wide ?? false) - Number(b.wide ?? false)).reduce<Field[]>(
  // The warm light lies among the fields that every window has.
  (all, field) => (field.wide && !all.some((f) => f.shade === "warm") ? [...all, ...warm(), field] : [...all, field]),
  [],
);

function warm(): Field[] {
  return [
    { at: [-0.13, -0.19], shade: "warm", turn: 250, lobes: WARM },
    { at: [0.18, 0.08], shade: "warm", turn: 270, lobes: WARM },
    { at: [-0.07, 0.25], shade: "warm", turn: 290, lobes: WARM },
  ];
}

/** The light behind the book: its middle from the pole and its half width and height, in
    hundredths of the window's width and height, and how strong it is. It reaches another way on
    every side. */
export const NIGHT_LIGHT = [
  { x: 0, y: 0, rx: 25.5, ry: 33.5, strength: 0.92 },
  { x: 8, y: 2, rx: 26, ry: 26, strength: 0.45 },
  { x: -2.5, y: 8.5, rx: 21.5, ry: 34, strength: 0.4 },
  { x: -4, y: -2.5, rx: 25, ry: 29.5, strength: 0.45 },
  { x: 1.5, y: -3.5, rx: 19.5, ry: 33, strength: 0.4 },
] as const;

/** How much of its light a lobe has at so many fifths of the way out: the styles' stops. */
export const FALL = [1, 0.9216, 0.7056, 0.4096, 0.1296, 0] as const;

/** The same between the stops, `r` of the way from the middle to the edge. */
export function fallAt(r: number) {
  const at = Math.min(FALL.length - 1, Math.max(0, r * (FALL.length - 1)));
  const i = Math.min(FALL.length - 2, Math.floor(at));
  return FALL[i] + (FALL[i + 1] - FALL[i]) * (at - i);
}

export type View = { width: number; height: number; poleX: number; poleY: number };
export type Lobe = { x: number; y: number; rx: number; ry: number; strength: number; shade: Shade; field: number };

/** How far a lobe sways, in shares of the window's shorter side, and how much it swells. */
const SWAY = 0.06;
const SWELL = 0.12;
const TAU = 2 * Math.PI;

/** A to and fro that is at rest at the first moment. */
const sway = (t: number, period: number, phase: number) => Math.sin((TAU * t) / period + phase) - Math.sin(phase);

/** The lobes `t` seconds on, canvas px as given by `view`, in the order they are laid. */
export function lobesOf(fields: readonly Field[], view: View, t: number, into: Lobe[] = []): Lobe[] {
  const short = Math.min(view.width, view.height);
  const strength = STRENGTH[fields === NIGHT_FIELDS ? "night" : "day"];
  let n = 0;
  // Plain loops: this runs in the frame loop, which allocates nothing.
  for (let f = 0; f < fields.length; f++) {
    const field = fields[f];
    if (field.wide && view.width < WIDE) continue;
    const turn = (TAU * t) / field.turn;
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const x = view.poleX + (field.at[0] * c - field.at[1] * s) * view.width;
    const y = view.poleY + (field.at[0] * s + field.at[1] * c) * view.height;
    for (let i = 0; i < field.lobes.length; i++) {
      const [dx, dy, rx, ry] = field.lobes[i];
      const phase = f * 2.1 + i * 1.3;
      const period = 11 + ((f * 3 + i * 5) % 7);
      const swell = 1 + SWELL * sway(t, period * 0.9, phase * 3);
      const lobe = (into[n] ??= { x: 0, y: 0, rx: 0, ry: 0, strength: 0, shade: "light", field: 0 });
      lobe.x = x + (dx + SWAY * sway(t, period, phase)) * short;
      lobe.y = y + (dy + SWAY * sway(t, period * 1.27, phase * 2)) * short;
      lobe.rx = rx * swell * short;
      lobe.ry = (ry / Math.sqrt(swell)) * short;
      lobe.strength = strength[field.shade];
      lobe.shade = field.shade;
      lobe.field = f;
      n++;
    }
  }
  into.length = n;
  return into;
}

const percent = (v: number) => +(v * 100).toFixed(2);

/** A colour so much of it, as the styles write it. */
const faint = (paint: string, share: number) => `color-mix(in srgb, ${paint} ${(share * 100).toFixed(2)}%, transparent)`;

const stops = (colour: (stop: number) => string) =>
  FALL.map((fall, i) => `${fall ? colour(fall) : "transparent"} ${i * (100 / (FALL.length - 1))}%`).join(", ");

/**
 * The fields at their first moment as a list of background images, the topmost first as the
 * styles take them. `paint` is each shade's colour; `only` takes those of every window or
 * those of a wide one.
 */
export function fieldsCss(fields: readonly Field[], paint: Record<Shade, string>, only?: "every" | "wide") {
  const strength = STRENGTH[fields === NIGHT_FIELDS ? "night" : "day"];
  return fields
    .filter((field) => !only || (only === "wide") === Boolean(field.wide))
    .flatMap((field) =>
      field.lobes.map(([dx, dy, rx, ry]) => {
        const at = `calc(50% + ${percent(field.at[0])}% + ${percent(dx)}vmin) calc(var(--book-y) + ${percent(field.at[1])}% + ${percent(dy)}vmin)`;
        return `radial-gradient(ellipse ${percent(rx)}vmin ${percent(ry)}vmin at ${at}, ${stops((fall) => faint(paint[field.shade], strength[field.shade] * fall))})`;
      }),
    )
    .reverse()
    .join(", ");
}

/** The light behind the book as background images. */
export const lightCss = (paint: string) =>
  NIGHT_LIGHT.map(
    ({ x, y, rx, ry, strength }) =>
      `radial-gradient(ellipse ${rx}% ${ry}% at calc(50% + ${x}%) calc(var(--book-y) + ${y}%), ${stops((fall) => faint(paint, strength * fall))})`,
  )
    .reverse()
    .join(", ");

const NIGHT_PAINT = { light: "var(--sky-field-light)", dark: "var(--sky-field-dark)", warm: "var(--sky-field-light)" };
const DAY_PAINT = { light: "var(--sky-day-field-light)", dark: "var(--sky-day-field-dark)", warm: "var(--sky-day-field-warm)" };

/** What the sky's element is given, for the styles to lay (sky.css). */
export const FIELD_STYLE = {
  "--sky-night-fields": fieldsCss(NIGHT_FIELDS, NIGHT_PAINT, "every"),
  "--sky-night-fields-wide": fieldsCss(NIGHT_FIELDS, NIGHT_PAINT, "wide"),
  "--sky-day-fields": fieldsCss(DAY_FIELDS, DAY_PAINT, "every"),
  "--sky-day-fields-wide": fieldsCss(DAY_FIELDS, DAY_PAINT, "wide"),
  "--sky-night-glow": lightCss("var(--sky-light)"),
} as Record<string, string>;
