// The still picture of the day's clouds (docs/ARCHITECTURE.md, The sky by day): made by the
// living sky's own code and shader, which show it where there is no WebGL 2, and, turning as a
// whole, where there is no graphics chip to draw them. Run `npm run build`, then
// `npm run clouds`, after any change to the day's clouds or their colours. Playwright's
// Chromium does the drawing; the encoding is sharp's, as Next.js brings it.
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

type Sharp = (input: Buffer) => { avif(options: { quality: number; effort: number }): { toBuffer(): Promise<Buffer> } };
const sharp = createRequire(createRequire(import.meta.url).resolve("next/package.json"))("sharp") as Sharp;

const root = new URL("../", import.meta.url);
const PORT = 3104;
const address = `http://127.0.0.1:${PORT}`;
/** Soft shapes without edges keep well at a low quality. */
const QUALITY = 38;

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
  await page.addInitScript(() => localStorage.setItem("asterism.themeMode", "light"));
  await page.goto(`${address}/sky-lab`);
  const made = page.locator(".sky[data-picture]");
  await made.waitFor({ state: "attached", timeout: 300_000 });
  const picture = (await made.getAttribute("data-picture"))!.split(",")[1];
  const bytes = await sharp(Buffer.from(picture, "base64")).avif({ quality: QUALITY, effort: 6 }).toBuffer();
  writeFileSync(new URL("public/sky/clouds.avif", root), bytes);
  console.log(`public/sky/clouds.avif ${(bytes.length / 1024).toFixed(1)} kB`);
  await browser.close();
} finally {
  server.kill();
}
