// The pictures of the first paint's folded sheet that the room unfolds (src/scene/room):
// one for each of its layers, by day and by night. Run `npm run build && npm run sheet`
// again after changing src/app/folded-paper.tsx or a colour it uses.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium, type Page } from "@playwright/test";

const root = new URL("../", import.meta.url);
const text = (path: string) => readFileSync(new URL(path, root), "utf8");

/** What the pictures were taken of: the drawing, and the colours it names. */
export function sheetSource(): string {
  const drawing = text("src/app/folded-paper.tsx");
  const tokens = text("src/app/tokens.css").split("\n");
  const named = [...new Set(drawing.match(/--color-[a-z-]+/g))].sort();
  const colours = named.map((name) => tokens.filter((line) => line.trim().startsWith(`${name}:`)).join("\n"));
  return createHash("sha256").update([drawing, ...colours].join("\n")).digest("hex");
}

/** The drawing's own box, and the margin round it that its shadows and lamplight reach into. */
const BOX = { width: 440, height: 560, margin: 60 };
const SCALE = 2;
const LAYERS = ["back", "inside", "cover", "flap"] as const;

/** One layer of the drawing alone on a clear ground; "flap" is the cover seen from behind. */
async function picture(page: Page, layer: (typeof LAYERS)[number]): Promise<Buffer> {
  await page.evaluate(
    ({ layer, box }) => {
      const svg = document.querySelector<SVGSVGElement>("svg.folded-paper")!;
      const width = box.width + 2 * box.margin;
      const height = box.height + 2 * box.margin;
      svg.setAttribute("viewBox", `${-box.margin} ${-box.margin} ${width} ${height}`);
      svg.style.cssText = `position:fixed;left:0;top:0;width:${width}px;height:${height}px;transform:none;visibility:visible`;
      document.querySelector("#sheet-back-of-cover")?.remove();
      for (const group of svg.querySelectorAll<SVGGElement>("g[data-layer]")) {
        group.style.display = group.dataset.layer === layer ? "" : "none";
      }
      // What is pasted inside the fold shows in the picture of its own leaf alone.
      for (const under of svg.querySelectorAll<SVGGElement>("g[data-under]")) {
        under.style.display = under.dataset.under === layer ? "inline" : "none";
      }
      if (layer !== "flap") return;
      // The back of the front leaf: the same outline in the card's other face.
      const face = svg.querySelector('g[data-layer="cover"] g[filter="url(#lift-high)"] path:nth-of-type(2)')!;
      const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
      group.id = "sheet-back-of-cover";
      for (const [fill, filter] of [
        ["var(--color-fold-back)", "url(#fibre)"],
        ["url(#sheen)", ""],
      ]) {
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", face.getAttribute("d")!);
        path.style.fill = fill;
        if (filter) path.setAttribute("filter", filter);
        group.append(path);
      }
      svg.insertBefore(group, svg.querySelector('g[data-under="flap"]'));
    },
    { layer, box: BOX },
  );
  const png = await page.screenshot({
    omitBackground: true,
    clip: { x: 0, y: 0, width: BOX.width + 2 * BOX.margin, height: BOX.height + 2 * BOX.margin },
  });
  // WebP, a tenth of the size, written by the browser that drew it.
  const webp = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext("2d")!.drawImage(image, 0, 0);
    return canvas.toDataURL("image/webp", 0.86).split(",")[1];
  }, png.toString("base64"));
  return Buffer.from(webp, "base64");
}

async function main() {
  const port = 3199;
  const server = spawn(process.execPath, [fileURLToPath(new URL("scripts/start.mjs", root))], {
    env: { ...process.env, PORT: String(port) },
    stdio: "ignore",
  });
  const address = `http://127.0.0.1:${port}/`;
  const browser = await chromium.launch();
  try {
    for (let tries = 0; ; tries++) {
      if (await fetch(address).then((response) => response.ok, () => false)) break;
      if (tries > 100) throw new Error("The built application did not start: run `npm run build` first.");
      await new Promise((done) => setTimeout(done, 100));
    }
    mkdirSync(new URL("public/room/", root), { recursive: true });
    for (const theme of ["light", "dark"] as const) {
      const context = await browser.newContext({
        viewport: { width: 700, height: 800 },
        deviceScaleFactor: SCALE,
        // The drawing as the server sends it: nothing of the room takes it over.
        javaScriptEnabled: true,
        reducedMotion: "reduce",
      });
      const page = await context.newPage();
      await page.route("**/_next/static/**/*.js", (route) => route.abort());
      await page.goto(address, { waitUntil: "networkidle" });
      await page.evaluate((chosen) => (document.documentElement.dataset.theme = chosen), theme);
      // Nothing behind the drawing, and nothing over it.
      await page.addStyleTag({
        content:
          "html,body,body *{background:none!important;box-shadow:none!important} body *{visibility:hidden} svg.folded-paper,svg.folded-paper *{visibility:visible} .night-only{display:none} :root[data-theme=dark] .night-only{display:inline} :root[data-theme=dark] .day-only{display:none}",
      });
      await page.waitForTimeout(200);
      for (const layer of LAYERS) {
        writeFileSync(new URL(`public/room/sheet-${layer}-${theme}.webp`, root), await picture(page, layer));
      }
      await context.close();
    }
    writeFileSync(new URL("public/room/sheet.json", root), `${JSON.stringify({ source: sheetSource() })}\n`);
  } finally {
    await browser.close();
    server.kill();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
