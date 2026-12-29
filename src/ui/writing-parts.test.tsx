// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { newTextBox } from "@/book/new";
import { READY_STYLES } from "@/book/styles";
import type { Paper, TextBox } from "@/book/types";
import { TYPEFACES } from "@/book/typefaces";
import { ItemParts } from "./item-parts";
import type { ItemActions } from "./offers";

afterEach(cleanup);

function open(box: Partial<TextBox> = {}, paper: Paper = { kind: "plain", tone: "white" }) {
  const actions = {
    item: newTextBox({ id: "t", x: 540, y: 300, width: 400, text: "Sea", lines: ["Sea"], ...box }),
    paper,
    first: true,
    last: true,
    recent: [],
    look: vi.fn(),
    wear: vi.fn(async () => true),
    size: vi.fn(),
    bold: vi.fn(),
    italic: vi.fn(),
    step: vi.fn(),
    set: vi.fn(),
    order: vi.fn(),
    duplicate: vi.fn(),
    remove: vi.fn(),
  } satisfies ItemActions;
  render(<ItemParts kind="text" actions={actions} />);
  return actions;
}

const part = (name: string) => within(screen.getByRole("region", { name }));
const press = (name: string, within_ = screen as Pick<typeof screen, "getByRole">) =>
  act(async () => void fireEvent.click(within_.getByRole("button", { name })));

describe("the properties panel of writing (DESIGN.md, the table Selected)", () => {
  it("has its parts with the most used first", () => {
    open();
    expect(screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual([
      "Style",
      "Letters",
      "Colour",
      "Lines",
      "Place",
    ]);
  });

  it("puts on a ready style by one press, and marks the one that is worn", async () => {
    const gold = READY_STYLES[0];
    const actions = open({ ...gold.look });
    const style = part("Style");
    expect(style.getAllByRole("button")).toHaveLength(8);
    expect(style.getByRole("button", { name: "Gold title" }).getAttribute("aria-pressed")).toBe("true");
    await press("Chapter", style);
    expect(actions.wear).toHaveBeenCalledWith(READY_STYLES[1].look);
  });

  it("says so where a typeface cannot be fetched", async () => {
    const actions = open();
    actions.wear.mockResolvedValue(false);
    await press("Chapter", part("Style"));
    expect(screen.getByRole("alert").textContent).toMatch(/Couldn’t fetch IM Fell Double Pica/);
  });
});

describe("Letters", () => {
  it("opens the list of every typeface in its groups, and asks for the one chosen", async () => {
    const actions = open();
    const letters = part("Letters");
    expect(letters.queryByRole("button", { name: "Lora" })).toBeNull();
    await press("Typeface: Caveat", letters);
    for (const { name } of TYPEFACES) expect(letters.getByRole("button", { name })).toBeTruthy();
    expect(letters.getAllByRole("group").map((group) => group.getAttribute("aria-label"))).toEqual(
      expect.arrayContaining(["Handwriting", "Marker", "Old print", "Typewriter", "Plain and loud"]),
    );
    expect(letters.getByRole("button", { name: "Caveat" }).getAttribute("aria-pressed")).toBe("true");
    await press("Lora", letters);
    expect(actions.wear).toHaveBeenCalledWith({ typeface: "lora" });
  });

  it("offers weights only where the family has several, by their names", () => {
    const actions = open({ typeface: "caveat" });
    const weight = part("Letters").getByRole("slider", { name: "Weight" });
    expect(weight.getAttribute("aria-valuetext")).toBe("Regular");
    fireEvent.change(weight, { target: { value: "3" } });
    expect(actions.look).toHaveBeenCalledWith({ weight: 700 }, expect.anything());
    cleanup();
    open({ typeface: "rock-salt" });
    expect(part("Letters").queryByRole("slider", { name: "Weight" })).toBeNull();
  });

  it("sizes by a step and a figure, and underlines any typeface", async () => {
    const actions = open({ typeface: "rock-salt" });
    const letters = part("Letters");
    await press("Larger", letters);
    expect(actions.size).toHaveBeenCalledWith(8, expect.anything());
    expect(letters.getByRole("textbox", { name: "Size" })).toBeTruthy();
    expect(letters.queryByRole("button", { name: "Bold" })).toBeNull();
    expect(letters.queryByRole("button", { name: "Italic" })).toBeNull();
    await press("Underline", letters);
    expect(actions.look).toHaveBeenCalledWith({ underline: true });
    // Place keeps what it has for every item, and writing's size stands in one place only.
    expect(part("Place").queryByRole("textbox", { name: "Size" })).toBeNull();
    expect(part("Place").getByRole("textbox", { name: "Tilt" })).toBeTruthy();
  });
});

describe("Colour (DESIGN.md, Color)", () => {
  it("has the paper's own, black, white, every map colour with its tones, and the finishes", async () => {
    const actions = open();
    const colour = part("Colour");
    for (const name of ["The paper’s own ink", "Black", "White", "Rubric red", "Deep rubric red", "Light midnight blue"]) {
      expect(colour.getByRole("button", { name })).toBeTruthy();
    }
    expect(colour.getByRole("button", { name: "The paper’s own ink" }).getAttribute("aria-pressed")).toBe("true");
    await press("Deep ochre", colour);
    expect(actions.look).toHaveBeenLastCalledWith({ colour: "ochre-deep", finish: "ink" });
    await press("Gold foil", colour);
    expect(actions.look).toHaveBeenLastCalledWith({ finish: "gold" });
  });

  it("takes the keyboard into the picker where it was opened by a key", async () => {
    open();
    const colour = part("Colour");
    const any = () => colour.getByRole("button", { name: "Any colour" });
    fireEvent.click(any(), { detail: 1 });
    expect(document.activeElement).not.toBe(colour.getByRole("slider", { name: "Hue" }));
    fireEvent.click(any());
    fireEvent.click(any());
    expect(document.activeElement).toBe(colour.getByRole("slider", { name: "Hue" }));
  });

  it("finds any colour by its hue, its depth, or its code", async () => {
    const actions = open({ colour: "#aa3311" });
    const colour = part("Colour");
    await press("Any colour", colour);
    const code = colour.getByRole("textbox", { name: "Colour code" }) as HTMLInputElement;
    expect(code.value).toBe("#aa3311");
    fireEvent.change(code, { target: { value: "0af" } });
    fireEvent.keyDown(code, { key: "Enter" });
    expect(actions.look).toHaveBeenLastCalledWith({ colour: "#00aaff", finish: "ink" }, expect.anything());
    fireEvent.change(colour.getByRole("slider", { name: "Hue" }), { target: { value: "120" } });
    expect(actions.look).toHaveBeenLastCalledWith({ colour: expect.stringMatching(/^#[0-9a-f]{6}$/), finish: "ink" }, expect.anything());
    fireEvent.change(code, { target: { value: "zz" } });
    fireEvent.keyDown(code, { key: "Enter" });
    expect(code.getAttribute("aria-invalid")).toBe("true");
  });
});

describe("Lines", () => {
  it("aligns, and sets the spacings by sliders that show their value and go back", async () => {
    const actions = open({ letterSpacing: 0.1, lineSpacing: 2 });
    const lines = part("Lines");
    await press("Align centre", lines);
    expect(actions.look).toHaveBeenLastCalledWith({ align: "centre" });
    const letters = lines.getByRole("slider", { name: "Letter spacing" });
    const rows = lines.getByRole("slider", { name: "Line spacing" });
    expect([letters.getAttribute("aria-valuetext"), rows.getAttribute("aria-valuetext")]).toEqual(["+10%", "2.00"]);
    fireEvent.doubleClick(letters);
    expect(actions.look).toHaveBeenLastCalledWith({ letterSpacing: 0 }, expect.anything());
    fireEvent.keyDown(rows, { key: "Backspace" });
    expect(actions.look).toHaveBeenLastCalledWith({ lineSpacing: 1.25 }, expect.anything());
    expect(lines.queryByText(/pace/)).toBeNull();
  });

  it("says that lined and squared paper keep their own pace", () => {
    for (const kind of ["lined", "squared"] as const) {
      open({}, { kind, tone: "white" });
      expect(part("Lines").getByText("Lines here keep the paper’s pace.")).toBeTruthy();
      cleanup();
    }
  });
});
