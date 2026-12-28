/**
 * The sky's programs (WebGL 2). Trails, heads, and dust are geometry moved in the vertex
 * shader and cut to shape by their distance from the edge, so they are smooth at 1 px without
 * multisampling. The haze is one shader on a small buffer, and the book's aura (aura-shader.ts)
 * is drawn in the same one. Every colour comes in premultiplied, from the styles (sky.css).
 * Where a star stands is reckoned as motion.ts says, and how far the sunrise has paled it as
 * sun.ts does.
 */
import { FIELD, GRAIN_OF_GOLD, NOISE, OUTLINE, STANDS } from "./aura-shader";
import { WAKE } from "./hand";

/** The segments of a trail's ribbon, and one more round its head. */
export const SEGMENTS = 32;
/** Sparks to a comet, and how many comets shed them at once. */
export const SPARKS = 160;
export const COMETS = 3;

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
const STAR = `${LAPS}${PALE}
layout(location = 0) in vec4 a_trail; // distance, head, sweep, width
layout(location = 1) in vec4 a_look;  // strength, hue, wash, seed
layout(location = 2) in vec4 a_move;  // pace, depth, -, flags
layout(location = 3) in vec4 a_lap;   // start, length, tail, until
uniform float u_time, u_surged, u_stretch, u_woken, u_level;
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
  float lapping; // how far running a lap lights it up, 0 to 1
  float comet;
  float sweep;   // how far its trail reaches back
  float shown;   // whether it is there yet
};

Star star() {
  Star s;
  float run = a_lap.y > 0.0 ? clamp((u_time - a_lap.x) / a_lap.y, 0.0, 1.0) : 0.0;
  s.angle = a_trail.y + a_move.x * u_time + radians(25.0 + 45.0 * fract(a_look.w * 7.31)) * u_surged
    + TAU * lapWay(run);
  s.lapping = 0.0;
  s.comet = 0.0;
  float sweep = a_trail.z * (1.0 + u_stretch);
  if (a_lap.y > 0.0 && u_time < a_lap.x + a_lap.y) {
    // It flares as it is set off, and is itself again as it comes back into its place.
    float kept = 1.0 - smoothstep(0.0, 0.9, u_time - a_lap.w);
    s.lapping = mix(0.75, 1.0, smoothstep(0.0, 0.08, run)) * (1.0 - smoothstep(0.7, 1.0, run)) * kept;
    if (a_lap.z > 0.0) {
      s.comet = s.lapping * smoothstep(0.0, 0.15, run);
      sweep = mix(sweep, a_lap.z, smoothstep(0.0, 0.3, run) * (1.0 - smoothstep(0.65, 1.0, run)) * kept);
    } else {
      // Three times its own at its fastest, and never too short to be seen.
      sweep = mix(sweep, min(max(3.0 * sweep, 1.3), 4.2), clamp(lapSpeed(run), 0.0, 1.0) * kept);
    }
  }
  // Since the sky woke the trails grow out of the stars, the bright ones first; a star the
  // first paint did not show comes in with its turn.
  float late = 1.0 - a_look.x;
  float woken = u_woken * 1.9;
  s.sweep = sweep * smoothstep(late, late + 0.9, woken);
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

/** The light that runs out over the stars after the gilding, and the calm kept round a text. */
const LIGHTS = `
uniform vec4 u_book;    // the closed book's middle and half its size, canvas px
uniform float u_front;  // how far from the book's edge the light has come; below 0, none
float waved(vec2 px) {
  if (u_front < 0.0) return 0.0;
  vec2 d = abs(px - u_book.xy) - u_book.zw;
  float q = (length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - u_front) / (80.0 * u_ratio);
  return exp(-2.0 * q * q);
}
${HUSH}`;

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
 * it was taken.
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
  float arc = max(radius * s.sweep, 1.0);
  float strength = mix(a_look.x, 1.0, s.lapping);
  float half0 = max(0.5 * a_trail.w * mix(1.0, u_lift, 0.5) * (1.0 + 0.6 * s.lapping + 0.5 * s.comet), 1.1 * s.lapping + 1.3 * s.comet) * u_ratio;
  // The brighter ones glow a little along their way, and one that runs, more.
  float glow = mix(0.3 * smoothstep(0.45, 1.0, strength), 0.55, s.lapping) + 0.25 * s.comet;
  float margin = (glow > 0.0 ? 4.0 + 10.0 * s.comet : 0.75) * u_ratio;

  // The first pair lies beyond the head, for its round end.
  float u = k == 0 ? -(half0 + margin) / arc : float(k - 1) / ${SEGMENTS.toFixed(1)};
  float along = clamp(u, 0.0, 1.0);
  // A comet's tail thins away to a hair.
  float half_ = half0 * (1.0 - mix(0.55, 0.85, s.comet) * along);
  float angle = s.angle - s.sweep * u;
  vec2 way = vec2(cos(angle), sin(angle));
  vec2 at = u_origin + u_shift[depth] + radius * way;

  vec2 push;
  float light = touched(at, push);
  half_ *= 1.0 + 0.6 * light;
  float reach = half_ + margin;
  vec2 px = at + push + way * side * reach;

  // Bright at the star and gone at the end; lit by the hand, or running, held all along.
  float fade = pow(max(1.0 - u, 0.0), mix(1.35, 1.0, s.lapping));
  fade = mix(fade, max(fade, 0.45 * (1.0 - 0.6 * along)), max(light, 0.5 * s.lapping));
  float peak = 0.05 + 0.8 * strength;
  peak = mix(min(1.0, peak * u_lift), 1.0, s.lapping);
  vec4 own = u_ink[int(a_look.y)] * peak;
  own = mix(own, u_lit, light);
  // A trail the pack of a race goes by lights up for a moment.
  float passed = passing(angle, a_trail.x, u_time, u_scale) * (1.0 - s.lapping);
  own = mix(own, u_lit, 0.8 * passed);
  fade = max(fade, 0.55 * passed * (1.0 - 0.6 * along));
  // A comet's tail warms toward its end.
  own = mix(own, u_gold, 0.8 * s.comet * smoothstep(0.05, 0.7, u));
  float gold = waved(px);
  own = mix(own, u_gold, gold);
  float open_ = hushed(px);
  float seen = u_level * s.shown * mix(mix(0.5, 0.15, s.lapping), 1.0, open_);
  v_color = own * fade * seen;

  v_across = side * reach;
  v_along = u * arc;
  v_half = half_;
  v_angle = angle;
  v_glow = glow * (1.0 - 0.6 * along);
  v_soft = 2.4 + 3.6 * s.comet * along;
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
  vec2 at = u_origin + u_shift[int(a_move.y)] + a_trail.x * u_scale * vec2(cos(angle), sin(angle));
  vec2 push;
  float light = touched(at, push);
  float strength = mix(a_look.x, 1.0, s.lapping);
  float passed = passing(angle, a_trail.x, u_time, u_scale);
  float core = (0.5 + pow(strength, 1.4)) * (1.0 + 0.6 * s.lapping + 1.0 * s.comet + 0.3 * light + 0.3 * passed) * u_ratio;
  float halo = (2.0 + 5.0 * strength * strength) * (1.0 + 0.9 * s.lapping + 2.0 * s.comet + 0.3 * light + 0.5 * passed) * u_ratio;
  float rays = a_move.w >= 2.0 ? (8.0 + 12.0 * a_look.x) * u_ratio : 0.0;
  rays = max(rays, 20.0 * s.comet * u_ratio);

  // Each star brightens and dims in its own time.
  float wave = sin(u_time * (1.1 + 2.3 * fract(a_look.w * 5.7)) + a_look.w * 40.0);
  float twinkle = 1.0 - u_twinkle * pow(max(wave, 0.0), 3.0) * (1.0 - s.lapping);
  float peak = min(1.0, (0.16 + 0.84 * strength) * u_lift);
  vec4 ink = u_ink[int(a_look.y)];
  vec4 own = mix(mix(ink * peak * twinkle, u_lit, light), u_lit, 0.8 * passed);
  float gold = waved(at);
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

/**
 * The dust: the finest stars, clockwise round the book, faster near and slower far, thick in
 * the arms. The hand pushes and turns it. The aura's grains of gold are drawn with it: the
 * places in its buffer that hold no grain of dust.
 */
export const DUST = {
  vertex: `${HEAD}${SCREEN}${ARMS}${LIGHTS}${PALE}${SHOVE}${OUTLINE}${GRAIN_OF_GOLD}
layout(location = 0) in vec4 a_grain; // distance, turn, size, seed
uniform vec2 u_origin, u_shift;
uniform float u_scale, u_time, u_level, u_woken;
uniform vec4 u_tone, u_glint, u_gold, u_warm;
uniform vec3 u_place;  // the book's middle and height, canvas px
uniform float u_grains; // how strongly the aura's grains are seen
out vec4 v_color;
out float v_size;

void main() {
  float r = a_grain.x;
  if (r <= 0.0) {
    vec3 gold = goldGrain(float(gl_VertexID), u_time, u_look.x);
    vec2 px = u_place.xy + gold.xy * u_place.z;
    px += shoved(px);
    float seen = gold.z * u_grains * hushed(px);
    float size = (2.2 + 3.0 * pow(chanced(float(gl_VertexID)), 2.0)) * u_ratio;
    // Twinkling as they rise, each a bead with a glow round it.
    seen *= 0.75 + 0.25 * sin(u_time * 3.0 + float(gl_VertexID));
    v_color = mix(u_warm, u_glint, 0.45) * seen;
    v_size = -size;
    gl_PointSize = size * 2.2;
    gl_Position = seen <= 0.002 ? vec4(2.0, 2.0, 0.0, 1.0) : onScreen(px);
    return;
  }
  float theta = a_grain.y + TAU / 90.0 * pow(400.0 / r, 0.85) * u_time;
  float thick = arms(r, theta, u_time);
  vec2 px = u_origin + u_shift + r * u_scale * vec2(cos(theta), sin(theta));
  px += shoved(px) * (0.6 + 0.8 * fract(a_grain.w * 7.7));

  // Most of the grains are there where the arm is thick: few between the arms.
  float there = smoothstep(-0.08, 0.08, thick * 1.3 + 0.1 - fract(a_grain.w * 3.17));
  float own = fract(a_grain.w * 91.7);
  float gold = waved(px);
  float seen = there * u_level * smoothstep(0.1, 0.9, u_woken) * (1.0 - smoothstep(1500.0, 2200.0, r))
    * mix(0.35, 1.0, hushed(px)) * paled(r * u_scale / u_far, 0.4 * a_grain.z);
  float size = (0.45 + 0.8 * a_grain.z) * u_ratio;
  v_color = mix(u_tone, u_glint, step(0.6, fract(a_grain.w * 13.3))) * (0.55 + 0.45 * own * own)
    * (0.45 + 0.75 * thick) * seen;
  // In the arms a few burn as the young stars of a galaxy do.
  float young = step(0.975, own) * smoothstep(0.35, 0.8, thick);
  v_color = min(v_color * (1.5 + 1.5 * young), 1.0);
  size *= 1.0 + 0.7 * young;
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
  // Below 0, a grain of the aura's gold.
  if (v_size < 0.0) {
    float far = dot(gl_PointCoord - 0.5, gl_PointCoord - 0.5) * 4.0;
    color = v_color * max(0.0, exp(-9.0 * far) + 0.4 * exp(-2.5 * far) - 0.033);
    return;
  }
  float off = length(gl_PointCoord - 0.5) * (v_size + 1.5);
  color = v_color * clamp(v_size * 0.5 + 0.5 - off, 0.0, 1.0);
}`,
};

/** Sparks of dust a comet sheds: born at its head, left where they were born, gone in a moment. */
export const SHED = {
  vertex: `${HEAD}${SCREEN}${LAPS}
uniform vec2 u_origin, u_shift[3];
uniform float u_time, u_level;
uniform vec4 u_comet[${COMETS}]; // radius px, head before the sky turned, pace, depth
uniform vec4 u_run[${COMETS}];   // start, length, until
uniform vec4 u_color;
out vec4 v_color;
out float v_size;

float chance(float n) { return fract(sin(n * 12.9898) * 43758.5453); }

void main() {
  int which = gl_VertexID / ${SPARKS};
  float i = float(gl_VertexID - which * ${SPARKS});
  vec4 comet = u_comet[which];
  vec4 run = u_run[which];
  const float LIFE = 1.4;
  float age = mod(u_time + i * LIFE / ${SPARKS.toFixed(1)}, LIFE);
  float born = u_time - age;
  float share = (born - run.x) / max(run.y, 0.001);
  if (run.y <= 0.0 || share <= 0.02 || share >= 0.96) {
    gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
    return;
  }
  float seed = chance(float(gl_VertexID) + floor((u_time + i * LIFE / ${SPARKS.toFixed(1)}) / LIFE) * 71.0);
  float angle = comet.y + comet.z * born + TAU * lapWay(share);
  // Thrown off to both sides, the further the longer it has been loose.
  float radius = comet.x + (seed - 0.5) * (5.0 + 44.0 * age) * u_ratio;
  float ahead = (chance(seed + 1.7) - 0.5) * age * 0.06;
  vec2 px = u_origin + u_shift[int(comet.w)] + radius * vec2(cos(angle + ahead), sin(angle + ahead));
  float left = 1.0 - age / LIFE;
  v_color = min(u_color * left * (0.5 + lapSpeed(clamp(share, 0.05, 0.9))), 1.0)
    * (1.0 - smoothstep(0.0, 0.9, u_time - run.z)) * u_level;
  v_size = (1.0 + 2.6 * pow(chance(seed + 3.1), 2.0) * left) * u_ratio;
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

/** Three sizes of noise, one over another, so that no shape of the haze has a smooth edge. */
const LAYERED = `
float layered(vec2 p) { return 0.55 * noise(p).x + 0.3 * noise(p * 2.07 + 17.0).y + 0.15 * noise(p * 4.3 + 5.0).z; }
`;

const COVER = `${HEAD}
void main() {
  gl_Position = vec4(vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0, 0.0, 1.0);
}`;

/**
 * How thick the haze lies at each place, on the small buffer: the same arms as the dust, broken
 * into clouds that turn with them. Beside it, in the buffer's other two channels, the aura:
 * its light and how far out in its reach that lies.
 */
export const HAZE = {
  vertex: COVER,
  fragment: `${HEAD}${NOISE}${LAYERED}${ARMS}${OUTLINE}${FIELD}${SHOVE}
uniform vec2 u_small, u_res, u_origin;
uniform float u_scale, u_ratio, u_time, u_coarse;
uniform vec3 u_place; // the book's middle and height, canvas px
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
  color = vec4(clamp(d, 0.0, 1.0), noise(q / 420.0 + 13.0).w, aura((px - u_place.xy) / u_place.z, shoved(px) / u_place.z));
}`,
};

/** The small buffer laid over the plate, coloured and dithered so that no step shows: the haze,
    and over it the aura, from gold through pale to the blue of its crown's ends. */
export const LAY = {
  vertex: COVER,
  fragment: `${HEAD}
uniform float u_ratio;
${HUSH}${OUTLINE}${STANDS}
uniform sampler2D u_mist, u_was;
uniform float u_new; // how far the buffer of this step has taken over from the one before, 0 to 1
uniform vec2 u_res;
uniform vec4 u_low, u_mid, u_high; // the colours at its thinnest and thickest
uniform vec4 u_light; // the light behind the book
uniform vec4 u_at;    // its middle and reach, px from the bottom left, and how much of it
uniform vec3 u_place; // the book's middle (from the top left) and height, px
uniform float u_shown; // how much of the aura is seen
uniform vec4 u_warm, u_pale, u_cool; // the aura from its edge to its ends
out vec4 color;
void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  vec4 found = texture(u_mist, uv);
  if (u_new < 1.0) found = mix(texture(u_was, uv), found, u_new);
  float d = found.r;
  vec4 tone = mix(mix(u_low, u_mid, smoothstep(0.05, 0.5, d)), u_high,
    smoothstep(0.45, 1.0, d) * smoothstep(0.3, 0.7, found.g));
  vec4 laid = tone * d;
  // Under the haze, falling off as the styles' light does (sky.css).
  float far = length(gl_FragCoord.xy - u_at.xy) / u_at.z;
  float glow = far < 0.36 ? mix(1.0, 0.55, clamp((far - 0.08) / 0.28, 0.0, 1.0))
    : mix(0.55, 0.0, clamp((far - 0.36) / 0.32, 0.0, 1.0));
  color = laid + u_light * glow * u_at.w * (1.0 - laid.a);
  if (u_shown > 0.0) {
    vec2 px = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y);
    float open_ = u_shown * hushed(px);
    vec2 stood = stands((px - u_place.xy) / u_place.z, found.b);
    float light = min(1.0, stood.x) * open_;
    // A crown passes from gold through pale white to blue; a small aura stays gold.
    float out_ = found.a * (0.25 + 0.75 * u_look.w);
    vec4 own = mix(mix(u_warm, u_pale, smoothstep(0.1, 0.4, out_)), u_cool, smoothstep(0.36, 0.72, out_));
    // Light on the sky: it covers less than it lights, and at its ends least, so that the sky's
    // own blue stays in it.
    float covers = light * mix(0.92, 0.3, smoothstep(0.15, 0.7, out_));
    color = vec4(own.rgb * light, covers) + color * (1.0 - covers);
    // The light of its deep breath, near white, over everything it runs past.
    color += mix(u_pale, vec4(1.0), 0.6) * stood.y * open_ * (1.0 - color * 0.5);
  }
  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  color = max(color + (dither - 0.5) / 255.0 * step(0.0005, color.a), 0.0);
  // Where there is nothing, nothing is laid: the empty sky costs no more.
  if (color.a < 0.002) discard;
}`,
};
