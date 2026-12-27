/** Runs it when the browser has a moment, within `within` milliseconds in any case. Returns how to call it off. */
export function whenIdle(run: () => void, within = 600) {
  if (window.requestIdleCallback) {
    const request = window.requestIdleCallback(run, { timeout: within });
    return () => window.cancelIdleCallback(request);
  }
  const timer = window.setTimeout(run, Math.min(60, within));
  return () => window.clearTimeout(timer);
}
