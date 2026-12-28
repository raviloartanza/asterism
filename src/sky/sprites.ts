/**
 * The birds, drawn once on a sheet the graphics card takes them from (DESIGN.md, Effects:
 * Birds). A bird is seen from below, flying to the right: the first of its sheet glides, the
 * rest are one beat of its wings.
 */
import { BEATS } from "./flock";

const BIRD_CELL = 96;

/** `lift` of the wings, -1 (down) to 1 (up); 0 as they glide. `rising` while they go up. */
function bird(to: CanvasRenderingContext2D, lift: number, rising: boolean) {
  const u = BIRD_CELL;
  to.fillStyle = "#fff";
  // A raised or a lowered wing is seen shorter from below, and on its way up it is drawn in.
  const span = 0.43 * (1 - 0.34 * Math.abs(lift)) * (rising ? 0.86 : 1);
  const sweep = rising ? 0.1 : -0.03 * lift;
  for (const side of [-1, 1]) {
    to.beginPath();
    to.moveTo(0.09 * u, side * 0.02 * u);
    // Leading edge out to the wrist, then on to the point of the wing.
    to.quadraticCurveTo((0.15 - sweep * 0.3) * u, side * span * 0.34 * u, (0.075 - sweep * 0.5) * u, side * span * 0.55 * u);
    to.quadraticCurveTo((0.02 - sweep) * u, side * span * 0.8 * u, (-0.13 - sweep * 1.3) * u, side * span * u);
    // And back along the trailing edge.
    to.quadraticCurveTo((-0.035 - sweep) * u, side * span * 0.66 * u, (-0.03 - sweep * 0.5) * u, side * span * 0.42 * u);
    to.quadraticCurveTo((-0.085 - sweep * 0.2) * u, side * span * 0.2 * u, -0.08 * u, side * 0.025 * u);
    to.closePath();
    to.fill();
  }
  // The body, the head, and a forked tail.
  to.beginPath();
  to.ellipse(0.02 * u, 0, 0.15 * u, 0.038 * u, 0, 0, 2 * Math.PI);
  to.ellipse(0.165 * u, 0, 0.045 * u, 0.03 * u, 0, 0, 2 * Math.PI);
  to.fill();
  to.beginPath();
  to.moveTo(-0.09 * u, -0.022 * u);
  to.quadraticCurveTo(-0.17 * u, -0.025 * u, -0.27 * u, -0.085 * u);
  to.lineTo(-0.19 * u, 0);
  to.lineTo(-0.27 * u, 0.085 * u);
  to.quadraticCurveTo(-0.17 * u, 0.025 * u, -0.09 * u, 0.022 * u);
  to.fill();
}

export function drawBirds(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = BIRD_CELL * (BEATS + 1);
  canvas.height = BIRD_CELL;
  const to = canvas.getContext("2d")!;
  for (let pose = 0; pose <= BEATS; pose++) {
    to.save();
    to.translate((pose + 0.5) * BIRD_CELL, BIRD_CELL / 2);
    const phase = (pose - 1) / BEATS;
    if (pose === 0) bird(to, 0, false);
    else bird(to, Math.sin(2 * Math.PI * phase), Math.cos(2 * Math.PI * phase) > 0);
    to.restore();
  }
  return canvas;
}
