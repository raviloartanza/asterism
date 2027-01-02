/**
 * An icon as Lucide draws it (DESIGN.md, Interface Components: Icons): 18 px, and 20 in the rail
 * and the dock, a line of 1.75 that keeps its weight at either size, in the colour of the piece
 * it stands in. The piece's name is beside it or is said for it, so it is never read out.
 */
import type { LucideIcon } from "lucide-react";
import type { Meaning } from "./meanings";

export function Icon({ of, size = 18, className }: { of: Meaning; size?: number; className?: string }) {
  const Drawn: LucideIcon = of.drawn;
  return (
    <Drawn className={className ? `icon ${className}` : "icon"} data-move={of.move ?? "dip"} size={size} strokeWidth={1.75} nonScalingStroke aria-hidden="true" focusable="false" />
  );
}
