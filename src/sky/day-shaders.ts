/**
 * The programs of the day's sky (WebGL 2; DESIGN.md, Effects, and docs/ARCHITECTURE.md, The
 * sky by day). The clouds are painted pictures (scripts/clouds/), one to a ring of the whirl,
 * unrolled: round the pole along them, the logarithm of the distance down them. One pass finds
 * each pixel's place on every ring that reaches it, the nearest first, and stops once nothing
 * behind would show. Turning, the draw inward, a run, the hand, and a gap only move where on
 * a picture a pixel looks, so nothing is made in a frame.
 */
import { FIELD, GRAIN_OF_GOLD, NOISE, OUTLINE, STANDS } from "./aura-shader";
import { BEATS } from "./flock";
import { WAKE } from "./hand";
import { GAPS, RUN_LASTS, RUNS, SPREADS } from "./run";
import { HUSH } from "./shaders";
import { MOST_SHAFTS } from "./weather";
import { DETAIL, DETAIL_ROUND, GROUND, RINGS, SHEETS } from "./whirl";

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

const number = (v: number) => v.toFixed(4);

/** The colours of the rainbow, by 0 at its red to 4 at its blue. */
const BOW = `
vec3 bow(float t) {
  return t < 1.0 ? mix(vec3(1.0, 0.56, 0.5), vec3(1.0, 0.74, 0.42), t)
    : t < 2.0 ? mix(vec3(1.0, 0.74, 0.42), vec3(1.0, 0.95, 0.55), t - 1.0)
    : t < 3.0 ? mix(vec3(1.0, 0.95, 0.55), vec3(0.62, 0.95, 0.72), t - 2.0)
    : mix(vec3(0.62, 0.95, 0.72), vec3(0.58, 0.72, 1.0), t - 3.0);
}`;

/** The sky between the clouds, by the distance from the pole in chart units. */
const BEHIND = `
uniform vec3 u_sunlight, u_pale, u_blue, u_deep;
uniform float u_scale, u_far;
vec3 behind(float r) {
  float units = r / u_scale;
  vec3 c = mix(u_sunlight, u_pale, smoothstep(${number(GROUND.sunlight)}, ${number(GROUND.pale)}, units));
  c = mix(c, u_blue, smoothstep(${number(GROUND.pale)}, ${number(GROUND.blue)}, units));
  return mix(c, u_deep, smoothstep(${number(GROUND.blue)}, max(u_far / u_scale, ${number(GROUND.blue + 200)}), units));
}`;

/** A gap: a tear drawn out along the stream and twisted round its middle, its outline torn out
    of all shape by the fine picture, read in the gap's own place so that it rides with it. */
const GAP = `
uniform vec2 u_pole;
// g: xy where it is now, z how open, w how long along the stream, px. Gives how far open it
// stands at this place (0 to 1), how much of its curled lip is here, and how much of the shreds
// that trail from the lip; twist is how far what stands here is to be looked for elsewhere.
vec3 gap(sampler2D fine, vec2 px, vec4 g, float seed, inout vec2 twist, inout float glow) {
  vec2 d = px - g.xy;
  float size = 0.45 + 0.55 * g.z;
  if (g.z <= 0.0 || dot(d, d) > g.w * g.w * size * size) return vec3(0.0);
  float turn = g.z * 1.1 * exp(-dot(d, d) / (g.w * g.w * size * size * 0.1));
  float s = sin(turn), c = cos(turn);
  vec2 turned = vec2(c * d.x + s * d.y, c * d.y - s * d.x);
  twist += (d - turned) * 0.45;
  vec2 out_ = normalize(g.xy - u_pole + 0.001);
  vec2 local = vec2(dot(turned, vec2(-out_.y, out_.x)), dot(turned, out_));
  vec2 at = local / (vec2(1.1, 0.62) * g.w) + seed;
  float broad = textureLod(fine, at, 0.0).b - 0.5;
  float close = textureLod(fine, at * 2.7 + 0.5, 0.0).b - 0.5;
  vec2 q = local / (vec2(0.5, 0.2) * g.w * size);
  // Its ends trail after the stream.
  q.y += q.x * q.x * 0.35;
  float m = length(q) + broad * 1.1 + close * 0.45;
  float there = smoothstep(0.0, 0.25, g.z);
  float lip = (1.0 - smoothstep(0.02, 0.34, abs(m - 1.05))) * there;
  // The light that falls through is brightest in its middle.
  glow = max(glow, exp(-dot(q, q) * 1.3) * there);
  // The threads that trail from the lip are soft ones.
  return vec3((1.0 - smoothstep(0.55, 1.15, m)) * there, lip, lip * smoothstep(-0.1, 0.5, close));
}`;

/** The whirl: the sky behind, the rings of cloud, the sun in the eye, the halo. Its colour as it
    is; in the fourth channel, how much of the book's aura lies there. */
export const WHIRL = {
  vertex: COVER,
  fragment: `${HEAD}
uniform vec2 u_css, u_buf;
uniform float u_zoom;        // buffer px to a CSS px
uniform float u_eye;         // the eye's radius, CSS px
uniform sampler2D u_near, u_mid, u_distant, u_fine;
uniform vec4 u_ring[${RINGS.length}];       // turns gone round, periods drawn in, shift aside (CSS px)
uniform vec4 u_band[${RINGS.length}];
uniform vec4 u_kind[${RINGS.length}];       // period, paleness, turns of one run
uniform vec3 u_boil;         // where the fine picture stands: its own slow drift, and the draw inward
uniform float u_woken, u_sun, u_dim, u_stretch, u_breath, u_halo, u_around, u_front, u_calm;
uniform vec2 u_waved;        // the wave of gold: how strong, and how much of its gold stays
uniform vec4 u_run[${RUNS}];          // where from, seconds since, how much
uniform float u_done, u_running;
uniform vec4 u_stir[${WAKE}];
uniform float u_glow[${WAKE}];
uniform float u_reach, u_awake;
uniform vec3 u_cloud, u_body, u_shade, u_core, u_gilt, u_haze;
// xy where it is now, z how open, w how long along the stream, px.
uniform vec4 u_gap[${GAPS}];
// The shafts of sun: angle and half width in turns, how strong, and a number of its own.
uniform vec4 u_shaft[${MOST_SHAFTS}];
uniform vec2 u_shafts;       // how far out they have fallen (CSS px), seconds since they began
${BOW}
${BEHIND}
${GAP}
${NOISE}${OUTLINE}
#define AURA_ONE_READ
${FIELD}
out vec4 color;

vec2 px, from, way, across, pull;
float r, v, angle, base, carried, warm, front, gilded, coming, unrisen;

float runWay(float t) {
  return t * t * t * (35.0 + t * (-105.0 + t * (126.0 + t * (-70.0 + t * 15.0))));
}

// What the gaps do at this pixel: how far torn open, their lips and shreds, and their light.
float torn = 0.0, lip = 0.0, shred = 0.0, glow = 0.0;
// Where a gap is, how much cloud there was to tear: threads trail only from that.
float stood = 0.0;
// How far the wall has grown thin here, to let the sun through.
float part = 0.0;

// What one ring holds at this pixel: its colour, and how much of it there is.
vec4 ring(sampler2D sheet, vec2 size, vec4 place, vec4 band, vec4 kind) {
  // The ring is seen aside of where it stands: by the pointer's depth, and by the hand.
  vec2 aside = place.zw + pull;
  float vv = v - dot(way, aside) / r;
  float open = vv - u_dim * 0.16;
  float there = smoothstep(band.x, band.y, open) * (1.0 - smoothstep(band.z, band.w, open));
  if (there <= 0.0) return vec4(0.0);
  // Toward the eye what is left of a cloud is drawn out along the stream, soft and thin, and
  // dissolves in the light.
  float wisp = 1.0 - smoothstep(-0.2, 0.3, vv);
  float turn = angle - place.x - kind.z * carried - dot(across, aside) / (r * TAU) + unrisen * 0.06 - wisp * wisp * 0.045;
  // Drawn in: further in by the clouds' own drift, by the light of the pages, and in long
  // streaks while the sky surges; on arrival they rise out of the eye and begin to turn.
  float deep = vv * (1.0 - 0.42 * u_stretch) + u_dim * 0.4 + unrisen * 0.45;
  // The fine picture: round lumps and torn threads at the screen's own size. It drifts over
  // the ring, so the heads it lies on swell and fold.
  vec2 near = vec2(turn * ${number(DETAIL_ROUND)}, deep * ${number(DETAIL_ROUND)} / TAU + u_boil.z);
  vec3 fine = textureLod(u_fine, near + u_boil.xy, max(0.0, ${number(Math.log2(DETAIL * DETAIL_ROUND))} - base)).rgb;
  vec2 at = vec2(turn, deep / kind.x + place.y) + (fine.rb - 0.5) * vec2(0.0035, 0.012);
  // About a gap the picture is read soft, so that what is torn and twisted there is curled
  // cloud and soft threads, not splinters.
  float soft = max(max(lip, torn), wisp * 0.6);
  vec3 t = textureLod(sheet, at, max(0.0, log2(size.x) - base) + soft * 1.6).rgb;

  // Screen px to a texel: an edge is kept a pixel or two wide however large the cloud is.
  float large = exp2(base - log2(size.x));
  // About a gap edges are soft, so that what is torn there is curled cloud and not splinters.
  float edge = mix(clamp(0.21 / large, 0.035, 0.2), 0.34, soft);
  float rim = smoothstep(0.12, 0.4, t.r) * (1.0 - smoothstep(0.62, 0.9, t.r));
  float d = t.r + (fine.r - 0.5) * 0.14 * rim * (1.0 - soft);
  // As the book opens the thin and the near go into the light of the pages first, the heavy
  // after them; on closing they come back the other way round.
  float gone = smoothstep(0.0, 0.3, u_dim - clamp((d - 0.45) * 1.1 + (vv + 0.1) * 0.7, 0.0, 0.7));
  d -= gone * 0.7 * (1.0 - smoothstep(0.05, 0.55, vv));
  // Toward a ring's ends its clouds are torn away, not faded; a gap tears them too, and they
  // gather out of specks as day comes.
  if (lip > 0.0) stood = max(stood, smoothstep(0.2, 0.55, d) * there);
  d -= (1.0 - there) * 0.3 + torn * 0.85 + part * 0.34 + (1.0 - coming) * (0.95 - fine.g * 0.7);
  float solid = smoothstep(0.5 - edge, 0.5 + edge, d);
  float thin = clamp(d, 0.0, 0.5);
  float alpha = max(solid, thin * thin * 1.7);
  // What is torn thin there goes into the light.
  alpha *= 1.0 - 0.6 * soft * (1.0 - solid);
  alpha *= 1.0 - 0.3 * wisp;
  alpha *= smoothstep(0.0, 0.75, there) * smoothstep(0.0, 0.35, coming);
  if (alpha <= 0.002) return vec4(0.0);

  float lit = t.g + (fine.g - 0.5) * 0.09;
  float dark = t.b - (fine.g - 0.5) * 0.06;
  vec3 c = mix(u_body, u_shade, smoothstep(0.12, 0.56, dark));
  c = mix(c, u_core, smoothstep(0.52, 0.95, dark));
  c = mix(c, u_body, smoothstep(0.2, 0.6, lit));
  c = mix(c, u_cloud, smoothstep(0.54, 0.86, lit));
  // Thin cloud lets the light through.
  c = mix(c, u_cloud, (1.0 - solid) * 0.5);
  // Where it was torn open its edges curl and shine.
  c = mix(c, u_cloud, lip * smoothstep(0.2, 0.8, fine.g + 0.25) * 0.65);
  // Its edges light up white under the hand, and gold where the wave passes.
  float edged = 1.0 - smoothstep(0.55, 0.9, d);
  c = mix(c, u_cloud, warm * (0.3 + 0.7 * edged));
  // Where the wall grows thin for the sun its edges blaze.
  c = mix(c, mix(u_sunlight, u_gilt, 0.35), min(1.0, part * 1.2) * (1.0 - smoothstep(0.5, 0.68, d)));
  c = mix(c, u_gilt, min(1.0, gilded * (0.3 + 0.7 * edged) + front * 0.4));
  return vec4(c, 1.0) * alpha;
}

void main() {
  px = vec2(gl_FragCoord.x, u_buf.y - gl_FragCoord.y) / u_zoom;
  from = px - u_pole;
  r = max(length(from), 1.0);
  way = from / r;
  across = vec2(-way.y, way.x);
  angle = atan(from.y, from.x) / TAU;
  v = log(r / u_eye);
  base = log2(TAU * r * u_zoom);
  float away = r / u_far;
  float units = r / u_scale;

  // Rising or setting: the day comes out of the eye outward, and leaves from the edges in.
  float k = clamp(u_sun * 1.95 - away * 0.95, 0.0, 1.0);
  float woken = clamp(u_woken * 1.9 - away * 0.9, 0.0, 1.0);
  coming = min(smoothstep(0.1, 1.0, k), smoothstep(0.0, 0.85, woken));
  unrisen = (1.0 - woken) * (1.0 - woken);

  // ——— The hand: the clouds are pushed after it, and curl into a small whirl where it went.
  pull = vec2(0.0);
  warm = 0.0;
  if (u_awake > 0.5) {
    vec2 curl = vec2(0.0);
    for (int i = 0; i < ${WAKE}; i++) {
      vec2 d = px - u_stir[i].xy;
      float near = max(0.0, 1.0 - dot(d, d) / (u_reach * u_reach));
      if (near <= 0.0) continue;
      near *= near;
      float strong = length(u_stir[i].zw);
      pull += u_stir[i].zw * near * 0.8;
      // Turned about that place, up to 140 degrees at a fast hand's middle.
      float turn = 2.44 * min(1.0, strong / 60.0) * near * near;
      float s = sin(turn), c = cos(turn);
      curl += (d - vec2(c * d.x + s * d.y, c * d.y - s * d.x)) * 0.45;
      warm = max(warm, near * u_glow[i] * 0.8);
    }
    float most = length(pull);
    if (most > 60.0) pull *= 60.0 / most;
    float wound = length(curl);
    if (wound > 80.0) curl *= 80.0 / wound;
    pull = (pull + curl) * (1.0 - 0.67 * u_dim);
    warm *= 1.0 - 0.5 * u_dim;
  }

  // ——— A run: the push reaches farther places later.
  carried = u_done;
  if (u_running > 0.5) {
    for (int i = 0; i < ${RUNS}; i++) {
      if (u_run[i].w <= 0.0) continue;
      float since = u_run[i].z - length(px - u_run[i].xy) / (u_far * 2.0) * ${number(SPREADS)};
      carried += u_run[i].w * runWay(clamp(since / ${number(RUN_LASTS)}, 0.0, 1.0));
    }
  }

  // ——— The wave of gold.
  front = 0.0;
  gilded = 0.0;
  if (u_front >= 0.0) {
    // A bright edge and a soft wake, 220 px together; the gold it lays on every edge it passes
    // stays for a moment.
    float q = r - u_front;
    float x = q > 0.0 ? q / 30.0 : q / 100.0;
    front = exp(-x * x) * u_waved.x;
    gilded = max(front, q < 0.0 ? exp(q / 320.0) * u_waved.y : 0.0);
    pull += way * 40.0 * front;
  }

  // ——— The gaps, which twist the cloud round them as they open.
  vec2 twist = vec2(0.0);
  for (int i = 0; i < ${GAPS}; i++) {
    vec3 found = gap(u_fine, px, u_gap[i], float(i) * 0.37, twist, glow);
    torn = max(torn, found.x);
    lip = max(lip, found.y);
    shred = max(shred, found.z);
  }
  // A sky that is to be calm only thins and brightens there.
  if (u_calm > 0.5) {
    twist = vec2(0.0);
    torn *= 0.45;
    lip *= 0.6;
    shred = 0.0;
  }
  pull += twist;

  // ——— The shafts of sun, from the eye outward: toward the one who looks up they spread,
  // and go soft and faint, and each is made of finer rays of its own.
  float beam = 0.0, beside = 0.0;
  part = 0.0;
  if (u_shafts.x > 0.0) {
    float turned = angle - dot(across, pull) / (r * TAU);
    float spread = smoothstep(-0.2, 1.6, v);
    for (int i = 0; i < ${MOST_SHAFTS}; i++) {
      vec4 shaft = u_shaft[i];
      if (shaft.z <= 0.0) continue;
      float q = (fract(turned - shaft.x + 0.5) - 0.5) / (shaft.y * (0.65 + 0.7 * spread));
      if (abs(q) >= 3.0) continue;
      beside = max(beside, shaft.z * (1.0 - smoothstep(0.9, 3.0, abs(q))));
      float rays = 0.82 + 0.18 * sin(q * 3.1 + shaft.w + u_shafts.y * 0.23) * sin(q * 6.7 + shaft.w * 2.7 - u_shafts.y * 0.31);
      beam += shaft.z * (1.0 - smoothstep(0.55, 1.05 + 0.15 * spread, abs(q))) * rays;
    }
    float reached = 1.0 - smoothstep(u_shafts.x - 280.0, u_shafts.x, r);
    beam = min(beam, 1.0) * reached * (1.0 - 0.2 * spread);
    beside *= reached;
    part = beside * (1.0 - smoothstep(0.3, 1.3, v));
  }

  // ——— The rings, the nearest first.
  vec4 sum = ring(u_near, vec2(${SHEETS.near.width}.0, ${SHEETS.near.height}.0), u_ring[0], u_band[0], u_kind[0]);
  sum.rgb = mix(sum.rgb, u_pale * sum.a, u_kind[0].y);
  // What stands before the shafts.
  float before = sum.a;
  ${[1, 2, 3]
    .map(
      (i) => `if (sum.a < 0.985) {
    vec4 next = ring(${["u_near", "u_mid", "u_distant", "u_distant"][i]}, vec2(${SHEETS[RINGS[i].sheet].width}.0, ${SHEETS[RINGS[i].sheet].height}.0), u_ring[${i}], u_band[${i}], u_kind[${i}]);
    next.rgb = mix(next.rgb, u_pale * next.a, u_kind[${i}].y);
    sum += next * (1.0 - sum.a);
  }`,
    )
    .join("\n  ")}
  // Behind the open book they stand at half strength, with less contrast.
  sum *= 1.0 - 0.3 * u_dim;

  vec3 sky = behind(r);
  float cover = sum.a;
  sky = sum.rgb + sky * (1.0 - cover);

  // ——— The sun straight overhead, behind the book: its bloom lies over everything.
  float bloom = 1.0 - smoothstep(240.0, 940.0 + 100.0 * u_breath, units);
  bloom = bloom * bloom * (1.0 - 0.35 * u_dim);
  sky = mix(sky, u_sunlight, bloom * 0.9);
  // Sunlight falls through where the cloud is torn.
  sky += (u_sunlight - sky) * glow * (1.0 - 0.7 * cover) * 0.6;
  sky = mix(sky, u_cloud, shred * stood * (1.0 - 0.6 * cover) * 0.55);
  // Their light lies in the air, over cloud and blue alike, so that each runs straight
  // through: the air beside it a shade deeper, the nearest clouds a little before it.
  if (u_shafts.x > 0.0) {
    float unlit = max(0.0, beside - beam) * smoothstep(-0.4, 0.5, v);
    // Never deeper than the deepest blue of the day, on which black text still reads (4.5:1).
    sky = max(sky * (1.0 - unlit * vec3(0.26, 0.18, 0.07)), min(sky, u_deep));
    sky = mix(sky, mix(u_sunlight, u_gilt, 0.2), beam * (1.0 - 0.2 * before) * 0.28);
  }

  // ——— The halo, clear where the cloud is thin and lost where it is thick.
  if (u_halo > 0.0) {
    float h = (r - u_around) / 50.0 + 0.5;
    float band = smoothstep(-0.25, 0.3, h) * (1.0 - smoothstep(0.7, 1.25, h));
    float shown = band * u_halo * (1.0 - 0.7 * cover);
    if (shown > 0.0) {
      // Red within, blue without.
      sky = mix(sky, bow(clamp(h, 0.0, 1.0) * 4.0), shown * 0.35);
    }
  }

  // ——— The wave and the hand light the air too.
  float rim = u_waved.x > 0.0 ? pow(front / u_waved.x, 8.0) * u_waved.x : 0.0;
  // The wave itself in the air: gold, its edge near white.
  sky = mix(sky, u_gilt, min(1.0, front * 0.5 + gilded * 0.12));
  sky += (1.0 - sky) * (mix(u_sunlight, u_cloud, 0.4) * rim * 0.7 + u_cloud * warm * 0.12);
  sky = mix(sky, u_haze, 0.34 * u_dim);

  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  // The aura goes after the hand with the clouds.
  float light = aura(from / (u_scale * 1000.0), pull * 0.6 / (u_scale * 1000.0)).x;
  color = vec4(sky, light) + (dither - 0.5) / 255.0;
}`,
};

/** The small buffer laid over the canvas, as far as the day has risen; and the book's aura, the
    sun behind it: sunlight into gold, the blue of the eye round it a little deeper. */
export const SPREAD = {
  vertex: COVER,
  fragment: `${HEAD}
uniform float u_ratio;       // canvas px to a CSS px
${HUSH}${OUTLINE}${STANDS}
uniform sampler2D u_soft;
uniform vec2 u_res;
uniform float u_level;       // below 1 while the sky comes up
uniform float u_sun, u_far;  // how far the day has risen; the pole to the farthest corner, CSS px
uniform vec3 u_place;        // the book's middle and height, canvas px
uniform float u_shown;       // how much of the aura is seen
uniform vec3 u_sunlight, u_gilt, u_blue, u_cloud;
uniform vec2 u_rays;         // how far the rays have gone round, turns; how far the aura has lifted off
out vec4 color;
void main() {
  vec4 found = texture(u_soft, gl_FragCoord.xy / u_res);
  vec2 px = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y);
  // Rising or setting: the day comes out of the eye outward, and leaves from the edges in.
  float alpha = smoothstep(0.0, 0.6, clamp(u_sun * 1.95 - length(px - u_place.xy) / u_ratio / u_far * 0.95, 0.0, 1.0));
  vec3 sky = found.rgb;
  if (u_shown > 0.0) {
    vec2 p = (px - u_place.xy) / u_place.z;
    float d = outline(p);
    if (d < u_look.x * 1.75) {
      float open_ = u_shown * hushed(px);
      vec2 stood = stands(p, found.a);
      float light = min(1.0, stood.x) * open_;
      // The sun itself, behind the book, and its rays: warm light with a direction, the sky
      // between them the eye's own blue a little deeper.
      float sun = exp(-max(d, 0.0) / (u_look.x * 0.35 + 0.015)) * (1.0 - smoothstep(1.2, 1.75, d / max(u_look.x, 0.001)))
        * (1.0 - smoothstep(0.0, 0.6, u_rays.y));
      // Straight rays from behind the book, of two widths, each with a length of its own, going
      // round with the sky; the folds of the soft buffer breathe in them.
      float a = fract(atan(p.y * 0.78, p.x) / 6.28318531 - u_rays.x) * 6.28318531;
      float beams = sin(a * 9.0 + 2.4 * sin(a * 2.0 + 1.0)) * 0.5 + sin(a * 17.0 + 2.0 * sin(a * 3.0 + 4.0)) * 0.32
        + sin(a * 37.0 + 1.5 * sin(a * 5.0 + 2.0)) * 0.18;
      // Soft at their sides, the finer ones riding on the broad.
      beams = smoothstep(-0.45, 0.75, beams);
      float own = u_look.x * (1.0 + 0.45 * sin(a * 7.0 + 2.0 * sin(a * 2.0 + 0.5)));
      float fall = 1.0 - smoothstep(0.0, own * 1.45, max(d, 0.0));
      float lit = min(1.0, fall * mix(u_look.y * 0.6, 1.0, beams) * (0.55 + 0.75 * light) * u_look.z * 1.25)
        * step(0.001, u_look.z) * open_ * (1.0 - smoothstep(1.3, 1.75, d / max(u_look.x, 0.001)));
      // Lifting off, the rays go with the torn light.
      lit *= mix(1.0, smoothstep(0.03, 0.4, light), smoothstep(0.0, 0.3, u_rays.y));
      float round_ = smoothstep(-0.02, 0.04, d) * (1.0 - smoothstep(u_look.x * 0.7, u_look.x * 1.5, d));
      // The eye's blue and its cream, and never a cloud.
      float eye = max(1.0 - smoothstep(0.55, 0.85, sky.r), smoothstep(0.01, 0.1, sky.r - sky.b));
      float gap = (1.0 - smoothstep(0.05, 0.6, lit)) * (1.0 - sun);
      sky = mix(sky, u_blue, round_ * eye * gap * min(1.0, u_look.z) * open_ * (0.4 + 0.4 * u_look.w) * (1.0 - 0.6 * beams));
      // Sunlight by the edge, gold farther out, and never darker than what it falls on.
      vec3 ray = mix(u_sunlight, u_gilt, 0.4 + 0.45 * smoothstep(0.0, 0.02 + u_look.x * 0.8, d));
      float much = min(1.0, lit * 0.95 + sun * open_ * min(1.0, u_look.z) * (0.3 + 0.3 * u_look.w));
      vec3 lighted = mix(sky, ray, much);
      sky = lighted + max(0.0, dot(sky - lighted, vec3(0.2126, 0.7152, 0.0722)));
      // Hottest at the book's edge.
      // Gold-white there, warmer than the eye's cream behind it.
      sky = mix(sky, mix(u_sunlight, u_gilt, 0.3), (1.0 - smoothstep(0.0, 0.04, d)) * min(1.0, lit * 1.6));
      sky = mix(sky, u_cloud, (1.0 - smoothstep(0.0, 0.028, d)) * min(1.0, lit) * 0.5);
      // The light of its deep breath, white.
      sky = mix(sky, u_cloud, min(1.0, stood.y * open_));
    }
  }
  color = vec4(sky, 1.0) * alpha * u_level;
}`,
};

/** The weather of a moment (weather.ts), one instance to each: a drop of the sunshower, a
    streak that fades to its tail; or a mote or a glint, a soft round speck. */
export const DROPS = {
  vertex: `${HEAD}
layout(location = 0) in vec4 a_at;   // place, and the way back to its tail
layout(location = 1) in vec4 a_look; // width, how strongly seen, its colour, whether a glint
uniform vec2 u_css;
uniform float u_level;
out vec2 v_at;
out vec3 v_shape;                    // length, half width, how strongly seen
out float v_tint, v_glint;
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  float length_ = length(a_at.zw);
  vec2 axis = length_ > 0.0 ? a_at.zw / length_ : vec2(1.0, 0.0);
  // A drop the sun sparks on needs room for the spark about its head.
  float reach = a_look.x + 1.5 + (length_ > 0.0 ? a_look.w * 6.0 : 0.0);
  v_at = vec2(mix(-reach, length_ + reach, corner.x), mix(-reach, reach, corner.y));
  v_shape = vec3(length_, a_look.x * 0.5, a_look.y * u_level);
  v_tint = a_look.z;
  v_glint = a_look.w;
  vec2 px = a_at.xy + axis * v_at.x + vec2(-axis.y, axis.x) * v_at.y;
  gl_Position = vec4(px.x / u_css.x * 2.0 - 1.0, 1.0 - px.y / u_css.y * 2.0, 0.0, 1.0);
}`,
  fragment: `${HEAD}
uniform vec3 u_light, u_warm, u_edge, u_gilt;
in vec2 v_at;
in vec3 v_shape;
in float v_tint, v_glint;
out vec4 color;
${BOW}
void main() {
  float away = length(vec2(max(max(-v_at.x, v_at.x - v_shape.x), 0.0), v_at.y));
  vec3 tone = v_tint > 0.0 ? bow(v_tint * 4.0) : mix(u_light, u_warm, 0.3);
  if (v_shape.x <= 0.0) {
    // A speck: soft all round; a glint of the shower has a gold about it, the sun's in it.
    float speck = 1.0 - smoothstep(0.0, v_shape.y + 0.6, away);
    float about = (1.0 - smoothstep(0.0, v_shape.y * 2.0 + 1.0, away)) * v_glint;
    color = vec4(mix(tone, u_gilt, about * (1.0 - speck) * 0.35), 1.0) * max(speck, about * 0.6) * v_shape.z;
    return;
  }
  // A drop: a bead of light where it leads, with a little glow of the sun about it, and a
  // thread behind that thins to nothing; along one side the deeper blue of what the water
  // bends, so that it shows against white cloud and the cream of the eye too.
  float along = clamp(v_at.x / v_shape.x, 0.0, 1.0);
  float thick = v_shape.y * (1.0 - 0.65 * along);
  float fade = 1.0 - 0.75 * along * along;
  float bead = length(v_at - vec2(v_shape.y, 0.0));
  float glint = 1.0 - smoothstep(0.0, v_shape.y * 2.6 + 0.8, bead);
  float core = max(
    (1.0 - smoothstep(thick - 0.35, thick + 0.65, away)) * fade,
    max(1.0 - smoothstep(v_shape.y * 0.7, v_shape.y * 1.5, bead), glint * glint * 0.7));
  float rim = smoothstep(-0.3, 0.5, v_at.y) * (1.0 - smoothstep(thick + 0.3, thick + 1.8, away)) * fade;
  color = vec4(mix(tone, u_gilt, glint * 0.6 * step(v_shape.y, bead)), 1.0) * core * v_shape.z;
  color += vec4(u_edge, 1.0) * rim * min(1.0, v_shape.z * 1.4) * (1.0 - color.a);
  if (v_glint > 0.0) {
    // The sun catches it: a small star of four points, gold at its ends, over the head.
    vec2 from = abs(v_at - vec2(v_shape.y, 0.0));
    float arm = 3.0 + 4.0 * v_glint;
    float star = max(
      (1.0 - smoothstep(0.0, 1.3, from.y)) * (1.0 - smoothstep(0.0, arm, from.x)),
      (1.0 - smoothstep(0.0, 1.3, from.x)) * (1.0 - smoothstep(0.0, arm, from.y)));
    float heart = 1.0 - smoothstep(0.0, v_shape.y + 1.6, length(from));
    float flare = max(star, heart) * v_glint;
    color = vec4(mix(u_gilt, u_light, heart), 1.0) * flare + color * (1.0 - flare);
  }
}`,
};

/** A gap where the machine draws no sky of its own: over the still picture, the sky behind
    shows through a torn hole with bright edges. */
export const TORN = {
  vertex: `${HEAD}
uniform vec2 u_css;
uniform vec4 u_hole;
out vec2 v_px;
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  v_px = u_hole.xy + corner * u_hole.w;
  gl_Position = vec4(v_px.x / u_css.x * 2.0 - 1.0, 1.0 - v_px.y / u_css.y * 2.0, 0.0, 1.0);
}`,
  fragment: `${HEAD}
uniform sampler2D u_fine;
uniform vec4 u_hole;
uniform float u_faint;
uniform vec3 u_cloud;
in vec2 v_px;
out vec4 color;
${BEHIND}
${GAP}
void main() {
  vec2 twist = vec2(0.0);
  float glow = 0.0;
  vec3 found = gap(u_fine, v_px, u_hole, 0.0, twist, glow);
  vec3 sky = mix(behind(length(v_px - u_pole)), u_sunlight, glow * 0.75);
  color = vec4(sky, 1.0) * found.x * 0.92;
  color += vec4(u_cloud, 1.0) * max(found.z, found.y * 0.35) * (1.0 - color.a);
  color *= u_faint;
}`,
};

/** A bird of the sheet of drawn ones (sprites.ts), one instance to a bird. After the flock, in
    the same draw, the aura's grains of gold, each below 0 in how strongly it is seen. */
export const BIRDS = {
  vertex: `${HEAD}
uniform float u_ratio; // 1: all here is in CSS px
${HUSH}${OUTLINE}${GRAIN_OF_GOLD}
layout(location = 0) in vec4 a_at;   // place, turn, size
layout(location = 1) in vec4 a_look; // which, how strongly seen
uniform vec2 u_css, u_pole;
uniform float u_level;
uniform int u_flocked;               // how many of the instances are birds
uniform float u_grains, u_time, u_tall; // how strongly the grains are seen; the book's height
out vec2 v_uv;
out float v_seen;
out vec2 v_off;
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  if (gl_InstanceID >= u_flocked) {
    float i = float(gl_InstanceID - u_flocked);
    vec3 gold = goldGrain(i, u_time, u_look.x);
    vec2 at = u_pole + gold.xy * u_tall;
    v_seen = -gold.z * u_grains * hushed(at) * (0.75 + 0.25 * sin(u_time * 3.0 + i));
    v_uv = corner;
    v_off = at + corner * (3.5 + 4.5 * pow(chanced(i), 2.0));
    gl_Position = v_seen < -0.002 ? vec4(v_off.x / u_css.x * 2.0 - 1.0, 1.0 - v_off.y / u_css.y * 2.0, 0.0, 1.0)
      : vec4(2.0, 2.0, 0.0, 1.0);
    return;
  }
  float s = sin(a_at.z), c = cos(a_at.z);
  vec2 off = corner * a_at.w * 0.62;
  vec2 px = a_at.xy + vec2(c * off.x - s * off.y, s * off.x + c * off.y);
  v_uv = vec2((a_look.x + corner.x * 0.5 + 0.5) / ${(BEATS + 1).toFixed(1)}, corner.y * 0.5 + 0.5);
  v_off = px;
  v_seen = a_look.y * u_level;
  gl_Position = vec4(px.x / u_css.x * 2.0 - 1.0, 1.0 - px.y / u_css.y * 2.0, 0.0, 1.0);
}`,
  fragment: `${HEAD}
uniform sampler2D u_sheet;
uniform vec4 u_tone;
uniform vec2 u_pole;
uniform float u_far;
uniform vec3 u_warm, u_gold;
in vec2 v_uv, v_off;
in float v_seen;
out vec4 color;
void main() {
  if (v_seen < 0.0) {
    // A grain: gold, its middle as bright as the sun.
    float far = dot(v_uv, v_uv);
    color = vec4(mix(u_gold, u_warm, exp(-14.0 * far)), 1.0) * -v_seen * max(0.0, exp(-6.0 * far) - 0.0025);
    return;
  }
  float near = 1.0 - smoothstep(0.1, 0.85, length(v_off - u_pole) / u_far);
  float found = texture(u_sheet, v_uv).a;
  // A dark shape against the bright, warmed a little near the sun.
  vec3 tone = mix(u_tone.rgb, u_warm * 0.42, near * 0.45);
  color = vec4(tone, 1.0) * found * u_tone.a * v_seen;
}`,
};
