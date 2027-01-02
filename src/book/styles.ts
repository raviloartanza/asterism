/** The eight ready styles (DESIGN.md, Ready Styles), each a whole look put on in one step. */
import { PAPER_INK, type Look } from "./types";

type Style = { id: string; name: string; look: Omit<Look, "align"> };

/** What most of them share. `black` is the paper's own ink, which is white on black paper. */
const INK = { weight: 400, italic: false, underline: false, colour: PAPER_INK, finish: "ink", letterSpacing: 0 } as const;

export const READY_STYLES = [
  {
    id: "gold-title",
    name: "Gold title",
    look: { ...INK, typeface: "cinzel", weight: 600, size: 84, letterSpacing: 0.04, lineSpacing: 1.1, finish: "gold" },
  },
  { id: "chapter", name: "Chapter", look: { ...INK, typeface: "im-fell-double-pica", size: 72, lineSpacing: 1.1 } },
  {
    id: "map-note",
    name: "Map note",
    look: { ...INK, typeface: "im-fell-english", italic: true, size: 34, letterSpacing: 0.02, lineSpacing: 1.3, colour: "rubric" },
  },
  { id: "handwriting", name: "Handwriting", look: { ...INK, typeface: "caveat", weight: 500, size: 44, lineSpacing: 1.25 } },
  { id: "letter", name: "Letter", look: { ...INK, typeface: "homemade-apple", size: 34, lineSpacing: 1.6, colour: "dusk" } },
  { id: "typed", name: "Typed", look: { ...INK, typeface: "special-elite", size: 34, lineSpacing: 1.4 } },
  { id: "marker", name: "Marker", look: { ...INK, typeface: "permanent-marker", size: 56, lineSpacing: 1.15, colour: "midnight" } },
  { id: "plain", name: "Plain", look: { ...INK, typeface: "instrument-sans", weight: 500, size: 34, lineSpacing: 1.45 } },
] as const satisfies readonly Style[];

export type StyleId = (typeof READY_STYLES)[number]["id"];
export type StyleLook = Style["look"];

export const HANDWRITING = READY_STYLES[3].look;

/** The ready style a look is, where it is one: all that a style says is the same. */
export const styleOf = (look: StyleLook): StyleId | null =>
  READY_STYLES.find((style) => Object.entries(style.look).every(([key, value]) => look[key as keyof StyleLook] === value))?.id ?? null;
