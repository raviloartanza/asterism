import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const source = join(import.meta.dirname, "..");
const styles = readdirSync(source, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".css"))
  .map((file) => join(source, file));

describe("the material of the controls (DESIGN.md, Interface Components: Material)", () => {
  it("is flat: no style sheet stretches a drawing round a piece as its border", () => {
    const framed = styles.flatMap((file) => (/border-image|var\(--cut-/.test(readFileSync(file, "utf8")) ? [relative(source, file)] : []));
    expect(framed).toEqual([]);
  });
});

describe("the gold tile (DESIGN.md, Interface Components: Gold in the interface)", () => {
  // The tile stands in the dock's body beside the pieces: a rule that puts the others away must
  // leave it, or the mode in use is dark writing on the dark dock.
  it("is left standing where a dock puts its other pieces away", () => {
    const kept = styles.flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(/\.dock-body[^{}]*> :not\(([^)]*)\)\s*\{\s*display: none;/g)].map((found) => found[1]!),
    );
    expect(kept).toHaveLength(2);
    expect(kept.filter((selectors) => !selectors.includes(".gold-tile"))).toEqual([]);
  });
});

describe("forced colours", () => {
  // The shared surfaces and buttons are drawn by their borders and grounds alone: under forced
  // colours the system's edge and ground are all that tells them.
  it("gives a surface and a button the edge and ground of the visitor's colours", () => {
    const css = readFileSync(join(source, "ui/material.css"), "utf8");
    const forced = css.slice(css.indexOf("@media (forced-colors: active)"));
    expect(forced).toMatch(/\.plate,\s*\.key\s*\{[^}]*border: 1px solid CanvasText;[^}]*background: Canvas;/);
    expect(forced).toMatch(/\[aria-pressed="true"\][^{]*\{\s*outline: 2px solid Highlight;/);
  });

  // A transparent border is drawn in forced colours: bars at both sides of a page's number.
  it("gives a page's number a border only where it stands on gold", () => {
    const rule = /\.thumbnail-number \{[^}]*\}/.exec(readFileSync(join(source, "app/panels.css"), "utf8"))![0];
    expect(rule).not.toContain("border");
  });
});
