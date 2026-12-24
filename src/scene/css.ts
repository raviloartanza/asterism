/**
 * The tokens of tokens.css as the page has them, read without Three.js, so that the page's
 * first thread loads none of it for them.
 */

export const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

let probe: CanvasRenderingContext2D | null = null;

/** A colour token as sRGB, 0xRRGGBB. Three.js cannot read oklch; a canvas can. */
export function hexOf(name: string): number {
  if (!probe) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    probe = canvas.getContext("2d", { willReadFrequently: true })!;
  }
  // One canvas serves every read: it is wiped, and its brush set back, so that neither a
  // see-through colour nor one that cannot be read takes anything from the last.
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = "#000000";
  probe.fillStyle = token(`--color-${name}`);
  probe.fillRect(0, 0, 1, 1);
  const [red, green, blue] = probe.getImageData(0, 0, 1, 1).data;
  return (red << 16) | (green << 8) | blue;
}
