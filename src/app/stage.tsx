"use client";

/**
 * The first page and all it unfolds into: the folded sheet, the Opening the scroll plays
 * (PRD FR-02, FR-03), and the shelf. The room is drawn behind; everything that can be done
 * stands in front of it as real elements.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/ui/button";
import { ThemeModeControl } from "@/ui/theme-mode-control";
import { FlatRoom, flatPlaces } from "./flat-room";
import { NightSky } from "./night-sky";
import { Shelf, type Places } from "./shelf";
import { useMedia } from "./use-media";
import { useOpening } from "./use-opening";
import { isDark, useRoom, type Kit } from "./use-room";

/** The contact section of the main application, where a problem is reported (FR-01). */
const CONTACT = "https://piloo.site/#contacts";

/** What follows the Opening in CSS, beside the room (globals.css, `--unfold`). */
const MOVING = ".folded-paper, .opening-paper, .opening-title, .flat-room";

type Size = { width: number; height: number };

/** Where the camera at rest puts the shelf's controls. */
function roomPlaces(kit: Kit, size: Size): Places {
  const framing = kit.framingFor(size);
  const room = kit.drawRoom(framing);
  const pose = kit.shelfPose(framing, size);
  const on = (x: number, y: number, z: number) => kit.project(pose, size, [x / 100, -y / 100, z / 100]);
  const [, y, z] = room.anchors.tags[0];
  return {
    take: on(...room.anchors.take),
    tags: { x: on(0, y, z).x, y: on(0, y, z).y, width: on(framing.shelf / 2, y, z).x - on(-framing.shelf / 2, y, z).x },
  };
}

function Report() {
  return (
    <a href={CONTACT} className="tag-face">
      Report a problem
    </a>
  );
}

export function Stage({ paper }: { paper: ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size | null>(null);
  /** The control last used to move through the Opening: what it led to takes the focus. */
  const [way, setWay] = useState<"skip" | "replay" | null>(null);
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const phone = useMedia("(max-width: 47.999rem)");
  const fine = useMedia("(hover: hover) and (pointer: fine)");
  const progress = useRef(0);
  const { kit, state, room } = useRoom(host, sheet, progress);
  const bookOpen = useRef(false);

  /** Puts the room where the opening stands, and hands the screen over to it. */
  const show = () => {
    const p = progress.current;
    const element = stage.current!;
    // Each piece that moves with the Opening is told by itself: told to the stage, every
    // element under it would be styled, and the drawing's filters painted, at every step.
    for (const piece of element.querySelectorAll<HTMLElement | SVGElement>(MOVING)) {
      piece.style.setProperty("--unfold", p.toFixed(4));
    }
    element.toggleAttribute("data-moving", p > 0.001);
    if (room.current && p > 0.001) {
      room.current.progress(p);
      element.dataset.room = "on";
    } else delete element.dataset.room;
  };

  const { view, skip, replay, freeze } = useOpening(track, {
    reduced,
    onProgress: (p) => {
      progress.current = p;
      show();
    },
  });

  // What was drawn or set before the room was ready is put into it, and kept so.
  useEffect(() => {
    room.current?.still(reduced);
    show();
  });

  // The room follows the theme mode: at its own pace where it can be watched.
  useEffect(() => {
    const follow = () =>
      room.current?.theme(isDark(), bookOpen.current ? "none" : reduced ? "short" : "full");
    follow();
    const themes = new MutationObserver(follow);
    themes.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    return () => themes.disconnect();
  }, [state, reduced, room]);

  useEffect(() => {
    const made = room.current;
    if (!made || !fine || reduced || view !== "shelf") return;
    const look = (event: PointerEvent) =>
      made.pointer((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
    window.addEventListener("pointermove", look, { passive: true });
    return () => {
      window.removeEventListener("pointermove", look);
      made.pointer(0, 0);
    };
  }, [fine, reduced, view, state, room]);

  useEffect(() => {
    const element = stage.current!;
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    measure();
    if (!window.ResizeObserver) return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const book = (open: boolean) => {
    bookOpen.current = open;
    freeze(open);
    room.current?.pause(open);
    // A wheel over the book may have moved the page behind it.
    if (!open) skip();
  };

  const atShelf = view === "shelf";
  const flat = state === "flat";
  // Before the room is ready, a visitor at the shelf already has it, flat.
  const standIn = flat || (atShelf && state === "loading");
  const places = kit && size && atShelf ? (standIn ? flatPlaces : roomPlaces)(kit, size) : null;

  return (
    <div ref={track} className="opening" data-view={view} data-graphics={state}>
      <div ref={stage} className="opening-stage room isolate flex flex-col">
        <NightSky />
        {standIn && kit && size && <FlatRoom kit={kit} size={size} />}
        <div ref={host} className="opening-scene" aria-hidden="true" />

        {/* The control arrives with JavaScript: its height is held for it, so nothing moves. */}
        <header className="relative flex min-h-19.5 shrink-0 flex-wrap items-start justify-end gap-2 p-3 md:min-h-21.5 md:p-4 short-landscape:absolute short-landscape:top-0 short-landscape:right-0 short-landscape:z-10">
          {!atShelf && (
            <>
              {!reduced && size && (
                <Button
                  className="mr-auto px-4"
                  autoFocus={way === "replay"}
                  onClick={() => {
                    setWay("skip");
                    skip();
                  }}
                >
                  Skip to the shelf
                </Button>
              )}
              <ThemeModeControl />
            </>
          )}
        </header>
        <main className="relative flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center short-landscape:flex-row short-landscape:gap-8 short-landscape:pt-4">
          <div ref={sheet} className="opening-paper">
            {paper}
          </div>
          <div className="opening-title">
            <h1 className="name font-name text-name uppercase">Foldlore</h1>
            <p className="opening-line mt-3">Scroll to unfold.</p>
          </div>
        </main>
        <footer className="relative flex min-h-18 shrink-0 justify-center px-3 pt-4 pb-[max(--spacing(3),env(safe-area-inset-bottom))]">
          {!atShelf && <Report />}
        </footer>

        {atShelf && (
          // A region of its own, so that a screen reader finds the shelf.
          <section aria-label="Shelf">
            <Shelf places={places} phone={phone} focusTake={way !== null} onBook={book}>
              {[
                <ThemeModeControl key="theme" />,
                !reduced && !flat && (
                  <button
                    key="replay"
                    type="button"
                    className="tag-face"
                    onClick={() => {
                      setWay("replay");
                      replay();
                    }}
                  >
                    Replay the opening
                  </button>
                ),
                <Report key="report" />,
              ]}
            </Shelf>
          </section>
        )}
      </div>
    </div>
  );
}
