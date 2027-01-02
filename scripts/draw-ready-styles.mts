// The eight ready styles, each "Clear skies" set in it on a piece of white paper, as one
// picture: the panels and a phone's row show them without fetching a typeface (DESIGN.md, Ready
// Styles). Run `npm run build`, then `npm run ready-styles`, after a style, a typeface, the
// foil, the plain paper, or the pieces (src/app/drawing-lab/ready-styles) change.
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

type Sharp = (input: Buffer) => { removeAlpha(): { webp(options: { quality: number; effort: number }): { toBuffer(): Promise<Buffer> } } };
const sharp = createRequire(createRequire(import.meta.url).resolve("next/package.json"))("sharp") as Sharp;

const root = new URL("../", import.meta.url);
const PORT = 3105;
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
  const page = await browser.newPage();
  // The colours of the pieces are those of paper and ink, the same by day and by night.
  await page.goto(`${address}/drawing-lab/ready-styles`);
  await page.locator("[data-pieces][data-ready=true]").waitFor({ timeout: 60_000 });
  // The eight one under another, at the pixels they were painted with.
  const strip = await page.evaluate(() => {
    const canvases = [...document.querySelectorAll<HTMLCanvasElement>("[data-pieces] canvas")];
    const all = document.createElement("canvas");
    all.width = canvases[0].width;
    all.height = canvases[0].height * canvases.length;
    canvases.forEach((canvas, at) => all.getContext("2d")!.drawImage(canvas, 0, canvas.height * at));
    return all.toDataURL("image/png").split(",")[1];
  });
  await browser.close();
  // The paper covers each piece to its edges: nothing of the picture is seen through.
  const bytes = await sharp(Buffer.from(strip, "base64")).removeAlpha().webp({ quality: 80, effort: 6 }).toBuffer();
  writeFileSync(new URL("public/ready-styles.webp", root), bytes);
  console.log(`public/ready-styles.webp ${(bytes.length / 1024).toFixed(1)} kB`);
} finally {
  server.kill();
}
