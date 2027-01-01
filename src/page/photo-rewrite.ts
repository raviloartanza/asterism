/**
 * A picture written anew (docs/SECURITY.md, Input Validation, Photos): decoded by the
 * browser, turned as it was taken, scaled to 2,048 px at most, and encoded again, which
 * leaves its metadata behind. It runs in a worker where the browser has a canvas there
 * (photo.worker.ts), and on the page where it does not.
 */
import { PHOTO_EDGE } from "@/book/types";

/** The longer side of the small copy, for the catalogue and the page overview. */
export const SMALL_EDGE = 480;

export type Written = { blob: Blob; small: Blob; width: number; height: number };
export type Surface = OffscreenCanvas | HTMLCanvasElement;
export type MakeSurface = (width: number, height: number) => Surface;

const fitted = (width: number, height: number, edge: number) => {
  const scale = Math.min(1, edge / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
};

/** An empty canvas gives its memory back. */
const drop = (surface: Surface) => void (surface.width = surface.height = 0);

function painted(source: CanvasImageSource, width: number, height: number, make: MakeSurface) {
  const surface = make(width, height);
  const context = surface.getContext("2d") as CanvasRenderingContext2D | null;
  if (!context) throw new Error("no canvas");
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, width, height);
  return surface;
}

/**
 * The source at a size: halved until within twice of it, since one long step down skips
 * pixels, then drawn to the size itself.
 */
function scaled(source: CanvasImageSource & { width: number; height: number }, size: { width: number; height: number }, make: MakeSurface) {
  let from = source;
  let between: Surface | null = null;
  while (from.width > size.width * 2) {
    const half = painted(from, Math.ceil(from.width / 2), Math.ceil(from.height / 2), make);
    if (between) drop(between);
    from = between = half;
  }
  const result = painted(from, size.width, size.height, make);
  if (between) drop(between);
  return result;
}

const encoded = (surface: Surface, type: string, quality: number) =>
  "convertToBlob" in surface
    ? surface.convertToBlob({ type, quality })
    : new Promise<Blob>((resolve, reject) =>
        surface.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("not encoded"))), type, quality),
      );

function seeThrough(surface: Surface) {
  const context = surface.getContext("2d") as CanvasRenderingContext2D;
  const { data } = context.getImageData(0, 0, surface.width, surface.height);
  for (let at = 3; at < data.length; at += 4) if (data[at] < 255) return true;
  return false;
}

/** `opaque` for a kind of file that has no transparent parts. Throws where it cannot be decoded. */
export async function rewrite(file: Blob, opaque: boolean, make: MakeSurface): Promise<Written> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const size = fitted(bitmap.width, bitmap.height, PHOTO_EDGE);
    const whole = scaled(bitmap, size, make);
    // A JPEG stays one; anything with parts to see through is kept as a PNG.
    const type = !opaque && seeThrough(whole) ? "image/png" : "image/jpeg";
    const blob = await encoded(whole, type, 0.9);
    const little = scaled(whole, fitted(size.width, size.height, SMALL_EDGE), make);
    const small = await encoded(little, type, 0.85);
    drop(little);
    drop(whole);
    return { blob, small, ...size };
  } finally {
    bitmap.close();
  }
}
