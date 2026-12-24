/**
 * What the page puts around a drawing: the canvas, and the staging readout. Without Three.js,
 * so that the page's first thread loads none of it for them.
 */

/** A canvas to draw on in the page: over its host's corner, and not read aloud. */
export function createCanvas() {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;top:0;left:0;display:block";
  return canvas;
}

/** The frame rate and the quality step, where the PO judges them (workspace STACK.md). */
export function stagingReadout(host: HTMLElement) {
  if (!window.location.hostname.startsWith("staging-")) return null;
  const readout = document.createElement("div");
  readout.style.cssText =
    "position:absolute;right:6px;bottom:6px;z-index:10;padding:2px 6px;border-radius:4px;font:600 12px/16px monospace;background:var(--color-surface-raised);color:var(--color-text);pointer-events:none";
  host.append(readout);
  return readout;
}
