// Every icon Asterism ships, derived from the logo files (workspace STACK.md, Icons):
// run `npm run icons` again after replacing a file in public/logo/, or a colour it uses.
// Colours come from src/app/tokens.css; Playwright's Chromium does the drawing.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";

const root = new URL("../", import.meta.url);
const text = (path: string) => readFileSync(new URL(path, root), "utf8");
const write = (path: string, data: string | Buffer) => writeFileSync(new URL(path, root), data);
const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

/** The first value of a colour token: the day's, which the @theme block holds. */
function token(name: string): string {
  const declaration = text("src/app/tokens.css")
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.startsWith(`--color-${name}: oklch(`));
  if (!declaration) throw new Error(`src/app/tokens.css has no oklch() value for --color-${name}`);
  return declaration.slice(declaration.indexOf("oklch("), declaration.indexOf(";"));
}

/** Hex, for the places that take nothing else. */
function hex(page: Page, colour: string): Promise<string> {
  return page.evaluate((fill) => {
    const context = document.createElement("canvas").getContext("2d")!;
    context.fillStyle = fill;
    context.fillRect(0, 0, 1, 1);
    const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
    return `#${[r, g, b].map((part) => part.toString(16).padStart(2, "0")).join("")}`;
  }, colour);
}

// The logo file's own shapes; only the outer element, which gives its size, is replaced.
// Everything here is on midnight, so it is the white one.
const logo = text("public/logo/asterism_white.svg").replace(/^[\s\S]*?<svg[^>]*>|<\/svg>\s*$/g, "");

/** The logo as a square of `size` with its corner at (`x`, `y`). */
const placed = (x: number, y: number, size: number) =>
  `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 1600 1600" fill="none">${logo}</svg>`;

/** A square icon: the logo centred, `share` of the width, on the background colour. */
function square(width: number, share: number, background: string): string {
  const size = Math.round((width * share) / 4) * 4;
  const at = (width - size) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${width}">
    <rect width="${width}" height="${width}" fill="${background}"/>${placed(at, at, size)}</svg>`;
}

/** The favicon: a rounded square, corners of 20% of its width, the logo at three quarters. */
const favicon = (background: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12.8" fill="${background}"/>${placed(8, 8, 48)}</svg>\n`;

async function screenshot(page: Page, width: number, height: number, html: string, transparent = false) {
  await page.setViewportSize({ width, height });
  await page.setContent(`<!doctype html><style>body{margin:0}svg{display:block}</style>${html}`);
  await page.evaluate(() => document.fonts.ready);
  return page.screenshot({ omitBackground: transparent });
}

/** An .ico of PNG images: a header, one entry for each, then the images. */
function ico(images: { size: number; data: Buffer }[]): Buffer {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, index) => {
    const entry = 6 + index * 16;
    header.writeUInt8(size, entry);
    header.writeUInt8(size, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(data.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((image) => image.data)]);
}

/** The link preview: the logo and the name, set in Antonio, side by side. */
function preview(background: string, ink: string): string {
  const font = readFileSync(new URL("assets/fonts/antonio-latin-700.woff2", root)).toString("base64");
  return `<style>
    @font-face { font-family: Name; font-weight: 700; src: url(data:font/woff2;base64,${font}) }
    main { display: flex; align-items: center; justify-content: center; gap: 72px;
           width: 1200px; height: 630px; background: ${background}; color: ${ink} }
    h1 { margin: 0; font: 700 210px/1 Name; letter-spacing: 0.03em; text-transform: uppercase;
         text-box: trim-both cap alphabetic }
  </style>
  <main><svg width="228" height="228">${placed(0, 0, 228)}</svg><h1>Asterism</h1></main>`;
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const midnight = await hex(page, token("midnight"));
  const white = await hex(page, token("white"));

  mkdirSync(new URL("public/icons/", root), { recursive: true });
  write("public/icon.svg", favicon(midnight));

  const sizes = [];
  for (const size of [16, 32, 48]) {
    const html = favicon(midnight).replace("<svg ", `<svg width="${size}" height="${size}" `);
    sizes.push({ size, data: await screenshot(page, size, size, html, true) });
  }
  write("public/favicon.ico", ico(sizes));

  const squares: [string, number, number][] = [
    ["public/apple-touch-icon.png", 180, 0.62],
    ["public/icons/icon-192.png", 192, 0.62],
    ["public/icons/icon-512.png", 512, 0.62],
    // Maskable: the logo's corners stay inside the circle of radius 40% of the width.
    ["public/icons/maskable-512.png", 512, 0.53],
  ];
  for (const [path, width, share] of squares) {
    write(path, await screenshot(page, width, width, square(width, share, midnight)));
  }

  write("public/og.png", await screenshot(page, 1200, 630, preview(midnight, white)));

  // The browser's bar takes the colour of the sky at the window's upper edge: the blue of noon
  // by day, midnight by night.
  write("src/app/theme-color.json", json({ light: await hex(page, token("day-blue")), dark: midnight }));
  write(
    "public/manifest.webmanifest",
    json({
      id: "/",
      name: "Asterism",
      short_name: "Asterism",
      description: "A digital scrapbook: one book, kept in your own browser.",
      lang: "en",
      start_url: "/",
      scope: "/",
      display: "standalone",
      // The page starts in the dark mode.
      background_color: midnight,
      theme_color: midnight,
      icons: [
        { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
        { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    }),
  );
} finally {
  await browser.close();
}
