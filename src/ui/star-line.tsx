/**
 * What takes seconds, such as an export (DESIGN.md, Waiting): a line of stars that turn gold
 * one after another, with the share in figures. No straight bar.
 */
import "./star-line.css";

const STARS = 10;
/** A four-rayed star, as on the cover, in a box of 12. */
const STAR = "M6 0C6.5 3.9 8.1 5.5 12 6C8.1 6.5 6.5 8.1 6 12C5.5 8.1 3.9 6.5 0 6C3.9 5.5 5.5 3.9 6 0Z";
/** How high each stands, so that the line is drawn as a figure in the sky and not as a bar. */
const HEIGHTS = [16, 9, 13, 5, 10, 17, 11, 15, 6, 10];
const ACROSS = 24;

export function StarLine({ name, share }: { name: string; share: number }) {
  const done = Math.min(1, Math.max(0, share));
  const percent = Math.floor(done * 100);
  const gold = Math.floor(done * STARS);
  const at = (star: number) => [star * ACROSS + 6, HEIGHTS[star]] as const;
  return (
    <div role="progressbar" aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="star-line">
      <svg viewBox={`-2 -2 ${(STARS - 1) * ACROSS + 16} 28`} aria-hidden="true" focusable="false">
        {HEIGHTS.slice(1).map((_, star) => {
          const [from, to] = [at(star), at(star + 1)];
          return (
            <line key={star} className="star-line-thread" data-gold={star + 1 < gold || undefined} x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} />
          );
        })}
        {HEIGHTS.map((height, star) => (
          <g key={star} transform={`translate(${star * ACROSS} ${height - 6})`}>
            <path className="star-line-star" data-gold={star < gold || undefined} d={STAR} />
          </g>
        ))}
      </svg>
      <span className="star-line-share">{percent}%</span>
    </div>
  );
}
