"use client";

/**
 * The day's sky alone, square, the sun in the middle: drawn once by the living sky's own code
 * and shader, from the painted pictures, as a moment of the whirl that stands still.
 */
import { useEffect, useRef } from "react";
import { makeDay, type Place } from "@/sky/day";
import { FIELD_STYLE } from "@/sky/fields";
import { aStirred } from "@/sky/hand";
import { inksOf } from "@/sky/inks";
import { aLaps } from "@/sky/laps";
import { aFlow } from "@/sky/run";
import type { Frame } from "@/sky/sky";

/** The picture's side, px. */
const SIDE = 1536;
/** Half of it in the chart's units (1000 to the book's height): the sky's styles give the
    picture three books' height or the window's diagonal, so this is about a laptop's. */
const HALF = 1850;
/** A moment of the sky that shows it well, seconds. */
const SECONDS = 20;

const frame = (): Frame => ({
  time: SECONDS,
  mist: SECONDS,
  x: 0,
  y: 0,
  dim: 0,
  woken: 1,
  surged: 0,
  trailing: 0,
  drift: SECONDS,
  stretch: 0,
  busy: false,
  covered: false,
  laps: aLaps(),
  flash: new Float32Array(6),
  wave: -1,
  small: false,
  // Words may stand anywhere on the picture, which turns: it is nowhere deeper than the blue
  // that black ones can be read on.
  hush: Float32Array.of(0, 0, SIDE, SIDE, ...new Array<number>(12).fill(0)),
  hand: aStirred(),
  day: 1,
  calm: true,
  flow: aFlow(),
  rays: [
    { k: 0, age: -1, strength: 0, wait: 0 },
    { k: 0, age: -1, strength: 0, wait: 0 },
  ],
  birds: [
    { k: 0, age: -1, strength: 0, lasts: 0, kind: "list" },
    { k: 0, age: -1, strength: 0, lasts: 0, kind: "list" },
  ],
  keeps: [],
  clear: [],
});

async function still(host: HTMLElement): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIDE;
  const gl = canvas.getContext("webgl2")!;
  const styles = inksOf(host);
  const day = (await makeDay(gl, styles.one, false))!;
  const place: Place = {
    view: { x: SIDE / 2, y: SIDE / 2, width: SIDE, height: SIDE, scale: SIDE / 2 / HALF },
    ratio: 1,
    across: SIDE,
    down: SIDE,
    level: 0,
  };
  day.layout(place);
  // Come up whole, and then painted afresh.
  const shown = frame();
  day.sky(shown);
  while (day.fading()) await new Promise((done) => requestAnimationFrame(done));
  day.layout(place);
  day.sky(shown);
  // Read at once: the canvas keeps what is drawn only until it is next shown.
  const picture = canvas.toDataURL("image/png");
  day.dispose();
  return picture;
}

export function SkyLab() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = "light";
    void still(host.current!).then((picture) => {
      host.current!.dataset.picture = picture;
    });
  }, []);

  return <div ref={host} className="sky" style={FIELD_STYLE} />;
}
