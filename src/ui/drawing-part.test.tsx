// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { drawingOf } from "@/book/drawing";
import type { Stroke } from "@/book/types";
import { ItemBar } from "./item-bar";
import { ItemParts } from "./item-parts";
import type { DrawingActions } from "./offers";

// next/font is a step of the build; here a family name is enough.
vi.mock("@/page/typefaces", () => ({ fontOf: () => "16px serif", loadTypeface: async () => true }));

const pen: Stroke = { tool: "pen", width: 8, colour: "paper-ink", finish: "ink", points: [1000, 1000, 50, 3000, 1000, 50] };
const marker: Stroke = { tool: "marker", width: 40, colour: "ochre", points: [1000, 2000, 3000, 2000] };
const gold: Stroke = { tool: "gold", width: 12, finish: "gold", points: [1000, 3000, 50, 3000, 3000, 50] };

const actions = (strokes: Stroke[]) =>
  ({
    item: drawingOf("d", strokes),
    first: true,
    last: true,
    paper: { kind: "plain", tone: "white" },
    ...Object.fromEntries(
      ["colour", "finish", "weigh", "drawOn", "describe", "size", "step", "set", "order", "duplicate", "remove"].map((name) => [name, vi.fn()]),
    ),
  }) as unknown as DrawingActions & Record<string, ReturnType<typeof vi.fn>>;

afterEach(cleanup);

describe("the panel of a drawing", () => {
  const panel = (made: DrawingActions) => render(<ItemParts kind="drawing" actions={made} />);

  it("sets its lines: colour, width, finish, and takes up drawing in it again", () => {
    const made = actions([pen, marker]);
    panel(made);
    expect(screen.getByRole("heading", { name: "Line" })).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Black" }));
    expect(made.colour).toHaveBeenCalledWith("black");
    fireEvent.click(screen.getByRole("button", { name: "Gold foil" }));
    expect(made.finish).toHaveBeenCalledWith("gold");
    fireEvent.pointerDown(screen.getByRole("button", { name: "Thicker lines" }), { button: 0 });
    fireEvent.pointerUp(screen.getByRole("button", { name: "Thicker lines" }));
    expect(vi.mocked(made.weigh).mock.calls[0][0]).toBeGreaterThan(1);
    fireEvent.click(screen.getByRole("button", { name: "Draw on" }));
    expect(made.drawOn).toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "Place" })).toBeDefined();
  });

  it("is described for someone who cannot see it", () => {
    const made = actions([pen]);
    panel(made);
    fireEvent.change(screen.getByRole("textbox", { name: "Description" }), { target: { value: "A flower" } });
    expect(vi.mocked(made.describe).mock.calls[0][0]).toBe("A flower");
    expect(screen.getByText("What does it show? For someone who can't see it.")).toBeDefined();
  });

  it("offers no finish without a pen line, and no colour for foil alone", () => {
    panel(actions([marker]));
    expect(screen.queryByRole("group", { name: "Finish" })).toBeNull();
    expect(screen.getByRole("group", { name: "Ink" })).toBeDefined();
    cleanup();
    panel(actions([gold]));
    expect(screen.queryByRole("group", { name: "Ink" })).toBeNull();
  });
});

describe("the item bar of a drawing", () => {
  const bar = (made: DrawingActions) => render(<ItemBar actions={made} detailed={false} onDetails={() => {}} stand={null} />);
  const names = () => within(screen.getByRole("toolbar", { name: "Drawing" })).getAllByRole("button").map((button) => button.getAttribute("aria-label"));

  it("holds colour, width, copy, remove, and Details", () => {
    bar(actions([pen]));
    expect(names()).toEqual(["Colour: The paper’s own ink", "Thinner lines", "Thicker lines", "Duplicate", "Remove", "Details"]);
  });

  it("holds no colour for foil alone", () => {
    bar(actions([gold]));
    expect(names()).toEqual(["Thinner lines", "Thicker lines", "Duplicate", "Remove", "Details"]);
  });

  it("is named by what the drawing shows", () => {
    const made = actions([pen]);
    made.item.description = "A map";
    bar(made);
    expect(screen.getByRole("toolbar", { name: "Drawing: A map" })).toBeDefined();
  });
});
