/**
 * The figure known before the first paint (docs/ARCHITECTURE.md, First paint): `asterism.figure`
 * in localStorage holds it as numbers only, `[[x, y, ...], [from, to, ...]]`. An inline script
 * reads it and builds the gold before anything is painted; the cover builds the same gold from
 * the same function once the book has been read. Whatever stands there is not trusted: it is
 * parsed as numbers alone, and every element is made by its attributes.
 *
 * `paintGold`, `startFigure`, and `askForPicture` also run as source text in the page
 * (coverScript), so they use nothing from outside themselves.
 */
import type { Constellation } from "@/book/constellation";

export const FIGURE_KEY = "asterism.figure";

export const encodeFigure = ({ stars, lines }: Constellation) =>
  JSON.stringify([stars.flatMap(({ x, y }) => [x, y]), lines.flat()]);

/** Keeps the book's figure for the next first paint, or forgets it where the book has none. */
export function rememberFigure(constellation: Constellation | null) {
  try {
    if (constellation) localStorage.setItem(FIGURE_KEY, encodeFigure(constellation));
    else localStorage.removeItem(FIGURE_KEY);
  } catch {
    // The browser refuses storage: the next visit learns the figure from the book.
  }
}

/**
 * Fills the cover's gold with the figure, or empties it; true where there is one. Stars take the
 * shape of the cover's star at their place.
 */
export function paintGold(cover: Element, stored: string | null): boolean {
  const gold = cover.querySelector("[data-gold]");
  if (!gold) return false;
  gold.replaceChildren();

  let read: unknown;
  try {
    // Twelve stars and every line between them are far shorter than this.
    read = stored && stored.length <= 1000 ? JSON.parse(stored) : null;
  } catch {
    return false;
  }
  if (!Array.isArray(read) || read.length !== 2) return false;
  const [at, between] = read as [unknown, unknown];
  const numbers = (list: unknown, least: number, most: number, top: number, whole: boolean): list is number[] =>
    Array.isArray(list) &&
    list.length >= least &&
    list.length <= most &&
    list.length % 2 === 0 &&
    list.every((n) => typeof n === "number" && n >= 0 && n <= top && (!whole || n % 1 === 0));
  if (!numbers(at, 6, 24, 1000, false) || !numbers(between, 2, 132, at.length / 2 - 1, true)) return false;
  if (between.some((n, index) => index % 2 === 0 && n === between[index + 1])) return false;

  const make = (name: string, parent: Element, attributes: Record<string, string | number>) => {
    const element = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const key in attributes) element.setAttribute(key, String(attributes[key]));
    return parent.appendChild(element);
  };

  const lines = make("g", gold, { class: "gold-lines" });
  for (let index = 0; index < between.length; index += 2) {
    const from = between[index] * 2;
    const to = between[index + 1] * 2;
    const d = `M${at[from]} ${at[from + 1]}L${at[to]} ${at[to + 1]}`;
    const line = make("g", lines, { class: "gold-line" });
    make("path", line, { class: "gold-lip gilt", d, pathLength: 100, transform: "translate(-1.8 -2.2)" });
    make("path", line, { class: "foil-line gilt", d, pathLength: 100, stroke: "url(#as-foil)" });
    make("path", line, { class: "line-shine gilt", d, pathLength: 100, transform: "translate(-0.7 -0.9)" });
  }
  for (let index = 0; index < at.length; index += 2) {
    const own = cover.querySelector(`[data-at="${at[index]},${at[index + 1]}"]`);
    const size = own?.getAttribute("data-m") ?? "2";
    const shape = `#as-star-${size}`;
    const star = make("g", gold, { class: "gold-star", transform: `translate(${at[index]} ${at[index + 1]})` });
    const pressed = make("g", star, { class: "gold-star-pressed" });
    make("use", pressed, { class: "gold-shine", href: shape, x: 1.6, y: 2 });
    make("use", pressed, { class: "gold-lip", href: shape, x: -1.6, y: -2 });
    make("use", pressed, { class: "foil-star", href: `#as-cut-${size}` });
    make("use", pressed, { class: "foil-sheen", href: shape, fill: "url(#as-sheen)" });
  }
  return true;
}

/** What the inline script does: the figure that is kept, painted before the first paint. */
export function startFigure(cover: Element, key: string, paint: typeof paintGold) {
  try {
    if (!paint(cover, localStorage.getItem(key))) return;
    document.documentElement.dataset.figure = "gold";
    // A book with a figure may be named: its title's face, which is not preloaded for the
    // many who have no book yet, is asked for before the title is read from storage.
    document.fonts?.load(`1em ${getComputedStyle(cover).getPropertyValue("--font-title")}`).catch(() => {});
  } catch {
    // The browser refuses storage: the figure comes with the book, once it is read.
  }
}

/**
 * What else the inline script does: the picture of the closed book is the largest thing of the
 * first paint, so it is asked for at once and ahead of the rest, as the styles name it for this
 * theme and window.
 */
export function askForPicture(cover: Element) {
  const href = /url\(["']?([^"')]+)/.exec(getComputedStyle(cover).getPropertyValue("--cover-picture"))?.[1];
  if (!href) return;
  const link = document.createElement("link");
  link.rel = "preload";
  link.as = "image";
  link.fetchPriority = "high";
  link.href = href;
  document.head.append(link);
}

/** The inline script that stands right after the cover's drawing and paints into it. */
export function coverScript(): string {
  return `{const cover = document.currentScript.parentElement;(${startFigure})(cover, ${JSON.stringify(FIGURE_KEY)}, ${paintGold});(${askForPicture})(cover)}`;
}
