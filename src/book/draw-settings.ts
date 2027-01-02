/**
 * What the drawing tools are set to (DESIGN.md, Drawing: "Draw in use"): the tool in use, and
 * each tool's own width and colour, which stay across a reload. What was kept is read part by
 * part, and never guessed at.
 */
import { PAPER_INK } from "./types";
import { DRAW_TOOLS, METALS, TOOL_WIDTHS, type Colour, type DrawTool, type Metal, type Stroke } from "./types";
import { readColour } from "./schema";

export type DrawSettings = {
  tool: DrawTool;
  widths: Record<DrawTool, number>;
  pen: Colour;
  marker: Colour;
  metal: Metal;
};

export const FIRST_SETTINGS: DrawSettings = {
  tool: "pen",
  widths: { pen: TOOL_WIDTHS.pen.first, marker: TOOL_WIDTHS.marker.first, gold: TOOL_WIDTHS.gold.first, eraser: TOOL_WIDTHS.eraser.first },
  pen: PAPER_INK,
  marker: "ochre-light",
  metal: "gold",
};

const within = (tool: DrawTool, width: number) => Math.min(TOOL_WIDTHS[tool].max, Math.max(TOOL_WIDTHS[tool].min, Math.round(width)));

export function readDrawSettings(value: unknown): DrawSettings {
  const kept = (typeof value === "object" && value) as Partial<Record<keyof DrawSettings, unknown>> | false;
  if (!kept) return FIRST_SETTINGS;
  const widths = (typeof kept.widths === "object" && kept.widths) as Partial<Record<DrawTool, unknown>> | false;
  const width = (tool: DrawTool) => {
    const own = widths ? widths[tool] : undefined;
    return typeof own === "number" && within(tool, own) === own ? own : FIRST_SETTINGS.widths[tool];
  };
  const colour = (own: unknown, first: Colour) => {
    const read = readColour(own);
    return read.ok ? read.value : first;
  };
  return {
    tool: DRAW_TOOLS.find((tool) => tool === kept.tool) ?? FIRST_SETTINGS.tool,
    widths: { pen: width("pen"), marker: width("marker"), gold: width("gold"), eraser: width("eraser") },
    pen: colour(kept.pen, FIRST_SETTINGS.pen),
    marker: colour(kept.marker, FIRST_SETTINGS.marker),
    metal: METALS.find((metal) => metal === kept.metal) ?? FIRST_SETTINGS.metal,
  };
}

/** The width of the tool in use. */
export const widthOf = ({ tool, widths }: DrawSettings) => widths[tool];

export const withWidth = (settings: DrawSettings, tool: DrawTool, width: number): DrawSettings => ({
  ...settings,
  widths: { ...settings.widths, [tool]: within(tool, width) },
});

/** The tool in use given a colour: for gold it is a metal, and the eraser takes none. */
export function withColour(settings: DrawSettings, colour: Colour | Metal): DrawSettings {
  if (settings.tool === "gold") {
    const metal = METALS.find((one) => one === colour);
    return metal ? { ...settings, metal } : settings;
  }
  if (settings.tool === "eraser" || colour === "gold" || colour === "silver") return settings;
  return { ...settings, [settings.tool]: colour };
}

/** What a stroke of the tool in use is made of, before it has places. */
export type Start = Stroke extends infer S ? (S extends Stroke ? Omit<S, "points"> : never) : never;

export function strokeStart(settings: DrawSettings): Start {
  const { tool, widths, pen, marker, metal } = settings;
  if (tool === "pen") return { tool, width: widths.pen, colour: pen, finish: "ink" };
  if (tool === "marker") return { tool, width: widths.marker, colour: marker };
  if (tool === "gold") return { tool, width: widths.gold, finish: metal };
  return { tool, width: widths.eraser };
}
