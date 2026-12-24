/** Stars are holes punched in the sky sheet with a light behind them (DESIGN.md). */

// Each is a hole cut by hand: [left, top, size].
const HOLES: [number, number, number][] = [
  [118, 132, 1.1],
  [262, 318, 0.7],
  [196, 560, 0.9],
  [342, 92, 0.8],
  [421, 246, 1.25],
  [486, 118, 0.65],
  [538, 402, 0.8],
  [575, 61, 1],
  [897, 74, 0.75],
  [942, 221, 1.15],
  [1018, 127, 0.7],
  [1064, 388, 0.95],
  [1137, 190, 1.3],
  [1221, 512, 0.8],
  [1296, 96, 0.9],
  [1347, 300, 0.7],
  [89, 438, 0.75],
  [508, 668, 0.6],
  [934, 604, 0.65],
];

export function NightSky() {
  return (
    <svg
      className="night-only pointer-events-none absolute inset-0 -z-20 size-full"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      {HOLES.map(([x, y, size], index) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(${index * 47}) scale(${size})`}>
          <circle r="11" style={{ fill: "var(--color-corn)", opacity: 0.1 }} />
          {/* The dark upper lip of the cut, then the light behind it. */}
          <path d="M-4 -3.4 L2.6 -5 L5.4 0.4 L1.8 4.8 L-4.4 3 Z" style={{ fill: "var(--color-cast)" }} />
          <path d="M-3 -2.2 L2.4 -3.4 L4.2 0.8 L1.4 4 L-3.4 2.6 Z" style={{ fill: "var(--color-corn)" }} />
        </g>
      ))}
    </svg>
  );
}
