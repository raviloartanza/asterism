/*
 * One stop for the Tab key in a group of pieces (DESIGN.md, Accessibility): the piece last stood
 * on, else the one in use, else the first. The arrow keys go along them (dock.tsx, along).
 */
const PIECES = "button[data-piece], a[data-piece]";

const seen = (piece: HTMLElement) => piece.checkVisibility?.({ checkVisibilityCSS: true }) ?? true;

export function rove(group: HTMLElement) {
  let last: HTMLElement | null = null;
  // What is put away within the group is passed over. What is round it is not the group's
  // business: a book is out of reach until it has opened, and nothing here says when it has.
  const usable = (piece: HTMLElement) => {
    const away = piece.closest("[inert], [hidden]");
    return !piece.matches(":disabled") && !(away && group.contains(away));
  };
  const lay = () => {
    const all = [...group.querySelectorAll<HTMLElement>(PIECES)];
    const ready = all.filter(usable);
    // One that a window hides is passed over. A group that is not to be seen yet, over a book
    // that is still opening, keeps its stop for when it is.
    const shown = ready.filter(seen);
    const able = shown.length ? shown : ready;
    const stop =
      (last && able.includes(last) ? last : null) ?? able.find((piece) => piece.getAttribute("aria-pressed") === "true") ?? able[0];
    for (const piece of all) {
      const index = piece === stop ? 0 : -1;
      if (piece.tabIndex !== index) piece.tabIndex = index;
    }
  };
  const stood = (event: Event) => {
    const piece = (event.target as Element).closest<HTMLElement>(PIECES);
    if (!piece) return;
    last = piece;
    lay();
  };
  lay();
  group.addEventListener("focusin", stood);
  const changes = new MutationObserver(lay);
  changes.observe(group, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["disabled", "inert", "hidden", "aria-pressed", "data-state"],
  });
  // What the window hides or shows is a change too.
  window.addEventListener("resize", lay);
  return () => {
    group.removeEventListener("focusin", stood);
    changes.disconnect();
    window.removeEventListener("resize", lay);
    group.querySelectorAll<HTMLElement>(PIECES).forEach((piece) => piece.removeAttribute("tabindex"));
  };
}
