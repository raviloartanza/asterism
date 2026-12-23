/** The visitor's typefaces (DESIGN.md, Typography), in the order the font menu shows them. */
export const TYPEFACES = [
  { id: "caveat", name: "Caveat", group: "handwriting" },
  { id: "kalam", name: "Kalam", group: "handwriting" },
  { id: "reenie-beanie", name: "Reenie Beanie", group: "handwriting" },
  { id: "shadows-into-light", name: "Shadows Into Light", group: "handwriting" },
  { id: "homemade-apple", name: "Homemade Apple", group: "handwriting" },
  { id: "permanent-marker", name: "Permanent Marker", group: "marker" },
  { id: "rock-salt", name: "Rock Salt", group: "marker" },
  { id: "covered-by-your-grace", name: "Covered By Your Grace", group: "marker" },
  { id: "young-serif", name: "Young Serif", group: "storybook" },
  { id: "lora", name: "Lora", group: "storybook" },
  { id: "playfair-display", name: "Playfair Display", group: "storybook" },
  { id: "im-fell-english", name: "IM Fell English", group: "storybook" },
  { id: "special-elite", name: "Special Elite", group: "typewriter" },
  { id: "courier-prime", name: "Courier Prime", group: "typewriter" },
  { id: "cutive-mono", name: "Cutive Mono", group: "typewriter" },
  { id: "hanken-grotesk", name: "Hanken Grotesk", group: "plain" },
  { id: "nunito", name: "Nunito", group: "plain" },
  { id: "bagel-fat-one", name: "Bagel Fat One", group: "plain" },
  { id: "shrikhand", name: "Shrikhand", group: "plain" },
  { id: "chango", name: "Chango", group: "plain" },
] as const;

export type TypefaceId = (typeof TYPEFACES)[number]["id"];
