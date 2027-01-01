/**
 * Pictures of pages as the sheet and the resting 3D pages show them: the page drawn at the
 * flat page's own pixels, with the same shade at the spine laid over it.
 */
import { PAGE_HEIGHT, PAGE_WIDTH, type Page } from "@/book/types";
import { drawItems, drawPage, loadPage } from "./draw-page";
import { loadInvitation, paintInvitation } from "./invitation";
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
    /** The invitation is printed on it (invitation.ts). */
    invite = false,
  ): Promise<HTMLCanvasElement> {
    // A changed page is a new object, so it gets a new number and a new picture.
    let number = numbers.get(page);
    if (number === undefined) numbers.set(page, (number = next++));
    const key = `${number} ${face} ${spine} ${size.width}${invite ? " invite" : ""}`;
    // A picture that is kept needs nothing of the page any more.
    const ready = made.get(key);
    if (ready) {
      made.delete(key);
      made.set(key, ready);
      return ready;
    }
    const photos = face !== "blank" ? await loadPage(page, size) : undefined;
    if (invite) await loadInvitation();
    const canvas = canvasOf(size);
    const context = canvas.getContext("2d")!;
    drawPage(context, face === "page" ? page : { ...page, items: [] }, size, photos);
    if (face === "through") {
      const writing = canvasOf(size);
      drawItems(writing.getContext("2d")!, page, size, photos);
      context.save();
      context.globalAlpha = THROUGH;
      context.translate(size.width, 0);
      context.scale(-1, 1);
      context.drawImage(writing, 0, 0);
      context.restore();
    }
    if (invite) {
      context.save();
      context.scale(size.width / PAGE_WIDTH, size.height / PAGE_HEIGHT);
      paintInvitation(context, page.paper);
      context.restore();
    }
    paintGutterShade(context, spine, size);
    photos?.release();
    // One drawn with a photo missing is not kept: it may be there the next time.
    if (!photos?.missing) made.set(key, canvas);
    if (made.size > most) made.delete(made.keys().next().value!);
    return canvas;
  };
}
