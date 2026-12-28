/**
 * How the living sky judges its own frames (docs/ARCHITECTURE.md, The living sky). It is told how
 * long each frame took, and says what is to be done: nothing is read from a clock or a screen.
 */

/** A stretch of frames; where they come so slowly that it takes long, as few as will say enough,
    once this much time is in them, ms. */
const STRETCH = 120;
const ENOUGH = { frames: 8, time: 2000 };
/** A sky whose frames take longer than this is slow, ms: under fifty a second. */
const SLOW = 20;
/** About thirty a second, ms a frame, from 34 to 27 fps: a screen the device holds back. */
const HELD = { from: 1000 / 34, to: 1000 / 27 };
/** A step is kept where the frames after it take no more than this share of the time before. */
const BETTER = 0.87;

export type Verdict = {
  /** What a frame of the stretch took, ms, the slowest and the fastest tenth aside. */
  pace: number;
  /** One step down, to be tried; or that step back up. */
  act: "lower" | "raise" | null;
  /** The screen is held back. */
  held: boolean;
  /** A step was taken back: nothing more is tried. */
  taken: boolean;
};

export type Judge = {
  /** A frame that took so long, ms. Gives a verdict where it ends a stretch. */
  frame(interval: number): Verdict | null;
  /** The frames to come are not the sky's own: what was gathered is let go. */
  rest(): void;
  /** There was no step to go down to. */
  stay(): void;
  /** A trial that can no longer be compared, as the sky is another one now: true where one was on. */
  abandon(): boolean;
};

export function makeJudge(): Judge {
  const intervals = new Float32Array(STRETCH);
  let judged = 0;
  let spent = 0;
  /** Stretches in a row that were slow: one alone may be a moment's work elsewhere, or the
      moment a device begins to hold its screen. */
  let slow = 0;
  /** The pace before the step under trial; 0 while none is. */
  let before = 0;
  /** Written over at each verdict. */
  const verdict: Verdict = { pace: 0, act: null, held: false, taken: false };

  const rest = () => {
    judged = spent = 0;
  };

  return {
    rest,
    frame(interval) {
      intervals[judged++] = interval;
      spent += interval;
      if (judged < STRETCH && (judged < ENOUGH.frames || spent < ENOUGH.time)) return null;
      const sorted = intervals.subarray(0, judged).sort();
      const cut = Math.floor(judged / 10);
      let sum = 0;
      for (let at = cut; at < judged - cut; at++) sum += sorted[at];
      const pace = sum / (judged - 2 * cut);
      rest();

      verdict.pace = pace;
      verdict.held = pace >= HELD.from && pace <= HELD.to;
      verdict.act = null;
      if (before) {
        const helped = pace <= before * BETTER;
        before = 0;
        if (!helped) {
          verdict.act = "raise";
          verdict.taken = true;
          return verdict;
        }
        // What was slow before the step needs no second telling after it.
        slow = 1;
      }
      slow = pace > SLOW && !verdict.held ? slow + 1 : 0;
      if (slow > 1 && !verdict.taken) {
        verdict.act = "lower";
        before = pace;
        slow = 0;
      }
      return verdict;
    },
    stay() {
      before = 0;
      verdict.act = null;
    },
    abandon() {
      if (!before) return false;
      before = slow = 0;
      rest();
      return true;
    },
  };
}
