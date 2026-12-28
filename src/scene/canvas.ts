/**
 * The canvas a drawing is made on in the page. Without Three.js, so that the page's first
 * thread loads none of it for this.
 */

/** A canvas to draw on in the page: over its host's corner, and not read aloud. */
export function createCanvas() {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;top:0;left:0;display:block";
  return canvas;
}
