import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TYPEFACES } from "@/book/typefaces";

describe("the picture of the typefaces' names (npm run type-names)", () => {
  // It is cut by rows: a typeface added or taken away without it would show another's name.
  it("has a row for every typeface, three pixels to one", () => {
    const bytes = readFileSync(join(process.cwd(), "public/type-names.webp"));
    // A WebP with transparency opens with VP8X, which says the size less one, low byte first.
    expect(bytes.toString("latin1", 12, 16)).toBe("VP8X");
    expect([bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1]).toEqual([240 * 3, TYPEFACES.length * 40 * 3]);
    // Fetched only when the list is shown, and small enough then.
    expect(bytes.length).toBeLessThan(80_000);
  });
});
