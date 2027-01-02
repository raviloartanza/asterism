// How far a flat page and a drawn one beside it are from one another, for the drawing tests.
import type { Page } from "@playwright/test";

export const WIDTH = 1080;
export const HEIGHT = 1440;

/** The share of pixels on either page with nothing like them within 1 px on the other, and the
 * share that is not paper, so that it is known there was something to compare. */
export async function apart(tool: Page, shot: Buffer) {
  return tool.evaluate(
    async ({ data, width, height }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const context = new OffscreenCanvas(image.width, image.height).getContext("2d", { willReadFrequently: true })!;
      context.drawImage(image, 0, 0);
      const [one, other] = [0, width].map((from) => context.getImageData(from, 0, width, height).data);
      // Short of the edges, and of the side the gutter shades on the flat page alone.
      const [left, top, right, bottom] = [2, 2, width - 100, height - 2];
      let off = 0;
      let marked = 0;
      for (const [from, against] of [[one, other], [other, one]]) {
        for (let y = top; y < bottom; y++) {
          for (let x = left; x < right; x++) {
            const at = (y * width + x) * 4;
            if (Math.abs(from[at] - from[at + 2]) > 40 || from[at] < 180) marked++;
            let near = false;
            for (let j = -1; j <= 1 && !near; j++) {
              for (let i = -1; i <= 1 && !near; i++) {
                const to = at + (j * width + i) * 4;
                near = [0, 1, 2].every((channel) => Math.abs(from[at + channel] - against[to + channel]) <= 48);
              }
            }
            if (!near) off++;
          }
        }
      }
      const all = 2 * (right - left) * (bottom - top);
      return { off: off / all, marked: marked / all };
    },
    { data: shot.toString("base64"), width: WIDTH, height: HEIGHT },
  );
}
