"use client";

/**
 * Width and colour while Draw is in use (DESIGN.md, Drawing: "Draw in use"): the small plates
 * at the dock, and *Line* in the panel, which "More colours" opens with the free picker.
 */
import { GoldTile } from "./gold-tile";
import { useLayoutEffect, useRef } from "react";
import { HUES } from "@/book/colour";
import { strokeStart, type DrawSettings } from "@/book/draw-settings";
import { TENTHS, TOOL_WIDTHS, type Paper, type Stroke } from "@/book/types";
import { pageColour } from "@/page/colours";
import { paintSheet } from "@/page/ink";
import { ColourPicker } from "./colour-picker";
import type { DrawPlateProps } from "./draw-tools";
import { Part } from "./panel-row";
import { Slider } from "./slider";
import { Chosen, Inks } from "./swatches";

/** The sample's room, in CSS px. */
const SAMPLE = { width: 280, height: 72 };
const PLACES = 48;

/** A line of a hand across the sample, in its page units: heavier where it dwells. */
function wave(width: number, height: number, pressed: boolean) {
  const points: number[] = [];
  for (let at = 0; at <= PLACES; at++) {
    const along = at / PLACES;
    const x = width * (0.08 + 0.84 * along);
    const y = height * (0.5 - 0.2 * Math.sin(along * Math.PI * 2));
    points.push(Math.round(x * TENTHS), Math.round(y * TENTHS));
    if (pressed) points.push(Math.round(35 + 45 * Math.sin(along * Math.PI)));
  }
  return points;
}

/** A real line of the tool, on the page's own paper and as large as on the page. */
function Sample({ settings, tone, scale }: { settings: DrawSettings; tone: Paper["tone"]; scale: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const element = canvas.current!;
    const dpr = window.devicePixelRatio || 1;
    element.width = Math.round(SAMPLE.width * dpr);
    element.height = Math.round(SAMPLE.height * dpr);
    const context = element.getContext("2d");
    if (!context) return;
    const [width, height] = [SAMPLE.width / scale, SAMPLE.height / scale];
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = pageColour(`paper-${tone}`);
    context.fillRect(0, 0, element.width, element.height);
    context.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    const start = strokeStart(settings);
    const line = (start.tool === "pen" || start.tool === "gold"
      ? { ...start, points: wave(width, height, true) }
      : { ...start, points: wave(width, height, false) }) as Stroke;
    // The eraser leaves nothing of its own: it is shown as what it takes from a broad line.
    const strokes: Stroke[] =
      start.tool === "eraser"
        ? [
            { tool: "marker", width: Math.max(40, start.width), colour: "ochre-light", points: wave(width, height, false) },
            { ...(line as Extract<Stroke, { tool: "eraser" }>), points: [width * 5, height * 2, width * 5, height * 8] },
          ]
        : [line];
    const sheet = start.tool === "pen" || start.tool === "gold" ? "ink" : "marker";
    paintSheet(context, strokes, sheet, tone, dpr * scale, "sample");
  }, [settings, tone, scale]);
  return (
    <canvas
      ref={canvas}
      className="draw-sample"
      style={{ width: SAMPLE.width, height: SAMPLE.height, background: `var(--color-paper-${tone})` }}
      aria-hidden="true"
    />
  );
}

function Width({ draw }: Pick<DrawPlateProps, "draw">) {
  const { tool } = draw.settings;
  const { min, max, first } = TOOL_WIDTHS[tool];
  return <Slider name="Width" value={draw.width} min={min} max={max} step={1} rest={first} said={(width) => `${width}`} onChange={draw.setWidth} />;
}

/** The two foils of the gold tool. */
function Foils({ draw }: Pick<DrawPlateProps, "draw">) {
  return (
    <div role="group" aria-label="Foil" className="finishes">
      <GoldTile />
      {(["gold", "silver"] as const).map((metal) => (
        <button
          key={metal}
          type="button"
          aria-label={metal === "gold" ? "Gold foil" : "Silver foil"}
          aria-pressed={draw.settings.metal === metal}
          className="finish"
          data-finish={metal}
          onClick={() => draw.setColour(metal)}
        >
          <span className="finish-dab" aria-hidden="true" />
          {metal === "gold" ? "Gold" : "Silver"}
          {draw.settings.metal === metal && <Chosen />}
        </button>
      ))}
    </div>
  );
}

/** What the pen or the marker is in, as the inks show it. */
const inkOfTool = ({ tool, pen, marker }: DrawSettings) => ({ colour: tool === "marker" ? marker : pen, finish: "ink" as const });

export function DrawPlateContent({ kind, draw, paper, scale, onMore }: DrawPlateProps) {
  if (kind === "width") {
    return (
      <>
        <Sample settings={draw.settings} tone={paper.tone} scale={scale} />
        <Width draw={draw} />
      </>
    );
  }
  if (draw.settings.tool === "gold") return <Foils draw={draw} />;
  const ink = inkOfTool(draw.settings);
  return (
    <>
      <Inks item={ink} paper={paper} onPick={draw.setColour} />
      <button
        type="button"
        className="swatch swatch-any more-colours"
        style={{ "--hues": HUES, ...(ink.colour.startsWith("#") && { "--ink": ink.colour }) } as React.CSSProperties}
        aria-label="More colours"
        data-tip="More colours"
        onClick={onMore}
      />
    </>
  );
}

/** *Line* in the panel while Draw is in use: the tool's colour with the free picker, and its width. */
export function DrawLinePart({ draw, paper }: Pick<DrawPlateProps, "draw" | "paper">) {
  const { tool } = draw.settings;
  const ink = inkOfTool(draw.settings);
  return (
    <Part id="line" name="Line">
      {tool === "gold" && <Foils draw={draw} />}
      {(tool === "pen" || tool === "marker") && (
        <div className="wide">
          <Inks item={ink} paper={paper} onPick={draw.setColour} />
          <ColourPicker key={tool} enter={false} colour={ink.colour} onPick={(colour) => draw.setColour(colour as `#${string}`)} />
        </div>
      )}
      <Width draw={draw} />
    </Part>
  );
}
