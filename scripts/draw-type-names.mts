// The names of the typefaces, each set in itself, as one picture: the list of typefaces shows
// them through it as through a stencil, in the colour of its text, and no typeface is fetched
// before it is used (DESIGN.md, Typography). Run `npm run build`, then `npm run type-names`,
// after the typefaces change.
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

type Sharp = (input: Buffer) => { webp(options: { quality: number; alphaQuality: number; effort: number }): { toBuffer(): Promise<Buffer> } };
const sharp = createRequire(createRequire(import.meta.url).resolve("next/package.json"))("sharp") as Sharp;

const root = new URL("../", import.meta.url);
const PORT = 3104;
const address = `http://127.0.0.1:${PORT}`;

const server = spawn(process.execPath, [fileURLToPath(new URL("scripts/start.mjs", root))], {
  env: { ...process.env, ASTERISM_LAB: "1", PORT: String(PORT) },
  stdio: "ignore",
});

try {
  for (let tries = 0; ; tries++) {
    if (await fetch(address).then((answer) => answer.ok, () => false)) break;
    if (tries > 100) throw new Error("The server did not answer: run `npm run build` first.");
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  const browser = await chromium.launch();
  // Three pixels to one, as sharp as the densest phone screen.
  const page = await browser.newPage({ viewport: { width: 400, height: 1000 }, deviceScaleFactor: 3 });
  await page.goto(`${address}/drawing-lab/names`);
  await page.addStyleTag({ content: "html,body,body>*:not(:has([data-names])){background:transparent!important}body>*:not([data-names]):not(:has([data-names])){display:none}" });
  await page.evaluate(async () => {
    const spans = [...document.querySelectorAll<HTMLElement>("[data-names] span")];
    // The typeface alone: its stand-in is built on a font of the device, which may not be there.
    await Promise.all(spans.map((span) => document.fonts.load(span.style.font.replace(/,.*$/, ""), span.textContent!)));
    await document.fonts.ready;
    const ruler = document.createElement("canvas").getContext("2d")!;
    for (const span of spans) {
      // As large as the others look: by the height of the small letters and the capitals
      // together, and no wider than the row.
      ruler.font = span.style.font.replace(/\d+px/, "100px");
      const tall = ["x", "H"].reduce((sum, letter) => sum + ruler.measureText(letter).actualBoundingBoxAscent, 0);
      let size = Math.min(28, Math.max(17, (26 / tall) * 100));
      span.style.fontSize = `${size}px`;
      while (span.getBoundingClientRect().width > 236) span.style.fontSize = `${(size -= 0.5)}px`;
    }
  });
  const shot = await page.locator("[data-names]").screenshot({ omitBackground: true });
  await browser.close();
  const bytes = await sharp(shot).webp({ quality: 80, alphaQuality: 90, effort: 6 }).toBuffer();
  writeFileSync(new URL("public/type-names.webp", root), bytes);
  console.log(`public/type-names.webp ${(bytes.length / 1024).toFixed(1)} kB`);
} finally {
  server.kill();
}
