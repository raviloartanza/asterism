"use client";

/**
 * The book in hand without graphics (PRD NFR-09): a closed book in flat card, its stuff, its
 * thread, and its labels, which leaves its spine on the shelf, turns its cover to the
 * visitor, and swings open. Under reduced motion each step is a cross-fade.
 */
import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type Ref } from "react";
import type { Model } from "@/book/types";
import { durationOf, type Rect } from "@/scene";
import { labelPlaces } from "./label-places";
import { paintLabels } from "./labels";
import { marbledPaper } from "./marbled-paper";

/** A closed book's cover for its height, and its thickness for its height. */
const WIDE = 0.76;

export type FlatCoverHandle = {
  /** Out of the shelf at `spine`, and round to face the visitor. */
  pull(spine: Rect): Promise<void>;
  putBack(spine: Rect): Promise<void>;
  /** The cover swings; the book goes to where `page` will be. */
  open(page: Rect): Promise<void>;
  close(page: Rect): Promise<void>;
  finish(): void;
  /** Where the book shows in the window. */
  outline(): Rect | null;
};

/** Where a book in hand stands (DESIGN.md, Effects: Book pull). */
function handRect(width: number, height: number): Rect {
  const landscape = width >= 1024 && width > height;
  const tall = landscape ? height * 0.6 : (width * 0.8) / WIDE;
  const wide = tall * WIDE;
  return { x: (width - wide) / 2, y: height * (landscape ? 0.45 : 0.43) - tall / 2, width: wide, height: tall };
}

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

export function FlatCover({
  model,
  title,
  across,
  thickness,
  ref,
}: {
  model: Model;
  title: string;
  across: number;
  /** For its height. */
  thickness: number;
  ref: Ref<FlatCoverHandle>;
}) {
  const book = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const [window_, setWindow] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));
  const [labels, setLabels] = useState<{ spine: string; cover: string } | null>(null);
  const at = handRect(window_.width, window_.height);

  useEffect(() => {
    const measure = () => setWindow({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    let gone = false;
    void paintLabels(model, title, across).then((made) => {
      if (!gone) setLabels({ spine: made.spine.toDataURL(), cover: made.cover.toDataURL() });
    });
    return () => {
      gone = true;
    };
  }, [model, title, across]);

  useImperativeHandle(ref, () => {
    const play = (element: HTMLElement, frames: Keyframe[], duration: string, ease: string) => {
      const still = reduced();
      const animation = element.animate(frames, {
        duration: durationOf(token(still ? "--duration-reduced" : duration)),
        easing: still ? "linear" : token(ease),
        fill: "forwards",
      });
      return animation.finished.then(
        () => {},
        () => {},
      );
    };
    /** The book's transform as it stands on the shelf: its spine where the button is. */
    const shelved = (spine: Rect) => {
      const scale = spine.height / at.height;
      const x = spine.x + spine.width - at.x;
      const y = spine.y + spine.height / 2 - (at.y + at.height / 2);
      return `translate(${x}px, ${y}px) scale(${scale}) rotateY(90deg)`;
    };
    /** And as it lies where the open book will: its spine at the page's, as tall as it. */
    const laid = (page: Rect) => {
      const scale = page.height / at.height;
      const x = page.x - at.x;
      const y = page.y + page.height / 2 - (at.y + at.height / 2);
      return `translate(${x}px, ${y}px) scale(${scale}) rotateY(0deg)`;
    };
    // Turned a little in the hand, so that its spine and its thickness show.
    const held = "translate(0px, 0px) scale(1) rotateY(14deg)";
    const travel = (from: string, to: string, inward: boolean) =>
      play(
        book.current!,
        // Under reduced motion nothing travels: the book fades in where it will be.
        reduced()
          ? [{ transform: inward ? to : from, opacity: inward ? 0 : 1 }, { transform: inward ? to : from, opacity: inward ? 1 : 0 }]
          : [{ transform: from }, { transform: to }],
        "--duration-book-pull",
        "--ease-book-pull",
      );

    return {
      pull: (spine) => travel(shelved(spine), held, true),
      putBack: (spine) => travel(held, shelved(spine), false),
      async open(page) {
        await Promise.all([
          play(book.current!, [{ transform: held }, { transform: laid(page) }], "--duration-cover", "--ease-cover"),
          play(cover.current!, [{ transform: "rotateY(0deg)" }, { transform: "rotateY(-178deg)" }], "--duration-cover", "--ease-cover"),
        ]);
        await play(book.current!, [{ opacity: 1 }, { opacity: 0 }], "--duration-handover", "--ease-feedback");
      },
      async close(page) {
        await play(book.current!, [{ opacity: 0, transform: laid(page) }, { opacity: 1, transform: laid(page) }], "--duration-handover", "--ease-feedback");
        await Promise.all([
          play(book.current!, [{ transform: laid(page) }, { transform: held }], "--duration-cover", "--ease-cover"),
          play(cover.current!, [{ transform: "rotateY(-178deg)" }, { transform: "rotateY(0deg)" }], "--duration-cover", "--ease-cover"),
        ]);
      },
      finish() {
        for (const element of [book.current, cover.current]) element?.getAnimations().forEach((animation) => animation.finish());
      },
      outline: () => at,
    };
  });

  return (
    <div className="flat-hand" aria-hidden="true">
      <div
        ref={book}
        className="flat-closed"
        data-model={model}
        style={{ ...labelPlaces(model), ...(model === "marbled" && { "--marble": `url(${marbledPaper()})` }), left: at.x, top: at.y, width: at.width, height: at.height, "--thick": `${at.height * thickness}px` } as CSSProperties}
      >
        <div className="flat-closed-spine">
          {/* eslint-disable-next-line @next/next/no-img-element -- painted here, in the browser */}
          {labels && <img alt="" src={labels.spine} />}
        </div>
        <div className="flat-closed-block" />
        <div ref={cover} className="flat-closed-front">
          <div className="flat-closed-cover">
            {/* eslint-disable-next-line @next/next/no-img-element -- painted here, in the browser */}
            {labels && <img alt="" src={labels.cover} />}
          </div>
          <div className="flat-closed-inside" />
        </div>
      </div>
    </div>
  );
}
