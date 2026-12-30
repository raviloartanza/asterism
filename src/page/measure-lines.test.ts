// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { newTextBox } from "@/book/new";
import { measureLines, textStyle } from "./measure-lines";

// next/font is a step of the build; here a family name is enough.
vi.mock("./typefaces", () => ({ fontOf: () => "44px serif" }));

describe("how the field and its copy set letters", () => {
  const box = newTextBox({ id: "a", x: 540, y: 720, width: 400, text: "one", lines: ["one"] });

  // As the page and a drawing set them: one by one, no letter leaning into the next.
  it("leans no letter into another once there is room between them", () => {
    expect(textStyle({ ...box, letterSpacing: 0.1 })).toMatchObject({ fontKerning: "none", fontVariantLigatures: "none", fontFeatureSettings: '"calt" 0' });
    expect(textStyle(box)).toMatchObject({ fontKerning: "normal", fontVariantLigatures: "normal", fontFeatureSettings: "normal" });
  });
});

describe("measuring where the lines break", () => {
  const box = newTextBox({ id: "a", x: 540, y: 720, width: 400, text: "one\ntwo", lines: ["one", "two"] });

  it("puts no node into the document and takes none out, once its copy is there", () => {
    expect(measureLines("one\ntwo", box)).toEqual(["one", "two"]);
    const watch = new MutationObserver(() => {});
    watch.observe(document.body, { subtree: true, childList: true });
    // A node that comes or goes restyles the whole document, at every step of a width drag.
    expect(measureLines("three\n\nfour", { ...box, width: 300 })).toEqual(["three", "", "four"]);
    expect(watch.takeRecords()).toEqual([]);
    watch.disconnect();
  });
});
