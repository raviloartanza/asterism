/**
 * The sky's programs (WebGL 2). Trails, heads, and dust are geometry moved in the vertex
 * shader and cut to shape by their distance from the edge, so they are smooth at 1 px without
 * multisampling. The haze is one shader on a small buffer. Every colour comes in premultiplied,
 * from the styles (sky.css). Where a star stands is reckoned as motion.ts says, and how far the
 * sunrise has paled it as sun.ts does.
 */
import { WAKE } from "./hand";
import { DIMS_IN, GATHER, REACHES, SPARK_LIFE } from "./laps";
import { RING_LASTS, WAVE_EASE, WAVE_LASTS, WAVE_LEAP } from "./sun";
import { COMES_UP, DRAWS, KNEE, SINKS, SOFT } from "./tail";

/** The segments of a trail's ribbon, and one more round its head. */
export const SEGMENTS = 32;
/** Sparks to a comet, and how many comets shed them at once. */
export const SPARKS = 240;
export const COMETS = 3;

const float = (value: number) => value.toFixed(4);

const HEAD = `#version 300 es
precision highp float;
precision highp int;
const float TAU = 6.28318531;
`;

const SCREEN = `
uniform vec2 u_res;
uniform float u_ratio; // canvas px to a CSS px
vec4 onScreen(vec2 px) { return vec4(px.x / u_res.x * 2.0 - 1.0, 1.0 - px.y / u_res.y * 2.0, 0.0, 1.0); }
`;

/** A lap's way and speed, as motion.ts has them. */
const LAPS = `
float lapWay(float s) { return s * s * (6.0 + s * (-8.0 + 3.0 * s)); }
float lapSpeed(float s) { return 6.75 * s * (1.0 - s) * (1.0 - s); }
`;

/** The light a lap lays down and how much of it is left (tail.ts). */
const TAIL = `
float capped(float x, float most) {
  if (most <= 0.0) return 0.0;
  if (x <= most * ${float(1 - KNEE)}) return x;
  if (x >= most * ${float(1 + KNEE)}) return most;
  float short_ = most * ${float(1 + KNEE)} - x;
  return most - short_ * short_ / (most * ${float(4 * KNEE)});
}
// The floor of light that holds a lit trail along its whole way, soft at its far end.
float held(float u) { return 0.45 * (1.0 - 0.6 * u) * (1.0 - smoothstep(0.85, 1.0, u)); }
// How much of the sinking of a comet's light is gone.
float sunk(float since, float length_) { return clamp((since - length_ + ${float(SINKS)}) / ${float(SINKS)}, 0.0, 1.0); }
`;

/** How much the sunrise leaves of a star (sun.ts): the middle pales first, and the faint. */
const PALE = `
uniform float u_sun, u_far; // 0 by night; and the pole to the farthest corner, canvas px
float paled(float away, float strength) {
  if (u_sun <= 0.0) return 1.0;
  float at = 0.14 + 0.4 * min(away, 1.0) + 0.3 * strength;
  return 1.0 - smoothstep(at - 0.13, at + 0.13, u_sun);
}
`;

/** Where a star is and what it is doing, for the trail and the head alike. */
const STAR = `${LAPS}${TAIL}${PALE}
layout(location = 0) in vec4 a_trail; // distance, head, sweep, width
layout(location = 1) in vec4 a_look;  // strength, hue, wash, seed
layout(location = 2) in vec4 a_move;  // pace, depth, -, flags
layout(location = 3) in vec4 a_lap;   // start, length, tail, until
uniform float u_time, u_surged, u_trailing, u_woken, u_level;
uniform vec2 u_origin, u_shift[3];
uniform float u_scale;
uniform vec4 u_pass[2]; // the light that goes with a race: distance, angle, start, length

// The light that goes round with a race: brightest where the pack is, a tail behind it.
float passing(float angle, float radius, float time, float scale) {
  float light = 0.0;
  for (int i = 0; i < 2; i++) {
    vec4 w = u_pass[i];
    if (w.w <= 0.0) continue;
    float s = (time - w.z) / w.w;
    if (s <= 0.0 || s >= 1.15) continue;
    float behind = mod(w.y + TAU * lapWay(min(s, 1.0)) - angle, TAU);
    float round_ = exp(-4.0 * behind) * step(behind, TAU * 0.5) + exp(-30.0 * (TAU - behind));
    float off = (radius - w.x) * scale / (260.0 * u_ratio);
    light = max(light, round_ * exp(-off * off) * smoothstep(0.0, 0.08, s) * (1.0 - smoothstep(0.85, 1.15, s)));
  }
  return light;
}
struct Star {
  float angle;   // where its head stands
  float lapping; // how far running a lap lights its head, 0 to 1
  float comet;
  float shown;   // whether it is there yet
  float swell;   // a comet gathering, and settling into its run
  float tremble;
  float flare;   // the flash as it sets off
  // Its light, back from the head (tail.ts): its own trail, and what a lap lays down.
  float own;     // how far its own trail reaches
  float boost;   // how far that is lit up
  float lap;     // how far the light of its lap is unrolled
  float front;   // how much of that still has light
  float kept;    // how bright it is
  float body;    // how much it is the trail of one that runs
  float tail;    // and the tail of a comet
  float reach;   // how far back anything of it is lit
};

Star star() {
  Star s;
  float run = a_lap.y > 0.0 ? clamp((u_time - a_lap.x) / a_lap.y, 0.0, 1.0) : 0.0;
  float surge = radians(25.0 + 45.0 * fract(a_look.w * 7.31));
  s.angle = a_trail.y + a_move.x * u_time + surge * u_surged + TAU * lapWay(run);
  s.lapping = 0.0;
  s.comet = 0.0;
  s.swell = 0.0;
  s.tremble = 0.0;
  s.flare = 0.0;
  // Drawn out by a surge of the sky, at most to twice its length.
  s.own = a_trail.z + capped(surge * u_trailing, a_trail.z);
  s.boost = 0.0;
  s.lap = 0.0;
  s.front = 0.0;
  s.kept = 0.0;
  s.body = 0.0;
  s.tail = 0.0;
  if (a_lap.y > 0.0 && u_time < a_lap.x + a_lap.y) {
    float since = u_time - a_lap.x;
    // A quieted one is itself again within a moment.
    float kept = 1.0 - smoothstep(0.0, ${float(DIMS_IN)}, u_time - a_lap.w);
    float up = clamp(since / ${float(COMES_UP)}, 0.0, 1.0);
    float gone = since > 0.0 ? a_move.x * since + TAU * lapWay(run) : 0.0;
    float body = mix(0.75, 1.0, smoothstep(0.0, 0.08, run));
    float running = body * kept;
    s.body = body;
    if (a_lap.z > 0.0) {
      // A comet gathers first (laps.ts, gatherOf): its trail draws in, and it swells and
      // trembles. Then it flares and runs, its tail unrolling from where it set out, and at
      // the last the light of the tail sinks from the far end to the head.
      float gathering = ${float(GATHER[0])} + ${float(GATHER[1] - GATHER[0])} * fract(a_look.w * 3.77);
      float drawing = clamp(1.0 + min(since, a_lap.w - a_lap.x) / gathering, 0.0, 1.0);
      float drawn = ${float(DRAWS)} * drawing * drawing;
      float g = clamp(1.0 + since / gathering, 0.0, 1.0);
      float lit = since < 0.0 ? g * g : 1.0 - smoothstep(0.0, 1.1, since);
      float gone_ = sunk(since, a_lap.y);
      s.swell = lit * kept;
      s.tremble = s.swell * (1.0 - smoothstep(0.0, 0.15, since));
      s.flare = smoothstep(0.0, 0.1, since) * (1.0 - smoothstep(0.1, 0.8, since)) * kept;
      // Its head is the last of it to go.
      s.lapping = since < 0.0 ? 0.75 * s.swell : running * (1.0 - smoothstep(0.45, 1.0, gone_));
      s.comet = s.lapping * smoothstep(0.0, 0.15, run);
      s.boost = 0.75 * lit * kept;
      s.own = s.own * (1.0 - drawn) + capped(gone, s.own * drawn);
      s.lap = capped(gone, a_lap.z);
      s.front = ${float(1 + SOFT)} * (1.0 - gone_ * gone_ * (3.0 - 2.0 * gone_));
      s.kept = kept * up;
      s.tail = body * smoothstep(0.0, 0.15, run);
    } else {
      // It flares as it is set off, and is itself again as it comes back into its place.
      float home = 1.0 - smoothstep(0.7, 1.0, run);
      s.lapping = smoothstep(0.0, 0.1, since) * running * home;
      // Three times its own at its fastest, and never too short to be seen.
      s.lap = capped(gone, min(max(3.0 * s.own, 1.3), 4.2)) * lapSpeed(max(run, ${float(1 / 3)}));
      s.front = ${float(1 + SOFT)};
      s.kept = kept * up * home;
    }
  }
  // Since the sky woke the trails grow out of the stars, the bright ones first; a star the
  // first paint did not show comes in with its turn.
  float late = 1.0 - a_look.x;
  float woken = u_woken * 1.9;
  float grown = smoothstep(late, late + 0.9, woken);
  s.own *= grown;
  s.lap *= grown;
  s.reach = max(s.own, s.lap * clamp(s.front, 0.0, 1.0));
  s.shown = mod(a_move.w, 2.0) > 0.5 ? 1.0 : smoothstep(late * 0.6, late * 0.6 + 0.5, woken);
  s.shown *= paled(a_trail.x * u_scale / u_far, a_look.x);
  return s;
}
`;

/** The calm kept round a text. */
export const HUSH = `
uniform vec4 u_hush[4]; // the texts: left, top, right, bottom
float hushed(vec2 px) {
  float open_ = 1.0;
  for (int i = 0; i < 4; i++) {
    if (u_hush[i].z <= u_hush[i].x) continue;
    vec2 d = max(max(u_hush[i].xy - px, px - u_hush[i].zw), 0.0);
    open_ *= smoothstep(0.0, 48.0 * u_ratio, length(d));
  }
  return open_;
}
`;

/**
 * The light that goes out over all the sky after the gilding, and the quick ring of a later
 * opening: a bright edge with a soft wake, 220 px together, from the book's edge past the
 * window's corner, setting out fast (sun.ts, frontShare). What it has passed is told how long
 * ago.
 */
const WAVE = `
uniform vec4 u_book;    // the closed book's middle and half its size, canvas px
// Seconds since it set out (below 0, none), how far it goes and how long that takes, and how
// strong it is: 1, or a third for the quick ring.
uniform vec4 u_wave;
// How far out from the book's edge a place lies, on rings of the book's own proportion: a ripple
// and no box.
float fromBook(vec2 px) {
  return length((px - u_book.xy) * vec2(1.0, u_book.z / u_book.w)) - u_book.z;
}
float waved(float d) {
  if (u_wave.x < 0.0) return 0.0;
  float share = 1.0 - pow(1.0 - clamp(u_wave.x / u_wave.z, 0.0, 1.0), ${float(WAVE_EASE)});
  float q = (d - share * u_wave.y) / u_ratio;
  float x = q > 0.0 ? q / 30.0 : q / 100.0;
  // It thins out toward the edges of its way.
  return exp(-x * x) * u_wave.w * (1.0 - 0.45 * share * share);
}
// Seconds since the front passed a place this far from the book; below 0, not yet.
float sincePassed(float d) {
  if (u_wave.x < 0.0) return -1.0;
  return u_wave.x - u_wave.z * (1.0 - pow(1.0 - clamp(d / u_wave.y, 0.0, 1.0), ${float(1 / WAVE_EASE)}));
}
`;

const LIGHTS = `${WAVE}${HUSH}`;

/** Where the hand has passed: lit, and pushed after it. */
const HAND = `
uniform vec4 u_wake[${WAKE}]; // place, push, canvas px
uniform float u_glow[${WAKE}];
uniform float u_reach, u_awake;
float touched(vec2 at, out vec2 push) {
  push = vec2(0.0);
  if (u_awake < 0.5) return 0.0;
  float dark = 1.0, weight = 0.0, most = 0.0;
  for (int i = 0; i < ${WAKE}; i++) {
    if (u_glow[i] <= 0.0) continue;
    vec2 from = at - u_wake[i].xy;
    float near = max(0.0, 1.0 - dot(from, from) / (u_reach * u_reach));
    // The light spreads a little farther than the push.
    dark *= 1.0 - near * sqrt(near) * u_glow[i];
    near *= near;
    if (i == 0) continue;
    float firm = near * length(u_wake[i].zw);
    push += u_wake[i].zw * firm;
    weight += firm;
    most = max(most, near);
  }
  // The way the hand went, the fresh of it counting most, on a bell round its path: many
  // places added up leave no crease.
  push *= most * (2.0 - most) / max(weight, 0.001);
  return 1.0 - dark;
}
`;

/**
 * One instance to a star: a ribbon along the way it has come, brightest at the star, thinner
 * and fainter to its end, with the small unevenness of light on film, fixed where on the sky
 * it was taken. Where it runs a lap, the light of the lap lies over its own trail, and each
 * place shows the brighter of the two (tail.ts, lightAt).
 */
export const TRAILS = {
  vertex: `${HEAD}${SCREEN}${STAR}${LIGHTS}${HAND}
uniform vec4 u_ink[4], u_lit, u_gold;
uniform float u_lift;
out vec4 v_color;
out float v_across, v_along, v_half, v_angle, v_glow, v_soft;
flat out float v_seed;

void main() {
  int k = gl_VertexID >> 1;
  float side = float(gl_VertexID & 1) * 2.0 - 1.0;
  Star s = star();
  int depth = int(a_move.y);
  float radius = a_trail.x * u_scale;
  // The great wave: it flares, and leaps a little ahead for good (sky.ts, WAVE_LEAP).
  vec2 stood = u_origin + u_shift[depth] + radius * vec2(cos(s.angle), sin(s.angle));
  float away = u_wave.x < 0.0 ? 0.0 : fromBook(stood);
  float since = sincePassed(away);
  // Near a text it stays as it is, so that the text stands clear.
  float flashed = since > 0.0 ? smoothstep(0.0, 0.08, since) * exp(-2.6 * since) * u_wave.w * hushed(stood) : 0.0;
  if (u_wave.w > 0.9)
    s.angle += ${float(WAVE_LEAP)} * radians(25.0 + 45.0 * fract(a_look.w * 7.31)) * lapWay(clamp(since / 0.7, 0.0, 1.0));
  float arc = max(radius * s.reach, 1.0);
  float base = 0.5 * a_trail.w * mix(1.0, u_lift, 0.5);
  float halfOwn = max(base * (1.0 + 0.6 * s.boost), 1.1 * s.boost) * u_ratio;
  float halfLap = max(base * (1.0 + 0.6 * s.body + 0.5 * s.tail), 1.1 * s.body + 1.8 * s.tail) * u_ratio;
  float lapHeld = s.kept * (1.0 - smoothstep(s.front - ${float(SOFT)}, s.front, 0.0));
  float half0 = mix(halfOwn, max(halfOwn, halfLap), lapHeld);
  // The brighter ones glow a little along their way, and one that runs, more.
  float glowOwn = mix(0.3 * smoothstep(0.45, 1.0, mix(a_look.x, 1.0, s.boost)), 0.55, s.boost);
  float glowLap = 0.55 + 0.4 * s.tail;
  float margin = (glowOwn > 0.0 || lapHeld > 0.0 ? 4.0 + 10.0 * s.tail * lapHeld : 0.75) * u_ratio;

  // The first pair lies beyond the head, for its round end.
  float u = k == 0 ? -(half0 + margin) / arc : float(k - 1) / ${SEGMENTS.toFixed(1)};
  float along = clamp(u, 0.0, 1.0);
  float d = along * s.reach;
  float angle = s.angle - s.reach * u;
  vec2 way = vec2(cos(angle), sin(angle));
  vec2 at = u_origin + u_shift[depth] + radius * way;
  at += 1.7 * s.tremble * (1.0 - along) * u_ratio * vec2(sin(u_time * 47.0 + a_look.w * 40.0), sin(u_time * 59.0 + a_look.w * 23.0));

  vec2 push;
  float light = touched(at, push);

  // Its own trail: bright at the star and gone at the end; lit by the hand, held all along.
  float a0 = min(d / max(s.own, 0.0001), 1.0);
  float fade = pow(1.0 - a0, mix(1.35, 1.0, s.boost));
  fade = mix(fade, max(fade, held(a0)), max(light, 0.5 * s.boost));
  float peak = 0.05 + 0.8 * mix(a_look.x, 1.0, s.boost);
  peak = mix(min(1.0, peak * u_lift), 1.0, s.boost);
  vec4 own = u_ink[int(a_look.y)] * peak;
  own = mix(own, u_lit, light);
  // A trail the pack of a race goes by lights up for a moment.
  float passed = passing(angle, a_trail.x, u_time, u_scale) * (1.0 - s.lapping);
  own = mix(own, u_lit, 0.8 * passed);
  fade = max(fade, 0.55 * passed * (1.0 - 0.6 * a0));

  // The light of a lap: near white at the head, warming toward its end, and warmer as it sinks.
  float l = min(d / max(s.lap, 0.0001), 1.0);
  float ends = 1.0 - smoothstep(0.85, 1.0, l);
  float sinking = 1.0 - smoothstep(s.front - ${float(SOFT)}, s.front, l);
  float lapFade = 1.0 - l;
  lapFade = mix(lapFade, max(lapFade, held(l)), max(light, 0.5 * smoothstep(0.0, 0.6, s.lap))) * ends;
  lapFade *= sinking * s.kept * step(0.0001, s.lap);
  vec4 lap = mix(u_ink[int(a_look.y)], u_lit, light);
  lap = mix(lap, u_lit, 0.85 * s.tail * (1.0 - smoothstep(0.0, 0.25, l)));
  lap = mix(lap, u_gold, 0.8 * s.tail * smoothstep(0.05, 0.7, l));
  lap = mix(lap, u_gold, s.tail * (1.0 - sinking));

  float gold = max(waved(away), flashed);
  own = mix(own, u_gold, gold);
  lap = mix(lap, u_gold, gold);
  fade = max(fade, 0.5 * flashed * (1.0 - 0.6 * a0));

  // How much of the place is the lap's.
  float w = sinking * s.kept * ends * step(d, s.lap);
  // A comet's tail thins away to a hair.
  float thin = halfOwn * (1.0 - 0.55 * a0);
  float half_ = mix(thin, max(thin, halfLap * (1.0 - mix(0.55, 0.85, s.tail) * l)), w) * (1.0 + 0.6 * light);
  float reach = half_ + margin;
  vec2 px = at + push + way * side * reach;

  float open_ = hushed(px);
  float seen = u_level * s.shown * mix(mix(0.5, 0.15, max(s.boost, w)), 1.0, open_);
  v_color = max(own * fade * step(d, s.own), lap * lapFade) * seen;

  v_across = side * reach;
  v_along = u * arc;
  v_half = half_;
  v_angle = angle;
  v_glow = mix(glowOwn, glowLap, w) * (1.0 - 0.6 * along);
  v_soft = mix(2.4, 2.4 + 1.2 * s.tail + 4.0 * s.tail * l, w);
  v_seed = a_look.w;
  gl_Position = onScreen(px);
}`,
  fragment: `${HEAD}
uniform float u_ratio;
in vec4 v_color;
in float v_across, v_along, v_half, v_angle, v_glow, v_soft;
flat in float v_seed;
out vec4 color;
void main() {
  // Round at the head, where the line begins.
  float across = v_along < 0.0 ? length(vec2(v_along, v_across)) : abs(v_across);
  float line = clamp(v_half + 0.5 - across, 0.0, 1.0) * min(1.0, 2.0 * v_half);
  float soft = across / (v_soft * u_ratio);
  float halo = v_glow * exp(-soft * soft);
  // Light on film is never quite even: thinner and thicker along the way, where it was taken.
  float film = 1.0 + 0.24 * sin(v_angle * 29.0 + v_seed * 40.0) * sin(v_angle * 71.0 + v_seed * 11.0)
    + 0.12 * sin(v_angle * 167.0 + v_seed * 7.0);
  color = clamp(v_color * (line + halo * (1.0 - line)) * film, 0.0, 1.0);
}`,
};

/**
 * The star at the head: a small bright point with a fine glow, the few brightest with a cross
 * of two thin rays.
 */
export const HEADS = {
  vertex: `${HEAD}${SCREEN}${STAR}${LIGHTS}${HAND}
uniform vec4 u_ink[4], u_lit, u_gold;
uniform float u_twinkle, u_lift;
out vec4 v_color;
out vec2 v_at;
flat out float v_core, v_halo, v_rays;

void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  Star s = star();
  float angle = s.angle;
  vec2 centre = u_origin + u_shift[int(a_move.y)];
  float radius = a_trail.x * u_scale;
  float away = u_wave.x < 0.0 ? 0.0 : fromBook(centre + radius * vec2(cos(angle), sin(angle)));
  float since = sincePassed(away);
  float flashed = since > 0.0 ? smoothstep(0.0, 0.08, since) * exp(-2.6 * since) * u_wave.w : 0.0;
  if (u_wave.w > 0.9)
    angle += ${float(WAVE_LEAP)} * radians(25.0 + 45.0 * fract(a_look.w * 7.31)) * lapWay(clamp(since / 0.7, 0.0, 1.0));
  vec2 at = centre + radius * vec2(cos(angle), sin(angle));
  flashed *= hushed(at);
  at += 1.7 * s.tremble * u_ratio * vec2(sin(u_time * 47.0 + a_look.w * 40.0), sin(u_time * 59.0 + a_look.w * 23.0));
  vec2 push;
  float light = touched(at, push);
  float strength = mix(a_look.x, 1.0, s.lapping);
  float passed = passing(angle, a_trail.x, u_time, u_scale);
  float core = (0.5 + pow(strength, 1.4)) * (1.0 + 0.6 * s.lapping + 1.5 * s.comet + 1.4 * s.swell + 1.0 * s.flare
    + 0.9 * flashed + 0.3 * light + 0.3 * passed) * u_ratio;
  float halo = (2.0 + 5.0 * strength * strength) * (1.0 + 0.9 * s.lapping + 3.2 * s.comet + 2.4 * s.swell + 3.0 * s.flare
    + 1.8 * flashed + 0.3 * light + 0.5 * passed) * u_ratio;
  float rays = a_move.w >= 2.0 ? (8.0 + 12.0 * a_look.x) * u_ratio : 0.0;
  // Its rays open: as it sets off, and as the great wave passes it.
  rays = max(rays, (32.0 * s.comet + 26.0 * s.swell * s.swell + 56.0 * s.flare + (14.0 + 16.0 * a_look.x) * flashed) * u_ratio);

  // Each star brightens and dims in its own time.
  float wave = sin(u_time * (1.1 + 2.3 * fract(a_look.w * 5.7)) + a_look.w * 40.0);
  float twinkle = 1.0 - u_twinkle * pow(max(wave, 0.0), 3.0) * (1.0 - s.lapping);
  float peak = min(1.0, (0.16 + 0.84 * strength) * u_lift);
  vec4 ink = u_ink[int(a_look.y)];
  vec4 own = mix(mix(ink * peak * twinkle, u_lit, light), u_lit, 0.8 * passed);
  // A comet's head burns near white, whatever star it was.
  own = mix(own, u_lit, max(max(0.6 * s.swell, s.flare), 0.8 * s.comet));
  float gold = max(waved(away), flashed);
  own = mix(own, u_gold, gold);
  float seen = u_level * s.shown * mix(mix(0.5, 0.15, s.lapping), 1.0, hushed(at));
  v_color = own * seen;

  v_core = core;
  v_halo = halo;
  v_rays = rays;
  float reach = max(core + 1.5 * u_ratio, max(v_halo * 1.4, v_rays));
  v_at = corner * reach;
  gl_Position = onScreen(at + push + v_at);
}`,
  fragment: `${HEAD}
uniform float u_ratio;
in vec4 v_color;
in vec2 v_at;
flat in float v_core, v_halo, v_rays;
out vec4 color;
float ray(float along, float across) {
  float thin = across / (0.6 * u_ratio);
  float out_ = max(0.0, 1.0 - abs(along) / v_rays);
  return exp(-thin * thin) * out_ * out_;
}
void main() {
  float d = length(v_at);
  float light = clamp(v_core + 0.5 - d, 0.0, 1.0);
  if (v_halo > 0.0) {
    float soft = d / (0.62 * v_halo);
    light += (1.0 - light) * 0.42 * exp(-soft * soft);
  }
  if (v_rays > 0.0) light += (1.0 - light) * 0.8 * min(1.0, ray(v_at.x, v_at.y) + ray(v_at.y, v_at.x));
  color = v_color * light;
}`,
};

/** How bright the arms of the dust lie at a place, `t` seconds on: a pattern that turns once in
    about four minutes, so the dust runs through it and never winds it up. */
const ARMS = `
float arms(float r, float theta, float t) {
  float out_ = log(r / 400.0);
  float p = theta - t * TAU / 240.0;
  float warp = 0.45 * sin(r * 0.007 + 1.7 * sin(2.0 * p + 0.7)) + 0.2 * sin(r * 0.019 - 3.0 * p);
  float two = 0.5 + 0.5 * cos(2.0 * p + 4.2 * out_ + 1.4 * warp);
  float three = 0.5 + 0.5 * cos(3.0 * (theta - t * TAU / 330.0) + 7.5 * out_ + 1.3 - warp);
  return pow(two, 2.6) * (0.74 + 0.26 * three) + 0.12 * three * three;
}
`;

/** How far the hand has pushed and turned what lies at a place. */
const SHOVE = `
uniform vec4 u_push[${WAKE}]; // place, push, canvas px
uniform float u_reach, u_awake;
vec2 shoved(vec2 px) {
  if (u_awake < 0.5) return vec2(0.0);
  vec2 push = vec2(0.0);
  float weight = 0.0, most = 0.0;
  vec2 round_ = vec2(0.0);
  for (int i = 1; i < ${WAKE}; i++) {
    float strong = length(u_push[i].zw);
    if (strong <= 0.0) continue;
    vec2 from = px - u_push[i].xy;
    float near = max(0.0, 1.0 - dot(from, from) / (u_reach * u_reach));
    near *= near;
    float firm = near * strong;
    push += u_push[i].zw * firm;
    // Turned about the place it was pushed from.
    round_ += vec2(-from.y, from.x) / u_reach * firm * strong;
    weight += firm;
    most = max(most, near);
  }
  float share = most * (2.0 - most) / max(weight, 0.001);
  return (push + round_ * 1.6) * share;
}
`;

/** A gathering comet draws the dust round it in, in a small spiral (laps.ts, drawnIn). */
const DRAWN = `
uniform vec4 u_gather[${COMETS}]; // place, how strongly, canvas px
float gathered(inout vec2 px) {
  float held = 0.0;
  for (int i = 0; i < ${COMETS}; i++) {
    float pull = u_gather[i].z;
    if (pull <= 0.0) continue;
    vec2 from = px - u_gather[i].xy;
    float near = 1.0 - length(from) / (${float(REACHES)} * u_ratio);
    if (near <= 0.0) continue;
    float firm = pull * smoothstep(0.0, 0.45, near);
    float turn = firm * (1.4 + 3.2 * near);
    float c = cos(turn), s = sin(turn);
    px = u_gather[i].xy + mat2(c, s, -s, c) * from * (1.0 - 0.8 * firm);
    held = max(held, firm);
  }
  return held;
}
`;

/**
 * The dust: the finest stars, clockwise round the book, faster near and slower far, thick in
 * the arms. The hand pushes and turns it.
 */
export const DUST = {
  vertex: `${HEAD}${SCREEN}${ARMS}${LIGHTS}${PALE}${SHOVE}${DRAWN}
layout(location = 0) in vec4 a_grain; // distance, turn, size, seed
uniform vec2 u_origin, u_shift;
uniform float u_scale, u_time, u_level, u_woken;
uniform vec4 u_tone, u_glint, u_gold;
out vec4 v_color;
out float v_size;

void main() {
  float r = a_grain.x;
  float theta = a_grain.y + TAU / 90.0 * pow(400.0 / r, 0.85) * u_time;
  float thick = arms(r, theta, u_time);
  vec2 px = u_origin + u_shift + r * u_scale * vec2(cos(theta), sin(theta));
  px += shoved(px) * (0.6 + 0.8 * fract(a_grain.w * 7.7));
  float held = gathered(px);
  float gold = 0.0;
  if (u_wave.x >= 0.0) {
    // The great wave drives it outward, and it swirls back; the quick ring only gilds it.
    vec2 out_ = px - u_book.xy;
    float since = sincePassed(fromBook(px));
    gold = waved(fromBook(px));
    if (since > 0.0 && u_wave.w > 0.9) {
      vec2 way = normalize(out_ + 0.001);
      float push = since / 0.16 * exp(1.0 - since / 0.16);
      float swirl = since / 0.3 * exp(1.0 - since / 0.3);
      px += u_ratio * (way * 34.0 * push + vec2(-way.y, way.x) * 26.0 * swirl) * (0.5 + fract(a_grain.w * 5.3));
      gold = max(gold, exp(-2.2 * since) * 0.7);
    }
  }

  // Most of the grains are there where the arm is thick: few between the arms. What a comet
  // draws in is there.
  float there = smoothstep(-0.08, 0.08, thick * 1.3 + 0.1 - fract(a_grain.w * 3.17));
  there = max(there, held);
  float own = fract(a_grain.w * 91.7);
  float seen = there * u_level * smoothstep(0.1, 0.9, u_woken) * (1.0 - smoothstep(1500.0, 2200.0, r))
    * mix(0.35, 1.0, hushed(px)) * paled(r * u_scale / u_far, 0.4 * a_grain.z);
  float size = (0.45 + 0.8 * a_grain.z) * u_ratio;
  v_color = mix(u_tone, u_glint, step(0.6, fract(a_grain.w * 13.3))) * (0.55 + 0.45 * own * own)
    * (0.45 + 0.75 * thick) * seen;
  // In the arms a few burn as the young stars of a galaxy do.
  float young = step(0.975, own) * smoothstep(0.35, 0.8, thick);
  v_color = min(v_color * (1.5 + 1.5 * young), 1.0);
  size *= 1.0 + 0.7 * young;
  // Drawn in, it burns brighter.
  v_color = min(v_color + u_glint * (0.6 * held * seen), 1.0);
  size *= 1.0 + 0.6 * held;
  v_color = mix(v_color, u_gold * there, gold);
  v_size = size;
  gl_PointSize = size + 1.5;
  gl_Position = onScreen(px);
  if (seen <= 0.002) gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
}`,
  fragment: `${HEAD}
in vec4 v_color;
in float v_size;
out vec4 color;
void main() {
  float off = length(gl_PointCoord - 0.5) * (v_size + 1.5);
  color = v_color * clamp(v_size * 0.5 + 0.5 - off, 0.0, 1.0);
}`,
};

/** Sparks of dust a comet sheds: born at its head, and, as the light of its tail sinks, along
    what is still lit; left where they were born, and cooling into the dust as they go out. */
export const SHED = {
  vertex: `${HEAD}${SCREEN}${LAPS}${TAIL}
uniform vec2 u_origin, u_shift[3];
uniform float u_time, u_level;
uniform vec4 u_comet[${COMETS}]; // radius px, head before the sky turned, pace, depth
uniform vec4 u_run[${COMETS}];   // start, length, until, tail
uniform vec4 u_color, u_tone;
out vec4 v_color;
out float v_size;

float chance(float n) { return fract(sin(n * 12.9898) * 43758.5453); }

void main() {
  int which = gl_VertexID / ${SPARKS};
  float i = float(gl_VertexID - which * ${SPARKS});
  vec4 comet = u_comet[which];
  vec4 run = u_run[which];
  const float LIFE = ${float(SPARK_LIFE)};
  float age = mod(u_time + i * LIFE / ${SPARKS.toFixed(1)}, LIFE);
  float born = u_time - age;
  float since = born - run.x;
  float share = since / max(run.y, 0.001);
  // Shed where there is light (tail.ts, sparkAt): at the head, and as the light sinks, along
  // what is still lit, ever fainter.
  float gone = sunk(since, run.y);
  float strength = (1.0 - gone * gone * (3.0 - 2.0 * gone)) * clamp(since / ${float(COMES_UP)}, 0.0, 1.0)
    * (1.0 - smoothstep(0.0, ${float(DIMS_IN)}, born - run.z));
  if (run.y <= 0.0 || share <= 0.0 || share >= 1.0 || strength <= 0.0) {
    gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
    return;
  }
  float seed = chance(float(gl_VertexID) + floor((u_time + i * LIFE / ${SPARKS.toFixed(1)}) / LIFE) * 71.0);
  float angle = comet.y + comet.z * born + TAU * lapWay(share);
  if (gone > 0.0 && chance(seed + 5.3) < 0.75) {
    float lap = capped(comet.z * since + TAU * lapWay(share), run.w);
    float front = ${float(1 + SOFT)} * (1.0 - gone * gone * (3.0 - 2.0 * gone));
    angle -= chance(seed + 7.1) * 0.9 * lap * min(1.0, front);
  }
  // Thrown off to both sides, the further the longer it has been loose.
  float radius = comet.x + (seed - 0.5) * (5.0 + 52.0 * age) * u_ratio;
  // Loose, they drift on with the sky, never back.
  float ahead = chance(seed + 1.7) * age * 0.05;
  vec2 px = u_origin + u_shift[int(comet.w)] + radius * vec2(cos(angle + ahead), sin(angle + ahead));
  float left = 1.0 - age / LIFE;
  // Gold as it leaves, the dust's own colour as it falls back into it.
  vec4 own = mix(u_tone, u_color, left * left);
  v_color = min(own * left * (0.6 + lapSpeed(clamp(share, 0.05, 0.9))) * 1.25, 1.0)
    * strength * (1.0 - smoothstep(0.0, ${float(DIMS_IN)}, u_time - run.z)) * u_level;
  v_size = (1.0 + 2.8 * pow(chance(seed + 3.1), 2.0) * left) * u_ratio;
  gl_PointSize = v_size + 1.5;
  gl_Position = onScreen(px);
}`,
  fragment: DUST.fragment,
};

/** The flash where a race sets off: a small light and one ring that leaves it. */
export const FLASH = {
  vertex: `${HEAD}${SCREEN}
uniform vec3 u_at; // place, strength
out vec2 v_off;
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  v_off = corner * 72.0 * u_ratio;
  gl_Position = onScreen(u_at.xy + v_off);
}`,
  fragment: `${HEAD}
uniform vec3 u_at;
uniform float u_ratio;
uniform vec4 u_color;
in vec2 v_off;
out vec4 color;
void main() {
  float d = length(v_off) / u_ratio;
  float core = exp(-pow(d / 10.0, 2.0)) + 0.35 * exp(-pow(d / 34.0, 2.0));
  float ring = exp(-pow((d - 10.0 - 54.0 * (1.0 - u_at.z)) / 3.0, 2.0));
  color = u_color * min(1.0, core + 0.7 * ring) * u_at.z;
}`,
};

/** Value noise read from a square of chance: four numbers at once; and three sizes of it, one
    over another, so that no shape of the haze has a smooth edge. */
const NOISE = `
uniform sampler2D u_grain;
vec4 noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return texture(u_grain, (i + f + 0.5) / 256.0);
}
float layered(vec2 p) { return 0.55 * noise(p).x + 0.3 * noise(p * 2.07 + 17.0).y + 0.15 * noise(p * 4.3 + 5.0).z; }
`;

const COVER = `${HEAD}
void main() {
  gl_Position = vec4(vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0, 0.0, 1.0);
}`;

/**
 * How thick the haze lies at each place, on the small buffer: the same arms as the dust, broken
 * into clouds that turn with them.
 */
export const HAZE = {
  vertex: COVER,
  fragment: `${HEAD}${NOISE}${ARMS}
uniform vec2 u_small, u_res, u_origin;
uniform float u_scale, u_ratio, u_time, u_coarse;
out vec4 color;

void main() {
  // The canvas pixel this one of the small buffer stands for, from the top left.
  vec2 px = vec2(gl_FragCoord.x, u_small.y - gl_FragCoord.y) * (u_res / u_small);
  vec2 v = (px - u_origin) / u_scale;
  float r = max(length(v), 1.0);
  float theta = atan(v.y, v.x);
  // The clouds of it turn as one piece with the arms, so that nothing is wound up.
  float a = -u_time * TAU / 240.0;
  vec2 q = vec2(cos(a) * v.x - sin(a) * v.y, sin(a) * v.x + cos(a) * v.y) / u_coarse;
  float t = u_time * 0.01;
  float torn = layered(q / 190.0 + t) - 0.5;
  float thick = arms(r * (1.0 + 0.22 * torn), theta + 0.45 * (layered(q / 150.0 + vec2(31.0, 7.0) - t) - 0.5), u_time);
  // Drawn out as the arms lie: long streaks, fine across, and darker lanes between them.
  float out_ = log(r / 400.0);
  float turned = theta - u_time * TAU / 240.0 + 2.1 * out_;
  vec2 ring = vec2(cos(turned), sin(turned));
  float streak = layered(ring * 3.0 + out_ * vec2(11.0, 6.0) / u_coarse + t);
  float lane = layered(ring * 5.0 - out_ * vec2(17.0, -23.0) / u_coarse + 41.0 - t);
  float grain = noise(q / 14.0 + t * 4.0).z;
  float d = thick * (0.1 + 2.3 * smoothstep(0.3, 0.72, streak)) * (1.0 - 0.75 * smoothstep(0.5, 0.72, lane))
    * (0.6 + 0.8 * grain) + 0.06 * smoothstep(0.55, 0.8, streak);
  d *= smoothstep(330.0, 560.0, r) * (1.0 - 0.7 * smoothstep(1100.0, 2100.0, r));
  color = vec4(clamp(d, 0.0, 1.0), noise(q / 420.0 + 13.0).w, 0.0, 1.0);
}`,
};

/** The small buffer laid over the plate, coloured and dithered so that no step shows: the haze,
    the light behind the book, and the great wave. */
export const LAY = {
  vertex: COVER,
  fragment: `${HEAD}
uniform float u_ratio;
uniform vec4 u_gold, u_ivory;
uniform float u_night; // how much of the night is on the screen
${WAVE}${HUSH}
uniform sampler2D u_mist, u_was;
uniform float u_new; // how far the buffer of this step has taken over from the one before, 0 to 1
uniform vec2 u_res;
uniform vec4 u_low, u_mid, u_high; // the colours at its thinnest and thickest
uniform vec4 u_light; // the light behind the book
uniform vec4 u_at;    // its middle and reach, px from the bottom left, and how much of it
out vec4 color;
void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  vec2 found = texture(u_mist, uv).rg;
  if (u_new < 1.0) found = mix(texture(u_was, uv).rg, found, u_new);
  float d = found.r;
  vec4 tone = mix(mix(u_low, u_mid, smoothstep(0.05, 0.5, d)), u_high,
    smoothstep(0.45, 1.0, d) * smoothstep(0.3, 0.7, found.g));
  vec4 laid = tone * d;
  // Under the haze, falling off as the styles' light does (sky.css).
  float far = length(gl_FragCoord.xy - u_at.xy) / u_at.z;
  float glow = far < 0.36 ? mix(1.0, 0.55, clamp((far - 0.08) / 0.28, 0.0, 1.0))
    : mix(0.55, 0.0, clamp((far - 0.36) / 0.32, 0.0, 1.0));
  color = laid + u_light * glow * u_at.w * (1.0 - laid.a);
  if (u_wave.x >= 0.0) {
    // The light itself on the sky: a bright front, and a golden glow that stays a moment.
    vec2 px = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y);
    float d = fromBook(px);
    float since = sincePassed(d);
    float glow = since > 0.0 && d > 0.0 ? smoothstep(0.0, 0.2, since) * exp(-1.5 * since) * u_wave.w : 0.0;
    // All gone by the time the wave is told no more: it fades, and does not vanish.
    float lasts = u_wave.w > 0.9 ? ${float(WAVE_LASTS)} : ${float(RING_LASTS)};
    glow *= 1.0 - smoothstep(0.6 * lasts, lasts, u_wave.x);
    float front = waved(d);
    // Its edge is white hot, and rays run through its wake, so that it is light and no paint.
    float rim = pow(front / max(u_wave.w, 0.001), 8.0) * u_wave.w;
    vec2 from = px - u_book.xy;
    float around = atan(from.y, from.x);
    float rays = 0.86 + 0.3 * sin(around * 13.0 + 1.3) * sin(around * 29.0 + 4.1) * sin(around * 7.0 + 0.4);
    float shown = u_night * mix(0.45, 1.0, hushed(px)) * step(0.0, d);
    vec3 warm = mix(u_gold.rgb, u_ivory.rgb, 0.35) * vec3(1.1, 0.98, 0.78);
    vec3 light = (u_gold.rgb * (0.3 * front + 0.22 * glow) * rays + warm * 0.55 * rim) * shown;
    color += vec4(light, max(light.r, light.g) * 0.55) * (1.0 - color.a * 0.5);
  }
  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  color = max(color + (dither - 0.5) / 255.0 * step(0.0005, color.a), 0.0);
  // Where there is nothing, nothing is laid: the empty sky costs no more.
  if (color.a < 0.002) discard;
}`,
};
