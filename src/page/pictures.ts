/**
 * Pictures of pages as the sheet and the resting 3D pages show them: the page drawn at the
 * flat page's own pixels, with the same shade at the spine laid over it where the leaf has
 * a fold there.
 */
import type { Page } from "@/book/types";
import { drawItems, drawPage, loadPage } from "./draw-page";
import { paintGutterShade } from "./paper";

/** The page itself; its paper alone; or its back, with the writing faintly through it. */
export type Face = "page" | "blank" | "through";

export type Pictures = ReturnType<typeof createPictures>;

/** How much of what is written shows through the paper. */
const THROUGH = 0.07;

export function createPictures(most = 10) {
  const made = new Map<string, HTMLCanvasElement>();
  const numbers = new WeakMap<Page, number>();
  let next = 0;

  const canvasOf = (size: { width: number; height: number }) => {
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    return canvas;
  };

  return async function picture(
    page: Page,
    face: Face,
    spine: "left" | "right",
    size: { width: number; height: number },
    // A leaf on a wire has no fold: no shade at the spine, and no cut edge there either.
    fold = true,
  ): Promise<HTMLCanvasElement> {
    // A changed page is a new object, so it gets a new number and a new picture.
    let number = numbers.get(page);
    if (number === undefined) numbers.set(page, (number = next++));
    const key = `${number} ${face} ${spine} ${size.width} ${fold}`;
    if (face !== "blank") await loadPage(page);
    let canvas = made.get(key);
    if (canvas) {
      made.delete(key);
      made.set(key, canvas);
      return canvas;
    }
    canvas = canvasOf(size);
    const context = canvas.getContext("2d")!;
    drawPage(context, face === "page" ? page : { ...page, items: [] }, size, fold ? undefined : spine);
    if (face === "through") {
      const writing = canvasOf(size);
      drawItems(writing.getContext("2d")!, page, size);
      context.save();
      context.globalAlpha = THROUGH;
      context.translate(size.width, 0);
      context.scale(-1, 1);
      context.drawImage(writing, 0, 0);
      context.restore();
    }
    if (fold) paintGutterShade(context, spine, size);
    made.set(key, canvas);
    if (made.size > most) made.delete(made.keys().next().value!);
    return canvas;
  };
}
