/**
 * The sky's programs (WebGL 2). Trails, lines, and stars are geometry turned in the vertex
 * shader and cut to shape by their distance from the edge, so they are smooth at 1 px without
 * multisampling. The mist is one shader on a small buffer; fine stars are stippled over it.
 * Every colour comes in premultiplied, from the styles (sky.css).
 */
import { RINGS, WAKE } from "./hand";

const HEAD = `#version 300 es
precision highp float;
precision highp int;
`;

/** A place of the chart on the canvas, turned with its depth about the pole, its 0 0. */
const PLACE = `
uniform vec2 u_res, u_origin, u_turn[3], u_shift[3];
uniform float u_scale, u_ratio;
mat2 turned(vec2 t) { return mat2(t.x, t.y, -t.y, t.x); }
vec2 placed(vec2 at, int depth) {
  return u_origin + u_shift[depth] + u_scale * (turned(u_turn[depth]) * at);
}
vec4 onScreen(vec2 px) { return vec4(px.x / u_res.x * 2.0 - 1.0, 1.0 - px.y / u_res.y * 2.0, 0.0, 1.0); }
`;

/** Each star in its own time, up to `u_twinkle` of its strength. */
const TWINKLE = `
uniform float u_time, u_twinkle;
float twinkle(float seed) {
  float wave = sin(6.2831853 * (u_time / (3.0 + 6.0 * fract(seed * 7.13)) + fract(seed * 13.7)));
  return 1.0 - u_twinkle * pow(max(wave, 0.0), 6.0);
}
`;

export const STROKES = {
  vertex: `${HEAD}${PLACE}
layout(location = 0) in vec2 a_at;
layout(location = 1) in vec2 a_side;
layout(location = 2) in vec2 a_how; // which side, ink
uniform vec4 u_ink[3];
out vec4 v_color;
out float v_across, v_half;
void main() {
  // The figures lie in the middle depth.
  float half_ = 0.5 * u_ratio;
  float reach = max(half_, 0.5) + 0.75;
  vec2 px = placed(a_at, 1) + turned(u_turn[1]) * a_side * a_how.x * reach;
  v_across = a_how.x * reach;
  v_half = half_;
  v_color = u_ink[int(a_how.y)];
  gl_Position = onScreen(px);
}`,
  fragment: `${HEAD}
in vec4 v_color;
in float v_across, v_half;
out vec4 color;
void main() {
  float cover = clamp(v_half + 0.5 - abs(v_across), 0.0, 1.0) * min(1.0, 2.0 * v_half);
  color = v_color * cover;
}`,
};

/** The segments of a trail's ribbon, and one more round its head. */
export const SEGMENTS = 56;
/** Half a sparkle, chart units (scripts/draw-chart.mts). */
const SPARK = 8;

/**
 * One instance to a trail: a ribbon along its arc, its star drawn at the leading end, fading
 * and thinning behind it. Where the hand has passed, the ribbon is pushed after it and lit
 * (hand.ts); a ring from a click pushes it out as it passes, and lets it settle.
 */
export const TRAILS = {
  vertex: `${HEAD}${PLACE}${TWINKLE}
layout(location = 0) in vec4 a_trail; // distance, head, sweep, width
layout(location = 1) in vec4 a_look; // strength, ink, depth, seed
uniform vec4 u_ink[6], u_lit[6];
uniform vec4 u_wake[${WAKE}]; // place, push, canvas px
uniform float u_glow[${WAKE}];
uniform vec4 u_ring[${RINGS}]; // middle, radius, strength
uniform float u_reach, u_bend, u_awake;
out vec4 v_color;
out vec2 v_along, v_off; // along and across the arc; from the head, on the screen
flat out float v_head, v_spark, v_wash;
out float v_half, v_fade;

void main() {
  int k = gl_VertexID >> 1;
  float side = float(gl_VertexID & 1) * 2.0 - 1.0;
  int depth = int(a_look.z);
  int ink = int(a_look.y);
  float wash = ink > 1 ? 1.0 : 0.0;
  float radius = a_trail.x * u_scale;
  float arc = radius * a_trail.z;
  float half0 = 0.5 * a_trail.w * u_ratio;
  // The brighter the star, the larger its head.
  float core = wash > 0.5 ? 0.0 : half0 + (0.15 + 1.5 * a_look.x * a_look.x) * u_ratio;
  float spark = step(1.0, a_look.w);
  float pad = max(core, spark * ${SPARK.toFixed(1)} * u_scale) + 1.5 * u_ratio;
  // The first pair lies beyond the head, for the star's own room.
  float u = k == 0 ? -pad / max(arc, 1.0) : float(k - 1) / ${SEGMENTS.toFixed(1)};
  float along_ = clamp(u, 0.0, 1.0);
  float half_ = half0 * (1.0 - 0.4 * along_ * (1.0 - wash));
  float reach = half_ + u_ratio;
  if (k <= 1) reach = max(reach, pad);

  mat2 turn = turned(u_turn[depth]);
  float angle = a_trail.y - a_trail.z * u;
  vec2 way = turn * vec2(cos(angle), sin(angle));
  vec2 origin = u_origin + u_shift[depth];
  vec2 at = origin + radius * way;

  // The hand: pushed the way it goes, and lit.
  float dark = 1.0;
  vec2 push = vec2(0.0);
  if (u_awake > 0.5) {
    float weight = 0.0, most = 0.0;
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
    for (int i = 0; i < ${RINGS}; i++) {
      float strength = u_ring[i].w;
      if (strength <= 0.0) continue;
      vec2 from = at - u_ring[i].xy;
      float away = length(from);
      float q = (away - u_ring[i].z) / (30.0 * u_ratio);
      float band = max(0.0, 1.0 - q * q);
      // Behind the ring, a little back the other way: it settles.
      float q2 = q + 1.8;
      float back = max(0.0, 1.0 - q2 * q2);
      dark *= 1.0 - band * band * strength;
      push += from / max(away, 1.0) * (band * band - 0.25 * back * back) * strength * 10.0 * u_ratio * u_bend;
    }
  }
  float light = 1.0 - dark;
  // Lit, a trail swells with its star.
  core *= 1.0 + 0.2 * light;
  half_ *= 1.0 + 0.6 * light;
  reach = max(reach, half_ + u_ratio);
  vec2 px = at + push + way * side * reach;

  // Where its star stands, and the line it runs on there, for the star's shape.
  vec2 lead = turn * vec2(cos(a_trail.y), sin(a_trail.y));
  vec2 ahead = vec2(-lead.y, lead.x);
  v_along = vec2(u * arc, side * reach);
  v_off = -ahead * v_along.x + lead * v_along.y;
  v_head = core;
  v_spark = spark * ${SPARK.toFixed(1)} * u_scale;
  v_wash = wash;
  v_half = half_;
  float fade = wash > 0.5 ? 1.0 - smoothstep(0.15, 1.0, u) : pow(max(1.0 - u, 0.0), 1.15);
  v_fade = mix(fade, max(fade, 0.45 * (1.0 - along_ * 0.6)), light);
  vec4 own = u_ink[ink] * a_look.x;
  v_color = mix(own, u_lit[ink], light);
  if (k <= 1) v_color *= mix(1.0, twinkle(a_look.w), 1.0 - light);
  gl_Position = onScreen(px);
}`,
  fragment: `${HEAD}
in vec4 v_color;
in vec2 v_along, v_off;
flat in float v_head, v_spark, v_wash;
in float v_half, v_fade;
out vec4 color;
void main() {
  float along = v_along.x;
  // Round at the head, where the line begins.
  float across = along < 0.0 ? length(v_along) : abs(v_along.y);
  float line = clamp(v_half + 0.5 - across, 0.0, 1.0) * min(1.0, 2.0 * v_half) * v_fade;
  float star = v_head > 0.0 ? clamp(v_head + 0.5 - length(v_off), 0.0, 1.0) : 0.0;
  if (v_spark > 0.0) {
    // Four rays, drawn in to the middle between them.
    float rays = sqrt(abs(v_off.x)) + sqrt(abs(v_off.y));
    star = max(star, clamp((v_spark - rays * rays) * 0.8 + 0.5, 0.0, 1.0));
  }
  color = v_color * max(line, star);
}`,
};

export const CUT_STARS = {
  vertex: `${HEAD}${PLACE}${TWINKLE}
layout(location = 0) in vec4 a_star; // place, size, turn
layout(location = 1) in vec3 a_how; // shape, ink, seed
uniform vec4 u_ink[3];
out vec4 v_color;
out vec2 v_own; // px from the middle, in the star's own frame
flat out float v_size;
flat out int v_shape;
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  int depth = 1;
  v_size = a_star.z * u_scale;
  v_shape = int(a_how.x);
  vec2 off = corner * (v_size + 1.5);
  // The star turns with its plate.
  vec2 own = vec2(cos(a_star.w), sin(a_star.w));
  own = turned(u_turn[depth]) * own;
  v_own = vec2(dot(off, own), dot(off, vec2(-own.y, own.x)));
  v_color = u_ink[int(a_how.y)] * twinkle(a_how.z);
  gl_Position = onScreen(placed(a_star.xy, depth) + off);
}`,
  fragment: `${HEAD}
in vec4 v_color;
in vec2 v_own;
flat in float v_size;
flat in int v_shape;
uniform float u_rays[24], u_waist[3], u_points[3];
out vec4 color;
/** Point i of the star: tips at the even ones, waists between. */
vec2 corner(int i, float step_) {
  int n = int(u_points[v_shape]);
  i = i % n;
  float reach = (i & 1) == 0 ? u_rays[v_shape * 8 + i / 2] : u_waist[v_shape];
  float a = float(i) * step_;
  return vec2(cos(a), sin(a)) * reach * v_size;
}
void main() {
  float step_ = 6.2831853 / u_points[v_shape];
  float a = mod(atan(v_own.y, v_own.x), 6.2831853);
  int i = int(a / step_);
  vec2 from = corner(i, step_);
  vec2 along = corner(i + 1, step_) - from;
  vec2 out_ = normalize(vec2(along.y, -along.x));
  float inside = dot(from - v_own, out_);
  int tip = (i & 1) == 0 ? i : i + 1;
  // A ray ends where its tip is, not where its side's line would run on to.
  float end = length(corner(tip, step_)) + 0.5 - length(v_own);
  color = v_color * clamp(inside + 0.5, 0.0, 1.0) * clamp(end, 0.0, 1.0);
}`,
};

export const FALL = {
  vertex: `${HEAD}
uniform vec2 u_res, u_from, u_to;
uniform float u_ratio;
out vec2 v_at;
vec4 onScreen(vec2 px) { return vec4(px.x / u_res.x * 2.0 - 1.0, 1.0 - px.y / u_res.y * 2.0, 0.0, 1.0); }
void main() {
  float end = float(gl_VertexID >> 1);
  float side = float(gl_VertexID & 1) * 2.0 - 1.0;
  vec2 along = normalize(u_to - u_from + vec2(1e-4, 0.0));
  float pad = 5.0 * u_ratio;
  v_at = mix(u_from - along * pad, u_to + along * pad, end) + vec2(-along.y, along.x) * side * pad;
  gl_Position = onScreen(v_at);
}`,
  fragment: `${HEAD}
uniform vec2 u_from, u_to;
uniform float u_ratio, u_strength;
uniform vec4 u_color;
in vec2 v_at;
out vec4 color;
void main() {
  vec2 way = u_to - u_from;
  float u = clamp(dot(v_at - u_from, way) / max(dot(way, way), 1.0), 0.0, 1.0);
  float off = length(v_at - u_from - way * u);
  // A thread that thickens toward its head, and a small light there.
  float line = clamp(0.3 * u_ratio + 0.6 * u_ratio * u + 0.5 - off, 0.0, 1.0) * u * u;
  float glint = exp(-pow(length(v_at - u_to) / (1.7 * u_ratio), 2.0));
  color = u_color * min(1.0, line + glint) * u_strength;
}`,
};

/** Value noise read from a square of chance: two numbers at once. */
const NOISE = `
uniform sampler2D u_grain;
vec4 noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return texture(u_grain, (i + f + 0.5) / 256.0);
}
`;

const COVER = `${HEAD}
void main() {
  gl_Position = vec4(vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0, 0.0, 1.0);
}`;

/**
 * How thick the mist lies at each place, on the small buffer. By night a band along a great
 * circle about the pole's sky, as an old atlas lays the Milky Way down: it turns with the far
 * trails, flows slowly along itself, and changes its form. By day the shadows of two clouds.
 */
export const MIST = {
  vertex: COVER,
  fragment: `${HEAD}${NOISE}
uniform vec2 u_small, u_res, u_origin, u_shift, u_centre, u_turned;
uniform float u_scale, u_ratio, u_time, u_flow, u_radius, u_width, u_coarse;
uniform vec4 u_cloud[2]; // middle and reach, px
uniform bool u_day;
out vec4 color;

float shadow(vec4 cloud, vec2 px, vec2 warp) {
  float d = length((px - cloud.xy) / cloud.zw + warp);
  return smoothstep(1.25, 0.15, d);
}

void main() {
  // The canvas pixel this one of the small buffer stands for, from the top left.
  vec2 px = vec2(gl_FragCoord.x, u_small.y - gl_FragCoord.y) * (u_res / u_small);
  if (u_day) {
    vec2 at = px / (u_ratio * 260.0) - vec2(u_time * 0.07, 0.0);
    vec2 warp = (noise(at).xy - 0.5) * 0.9 + (noise(at * 2.7 + u_time * 0.011).zw - 0.5) * 0.4;
    float d = max(shadow(u_cloud[0], px, warp), shadow(u_cloud[1], px, warp));
    color = vec4(d, 1.0, 0.0, 1.0);
    return;
  }
  // The place on the chart as it lay before the sky turned (the row vector turns it back).
  vec2 v = (px - u_origin - u_shift) / u_scale * mat2(u_turned.x, u_turned.y, -u_turned.y, u_turned.x) - u_centre;
  // What flows along the band is the same circle turned, so it has no seam.
  float a = u_flow * u_time;
  vec2 s = vec2(cos(a) * v.x - sin(a) * v.y, sin(a) * v.x + cos(a) * v.y) / u_coarse;
  float t = u_time;
  vec2 warp = vec2(noise(s / 430.0 + t * 0.014).x, noise(s / 430.0 + vec2(31.0, 7.0) - t * 0.011).y) - 0.5;
  vec2 w = s + warp * 300.0 + (noise(s / 150.0 - t * 0.02).zw - 0.5) * 110.0;
  float round_ = length(v);
  vec2 way = v / max(round_, 1.0);
  way = vec2(cos(a) * way.x - sin(a) * way.y, sin(a) * way.x + cos(a) * way.y);
  // Broad here and narrow there.
  float width = u_width * (0.72 + 0.6 * noise(way * (u_radius / 1100.0) + vec2(11.0, 3.0)).x);
  // It wanders by less than half its width, so that no stretch of noise cuts it in two.
  float n = (round_ - u_radius + (length(w) - length(s)) * u_coarse * 0.45) / width;
  // What is drawn along the band, long one way and short the other: a circle in the noise
  // for the way round it, its radius for the way across. No seam.
  float along = u_radius / (u_coarse * 520.0);
  vec2 ragged = vec2(noise(w / 120.0 + 3.0).x, noise(w / 120.0 + 71.0).y) - 0.5;
  float streak = noise(way * (along + n * 2.1) + ragged * 0.7 + t * 0.009).x * 0.62
    + noise(way * (along * 2.3 + n * 5.2) + ragged * 1.1 - t * 0.013).y * 0.38;
  float thick = noise(w / 280.0 + t * 0.012).x * 0.6 + noise(w / 110.0 - t * 0.018).y * 0.4;
  float grain = noise(w / 34.0 + vec2(t * 0.04, -t * 0.028)).z;
  // A body without a break between two torn sides, and within it thick and thin.
  float torn = n + (noise(w / 260.0 + 37.0 + t * 0.008).z - 0.5) * 0.5;
  float body = smoothstep(1.3, 0.35, abs(torn + (streak - 0.5) * 0.7 + (grain - 0.5) * 0.22));
  float d = body * (0.46 + 0.24 * smoothstep(0.3, 0.75, thick) + 0.56 * smoothstep(0.38, 0.76, streak))
    * (0.9 + 0.2 * grain);
  // Knots where it is thickest.
  d += 0.25 * body * smoothstep(0.62, 0.9, noise(w / 75.0 + 19.0 - t * 0.02).w) * smoothstep(0.45, 0.7, thick);
  // Where the engraver's line runs: along each of the two sides.
  float rim = abs(torn + (streak - 0.5) * 0.25);
  // A pale wash right out to that line: one body between its two sides.
  d = max(d, (0.46 + 0.16 * streak) * smoothstep(1.1, 0.8, rim));
  // The dark lane that splits it along part of its way.
  float lane = abs(n + 0.05 - 0.9 * (noise(w / 310.0 + 57.0).x - 0.5) - 0.3 * (streak - 0.5));
  float split = smoothstep(0.36, 0.6, noise(way * (u_radius / 1500.0) + vec2(5.0, 29.0)).y);
  d *= 1.0 - 0.85 * split * smoothstep(0.34 + 0.2 * (grain - 0.5), 0.02, lane);
  color = vec4(clamp(d, 0.0, 1.0), clamp(rim * 0.5, 0.0, 1.0), 0.0, 1.0);
}`,
};

/** The small buffer laid over the plate, coloured and dithered so that no step shows. */
export const LAY = {
  vertex: COVER,
  fragment: `${HEAD}
uniform sampler2D u_mist;
uniform vec2 u_res;
uniform float u_ratio;
uniform vec4 u_deep, u_high, u_edge; // the colours at its thinnest and thickest, and its outline
out vec4 color;
void main() {
  vec2 found = texture(u_mist, gl_FragCoord.xy / u_res).rg;
  float d = found.r;
  vec4 tone = mix(u_deep, u_high, smoothstep(0.12, 0.92, d));
  vec4 laid = tone * d;
  // The outline an engraver dots along its two sides.
  float off = abs(found.g - 0.5) / max(fwidth(found.g), 1e-5);
  vec2 cell = gl_FragCoord.xy / (4.0 * u_ratio);
  float dot_ = smoothstep(0.46, 0.26, length(fract(cell + vec2(0.0, 0.5) * floor(cell.x)) - 0.5));
  laid += u_edge * clamp(1.6 * u_ratio - off, 0.0, 1.0) * dot_ * (1.0 - laid.a);
  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  color = max(laid + (dither - 0.5) / 255.0 * step(0.0005, laid.a), 0.0);
}`,
};

/** The fine stars of the mist: more of them where it is thick. */
export const STIPPLE = {
  vertex: `${HEAD}
uniform sampler2D u_mist;
uniform vec2 u_res, u_origin, u_shift, u_centre, u_turned;
uniform float u_scale, u_ratio, u_time, u_flow, u_radius, u_width;
uniform vec2 u_arc; // the stretch of the band the window can see: where it starts, how long
uniform vec4 u_color;
layout(location = 0) in vec3 a_at; // how far round, how far across, seed
out vec4 v_color;
out float v_size;
void main() {
  // All the stars stand on the stretch that can be seen: one that leaves it comes in again.
  float a = u_arc.x + mod(a_at.x / 6.2831853 * u_arc.y - u_flow * u_time - u_arc.x, u_arc.y);
  vec2 q = u_centre + vec2(cos(a), sin(a)) * (u_radius + a_at.y * u_width * 2.0);
  vec2 px = u_origin + u_shift + u_scale * (mat2(u_turned.x, u_turned.y, -u_turned.y, u_turned.x) * q);
  vec2 clip = vec2(px.x / u_res.x * 2.0 - 1.0, 1.0 - px.y / u_res.y * 2.0);
  float d = textureLod(u_mist, clip * 0.5 + 0.5, 0.0).r;
  float grain = fract(a_at.z * 17.31);
  // Thicker mist holds more of them; along its edge they line up, as an engraver dots it.
  float there = smoothstep(a_at.z * 0.85 + 0.03, a_at.z * 0.85 + 0.14, d);

  float bright = fract(a_at.z * 91.7);
  v_size = u_ratio * (1.15 + 0.75 * step(0.88, bright) + 1.0 * step(0.985, bright));
  v_color = u_color * there * (0.5 + 0.5 * grain);
  gl_PointSize = v_size + 1.0;
  gl_Position = vec4(clip, 0.0, 1.0);
  if (there <= 0.0) gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
}`,
  fragment: `${HEAD}
in vec4 v_color;
in float v_size;
out vec4 color;
void main() {
  float off = length(gl_PointCoord - 0.5) * (v_size + 1.0);
  color = v_color * clamp(v_size * 0.5 + 0.5 - off, 0.0, 1.0);
}`,
};
