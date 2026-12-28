/**
 * The programs of the day's sky (WebGL 2; DESIGN.md, Effects, and docs/ARCHITECTURE.md, The
 * sky by day). The clouds and the streaks are made once into pictures that only turn: all
 * their light comes from the sun behind the book, at the pole, so turning them round it keeps
 * it true. One pass over a small buffer then lays sky, rays, the three heights, the halo, and
 * what the hand and the gusts do; birds and seeds are sharp shapes over it.
 */
import { STREAKS_FROM, STREAKS_TO, VEIL_COUNT } from "./day-art";
import { WAKE } from "./hand";
import { GUSTS } from "./gust";
import { BEATS } from "./flock";
import { SEED_KINDS } from "./seeds";

const HEAD = `#version 300 es
precision highp float;
precision highp int;
const float TAU = 6.28318531;
`;

/** One triangle over everything. */
const COVER = `${HEAD}
void main() {
  gl_Position = vec4(vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0, 0.0, 1.0);
}`;

/** A square of noise that tiles, made once: billows, fine grain, and two ways to bend by. */
export const NOISE_BAKE = {
  vertex: COVER,
  fragment: `${HEAD}
uniform float u_side;
out vec4 color;
float hash(vec2 p, float period, float seed) {
  p = mod(p, period);
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1137, 0.0973) + seed * 0.317);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float value(vec2 p, float period, float seed) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i, period, seed), hash(i + vec2(1.0, 0.0), period, seed), f.x),
    mix(hash(i + vec2(0.0, 1.0), period, seed), hash(i + vec2(1.0), period, seed), f.x), f.y);
}
float fbm(vec2 uv, float cells, float seed, bool billow) {
  float sum = 0.0, part = 0.5, all_ = 0.0;
  for (int o = 0; o < 5; o++) {
    float v = value(uv * cells, cells, seed + float(o) * 7.0);
    if (billow) v = 1.0 - abs(v * 2.0 - 1.0);
    sum += part * v;
    all_ += part;
    cells *= 2.0;
    part *= 0.55;
  }
  return sum / all_;
}
void main() {
  vec2 uv = gl_FragCoord.xy / u_side;
  float billow = clamp((fbm(uv, 4.0, 1.0, true) - 0.5) * 1.7 + 0.5, 0.0, 1.0);
  float grain = clamp((fbm(uv, 8.0, 2.0, false) - 0.5) * 2.0 + 0.5, 0.0, 1.0);
  float bendX = clamp((fbm(uv, 4.0, 3.0, false) - 0.5) * 2.0 + 0.5, 0.0, 1.0);
  float bendY = clamp((fbm(uv, 4.0, 4.0, false) - 0.5) * 2.0 + 0.5, 0.0, 1.0);
  color = vec4(billow, grain, bendX, bendY);
}`,
};

/** The puffs of one height of cloud, added up into a smooth field. */
export const PUFFS = {
  vertex: `${HEAD}
layout(location = 0) in vec4 a_puff; // middle, half-axes
layout(location = 1) in vec2 a_more; // turn, weight
uniform float u_extent;
out vec2 v_in;
out float v_weight;
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  float s = sin(a_more.x), c = cos(a_more.x);
  vec2 off = corner * a_puff.zw * 1.25;
  vec2 at = a_puff.xy + vec2(c * off.x - s * off.y, s * off.x + c * off.y);
  v_in = corner * 1.25;
  v_weight = a_more.y;
  gl_Position = vec4(at / u_extent, 0.0, 1.0);
}`,
  fragment: `${HEAD}
in vec2 v_in;
in float v_weight;
out vec4 color;
void main() {
  float q = dot(v_in, v_in) / (1.25 * 1.25);
  float body = max(0.0, 1.0 - q);
  color = vec4(v_weight * body * body * 1.6);
}`,
};

/** How thick the cloud stands at each place (red) and how high it billows there (green): the
    puffs, bent, billowed, and torn; and high up, veils combed into hairs. */
export const DENSITY = {
  vertex: COVER,
  fragment: `${HEAD}
uniform sampler2D u_shape, u_noise;
uniform float u_side, u_extent;
uniform int u_layer;
uniform vec4 u_veil[${VEIL_COUNT}]; // middle, the way its hairs lie
uniform vec2 u_broad[${VEIL_COUNT}]; // half length, half breadth
out vec4 color;

void main() {
  // Chart units, the pole in the middle; the picture's first row is the sky's top.
  vec2 c = (gl_FragCoord.xy / u_side * 2.0 - 1.0) * u_extent;
  float reach = 1.0 / (2.0 * u_extent);
  vec2 wide = texture(u_noise, c / 1900.0 + 0.13).ba - 0.5;
  vec2 near = texture(u_noise, c / 620.0 + 0.57).ba - 0.5;
  vec2 fine = texture(u_noise, c / 190.0 + 0.29).ba - 0.5;
  float d = 0.0, high = 0.0;
  if (u_layer == 0) {
    vec2 bent = c + wide * 120.0 + near * 66.0 + fine * 20.0;
    float s = texture(u_shape, bent * reach + 0.5).r;
    float big = texture(u_noise, bent / 540.0).r - 0.55;
    float mid = texture(u_noise, bent / 213.0 + 0.41).r - 0.55;
    float small = texture(u_noise, bent / 89.0 + 0.77).r - 0.55;
    float torn = texture(u_noise, (c + fine * 46.0) / 61.0).g - 0.55;
    // Drawn out the way the wind goes, round the sun: what parts a cloud's edge into wisps.
    float theta = atan(c.y, c.x) / TAU;
    float out_ = length(c) + near.x * 120.0;
    float wisp = texture(u_noise, vec2(theta * 7.0, out_ / 260.0)).r - 0.55;
    float hair = texture(u_noise, vec2(theta * 17.0, out_ / 105.0) + 0.3).g - 0.55;
    float there = smoothstep(0.0, 0.26, s);
    float edge = there * (1.0 - smoothstep(0.3, 0.75, s));
    d = s * 0.9 + there * (big * 0.48 + mid * 0.24 + small * 0.07) + edge * (wisp * 0.34 + hair * 0.12);
    high = s * 0.42 + there * (0.2 + big * 0.55 + mid * 0.62 + small * 0.36 + wisp * 0.14);
  } else if (u_layer == 1) {
    vec2 bent = c + near * 30.0 + fine * 14.0;
    float s = texture(u_shape, bent * reach + 0.5).r;
    float mid = texture(u_noise, bent / 150.0 + 0.19).r - 0.55;
    float small = texture(u_noise, bent / 57.0 + 0.63).r - 0.55;
    float torn = texture(u_noise, c / 33.0).g - 0.55;
    float there = smoothstep(0.0, 0.18, s);
    d = s * 0.86 + there * (mid * 0.3 + small * 0.2 + torn * 0.06);
    high = s * 0.6 + there * (0.14 + mid * 0.4 + small * 0.55 + torn * 0.2);
  } else {
    // Veils of ice, each combed its own way: long hairs, fine across, fraying where they thin.
    vec2 bent = c + wide * 80.0 + near * 24.0;
    for (int i = 0; i < ${VEIL_COUNT}; i++) {
      vec2 off = bent - u_veil[i].xy;
      vec2 t = u_veil[i].zw, n = vec2(-t.y, t.x);
      vec2 in_ = vec2(dot(off, t), dot(off, n)) / u_broad[i];
      float w = exp(-dot(in_, in_) * 1.5);
      if (w < 0.02) continue;
      vec2 along = vec2(dot(bent, t), dot(bent, n) + fine.x * 12.0);
      float comb = texture(u_noise, along / vec2(3400.0, 420.0) + float(i) * 0.37).g;
      float hair = texture(u_noise, along / vec2(2600.0, 120.0) + float(i) * 0.71).g;
      float torn = texture(u_noise, along / vec2(760.0, 300.0) + float(i) * 0.19).r;
      float body = w * (0.35 + 0.85 * smoothstep(0.32, 0.82, comb * 0.62 + hair * 0.38)) * (0.6 + 0.8 * torn);
      d = max(d, body * 0.8);
    }
    high = d;
  }
  color = vec4(clamp(d, 0.0, 1.0), clamp(high, 0.0, 1.0), 0.0, 1.0);
}`,
};

/** The light on it: what stands between each place and the sun, and which way its surface
    turns. Red: how thick. Green: turned to the sun above a half, away below. Blue: how far the
    cloud itself shades it. */
export const LIGHT = {
  vertex: COVER,
  fragment: `${HEAD}
uniform sampler2D u_density;
uniform float u_side, u_extent;
uniform int u_layer;
out vec4 color;
void main() {
  vec2 uv = gl_FragCoord.xy / u_side;
  vec2 c = (uv * 2.0 - 1.0) * u_extent;
  float r = max(length(c), 1.0);
  float unit = 1.0 / (2.0 * u_extent);
  // Toward the sun, in the picture's own measure.
  vec2 sun = -c / r * unit;
  vec2 here = texture(u_density, uv).rg;
  float scale = u_layer == 0 ? 1.0 : 0.55;
  float shade = 0.0;
  for (int i = 1; i <= 6; i++) {
    float far = float(i) * float(i) * 4.4 + 8.0;
    shade += max(0.0, texture(u_density, uv + sun * far * scale).r - 0.16) * (1.0 - float(i) / 8.0);
  }
  // The turn of its surface, at three sizes: the great heaps, the lumps, and their grain.
  float great = texture(u_density, uv + sun * 52.0 * scale).g;
  float lump = texture(u_density, uv + sun * 20.0 * scale).g;
  float grain = texture(u_density, uv + sun * 7.0 * scale).g;
  float faces = 0.5 + (here.g - great) * 1.05 + (here.g - lump) * 1.3 + (here.g - grain) * 1.0;
  color = vec4(here.r, clamp(faces, 0.0, 1.0), clamp(1.0 - exp(-shade * 0.55), 0.0, 1.0), 1.0);
}`,
};

const SEGMENTS = 56;
export const STREAK_VERTICES = 2 * (SEGMENTS + 1);

/** The streaks of ice cloud, drawn once into a picture of their own, round and outward: each a
    wavy band, uneven, combed into hairs, frayed where it ends. Two heights, red and green. */
export const STREAK_BAKE = {
  vertex: `${HEAD}
layout(location = 0) in vec4 a_way;   // first angle, how far round, distance, its drift
layout(location = 1) in vec4 a_look;  // breadth, strength, height, seed
layout(location = 2) in vec4 a_more;  // hook, wobble
out float v_across, v_along, v_broad, v_strength;
flat out float v_height, v_seed, v_length;
void main() {
  float s = float(gl_VertexID >> 1) / ${SEGMENTS.toFixed(1)};
  float side = float(gl_VertexID & 1) * 2.0 - 1.0;
  float seed = a_look.w;
  float hooked = max(0.0, (s - 0.68) / 0.32);
  float r = a_way.z + a_way.w * (s - 0.5) + a_more.y * sin(s * TAU * (0.7 + seed) + seed * 40.0)
    + a_more.y * 0.35 * sin(s * TAU * 3.1 + seed * 9.0) + a_more.x * hooked * hooked;
  float swell = 0.34 + 0.66 * pow(max(0.0, sin(3.14159265 * pow(s, 0.8))), 0.6);
  float uneven = 1.0 + 0.3 * sin(s * 13.0 + seed * 30.0) + 0.16 * sin(s * 31.0 + seed * 7.0);
  float half_ = a_look.x * 0.5 * swell * uneven + a_look.x * 0.42 * smoothstep(0.62, 1.0, s);
  float angle = a_way.x + a_way.y * s;
  // Twice over, a turn apart, so that none is cut at the picture's seam.
  float u = angle / TAU - floor(a_way.x / TAU) - float(gl_InstanceID & 1);
  float v = (r + side * half_ * 2.3 - ${STREAKS_FROM.toFixed(1)}) / ${(STREAKS_TO - STREAKS_FROM).toFixed(1)};
  v_across = side * 1.15;
  v_along = s;
  v_broad = half_;
  v_strength = a_look.y;
  v_height = a_look.z;
  v_seed = seed;
  v_length = a_way.y * a_way.z;
  gl_Position = vec4(u * 2.0 - 1.0, v * 2.0 - 1.0, 0.0, 1.0);
}`,
  fragment: `${HEAD}
uniform sampler2D u_noise;
in float v_across, v_along, v_broad, v_strength;
flat in float v_height, v_seed, v_length;
out vec4 color;
void main() {
  float s = v_along, seed = v_seed;
  float long_ = s * v_length;
  // The comb: hairs that wander across the band as they go.
  float wander = texture(u_noise, vec2(long_ / 1300.0 + seed, seed * 3.0)).b - 0.5;
  float x = v_across * 2.0 + wander * 1.7;
  float hairs = texture(u_noise, vec2(x * v_broad / 190.0 + seed * 5.0, long_ / 2400.0 + seed)).g;
  float finer = texture(u_noise, vec2(x * v_broad / 66.0 + seed * 11.0, long_ / 1500.0 + seed * 2.0)).g;
  float patchy = texture(u_noise, vec2(long_ / 520.0 + seed * 7.0, x * 0.11 + seed)).r;
  float torn = texture(u_noise, vec2(long_ / 230.0 + seed, x * v_broad / 300.0)).g;
  float body = exp(-x * x * 1.25);
  float comb = smoothstep(0.34, 0.74, hairs * 0.55 + finer * 0.45);
  // Ends frayed: each hair gives out at its own place, the trailing end the longer.
  float ends = smoothstep(0.0, 0.1 + 0.3 * torn, s) * smoothstep(0.0, 0.16 + 0.55 * (1.0 - finer), 1.0 - s);
  float a = v_strength * body * (0.16 + 1.5 * comb) * ends * (0.35 + 1.15 * smoothstep(0.3, 0.8, patchy));
  a = clamp(a * (0.75 + 0.6 * torn), 0.0, 1.0);
  color = v_height < 0.5 ? vec4(a, 0.0, 0.0, 0.0) : vec4(0.0, a, 0.0, 0.0);
}`,
};

/** The day's sky on a small buffer: every soft thing of it. */
export const SOFT = {
  vertex: COVER,
  fragment: `${HEAD}
uniform vec2 u_css, u_buf, u_pole;
uniform float u_scale, u_far, u_extent, u_bare;
uniform vec2 u_shift[3];
uniform sampler2D u_sky, u_low, u_mid, u_high, u_streaks, u_rays, u_noise;
uniform vec4 u_turn;       // high, middle, low, rays: how far round, radians
uniform vec2 u_combed;     // the two heights of streaks
uniform float u_morning, u_time, u_woken, u_sun, u_dim, u_stretch, u_form, u_breath;
uniform float u_halo, u_ring, u_front;
uniform vec4 u_stir[${WAKE}];
uniform float u_glow[${WAKE}];
uniform float u_reach, u_awake, u_calm;
uniform vec4 u_gust[${GUSTS}]; // middle, half its breadth, how far open
uniform vec3 u_cover;          // how much of each height is let be, high, middle, low
uniform vec3 u_lit, u_shade, u_rim, u_ray, u_rose, u_haze, u_gilt;
out vec4 color;

// Past its edge a cloud picture holds nothing: while a turned window's are made, the old
// ones are smaller than it.
float held(vec2 uv) {
  vec2 d = abs(uv - 0.5);
  return 1.0 - smoothstep(0.48, 0.5, max(d.x, d.y));
}
vec2 turned(vec2 c, float a) {
  float s = sin(a), k = cos(a);
  return vec2(k * c.x + s * c.y, k * c.y - s * c.x);
}
// A rainbow, faint and exact: red within, blue without.
vec3 bow(float t) {
  vec3 a = vec3(1.0, 0.6, 0.5), b = vec3(1.0, 0.78, 0.45), c = vec3(1.0, 0.96, 0.62);
  vec3 d = vec3(0.7, 0.96, 0.75), e = vec3(0.6, 0.76, 1.0);
  t = clamp(t, 0.0, 1.0) * 4.0;
  return t < 1.0 ? mix(a, b, t) : t < 2.0 ? mix(b, c, t - 1.0) : t < 3.0 ? mix(c, d, t - 2.0) : mix(d, e, t - 3.0);
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, u_buf.y - gl_FragCoord.y) * (u_css / u_buf);
  vec2 from = px - u_pole;
  float r = length(from);
  float theta = atan(from.y, from.x);
  float away = r / u_far;
  float units = r / u_scale;

  // ——— The hand, the gusts, and the wave: what bends the clouds, thins them, and lights them.
  vec2 pull = vec2(0.0);
  float thin = 0.0, warm = 0.0, hole = 0.0, rim = 0.0, hue = 0.0, front = 0.0;
  if (u_awake > 0.5) {
    for (int i = 0; i < ${WAKE}; i++) {
      vec2 d = px - u_stir[i].xy;
      float near = max(0.0, 1.0 - dot(d, d) / (u_reach * u_reach));
      if (near <= 0.0) continue;
      near *= near;
      float strong = length(u_stir[i].zw);
      // Pushed after the hand, and curled about where it went: mist, not paint.
      pull += u_stir[i].zw * near * 0.8 + vec2(-d.y, d.x) / u_reach * near * strong * 0.85;
      thin = max(thin, near * min(1.0, strong / 36.0));
      warm = max(warm, near * u_glow[i]);
    }
    float most = length(pull);
    if (most > 64.0) pull *= 64.0 / most;
  }
  // Behind the open book a gust has half its light and a third of its bend.
  float faint = 1.0 - 0.5 * u_dim;
  for (int i = 0; i < ${GUSTS}; i++) {
    vec4 g = u_gust[i];
    if (g.w <= 0.0) continue;
    vec2 d = px - g.xy;
    float dist = max(length(d), 1.0);
    if (dist > g.z * 3.0) continue;
    // Its rim is torn, never a circle.
    vec2 way = d / dist;
    float ragged = 0.55 + 0.9 * texture(u_noise, way * 0.23 + vec2(float(i) * 0.37, dist / 900.0)).r
      + 0.3 * (texture(u_noise, way * 0.71 + dist / 260.0).g - 0.5);
    float R = g.z * (0.35 + 0.65 * g.w) * ragged;
    hole = max(hole, (1.0 - smoothstep(R * 0.45, R * 1.15, dist)) * g.w * faint);
    float e = (dist - R) / (R * 0.24);
    float edge = exp(-e * e) * g.w * faint;
    if (edge > rim) {
      rim = edge;
      hue = e * 0.45 + 0.5;
    }
    float ahead = (dist - R) / (R * 0.8);
    if (u_calm < 0.5)
      pull += way * 52.0 * g.w * (1.0 - 0.67 * u_dim) * exp(-ahead * ahead) * smoothstep(0.0, R * 0.4, dist);
  }
  if (u_front >= 0.0) {
    float q = (r - u_front) / 110.0;
    front = exp(-q * q);
    pull += from / max(r, 1.0) * 40.0 * front;
  }

  // ——— The sky itself, and the sun behind the book.
  vec3 ground = texture(u_sky, vec2(away, mix(0.25, 0.75, u_morning))).rgb;
  // For the still picture, the clouds are laid over black and over white instead of the sky.
  vec3 sky = u_bare > 0.5 ? vec3(u_bare - 1.0) : ground;
  float sunNear = exp(-units * units / 640000.0);
  float alive = smoothstep(0.0, 0.9, u_woken);
  float bloom = exp(-units * units / 250000.0) * (0.8 + 0.2 * u_breath) * alive;
  sky += (1.0 - sky) * u_ray * bloom * 0.62;

  // Clouds gather in the middle as the sky wakes, and part from there.
  float parted = mix(0.62, 1.0, u_woken * u_woken * (3.0 - 2.0 * u_woken));
  float show = smoothstep(0.0, 0.55, u_woken) * smoothstep(0.35, 1.0, u_sun) * u_form;
  float per = 1.0 / (u_scale * parted);
  float unit = 1.0 / (2.0 * u_extent);
  // Half as strong behind the open book.
  float strong = 1.0 - 0.42 * u_dim;

  vec2 lowAt = turned((from - pull - u_shift[2]) * per, u_turn.z);
  vec4 low = texture(u_low, lowAt * unit + 0.5) * held(lowAt * unit + 0.5);

  // The rays, through the gaps of the low cloud between here and the sun.
  float ray = texture(u_rays, vec2((theta - u_turn.w) / TAU, 0.5)).r;
  vec2 betweenAt = turned(from * per * 0.56, u_turn.z) * unit + 0.5;
  float between = texture(u_low, betweenAt).r * held(betweenAt);
  float reach = smoothstep(150.0, 520.0, units) * (1.0 - smoothstep(520.0, 700.0 + 1200.0 * u_woken, units));
  float shaft = ray * reach * (1.0 - 0.85 * smoothstep(u_cover.z, u_cover.z + 0.25, between))
    * smoothstep(0.3, 1.0, u_woken) * smoothstep(0.55, 1.0, u_sun) * (0.82 + 0.18 * u_breath);
  sky += (1.0 - sky) * u_ray * shaft * 0.22 * (1.0 - 0.5 * u_dim);

  // ——— High: veils of ice.
  vec2 highAt = turned((from - pull * 0.3 - u_shift[0]) * per, u_turn.x);
  vec4 veil = texture(u_high, highAt * unit + 0.5) * held(highAt * unit + 0.5);
  float n = texture(u_noise, highAt / 410.0 + vec2(u_time * 0.0017, 0.31)).g;
  float thickness = veil.r + (n - 0.55) * 0.16 * smoothstep(0.02, 0.2, veil.r) - u_cover.x;
  float ice = smoothstep(0.0, 0.66, thickness) * 0.42 * show * strong * (1.0 - hole) * (1.0 - 0.5 * thin);
  vec3 icy = mix(u_lit, u_rim, sunNear * 0.7 + 0.1);
  icy = mix(icy, mix(u_shade, ground, 0.5), veil.b * 0.2);
  sky = mix(sky, icy, ice);

  // ——— The streaks, at two heights.
  vec2 combed = (from - pull * 0.55 - u_shift[0]) * per;
  float far_ = (length(combed) - ${STREAKS_FROM.toFixed(1)}) / ${(STREAKS_TO - STREAKS_FROM).toFixed(1)};
  float round_ = atan(combed.y, combed.x) / TAU;
  float a = texture(u_streaks, vec2(round_ - u_combed.x / TAU, far_)).r;
  float b = texture(u_streaks, vec2(round_ - u_combed.y / TAU, far_)).g;
  if (u_stretch > 0.0) {
    // Leaping ahead, they are drawn out.
    a = max(a, texture(u_streaks, vec2(round_ - u_combed.x / TAU - 0.022 * u_stretch, far_)).r * 0.85);
    b = max(b, texture(u_streaks, vec2(round_ - u_combed.y / TAU - 0.03 * u_stretch, far_)).g * 0.85);
  }
  // Near the book they are lost in its light.
  float streak = clamp(a + b * (1.0 - a), 0.0, 0.5) * step(0.0, far_) * step(far_, 1.0)
    * smoothstep(420.0, 820.0, length(combed));
  vec3 wisp = mix(u_lit, u_rim, sunNear * 0.75 + 0.08);
  sky = mix(sky, wisp, streak * show * strong * (1.0 - hole) * (1.0 - 0.45 * thin));

  // ——— Middle and low: the clouds with bodies.
  float cover = 0.0;
  for (int h = 0; h < 2; h++) {
    vec2 at;
    vec4 t;
    float let_, soft, most, vapour;
    if (h == 0) {
      at = turned((from - pull * 0.75 - u_shift[1]) * per, u_turn.y);
      t = texture(u_mid, at * unit + 0.5) * held(at * unit + 0.5);
      // Its picture made small: the breath of vapour round each cloud.
      vapour = textureLod(u_mid, at * unit + 0.5, 3.2).r * held(at * unit + 0.5);
      let_ = u_cover.y;
      soft = 0.5;
      most = 0.54;
    } else {
      at = lowAt;
      t = low;
      vapour = textureLod(u_low, at * unit + 0.5, 3.2).r * held(at * unit + 0.5);
      let_ = u_cover.z;
      soft = 0.44;
      most = 0.97;
    }
    vec4 fine = texture(u_noise, at / (h == 0 ? 170.0 : 250.0) + vec2(u_time * 0.0041, -u_time * 0.0023));
    // The weather comes and goes over it, so that it is never twice the same.
    float weather = texture(u_noise, at / 2600.0 + vec2(u_time * 0.0011 + float(h) * 0.4, 0.17)).r - 0.5;
    float deep = t.r - let_ - weather * 0.22;
    float edge = 1.0 - smoothstep(0.0, 0.3, deep);
    // Its edge never stands still: wisps come off it and go.
    deep += ((fine.g - 0.56) * 0.07 * edge + (fine.r - 0.62) * 0.05) * smoothstep(-0.14, 0.06, deep);
    deep -= thin * 0.16 * fine.g;
    float body = smoothstep(-0.03, soft, deep);
    float breath = smoothstep(-0.16, 0.3, vapour - let_ - weather * 0.22 + (fine.r - 0.6) * 0.22) * 0.42;
    if (body <= 0.0 && breath <= 0.0) continue;
    // Translucent where it is thin.
    float alpha = body * (0.5 + 0.5 * smoothstep(0.08, 0.55, deep));
    alpha = (alpha + breath * (1.0 - alpha)) * most * show * strong * (1.0 - hole);
    alpha *= 1.0 - 0.3 * thin;
    // Lit from the sun behind the book: the side turned to it warm and bright, the far side and
    // the thick middle cool.
    float faces = t.g - 0.5 + (fine.r - 0.62) * 0.12;
    // Inside it billow on billow, each with a lit side and a shaded one.
    float billow = texture(u_noise, at / 190.0 + vec2(0.31, u_time * 0.0013)).r - 0.62;
    float dark = smoothstep(-0.34, 1.08, 0.2 + t.b * 0.46 + smoothstep(0.1, 0.75, deep) * 0.34 - faces * 1.6 - billow * 0.55);
    vec3 lit = mix(u_lit, u_rim, clamp(sunNear * 0.85 + faces * 0.4, 0.0, 1.0));
    vec3 cool = mix(mix(u_shade, ground, 0.3), u_rose, sunNear * 0.18);
    vec3 tone = mix(lit, cool, dark * (h == 0 ? 0.6 : 0.95));
    // The thin edge toward the sun shines.
    float shine = (1.0 - smoothstep(0.03, 0.24, deep)) * smoothstep(0.5, 0.82, t.g);
    tone = mix(tone, u_rim, shine * (0.35 + 0.65 * sunNear));
    tone += (1.0 - tone) * shine * (0.2 + 0.55 * sunNear);
    // Lit in gold by the hand, or by the wave.
    tone = mix(tone, u_gilt, max(warm, front) * (0.2 + 0.75 * edge));
    sky = mix(sky, tone, alpha);
    cover = cover + alpha * (1.0 - cover);
  }

  // Along their edges, where there is some cloud and not much, the hand and the wave gild them.
  float lit_ = max(warm, front);
  if (lit_ > 0.0) {
    float brim = smoothstep(0.02, 0.2, cover) * (1.0 - smoothstep(0.3, 0.75, cover));
    // Light more than paint, or it browns the blue.
    sky += (1.0 - sky) * u_gilt * brim * lit_ * 0.65;
    sky = mix(sky, u_gilt, brim * lit_ * 0.55);
  }

  // ——— The halo, clear where the cloud is thin and lost where it is thick.
  if (u_halo > 0.0) {
    float t = (r - u_ring) / 46.0 + 0.5;
    float band = smoothstep(-0.25, 0.3, t) * (1.0 - smoothstep(0.7, 1.35, t));
    float shown = band * u_halo * (1.0 - 0.82 * cover) * (0.74 + 0.26 * smoothstep(0.0, 0.3, ice + streak));
    sky = mix(sky, bow(t), shown * 0.3);
    sky += (1.0 - sky) * shown * 0.05;
  }

  // ——— Where a gust has opened the cloud the sunlight falls through, and its rim plays.
  if (hole > 0.0 || rim > 0.0) {
    // The blue beyond the cloud.
    sky = mix(sky, texture(u_sky, vec2(0.86, mix(0.25, 0.75, u_morning))).rgb, hole * 0.6);
    sky += (1.0 - sky) * u_ray * hole * (u_calm > 0.5 ? 0.3 : 0.16);
    sky = mix(sky, bow(hue), rim * 0.3 * (u_calm > 0.5 ? 0.0 : 1.0) * (0.45 + 0.55 * cover));
    sky += (1.0 - sky) * u_rim * rim * 0.12;
  }
  sky = mix(sky, u_gilt, front * 0.22);
  sky += (1.0 - sky) * u_rim * (front * 0.12 + warm * 0.07);

  // Behind the open book a hazier dawn.
  sky = mix(sky, u_haze, 0.3 * u_dim);

  // Rising or setting: the light comes from behind the book outward, through rose.
  float k = clamp(u_sun * 1.95 - away * 0.95, 0.0, 1.0);
  float alpha = smoothstep(0.0, 0.62, k);
  sky = mix(u_rose, sky, smoothstep(0.22, 1.0, k));
  color = vec4(sky * alpha, alpha);
}`,
};

/** The small buffer laid over the canvas, dithered so that no step shows. */
export const SPREAD = {
  vertex: COVER,
  fragment: `${HEAD}
uniform sampler2D u_soft;
uniform vec2 u_res;
uniform float u_level; // below 1 while the clouds thin out
out vec4 color;
void main() {
  vec4 c = texture(u_soft, gl_FragCoord.xy / u_res) * u_level;
  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  color = clamp(c + (dither - 0.5) / 255.0 * step(0.004, c.a), 0.0, 1.0);
}`,
};

/** A shape of a sheet of drawn ones (sprites.ts), one instance to a bird or a seed. */
const SPRITE = (cells: number, soft: boolean) => ({
  vertex: `${HEAD}
layout(location = 0) in vec4 a_at;   // place, turn, size
layout(location = 1) in vec4 a_look; // which, then ${soft ? "how soft and how strongly seen" : "how strongly seen"}
uniform vec2 u_css;
uniform float u_level;
out vec2 v_uv;
out float v_seen, v_soft;
out vec2 v_off;
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  float s = sin(a_at.z), c = cos(a_at.z);
  vec2 off = corner * a_at.w * ${soft ? "0.5" : "0.62"};
  vec2 px = a_at.xy + vec2(c * off.x - s * off.y, s * off.x + c * off.y);
  v_uv = vec2((a_look.x + corner.x * 0.5 + 0.5) / ${cells.toFixed(1)}, corner.y * 0.5 + 0.5);
  v_off = px;
  v_soft = ${soft ? "a_look.y" : "0.0"};
  v_seen = ${soft ? "a_look.z" : "a_look.y"} * u_level;
  gl_Position = vec4(px.x / u_css.x * 2.0 - 1.0, 1.0 - px.y / u_css.y * 2.0, 0.0, 1.0);
}`,
  fragment: `${HEAD}
uniform sampler2D u_sheet;
uniform vec4 u_tone;
uniform vec2 u_pole;
uniform float u_far;
uniform vec3 u_warm;
in vec2 v_uv, v_off;
in float v_seen, v_soft;
out vec4 color;
void main() {
  float near = 1.0 - smoothstep(0.1, 0.85, length(v_off - u_pole) / u_far);
  ${
    soft
      ? `vec4 found = texture(u_sheet, v_uv, v_soft * 2.6);
  // Light through the hairs: warmer toward the sun.
  color = vec4(mix(found.rgb, found.rgb * u_warm, near * 0.55), found.a) * v_seen;`
      : `float found = texture(u_sheet, v_uv).a;
  // A dark shape against the bright, warmed a little near the sun.
  vec3 tone = mix(u_tone.rgb, u_warm * 0.42, near * 0.45);
  color = vec4(tone, 1.0) * found * u_tone.a * v_seen;`
  }
}`,
});

export const BIRDS = SPRITE(BEATS + 1, false);
export const SEEDS = SPRITE(SEED_KINDS, true);

/** A gust where no sky of the card's own is drawn: the still clouds behind are covered over
    with the sky's colour there, and a thin rim of rainbow goes round it. */
export const PUFF_OPEN = {
  vertex: `${HEAD}
uniform vec2 u_css;
uniform vec4 u_gust;
out vec2 v_px;
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  v_px = u_gust.xy + corner * u_gust.z * 1.7;
  gl_Position = vec4(v_px.x / u_css.x * 2.0 - 1.0, 1.0 - v_px.y / u_css.y * 2.0, 0.0, 1.0);
}`,
  fragment: `${HEAD}
uniform sampler2D u_sky;
uniform vec4 u_gust;
uniform vec2 u_pole;
uniform float u_far, u_morning, u_calm, u_faint;
uniform vec3 u_ray;
in vec2 v_px;
out vec4 color;
void main() {
  vec2 d = v_px - u_gust.xy;
  float dist = length(d);
  float angle = atan(d.y, d.x);
  float R = u_gust.z * (0.35 + 0.65 * u_gust.w) * (1.0 + 0.12 * sin(angle * 3.0 + 1.7) + 0.07 * sin(angle * 7.0 + 4.0));
  float hole = (1.0 - smoothstep(R * 0.35, R * 1.2, dist)) * u_gust.w;
  float e = (dist - R) / (R * 0.22);
  float rim = exp(-e * e) * u_gust.w * (u_calm > 0.5 ? 0.0 : 0.3);
  vec3 sky = texture(u_sky, vec2(length(v_px - u_pole) / u_far, mix(0.25, 0.75, u_morning))).rgb;
  sky = mix(sky, texture(u_sky, vec2(0.86, mix(0.25, 0.75, u_morning))).rgb, 0.6);
  sky += (1.0 - sky) * u_ray * hole * 0.2;
  float t = clamp(e * 0.45 + 0.5, 0.0, 1.0);
  vec3 bow = clamp(vec3(1.6 - 2.0 * t, 1.1 - abs(t - 0.5), 2.0 * t - 0.4), 0.55, 1.0);
  color = vec4(sky, 1.0) * hole * 0.85;
  color += vec4(bow, 1.0) * rim * (1.0 - color.a);
  color *= u_faint;
}`,
};
