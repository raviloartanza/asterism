/**
 * The birds and the dandelion seeds, drawn once on sheets the graphics card takes them from
 * (DESIGN.md, Effects: Birds, Dandelion seeds). A bird is seen from below, flying to the
 * right: the first of its sheet glides, the rest are one beat of its wings. A seed stands
 * upright: the grain, its beak, and the hairs that carry it, each one drawn.
 */
import { chance } from "./chance";
import { BEATS } from "./flock";
import { SEED_KINDS } from "./seeds";

const BIRD_CELL = 96;
const SEED_CELL = 160;

function sheet(cell: number, cells: number) {
  const canvas = document.createElement("canvas");
  canvas.width = cell * cells;
  canvas.height = cell;
  return canvas;
}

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
  const canvas = sheet(BIRD_CELL, BEATS + 1);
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

export type SeedColours = {
  /** The hairs in the light, the fine shade that parts them from a bright sky, and the grain. */
  hair: string;
  shade: string;
  grain: string;
};

function seed(to: CanvasRenderingContext2D, kind: number, colours: SeedColours) {
  const u = SEED_CELL;
  const next = chance(1201 + kind * 97);
  const lean = (kind - 1.5) * 0.09;
  // The hub the hairs spring from, the beak, and the grain below.
  const hub = { x: (lean * -0.2) * u, y: -0.06 * u };
  const foot = { x: lean * 0.55 * u, y: 0.3 * u };
  const many = 40 + kind * 4;
  const open = 1.9 + 0.35 * ((kind * 0.61) % 1) * 2;

  const hairs = Array.from({ length: many }, (_, at) => {
    const share = (at + next()) / many - 0.5;
    // Some stand toward the eye and look shorter for it.
    const toward = 0.55 + 0.45 * next();
    const angle = -Math.PI / 2 + share * open * 2 + (next() - 0.5) * 0.25 + lean;
    const long = (0.23 + 0.15 * next()) * toward * u;
    const end = { x: hub.x + Math.cos(angle) * long, y: hub.y + Math.sin(angle) * long };
    const bend = (next() - 0.5) * 0.09 * u + share * 0.07 * u;
    const mid = {
      x: (hub.x + end.x) / 2 - Math.sin(angle) * bend,
      y: (hub.y + end.y) / 2 + Math.cos(angle) * bend,
    };
    return { mid, end, bright: 0.55 + 0.45 * next() };
  });

  to.lineCap = "round";
  const stroke = (width: number, colour: string, alpha: number) => {
    to.strokeStyle = colour;
    to.lineWidth = width;
    for (const { mid, end, bright } of hairs) {
      to.globalAlpha = alpha * bright;
      to.beginPath();
      to.moveTo(hub.x, hub.y);
      to.quadraticCurveTo(mid.x, mid.y, end.x, end.y);
      to.stroke();
    }
  };
  // A breath of shade under them, and the hairs in the light over it.
  stroke(4.6, colours.shade, 0.16);
  stroke(2.3, colours.hair, 1);
  to.fillStyle = colours.hair;
  for (const { end, bright } of hairs) {
    to.globalAlpha = bright;
    to.beginPath();
    to.arc(end.x, end.y, 2, 0, 2 * Math.PI);
    to.fill();
  }
  // The light caught at the hub.
  const glow = to.createRadialGradient(hub.x, hub.y, 0, hub.x, hub.y, 0.16 * u);
  glow.addColorStop(0, colours.hair);
  glow.addColorStop(1, "rgb(255 255 255 / 0)");
  to.globalAlpha = 0.45;
  to.fillStyle = glow;
  to.beginPath();
  to.arc(hub.x, hub.y, 0.16 * u, 0, 2 * Math.PI);
  to.fill();

  to.globalAlpha = 0.6;
  to.strokeStyle = colours.grain;
  to.lineWidth = 1.4;
  to.beginPath();
  to.moveTo(hub.x, hub.y);
  to.quadraticCurveTo(hub.x + lean * 0.3 * u, 0.1 * u, foot.x, foot.y);
  to.stroke();
  to.fillStyle = colours.grain;
  to.beginPath();
  to.ellipse(foot.x + lean * 0.06 * u, foot.y + 0.048 * u, 0.014 * u, 0.058 * u, -lean, 0, 2 * Math.PI);
  to.fill();
  to.globalAlpha = 1;
}

export function drawSeeds(colours: SeedColours): HTMLCanvasElement {
  const canvas = sheet(SEED_CELL, SEED_KINDS);
  const to = canvas.getContext("2d")!;
  for (let kind = 0; kind < SEED_KINDS; kind++) {
    to.save();
    to.translate((kind + 0.5) * SEED_CELL, SEED_CELL / 2);
    seed(to, kind, colours);
    to.restore();
  }
  return canvas;
}
