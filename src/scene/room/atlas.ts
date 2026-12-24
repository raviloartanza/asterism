/**
 * Every label on the shelf in one picture, so that the labels of a model are drawn at once.
 * A book in view holds a place in it: a cell for its spine and one for its cover.
 */
import { CanvasTexture, SRGBColorSpace } from "three/webgpu";

const WIDTH = 2048;
const SPINE = { width: 128, height: 320 };
const COVER = { width: 256, height: 128 };
/** Clear round each picture, so that its neighbour does not bleed into it from afar. */
const PAD = 4;

/** Where a cell of a size lies, in rows from `top`. */
function cell(place: number, size: typeof SPINE, top: number) {
  const across = WIDTH / size.width;
  return { x: (place % across) * size.width, y: top + Math.floor(place / across) * size.height, ...size };
}

export function labelAtlas(places: number) {
  const covers = Math.ceil((places * SPINE.width) / WIDTH) * SPINE.height;
  const height = covers + Math.ceil((places * COVER.width) / WIDTH) * COVER.height;
  const canvas = new OffscreenCanvas(WIDTH, height);
  const context = canvas.getContext("2d")!;
  const map = new CanvasTexture(canvas);
  // Its rows run from the head down, as the labels' coordinates do.
  map.flipY = false;
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;

  /** Draws a picture into its cell and tells where it lies; nowhere, without one. */
  const put = (picture: ImageBitmap | null, { x, y, width, height: tall }: ReturnType<typeof cell>, out: Float32Array, at: number) => {
    context.clearRect(x, y, width, tall);
    if (!picture) return void out.fill(0, at, at + 4);
    context.drawImage(picture, x + PAD, y + PAD, width - 2 * PAD, tall - 2 * PAD);
    out[at] = (x + PAD) / WIDTH;
    out[at + 1] = (y + PAD) / height;
    out[at + 2] = (width - 2 * PAD) / WIDTH;
    out[at + 3] = (tall - 2 * PAD) / height;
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
