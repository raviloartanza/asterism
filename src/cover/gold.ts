/**
 * The gold of the cover (docs/ARCHITECTURE.md, "The gold of the cover"): the figure and the
 * title, drawn once on a sheet that the 3D book reads as two maps of its leather. Red is where
 * the surface is metal, green how deep it is pressed; the stars that are not of the figure are
 * pressed blind, in green alone. The sheet holds the front board and, beside it, the spine
 * unrolled (`CLOSED_BOOK.sheet`).
 */
import { CLOSED_BOOK } from "@/book/closed-book";
import { COVER_STARS, SQUARE, type Constellation, type CoverStar } from "@/book/constellation";
import { titleLines } from "@/book/title";
import { GLYPHS } from "./stars";

const { figure: place, title: lettering, spine, sheet } = CLOSED_BOOK;

/** Page units to one unit of the figure's square. */
const UNIT = place.side / SQUARE;
/** As the drawing lays them (cover.css): a figure's star is larger than an unlit one. */
const GOLD_STAR = 1.22;
const LINE = 6.2 * UNIT;
/** The spine's lettering, and the room a line of it has along the spine. */
const SPINE_SIZE = 66;
const SPINE_ROOM = spine.title.to - spine.title.from - 40;

type Spot = { x: number; y: number };

export type Pressed =
  | ({ kind: "star"; magnitude: CoverStar["magnitude"]; scale: number; metal: boolean } & Spot)
  | { kind: "line"; from: Spot; to: Spot; metal: true }
  | ({ kind: "text"; text: string; size: number; turned: boolean; metal: true } & Spot);

/** A title as its lines, and how much smaller than the lettering they are set. */
export type Set = { lines: string[]; scale: number };

const onSheet = ({ x, y }: Spot): Spot => ({ x: place.x + x * UNIT, y: place.y + y * UNIT });

/** What is pressed, in the order it is stamped: the lines, then the stars over them, then the title. */
export function pressedInto(figure: Constellation | null, front: Set, down: Set): Pressed[] {
  const lines: Pressed[] = (figure?.lines ?? []).map(([a, b]) => ({
    kind: "line",
    from: onSheet(figure!.stars[a]),
    to: onSheet(figure!.stars[b]),
    metal: true,
  }));
  const joined = (star: Spot) => figure?.stars.some(({ x, y }) => x === star.x && y === star.y) ?? false;
  const blind: Pressed[] = COVER_STARS.filter((star) => !joined(star)).map((star) => ({
    kind: "star",
    ...onSheet(star),
    magnitude: star.magnitude,
    scale: UNIT,
    metal: false,
  }));
  const gold: Pressed[] = (figure?.stars ?? []).map((star) => ({
    kind: "star",
    ...onSheet(star),
    magnitude: COVER_STARS.find(({ x, y }) => x === star.x && y === star.y)?.magnitude ?? 2,
    scale: UNIT * GOLD_STAR,
    metal: true,
  }));

  const size = lettering.size * front.scale;
  const step = size * lettering.leading;
  const stamped: Pressed[] = front.lines.map((text, at) => ({
    kind: "text",
    text,
    x: lettering.x,
    y: lettering.y + (at - (front.lines.length - 1) / 2) * step,
    size,
    turned: false,
    metal: true,
  }));
  const small = SPINE_SIZE * down.scale;
  const across = small * lettering.leading;
  const along: Pressed[] = down.lines.map((text, at) => ({
    kind: "text",
    text,
    // Read head to tail, the tops of its letters are to the reader's right.
    x: sheet.spine.x + sheet.spine.width / 2 - (at - (down.lines.length - 1) / 2) * across,
    y: (spine.title.from + spine.title.to) / 2,
    size: small,
    turned: true,
    metal: true,
  }));

  return [...lines, ...blind, ...gold, ...stamped, ...along];
}

const RED = "rgb(255, 0, 0)";
const green = (depth: number) => `rgb(0, ${Math.round(255 * depth)}, 0)`;
/** How deep a blind star is pressed, and foil. */
const BLIND = 0.72;
const FOIL = 1;
/** Far enough that a shape drawn there is not seen, only the soft shadow it throws back. */
const ASIDE = 8192;

/** Draws the sheet on `canvas`, `k` pixels to a page unit, its title in `family`. */
export function drawGold(canvas: HTMLCanvasElement, figure: Constellation | null, title: string, family: string, k: number) {
  canvas.width = Math.round(sheet.width * k);
  canvas.height = Math.round(sheet.height * k);
  const metal = canvas.getContext("2d")!;
  const under = document.createElement("canvas");
  under.width = canvas.width;
  under.height = canvas.height;
  const depth = under.getContext("2d")!;
  for (const context of [metal, depth]) {
    context.fillStyle = "#000";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.lineCap = "round";
    context.textAlign = "center";
  }

  const measure = (size: number) => (text: string) => {
    metal.font = `${size}px ${family}`;
    return metal.measureText(text).width;
  };
  const shapes = pressedInto(
    figure,
    titleLines(title, measure(lettering.size), lettering.width),
    titleLines(title, measure(SPINE_SIZE), SPINE_ROOM),
  );

  /** Draws the shape once: crisp, or as the soft shadow of itself, `soft` pixels wide. */
  const stamp = (context: CanvasRenderingContext2D, shape: Pressed, paint: string, soft: number, grow: number) => {
    context.save();
    const aside = soft ? ASIDE : 0;
    context.shadowColor = soft ? paint : "transparent";
    context.shadowBlur = soft;
    context.shadowOffsetX = aside;
    context.setTransform(k, 0, 0, k, -aside, 0);
    context.fillStyle = context.strokeStyle = soft ? "#000" : paint;
    if (shape.kind === "line") {
      context.lineWidth = LINE + grow;
      context.beginPath();
      context.moveTo(shape.from.x, shape.from.y);
      context.lineTo(shape.to.x, shape.to.y);
      context.stroke();
    } else if (shape.kind === "star") {
      context.translate(shape.x, shape.y);
      context.scale(shape.scale, shape.scale);
      const outline = new Path2D(GLYPHS[shape.magnitude].outline);
      context.fill(outline);
      if (grow) {
        context.lineWidth = grow / shape.scale;
        context.stroke(outline);
      }
    } else {
      context.translate(shape.x, shape.y);
      if (shape.turned) context.rotate(Math.PI / 2);
      context.font = `${shape.size}px ${family}`;
      // Where the page puts a line in its box: the font's own rise and fall about its middle.
      const { fontBoundingBoxAscent: rise, fontBoundingBoxDescent: fall } = context.measureText(shape.text);
      context.fillText(shape.text, 0, (rise - fall) / 2);
      if (grow) {
        context.lineWidth = grow;
        context.strokeText(shape.text, 0, (rise - fall) / 2);
      }
    }
    context.restore();
  };

  /** The middles of a blind star's rays go deepest, as the edge of a stamp's cut does. */
  const cut = (shape: Extract<Pressed, { kind: "star" }>, depthAt: number) => {
    depth.save();
    depth.setTransform(k, 0, 0, k, -ASIDE, 0);
    depth.translate(shape.x, shape.y);
    depth.scale(shape.scale, shape.scale);
    depth.shadowColor = green(depthAt);
    depth.shadowBlur = 2.4 * k;
    depth.shadowOffsetX = ASIDE;
    for (const [x, y] of GLYPHS[shape.magnitude].tips) {
      depth.beginPath();
      depth.moveTo(-y * 0.09, x * 0.09);
      depth.lineTo(x * 0.86, y * 0.86);
      depth.lineTo(y * 0.09, -x * 0.09);
      depth.fill();
    }
    depth.restore();
  };

  for (const shape of shapes) {
    const deep = shape.metal ? FOIL : BLIND;
    // The leather gives round the stamp, and the stamp itself sinks sharp into it.
    stamp(depth, shape, green(deep * 0.42), 9 * k, 3);
    stamp(depth, shape, green(deep * (shape.kind === "star" ? 0.72 : 1)), 2 * k, 0);
    if (shape.kind === "star") cut(shape, deep);
    if (shape.metal) stamp(metal, shape, RED, 0, 0);
  }

  metal.setTransform(1, 0, 0, 1, 0, 0);
  metal.globalCompositeOperation = "lighter";
  metal.drawImage(under, 0, 0);
  metal.globalCompositeOperation = "source-over";
}
