/*
 * A pressed piece's icon makes one small movement as a whole, once: it dips, tilts, or slides the
 * way the thing itself would (DESIGN.md, Interface Components: Icons). With reduced motion only
 * its colour changes, as the styles do for a press. Every control is heard at once, so that no
 * piece has to ask for it; a press by the keyboard is a click as well.
 */
import { durationOf } from "../duration";

const still = { translate: "0 0", rotate: "0deg" };
const MOVES: Record<string, Keyframe[]> = {
  dip: [still, { translate: "0 2px", rotate: "0deg" }, still],
  tilt: [still, { translate: "0 0", rotate: "14deg" }, still],
  "tilt-back": [still, { translate: "0 0", rotate: "-14deg" }, still],
  left: [still, { translate: "-3px 0", rotate: "0deg" }, still],
  right: [still, { translate: "3px 0", rotate: "0deg" }, still],
  up: [still, { translate: "0 -3px", rotate: "0deg" }, still],
  down: [still, { translate: "0 3px", rotate: "0deg" }, still],
};

export function watchPresses() {
  const pressed = (event: MouseEvent) => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const piece = (event.target as Element).closest?.("button, a, label");
    // The one to be seen: a piece may hold a second that waits to take its place.
    const icon = piece && [...piece.querySelectorAll<SVGElement>("svg.icon")].find((one) => one.checkVisibility?.() ?? true);
    icon?.animate?.(MOVES[icon.dataset.move ?? "dip"] ?? MOVES.dip, {
      duration: durationOf("--duration-icon"),
      easing: "cubic-bezier(0.2, 0, 0, 1)",
    });
  };
  // After the piece's own answer, so that an icon it changed is the one that moves.
  window.addEventListener("click", pressed);
  return () => window.removeEventListener("click", pressed);
}
