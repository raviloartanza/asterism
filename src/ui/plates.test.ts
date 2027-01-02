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

describe("forced colours (material.css, panels.css)", () => {
  const read = (file: string) => readFileSync(join(source, file), "utf8");

  // The shared surfaces and buttons are drawn by their borders and grounds alone (DESIGN.md,
  // Material): under forced colours the system's edge and ground are all that tells them.
  it("gives a surface and a button the edge and ground of the visitor's colours", () => {
    const css = read("ui/material.css");
    const forced = css.slice(css.indexOf("@media (forced-colors: active)"));
    expect(forced).toMatch(/\.plate,\s*\.key\s*\{[^}]*border: 1px solid CanvasText;[^}]*background: Canvas;/);
    expect(forced).toMatch(/\[aria-pressed="true"\][^{]*\{\s*outline: 2px solid Highlight;/);
  });

  it("draws no surface, button, or piece with a picture", () => {
    expect(read("ui/material.css")).not.toContain("border-image");
  });

  // A transparent border is drawn in forced colours: bars at both sides of a page's number.
  it("gives a page's number a border only where it stands on gold", () => {
    const rule = /\.thumbnail-number \{[^}]*\}/.exec(read("app/panels.css"))![0];
    expect(rule).not.toContain("border");
  });
});
