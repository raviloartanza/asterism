// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { drawingOf } from "@/book/drawing";
import { newBook } from "@/book/new";
import type { Book, Drawing } from "@/book/types";
import { createBookStore } from "@/store/book-store";
import type { Session } from "@/store/visitor-book";
import { BookView } from "./book-view";
// Fetched ahead: in the view they come when first asked for.
import "./panels";

vi.mock("@/page/typefaces", () => ({ fontOf: () => "400 28px serif", loadTypeface: () => Promise.resolve() }));
const readyFoil = vi.fn();
vi.mock("@/page/foil", async (original) => ({ ...(await original<object>()), readyFoil: () => readyFoil() }));

beforeAll(() => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1440);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(900);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
  };
});
afterAll(() => void vi.restoreAllMocks());
const dock = document.createElement("div");
// As the dock is: a toolbar, which the small plates stand over.
dock.setAttribute("role", "toolbar");
beforeEach(() => void document.body.append(dock));
afterEach(() => {
  cleanup();
  dock.remove();
  localStorage.clear();
});

const line = { tool: "pen" as const, width: 8, colour: "paper-ink" as const, finish: "ink" as const, points: [1000, 1000, 50, 3000, 1000, 50] };

function open(change: (book: Book) => void = () => {}, tools?: unknown) {
  const store = createBookStore();
  let next = 0;
  const book = newBook({ title: "", now: 1, makeId: () => `id${next++}` });
  change(book);
  store.open(book);
  const keepTools = vi.fn<Session["keepTools"]>();
  const session = {
    store,
    photos: { add: vi.fn<Session["photos"]["add"]>(), list: vi.fn(async () => []), get: vi.fn(async () => null) },
    saver: { state: () => "saved" as const, subscribe: () => () => {} },
    opened: vi.fn(),
    writing: undefined,
    keepWriting: vi.fn<Session["keepWriting"]>(),
    tools,
    keepTools,
    see: vi.fn<Session["see"]>(),
    sketch: vi.fn<Session["sketch"]>(),
    close: vi.fn(async () => {}),
  } satisfies Session;
  render(<BookView scene={null} graphics="none" session={session} live onReady={() => {}} onClose={() => {}} dock={dock} />);
  return { store, keepTools, drawings: (page = 0) => store.book()!.pages[page].items as Drawing[] };
}

const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>("button", { name });
/** A press by a pointer; `detail: 0` is the keyboard's. */
const press = (name: string | RegExp, detail = 1) => act(async () => void fireEvent.click(button(name), { detail }));
const key = (name: string, on: Element = document.body) => act(async () => void fireEvent.keyDown(on, { key: name }));
const inDock = () =>
  within(dock)
    .getAllByRole("button")
    .map((tool) => tool.getAttribute("aria-label") ?? tool.textContent);
const surfaces = () => [...document.querySelectorAll<HTMLElement>("[data-draws]")];
/** A line drawn on a page by a mouse; the page is shown at half size for the sum. */
async function draw(page = 0, y = 100) {
  const surface = surfaces()[page];
  surface.getBoundingClientRect = () => ({ left: 0, top: 0, width: 540, height: 720 }) as DOMRect;
  for (const [type, x] of [["pointerdown", 100], ["pointermove", 150], ["pointerup", 200]] as const) {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y });
    Object.defineProperty(event, "pointerId", { value: 1 });
    Object.defineProperty(event, "pointerType", { value: "mouse" });
    await act(async () => void surface.dispatchEvent(event));
  }
}
const TOOLS = ["Pen", "Marker", "Gold", "Eraser", "Width", "Colour: The paper’s own ink", "Previous page", "Next page", "Done"];

describe("Draw, a tool (DESIGN.md, Drawing: Draw in use)", () => {
  // Made at the first line instead, it held the page while that line was drawn.
  it("makes the grain of the leaf ready once gold is in hand, before a line asks for it", async () => {
    open();
    await press("Draw");
    expect(readyFoil).not.toHaveBeenCalled();
    await press("Gold");
    await waitFor(() => expect(readyFoil).toHaveBeenCalled());
  });

  it("stands in the dock after Photos, and the dock holds the tools of drawing while it is in use", async () => {
    open();
    expect(inDock()).toEqual(["Write", "Stickers", "Photos", "Draw", "Previous page", "Next page", "Paper", "Pages"]);
    await press("Draw");
    expect(inDock()).toEqual(TOOLS);
    expect(button("Pen").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("Draw on the page.")).toBeDefined();
    expect(surfaces()).toHaveLength(2);
    expect(screen.queryByText("Write, stick, draw. It's yours.")).toBeNull();
    await press("Done");
    expect(inDock()[3]).toBe("Draw");
    expect(surfaces()).toHaveLength(0);
  });

  it("is put away by Done or Escape, with the drawing made selected", async () => {
    const { drawings } = open();
    await press("Draw");
    await draw();
    await draw(0, 200);
    expect(drawings()).toHaveLength(1);
    expect(drawings()[0].strokes).toHaveLength(2);
    await press("Done");
    expect(screen.getByRole("toolbar", { name: "Drawing" })).toBeDefined();
    expect(document.activeElement).toBe(screen.getByRole("group", { name: "Drawing" }));
    // Said once: the tool was used.
    await press("Draw");
    expect(screen.queryByText("Draw on the page.")).toBeNull();
    await draw(0, 300);
    await key("Escape");
    expect(inDock()[3]).toBe("Draw");
    expect(drawings()).toHaveLength(2);
    expect(document.activeElement).toBe(screen.getAllByRole("group", { name: "Drawing" })[1]);
  });

  it("is taken and put away by the keyboard, which the tools receive", async () => {
    open(() => {}, { tool: "marker" });
    await press("Draw", 0);
    expect(document.activeElement).toBe(button("Marker"));
    await press("Done", 0);
    expect(document.activeElement).toBe(button("Draw"));
  });

  it("begins another drawing on a page the book was turned back to", async () => {
    const { drawings } = open();
    await press("Draw");
    await draw();
    await press("Next page");
    await press("Previous page");
    await draw(0, 300);
    expect(drawings()).toHaveLength(2);
  });

  it("puts a plate away by Escape and no more, wherever the keyboard is", async () => {
    open();
    await press("Draw");
    // Opened by a pointer, the keyboard stays on the piece in the dock.
    await press("Width");
    await screen.findByRole("dialog", { name: "Width" });
    await key("Escape", button("Width"));
    expect(screen.queryByRole("dialog", { name: "Width" })).toBeNull();
    expect(inDock()).toEqual(TOOLS);
    await key("Escape", button("Width"));
    expect(inDock()[3]).toBe("Draw");
  });

  it("keeps each tool's width, set in a small plate with a line of the tool", async () => {
    const { keepTools } = open();
    await press("Draw");
    await press("Marker");
    await press("Width");
    const plate = await screen.findByRole("dialog", { name: "Width" });
    const slider = await waitFor(() => within(plate).getByRole("slider", { name: "Width" }));
    expect(slider.getAttribute("min")).toBe("16");
    fireEvent.change(slider, { target: { value: "56" } });
    expect(keepTools).toHaveBeenLastCalledWith(expect.objectContaining({ tool: "marker", widths: expect.objectContaining({ marker: 56, pen: 8 }) }));
    expect(plate.querySelector("canvas")).toBeTruthy();
    await key("Escape", slider);
    expect(screen.queryByRole("dialog", { name: "Width" })).toBeNull();
    expect(button("Done")).toBeDefined();
  });

  it("offers the inks for pen and marker, the foils for gold, and nothing for the eraser", async () => {
    const { keepTools } = open();
    await press("Draw");
    await press(/^Colour/);
    const plate = await screen.findByRole("dialog", { name: "Colour" });
    await waitFor(() => within(plate).getByRole("button", { name: "Black" }));
    expect(within(plate).queryByRole("group", { name: "Finish" })).toBeNull();
    fireEvent.click(within(plate).getByRole("button", { name: "Black" }));
    expect(keepTools).toHaveBeenLastCalledWith(expect.objectContaining({ pen: "black" }));
    await press("Gold");
    await press(/^Colour/);
    const foils = await screen.findByRole("dialog", { name: "Colour" });
    await waitFor(() => within(foils).getByRole("button", { name: "Silver foil" }));
    expect(within(foils).queryByRole("button", { name: "Black" })).toBeNull();
    expect(within(foils).queryByRole("button", { name: "Ink" })).toBeNull();
    fireEvent.click(within(foils).getByRole("button", { name: "Silver foil" }));
    expect(button("Colour: Silver foil")).toBeDefined();
    await press("Eraser");
    expect(button(/^Colour/).disabled).toBe(true);
  });

  it("opens the free picker in the panel by More colours, for the tool in use", async () => {
    const { keepTools } = open();
    await press("Draw");
    await press(/^Colour/);
    await waitFor(() => button("More colours"));
    await press("More colours");
    const panel = await screen.findByRole("complementary", { name: "Drawing" });
    const code = await waitFor(() => within(panel).getByRole("textbox", { name: "Colour code" }));
    fireEvent.change(code, { target: { value: "#7a2e1d" } });
    fireEvent.keyDown(code, { key: "Enter" });
    expect(keepTools).toHaveBeenLastCalledWith(expect.objectContaining({ pen: "#7a2e1d" }));
    expect(within(panel).getByRole("slider", { name: "Width" })).toBeDefined();
    await press("Done");
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "Colour code" })).toBeNull());
  });

  it("is taken up again in a drawing by Enter on it, and by Draw on", async () => {
    const { drawings } = open((book) => void book.pages[0].items.push(drawingOf("d", [line])));
    const shape = () => screen.getByRole("group", { name: "Drawing" });
    await act(async () => shape().focus());
    await key("Enter", shape());
    expect(inDock()).toEqual(expect.arrayContaining(["Done"]));
    await draw(0, 300);
    expect(drawings()).toHaveLength(1);
    expect(drawings()[0].strokes).toHaveLength(2);
    await press("Done");
    await press("Details");
    await waitFor(() => button("Draw on"));
    await press("Draw on");
    expect(inDock()).toContain("Done");
    await draw(0, 400);
    expect(drawings()[0].strokes).toHaveLength(3);
  });

  it("takes back and does again stroke by stroke", async () => {
    const { drawings } = open();
    await press("Draw");
    await draw();
    await draw(0, 200);
    await act(async () => void fireEvent.keyDown(document.body, { key: "z", ctrlKey: true }));
    expect(drawings()[0].strokes).toHaveLength(1);
    await act(async () => void fireEvent.keyDown(document.body, { key: "z", ctrlKey: true, shiftKey: true }));
    expect(drawings()[0].strokes).toHaveLength(2);
  });
});
