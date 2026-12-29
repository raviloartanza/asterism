// The pictures of the day's whirl (docs/ARCHITECTURE.md, The sky by day). First the painted
// ones the living sky turns: each ring's towers and wisps unrolled, at a laptop's size and a
// phone's, and the small picture that finishes them (scripts/clouds/). Then the still picture
// of the whole sky, drawn from those by the living sky's own shader, which shows it where there
// is no WebGL 2 and, turning as a whole, where there is no graphics chip to draw it. Run
// `npm run build`, then `npm run clouds`, after any change to the clouds or their colours.
// Playwright's Chromium draws the still picture; the encoding is sharp's, as Next.js brings it.
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { cirrus } from "./clouds/cirrus.mts";
import { fine } from "./clouds/fine.mts";
import { half, paint, type Sheet } from "./clouds/sheet.mts";
import { SPECS } from "./clouds/specs.mts";
import { CIRRUS, DETAIL } from "../src/sky/whirl.ts";

type Raw = { raw: { width: number; height: number; channels: 3 } };
type Picture = {
  avif(options: { quality: number; effort: number; chromaSubsampling: "4:4:4" }): { toBuffer(): Promise<Buffer> };
  removeAlpha(): { raw(): { toBuffer(options: { resolveWithObject: true }): Promise<{ data: Buffer; info: { width: number; height: number } }> } };
};
type Sharp = (input: Buffer | Uint8Array, options?: Raw) => Picture;
const sharp = createRequire(createRequire(import.meta.url).resolve("next/package.json"))("sharp") as Sharp;

const root = new URL("../", import.meta.url);
const PORT = 3104;
const address = `http://127.0.0.1:${PORT}`;
/** The painted pictures hold measures, not colours, so all three keep their full size. The
    still picture is looked at, through nothing. */
const PAINTED = 70;
const STILL = 50;
/** The cirrus is faint and soft in the sky, and its fine strands are dear to keep. */
const FEATHERS = 55;
/** The least luminance the still picture is painted in. Its encoder rings at the clouds' edges
    and takes a pixel some steps darker than it was painted, and black words must be read on
    every one (4.5:1), so the deepest blue is lifted a little before. */
const LEAST_LIGHT = 0.236;

const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const encoded = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

/** The picture with no pixel darker than LEAST_LIGHT, ready to be encoded. */
async function lifted(picture: Picture) {
  const { data, info } = await picture.removeAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let at = 0; at < data.length; at += 3) {
    const [r, g, b] = [linear(data[at] / 255), linear(data[at + 1] / 255), linear(data[at + 2] / 255)];
    const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (light >= LEAST_LIGHT) continue;
    // Brighter by the same share in each, so that the blue keeps its hue.
    const by = LEAST_LIGHT / light;
    [r, g, b].forEach((v, i) => (data[at + i] = Math.min(255, Math.ceil(encoded(v * by) * 255))));
  }
  return sharp(data, { raw: { ...info, channels: 3 } });
}

async function write(name: string, picture: ReturnType<Sharp>, quality: number) {
  const bytes = await picture.avif({ quality, effort: 6, chromaSubsampling: "4:4:4" }).toBuffer();
  writeFileSync(new URL(`public/sky/${name}.avif`, root), bytes);
  console.log(`public/sky/${name}.avif ${(bytes.length / 1024).toFixed(1)} kB`);
}

const save = (name: string, { width, height, data }: Sheet, quality = PAINTED) =>
  write(name, sharp(data, { raw: { width, height, channels: 3 } }), quality);

await save("detail", fine(DETAIL));
const feathers = cirrus(CIRRUS.width, CIRRUS.height, 41);
await save("cirrus", feathers, FEATHERS);
await save("cirrus-s", half(feathers), FEATHERS);
for (const [name, spec] of Object.entries(SPECS)) {
  const sheet = paint(spec);
  await save(name, sheet);
  await save(`${name}-s`, half(sheet));
}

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
  await write("clouds", await lifted(sharp(Buffer.from(picture, "base64"))), STILL);
  await browser.close();
} finally {
  server.kill();
}
