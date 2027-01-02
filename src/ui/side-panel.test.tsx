// @vitest-environment jsdom
// A panel of the editor (DESIGN.md, Interface Components: Panel; Accessibility).
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

describe("a panel pulled while it is still coming (DESIGN.md, Motion)", () => {
  it("is caught where it stands, and folds by how far the finger went, not by where it was", () => {
    const onFold = vi.fn();
    render(panel(mounts, { side: "bottom", onFold }));
    const aside = screen.getByRole("complementary");
    const handle = aside.querySelector(".side-panel-head")!;
    // Two hundred pixels short of where it will stand.
    vi.spyOn(aside, "getBoundingClientRect").mockReturnValue(DOMRect.fromRect({ y: 500 }));
    // jsdom lays nothing out, and knows no offsetTop at all.
    Object.defineProperty(aside, "offsetTop", { value: 300 });
    fireEvent.pointerDown(handle, { pointerId: 1, clientY: 100 });
    expect(aside.style.translate).toBe("0px 200px");
    fireEvent.pointerMove(handle, { pointerId: 1, clientY: 110 });
    expect(aside.style.translate).toBe("0px 210px");
    fireEvent.pointerUp(handle, { pointerId: 1, clientY: 110 });
    expect([onFold.mock.calls.length, aside.style.translate]).toEqual([0, ""]);
  });
});

describe("what a panel holds (DESIGN.md, Motion)", () => {
  /** What was animated, and how: jsdom has no animations of its own. */
  const played: { element: Element; frames: Keyframe[]; options: KeyframeAnimationOptions }[] = [];
  beforeEach(() => {
    played.length = 0;
    document.documentElement.style.setProperty("--duration-content", "160ms");
    document.documentElement.style.setProperty("--duration-stagger", "24ms");
    Element.prototype.animate = function (this: Element, frames: Keyframe[], options: KeyframeAnimationOptions) {
      played.push({ element: this, frames, options });
      return { finished: Promise.resolve() } as unknown as Animation;
    } as never;
  });
  afterEach(() => {
    delete (Element.prototype as Partial<Element>).animate;
    document.documentElement.removeAttribute("style");
  });
  /** The pieces that rose into place, by their words, and how long each waited. */
  const risen = () => played.filter(({ frames }) => "transform" in frames[0]).map(({ element, options }) => [element.textContent, options.delay]);
  const words = (count: number) => Array.from({ length: count }, (_, at) => <p key={at}>{at}</p>);

  it("comes one after another as it opens, 24 ms apart, the first eight alone", () => {
    render(panel(words(10)));
    expect(risen()).toEqual([
      ["0", 0],
      ["1", 24],
      ["2", 48],
      ["3", 72],
      ["4", 96],
      ["5", 120],
      ["6", 144],
      ["7", 168],
      ["8", 168],
      ["9", 168],
    ]);
    expect(played[0]).toMatchObject({ frames: [{ opacity: 0, transform: "translateY(6px)" }], options: { duration: 160, fill: "backwards" } });
  });

  it("counts the pieces of a list or a grid each for itself", () => {
    render(
      panel(
        <>
          <p>hint</p>
          <ul data-rises>
            <li>a</li>
            <li>b</li>
          </ul>
          <p>foot</p>
        </>,
      ),
    );
    expect(risen().map(([name]) => name)).toEqual(["hint", "a", "b", "foot"]);
  });

  it("comes only once it is there", () => {
    const { rerender } = render(panel(null, { waiting: true }));
    expect(risen()).toEqual([]);
    rerender(panel(words(2)));
    expect(risen().map(([name]) => name)).toEqual(["0", "1"]);
  });

  it("does not come again while the panel stands, nor where it is opened again before it has gone", () => {
    const { rerender } = render(panel(words(2)));
    played.length = 0;
    rerender(panel(words(3)));
    rerender(panel(words(3), { open: false }));
    rerender(panel(words(3)));
    expect(risen()).toEqual([]);
  });

  it("comes again one after another once the panel had gone", () => {
    vi.useFakeTimers();
    const { rerender } = render(panel(words(2)));
    rerender(panel(words(2), { open: false }));
    act(() => void vi.advanceTimersByTime(400));
    played.length = 0;
    rerender(panel(words(2)));
    expect(risen().map(([name]) => name)).toEqual(["0", "1"]);
  });

  it("gives way to what comes as the section or the selection changes, the panel standing still", () => {
    const { rerender, container } = render(panel(<p>Old</p>));
    played.length = 0;
    rerender(panel(<p>New</p>, { holds: "b" }));
    expect(risen()).toEqual([]);
    const ghost = container.querySelector<HTMLElement>("[data-ghost]")!;
    expect(ghost.textContent).toBe("Old");
    expect(ghost.getAttribute("aria-hidden")).toBe("true");
    expect(ghost.inert).toBe(true);
    // The old goes in the first half, and the new is there by the end of the change.
    expect(played.map(({ element, options }) => [element === ghost, options.duration, options.delay ?? 0])).toEqual([
      [true, 80, 0],
      [false, 110, 50],
    ]);
  });
});
