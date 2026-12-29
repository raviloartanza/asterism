/**
 * The programs of the day's sky (WebGL 2; DESIGN.md, Effects, and docs/ARCHITECTURE.md, The
 * sky by day). The clouds are painted pictures (scripts/clouds/), one to a ring of the whirl,
 * unrolled: round the pole along them, the logarithm of the distance down them. One pass finds
 * each pixel's place on every ring that reaches it, the nearest first, and stops once nothing
 * behind would show. Turning, the draw inward, a run, the hand, and a gap only move where on
 * a picture a pixel looks, so nothing is made in a frame.
 */
import { BEATS } from "./flock";
import { WAKE } from "./hand";
import { GAPS, RUN_LASTS, RUNS, SPREADS } from "./run";
import { MOST_RAYS } from "./rays";
import { BANKS_PERIOD, BLOOM, DETAIL, DETAIL_ROUND, RINGS, SHEETS } from "./whirl";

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

/** How far the clouds are blown for each px the hand's dust is pushed: 44 px of the one is 28
    of the other. */
const BLOWN = 28 / 44;

/** The sky between the clouds: round the book, by the distance from the pole in chart units,
    the sunlight gives way to the pale of the eye and that to the blue; toward the window's
    edges, whatever its shape, the blue deepens to cobalt; and the fields of blue drift over it
    (fields-pass.ts). sky.css lays the first paint with the same. */
const BEHIND = `
uniform vec3 u_sunlight, u_pale, u_blue, u_deep, u_cobalt;
uniform float u_scale;
uniform sampler2D u_ground;  // the day's ground with its fields of blue (fields-pass.ts)
uniform vec4 u_over;         // the pole, and the window, CSS px
vec3 behind(vec2 from) {
  vec2 uv = (from + u_over.xy) / u_over.zw;
  return texture(u_ground, vec2(uv.x, 1.0 - uv.y)).rgb;
}`;

/** The far clouds (DESIGN.md, Effects: Far clouds and haze): two ranks of one painted picture far
    behind the great clouds, the farther paler, bluer, and slower. Neither the hand nor a run
    moves them. Near a text the blue is never deeper than one that black words can be read on.
    Needs what the whirl has of its place: angle, v, base, coming. */
const LAYERS = `
uniform sampler2D u_banks;
uniform vec4 u_sail[2];      // turns gone round, periods drawn in, how thick at its thickest: least, most
uniform float u_swell;       // where the swelling and thinning stands, turns
uniform vec4 u_hush[4];      // the texts: left, top, right, bottom, CSS px
float quiet(vec2 p) {
  float open_ = 1.0;
  for (int i = 0; i < 4; i++) {
    if (u_hush[i].z <= u_hush[i].x) continue;
    vec2 d = max(max(u_hush[i].xy - p, p - u_hush[i].zw), 0.0);
    open_ *= smoothstep(0.0, 72.0, length(d));
  }
  return open_;
}
vec3 distant(vec3 c) {
  // They dissolve in the light of the eye.
  float seen = coming * smoothstep(-0.2, 0.15, v);
  if (seen <= 0.0) return c;
  float lod = max(0.0, log2(float(textureSize(u_banks, 0).x)) - base);
  // The farther rank first.
  for (int i = 1; i >= 0; i--) {
    vec3 t = textureLod(u_banks, vec2(angle - u_sail[i].x, v / ${number(BANKS_PERIOD)} + u_sail[i].y), lod).rgb;
    float thick = mix(u_sail[i].z, u_sail[i].w, 0.5 + 0.5 * sin(TAU * (u_swell + t.g)));
    // In tones between the middle one of a cloud and the blue behind it; hardly any shade.
    vec3 tone = mix(u_body, u_cloud, 0.35 * t.b);
    if (i == 1) tone = mix(tone, c, 0.25);
    c = mix(c, tone, t.r * thick * seen);
  }
  return c;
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

/** The whirl: the sky behind, the rings of cloud, the sun in the eye, and the rays that break
    out from behind a cloud. */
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
uniform float u_woken, u_sun, u_dim, u_stretch, u_breath, u_front, u_calm;
uniform vec2 u_waved;        // the wave of gold: how strong, and how much of its gold stays
uniform vec4 u_run[${RUNS}];          // where from, seconds since, how much
uniform float u_done, u_running;
uniform vec4 u_stir[${WAKE}];
uniform float u_glow[${WAKE}];
uniform float u_reach, u_awake;
uniform float u_far;
uniform vec3 u_cloud, u_body, u_shade, u_core, u_gilt, u_haze;
// xy where it is now, z how open, w how long along the stream, px.
uniform vec4 u_gap[${GAPS}];
// The rays from behind a cloud, two bursts at most: the cloud's place (CSS px), the way the fan's middle points
// (turns), and how strongly they are there; half the cloud's breadth and height, its ring, and
// how far the rays reach, px; and each ray: its way from the middle and half its width, turns,
// its length, px, and how strong.
uniform vec4 u_burst[2], u_heap[2];
// The left, top, right, and bottom of what the closed book hides.
uniform vec4 u_behind;
// How much of a ray the clouds before its own hide.
uniform float u_veil;
uniform vec4 u_rays[${2 * MOST_RAYS}];     // the first burst's, then the second's
${BEHIND}
${GAP}
out vec4 color;

vec2 px, from, way, across, pull;
float r, v, angle, base, carried, warm, front, gilded, coming, unrisen;
${LAYERS}

float runWay(float t) {
  return t * t * t * (35.0 + t * (-105.0 + t * (126.0 + t * (-70.0 + t * 15.0))));
}

// What the gaps do at this pixel: how far torn open, their lips and shreds, and their light.
float torn = 0.0, lip = 0.0, shred = 0.0, glow = 0.0;
// Where a gap is, how much cloud there was to tear: threads trail only from that.
float stood = 0.0;
// How strongly the ring being looked at holds the cloud each burst breaks out behind.
vec2 shine = vec2(0.0);

// And how strongly the ring of this number does.
vec2 shines(float which) {
  return vec2(u_burst[0].w, u_burst[1].w) * (1.0 - step(vec2(0.5), abs(vec2(u_heap[0].z, u_heap[1].z) - which)));
}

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
  d -= (1.0 - there) * 0.3 + torn * 0.85 + (1.0 - coming) * (0.95 - fine.g * 0.7);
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
  // A cloud the rays break out behind: its middle darkens and its rim catches fire.
  for (int b = 0; b < 2; b++) {
    if (shine[b] <= 0.0) continue;
    vec2 out_ = normalize(u_burst[b].xy - u_pole);
    vec2 off_ = px - u_burst[b].xy;
    float q = length(vec2(dot(off_, vec2(-out_.y, out_.x)) / u_heap[b].x, dot(off_, out_) / u_heap[b].y));
    float its = (1.0 - smoothstep(1.0, 1.7, q)) * shine[b];
    if (its > 0.0) {
      // How much of the cloud lies round about: little of it near the outline, far into it.
      float around = textureLod(sheet, at, max(0.0, log2(size.x) - base) + 4.0).r;
      float edged_ = 1.0 - smoothstep(0.42, 0.74, around);
      c = mix(c, u_core, 0.85 * (1.0 - smoothstep(0.35, 1.25, q)) * smoothstep(0.54, 0.8, d) * (1.0 - edged_) * shine[b]);
      // The fire of the rim: gold within, white at the very edge.
      c = mix(c, mix(u_sunlight, u_gilt, 0.4), edged_ * its);
      c = mix(c, u_cloud, (1.0 - smoothstep(0.52, 0.82, d)) * its);
    }
  }
  c = mix(c, u_gilt, min(1.0, gilded * (0.3 + 0.7 * edged) + front * 0.4));
  return vec4(c, 1.0) * alpha;
}

void main() {
  px = vec2(gl_FragCoord.x, u_buf.y - gl_FragCoord.y) / u_zoom;
  from = px - u_pole;
  // What the closed book covers is the plain blue, without a read of any picture.
  if (all(greaterThan(px, u_behind.xy)) && all(lessThan(px, u_behind.zw))) {
    color = vec4(behind(from), 0.0);
    return;
  }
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

  // ——— The hand: the clouds near it give way, as if blown at, and light up. Nothing turns.
  pull = vec2(0.0);
  warm = 0.0;
  if (u_awake > 0.5) {
    for (int i = 0; i < ${WAKE}; i++) {
      vec2 d = px - u_stir[i].xy;
      float near = max(0.0, 1.0 - dot(d, d) / (u_reach * u_reach));
      if (near <= 0.0) continue;
      near *= near;
      pull += u_stir[i].zw * near * ${number(BLOWN)};
      warm = max(warm, near * u_glow[i] * 0.9);
    }
    // 28 px at most.
    float most = length(pull);
    if (most > 28.0) pull *= 28.0 / most;
    pull *= 1.0 - 0.67 * u_dim;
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

  // ——— The rings, the nearest first.
  shine = shines(0.0);
  vec4 sum = ring(u_near, vec2(${SHEETS.near.width}.0, ${SHEETS.near.height}.0), u_ring[0], u_band[0], u_kind[0]);
  sum.rgb = mix(sum.rgb, u_pale * sum.a, u_kind[0].y);
  // How much cloud stands up to each ring: the rays come from behind theirs.
  float by0 = sum.a;
  ${[1, 2, 3]
    .map(
      (i) => `shine = ${i === 1 ? "shines(1.0)" : "vec2(0.0)"};
  if (sum.a < 0.985) {
    vec4 next = ring(${["u_near", "u_mid", "u_distant", "u_distant"][i]}, vec2(${SHEETS[RINGS[i].sheet].width}.0, ${SHEETS[RINGS[i].sheet].height}.0), u_ring[${i}], u_band[${i}], u_kind[${i}]);
    next.rgb = mix(next.rgb, u_pale * next.a, u_kind[${i}].y);
    sum += next * (1.0 - sum.a);
  }${i === 1 ? "\n  float by1 = sum.a;" : ""}`,
    )
    .join("\n  ")}
  // Behind the open book they stand at half strength, with less contrast.
  sum *= 1.0 - 0.3 * u_dim;

  vec3 sky = behind(from);
  float cover = sum.a;
  // Where no cloud hides the blue, the far clouds stand in it.
  if (cover < 0.985) sky = distant(sky);
  sky = mix(max(sky, u_deep), sky, quiet(px));
  sky = sum.rgb + sky * (1.0 - cover);

  // ——— The rays: from behind that cloud, over the blue and the clouds farther off, each of
  // another width, length, and strength, soft at its end; beside one the air is a shade deeper.
  for (int b = 0; b < 2; b++) {
    vec4 burst = u_burst[b], heap = u_heap[b];
    if (burst.w <= 0.0) continue;
    vec2 to = px - burst.xy;
    float out_ = length(to);
    float phi = fract(atan(to.y, to.x) / TAU - burst.z + 0.5) - 0.5;
    if (out_ >= heap.w || abs(phi) >= 0.3) continue;
    float beam = 0.0, beside = 0.0;
    for (int i = 0; i < ${MOST_RAYS}; i++) {
      vec4 ray = u_rays[b * ${MOST_RAYS} + i];
      if (ray.w <= 0.0) continue;
      float q = (phi - ray.x) / ray.y;
      if (abs(q) >= 2.6) continue;
      float run = 1.0 - smoothstep(0.4 * ray.z, ray.z, out_);
      beam += ray.w * run * (1.0 - smoothstep(0.4, 1.2, abs(q))) * (0.86 + 0.14 * sin(q * 5.0 + float(i) * 2.7));
      beside = max(beside, run * (1.0 - smoothstep(1.2, 2.6, abs(q))));
    }
    // Out of the cloud's own rim, never out of one point, and faint where a text stands.
    float there = smoothstep(0.3, 1.0, out_ / min(heap.x, heap.y)) * burst.w * quiet(px);
    beam = min(beam, 0.4) * there;
    float unlit = max(0.0, beside * there - beam * 2.5);
    // Never deeper than the deepest blue of the day, on which black text still reads (4.5:1).
    vec3 shaded = max(sky * (1.0 - unlit * (2.0 - u_veil) * vec3(0.24, 0.17, 0.07)), min(sky, u_deep));
    // Its own cloud hides them whole; what stands farther from it may let a little through.
    float veil = mix(1.0, u_veil, smoothstep(1.0, 1.7, out_ / min(heap.x, heap.y)));
    sky += (mix(shaded, mix(u_sunlight, u_gilt, 1.2 - u_veil), beam) - sky) * (1.0 - veil * (heap.z > 0.5 ? by1 : by0));
  }

  // ——— The sun straight overhead, behind the book: its bloom lies over everything.
  float bloom = 1.0 - smoothstep(${number(BLOOM.from)}, ${number(BLOOM.to)} + ${number(BLOOM.breath)} * u_breath, units);
  bloom = bloom * bloom * (1.0 - 0.35 * u_dim);
  sky = mix(sky, u_sunlight, bloom * ${number(BLOOM.most)});
  // Sunlight falls through where the cloud is torn.
  sky += (u_sunlight - sky) * glow * (1.0 - 0.7 * cover) * 0.6;
  sky = mix(sky, u_cloud, shred * stood * (1.0 - 0.6 * cover) * 0.55);
  // ——— The wave and the hand light the air too.
  float rim = u_waved.x > 0.0 ? pow(front / u_waved.x, 8.0) * u_waved.x : 0.0;
  // The wave itself in the air: gold, its edge near white.
  sky = mix(sky, u_gilt, min(1.0, front * 0.5 + gilded * 0.12));
  sky += (1.0 - sky) * (mix(u_sunlight, u_cloud, 0.4) * rim * 0.7 + u_cloud * warm * 0.12);
  sky = mix(sky, u_haze, 0.34 * u_dim);

  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  // With it goes how much of the sky is cloud here, which the birds come out of.
  color = vec4(sky + (dither - 0.5) / 255.0, cover);
}`,
};

/** The small buffer laid over the canvas, as far as the day has risen. */
export const SPREAD = {
  vertex: COVER,
  fragment: `${HEAD}
uniform sampler2D u_soft;
uniform vec2 u_res;
uniform float u_level;       // below 1 while the sky comes up
uniform float u_sun, u_far;  // how far the day has risen; the pole to the farthest corner, CSS px
uniform vec3 u_place;        // the pole, canvas px; and canvas px to a CSS px
out vec4 color;
void main() {
  vec2 px = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y);
  // Rising or setting: the day comes out of the eye outward, and leaves from the edges in.
  float alpha = smoothstep(0.0, 0.6, clamp(u_sun * 1.95 - length(px - u_place.xy) / u_place.z / u_far * 0.95, 0.0, 1.0));
  color = vec4(texture(u_soft, gl_FragCoord.xy / u_res).rgb, 1.0) * alpha * u_level;
}`,
};

/** The motes in the rays (rays.ts), one instance to each: a soft round speck of light. */
export const MOTES = {
  vertex: `${HEAD}
layout(location = 0) in vec4 a_at;   // place
layout(location = 1) in vec4 a_look; // width, how strongly seen
uniform vec2 u_css;
uniform float u_level;
out vec2 v_at;
out vec2 v_shape;                    // half width, how strongly seen
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  v_at = corner * (a_look.x * 0.5 + 1.2);
  v_shape = vec2(a_look.x * 0.5, a_look.y * u_level);
  vec2 px = a_at.xy + v_at;
  gl_Position = vec4(px.x / u_css.x * 2.0 - 1.0, 1.0 - px.y / u_css.y * 2.0, 0.0, 1.0);
}`,
  fragment: `${HEAD}
uniform vec3 u_light, u_warm;
in vec2 v_at;
in vec2 v_shape;
out vec4 color;
void main() {
  float speck = 1.0 - smoothstep(0.0, v_shape.x + 0.8, length(v_at));
  color = vec4(mix(u_light, u_warm, 0.5), 1.0) * speck * min(1.0, v_shape.y);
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
  vec3 sky = mix(behind(v_px - u_pole), u_sunlight, glow * 0.75);
  color = vec4(sky, 1.0) * found.x * 0.92;
  color += vec4(u_cloud, 1.0) * max(found.z, found.y * 0.35) * (1.0 - color.a);
  color *= u_faint;
}`,
};

/** A bird of the sheet of drawn ones (sprites.ts), one instance to a bird. */
export const BIRDS = {
  vertex: `${HEAD}
layout(location = 0) in vec4 a_at;   // place, turn, size
layout(location = 1) in vec4 a_look; // which pose, how strongly seen, how much a cloud hides it
uniform vec2 u_css, u_pole;
uniform float u_level;
out vec2 v_uv;
out float v_seen, v_hide;
out vec2 v_off;
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  float s = sin(a_at.z), c = cos(a_at.z);
  vec2 off = corner * a_at.w * 0.62;
  vec2 px = a_at.xy + vec2(c * off.x - s * off.y, s * off.x + c * off.y);
  v_uv = vec2((a_look.x + corner.x * 0.5 + 0.5) / ${(BEATS + 1).toFixed(1)}, corner.y * 0.5 + 0.5);
  v_off = px;
  v_seen = a_look.y * u_level;
  v_hide = a_look.z;
  gl_Position = vec4(px.x / u_css.x * 2.0 - 1.0, 1.0 - px.y / u_css.y * 2.0, 0.0, 1.0);
}`,
  fragment: `${HEAD}
uniform sampler2D u_sheet, u_soft;
uniform vec4 u_tone;
uniform vec2 u_css, u_pole;
uniform float u_far, u_hides;
uniform vec3 u_warm;
in vec2 v_uv, v_off;
in float v_seen, v_hide;
out vec4 color;
void main() {
  float near = 1.0 - smoothstep(0.1, 0.85, length(v_off - u_pole) / u_far);
  float found = texture(u_sheet, v_uv).a;
  // A dark shape against the bright, warmed a little near the sun.
  vec3 tone = mix(u_tone.rgb, u_warm * 0.42, near * 0.45);
  // Near the cloud it comes out of or goes into, the whirl's own clouds hide it.
  float cloud = u_hides > 0.0 ? textureLod(u_soft, vec2(v_off.x / u_css.x, 1.0 - v_off.y / u_css.y), 0.0).a : 0.0;
  color = vec4(tone, 1.0) * found * u_tone.a * v_seen * (1.0 - v_hide * cloud);
}`,
};
