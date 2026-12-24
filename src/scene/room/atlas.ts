/**
 * Every label on the shelf in one picture, so that the labels of a model are drawn at once.
 * A book in view holds a place in it: a cell for its spine and one for its cover.
 *
 * The hand draws each label from a picture of its own, with its halvings. So that the eye sees
 * one book as it is taken, a picture is kept here at a whole fraction of its size, its shape
 * its own, where the atlas's halvings are the picture's.
 */
import { CanvasTexture, SRGBColorSpace } from "three/webgpu";

const WIDTH = 2048;
/** A spine is kept at half; a cover, seen on the shelf only edge on, at a quarter. */
const SPINE = { width: 208, height: 352, part: 2 };
const COVER = { width: 176, height: 160, part: 4 };
/** Clear round each picture, so that its neighbour does not bleed into it from afar. */
const PAD = 4;

/** Where a cell of a size lies, in rows from `top`. */
function cell(place: number, size: typeof SPINE, top: number) {
  const across = Math.floor(WIDTH / size.width);
  return { ...size, x: (place % across) * size.width, y: top + Math.floor(place / across) * size.height };
}

export function labelAtlas(places: number) {
  const rows = ({ width, height }: typeof SPINE) => Math.ceil(places / Math.floor(WIDTH / width)) * height;
  const covers = rows(SPINE);
  const height = covers + rows(COVER);
  const canvas = new OffscreenCanvas(WIDTH, height);
  const context = canvas.getContext("2d")!;
  const map = new CanvasTexture(canvas);
  // Its rows run from the head down, as the labels' coordinates do.
  map.flipY = false;
  map.colorSpace = SRGBColorSpace;
  // As much as the graphics card gives, as the hand's own pictures have.
  map.anisotropy = 16;

  /** Draws a picture into its cell and tells where it lies; nowhere, without one. */
  const put = (picture: ImageBitmap | null, { x, y, width, height: tall, part }: ReturnType<typeof cell>, out: Float32Array, at: number) => {
    context.clearRect(x, y, width, tall);
    if (!picture) return void out.fill(0, at, at + 4);
    // A larger part, for a picture that would not fit.
    const by = Math.max(part, Math.ceil(picture.width / (width - 2 * PAD)), Math.ceil(picture.height / (tall - 2 * PAD)));
    const [across, down] = [Math.floor(picture.width / by), Math.floor(picture.height / by)];
    context.drawImage(picture, 0, 0, across * by, down * by, x + PAD, y + PAD, across, down);
    out[at] = (x + PAD) / WIDTH;
    out[at + 1] = (y + PAD) / height;
    out[at + 2] = across / WIDTH;
    out[at + 3] = down / height;
  };

  return {
    map,
    /** Paints a place's two pictures; `out` takes where they lie, the spine's then the cover's. */
    paint(place: number, spine: ImageBitmap | null, cover: ImageBitmap | null, out: Float32Array) {
      put(spine, cell(place, SPINE, 0), out, 0);
      put(cover, cell(place, COVER, covers), out, 4);
      map.needsUpdate = true;
    },
  };
}
