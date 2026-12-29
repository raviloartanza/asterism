/**
 * The visitor's typefaces (DESIGN.md, Typography), in the order the font menu shows them,
 * each with the faces its family really has: the weights offered, and whether it has an
 * italic. Nothing is slanted or thickened by the browser.
 */
const PLAIN = [400];
const TO_BOLD = [400, 500, 600, 700];
const TO_BLACK = [400, 500, 600, 700, 800, 900];

export const TYPEFACES = [
  { id: "caveat", name: "Caveat", group: "handwriting", weights: TO_BOLD },
  { id: "kalam", name: "Kalam", group: "handwriting", weights: [300, 400, 700] },
  { id: "reenie-beanie", name: "Reenie Beanie", group: "handwriting", weights: PLAIN },
  { id: "shadows-into-light", name: "Shadows Into Light", group: "handwriting", weights: PLAIN },
  { id: "homemade-apple", name: "Homemade Apple", group: "handwriting", weights: PLAIN },
  { id: "permanent-marker", name: "Permanent Marker", group: "marker", weights: PLAIN },
  { id: "rock-salt", name: "Rock Salt", group: "marker", weights: PLAIN },
  { id: "covered-by-your-grace", name: "Covered By Your Grace", group: "marker", weights: PLAIN },
  { id: "im-fell-english", name: "IM Fell English", group: "old-print", weights: PLAIN, italic: true },
  { id: "im-fell-double-pica", name: "IM Fell Double Pica", group: "old-print", weights: PLAIN, italic: true },
  { id: "cinzel", name: "Cinzel", group: "old-print", weights: TO_BLACK },
  { id: "playfair-display", name: "Playfair Display", group: "old-print", weights: TO_BLACK, italic: true },
  { id: "lora", name: "Lora", group: "old-print", weights: TO_BOLD, italic: true },
  { id: "young-serif", name: "Young Serif", group: "old-print", weights: PLAIN },
  { id: "special-elite", name: "Special Elite", group: "typewriter", weights: PLAIN },
  { id: "courier-prime", name: "Courier Prime", group: "typewriter", weights: [400, 700], italic: true },
  { id: "cutive-mono", name: "Cutive Mono", group: "typewriter", weights: PLAIN },
  { id: "instrument-sans", name: "Instrument Sans", group: "plain", weights: TO_BOLD, italic: true },
  { id: "nunito", name: "Nunito", group: "plain", weights: [200, 300, 400, 500, 600, 700, 800, 900], italic: true },
  { id: "bagel-fat-one", name: "Bagel Fat One", group: "plain", weights: PLAIN },
  { id: "shrikhand", name: "Shrikhand", group: "plain", weights: PLAIN },
  { id: "chango", name: "Chango", group: "plain", weights: PLAIN },
] as const;

export type TypefaceId = (typeof TYPEFACES)[number]["id"];

export const GROUPS = {
  handwriting: "Handwriting",
  marker: "Marker",
  "old-print": "Old print",
  typewriter: "Typewriter",
  plain: "Plain and loud",
} as const satisfies Record<(typeof TYPEFACES)[number]["group"], string>;

/** Which faces a typeface has: the bar and the panel offer only those. */
export function facesOf(id: TypefaceId): { weights: readonly number[]; bold: boolean; italic: boolean } {
  const face = TYPEFACES.find((one) => one.id === id)! as { weights: readonly number[]; italic?: boolean };
  return { weights: face.weights, bold: face.weights.some((weight) => weight >= 600), italic: Boolean(face.italic) };
}

/** The face a typeface has that is nearest to the one asked for: the lighter of two as near. */
export function nearestFace(id: TypefaceId, weight: number, italic: boolean) {
  const { weights, italic: slanted } = facesOf(id);
  return {
    weight: weights.reduce((best, one) => (Math.abs(one - weight) < Math.abs(best - weight) ? one : best)),
    italic: italic && slanted,
  };
}
