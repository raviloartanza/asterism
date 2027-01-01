/**
 * What a chosen, dropped, or pasted file is, read from its first bytes and never from its
 * name, and whether it may be read at all (docs/SECURITY.md, Input Validation, Photos). Its
 * size in pixels is read here too, so that a picture too large to decode is never decoded.
 */

export const LIMIT = { bytes: 40 * 1024 * 1024, pixels: 50_000_000 };
/** As far as a frame header is looked for at first: what comes before it is usually short. */
const FIRST = 256 * 1024;

export type Header = { type: "image/jpeg" | "image/png" | "image/webp"; width: number; height: number };
/** Why a file is not taken (DESIGN.md, Voice and Tone). */
export type Rejected = "unreadable" | "too-large";
export type Checked = { ok: true; value: Header } | { ok: false; failure: Rejected };

const at = (bytes: Uint8Array, start: number, text: string) =>
  [...text].every((letter, index) => bytes[start + index] === letter.charCodeAt(0));
const big = (bytes: Uint8Array, start: number, count: number) => {
  let value = 0;
  for (let index = 0; index < count; index++) value = value * 256 + bytes[start + index];
  return value;
};
const little = (bytes: Uint8Array, start: number, count: number) => {
  let value = 0;
  for (let index = count - 1; index >= 0; index--) value = value * 256 + bytes[start + index];
  return value;
};

/** The frame markers of a JPEG: C0 to CF, but for the tables and what was never used. */
const isFrame = (marker: number) => marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;

function jpeg(bytes: Uint8Array): Header | null {
  for (let start = 2; start + 9 <= bytes.length; ) {
    if (bytes[start] !== 0xff) return null;
    const marker = bytes[start + 1];
    // Fill bytes before a marker, and markers that stand alone.
    if (marker === 0xff) start += 1;
    else if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) start += 2;
    else if (isFrame(marker)) return sized("image/jpeg", big(bytes, start + 7, 2), big(bytes, start + 5, 2));
    else if (marker === 0xd9 || marker === 0xda) return null;
    else start += 2 + big(bytes, start + 2, 2);
  }
  return null;
}

function webp(bytes: Uint8Array): Header | null {
  if (bytes.length < 25) return null;
  if (at(bytes, 12, "VP8X")) return sized("image/webp", little(bytes, 24, 3) + 1, little(bytes, 27, 3) + 1);
  if (at(bytes, 12, "VP8L") && bytes[20] === 0x2f) {
    const both = little(bytes, 21, 4);
    return sized("image/webp", (both & 0x3fff) + 1, ((both >>> 14) & 0x3fff) + 1);
  }
  if (at(bytes, 12, "VP8 ") && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
    return sized("image/webp", little(bytes, 26, 2) & 0x3fff, little(bytes, 28, 2) & 0x3fff);
  }
  return null;
}

const sized = (type: Header["type"], width: number, height: number) => (width > 0 && height > 0 ? { type, width, height } : null);

export function headerOf(bytes: Uint8Array): Header | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return jpeg(bytes);
  if (bytes[0] === 0x89 && at(bytes, 1, "PNG\r\n\x1a\n")) {
    return bytes.length >= 24 && at(bytes, 12, "IHDR") ? sized("image/png", big(bytes, 16, 4), big(bytes, 20, 4)) : null;
  }
  return at(bytes, 0, "RIFF") && at(bytes, 8, "WEBP") ? webp(bytes) : null;
}

export async function checked(file: Blob): Promise<Checked> {
  if (file.size > LIMIT.bytes) return { ok: false, failure: "too-large" };
  const read = async (to: number) => headerOf(new Uint8Array(await file.slice(0, to).arrayBuffer()));
  const header = (await read(FIRST)) ?? (file.size > FIRST ? await read(file.size) : null);
  if (!header) return { ok: false, failure: "unreadable" };
  return header.width * header.height > LIMIT.pixels ? { ok: false, failure: "too-large" } : { ok: true, value: header };
}
