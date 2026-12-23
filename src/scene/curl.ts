/**
 * How the sheet bends: it is rolled round a cylinder that lies along the fold, the fold
 * standing where the held corner meets the pointer. Origin at the foot of the spine, x
 * across to the outer edge, y up the page, z toward the reader. The paper keeps its
 * length, and the spine stays bound.
 */
export type Sheet = { width: number; height: number; gutter: number };
export type Target = { x: number; y: number };

export type Fold = {
  /** The held corner. */
  cx: number;
  cy: number;
  /** Across the fold, toward the corner. */
  nx: number;
  ny: number;
  /** From the fold line to the corner. */
  distance: number;
  radius: number;
  /** 0 when the sheet lies flat, 1 at its fullest roll. */
  strength: number;
};

export type Bent = {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  /** How far round the curl: 0 before it, 1 once over. */
  round: number;
};

/** Of the page's width. */
const RADIUS = 0.16;
/** Of the page's height: how far the corner rises toward the middle on its way over. */
const LIFT = 0.2;

export const newFold = (): Fold => ({ cx: 0, cy: 0, nx: 1, ny: 0, distance: 0, radius: 0, strength: 0 });
export const newBent = (): Bent => ({ x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 1, round: 0 });

/** Where the corner is at `t` of a turn that nobody holds. */
export function pathAt(sheet: Sheet, cornerY: number, t: number, out: Target = { x: 0, y: 0 }): Target {
  const reach = sheet.gutter + sheet.width;
  const along = Math.min(1, Math.max(0, t));
  const toMiddle = cornerY === 0 ? 1 : -1;
  const ends = along === 0 || along === 1;
  out.x = ends ? (along === 0 ? reach : -reach) : reach * Math.cos(Math.PI * along);
  out.y = ends ? cornerY : cornerY + toMiddle * LIFT * sheet.height * Math.sin(Math.PI * along);
  return out;
}

/** Nearer than this, in page widths, a corner has arrived: under a third of a screen pixel. */
const ARRIVED = 0.0005;

/** Moves a held corner toward the pointer by `near`; false once it is there. */
export function follow(at: Target, goal: Target, near: number) {
  at.x += (goal.x - at.x) * near;
  at.y += (goal.y - at.y) * near;
  if (Math.abs(goal.x - at.x) + Math.abs(goal.y - at.y) > ARRIVED) return true;
  at.x = goal.x;
  at.y = goal.y;
  return false;
}

/** How far over a turn is when the corner is at `x`. */
export const progressAt = (sheet: Sheet, x: number) => {
  const reach = sheet.gutter + sheet.width;
  return Math.min(1, Math.max(0, (reach - x) / (2 * reach)));
};

export function foldFor(sheet: Sheet, cornerY: number, target: Target, fold: Fold): Fold {
  const reach = sheet.gutter + sheet.width;
  let { x, y } = target;
  // The corner is held by the paper: it cannot be farther from the spine's ends than the
  // page is wide, or its diagonal long. Written out twice: this runs on every frame of a
  // turn, which allocates nothing.
  let away = Math.hypot(x, y - cornerY);
  if (away > reach) {
    x *= reach / away;
    y = cornerY + ((y - cornerY) * reach) / away;
  }
  const otherEnd = sheet.height - cornerY;
  const diagonal = Math.hypot(reach, sheet.height);
  away = Math.hypot(x, y - otherEnd);
  if (away > diagonal) {
    x *= diagonal / away;
    y = otherEnd + ((y - otherEnd) * diagonal) / away;
  }

  fold.cx = reach;
  fold.cy = cornerY;
  const dx = reach - x;
  const dy = cornerY - y;
  const length = Math.hypot(dx, dy);
  fold.nx = length > 1e-9 ? dx / length : 1;
  fold.ny = length > 1e-9 ? dy / length : 0;

  const full = RADIUS * sheet.width;
  let radius = full * Math.sin(Math.PI * progressAt(sheet, x)) ** 0.7;
  // No rounder than the corner's way allows, so that the corner itself is over the fold.
  radius = Math.min(radius, length / Math.PI);
  let distance = (length + Math.PI * radius) / 2;
  // The fold may not cross the spine.
  const most = Math.min(reach * fold.nx + cornerY * fold.ny, reach * fold.nx + (cornerY - sheet.height) * fold.ny);
  if (distance > most) {
    distance = Math.max(0, most);
    radius = Math.min(radius, Math.max(0, (2 * distance - length) / Math.PI));
  }
  fold.distance = length > 1e-9 ? distance : 0;
  fold.radius = radius;
  fold.strength = radius / full;
  return fold;
}

export function bendPoint(fold: Fold, x: number, y: number, out: Bent): Bent {
  const { nx, ny, radius } = fold;
  const past = (x - fold.cx) * nx + (y - fold.cy) * ny + fold.distance;
  if (fold.distance <= 0 || past <= 0) {
    out.x = x;
    out.y = y;
    out.z = 0;
    out.nx = 0;
    out.ny = 0;
    out.nz = 1;
    out.round = 0;
    return out;
  }
  const half = Math.PI * radius;
  if (past < half) {
    const angle = past / radius;
    const along = radius * Math.sin(angle) - past;
    out.x = x + nx * along;
    out.y = y + ny * along;
    out.z = radius * (1 - Math.cos(angle));
    out.nx = -nx * Math.sin(angle);
    out.ny = -ny * Math.sin(angle);
    out.nz = Math.cos(angle);
    out.round = angle / Math.PI;
    return out;
  }
  const along = half - 2 * past;
  out.x = x + nx * along;
  out.y = y + ny * along;
  out.z = 2 * radius;
  out.nx = 0;
  out.ny = 0;
  out.nz = -1;
  out.round = 1;
  return out;
}
