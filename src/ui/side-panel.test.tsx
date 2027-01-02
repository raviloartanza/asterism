// @vitest-environment jsdom
// Where the keyboard goes as a panel comes (DESIGN.md, Accessibility): to a piece of it, so
// that the ring of the keyboard is round a piece and never round the whole plate.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SidePanel } from "./side-panel";

afterEach(cleanup);

const panel = (children: React.ReactNode, more: { waiting?: boolean; holds?: string } = {}) => (
  <SidePanel title="Photo" holds={more.holds ?? "a"} side="right" size={320} leaving={false} waiting={more.waiting} onClose={() => {}}>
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

describe("the keyboard as a panel comes", () => {
  it("stands on the one in use among its first pieces", () => {
    render(panel(mounts));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "White border" }));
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
