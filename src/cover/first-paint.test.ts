// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { constellationOf, COVER_STARS, NO_FIGURE, step } from "@/book/constellation";
import { encodeFigure, paintGold, startFigure } from "./first-paint";

const figure = constellationOf([0, 5, 8].reduce(step, NO_FIGURE));

/** A cover as the server sends it, as far as the gold needs it. */
function cover() {
  const host = document.createElement("div");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const star of COVER_STARS) {
    const mark = document.createElementNS("http://www.w3.org/2000/svg", "g");
    mark.setAttribute("data-at", `${star.x},${star.y}`);
    mark.setAttribute("data-m", String(star.magnitude));
    svg.append(mark);
  }
  const gold = document.createElementNS("http://www.w3.org/2000/svg", "g");
  gold.setAttribute("data-gold", "");
  svg.append(gold);
  host.append(svg);
  document.body.replaceChildren(host);
  return { host, gold };
}

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.figure;
});

describe("the gold of a figure", () => {
  it("is built of one line for each line, and a star for each star", () => {
    const { host, gold } = cover();
    expect(paintGold(host, encodeFigure(figure))).toBe(true);
    expect(gold.querySelectorAll(".foil-line")).toHaveLength(2);
    expect(gold.querySelector(".foil-line")!.getAttribute("d")).toBe(
      `M${figure.stars[0].x} ${figure.stars[0].y}L${figure.stars[1].x} ${figure.stars[1].y}`,
    );
    const stars = [...gold.querySelectorAll(".gold-star")];
    expect(stars.map((star) => star.getAttribute("transform"))).toEqual(
      figure.stars.map(({ x, y }) => `translate(${x} ${y})`),
    );
    // Each star is drawn as the cover's own at that place is.
    expect(stars.map((star) => star.querySelector(".foil-star")!.getAttribute("href"))).toEqual([
      `#as-cut-${COVER_STARS[0].magnitude}`,
      `#as-cut-${COVER_STARS[5].magnitude}`,
      `#as-cut-${COVER_STARS[8].magnitude}`,
    ]);
  });

  it("takes the middle shape for a star the cover does not have", () => {
    const { host, gold } = cover();
    paintGold(host, "[[10,10,500,500,900,100],[0,1,1,2]]");
    expect(gold.querySelector(".foil-star")!.getAttribute("href")).toBe("#as-cut-2");
  });

  it("is taken away again, and replaced rather than added to", () => {
    const { host, gold } = cover();
    paintGold(host, encodeFigure(figure));
    paintGold(host, encodeFigure(figure));
    expect(gold.querySelectorAll(".gold-star")).toHaveLength(3);
    expect(paintGold(host, null)).toBe(false);
    expect(gold.childElementCount).toBe(0);
  });

  it.each([
    "",
    "null",
    "<img src=x onerror=alert(1)>",
    "{\"stars\":[]}",
    "[]",
    "[[1,2,3,4,5,6]]",
    "[[1,2,3,4,5,6],[0,1],[]]",
    // Two stars, and an odd number.
    "[[1,2,3,4],[0,1]]",
    "[[1,2,3,4,5,6,7],[0,1]]",
    `[[${Array(26).fill(5).join()}],[0,1]]`,
    "[[1,2,3,4,5,1001],[0,1]]",
    "[[1,2,3,4,5,-1],[0,1]]",
    "[[1,2,3,4,5,\"6\"],[0,1]]",
    "[[1,2,3,4,5,null],[0,1]]",
    "[[1,2,3,4,5,[6]],[0,1]]",
    "[[1,2,3,4,5,1e999],[0,1]]",
    "[[1,2,3,4,5,6],[]]",
    "[[1,2,3,4,5,6],[0]]",
    "[[1,2,3,4,5,6],[0,3]]",
    "[[1,2,3,4,5,6],[0,0]]",
    "[[1,2,3,4,5,6],[0,0.5]]",
    "[[1,2,3,4,5,6],[0,\"1\"]]",
    `[[1,2,3,4,5,6],[${Array(200).fill(1).join()}]]`,
    "[".repeat(100_000),
  ])("paints nothing of %s", (stored) => {
    const { host, gold } = cover();
    paintGold(host, encodeFigure(figure));
    expect(paintGold(host, stored.slice())).toBe(false);
    expect(gold.childElementCount).toBe(0);
  });
});

describe("the script of the first paint", () => {
  it("paints the figure that is kept, and says so on the document", () => {
    const { host, gold } = cover();
    localStorage.setItem("asterism.figure", encodeFigure(figure));
    startFigure(host, "asterism.figure", paintGold);
    expect(document.documentElement.dataset.figure).toBe("gold");
    expect(gold.querySelectorAll(".gold-star")).toHaveLength(3);
  });

  it("asks for the title's face at once where the figure is kept, as its book may be named", () => {
    const { host } = cover();
    host.style.setProperty("--font-title", "'Fell'");
    const load = vi.fn(() => Promise.resolve([]));
    Object.defineProperty(document, "fonts", { configurable: true, value: { load } });
    startFigure(host, "asterism.figure", paintGold);
    expect(load).not.toHaveBeenCalled();
    localStorage.setItem("asterism.figure", encodeFigure(figure));
    startFigure(host, "asterism.figure", paintGold);
    expect(load).toHaveBeenCalledWith("1em 'Fell'");
    delete (document as { fonts?: unknown }).fonts;
  });

  it("leaves the unlit stars where nothing, or nothing fit, is kept", () => {
    const { host } = cover();
    startFigure(host, "asterism.figure", paintGold);
    localStorage.setItem("asterism.figure", "[[1,2],[3]]");
    startFigure(host, "asterism.figure", paintGold);
    expect(document.documentElement.dataset.figure).toBeUndefined();
  });

  it("does nothing where the browser refuses storage", () => {
    const { host } = cover();
    const storage = Object.getOwnPropertyDescriptor(globalThis, "localStorage")!;
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("no", "SecurityError");
      },
    });
    expect(() => startFigure(host, "asterism.figure", paintGold)).not.toThrow();
    Object.defineProperty(globalThis, "localStorage", storage);
  });
});
