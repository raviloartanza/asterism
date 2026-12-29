/**
 * What the aura of the closed book looks like (DESIGN.md, Effects: Aura): the few numbers of a
 * moment, and the GLSL both skies draw it with. Its folds and streamers are value noise on rings
 * round the book, the same by night (the haze's small buffer, shaders.ts) and by day (the
 * whirl's, day-shaders.ts), so that a sunrise goes on through it. Where the cover lifts, and the
 * light of its deep breath, are reckoned where it is laid on the canvas, in every frame, while
 * the buffer under them may hold. Fetched after the first paint.
 */
import { DEEP, type Aura } from "./aura";
import { BOOK } from "./whirl";

/** Where each number of a look stands. */
export const LOOK = { reach: 0, floor: 1, bright: 2, crown: 3, grains: 4, lift: 5, time: 6, breath: 7 } as const;

/** How far it reaches at its faintest and at its strongest, of the book's height. */
const REACH = { least: 0.08, most: 0.45, ever: 0.5 };
/** Its streamers stand against their gaps by this much, at its faintest and its strongest. */
const CONTRAST = { least: 1.2, most: 4 };
/** One breath, s. */
const BREATH = 9;
/** Grains of gold that rise in it at the top strengths. */
export const GRAINS = 90;
/** On a phone its streamers are so much broader, and so fewer. */
export const COARSE = 1.35;

const smooth = (from: number, to: number, at: number) => {
  const t = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** How far the cover's lifting has drawn it into the gap, at `dim` of the movement's way. */
export const drawnAt = (dim: number) => smooth(0, 0.45, dim);
/** How much of it is seen then: behind the open book there is none. */
export const seenAt = (dim: number) => 1 - smooth(0.3, 0.65, dim);

/**
 * Writes the look of the aura into `into`: its reach, the floor of its gaps, how bright it is,
 * how much of a crown and of grains it has, and how far it has lifted off; with the sky's time
 * and the age of its deep breath. All zeros where there is none. `woken` wells it out from the
 * book, and `stretch`, a surge, draws it out.
 */
export function lookAura(into: Float32Array, aura: Aura, time: number, woken: number, stretch: number) {
  const { strength, breath, lift } = aura;
  if (strength <= 0) return void into.fill(0);
  const grown = Math.min(1, Math.max(0, (strength - 0.22) / 0.78));
  const slow = Math.sin((2 * Math.PI * time) / BREATH);
  const deep = breath >= 0 ? Math.sin(Math.PI * Math.min(1, breath / (DEEP / 1000))) : 0;
  const welled = smooth(0, 1, woken);
  // Lifting off, its light holds while it tears, and goes as it rises away.
  const kept = 1 - smooth(0.3, 1, lift);
  const reach = (REACH.least + (REACH.most - REACH.least) * grown ** 0.8) * (1 + 0.035 * slow + 0.16 * deep) * (1 + 0.1 * stretch);
  into[LOOK.reach] = Math.min(REACH.ever, reach) * welled;
  into[LOOK.floor] = 1 / (CONTRAST.least + (CONTRAST.most - CONTRAST.least) * grown);
  into[LOOK.bright] = (0.42 + 0.58 * strength) * (1 + 0.07 * slow + 0.2 * deep) * welled * kept;
  into[LOOK.crown] = smooth(0.62, 1, strength);
  into[LOOK.grains] = smooth(0.7, 1, strength) * welled * kept;
  into[LOOK.lift] = lift;
  into[LOOK.time] = time;
  into[LOOK.breath] = breath;
}

/** Value noise read from a square of chance: four numbers at once. */
export const NOISE = `
uniform sampler2D u_grain;
vec4 noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return texture(u_grain, (i + f + 0.5) / 256.0);
}
`;

const number = (v: number) => v.toFixed(4);

/** The closed book, and how far a place lies outside its outline, in the book's heights. Needs
    TAU. */
export const OUTLINE = `
const vec2 AURA_BOOK = vec2(${number(BOOK.half / 1000)}, ${number(BOOK.tall / 1000)});
uniform vec4 u_look; // reach (book heights), the floor of its gaps, how bright, how much of a crown
// Round at its corners, so that what stands off it is no box.
float outline(vec2 p) {
  vec2 q = abs(p) - AURA_BOOK + 0.14;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.14;
}
`;

/**
 * The aura at a place, in book heights from the book's middle: how much light, and how far out in
 * its reach that lies, 0 at the edge and 1 at its end. Two reads of the noise: broad folds that
 * bend the streamers, and on them the streamers with their threads. Needs NOISE and OUTLINE.
 */
export const FIELD = `
uniform vec3 u_flow; // the sky's time, s; how far it has lifted off; how coarse its streamers are
vec2 ringed(float turn, float r) { return r * vec2(cos(TAU * turn), sin(TAU * turn)); }

// bend is how far the hand has carried what lies here.
vec2 aura(vec2 at, vec2 bend) {
  // What lies behind the book is not reckoned, but for what lifting brings out from there.
  if (u_look.z <= 0.0 || outline(at) < -0.05 - u_flow.y * 0.45) return vec2(0.0);
  vec2 p = at - bend;
  float t = u_flow.x;
  // Lifting off with the gold of a book that is left: it frays, rises in strands, and thins out
  // from below.
  float up = u_flow.y, thinned = 1.0;
  if (up > 0.0) {
    vec4 torn = noise(at * vec2(8.0, 5.0) + vec2(3.1, up * 2.6));
    float strand = noise(vec2(at.x * 22.0 + (torn.y - 0.5) * 3.0, at.y * 2.2 + up * 3.6)).z;
    p += (torn.xw - 0.5) * vec2(0.2, 0.14) * smoothstep(0.0, 0.45, up);
    p.y += up * 0.34;
    float cut = mix(1.7, -1.0, up) + (torn.z - 0.5) * 0.55;
    thinned = mix(1.0, smoothstep(0.36, 0.7, strand) * 1.6, smoothstep(0.0, 0.35, up)) * (1.0 - smoothstep(cut - 0.55, cut, at.y));
  }
  float d = outline(p);
  float reach = u_look.x;
  if (d > reach * 1.75) return vec2(0.0);
  float out_ = max(d, 0.0);
  // Clockwise, once in three minutes, its outer ends trailing.
  float turn = atan(p.y * 0.78, p.x) / TAU - t / 180.0 + 0.1 * out_;
#ifdef AURA_ONE_READ
  // By day, where it is worked out for every pixel, one read serves both widths: the sun's
  // rays are soft, and bend only a little, as a wave does.
  float bent = turn + sin(turn * TAU * 3.0 + out_ * 7.0 - t * 0.06) * (0.004 + 0.035 * out_);
  vec4 broad = noise(ringed(bent, 4.4) + vec2(7.3, 2.9) + out_ * vec2(0.3, 0.2) - t * vec2(0.03, 0.018));
  vec4 fine = broad.wzxy;
#else
  vec4 broad = noise(ringed(turn, 1.45) + vec2(7.3, 2.9) + out_ * vec2(0.9, 0.6) - t * vec2(0.011, 0.007));
  // The folds: each way bends the more the farther out it is.
  float bent = turn + (broad.y - 0.5) * (0.035 + 0.26 * out_);
  vec4 fine = noise(ringed(bent - t / 1500.0, 5.2 / u_flow.z) + vec2(31.7, 17.1) + out_ * vec2(2.1, 1.2) - t * vec2(0.052, 0.03));
#endif

  // Streamers of two widths, with dark between them down to the book's edge, and fine threads of
  // light along them.
  float streams = smoothstep(0.41, 0.61, fine.x * 0.6 + broad.x * 0.4);
  float thread = 1.0 - abs(2.0 * fine.y - 1.0);
  thread *= thread * thread * thread;
  // Each way reaches its own distance, and in the crown a few go far out.
  float own = reach * (0.3 + 0.8 * smoothstep(0.28, 0.75, broad.z) + 0.6 * smoothstep(0.2, 0.8, fine.w)
    + 0.55 * u_look.w * smoothstep(0.58, 0.86, fine.z));
  float u = out_ / max(own, 0.001);
  if (u >= 1.0) return vec2(0.0);
  float fall = 1.0 - u * u;
  fall *= fall * (0.3 + 0.7 / (1.0 + 3.5 * u));
  float light = fall * mix(u_look.y, 1.0, streams) + fall * thread * (1.0 - u_look.y) * 1.1;
  // A hot breath right along the edges, stronger where a streamer leaves them and never as
  // strong on one side as on another.
  float here = smoothstep(0.25, 0.75, broad.w * 0.65 + fine.w * 0.35);
  light += exp(-out_ / (0.005 + 0.014 * here)) * (0.2 + 0.8 * streams) * here * 0.6;
  light *= u_look.z * (0.45 + 0.7 * here);
  // Gone before the bound past which nothing is reckoned, so that nowhere does it end in an edge.
  light *= (1.0 - smoothstep(1.3, 1.75, d / max(reach, 0.001))) * thinned;
  // What adds up past most of the whole is brought under it softly: nothing is cut flat.
  if (light > 0.55) light = 1.0 - 0.45 * exp((0.55 - light) / 0.45);
  return vec2(light, u);
}
`;

/**
 * What happens to it as it is laid on the canvas, in every frame: drawn into the gap along the
 * fore edge as the cover lifts, and in its deep breath the light that runs once round the
 * outline. Needs OUTLINE.
 */
export const STANDS = `
uniform vec2 u_gone; // drawn into the gap, 0 to 1; seconds of its deep breath, below 0 for none
// Gives how much light stands here, and how much of the light that runs round.
vec2 stands(vec2 p, float light) {
  float d = outline(p), run = 0.0;
  if (u_gone.x > 0.0) {
    float most = u_look.x * 1.75 * (1.0 - u_gone.x);
    light *= 1.0 - smoothstep(most * 0.3, most + 0.02, d);
    vec2 gap = vec2(AURA_BOOK.x, clamp(p.y, -0.9 * AURA_BOOK.y, 0.9 * AURA_BOOK.y));
    light += exp(-length(p - gap) / 0.055) * sin(0.5 * TAU * u_gone.x) * u_look.z;
  }
  if (u_gone.y >= 0.0) {
    float share = clamp(u_gone.y / ${number(DEEP / 1000)}, 0.0, 1.0);
    // Once round, clockwise from the head, a tail behind it.
    float behind = fract(-0.25 + share * share * (3.0 - 2.0 * share) - atan(p.y * 0.78, p.x) / TAU);
    run = (exp(-6.0 * behind) + exp(-70.0 * (1.0 - behind))) * exp(-max(d, 0.0) / 0.045) * sin(0.5 * TAU * share);
  }
  return vec2(light, run);
}
`;

/** A grain of gold rising in it: where it is at time t, in book heights, and how strongly it is
    seen. Each life sets out from another place of the outline. Needs TAU and OUTLINE. */
export const GRAIN_OF_GOLD = `
float chanced(float n) { return fract(sin(n) * 43758.5453); }
uniform float u_rise; // how far the aura has lifted off, its grains with it
vec3 goldGrain(float i, float t, float reach) {
  float a = chanced(i * 12.9898 + 1.0), b = chanced(i * 78.233 + 2.0), c = chanced(i * 39.425 + 3.0);
  float age = t / (4.0 + 3.5 * b) + a;
  float life = floor(age);
  age -= life;
  float turn = fract(c + life * 0.618);
  vec2 way = vec2(cos(TAU * turn), sin(TAU * turn));
  vec2 from = way / max(abs(way.x) / AURA_BOOK.x, abs(way.y) / AURA_BOOK.y);
  vec2 at = from + way * reach * age * (0.55 + 0.6 * b) + vec2(0.014 * sin(age * 9.0 + c * TAU), -0.1 * age * age);
  at += vec2((c - 0.5) * 0.2, -(0.25 + 0.55 * b) - 0.25 * u_rise) * u_rise;
  return vec3(at, smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(0.6, 1.0, age)));
}
`;
