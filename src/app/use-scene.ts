"use client";

/**
 * The scene's life beside React: fetched once, when the page is idle or sooner if a star is
 * touched, told the theme mode, and taken down (docs/ARCHITECTURE.md, "First paint").
 */
import { useEffect, useState } from "react";
import type { Scene } from "@/scene";
import { readout } from "./staging-readout";

/** "none" is a device that cannot draw the book: it keeps the flat pages (PRD NFR-09). */
export type Graphics = "loading" | Scene["backend"] | "none";

/** Once the page has loaded and has nothing else to do, and this long after it at the latest. */
const IDLE = 2000;

function whenLoadedAndIdle(run: () => void) {
  let idle = 0;
  let timer = 0;
  const ask = () => {
    if (window.requestIdleCallback) idle = window.requestIdleCallback(run, { timeout: IDLE });
    else timer = window.setTimeout(run, IDLE / 2);
  };
  if (document.readyState === "complete") ask();
  else window.addEventListener("load", ask, { once: true });
  return () => {
    window.removeEventListener("load", ask);
    if (idle) window.cancelIdleCallback(idle);
    window.clearTimeout(timer);
  };
}

/** Whether the device has a way to draw the book at all: asked before the engine is fetched. */
function canDraw() {
  if ((navigator as { gpu?: unknown }).gpu) return true;
  const context = document.createElement("canvas").getContext("webgl2");
  // Only asked: what it holds is given back at once.
  context?.getExtension("WEBGL_lose_context")?.loseContext();
  return !!context;
}

export function useScene(soon: boolean) {
  const [made, setMade] = useState<{ scene: Scene | null; graphics: Graphics }>({
    scene: null,
    graphics: "loading",
  });
  /** It is to be made now, and stays wanted. */
  const [wanted, setWanted] = useState(false);
  if (soon && !wanted) setWanted(true);

  useEffect(() => (wanted ? undefined : whenLoadedAndIdle(() => setWanted(true))), [wanted]);

  useEffect(() => {
    if (!wanted) return;
    let scene: Scene | null = null;
    let gone = false;
    const without = () => {
      scene?.dispose();
      scene = null;
      if (!gone) setMade({ scene: null, graphics: "none" });
    };
    const coming = canDraw()
      ? import("@/scene").then(({ createScene }) => createScene(without, (said) => readout("book", said)))
      : Promise.reject<Scene>(new Error("Nothing here can draw in 3D."));
    coming
      .then((next) => {
        if (gone) return next.dispose();
        scene = next;
        setMade({ scene: next, graphics: next.backend });
      })
      .catch(without);

    const themes = new MutationObserver(() => scene?.theme());
    themes.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    return () => {
      gone = true;
      themes.disconnect();
      scene?.dispose();
      scene = null;
    };
  }, [wanted]);

  return made;
}
