/**
 * Where the rules of lined and squared paper run, in page units (DESIGN.md, Papers): at
 * `first` and every `pitch` from it, on both papers. What paints them and what sets writing
 * on them read it from here. Lined paper has none above its first; squared paper is ruled
 * from edge to edge.
 */
import { PAGE_HEIGHT } from "@/book/types";

export const RULES = { first: 180, pitch: 55, margin: 116 } as const;
/** The last rule of lined paper: a foot of the sheet, at least 72 units, is left under it. */
export const LAST_RULE = RULES.first + Math.floor((PAGE_HEIGHT - 72 - RULES.first) / RULES.pitch) * RULES.pitch;
