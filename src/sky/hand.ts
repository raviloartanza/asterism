/**
 * The hand on the sky (DESIGN.md, Effects: Sky that is stirred, Ripple of light): where a
 * pointer or a finger has passed, how far that still bends and lights the trails, and the rings
 * sent out by a click. Plain arithmetic on a few numbers: sky.ts says where the hand is, the
 * canvas draws what is read, and nothing is made anew for a frame.
 */

/** Places the wake remembers; the first is the pointer itself. */
export const WAKE = 12;
/** Rings at once. */
export const RINGS = 3;
/** How far a pointer stirs the sky, px, where no one says otherwise. */
const REACH = 180;

/** A place of the wake fades over this long, ms. */
const LASTS = 900;
/** And comes up over this long, half way there at once. */
const RISES = 80;
/** Two places of the wake are at least this far apart, px. */
const APART = 26;
/** The farthest a trail is bent, px, and the px of it for each px a millisecond of the hand. */
const BEND = 24;
const YIELDS = 20;
/** The light under a pointer that rests, and in a sky that is to be calm, where it is all there is. */
const RESTS = 0.35;
const CALM = 0.8;
/** It comes up over this long, ms. */
const COMES = 200;
/** A ring's px a millisecond, and how far past the farthest corner it runs, px. */
const WAVE = 0.9;
const BEYOND = 60;

export type Stirred = {
  /** For each place: where it is, and how far it pushes the trails, CSS px. */
  wake: Float32Array;
  /** For each place: how much it lights them, 0 to 1. */
  glow: Float32Array;
  /** For each ring: its middle, its radius, and its strength (0: no ring). */
  rings: Float32Array;
  /** How far round a place the trails are stirred, px. */
  reach: number;
};

export const aStirred = (): Stirred => ({
  wake: new Float32Array(WAKE * 4),
  glow: new Float32Array(WAKE),
  rings: new Float32Array(RINGS * 4),
  reach: REACH,
});

export type Hand = {
  /** The pointer, or a finger drawn over the sky, is here. */
  over(x: number, y: number, now: number, reach?: number): void;
  /** It has left the sky, or been lifted; false where it was not there. */
  off(now: number): boolean;
  /** A ring from here; `far` is how far the farthest corner is. */
  ripple(x: number, y: number, now: number, far: number): void;
  /** Where the sky is to be calm, the hand only brightens it. */
  rest(calm: boolean): void;
  clear(): void;
  /** Writes what the hand does at `now` into `into`; `dim` is how far the sky lies behind the
      open book. True while any of it is still changing. */
  read(now: number, dim: number, into: Stirred): boolean;
};

export function makeHand(): Hand {
  const x = new Float32Array(WAKE);
  const y = new Float32Array(WAKE);
  const dx = new Float32Array(WAKE);
  const dy = new Float32Array(WAKE);
  const born = new Float64Array(WAKE).fill(-Infinity);
  let next = 1;

  let present = false;
  let since = -Infinity;
  let left = -Infinity;
  /** The light under the pointer as it left. */
  let parting = 0;
  let calm = false;
  let reach = REACH;
  // The pointer's last move, its speed, and where the wake last took a place.
  let lastX = 0;
  let lastY = 0;
  let lastAt = 0;
  let vx = 0;
  let vy = 0;
  let tookX = 0;
  let tookY = 0;

  const rings = Array.from({ length: RINGS }, () => ({ x: 0, y: 0, born: -Infinity, far: 0 }));

  /** The light under a pointer that is there: full while it moves, soft once it rests. */
  const under = (now: number) => {
    const moved = calm ? 0 : (1 - Math.min(1, (now - lastAt) / LASTS)) ** 2;
    return Math.max(calm ? CALM : RESTS, moved) * Math.min(1, (now - since) / COMES);
  };

  return {
    over(px, py, now, within = REACH) {
      reach = within;
      if (!present) {
        present = true;
        since = now;
        lastX = tookX = x[0] = px;
        lastY = tookY = y[0] = py;
        lastAt = now;
        vx = vy = 0;
        return;
      }
      const dt = Math.max(1, now - lastAt);
      // Smoothed, so that one jittery move does not throw the trails about.
      const keep = dt < 100 ? 0.4 : 0;
      vx = vx * keep + ((px - lastX) / dt) * (1 - keep);
      vy = vy * keep + ((py - lastY) / dt) * (1 - keep);
      lastX = x[0] = px;
      lastY = y[0] = py;
      lastAt = now;
      if (calm || Math.hypot(px - tookX, py - tookY) < APART) return;
      const speed = Math.hypot(vx, vy);
      const bend = speed > 0 ? Math.min(BEND, speed * YIELDS) / speed : 0;
      x[next] = tookX = px;
      y[next] = tookY = py;
      dx[next] = vx * bend;
      dy[next] = vy * bend;
      born[next] = now;
      next = (next % (WAKE - 1)) + 1;
    },

    off(now) {
      if (!present) return false;
      parting = under(now);
      present = false;
      left = now;
      return true;
    },

    ripple(px, py, now, far) {
      if (calm) return;
      let oldest = rings[0];
      for (const ring of rings) if (ring.born < oldest.born) oldest = ring;
      oldest.x = px;
      oldest.y = py;
      oldest.born = now;
      oldest.far = far + BEYOND;
    },

    rest(next_) {
      calm = next_;
      if (!calm) return;
      born.fill(-Infinity);
      for (const ring of rings) ring.born = -Infinity;
    },

    clear() {
      present = false;
      left = -Infinity;
      born.fill(-Infinity);
      for (const ring of rings) ring.born = -Infinity;
    },

    read(now, dim, into) {
      const light = 1 - dim / 2;
      const bend = 1 - (dim * 2) / 3;
      let moving = false;
      into.reach = reach;

      let lit = 0;
      if (present) {
        lit = under(now);
        if (now - since < COMES || (!calm && now - lastAt < LASTS)) moving = true;
      } else {
        const gone = Math.min(1, (now - left) / LASTS);
        lit = parting * (1 - gone) ** 3;
        if (gone < 1) moving = true;
      }
      into.wake[0] = x[0];
      into.wake[1] = y[0];
      into.wake[2] = into.wake[3] = 0;
      into.glow[0] = lit * light;

      for (let i = 1; i < WAKE; i++) {
        const age = Math.max(0, now - born[i]);
        // The light stays a little longer than the bend: the long soft end.
        const lighted = age < LASTS ? Math.min(1, (age + RISES / 2) / RISES) * (1 - age / LASTS) ** 2 : 0;
        const bent = lighted ? lighted * (1 - age / LASTS) : 0;
        if (lighted) moving = true;
        into.wake[i * 4] = x[i];
        into.wake[i * 4 + 1] = y[i];
        into.wake[i * 4 + 2] = dx[i] * bent * bend;
        into.wake[i * 4 + 3] = dy[i] * bent * bend;
        into.glow[i] = lighted * light;
      }

      for (let i = 0; i < RINGS; i++) {
        const ring = rings[i];
        const age = now - ring.born;
        const radius = age * WAVE;
        const alive = age >= 0 && radius < ring.far;
        if (alive) moving = true;
        into.rings[i * 4] = ring.x;
        into.rings[i * 4 + 1] = ring.y;
        into.rings[i * 4 + 2] = alive ? radius : 0;
        // Weaker the farther it has run.
        into.rings[i * 4 + 3] = alive ? Math.min(1, age / 60) * (1 - (0.55 * radius) / ring.far) * light : 0;
      }
      return moving;
    },
  };
}
