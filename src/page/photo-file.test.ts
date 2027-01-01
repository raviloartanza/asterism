import { describe, expect, it } from "vitest";
import { checked, headerOf, LIMIT } from "./photo-file";

const ascii = (text: string) => [...text].map((letter) => letter.charCodeAt(0));
const two = (value: number) => [(value >> 8) & 255, value & 255];
const four = (value: number) => [...two(value >>> 16), ...two(value & 65535)];
const little = (value: number, bytes: number) => Array.from({ length: bytes }, (_, at) => (value >>> (8 * at)) & 255);

const png = (width: number, height: number) => [0x89, ...ascii("PNG\r\n\x1a\n"), ...four(13), ...ascii("IHDR"), ...four(width), ...four(height), 8, 6, 0, 0, 0];

/** A JPEG as far as its frame header: a note before it, and fill bytes between. */
const jpeg = (width: number, height: number, note = 20, frame = 0xc0) => [
  0xff, 0xd8, 0xff, 0xe1, ...two(note + 2), ...Array(note).fill(0),
  0xff, 0xc4, ...two(4), 1, 2,
  0xff, 0xff, frame, ...two(17), 8, ...two(height), ...two(width), 3,
];

const webp = (chunk: string, body: number[]) => [...ascii("RIFF"), ...little(100, 4), ...ascii("WEBP"), ...ascii(chunk), ...little(body.length, 4), ...body];
const lossy = (width: number, height: number) => webp("VP8 ", [0x30, 1, 0, 0x9d, 0x01, 0x2a, ...little(width, 2), ...little(height, 2), 0, 0]);
const lossless = (width: number, height: number) => webp("VP8L", [0x2f, ...little((width - 1) | ((height - 1) << 14), 4), 0]);
const extended = (width: number, height: number) => webp("VP8X", [0x10, 0, 0, 0, ...little(width - 1, 3), ...little(height - 1, 3)]);

const bytes = (list: number[]) => new Uint8Array(list);
const file = (list: number[], name = "picture.jpg", type = "image/jpeg") => new File([bytes(list)], name, { type });

describe("what a chosen file is, read from its content and not its name (docs/SECURITY.md, Photos)", () => {
  it.each<[string, number[], string]>([
    ["a JPEG", jpeg(4032, 3024), "image/jpeg"],
    ["a progressive JPEG", jpeg(4032, 3024, 60_000, 0xc2), "image/jpeg"],
    ["a PNG", png(4032, 3024), "image/png"],
    ["a lossy WebP", lossy(4032, 3024), "image/webp"],
    ["a lossless WebP", lossless(4032, 3024), "image/webp"],
    ["an extended WebP", extended(4032, 3024), "image/webp"],
  ])("knows %s and how large it is", (_name, content, type) => {
    expect(headerOf(bytes(content))).toEqual({ type, width: 4032, height: 3024 });
  });

  it.each<[string, number[]]>([
    ["an SVG, which can carry a script", ascii('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>')],
    ["a GIF", ascii("GIF89a..........")],
    ["an HEIC", [0, 0, 0, 24, ...ascii("ftypheic"), 0, 0, 0, 0]],
    ["a cut-off PNG", png(100, 100).slice(0, 18)],
    ["a JPEG with no frame", [0xff, 0xd8, 0xff, 0xd9]],
    ["a picture of no width", png(0, 100)],
    ["nothing", []],
  ])("does not take %s", (_name, content) => {
    expect(headerOf(bytes(content))).toBeNull();
  });

  it("takes a file by its content", async () => {
    const read = await checked(file(png(800, 600), "anything.txt", "text/plain"));
    expect(read).toEqual({ ok: true, value: { type: "image/png", width: 800, height: 600 } });
    expect(await checked(file(ascii("<svg/>"), "photo.jpg"))).toEqual({ ok: false, failure: "unreadable" });
  });

  it("looks further for a frame that comes late", async () => {
    const content = jpeg(640, 480, 60_000);
    const late = [0xff, 0xd8, ...Array.from({ length: 20 }, () => [0xff, 0xe2, ...two(60_002), ...Array(60_000).fill(0)]).flat(), ...content.slice(2)];
    expect(await checked(file(late))).toEqual({ ok: true, value: { type: "image/jpeg", width: 640, height: 480 } });
  });

  it("refuses more than 40 MB, and more than 50 megapixels, before any of it is decoded", async () => {
    const heavy = file(png(10, 10));
    Object.defineProperty(heavy, "size", { value: LIMIT.bytes + 1 });
    expect(await checked(heavy)).toEqual({ ok: false, failure: "too-large" });
    expect(await checked(file(png(10_000, 5_001)))).toEqual({ ok: false, failure: "too-large" });
    expect((await checked(file(png(10_000, 5_000)))).ok).toBe(true);
  });
});
