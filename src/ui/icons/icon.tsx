/**
 * One of Asterism's own icons (DESIGN.md, Icons): its lines as they rest, and apart from them
 * the one stroke that is drawn anew when its piece is pressed or comes into use (material.css).
 * The name of the piece is beside it or is said for it, so the drawing is never read out.
 */
import type { Cut } from "./burin.mts";

export function Icon({ cut, size = 20 }: { cut: Cut; size?: number }) {
  const [rest, anew, way] = cut;
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      <path d={rest} />
      <path className="icon-anew" data-way={way} d={anew} />
    </svg>
  );
}
