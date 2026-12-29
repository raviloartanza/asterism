import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const source = join(import.meta.dirname, "..");
const styles = readdirSync(source, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".css"))
  .map((file) => join(source, file));

describe("a plate taken away (material.css)", () => {
  // The build's minifier writes `border-image: none` as `border-image:`, which the browser
  // drops: the frame stays on. The longhand comes through it.
  it("is taken by its source alone, in every style sheet", () => {
    const shorthand = styles.flatMap((file) =>
      /border-image:\s*none/.test(readFileSync(file, "utf8")) ? [relative(source, file)] : [],
    );
    expect(shorthand).toEqual([]);
  });
});
