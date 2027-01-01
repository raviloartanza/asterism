"use client";

import { useEffect, useState } from "react";

type Panels = typeof import("./panels");
const fetched = () => import("./panels");

/**
 * The panels' code, fetched once something wants it; null until it is here. Where it could not
 * be had, that is said, and it is fetched again when asked for.
 */
export function usePanels(wanted: boolean, fetch: () => Promise<Panels> = fetched) {
  const [panels, setPanels] = useState<Panels | null>(null);
  const [failed, setFailed] = useState(false);
  if (failed && !wanted) setFailed(false);
  useEffect(() => {
    if (!wanted || panels || failed) return;
    let gone = false;
    fetch().then(
      (made) => void (gone || setPanels(made)),
      () => void (gone || setFailed(true)),
    );
    return () => {
      gone = true;
    };
  }, [wanted, panels, failed, fetch]);
  return { panels, failed, retry: () => setFailed(false) };
}
