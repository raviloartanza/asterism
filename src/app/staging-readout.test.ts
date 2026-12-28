// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { readout } from "./staging-readout";

const STAGING = "staging-asterism.piloo.site";
const lines = () => [...document.querySelectorAll(".staging-readout > *")].map((line) => line.textContent);

afterEach(() => {
  readout("sky", null, STAGING);
  readout("book", null, STAGING);
  document.body.innerHTML = "";
});

describe("the staging readout", () => {
  it("never shows in production, nor anywhere but at a staging address", () => {
    readout("sky", "60 fps · step 0", "asterism.piloo.site");
    readout("book", "60 fps · step 0 · webgpu", "localhost");
    expect(document.body.childElementCount).toBe(0);
  });

  it("holds the sky's line over the book's, whichever speaks first", () => {
    readout("book", "60 fps · step 0 · webgpu", STAGING);
    readout("sky", "59 fps · step 0", STAGING);
    expect(lines()).toEqual(["sky 59 fps · step 0", "book 60 fps · step 0 · webgpu"]);
    readout("sky", "still · step 1", STAGING);
    expect(lines()).toEqual(["sky still · step 1", "book 60 fps · step 0 · webgpu"]);
  });

  it("takes a part's line away with the part, and itself with the last", () => {
    readout("sky", "59 fps · step 0", STAGING);
    readout("book", "60 fps · step 0 · webgl2", STAGING);
    readout("book", null, STAGING);
    expect(lines()).toEqual(["sky 59 fps · step 0", ""]);
    readout("sky", null, STAGING);
    expect(document.querySelector(".staging-readout")).toBeNull();
  });

  it("takes no press and stands clear of the top row and of the dock", () => {
    readout("sky", "59 fps · step 0", STAGING);
    const plate = document.querySelector<HTMLElement>(".staging-readout")!;
    expect(plate.style.pointerEvents).toBe("none");
    expect(plate.style.bottom).toBe("");
    expect(plate.getAttribute("aria-hidden")).toBe("true");
  });
});
