"use client";

/**
 * The 3D closed book beside the drawing of it (docs/ARCHITECTURE.md, "Sky, cover, scene"): it
 * takes the drawing's place once it has drawn its first frame, takes the figure into its
 * leather as the wave of light ends, answers the pointer, and gives the drawing back if the
 * graphics are lost.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import type { Constellation } from "@/book/constellation";
import type { ClosedBookHandle } from "@/cover/closed-book";
import { toward, type Scene } from "@/scene";

const matches = (query: string) => window.matchMedia?.(query).matches ?? false;
const reduced = () => matches("(prefers-reduced-motion: reduce)");

export function useClosedScene(
  scene: Scene | null,
  coverRef: RefObject<ClosedBookHandle | null>,
  {
    here,
    figured,
    title,
    figure,
  }: {
    /** The closed book is what is looked at, or is being come back to. */
    here: boolean;
    /** The book has its figure. */
    figured: boolean;
    title: string;
    figure: Constellation | null | undefined;
  },
) {
  const now = useRef({ scene, title });
  useLayoutEffect(() => {
    now.current = { scene, title };
  });
  /** The scene has drawn the closed book and the drawing has made way for it. */
  const standing = useRef(false);
  /** It has stood once: it comes back without a cross-fade, and without another sway. */
  const arrived = useRef(false);
  /** What the sheet of gold was last drawn from. */
  const dressed = useRef<[Scene, string, unknown] | null>(null);

  /** Draws the sheet of gold anew if what is on it has changed, and says so. */
  const dress = useCallback(() => {
    const { scene, title } = now.current;
    const held = coverRef.current!;
    const made = held.holds();
    const last = dressed.current;
    if (!scene || (last && last[0] === scene && last[1] === title && last[2] === made)) return false;
    dressed.current = [scene, title, made];
    scene.dress(held.gold(title));
    return true;
  }, [coverRef]);

  useEffect(() => {
    if (!scene) return;
    const held = coverRef.current!;
    return () => held.stands(false);
  }, [scene, coverRef]);

  useEffect(() => {
    if (!scene || !here) return;
    let gone = false;
    const held = coverRef.current!;
    void (async () => {
      await held.lettering(now.current.title);
      if (gone) return;
      dress();
      await scene.stand(held.frame());
      if (gone) return;
      standing.current = true;
      // The title or the figure may have changed while the programs were built.
      dress();
      held.stands(true, !arrived.current);
      if (!arrived.current && held.holds() && matches("(hover: none)") && !reduced()) scene.sway();
      arrived.current = true;
    })();
    return () => {
      gone = true;
      standing.current = false;
    };
  }, [scene, here, coverRef, dress]);

  // A new title, or a new figure, or none any more: only the sheet of gold is drawn again.
  useEffect(() => {
    let gone = false;
    void coverRef.current!.lettering(title).then(() => {
      if (!gone && standing.current && dress()) coverRef.current!.stands(true);
    });
    return () => {
      gone = true;
    };
  }, [title, figured, figure, coverRef, dress]);

  useEffect(() => {
    if (!scene || !here) return;
    let box: DOMRect | null = null;
    let tilted = false;
    const answer = (x: number, y: number) => {
      if (!standing.current) return;
      box ??= coverRef.current!.frame().parentElement!.getBoundingClientRect();
      const at = toward({ x, y }, box, { width: window.innerWidth, height: window.innerHeight });
      // While its stars are joined it holds still, so that they stay under the drawing's.
      tilted = !!coverRef.current!.holds() && !reduced();
      if (tilted) scene.tilt(at.x, at.y);
      else scene.light(at.x, at.y);
    };
    const move = (event: PointerEvent) => {
      // A finger is followed by its touches, which go on where the pointer is taken away.
      if (event.pointerType !== "touch") answer(event.clientX, event.clientY);
    };
    const touch = (event: TouchEvent) => answer(event.touches[0].clientX, event.touches[0].clientY);
    const rest = () => box && answer(box.left + box.width / 2, box.top + box.height / 2);
    const moved = () => (box = null);
    window.addEventListener("pointermove", move);
    window.addEventListener("touchmove", touch, { passive: true });
    window.addEventListener("resize", moved);
    window.addEventListener("scroll", moved, { capture: true, passive: true });
    document.documentElement.addEventListener("pointerleave", rest);
    return () => {
      // Left level: the light an opening is waited with is laid flat along its leaves.
      if (tilted) scene.light(0, 0);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("touchmove", touch);
      window.removeEventListener("resize", moved);
      window.removeEventListener("scroll", moved, { capture: true });
      document.documentElement.removeEventListener("pointerleave", rest);
    };
  }, [scene, here, coverRef]);

  /** The wave of light has begun: at its end the figure is in the leather, in one and the same frame. */
  const gilded = useCallback(
    (done: Promise<void>) =>
      void done.then(() => {
        if (standing.current && dress()) coverRef.current!.stands(true);
      }),
    [coverRef, dress],
  );

  /** Before a movement: the gold as it is to be seen, and the drawing out of the way. */
  const take = useCallback(() => {
    dress();
    coverRef.current!.stands(true);
  }, [coverRef, dress]);

  return { gilded, take };
}
