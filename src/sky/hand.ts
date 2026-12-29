/**
 * The hand on the sky (DESIGN.md, Effects: Sky that is stirred): where a pointer or a finger
 * has passed, how far that still bends and lights the trails, and how far it has pushed the
 * dust. Plain arithmetic on a few numbers: sky.ts says where the hand is, the canvas draws
 * what is read, and nothing is made anew for a frame.
 */

/** Places the wake remembers; the first is the pointer itself. */
export const WAKE = 12;
/** How far a pointer stirs the sky, px, where no one says otherwise. */
const REACH = 130;

/** A place of the wake fades over this long, ms. */
const LASTS = 900;
/** And comes up over this long, half way there at once. */
const RISES = 80;
/** Two places of the wake are at least this far apart, px. */
const APART = 26;
/** The farthest a trail is bent, px, and the px of it for each px a millisecond of the hand. */
const BEND = 18;
const YIELDS = 15;
/** The dust is pushed farther and takes longer to come back: px, px to a px a ms, and ms; by
    day, when what is pushed is the clouds, not so long. */
const PUSH = 44;
const SCATTERS = 33;
const SETTLES = { night: 1600, day: 1200 };
/** The light under a pointer that rests, and in a sky that is to be calm, where it is all there is. */
const RESTS = 0.35;
const CALM = 0.8;
/** It comes up over this long, ms. */
const COMES = 200;

export type Stirred = {
  /** For each place: where it is, and how far it pushes the trails, CSS px. */
  wake: Float32Array;
  /** For each place: how much it lights them, 0 to 1. */
  glow: Float32Array;
  /** For each place: where it is, and how far it pushes the dust, CSS px. */
  dust: Float32Array;
  /** How far round a place the trails are stirred, px. */
  reach: number;
};

export const aStirred = (): Stirred => ({
  wake: new Float32Array(WAKE * 4),
  glow: new Float32Array(WAKE),
  dust: new Float32Array(WAKE * 4),
  reach: REACH,
});

export type Hand = {
  /** The pointer, or a finger drawn over the sky, is here. */
  over(x: number, y: number, now: number, reach?: number): void;
  /** It has left the sky, or been lifted; false where it was not there. */
  off(now: number): boolean;
  /** Where the sky is to be calm, the hand only brightens it. */
  rest(calm: boolean): void;
  clear(): void;
  /** Writes what the hand does at `now` into `into`; `dim` is how far the sky lies behind the
      open book, `day` whether it is the day's sky. True while any of it is still changing. */
  read(now: number, dim: number, into: Stirred, day?: boolean): boolean;
};

export function makeHand(): Hand {
  const x = new Float32Array(WAKE);
  const y = new Float32Array(WAKE);
  const dx = new Float32Array(WAKE);
  const dy = new Float32Array(WAKE);
  const pushX = new Float32Array(WAKE);
  const pushY = new Float32Array(WAKE);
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
      const push = speed > 0 ? Math.min(PUSH, speed * SCATTERS) / speed : 0;
      pushX[next] = vx * push;
      pushY[next] = vy * push;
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

    rest(next_) {
      calm = next_;
      if (!calm) return;
      born.fill(-Infinity);
    },

    clear() {
      present = false;
      left = -Infinity;
      born.fill(-Infinity);
    },

    read(now, dim, into, day = false) {
      const settles = day ? SETTLES.day : SETTLES.night;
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
      into.dust[0] = x[0];
      into.dust[1] = y[0];
      into.dust[2] = into.dust[3] = 0;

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

        const rising = Math.min(1, (age + RISES / 2) / RISES);
        const settling = age < settles ? rising * (1 - age / settles) ** 2 : 0;
        if (settling) moving = true;
        into.dust[i * 4] = x[i];
        into.dust[i * 4 + 1] = y[i];
        into.dust[i * 4 + 2] = pushX[i] * settling * bend;
        into.dust[i * 4 + 3] = pushY[i] * settling * bend;
      }

      return moving;
    },
  };
}
