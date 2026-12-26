/**
 * Where the rules of lined and squared paper run, in page units (DESIGN.md, Papers): at
 * `first` and every `pitch` from it, on both papers. What paints them and what sets writing
 * on them read it from here. Lined paper has none above its first; squared paper is ruled
 * from edge to edge.
 */
export const RULES = { first: 180, pitch: 55, margin: 116 } as const;
