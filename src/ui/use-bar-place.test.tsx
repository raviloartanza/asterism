// @vitest-environment jsdom
// The bar that stands by an item grows out of its edge, and goes as softly (DESIGN.md, Motion).
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useBarPlace, type Stand } from "./use-bar-place";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  document.body.innerHTML = "";
});

function Bar({ stand, layout = "a", hidden = false }: { stand: Stand; layout?: string; hidden?: boolean }) {
  const bar = useBarPlace(stand, layout);
  return (
    <div ref={bar} role="toolbar" aria-label="Text" style={hidden ? { opacity: 0 } : undefined}>
      <button type="button">Bold</button>
    </div>
  );
}

const at =
  (x: number, y: number, origin?: string): Stand =>
  () => ({ x, y, origin });
const ghosts = () => [...document.querySelectorAll<HTMLElement>("[data-ghost]")];

describe("the bar by an item", () => {
  it("is put where its item has it, and grows out of that edge", () => {
    render(<Bar stand={at(10, 20, "50% 100%")} />);
    const { style } = screen.getByRole("toolbar");
    expect([style.left, style.top, style.transformOrigin]).toEqual(["10px", "20px", "50% 100%"]);
  });

  it("leaves a picture behind as it goes, which is nothing to anyone", async () => {
    const { unmount } = render(<Bar stand={at(10, 20)} />);
    unmount();
    await Promise.resolve();
    const [ghost] = ghosts();
    expect(ghost.getAttribute("aria-hidden")).toBe("true");
    expect(ghost.inert).toBe(true);
    expect(screen.queryByRole("toolbar")).toBeNull();
  });

  it("leaves none where it was not seen", async () => {
    const { unmount } = render(<Bar stand={at(10, 20)} hidden />);
    unmount();
    await Promise.resolve();
    expect(ghosts()).toEqual([]);
  });

  it("goes from where it stood, as the room changes and it stands elsewhere", () => {
    const { rerender } = render(<Bar stand={at(10, 20)} />);
    rerender(<Bar stand={at(15, 20)} />);
    expect(ghosts()).toEqual([]);
    rerender(<Bar stand={at(200, 20)} layout="b" />);
    const [ghost] = ghosts();
    expect(ghost).toBeDefined();
    expect(screen.getByRole("toolbar").style.left).toBe("200px");
  });
});
