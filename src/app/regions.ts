"use client";

/*
 * Which panels of the open book stand (DESIGN.md, Layout and Spacing: How many at once): the left
 * one at a section, and the properties panel. From 1280 px both can; below that, opening one
 * folds the other. At the very first opening the left one stands at Stickers where both can, and
 * the properties panel is folded; from then on the browser remembers both.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { fitsBoth, shapeOf, type Panels, type Viewport } from "@/book/open-book";

export const SECTIONS = ["stickers", "photos", "styles", "paper", "pages"] as const;
export type Section = (typeof SECTIONS)[number];
/** What a section is called, at the head of its panel and at its piece. */
export const SECTION_NAMES: Record<Section, string> = { stickers: "Stickers", photos: "Photos", styles: "Styles", paper: "Paper", pages: "Pages" };

export type Shown = {
  section: Section | null;
  properties: boolean;
  /** Which was opened last: it stays where only one can. */
  last: "left" | "right";
};

const KEY = "asterism.panels";

/** What can stand in a window: one alone where both cannot, and on a phone no panel of styles,
    which stand in a row above the bar there. */
export function within(shown: Shown, viewport: Viewport): Shown {
  if (shown.section === "styles" && shapeOf(viewport) === "phone") return { ...shown, section: null };
  if (fitsBoth(viewport) || !shown.section || !shown.properties) return shown;
  return shown.last === "left" ? { ...shown, properties: false } : { ...shown, section: null };
}

export function recall(viewport: Viewport): Shown {
  const first: Shown = { section: fitsBoth(viewport) ? "stickers" : null, properties: false, last: "left" };
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Record<keyof Shown, unknown>> | null;
    if (!kept) return first;
    return within(
      {
        section: SECTIONS.find((one) => one === kept.section) ?? null,
        properties: kept.properties === true,
        last: kept.last === "right" ? "right" : "left",
      },
      viewport,
    );
  } catch {
    return first;
  }
}

export function keep(shown: Shown) {
  try {
    localStorage.setItem(KEY, JSON.stringify(shown));
  } catch {
    // The browser refuses storage: the panels are as at the first opening next time.
  }
}

export const atSection = (shown: Shown, section: Section | null, viewport: Viewport): Shown =>
  section === null ? { ...shown, section } : within({ ...shown, section, last: "left" }, viewport);

export const withProperties = (shown: Shown, open: boolean, viewport: Viewport): Shown =>
  open ? within({ ...shown, properties: true, last: "right" }, viewport) : { ...shown, properties: false };

export const panelsOf = (shown: Shown | null): Panels => ({ left: Boolean(shown?.section), right: Boolean(shown?.properties) });

const NOTHING: Shown = { section: null, properties: false, last: "left" };

/**
 * The panels of the open book, once the window is measured: what stands in it, and the ways of
 * opening and folding. Each acts on what stands, so that folding one never brings up another.
 */
export function useRegions(viewport: Viewport | null) {
  const [kept, setKept] = useState<Shown | null>(null);
  // Known in the same pass as the window, so that the book is laid out once, with its panels.
  const held = kept ?? (viewport && recall(viewport));
  if (!kept && held) setKept(held);
  const shown = viewport && held ? within(held, viewport) : NOTHING;

  const window_ = useRef(viewport);
  useLayoutEffect(() => {
    window_.current = viewport;
  });
  useEffect(() => {
    if (kept) keep(kept);
  }, [kept]);

  const change = useCallback((how: (now: Shown, viewport: Viewport) => Shown) => {
    setKept((was) => {
      const viewport = window_.current;
      return was && viewport ? how(within(was, viewport), viewport) : was;
    });
  }, []);
  const toSection = useCallback((section: Section | null) => change((now, at) => atSection(now, section, at)), [change]);
  const toProperties = useCallback((open: boolean) => change((now, at) => withProperties(now, open, at)), [change]);
  const foldAll = useCallback(() => change((now) => ({ ...now, section: null, properties: false })), [change]);

  return { shown, toSection, toProperties, foldAll };
}
