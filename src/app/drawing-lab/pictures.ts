/**
 * Pictures of no place in particular, made from numbers, for the drawing lab: a sky, hills,
 * water, and fine detail, the same at every making, so that two drawings of them can be
 * compared and a mount seen round something like a photo.
 */
import { newPhoto } from "@/book/photo";
import { landedSticker } from "@/book/sticker";
import { MOUNTS, type Cutout, type Photo, type Sticker } from "@/book/types";
import { serveCutouts } from "@/page/cutouts";
import { servePhotos, type PhotoSource } from "@/page/photos";

const seeded = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

function paint(width: number, height: number, seed: number) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const context = canvas.getContext("2d")!;
  const random = seeded(seed);
  const band = (top: number, bottom: number, from: string, to: string) => {
    const gradient = context.createLinearGradient(0, top, 0, bottom);
    gradient.addColorStop(0, from);
    gradient.addColorStop(1, to);
    context.fillStyle = gradient;
    context.fillRect(0, top, width, bottom - top);
  };
  const horizon = height * (0.5 + random() * 0.14);
  const [high, low] = seed % 3 === 0 ? ["#34467c", "#f0a070"] : ["#3f72b0", "#cfdfee"];
  band(0, horizon, high, low);
  // Clouds: many soft rounds.
  for (let i = 0; i < 90; i++) {
    context.fillStyle = `rgb(250 246 238 / ${0.04 + random() * 0.08})`;
    context.beginPath();
    context.ellipse(random() * width, random() * horizon * 0.55, 30 + random() * width * 0.12, 8 + random() * height * 0.035, 0, 0, 7);
    context.fill();
  }
  // Ranges, each nearer and darker.
  ["#8595b4", "#55697f", "#2f4a3c"].forEach((colour, index) => {
    context.fillStyle = colour;
    context.beginPath();
    context.moveTo(0, horizon);
    let y = horizon - height * (0.24 - index * 0.08);
    for (let x = 0; x <= width; x += width / 96) {
      y = Math.min(horizon - 4, Math.max(horizon - height * (0.34 - index * 0.1), y + (random() - 0.5) * height * (0.04 - index * 0.008)));
      context.lineTo(x, y);
    }
    context.lineTo(width, horizon);
    context.fill();
  });
  band(horizon, height, "#5c7c98", "#1c3a4c");
  for (let i = 0; i < 1400; i++) {
    const y = horizon + random() ** 1.6 * (height - horizon);
    context.fillStyle = random() < 0.5 ? "rgb(225 236 244 / 0.35)" : "rgb(12 36 50 / 0.35)";
    context.fillRect(random() * width, y, 4 + random() * width * 0.04 * (y / height), 1 + (y - horizon) * 0.006);
  }
  // Grain, as of a real photo.
  for (let i = 0; i < (width * height) / 60; i++) {
    context.fillStyle = random() < 0.5 ? "rgb(255 255 255 / 0.09)" : "rgb(0 0 0 / 0.09)";
    context.fillRect(random() * width, random() * height, 2, 2);
  }
  return canvas;
}

const blobOf = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve) => canvas.toBlob((blob) => resolve(blob!), "image/jpeg", 0.92));

async function sourceOf(picture: HTMLCanvasElement | Blob): Promise<PhotoSource> {
  const blob = picture instanceof Blob ? picture : await blobOf(picture);
  const whole = await createImageBitmap(blob);
  const by = 480 / Math.max(whole.width, whole.height);
  const small = Object.assign(document.createElement("canvas"), { width: Math.round(whole.width * by), height: Math.round(whole.height * by) });
  small.getContext("2d")!.drawImage(whole, 0, 0, small.width, small.height);
  const source = { blob, small: await blobOf(small), width: whole.width, height: whole.height };
  whole.close();
  return source;
}

/** Their shapes: wide, upright, square, and wide again. */
export const SHAPES = [
  [1600, 1200],
  [1200, 1600],
  [1400, 1400],
  [1800, 1200],
  [1500, 1125],
] as const;

/** Serves the lab's pictures as stored photos "lab-0" to "lab-4"; `given` takes their places. */
export function serveLabPictures(given: readonly Blob[] = []) {
  const made = new Map<string, Promise<PhotoSource>>();
  servePhotos(async (id) => {
    const index = Number(id.slice("lab-".length));
    let source = made.get(id);
    if (!source) {
      const [width, height] = SHAPES[index];
      made.set(id, (source = sourceOf(given[index] ?? paint(width, height, index + 3))));
    }
    return source;
  });
}

/** Where each mount's photo lies on a lab page, and how wide it is. */
const PLACES = [
  { x: 310, y: 250, width: 460, tilt: -4 },
  { x: 770, y: 390, width: 380, tilt: 3 },
  { x: 330, y: 720, width: 430, tilt: 2 },
  { x: 750, y: 900, width: 500, tilt: -3 },
  { x: 430, y: 1180, width: 560, tilt: 1.5 },
] as const;

/** The five pictures, each in one of the five mounts. */
export const labPhotos = (seeds: number): Photo[] =>
  MOUNTS.map((mount, index) => {
    const [width, height] = SHAPES[index];
    const { x, y, tilt, width: wide } = PLACES[index];
    const photo = newPhoto({ id: `m${index}`, photo: `lab-${index}`, natural: { width, height }, x, y, mount, seed: seeds + index * 977 });
    return { ...photo, width: wide, height: (wide * height) / width, tilt };
  });

/** A closed line round (cx, cy) whose radius goes in and out: arms, and the bays between them. */
const blob = (cx: number, cy: number, radius: number, arms: number, deep: number) =>
  Array.from({ length: 240 }, (_, at): [number, number] => {
    const turn = (at / 240) * Math.PI * 2;
    const r = radius * (1 + deep * Math.sin(turn * arms));
    return [Math.round((cx + r * Math.cos(turn)) * 10) / 10, Math.round((cy + r * Math.sin(turn)) * 10) / 10];
  });

/** Cut-outs over the lab's pictures: round, deeply notched, and with corners. */
const CUTOUTS: Cutout[] = [
  { photo: "lab-0", line: blob(800, 600, 430, 7, 0.22) },
  { photo: "lab-1", line: blob(600, 800, 440, 3, 0.12) },
  { photo: "lab-2", line: [[200, 200], [1200, 320], [760, 640], [1180, 1180], [260, 1080], [520, 660]] as [number, number][] },
].map((cutout, index) => ({ ...cutout, id: `cut-${index}`, bookId: "lab", name: `Cut-out ${index + 1}`, kept: true, added: index }));

const STUCK = [
  { x: 330, y: 340, width: 500, tilt: -6 },
  { x: 760, y: 720, width: 520, tilt: 4 },
  { x: 420, y: 1120, width: 420, tilt: 2 },
] as const;

/** The three, each once large and tilted, and one of them again small. */
export function labStickers(): Sticker[] {
  serveCutouts((id) => CUTOUTS.find((cutout) => cutout.id === id));
  const large = CUTOUTS.map((cutout, index) => {
    const { x, y, width, tilt } = STUCK[index];
    const made = landedSticker({ id: `s${index}`, cutout: cutout.id, line: cutout.line, x, y });
    return { ...made, width, height: (width * made.height) / made.width, tilt };
  });
  const small = landedSticker({ id: "s3", cutout: "cut-0", line: CUTOUTS[0].line, x: 880, y: 1240 });
  return [...large, { ...small, width: 160, height: (160 * small.height) / small.width, tilt: 0 }];
}
