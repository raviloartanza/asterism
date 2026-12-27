"use client";

import { useEffect, useState } from "react";

/** How long a panel takes to leave (tokens.css, --duration-panel-close). */
const LEAVE = 200;

/**
 * Whether to keep what has been put away a moment longer, so that it leaves as it came.
 * Null when there is nothing to show; else whether it is on its way out.
 */
export function useLeaving(open: boolean): boolean | null {
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  useEffect(() => {
    if (open || !mounted) return;
    const timer = window.setTimeout(() => setMounted(false), LEAVE);
    return () => window.clearTimeout(timer);
  }, [open, mounted]);
  return mounted || open ? !open : null;
}
