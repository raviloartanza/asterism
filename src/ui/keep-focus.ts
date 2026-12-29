/**
 * A button that disables itself hands the focus to its neighbour (DESIGN.md, Button): undo at
 * the first step, forward at the top, a page button at an end. Without this the keyboard
 * would be left nowhere. One watch serves the whole interface.
 */
const GROUPS = "[role=toolbar], [role=group], nav, aside, dialog, header, .dock, .book-top";
const CAN = "button:enabled, a[href], input:enabled, textarea:enabled, select:enabled";

/** The nearest control that can take the focus: after it, else before it, group by group outward. */
function neighbour(of: Element): HTMLElement | null {
  for (let group = of.parentElement?.closest(GROUPS); ; group = group.parentElement?.closest(GROUPS)) {
    const within = group ?? document.body;
    const all = [...within.querySelectorAll<HTMLElement>(CAN)].filter(
      (one) => one !== of && !one.closest("[inert], [hidden]") && (one.checkVisibility?.() ?? true),
    );
    const after = all.find((one) => of.compareDocumentPosition(one) & Node.DOCUMENT_POSITION_FOLLOWING);
    if (after ?? all.length) return after ?? all[all.length - 1];
    if (!group) return null;
  }
}

export function keepFocus() {
  const watch = new MutationObserver((changes) => {
    for (const { target } of changes) {
      // Told before the browser takes the focus from it.
      if (target === document.activeElement && (target as HTMLButtonElement).disabled) neighbour(target as Element)?.focus();
    }
  });
  watch.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["disabled"] });
  return () => watch.disconnect();
}
