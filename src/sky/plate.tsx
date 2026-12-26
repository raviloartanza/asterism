/**
 * The chart of the first paint (DESIGN.md, Theme and Art Direction): three depths of it, the
 * light round the book, the plate's neatline, and the empty layer the page stars are put in. A
 * server component: the drawing is in the server's HTML, and none of it in the scripts.
 */
import { CHART, CHART_BOX } from "./chart-data";

const VIEW = `${CHART_BOX.left} ${CHART_BOX.top} ${CHART_BOX.width} ${CHART_BOX.height}`;

/** How far each depth moves as the pointer crosses the window, in CSS pixels (Effects). */
const DEPTHS = [
  { depth: 4, drawing: CHART.far },
  { depth: 10, drawing: CHART.middle },
  { depth: 22, drawing: CHART.near },
] as const;

export function SkyPlate() {
  return (
    <>
      {DEPTHS.map(({ depth, drawing }) => (
        <div key={depth} className="sky-depth" data-depth={depth}>
          {/* A constant of ours, written by scripts/draw-chart.mts. */}
          <svg className="sky-chart" viewBox={VIEW} focusable="false" dangerouslySetInnerHTML={{ __html: drawing }} />
        </div>
      ))}
      <div className="sky-quiet" />
      <div className="sky-frame" />
      {/* Filled by the script of the first paint and by the sky: React leaves it be. */}
      <div className="sky-depth sky-pages" data-depth="10">
        <svg className="sky-chart" viewBox={VIEW} focusable="false" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: "" }} />
      </div>
    </>
  );
}
