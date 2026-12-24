/** The Marbled book's paper as a picture for flat card, painted once (@/book/marble). */
import { MARBLE, marbling, paintMarbling } from "@/book/marble";

let painted: string | undefined;

export function marbledPaper() {
  if (painted !== undefined) return painted;
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [MARBLE.width, MARBLE.height];
  const context = canvas.getContext("2d");
  if (!context) return (painted = "");
  const style = getComputedStyle(document.documentElement);
  paintMarbling(context, marbling(MARBLE.seed), (name) => style.getPropertyValue(`--color-${name}`).trim());
  return (painted = canvas.toDataURL());
}
