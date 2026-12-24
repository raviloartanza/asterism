/**
 * The room gone soft behind a book in hand (DESIGN.md, Effects: Book pull): a picture of it,
 * taken once and blurred beforehand, so that softening costs a device one still layer while
 * the book moves and however long it is held.
 */
import type { Rect } from "@/scene";

/** The picture is kept this many times smaller than it is shown, which softens it too. */
const SMALLER = 5;

/** Evens each pixel with its neighbours, three times over; an edge stands for what lies past it. */
export function blur(pixels: Uint8ClampedArray, width: number, height: number) {
  const line = new Uint8ClampedArray(Math.max(width, height) * 4);
  const run = (start: number, stride: number, length: number) => {
    for (let i = 0; i < length; i++) {
      for (let c = 0; c < 4; c++) line[i * 4 + c] = pixels[start + i * stride + c];
    }
    for (let i = 0; i < length; i++) {
      const [before, after] = [Math.max(0, i - 1) * 4, Math.min(length - 1, i + 1) * 4];
      for (let c = 0; c < 4; c++) pixels[start + i * stride + c] = (line[before + c] + line[i * 4 + c] + line[after + c]) / 3;
    }
  };
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < height; y++) run(y * width * 4, 4, width);
    for (let x = 0; x < width; x++) run(x * 4, width * 4, height);
  }
}

const sized = (width: number, height: number) => Object.assign(document.createElement("canvas"), { width, height });

/** Lays the soft picture over `at`, where the room is drawn, in the window's pixels. */
export function paintSoft(canvas: HTMLCanvasElement, picture: ImageBitmap, at: Rect) {
  const [width, height] = [Math.max(1, Math.round(at.width / SMALLER)), Math.max(1, Math.round(at.height / SMALLER))];
  // Halved step by step, so that every pixel of the room has its say.
  let source: ImageBitmap | HTMLCanvasElement = picture;
  while (source.width >= width * 4) {
    const half = sized(Math.ceil(source.width / 2), Math.ceil(source.height / 2));
    half.getContext("2d")!.drawImage(source, 0, 0, half.width, half.height);
    source = half;
  }
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(source, 0, 0, width, height);
  const image = context.getImageData(0, 0, width, height);
  blur(image.data, width, height);
  context.putImageData(image, 0, 0);
  Object.assign(canvas.style, { left: `${at.x}px`, top: `${at.y}px`, width: `${at.width}px`, height: `${at.height}px` });
}
