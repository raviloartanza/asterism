// What scripts/derive-icons.mts wrote into public/ meets the workspace STACK.md (Icons).
import { existsSync, readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url));

/** Enough of the PNG format for the screenshots the script writes: 8 bits, RGB or RGBA. */
function png(data: Buffer) {
  const width = data.readUInt32BE(16);
  const height = data.readUInt32BE(20);
  const colourType = data[25];
  const channels = colourType === 6 ? 4 : 3;
  const parts: Buffer[] = [];
  for (let at = 8; at < data.length; at += 12 + data.readUInt32BE(at)) {
    if (data.toString("latin1", at + 4, at + 8) === "IDAT") {
      parts.push(data.subarray(at + 8, at + 8 + data.readUInt32BE(at)));
    }
  }
  const raw = inflateSync(Buffer.concat(parts));
  const stride = width * channels;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? pixels[y * stride + x - channels] : 0;
      const up = y > 0 ? pixels[(y - 1) * stride + x] : 0;
      const corner = x >= channels && y > 0 ? pixels[(y - 1) * stride + x - channels] : 0;
      const p = left + up - corner;
      const [pa, pb, pc] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
      const predicted = [
        0,
        left,
        up,
        (left + up) >> 1,
        pa <= pb && pa <= pc ? left : pb <= pc ? up : corner,
      ][filter];
      pixels[y * stride + x] = (raw[y * (stride + 1) + 1 + x] + predicted) & 255;
    }
  }
  const at = (x: number, y: number) => [...pixels.subarray(y * stride + x * channels, y * stride + x * channels + 3)];
  return { width, height, colourType, at };
}

/** How far from the centre, in parts of the width, anything but the background reaches. */
function reach(image: ReturnType<typeof png>) {
  const background = image.at(0, 0).join();
  let furthest = 0;
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      if (image.at(x, y).join() === background) continue;
      furthest = Math.max(furthest, Math.hypot(x + 0.5 - image.width / 2, y + 0.5 - image.height / 2));
    }
  }
  return furthest / image.width;
}

/** The colours the browser's bar takes, by day and by night. */
const bar = () => JSON.parse(read("src/app/theme-color.json").toString()) as { light: string; dark: string };
const midnight = () => bar().dark;

const hexAt = (image: ReturnType<typeof png>) => `#${image.at(0, 0).map((part) => part.toString(16).padStart(2, "0")).join("")}`;

describe("the browser's bar", () => {
  it("takes the noon sky's blue by day and midnight by night", () => {
    expect(bar()).toEqual({ light: "#53a9ed", dark: "#031c30" });
  });
});

describe("the derived icons", () => {
  it.each(["public/apple-touch-icon.png", "public/icons/icon-512.png", "public/icons/maskable-512.png", "public/og.png"])(
    "%s lies on midnight",
    (path) => {
      expect(hexAt(png(read(path)))).toBe(midnight());
    },
  );

  it("favicon.ico holds 16, 32, and 48 px", () => {
    const ico = read("public/favicon.ico");
    expect(ico.readUInt16LE(2)).toBe(1);
    const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, index) => {
      const entry = 6 + index * 16;
      const image = ico.subarray(ico.readUInt32LE(entry + 12));
      expect(image.readUInt32BE(16)).toBe(ico[entry]);
      return ico[entry];
    });
    expect(sizes).toEqual([16, 32, 48]);
  });

  it("the favicon SVG is a rounded square with corners of 20% of its width", () => {
    const svg = read("public/icon.svg").toString();
    expect(svg).toContain('viewBox="0 0 64 64"');
    expect(svg).toContain('<rect width="64" height="64" rx="12.8"');
    // The logo's own shape and colour, not a copy of it drawn by hand: the white one, on midnight.
    const [path] = read("public/logo/asterism_white.svg").toString().match(/<path [^>]+>/)!;
    expect(svg).toContain(path);
    expect(svg).toContain(`fill="${midnight()}"/>`);
  });

  it.each([
    ["public/apple-touch-icon.png", 180, 180],
    ["public/icons/icon-192.png", 192, 192],
    ["public/icons/icon-512.png", 512, 512],
    ["public/icons/maskable-512.png", 512, 512],
    ["public/og.png", 1200, 630],
  ])("%s is %i by %i and has no transparency", (path, width, height) => {
    const image = png(read(path));
    expect([image.width, image.height]).toEqual([width, height]);
    expect(image.colourType).toBe(2);
  });

  it("the maskable icon keeps the logo inside the centred circle of radius 40%", () => {
    const radius = reach(png(read("public/icons/maskable-512.png")));
    expect(radius).toBeGreaterThan(0.3);
    expect(radius).toBeLessThanOrEqual(0.4);
  });
});

describe("the web app manifest", () => {
  const manifest = () => JSON.parse(read("public/manifest.webmanifest").toString());

  it("names the application and starts it at the root, in its own window", () => {
    expect(manifest()).toMatchObject({ name: "Asterism", start_url: "/", display: "standalone" });
  });

  it("lists icons that exist, in the sizes it says, one of them maskable", () => {
    const { icons } = manifest();
    expect(icons.map((icon: { sizes: string }) => icon.sizes)).toEqual(["192x192", "512x512", "512x512"]);
    expect(icons.map((icon: { purpose: string }) => icon.purpose)).toEqual(["any", "any", "maskable"]);
    for (const icon of icons) {
      expect(existsSync(new URL(`../public${icon.src}`, import.meta.url))).toBe(true);
      expect(png(read(`public${icon.src}`)).width).toBe(Number(icon.sizes.split("x")[0]));
    }
  });

  it("uses the colours the page's bar uses, as hex: the night's, which the page starts in", () => {
    const colours = bar();
    expect(manifest().theme_color).toBe(colours.dark);
    expect(manifest().background_color).toBe(colours.dark);
    for (const colour of Object.values(colours)) expect(colour).toMatch(/^#[0-9a-f]{6}$/);
  });
});
