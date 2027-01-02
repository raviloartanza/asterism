/**
 * A sticker as it lies on the page: the paper with its edge and shadow (src/stickers), and on
 * it the piece of the photo inside the line. Painted about the origin, which is the middle of
 * the subject, turned as the item is; the flat page and drawPage both paint it here.
 */
import type { Sticker } from "@/book/types";
import { paintDie, type EdgeColours } from "@/stickers/edge";
import { between, faded, pageColour } from "./colours";
import { pathsOf, shapeFor, type Shape } from "./cutouts";
import type { Decoded } from "./photos";

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function edgeColours(): EdgeColours {
  const [white, ivory, black] = [pageColour("white"), pageColour("ivory"), pageColour("black")];
  const paper = between(white, ivory, 0.45);
  return {
    paper,
    side: between(paper, black, 0.18),
    light: faded(white, 0.9),
    shade: faded(black, 0.13),
    rim: faded(black, 0.12),
    far: faded(black, 0.24),
    near: faded(black, 0.32),
  };
}

/** A piece on its paper, `unit` page units to one of the shape's measure. */
export function paintPiece(context: Context, shape: Shape, photo: Decoded | null, unit: { x: number; y: number }, pixels: number) {
  const { box } = shape;
  const { line, die } = pathsOf(shape);
  context.save();
  context.scale(unit.x, unit.y);
  context.lineJoin = "round";
  paintDie(context, die, edgeColours(), unit.x, pixels);
  context.save();
  context.clip(line);
  if (photo) {
    context.imageSmoothingQuality = "high";
    const { image, scale } = photo;
    context.drawImage(image, box.x * scale, box.y * scale, box.width * scale, box.height * scale, -box.width / 2, -box.height / 2, box.width, box.height);
  } else {
    context.fillStyle = between(pageColour("ivory"), pageColour("black"), 0.08);
    context.fill(line);
  }
  context.restore();
  // Where the print ends and the bare paper begins.
  context.strokeStyle = faded(pageColour("black"), 0.12);
  context.lineWidth = 0.9 / unit.x;
  context.stroke(line);
  context.restore();
}

export function paintSticker(context: Context, item: Sticker, photo: Decoded | null, pixels: number) {
  const shape = shapeFor(item.cutout);
  if (!shape) return;
  paintPiece(context, shape, photo, { x: item.width / shape.box.width, y: item.height / shape.box.height }, pixels);
}
