/**
 * A sticker on a page (DESIGN.md, Photos and Mounts): where the piece cut from a photo lies as
 * it takes the photo's place, and how one lands from the catalogue.
 */
import { boundsOf, type Point } from "./cut-line";
import { PAGE_HEIGHT, PAGE_WIDTH, type Cutout, type Photo, type Sticker } from "./types";

/** The longer side of a sticker as it lands from the catalogue. */
const LANDS = 360;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const fine = (value: number) => Math.round(value * 100) / 100;
const side = (value: number, page: number) => clamp(fine(value), 1, page * 2);

/** Where the subject inside `line`, in the photo's pixels, lies on the page: as a sticker keeps it. */
export function pieceOf(item: Photo, line: readonly Point[]) {
  const box = boundsOf(line);
  const scale = item.width / item.crop.width;
  const dx = (box.x + box.width / 2 - item.crop.x - item.crop.width / 2) * scale;
  const dy = (box.y + box.height / 2 - item.crop.y - item.crop.height / 2) * scale;
  const angle = (item.tilt * Math.PI) / 180;
  return {
    x: clamp(fine(item.x + dx * Math.cos(angle) - dy * Math.sin(angle)), 0, PAGE_WIDTH),
    y: clamp(fine(item.y + dx * Math.sin(angle) + dy * Math.cos(angle)), 0, PAGE_HEIGHT),
    width: side(box.width * scale, PAGE_WIDTH),
    height: side(box.height * scale, PAGE_HEIGHT),
    tilt: item.tilt,
  };
}

export function landedSticker({ line, ...given }: Pick<Sticker, "id" | "cutout" | "x" | "y"> & { line: Cutout["line"] }): Sticker {
  const box = boundsOf(line);
  const scale = LANDS / Math.max(box.width, box.height, 1);
  const { id, cutout, x, y } = given;
  return {
    id,
    kind: "sticker",
    cutout,
    x,
    y,
    width: side(box.width * scale, PAGE_WIDTH),
    height: side(box.height * scale, PAGE_HEIGHT),
    tilt: 0,
  };
}

const NUMBERED = /^Cut-out (\d{1,6})$/;

/** The name a new cut-out is given until the visitor gives it one. */
export function cutName(others: readonly Pick<Cutout, "name">[]): string {
  const most = others.reduce((most, { name }) => Math.max(most, Number(NUMBERED.exec(name)?.[1] ?? 0)), 0);
  return `Cut-out ${most + 1}`;
}
