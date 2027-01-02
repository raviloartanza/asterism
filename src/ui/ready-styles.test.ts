import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { READY_STYLES } from "@/book/styles";

describe("the picture of the ready styles' pieces (npm run ready-styles)", () => {
  // It is cut by rows: a style added or taken away without it would show another's piece.
  it("has a piece for every style, 144 by 88, three pixels to one", () => {
    const bytes = readFileSync(join(process.cwd(), "public/ready-styles.webp"));
    // A WebP without transparency is one VP8 frame, whose header says the size, low byte first.
    expect(bytes.toString("latin1", 12, 16)).toBe("VP8 ");
    expect([bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff]).toEqual([144 * 3, READY_STYLES.length * 88 * 3]);
    // Fetched only when a style is to be chosen.
    expect(bytes.length).toBeLessThan(120_000);
  });
});
