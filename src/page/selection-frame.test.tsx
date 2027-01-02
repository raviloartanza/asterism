// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { paintFrame, SelectionFrame } from "./selection-frame";

const held = { onPointerDown: () => {}, onPointerMove: () => {}, onPointerUp: () => {}, onPointerCancel: () => {} };
const box = { x: 100, y: 100, width: 80, height: 60, tilt: 0 };
/** What each handle is drawn as: its shape, and whether that stands taller than wide. */
const marks = (container: HTMLElement) =>
  Object.fromEntries(
    [...container.querySelectorAll<HTMLElement>("[data-grip]")].map((grip) => {
      const shape = grip.querySelector("svg .grip-face")!;
      const [width, height] = ["width", "height"].map((side) => Number(shape.getAttribute(side)));
      return [grip.dataset.grip!, shape.tagName === "circle" ? "round" : height > width ? "bar" : "square"];
    }),
  );
const lines = (container: HTMLElement) =>
  [...container.querySelectorAll(".frame-line path")].map((path) => [path.getAttribute("d"), path.getAttribute("transform")]);
const shape = { d: "M0 0L1 1Z", x: 2, y: 3 };

afterEach(cleanup);

describe("the handles (DESIGN.md, Selection frame)", () => {
  it("are four rounded squares at the corners, a round one above, and on writing a short bar at each side", () => {
    const { container } = render(<SelectionFrame frame={box} touch={false} held={held} />);
    expect(marks(container)).toEqual({ nw: "square", ne: "square", se: "square", sw: "square", west: "bar", east: "bar", tilt: "round" });
  });

  it("are the same squares on the line round a sticker's shape", () => {
    const frame = { ...box, line: shape, places: { nw: { x: -30, y: -20 } } };
    const { container } = render(<SelectionFrame frame={frame} touch={false} held={held} photo />);
    expect(marks(container)).toEqual({ nw: "square", ne: "square", se: "square", sw: "square", tilt: "round" });
  });
});

describe("the line round what is selected", () => {
  it("goes round writing and photos as large as their frame, its dark edge under the gold", () => {
    const { container } = render(<SelectionFrame frame={box} touch={false} held={held} />);
    const square = ["M-.5-.5H.5V.5H-.5Z", "scale(80 60)"];
    expect(lines(container)).toEqual([square, square]);
  });

  it("goes round a sticker's own shape", () => {
    const { container } = render(<SelectionFrame frame={{ ...box, line: shape }} touch={false} held={held} photo />);
    expect(lines(container)).toEqual([["M0 0L1 1Z", "scale(2 3)"], ["M0 0L1 1Z", "scale(2 3)"]]);
  });

  it("is laid anew as the frame is painted", () => {
    const { container } = render(<SelectionFrame frame={box} touch={false} held={held} />);
    paintFrame(container.querySelector<HTMLElement>(".item-frame")!, { ...box, width: 120, height: 90 }, false);
    expect(lines(container).map(([, transform]) => transform)).toEqual(["scale(120 90)", "scale(120 90)"]);
  });
});
