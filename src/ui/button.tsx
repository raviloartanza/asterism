import type { ComponentPropsWithRef } from "react";

/**
 * A button by itself, a small plate of the instrument (DESIGN.md, Interface Components:
 * Button; material.css): primary, plain, danger, and quiet, one of a row on a larger plate.
 */
export function Button({
  variant = "plain",
  busy = false,
  className = "",
  children,
  ...rest
}: ComponentPropsWithRef<"button"> & { variant?: "primary" | "plain" | "danger" | "quiet"; busy?: boolean }) {
  return (
    <button type="button" {...rest} aria-busy={busy || undefined} data-variant={variant} className={`key ${className}`}>
      {children}
    </button>
  );
}
