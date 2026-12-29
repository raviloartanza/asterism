/**
 * Which tools this visitor has used before (DESIGN.md, The three places of an open book): the
 * line that says what a tool waits for is said until the tool was used once, and never again.
 */
const key = (tool: string) => `asterism.used.${tool}`;

export function wasUsed(tool: string): boolean {
  try {
    return localStorage.getItem(key(tool)) !== null;
  } catch {
    // The browser refuses storage: the line is said again.
    return false;
  }
}

export function markUsed(tool: string) {
  try {
    localStorage.setItem(key(tool), "1");
  } catch {
    // Not remembered, but so for this visit.
  }
}
