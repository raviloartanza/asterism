// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { newTextBox } from "@/book/new";
import type { TextBox } from "@/book/types";
import { besideFor, placeFor } from "./bar-plate";
import { ItemBar } from "./item-bar";
import type { ItemActions } from "./offers";
import { PlateContent } from "./plate-content";

vi.mock("@/page/typefaces", () => ({ fontOf: () => "18px serif" }));
afterEach(cleanup);

function open(box: Partial<TextBox> = {}, recent: TextBox["typeface"][] = [], held = false) {
  const actions = {
    item: newTextBox({ id: "t", x: 540, y: 300, width: 400, text: "Sea", lines: ["Sea"], ...box }),
    paper: { kind: "plain", tone: "white" },
    first: true,
    last: true,
    recent,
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
  const asked = vi.fn();
  /** Brings what the plate holds, where it was held back. */
  let arrive = () => {};
  function Bar() {
    const [Content, setContent] = useState<typeof PlateContent>();
    arrive = () => setContent(() => PlateContent);
    return (
      <ItemBar
        actions={actions}
        detailed={false}
        onDetails={() => {}}
        stand={null}
        Content={Content}
        onPlate={() => {
          asked();
          if (!held) arrive();
        }}
      />
    );
  }
  render(<Bar />);
  return { actions, asked, arrive: () => act(async () => arrive()) };
}

const bar = () => within(screen.getByRole("toolbar"));
const press = (element: Element) => act(async () => void fireEvent.click(element));

describe("the item bar's typeface and colour (DESIGN.md, The three places)", () => {
  it("has its pieces in the order of the offer", () => {
    open();
    expect(bar().getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual([
      "Typeface: Caveat",
      "Smaller",
      "Larger",
      "Colour: The paper’s own ink",
      "Bold",
      "Remove",
      "Details",
    ]);
  });

  it("opens a small plate at the bar for the typeface, and never the panel", async () => {
    const { actions, asked } = open();
    const piece = bar().getByRole("button", { name: "Typeface: Caveat" });
    expect(screen.queryByRole("dialog")).toBeNull();
    await press(piece);
    expect(asked).toHaveBeenCalled();
    expect(piece.getAttribute("aria-expanded")).toBe("true");
    const plate = within(screen.getByRole("dialog", { name: "Typeface" }));
    await press(plate.getByRole("button", { name: "Lora" }));
    expect(actions.wear).toHaveBeenCalledWith({ typeface: "lora" });
    // A second press puts it away.
    await press(piece);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens one for the colour with the inks and the finishes, put away by Escape", async () => {
    const { actions } = open({ finish: "gold" });
    const piece = bar().getByRole("button", { name: "Colour: Gold foil" });
    await press(piece);
    const plate = screen.getByRole("dialog", { name: "Colour" });
    await press(within(plate).getByRole("button", { name: "Dusk blue" }));
    expect(actions.look).toHaveBeenCalledWith({ colour: "dusk", finish: "ink" });
    await press(within(plate).getByRole("button", { name: "Silver foil" }));
    expect(actions.look).toHaveBeenLastCalledWith({ finish: "silver" });
    fireEvent.keyDown(within(plate).getByRole("button", { name: "Silver foil" }), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(piece);
  });

  it("offers the typefaces last used on top", async () => {
    open({}, ["lora", "caveat"]);
    await press(bar().getByRole("button", { name: "Typeface: Caveat" }));
    const last = within(screen.getByRole("group", { name: "Last used" }));
    expect(last.getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(["Lora", "Caveat"]);
  });

  it("stands at once, empty and said to be busy, while what it holds is on its way", async () => {
    const { arrive } = open({}, [], true);
    await press(bar().getByRole("button", { name: "Typeface: Caveat" }));
    const plate = screen.getByRole("dialog", { name: "Typeface" });
    expect(plate.getAttribute("aria-busy")).toBe("true");
    expect(plate.hasAttribute("data-waiting")).toBe(true);
    expect(within(plate).queryByRole("button")).toBeNull();
    await arrive();
    expect(plate.hasAttribute("aria-busy")).toBe(false);
    expect(within(plate).getByRole("button", { name: "Lora" })).toBeDefined();
  });

  it("takes the keyboard to the choice in use when what it holds arrives", async () => {
    const { arrive } = open({}, [], true);
    const piece = bar().getByRole("button", { name: "Typeface: Caveat" });
    // Asked for by keyboard: a click without a pointer.
    await act(async () => void fireEvent.click(piece, { detail: 0 }));
    await arrive();
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Caveat");
  });

  it("is put away by a press elsewhere", async () => {
    open();
    await press(bar().getByRole("button", { name: "Typeface: Caveat" }));
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("is seen leaving, and is nothing to anyone while it does", async () => {
    open();
    // What plates of the tests before left behind is gone.
    document.querySelectorAll("[data-ghost]").forEach((ghost) => ghost.remove());
    await press(bar().getByRole("button", { name: "Typeface: Caveat" }));
    fireEvent.pointerDown(document.body);
    await act(async () => {});
    const ghost = document.querySelector<HTMLElement>(".bar-plate[data-ghost]")!;
    expect(ghost.getAttribute("aria-hidden")).toBe("true");
    expect(ghost.inert).toBe(true);
    expect(screen.queryByRole("dialog", { hidden: true })).toBeNull();
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
    expect(ghost.isConnected).toBe(false);
  });
});

describe("where the plate stands", () => {
  it("is over the bar where there is room, and else clear of the item beyond the bar", () => {
    // A phone: the bar above the dock, the item up on the page.
    expect(placeFor({ bar: { top: 560, bottom: 612 }, item: { top: 200, bottom: 260 }, height: 844, wanted: 240 })).toEqual({
      above: true,
      edge: 552,
      room: 284,
    });
    // A laptop: the bar over an item near the top of the window: the plate goes under the item.
    expect(placeFor({ bar: { top: 90, bottom: 142 }, item: { top: 154, bottom: 190 }, height: 900, wanted: 240 })).toEqual({
      above: false,
      edge: 198,
      room: 694,
    });
  });

  it("takes the roomier side where neither is clear of the item", () => {
    expect(placeFor({ bar: { top: 300, bottom: 352 }, item: { top: 40, bottom: 290 }, height: 420, wanted: 240 })).toEqual({
      above: true,
      edge: 292,
      room: 284,
    });
  });

  it("stands beside a bar that is upright, as the dock of a low window is, level with its piece", () => {
    const window = { width: 844, height: 390 };
    // The plate's right side keeps off the dock; its middle is level with the piece, inside the window.
    expect(besideFor({ bar: { left: 744 }, piece: { top: 188, bottom: 228 }, plate: { width: 296, height: 200 }, window })).toEqual({
      left: 440,
      top: 108,
      room: 374,
    });
    expect(besideFor({ bar: { left: 744 }, piece: { top: 340, bottom: 380 }, plate: { width: 296, height: 200 }, window }).top).toBe(182);
    // Higher than the window, it begins at the top and scrolls.
    expect(besideFor({ bar: { left: 744 }, piece: { top: 188, bottom: 228 }, plate: { width: 296, height: 500 }, window }).top).toBe(8);
  });
});

describe("the item bar as one row (DESIGN.md, Interface Components: Item bar)", () => {
  /** The pieces by name, with a bar where the groups are parted. */
  const row = () =>
    [...screen.getByRole("toolbar").querySelectorAll<HTMLElement>("button, .groove")].map((piece) =>
      piece.matches(".groove") ? "|" : piece.getAttribute("aria-label"),
    );

  it("parts what changes the writing from its removal and from the rest", () => {
    open({ typeface: "lora" });
    expect(row()).toEqual([
      "Typeface: Lora", "Smaller", "Larger", "|", "Colour: The paper’s own ink", "Bold", "Italic", "|", "Remove", "|", "Details",
    ]);
  });

  it("says on which side more pieces follow, where it is longer than its room", () => {
    const size = (name: "scrollWidth" | "clientWidth", value: number) =>
      vi.spyOn(HTMLElement.prototype, name, "get").mockReturnValue(value);
    size("scrollWidth", 500);
    size("clientWidth", 300);
    open();
    const toolbar = screen.getByRole("toolbar");
    const pieces = toolbar.querySelector<HTMLElement>(".bar-row")!;
    expect(toolbar.dataset.more).toBe("right");
    pieces.scrollLeft = 100;
    fireEvent.scroll(pieces);
    expect(toolbar.dataset.more).toBe("left right");
    pieces.scrollLeft = 200;
    fireEvent.scroll(pieces);
    expect(toolbar.dataset.more).toBe("left");
    vi.restoreAllMocks();
  });
});
