"use client";

/**
 * A small piece of a paper, painted by the code that paints the page, at the corner where
 * the lines, the margin, and the head rule meet.
 */
import { useEffect, useRef } from "react";
import type { Paper } from "@/book/types";
import { paintPaper } from "@/page/paper";
import { whenIdle } from "@/page/when-idle";

/** The piece shown, in page units, and its size in CSS pixels. */
const CUT = { x: 56, y: 84, size: 250 };
const SHOWN = 64;

export function PaperPiece({ paper: { kind, tone } }: { paper: Paper }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    // Taken now: the moment can come after the panel has gone and before it is called off.
    const made = canvas.current!;
    // Painted when there is a moment, so that the panel comes in without a catch.
    return whenIdle(() => {
      made.width = made.height = Math.round(SHOWN * Math.min(2, window.devicePixelRatio || 1));
      const context = made.getContext("2d");
      if (!context) return;
      context.scale(made.width / CUT.size, made.height / CUT.size);
      context.translate(-CUT.x, -CUT.y);
      paintPaper(context, { kind, tone }, "piece");
    });
  }, [kind, tone]);
  return <canvas ref={canvas} width={SHOWN} height={SHOWN} aria-hidden="true" className="paper-piece" />;
}
