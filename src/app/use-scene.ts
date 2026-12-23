"use client";

/** The scene's life beside React: fetched once, told the theme mode, and taken down. */
import { useEffect, useState, type RefObject } from "react";
import type { Scene } from "@/scene";

/** "none" is a device that cannot draw the book: it keeps the flat pages (PRD NFR-09). */
export type Graphics = "loading" | Scene["backend"] | "none";

export function useScene(host: RefObject<HTMLDivElement | null>) {
  const [made, setMade] = useState<{ scene: Scene | null; graphics: Graphics }>({
    scene: null,
    graphics: "loading",
  });

  useEffect(() => {
    let scene: Scene | null = null;
    let gone = false;
    const without = () => {
      scene?.dispose();
      scene = null;
      if (!gone) setMade({ scene: null, graphics: "none" });
    };
    import("@/scene")
      .then(({ createScene }) => createScene(host.current!, without))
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
  }, [host]);

  return made;
}
