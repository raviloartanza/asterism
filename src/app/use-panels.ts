"use client";

import { useEffect, useState } from "react";

type Panels = typeof import("./panels");

/** The panels' code, fetched once one is wanted; null until it is here. */
export function usePanels(wanted: boolean, failed: () => void) {
  const [panels, setPanels] = useState<Panels | null>(null);
  useEffect(() => {
    if (!wanted || panels) return;
    let gone = false;
    import("./panels").then(
      (fetched) => void (gone || setPanels(fetched)),
      // Out of reach: the tool is put away, and asking again fetches it again.
      () => void (gone || failed()),
    );
    return () => {
      gone = true;
    };
  }, [wanted, panels, failed]);
  return panels;
}
