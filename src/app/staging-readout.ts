/**
 * The frame rates and quality steps of the sky and of the book, in one small plate, where the
 * PO judges them (workspace STACK.md, Quality bar): at a staging address, and nowhere else.
 * Each part says its own line, from what it measures already.
 */
export type Part = "sky" | "book";

/** At the upper right, below where the top row of the open book stands: over sky, and clear of
    every control. It takes no press. */
const LOOKS =
  "position:fixed;z-index:40;pointer-events:none;" +
  "top:calc(env(safe-area-inset-top, 0px) + 60px);right:calc(env(safe-area-inset-right, 0px) + 6px);" +
  "padding:2px 6px;border-radius:4px;text-align:right;font:600 11px/14px monospace;" +
  "background:var(--color-surface-raised);color:var(--color-text)";

let plate: HTMLElement | null = null;

/** What `part` says of itself now; nothing, once it is gone. */
export function readout(part: Part, said: string | null, host = window.location.hostname) {
  if (!host.startsWith("staging-")) return;
  if (!plate?.isConnected) {
    if (said === null) return;
    plate = document.createElement("div");
    plate.className = "staging-readout";
    plate.setAttribute("aria-hidden", "true");
    plate.style.cssText = LOOKS;
    // The sky's line over the book's.
    plate.append(document.createElement("div"), document.createElement("div"));
    document.body.append(plate);
  }
  plate.children[part === "sky" ? 0 : 1].textContent = said === null ? "" : `${part} ${said}`;
  if (!plate.textContent) {
    plate.remove();
    plate = null;
  }
}
