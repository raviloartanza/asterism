/**
 * The visitor's typefaces (DESIGN.md, Typography), in the order the font menu shows them,
 * each with the faces its family has beside the upright one.
 */
export const TYPEFACES = [
  { id: "caveat", name: "Caveat", group: "handwriting", bold: true },
  { id: "kalam", name: "Kalam", group: "handwriting", bold: true },
  { id: "reenie-beanie", name: "Reenie Beanie", group: "handwriting" },
  { id: "shadows-into-light", name: "Shadows Into Light", group: "handwriting" },
  { id: "homemade-apple", name: "Homemade Apple", group: "handwriting" },
  { id: "permanent-marker", name: "Permanent Marker", group: "marker" },
  { id: "rock-salt", name: "Rock Salt", group: "marker" },
  { id: "covered-by-your-grace", name: "Covered By Your Grace", group: "marker" },
  { id: "im-fell-english", name: "IM Fell English", group: "old-print", italic: true },
  { id: "im-fell-double-pica", name: "IM Fell Double Pica", group: "old-print", italic: true },
  { id: "cinzel", name: "Cinzel", group: "old-print", bold: true },
  { id: "playfair-display", name: "Playfair Display", group: "old-print", bold: true, italic: true },
  { id: "lora", name: "Lora", group: "old-print", bold: true, italic: true },
  { id: "young-serif", name: "Young Serif", group: "old-print" },
  { id: "special-elite", name: "Special Elite", group: "typewriter" },
  { id: "courier-prime", name: "Courier Prime", group: "typewriter", bold: true, italic: true },
  { id: "cutive-mono", name: "Cutive Mono", group: "typewriter" },
  { id: "instrument-sans", name: "Instrument Sans", group: "plain", bold: true, italic: true },
  { id: "nunito", name: "Nunito", group: "plain", bold: true, italic: true },
  { id: "bagel-fat-one", name: "Bagel Fat One", group: "plain" },
  { id: "shrikhand", name: "Shrikhand", group: "plain" },
  { id: "chango", name: "Chango", group: "plain" },
] as const;

export type TypefaceId = (typeof TYPEFACES)[number]["id"];

/** Which faces a typeface has: the bar offers only those. */
export function facesOf(id: TypefaceId): { bold: boolean; italic: boolean } {
  const face = TYPEFACES.find((one) => one.id === id)! as { bold?: boolean; italic?: boolean };
  return { bold: Boolean(face.bold), italic: Boolean(face.italic) };
}
