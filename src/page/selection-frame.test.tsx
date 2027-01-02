// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SelectionFrame } from "./selection-frame";

const held = { onPointerDown: () => {}, onPointerMove: () => {}, onPointerUp: () => {}, onPointerCancel: () => {} };
const box = { x: 100, y: 100, width: 80, height: 60, tilt: 0 };
const marks = (container: HTMLElement) =>
  [...container.querySelectorAll("[data-corner] svg")].map((svg) => (svg.querySelector("circle") ? "bead" : "elbow"));

afterEach(cleanup);

describe("the handles at the corners", () => {
  it("are the engraved corners of a box", () => {
    const { container } = render(<SelectionFrame frame={box} touch={false} held={held} />);
    expect(marks(container)).toEqual(["elbow", "elbow", "elbow", "elbow"]);
  });

  it("are beads on the line round a shape, which has no corners", () => {
    const { container } = render(<SelectionFrame frame={{ ...box, line: { d: "M0 0L1 1Z", x: 1, y: 1 }, places: { nw: { x: -30, y: -20 } } }} touch={false} held={held} photo />);
    expect(marks(container)).toEqual(["bead", "bead", "bead", "bead"]);
  });

  it("are corners again where the shape is too small to hold them apart", () => {
    const { container } = render(<SelectionFrame frame={{ ...box, line: { d: "M0 0L1 1Z", x: 1, y: 1 } }} touch held={held} photo />);
    expect(marks(container)).toEqual(["elbow", "elbow", "elbow", "elbow"]);
  });
});
