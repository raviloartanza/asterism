import type { ButtonHTMLAttributes } from "react";

const VARIANTS = {
  primary: "bg-action text-on-action border-action-edge",
  plain: "bg-surface-raised text-text border-border",
  /* Removing: the role's red, lettered in the surface it stands on, in either mode. */
  danger: "bg-danger text-surface border-danger",
};

/** A flat plate with a hairline (DESIGN.md, Interface Components): the hairline brightens under the pointer. */
export function Button({
  variant = "plain",
  busy = false,
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANTS; busy?: boolean }) {
  return (
    <button
      type="button"
      {...rest}
      aria-busy={busy || undefined}
      className={`relative inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center overflow-hidden rounded-control border text-label shadow-1 transition-[border-color,box-shadow,opacity] duration-(--duration-feedback) ease-feedback enabled:hover:border-text focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus enabled:active:shadow-none disabled:cursor-default disabled:opacity-45 disabled:shadow-none motion-reduce:transition-none ${VARIANTS[variant]} ${className}`}
    >
      {children}
      {busy && <span aria-hidden="true" className="busy-line" />}
    </button>
  );
}
