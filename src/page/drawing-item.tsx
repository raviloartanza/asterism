"use client";

/**
 * A drawing on the flat page (DESIGN.md, Drawing): a sheet of it on a canvas of its own,
 * painted by the code that paints it everywhere (ink.ts) and anew only when it changes, and
 * the lines of it that are still there, where a press takes it.
 */
import { memo, useLayoutEffect, useMemo, useRef } from "react";
import { linesLeft } from "@/book/drawing";
import type { Drawing, Paper } from "@/book/types";
import { paintOwn, type Sheet } from "./ink";

/** How far a press reaches from a line, in page units at least, and in CSS px for a finger. */
const REACH = { mouse: 12, finger: 22 };

export function DrawingSheet({
  drawing,
  sheet,
  tone,
  density,
}: {
  drawing: Drawing;
  sheet: Sheet;
  tone: Paper["tone"];
  /** Device pixels to a page unit. */
  density: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const width = Math.max(1, Math.ceil(drawing.width * density));
  const height = Math.max(1, Math.ceil(drawing.height * density));
  const { id, strokes, frame } = drawing;
  const across = drawing.width;
  useLayoutEffect(() => {
    paintOwn(canvas.current!, { id, strokes, frame, width: across }, sheet, tone, density);
  }, [id, strokes, frame, across, width, height, sheet, tone, density]);
  return (
    <canvas ref={canvas} width={width} height={height} className="page-sheet" data-sheet={sheet} aria-hidden="true" />
  );
}

/** One line as a press meets it, built only when it is another. */
const Way = memo(function Way({ line, across }: { line: ReturnType<typeof linesLeft>[number]; across: number }) {
  let d = `M${line.points[0]} ${line.points[1]}`;
  // A dot has no way of its own.
  if (line.points.length === 2) d += "h0.1";
  for (let at = 2; at < line.points.length; at += 2) d += `L${line.points[at]} ${line.points[at + 1]}`;
  return <path d={d} strokeWidth={across} />;
});

/** Where a press takes the drawing: on its lines, never in the empty room between them. */
export function DrawingHit({ drawing, scale, touch }: { drawing: Drawing; scale: number; touch: boolean }) {
  const { strokes, frame, width, height } = drawing;
  const lines = useMemo(() => linesLeft({ strokes }), [strokes]);
  const share = width / frame.width;
  const reach = Math.max(REACH.mouse, touch ? REACH.finger / scale : 0) * 2;
  return (
    <svg
      className="drawing-hit"
      width={width}
      height={height}
      viewBox={`${frame.x} ${frame.y} ${frame.width} ${frame.height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      {lines.map((line, at) => (
        <Way key={at} line={line} across={Math.round(Math.max(line.width, reach / share))} />
      ))}
    </svg>
  );
}
