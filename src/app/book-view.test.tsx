// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createRef } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { newBook } from "@/book/new";
import { coverRect, openBookLayout } from "@/book/open-book";
import type { Book } from "@/book/types";
import { createBookStore } from "@/store/book-store";
import type { Session } from "@/store/visitor-book";
import { BookView, type BookHandle } from "./book-view";
// Fetched ahead: in the view they come when first asked for.
import "./panels";

vi.mock("@/page/typefaces", () => ({
  fontOf: () => "400 28px serif",
  loadTypeface: () => Promise.resolve(),
}));

/** A device that cannot draw the book (PRD NFR-09), unless a test says it is still finding out. */
let graphics: "none" | "loading" = "none";

beforeAll(() => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1440);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(900);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
afterAll(() => void vi.restoreAllMocks());
/** The open book's part of the dock, which the stage gives it. */
const dock = document.createElement("div");
beforeEach(() => {
  graphics = "none";
  document.body.append(dock);
});
afterEach(() => {
  cleanup();
  dock.remove();
  localStorage.clear();
});

/** The book open, as the visitor's book hands it over. */
function open({ live = true, ...book }: Partial<Book> & { live?: boolean } = {}) {
  const store = createBookStore();
  const made = newBook({ title: "", now: 1, makeId: () => crypto.randomUUID() });
  store.open({ ...made, ...book });
  const session = {
    store,
    photos: { add: vi.fn<Session["photos"]["add"]>(), list: vi.fn(async () => []), get: vi.fn(async () => null) },
    saver: { state: () => "saved" as const, subscribe: () => () => {} },
    opened: vi.fn(),
    writing: undefined,
    keepWriting: vi.fn<Session["keepWriting"]>(),
    tools: undefined,
    keepTools: () => {},
    see: vi.fn<Session["see"]>(),
    sketch: vi.fn<Session["sketch"]>(),
    close: vi.fn(async () => {}),
  } satisfies Session;
  const [onReady, onClose] = [vi.fn(), vi.fn()];
  const ref = createRef<BookHandle>();
  const onGone = vi.fn();
  const view = render(<BookView scene={null} graphics={graphics} session={session} live={live} onReady={onReady} onClose={onClose} onGone={onGone} ref={ref} dock={dock} />);
  const hide = () =>
    view.rerender(<BookView scene={null} graphics={graphics} session={session} live={false} onReady={onReady} onClose={onClose} onGone={onGone} ref={ref} dock={dock} />);
  return { ...view, store, session, onReady, onClose, onGone, ref, hide };
}

const shown = () => screen.getByRole("status", { name: /^Page/ }).getAttribute("aria-label");
const press = (name: string) => act(async () => fireEvent.click(screen.getByRole("button", { name })));
const key = (name: string) => act(async () => fireEvent.keyDown(document.body, { key: name }));

describe("the open book without graphics", () => {
  it("opens on the first two pages as flat pages, with the book drawn flat", async () => {
    const { container } = open();
    await waitFor(() => expect(container.ownerDocument.querySelector("[data-graphics=none]")).not.toBeNull());
    expect(shown()).toBe("Page 1–2 of 12");
    expect(screen.getAllByRole("group", { name: /Press Enter to write/ })).toHaveLength(2);
    expect(container.querySelector("[data-frame]")).not.toBeNull();
  });

  it("turns by the buttons, and stops at the ends", async () => {
    open();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Previous page" }).disabled).toBe(true);
    await press("Next page");
    expect(shown()).toBe("Page 3–4 of 12");
    await press("Previous page");
    expect(shown()).toBe("Page 1–2 of 12");
  });

  it("turns by the arrow keys, but not while a text box has them", async () => {
    open();
    await key("ArrowRight");
    expect(shown()).toBe("Page 3–4 of 12");
    await key("ArrowLeft");
    await key("ArrowLeft");
    expect(shown()).toBe("Page 1–2 of 12");

    fireEvent.keyDown(screen.getByRole("group", { name: "Page 1. Press Enter to write." }), { key: "Enter" });
    await act(async () => fireEvent.keyDown(screen.getByRole("textbox", { name: "Text" }), { key: "ArrowRight" }));
    expect(shown()).toBe("Page 1–2 of 12");
  });

  it("keeps what was written on a page that was turned away from", async () => {
    open();
    fireEvent.keyDown(screen.getByRole("group", { name: "Page 1. Press Enter to write." }), { key: "Enter" });
    fireEvent.change(screen.getByRole("textbox", { name: "Text" }), { target: { value: "Sea air" } });
    await press("Next page");
    expect(screen.queryByRole("textbox", { name: "Text" })).toBeNull();
    // Gone once it has faded away.
    await waitFor(() => expect(screen.queryByRole("group", { name: "Sea air" })).toBeNull());
    await press("Previous page");
    expect(screen.getByRole("group", { name: "Sea air" })).toBeDefined();
  });

  it("leaves the keyboard in the book when the page it was on is turned away", async () => {
    open();
    const first = screen.getByRole("group", { name: "Page 1. Press Enter to write." });
    act(() => first.focus());
    await act(async () => fireEvent.keyDown(first, { key: "ArrowRight" }));
    await waitFor(() => expect(first.isConnected).toBe(false));
    expect(document.activeElement).toBe(screen.getByRole("region", { name: "Open book" }));
  });

  it("moves, resizes, and tilts a selected box by the buttons of Place, with no dragging (WCAG 2.5.7)", async () => {
    open();
    fireEvent.keyDown(screen.getByRole("group", { name: "Page 1. Press Enter to write." }), { key: "Enter" });
    fireEvent.change(screen.getByRole("textbox", { name: "Text" }), { target: { value: "Sea air" } });
    await act(async () => fireEvent.keyDown(screen.getByRole("textbox", { name: "Text" }), { key: "Escape" }));
    await press("Details");
    const place_ = async (name: string) =>
      act(async () => fireEvent.click(within(screen.getByRole("complementary", { name: "Writing" })).getByRole("button", { name })));

    const box = () => screen.getByRole("group", { name: "Sea air" });
    const place = () => [box().style.left, box().style.top, box().style.width].map(parseFloat);
    const [left, top, width] = place();
    await place_("Move right");
    await place_("Move down");
    // Wider first: here the box is as wide as a browser without layout leaves it, and that is
    // narrower than a step makes one.
    await place_("Wider");
    expect(place()[0]).toBe(left + 8);
    expect(place()[1]).toBe(top + 8);
    expect(place()[2]).toBe(width + 8);
    await place_("Tilt right");
    expect(box().style.transform).toBe("rotate(1deg)");
    await place_("Tilt left");
    await place_("Move left");
    await place_("Move up");
    await place_("Narrower");
    expect(place()[2]).toBe(width);
  });

  it("has its title above it, to be written there, and a way to close it", async () => {
    const { store, onClose } = open({ title: "Summer by the sea" });
    const field = screen.getByRole<HTMLInputElement>("textbox", { name: "Title" });
    expect(field.value).toBe("Summer by the sea");
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: "  Winter  " } });
    expect(store.book()!.title).toBe("Winter");
    await press("Close the book");
    expect(onClose).toHaveBeenCalledOnce();
  });

  // The book is drawn in the scene, with no element of its own: the sky asks this one whether
  // the pointer is over it (src/sky/sky.ts).
  it("says where it lies, so that the sky under it is left alone", () => {
    const { container } = open();
    const book = container.querySelector<HTMLElement>("[data-book]")!;
    // Beside the left panel, which stands at the first opening.
    const { x, y, width, height } = coverRect(openBookLayout({ width: 1440, height: 900, dpr: 1 }, { left: true, right: false }));
    expect(book).not.toBeNull();
    const said = [book.style.left, book.style.top, book.style.width, book.style.height].map((n) => Number.parseFloat(n));
    [x, y, width, height].forEach((n, at) => expect(said[at]).toBeCloseTo(n, 1));
    expect(book.className).toContain("pointer-events-none");
  });

  // One page at a time, the page before runs on to the left: it gives way to the sky at the
  // book's own edge (globals.css), so that sky is seen on every side (DESIGN.md, Layout).
  it("says where its left edge is while one page lies open, and not for two", () => {
    const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(390);
    const height = vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(844);
    onTestFinished(() => {
      width.mockReturnValue(1440);
      height.mockReturnValue(900);
    });
    const phone = open().container.querySelector<HTMLElement>(".open-book")!;
    expect(phone.hasAttribute("data-one")).toBe(true);
    const { x } = coverRect(openBookLayout({ width: 390, height: 844, dpr: 1 }));
    expect(Number.parseFloat(phone.style.getPropertyValue("--book-edge"))).toBeCloseTo(x, 1);
    cleanup();
    width.mockReturnValue(1440);
    height.mockReturnValue(900);
    expect(open().container.querySelector(".open-book")!.hasAttribute("data-one")).toBe(false);
  });

  it("says whether the last change is saved", () => {
    open();
    expect(screen.getByText("Saved")).toBeDefined();
  });

  it("opens at the page where it was left", () => {
    open({ lastPage: 4 });
    expect(shown()).toBe("Page 5–6 of 12");
  });

  it("says it is ready to be seen once there is something to see", async () => {
    const { onReady } = open();
    await waitFor(() => expect(onReady).toHaveBeenCalledOnce());
  });

  it("is not ready while the device is still finding out whether it can draw it", async () => {
    graphics = "loading";
    const { onReady, container } = open();
    await act(async () => {});
    expect(container.querySelector("[data-graphics=loading]")).not.toBeNull();
    expect(onReady).not.toHaveBeenCalled();
  });

  it("lies ready but out of reach until it is shown", async () => {
    const { container, onGone } = open({ live: false });
    const book = container.querySelector("[data-live=false]")!;
    expect(book.hasAttribute("inert")).toBe(true);
    await key("ArrowRight");
    expect(shown()).toBe("Page 1–2 of 12");
    expect(onGone).not.toHaveBeenCalled();
  });

  it("says it has gone once its fade is over", async () => {
    const { container, onGone, hide } = open();
    let end = () => {};
    const finished = new Promise<void>((resolve) => (end = resolve));
    container.querySelector<HTMLElement>("[data-live]")!.getAnimations = () => [{ finished } as unknown as Animation];
    hide();
    await act(async () => {});
    expect(onGone).not.toHaveBeenCalled();
    await act(async () => end());
    expect(onGone).toHaveBeenCalledOnce();
  });

  // Closed before it was ever painted: nothing fades, and no event comes to say it did.
  it("says it has gone at once where no fade runs", async () => {
    const { onGone, hide } = open();
    hide();
    await act(async () => {});
    expect(onGone).toHaveBeenCalledOnce();
  });

  it("tells which page it lies open at", async () => {
    const { session } = open();
    await press("Next page");
    expect(session.see).toHaveBeenLastCalledWith(2);
  });

  it("puts what is being written into the book when it is to be closed", () => {
    const { ref, store, session } = open();
    fireEvent.keyDown(screen.getByRole("group", { name: "Page 1. Press Enter to write." }), { key: "Enter" });
    fireEvent.change(screen.getByRole("textbox", { name: "Text" }), { target: { value: "Sea air" } });
    act(() => ref.current!.settle());
    expect(store.book()!.pages[0].items).toMatchObject([{ text: "Sea air" }]);
    expect(session.see).toHaveBeenLastCalledWith(0);
  });

  it("says which keys move a text box", async () => {
    open();
    fireEvent.keyDown(screen.getByRole("group", { name: "Page 1. Press Enter to write." }), { key: "Enter" });
    fireEvent.change(screen.getByRole("textbox", { name: "Text" }), { target: { value: "Sea air" } });
    await act(async () => fireEvent.keyDown(screen.getByRole("textbox", { name: "Text" }), { key: "Escape" }));
    const hint = screen.getByRole("group", { name: "Sea air" }).getAttribute("aria-describedby");
    expect(document.getElementById(hint!)?.textContent).toMatch(/Arrow keys move it/);
  });
});
