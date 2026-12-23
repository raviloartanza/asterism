/** The motion tokens of tokens.css, as the render loop uses them. */
export function durationOf(token: string): number {
  const value = parseFloat(token);
  if (!Number.isFinite(value)) return 0;
  return token.trim().endsWith("ms") ? value : value * 1000;
}

/** The curve CSS calls cubic-bezier(x1, y1, x2, y2): time across, travel up. */
export function bezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, t: number) => 3 * a * (1 - t) ** 2 * t + 3 * b * (1 - t) * t ** 2 + t ** 3;
  return (time: number) => {
    if (time <= 0) return 0;
    if (time >= 1) return 1;
    let low = 0;
    let high = 1;
    for (let i = 0; i < 30; i++) {
      const middle = (low + high) / 2;
      if (at(x1, x2, middle) < time) low = middle;
      else high = middle;
    }
    return at(y1, y2, (low + high) / 2);
  };
}

export function easeOf(token: string) {
  const points = token.match(/cubic-bezier\(([^)]*)\)/)?.[1].split(",").map(Number);
  return points?.length === 4 ? bezier(points[0], points[1], points[2], points[3]) : bezier(0, 0, 1, 1);
}
