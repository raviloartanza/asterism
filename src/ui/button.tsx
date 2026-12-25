import type { ButtonHTMLAttributes } from "react";

const VARIANTS = {
  primary: "bg-action text-on-action",
  plain: "bg-surface-raised text-text",
  /* Removing: the role's red, lettered in the surface it stands on, by day and by night. */
  danger: "bg-danger text-surface",
};

/** A button of card: lifts a level under the pointer, sits flat when pressed. */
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
      className={`relative inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center overflow-hidden rounded-control border border-border text-label shadow-1 transition-[translate,box-shadow,opacity] duration-(--duration-feedback) ease-feedback enabled:hover:-translate-y-px enabled:hover:shadow-2 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus enabled:active:translate-y-0 enabled:active:shadow-none disabled:cursor-default disabled:opacity-45 disabled:shadow-none motion-reduce:transition-none ${VARIANTS[variant]} ${className}`}
    >
      {children}
      {busy && <span aria-hidden="true" className="folding-strip" />}
    </button>
  );
}
