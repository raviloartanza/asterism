/**
 * The closed book's picture, asked for as the page's head is read. It is the largest thing of
 * the first paint, and the script that knows its theme (first-paint.ts) cannot run until the
 * styles have come. Only the night's can be asked for so early: it is what every visitor gets
 * who has not chosen the day (ui/theme-mode.ts).
 */

/* The windows of cover.css, each cut off from the ones that overrule it. */
const LARGE = "(min-resolution: 1.5dppx) and (min-width: 48rem)";
const FINE = "(min-resolution: 2.5dppx) or (min-height: 62.5rem)";

const PICTURES = [
  ["/cover/night-720.avif", `(not (${LARGE})) and (not (${FINE}))`],
  ["/cover/night-1080.avif", `(not (${LARGE})) and (${FINE})`],
  ["/cover/night-1440.avif", LARGE],
] as const;

export function PictureAhead() {
  return PICTURES.map(([href, media]) => (
    <link key={href} rel="preload" as="image" href={href} media={media} fetchPriority="high" />
  ));
}
