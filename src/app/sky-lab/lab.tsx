"use client";

/**
 * The clouds of the day alone, square, the sun in the middle, on nothing: made by the same code
 * and shader as the living sky's, drawn once over black and once over white, and parted from
 * those two into their colour and how much of each place they cover.
 */
import { useEffect, useRef } from "react";
import { makeDay, type Place } from "@/sky/day";
import { EXTENT } from "@/sky/day-art";
import { aFlock } from "@/sky/flock";
import { GUSTS } from "@/sky/gust";
import { aStirred } from "@/sky/hand";
import { inksOf } from "@/sky/inks";
import { aLaps } from "@/sky/laps";
import type { Frame } from "@/sky/sky";

/** The picture's side, and canvas px to a CSS px, so that the soft buffer is as large. */
const SIDE = 1536;
const RATIO = 2 / 3;
/** A moment of the sky that shows it well: golden, a little turned. */
const SECONDS = 20;

const frame = (): Frame => ({
  time: SECONDS,
  mist: SECONDS,
  x: 0,
  y: 0,
  dim: 0,
  woken: 1,
  surged: 0,
  stretch: 0,
  busy: false,
  laps: aLaps(),
  flash: new Float32Array(6),
  wave: -1,
  hush: new Float32Array(16),
  hand: aStirred(),
  day: 1,
  calm: true,
  gusts: new Float32Array(GUSTS * 4).fill(-1),
  across: new Float32Array(GUSTS),
  ebb: new Float32Array(GUSTS),
  flock: aFlock(),
  flight: { age: -1, seed: 1 },
  keeps: [],
});

const next = () => new Promise((done) => requestAnimationFrame(done));

async function clouds(host: HTMLElement): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIDE;
  const gl = canvas.getContext("webgl2")!;
  const styles = inksOf(host);
  const day = (await makeDay(gl, styles.one, true))!;
  const across = SIDE / RATIO;
  const place: Place = {
    view: { x: across / 2, y: across / 2, width: across, height: across, scale: across / 2 / EXTENT },
    ratio: RATIO,
    across: SIDE,
    down: SIDE,
    level: 0,
  };
  const still = frame();
  const shifts = new Float32Array(6);
  day.layout(place);
  // Made, and come up whole.
  while (!day.ready() || day.fading()) {
    day.sky(still, shifts);
    await next();
  }
  const over = (bare: 1 | 2) => {
    day.layout({ ...place, bare });
    day.sky(still, shifts);
    const read = new Uint8Array(SIDE * SIDE * 4);
    gl.readPixels(0, 0, SIDE, SIDE, gl.RGBA, gl.UNSIGNED_BYTE, read);
    return read;
  };
  const [black, white] = [over(1), over(2)];

  const picture = document.createElement("canvas");
  picture.width = picture.height = SIDE;
  const to = picture.getContext("2d")!;
  const made = to.createImageData(SIDE, SIDE);
  for (let row = 0; row < SIDE; row++) {
    for (let column = 0; column < SIDE; column++) {
      // The card's first row is the picture's last.
      const from = ((SIDE - 1 - row) * SIDE + column) * 4;
      const at = (row * SIDE + column) * 4;
      const let_ = (white[from] - black[from] + (white[from + 1] - black[from + 1]) + (white[from + 2] - black[from + 2])) / 3;
      const covers = Math.min(255, Math.max(0, 255 - let_));
      if (covers < 3) continue;
      for (let part = 0; part < 3; part++) made.data[at + part] = Math.min(255, (black[from + part] * 255) / covers);
      made.data[at + 3] = covers;
    }
  }
  to.putImageData(made, 0, 0);
  day.dispose();
  return picture.toDataURL("image/png");
}

export function SkyLab() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = "light";
    void clouds(host.current!).then((picture) => {
      host.current!.dataset.picture = picture;
    });
  }, []);

  return <div ref={host} className="sky" />;
}
