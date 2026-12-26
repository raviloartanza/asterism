/**
 * The picture asked for from the page's head is the very one the styles go on to show, so that
 * it is fetched once: in every window, one link applies, and it names the styles' picture.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PictureAhead } from "./picture-ahead";

type Window = { dppx: number; width: number; height: number };

/** Whether a media query of the few features used here holds in a window. */
function holds(media: string, window: Window) {
  const expression = media
    .replace(/\((min-resolution|min-width|min-height): ([\d.]+)(?:dppx|rem)\)/g, (_, feature, value) => {
      const has =
        feature === "min-resolution" ? window.dppx : (feature === "min-width" ? window.width : window.height) / 16;
      return String(has >= Number(value));
    })
    .replace(/\band\b/g, "&&")
    .replace(/\bor\b|,/g, "||")
    .replace(/\bnot\b/g, "!");
  return Function(`return ${expression}`)() as boolean;
}

/** The night's picture as cover.css names it: the last rule that holds wins. */
function styled(window: Window) {
  const [first, ...queries] = readFileSync(resolve(__dirname, "cover.css"), "utf8").split("@media ");
  const night = /\/cover\/night-\d+\.avif/;
  let picture = night.exec(first)![0];
  for (const query of queries) {
    const named = night.exec(query)?.[0];
    if (named && holds(query.slice(0, query.indexOf("{")).trim(), window)) picture = named;
  }
  return picture;
}

const links = [...renderToStaticMarkup(<PictureAhead />).matchAll(/<link [^>]+>/g)].map(([link]) => ({
  link,
  href: /href="([^"]+)"/.exec(link)![1],
  media: /media="([^"]+)"/.exec(link)![1],
}));

const windows = [1, 1.5, 1.75, 2, 2.5, 3].flatMap((dppx) =>
  [360, 767, 768, 1440].flatMap((width) => [640, 999, 1000, 1180].map((height) => ({ dppx, width, height }))),
);

describe("the closed book's picture, asked for ahead", () => {
  it("is asked for as an image, ahead of the rest", () => {
    expect(links.length).toBeGreaterThan(0);
    for (const { link } of links) {
      expect(link).toContain('rel="preload"');
      expect(link).toContain('as="image"');
      expect(link).toMatch(/fetchpriority="high"/i);
    }
  });

  it.each(windows)("is the one the styles show at $dppx dppx, $width by $height", (window) => {
    expect(links.filter(({ media }) => holds(media, window)).map(({ href }) => href)).toEqual([styled(window)]);
  });
});
