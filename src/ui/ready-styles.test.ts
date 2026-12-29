import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { READY_STYLES } from "@/book/styles";

describe("the picture of the ready styles' scraps (npm run scraps)", () => {
  // It is cut by rows: a style added or taken away without it would show another's scrap.
  it("has a scrap for every style, 148 by 84, three pixels to one", () => {
    const bytes = readFileSync(join(process.cwd(), "public/ready-styles.webp"));
    // A WebP with transparency opens with VP8X, which says the size less one, low byte first.
    expect(bytes.toString("latin1", 12, 16)).toBe("VP8X");
    expect([bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1]).toEqual([148 * 3, READY_STYLES.length * 84 * 3]);
    // Fetched only when the properties panel holds writing.
    expect(bytes.length).toBeLessThan(120_000);
  });
});
