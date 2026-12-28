/** The click that goes with a press already answered reaches nothing. */
export function swallowClick() {
  const swallow = (event: Event) => {
    event.stopPropagation();
    event.preventDefault();
  };
  window.addEventListener("click", swallow, true);
  // Once the press is over, its click has been: whatever comes after is the visitor's.
  const over = () => void setTimeout(() => window.removeEventListener("click", swallow, true));
  for (const type of ["pointerup", "pointercancel"]) window.addEventListener(type, over, { capture: true, once: true });
}
