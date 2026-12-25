"use client";

/**
 * The room's life beside React (docs/ARCHITECTURE.md, First paint): its code is fetched once
 * the browser is idle, or as soon as the visitor stirs, and it takes over from the folded
 * sheet of the first paint. Where the device cannot draw it, the flat room stands in.
 */
import { useEffect, useRef, useState, type RefObject } from "react";
import type * as SceneModule from "@/scene";
import type { RoomScene } from "@/scene";
import { arrivedFor } from "./arrival";

export type Kit = typeof SceneModule;
export type RoomState = "loading" | RoomScene["backend"] | "flat";

const SIGNS = ["scroll", "wheel", "pointerdown", "pointermove", "keydown", "touchstart"] as const;

export const isDark = () => document.documentElement.dataset.theme === "dark";

export function useRoom(
  host: RefObject<HTMLDivElement | null>,
  sheet: RefObject<HTMLDivElement | null>,
  progress: RefObject<number>,
) {
  const [kit, setKit] = useState<Kit | null>(null);
  const [state, setState] = useState<RoomState>("loading");
  const room = useRef<RoomScene | null>(null);
  /** The drawn room, and the view it was built for: its drawing keeps that shape, however the window turns. */
  const [built, setBuilt] = useState<{ scene: RoomScene; view: { width: number; height: number } } | null>(null);

  useEffect(() => {
    let gone = false;
    let started = false;
    let idle = 0;

    const flat = () => {
      room.current?.dispose();
      room.current = null;
      if (gone) return;
      setBuilt(null);
      setState("flat");
    };
    const start = () => {
      if (started) return;
      started = true;
      quiet();
      import("@/scene")
        .then(async (scene) => {
          if (gone) return;
          setKit(scene);
          try {
            const view = { width: host.current!.clientWidth, height: host.current!.clientHeight };
            const made = await scene.createRoom(host.current!, {
              night: isDark(),
              progress: () => progress.current,
              onLost: flat,
              sheet: () => {
                const box = sheet.current!.getBoundingClientRect();
                const around = host.current!.getBoundingClientRect();
                return { x: box.left - around.left, y: box.top - around.top, width: box.width, height: box.height };
              },
            });
            if (gone) return made.dispose();
            room.current = made;
            setBuilt({ scene: made, view });
            setState(made.backend);
          } catch {
            flat();
          }
        })
        // Without its code there is no room and no flat one: the sheet stays.
        .catch(() => {});
    };
    const later = () => {
      idle = window.requestIdleCallback
        ? window.requestIdleCallback(start, { timeout: 2000 })
        : window.setTimeout(start, 300);
    };
    const quiet = () => {
      for (const sign of SIGNS) window.removeEventListener(sign, start);
      window.removeEventListener("load", later);
    };

    for (const sign of SIGNS) window.addEventListener(sign, start, { passive: true });
    // A visitor who arrives at the shelf has no sheet to look at while the browser finds time.
    if (arrivedFor()) start();
    else if (document.readyState === "complete") later();
    else window.addEventListener("load", later);

    return () => {
      gone = true;
      quiet();
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      room.current?.dispose();
      room.current = null;
    };
  }, [host, sheet, progress]);

  return { kit, state, room, built };
}
