// @vitest-environment jsdom
// A panel of the editor (DESIGN.md, Interface Components: Panel; Accessibility).
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SidePanel } from "./side-panel";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

type More = Partial<Parameters<typeof SidePanel>[0]>;

const panel = (children: React.ReactNode, more: More = {}) => (
  <SidePanel label="Photo" panel="right" side="right" holds="a" open asked={1} onFold={() => {}} {...more}>
    {children}
  </SidePanel>
);

const mounts = (
  <div role="group" aria-label="Mount">
    <button type="button" aria-pressed="false">
      None
    </button>
    <button type="button" aria-pressed="true">
      White border
    </button>
  </div>
);

describe("a panel", () => {
  it("is called by what it holds, and says it at its head with the button that folds it", () => {
    const onFold = vi.fn();
    render(panel(<p>Settings.</p>, { onFold }));
    expect(screen.getByRole("complementary", { name: "Photo" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Photo" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close photo" }));
    expect(onFold).toHaveBeenCalledOnce();
  });

  it("is folded on Escape from within it", () => {
    const onFold = vi.fn();
    render(panel(mounts, { onFold }));
    fireEvent.keyDown(screen.getByRole("button", { name: "None" }), { key: "Escape" });
    expect(onFold).toHaveBeenCalledOnce();
  });

  it("is out of reach and unsaid while it is folded, and lets go of what it held once it has gone", () => {
    vi.useFakeTimers();
    const { rerender, container } = render(panel(mounts));
    rerender(panel(mounts, { open: false }));
    const aside = container.querySelector("aside")!;
    expect([aside.hasAttribute("inert"), aside.getAttribute("aria-hidden"), aside.hasAttribute("data-folded")]).toEqual([true, "true", true]);
    // It leaves with what it holds still on it.
    expect(aside.textContent).toContain("White border");
    act(() => void vi.advanceTimersByTime(200));
    expect(aside.textContent).not.toContain("White border");
  });

  it("keeps the place of a part the visitor scrolled to, where what comes has it too", () => {
    const parts = (ids: string[]) =>
      ids.map((id) => (
        <section key={id} className="panel-part" aria-labelledby={`part-${id}`}>
          <h3 id={`part-${id}`}>{id}</h3>
        </section>
      ));
    const at: Record<string, number> = { "part-style": 0, "part-letters": 100, "part-place": 300 };
    let body: HTMLElement | null = null;
    Object.defineProperty(HTMLElement.prototype, "offsetTop", {
      configurable: true,
      get() {
        return at[this.getAttribute("aria-labelledby")] ?? 0;
      },
    });
    const { rerender, container } = render(panel(parts(["style", "letters", "place"]), { holds: "a" }));
    body = container.querySelector<HTMLElement>(".side-panel-body")!;
    body.scrollTop = 340;
    fireEvent.scroll(body);
    at["part-place"] = 60;
    rerender(panel(parts(["roll", "place"]), { holds: "b" }));
    // Forty into *Place* as before, which now starts at 60.
    expect(body.scrollTop).toBe(100);
    delete (HTMLElement.prototype as { offsetTop?: number }).offsetTop;
  });

  it("lets its head scroll away with what it holds in a low window, its name and the way out staying", () => {
    const head = (
      <button type="button">Undo</button>
    );
    const { container } = render(panel(mounts, { panel: "left", side: "left", head, low: true }));
    const body = container.querySelector(".side-panel-body")!;
    const stays = body.querySelector(".side-panel-top")!;
    expect(body.contains(screen.getByRole("button", { name: "Undo" }))).toBe(true);
    expect(stays.contains(screen.getByRole("heading", { name: "Photo" }))).toBe(true);
    expect(stays.contains(screen.getByRole("button", { name: "Close photo" }))).toBe(true);
    expect(stays.contains(screen.getByRole("button", { name: "Undo" }))).toBe(false);
    // The keyboard goes past the head, to the piece in use of what is held.
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "White border" }));
  });

  it("is pulled down by its handle on a phone, and folds once pulled far enough", () => {
    const onFold = vi.fn();
    const { container } = render(panel(mounts, { side: "bottom", panel: "left", onFold }));
    const handle = container.querySelector<HTMLElement>(".sheet-handle")!;
    const aside = container.querySelector("aside")!;
    const pull = (to: number) => {
      fireEvent.pointerDown(handle, { pointerId: 1, clientY: 100 });
      fireEvent.pointerMove(handle, { pointerId: 1, clientY: 100 + to });
      const seen = aside.style.translate;
      fireEvent.pointerUp(handle, { pointerId: 1, clientY: 100 + to });
      return seen;
    };
    expect(pull(30)).toBe("0px 30px");
    expect([onFold.mock.calls.length, aside.style.translate]).toEqual([0, ""]);
    pull(90);
    expect(onFold).toHaveBeenCalledOnce();
  });
});

describe("the keyboard as a panel comes", () => {
  it("stands on the one in use among its first pieces", () => {
    render(panel(mounts));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "White border" }));
  });

  it("is not taken where nobody asked for the panel: it stood so when the book opened", () => {
    render(panel(mounts, { asked: 0 }));
    expect(document.activeElement).toBe(document.body);
  });

  it("stands on its first piece where none is in use, and passes over those at rest", () => {
    render(
      panel(
        <>
          <button type="button" disabled>
            Forward
          </button>
          <button type="button">Choose photos</button>
        </>,
      ),
    );
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Choose photos" }));
  });

  it("stands on the piece that is a group's one stop for the Tab key, not on the first of the group", () => {
    render(
      panel(
        <>
          <button type="button" tabIndex={-1}>
            Go to page 1
          </button>
          <button type="button" tabIndex={0}>
            Go to page 2
          </button>
        </>,
      ),
    );
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Go to page 2" }));
  });

  it("stands on the way out where the panel holds no piece", () => {
    render(panel(<p>Nothing here.</p>));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close photo" }));
  });

  it("waits with the panel for what is not here yet, and goes to it when it comes", () => {
    const { rerender } = render(panel(null, { waiting: true }));
    expect(document.activeElement).toBe(screen.getByRole("complementary"));
    rerender(panel(mounts));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "White border" }));
  });

  it("is left where the visitor took it", () => {
    const { rerender } = render(
      <>
        <button type="button">Page</button>
        {panel(null, { waiting: true })}
      </>,
    );
    screen.getByRole("button", { name: "Page" }).focus();
    rerender(
      <>
        <button type="button">Page</button>
        {panel(mounts)}
      </>,
    );
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Page" }));
  });

  it("stays within when what the panel holds changes under it", () => {
    const { rerender } = render(panel(<button key="a" type="button">Old</button>));
    rerender(panel(<button key="b" type="button">New</button>, { holds: "b" }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "New" }));
  });
});
