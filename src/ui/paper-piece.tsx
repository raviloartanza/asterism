"use client";

/**
 * A small piece of a paper, painted by the code that paints the page, at the corner where
 * the lines, the margin, and the head rule meet.
 */
import { useEffect, useRef } from "react";
import type { Paper } from "@/book/types";
import { paintPaper } from "@/page/paper";
import { whenIdle } from "@/page/when-idle";

/** The piece shown, in page units, and its width in CSS pixels, square or as tall as a page. */
const CUT = { x: 56, y: 84, size: 250 };
const SHOWN = { square: 64, tall: 104 };

export function PaperPiece({ paper: { kind, tone }, tall = false }: { paper: Paper; tall?: boolean }) {
  const [width, height] = tall ? [SHOWN.tall, (SHOWN.tall * 4) / 3] : [SHOWN.square, SHOWN.square];
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    // Taken now: the moment can come after the panel has gone and before it is called off.
    const made = canvas.current!;
    // Painted when there is a moment, so that the panel comes in without a catch.
    return whenIdle(() => {
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      made.width = Math.round(width * ratio);
      made.height = Math.round(height * ratio);
      const context = made.getContext("2d");
      if (!context) return;
      context.scale(made.width / CUT.size, made.width / CUT.size);
      context.translate(-CUT.x, -CUT.y);
      paintPaper(context, { kind, tone }, "piece");
    });
  }, [kind, tone, width, height]);
  return <canvas ref={canvas} width={width} height={Math.round(height)} aria-hidden="true" className="paper-piece" />;
}
