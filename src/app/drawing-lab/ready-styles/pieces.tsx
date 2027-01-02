"use client";

/**
 * The pieces of paper on which the ready styles are shown: plain white paper, each with "Clear
 * skies" set in its style by the code that sets it on a page, foil and all. `npm run
 * ready-styles` takes their picture; the application shows that, rounds its corners, and
 * fetches no typeface for it.
 */
import { useEffect, useRef, useState } from "react";
import { newTextBox, textHeight } from "@/book/new";
import { READY_STYLES, type StyleId } from "@/book/styles";
import { inkOn, type TextBox } from "@/book/types";
import { pageColour } from "@/page/colours";
import { drawFoil } from "@/page/foil";
import { paintPaper, randomFrom } from "@/page/paper";
import { placed } from "@/page/text-metrics";
import { fontOf, loadTypeface } from "@/page/typefaces";
import { writeLines } from "@/page/write-lines";

/** A piece in CSS pixels, and pixels of the picture to one: sharp on the densest screens. */
const PIECE = { width: 144, height: 88 };
const DENSITY = 3;
const WORDS = "Clear skies";
/** Free at either side of the words, and how small and how large they are set. */
const MARGIN = 12;
const SIZE = { least: 20, most: 30, share: 0.36 };

async function paintPiece(canvas: HTMLCanvasElement, id: StyleId) {
  const { look } = READY_STYLES.find((style) => style.id === id)!;
  const box: TextBox = newTextBox({ ...look, id: `piece ${id}`, x: 0, y: 0, width: 2000, text: WORDS, lines: [WORDS], align: "centre" });
  await loadTypeface(box);
  canvas.width = PIECE.width * DENSITY;
  canvas.height = PIECE.height * DENSITY;
  const context = canvas.getContext("2d")!;
  const random = randomFrom(id);
  context.scale(DENSITY, DENSITY);

  // The paper of a plain white page, its grain at the size a page shows it.
  context.save();
  context.scale(0.5, 0.5);
  context.translate(-((random() * 500) | 0), -((random() * 900) | 0));
  paintPaper(context, { kind: "plain", tone: "white" }, id);
  context.restore();

  // Large where the style is large, so that they differ as they will on a page, and never past
  // the piece.
  const wide = placed({ text: WORDS, x: 0, baseline: 0, anchor: "start" }, box, fontOf(box)).width;
  const size = Math.min(SIZE.most, Math.max(SIZE.least, box.size * SIZE.share));
  const scale = Math.min(size / box.size, (PIECE.width - 2 * MARGIN) / wide);
  context.translate(PIECE.width / 2, PIECE.height / 2);
  context.scale(scale, scale);
  const sized = { ...box, width: wide, height: textHeight(box) };
  context.translate(-sized.width / 2, -sized.height / 2);
  if (sized.finish === "ink") {
    context.fillStyle = pageColour(inkOn(sized.colour, "white"));
    writeLines(context, sized);
  } else drawFoil(context, sized, sized.finish, "white");
}

export function Pieces() {
  const list = useRef<HTMLOListElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void Promise.all([...list.current!.querySelectorAll("canvas")].map((canvas) => paintPiece(canvas, canvas.dataset.style as StyleId))).then(
      () => setReady(true),
    );
  }, []);
  return (
    <ol ref={list} data-pieces data-ready={ready} style={{ width: PIECE.width }}>
      {READY_STYLES.map(({ id }) => (
        <li key={id}>
          <canvas data-style={id} style={{ ...PIECE, display: "block" }} />
        </li>
      ))}
    </ol>
  );
}
