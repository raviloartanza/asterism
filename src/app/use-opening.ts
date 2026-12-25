"use client";

/**
 * Where the Opening stands (PRD FR-02, FR-03): the scroll's place in its track, which GSAP
 * follows with a lag, so that a mouse wheel does not make the room jump. Until GSAP has
 * arrived the scroll is followed as it is. Skip arrives at once; replay scrolls it through.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { arrivedFor } from "./arrival";

export type View = "opening" | "shelf";

const clamp = (value: number) => Math.min(1, Math.max(0, value));
/** A hair short of the end is the end. */
const ARRIVED = 0.999;

export function useOpening(
  track: RefObject<HTMLDivElement | null>,
  { reduced, onProgress }: { reduced: boolean; onProgress: (p: number) => void },
) {
  const [view, setView] = useState<View>("opening");
  const told = useRef(onProgress);
  const jump = useRef<() => void>(() => {});
  const play = useRef<() => void>(() => {});
  const shut = useRef<() => void>(() => {});
  /** Stops the scroll from moving the opening, while a book covers it. */
  const frozen = useRef(false);

  useLayoutEffect(() => {
    told.current = onProgress;
  });

  useEffect(() => {
    let gone = false;
    let at: View = "opening";
    let undo = () => {};
    const end = () => Math.max(0, (track.current?.offsetHeight ?? 0) - window.innerHeight);
    const scrolled = () => (end() > 0 ? clamp(window.scrollY / end()) : 0);
    const mark = (next: View) =>
      window.history.replaceState({ ...window.history.state, asterism: next }, "");

    const apply = (p: number) => {
      if (frozen.current) return;
      told.current(p);
      const next: View = p >= ARRIVED ? "shelf" : "opening";
      if (next === at) return;
      at = next;
      mark(next);
      setView(next);
    };

    if (reduced) {
      // The finished room at once, with no scroll sequence.
      apply(1);
      jump.current = () => apply(1);
      play.current = () => {};
      shut.current = () => {};
      return;
    }

    // The browser would restore a scroll of its own; the view in the history says where we are.
    window.history.scrollRestoration = "manual";
    const restore = () => {
      // A book in hand was taken from the shelf; and one who has a book arrives there.
      if (!arrivedFor() && !["shelf", "book"].includes(window.history.state?.asterism)) return;
      window.scrollTo({ top: end(), behavior: "instant" });
      jump.current();
    };

    let native = () => apply(scrolled());
    const scroll = () => native();
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("popstate", restore);

    jump.current = () => {
      window.scrollTo({ top: end(), behavior: "instant" });
      apply(1);
    };
    play.current = () => {};
    shut.current = () => {
      window.scrollTo({ top: 0, behavior: "instant" });
      apply(0);
    };
    restore();
    apply(scrolled());

    void Promise.all([import("gsap"), import("gsap/ScrollTrigger"), import("@/scene")]).then(
      ([{ gsap }, { ScrollTrigger }, { NOMINAL, durationOf }]) => {
        if (gone) return;
        gsap.registerPlugin(ScrollTrigger);
        const lag = durationOf(getComputedStyle(document.documentElement).getPropertyValue("--duration-scroll-lag")) / 1000;
        const followed = { p: scrolled() };
        // GSAP draws a tween's start as it makes one: nothing is told until the followed place
        // stands where the scroll is, or a room already unfolding would fold up again.
        let live = false;
        const tween = gsap.fromTo(
          followed,
          { p: 0 },
          {
            p: 1,
            ease: "none",
            immediateRender: false,
            onUpdate: () => live && apply(followed.p),
            scrollTrigger: { trigger: track.current, start: "top top", end: "bottom bottom", scrub: lag },
          },
        );
        const trigger = tween.scrollTrigger!;
        native = () => {};

        /** Brings the followed place to where the scroll is, without its lag. */
        const settle = () => {
          // Nothing is told on the way: a lag that is being ended may pass through old places.
          live = false;
          // Read afresh: just after a scroll of our own, ScrollTrigger still holds the old
          // place, and would start its lag from there on the next tick.
          ScrollTrigger.update();
          trigger.getTween()?.progress(1);
          tween.progress(scrolled());
          live = true;
          apply(scrolled());
        };
        settle();

        let replay: ReturnType<typeof gsap.to> | null = null;
        const hands = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
        const stop = () => {
          replay?.kill();
          replay = null;
          for (const hand of hands) window.removeEventListener(hand, stop);
        };
        jump.current = () => {
          stop();
          window.scrollTo({ top: end(), behavior: "instant" });
          settle();
        };
        shut.current = () => {
          stop();
          window.scrollTo({ top: 0, behavior: "instant" });
          settle();
        };
        play.current = () => {
          shut.current();
          const place = { y: 0 };
          replay = gsap.to(place, {
            y: end(),
            duration: NOMINAL / 1000,
            ease: "none",
            onUpdate: () => window.scrollTo({ top: place.y, behavior: "instant" }),
            onComplete: stop,
          });
          // Any hand on the page takes over from the replay; not the press that asked for it.
          window.setTimeout(() => {
            if (replay) for (const hand of hands) window.addEventListener(hand, stop, { passive: true });
          });
        };

        undo = () => {
          stop();
          trigger.kill();
          tween.kill();
        };
      },
      // Without GSAP the room still follows the scroll, only without its lag.
      () => {},
    );

    return () => {
      gone = true;
      undo();
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("popstate", restore);
    };
  }, [track, reduced]);

  return {
    view,
    skip: useCallback(() => jump.current(), []),
    replay: useCallback(() => play.current(), []),
    /** Back to the folded sheet at once. */
    fold: useCallback(() => shut.current(), []),
    freeze: useCallback((still: boolean) => {
      frozen.current = still;
    }, []),
  };
}
