/** The Patchwork book's quilted front as a picture for flat card, painted once (@/book/quilt). */
import { paintQuilt, QUILT } from "@/book/quilt";

let painted: string | undefined;

export function quiltPicture() {
  if (painted !== undefined) return painted;
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = QUILT.cover.size;
  const context = canvas.getContext("2d");
  if (!context) return (painted = "");
  const style = getComputedStyle(document.documentElement);
  paintQuilt(context, "cover", 1, (name) => style.getPropertyValue(`--color-day-${name}`).trim());
  return (painted = canvas.toDataURL());
}
