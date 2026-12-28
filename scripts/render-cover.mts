// The still pictures of the closed book (docs/ARCHITECTURE.md, "Sky, cover, scene"): rendered
// from the 3D scene's own code, with its camera and its first light, by night and by day, at
// the widths the styles ask for. Run `npm run build`, then `npm run cover`, after any change to
// how the closed book is drawn. Playwright's Chromium does the drawing; the encoding is
// sharp's, as Next.js brings it, because no browser writes AVIF, which is about a third
// smaller than WebP here for a picture that looks the same. From the night's smallest comes
// the light that seeps from the book while it is waited for (seep.mts).
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { seep, type Geometry, type Sharp as Raw } from "./seep.mts";

type Avif = { quality: number; effort: number; chromaSubsampling: "4:2:0" };
type Sharp = (input: Buffer) => { avif(options: Avif): { toBuffer(): Promise<Buffer> } };
const sharp = createRequire(createRequire(import.meta.url).resolve("next/package.json"))("sharp") as Sharp;

const root = new URL("../", import.meta.url);
const PORT = 3103;
const address = `http://127.0.0.1:${PORT}`;
/** The frame's widths in pixels: src/cover/cover.css names the same. */
const WIDTHS = [720, 1080, 1440];
const THEMES = { night: "dark", day: "light" } as const;
// The picture is the largest thing of the first paint, so it is as small as it can be without
// the grain of the leather going soft. The denser a screen, the less a flaw shows on it. By
// day the sun brings the grain out, which costs more to keep, so it is kept a little less.
const QUALITY = {
  night: { 720: 46, 1080: 50, 1440: 48 },
  day: { 720: 46, 1080: 45, 1440: 41 },
} as Record<string, Record<number, number>>;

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
  mkdirSync(new URL("public/cover/", root), { recursive: true });
  const browser = await chromium.launch();
  for (const [name, theme] of Object.entries(THEMES)) {
    for (const width of WIDTHS) {
      const page = await browser.newPage({ viewport: { width, height: Math.ceil(width * 1.4) } });
      await page.addInitScript((mode) => localStorage.setItem("asterism.themeMode", mode), theme);
      await page.goto(`${address}/cover-lab?w=${width}`);
      const frame = page.locator("[data-frame][data-drawn]");
      await frame.waitFor({ timeout: 90_000 });
      const shot = await frame.screenshot({ omitBackground: true });
      const bytes = await sharp(shot).avif({ quality: QUALITY[name][width], effort: 6, chromaSubsampling: "4:2:0" }).toBuffer();
      writeFileSync(new URL(`public/cover/${name}-${width}.avif`, root), bytes);
      console.log(`public/cover/${name}-${width}.avif ${(bytes.length / 1024).toFixed(1)} kB`);
      if (name === "night" && width === WIDTHS[0]) {
        const geometry = JSON.parse((await frame.getAttribute("data-geometry"))!) as Geometry;
        const light = await seep(sharp as unknown as Raw, shot, geometry);
        for (const [file, bytes] of [["seep", light.leaves], ["seep-clasp", light.clasp]] as const) {
          writeFileSync(new URL(`public/cover/${file}.avif`, root), bytes);
          console.log(`public/cover/${file}.avif ${(bytes.length / 1024).toFixed(1)} kB`);
        }
      }
      await page.close();
    }
  }
  await browser.close();
} finally {
  server.kill();
}
