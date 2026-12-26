/**
 * The book's gilt edges and its brass, and the shade it throws on the sheet by day
 * (DESIGN.md, Effects: Gold foil, Clasp, Soft shadows). Tone mapped each for itself, as the
 * leather is.
 */
import {
  CanvasTexture,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  Vector2,
  type Color,
  type Node,
  type Texture,
} from "three/webgpu";
import {
  abs,
  float,
  fract,
  fwidth,
  length,
  max,
  min,
  mix,
  normalLocal,
  neutralToneMapping,
  output,
  positionLocal,
  sin,
  smoothstep,
  texture,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { normalsOf } from "./textures";

type Colour = (name: string) => Color;

const rgb = (colour: Color) => vec3(colour.r, colour.g, colour.b);

function metal() {
  const material = new MeshStandardNodeMaterial({ metalness: 1 });
  material.outputNode = vec4(neutralToneMapping(output.rgb, float(1)) as unknown as Node<"vec3">, 1);
  return material;
}

/** How far apart the leaves lie in the gilt, and the sections they are sewn in, in scene units. */
const LEAF = 0.0036;
const SECTION = 0.12 / 7;

/**
 * Gilt on the edges of the block: the leaves show as fine lines, and the sections they are sewn
 * in as deeper ones. `under` is where the boards' faces lie over the block, at its front and at
 * its back, so that the gold is dim in their shadow.
 */
export function gilt(colour: Colour, mottle: Texture, under?: [number, number]) {
  const material = metal();
  const z = positionLocal.z;
  const fine = fwidth(z);
  // Where a line is finer than a pixel it fades to its mean, and never shimmers.
  const seen = (pitch: number) => float(1).sub(smoothstep(0.3, 0.75, fine.div(pitch)));
  // No two leaves are cut quite alike: each lies a hair off its place.
  const off = texture(mottle, vec2(z.mul(37), positionLocal.x.add(positionLocal.y).mul(0.07))).b.sub(0.5);
  const leaf = sin(z.add(off.mul(LEAF * 2.2)).mul((2 * Math.PI) / LEAF))
    .mul(0.5)
    .add(0.5);
  const between = mix(float(0.375), leaf.mul(leaf), seen(LEAF));
  const crease = float(1).sub(smoothstep(0, 0.16, abs(fract(z.div(SECTION).add(0.5)).sub(0.5))));
  const sewn = mix(float(0.16), crease, seen(SECTION));
  // Long streaks where the burnisher went, along each edge.
  const along = positionLocal.x.add(positionLocal.y);
  const streak = texture(mottle, vec2(z.mul(11), along.mul(0.19)));
  const uneven = texture(mottle, vec2(positionLocal.x, positionLocal.y).mul(2.3));
  let lit: Node<"float"> = float(1);
  if (under) {
    const gap = min(float(under[0]).sub(z), z.sub(under[1]));
    lit = smoothstep(-0.002, 0.016, gap).mul(0.5).add(0.5);
  }
  material.colorNode = vec4(
    rgb(colour("gold"))
      .mul(between.mul(-0.42).add(1.08))
      .mul(sewn.mul(-0.55).add(1))
      .mul(streak.r.sub(0.5).mul(0.9).add(1))
      .mul(uneven.g.sub(0.5).mul(0.3).add(1))
      .mul(lit),
    1,
  );
  material.roughnessNode = between.mul(0.16).add(sewn.mul(0.2)).add(0.24).add(uneven.b.sub(0.5).mul(0.14));
  return material;
}

/**
 * Brass, a little clouded by the fingers that have closed it: bright where they touch it, on the
 * face, and browned down the fore edge where no cloth reaches. `cut` is 0 where a line is cut in.
 */
export function brass(colour: Colour, mottle: Texture, cut?: Node<"float">) {
  const material = metal();
  const cloud = texture(mottle, positionLocal.xy.add(positionLocal.z).mul(5.2));
  // Fine brushing along the strap.
  const brushed = texture(mottle, vec2(positionLocal.x.mul(3.1), positionLocal.y.mul(34)));
  const tarnish = float(1).sub(smoothstep(-0.06, 0.004, positionLocal.z.sub(cloud.b.sub(0.5).mul(0.05))));
  // What faces out over the fore edge is rubbed by the hand's side, and dulled.
  const flank = smoothstep(0.45, 0.95, normalLocal.x);
  const dark = cut ? float(1).sub(cut).mul(0.62) : float(0);
  // The token is the colour brass is seen as; a metal gives back more of the light than that.
  material.colorNode = vec4(
    rgb(colour("brass").clone().lerp(colour("gold"), 0.3))
      .mul(cloud.r.sub(0.5).mul(0.7).add(1.22))
      .mul(brushed.g.sub(0.5).mul(0.08).add(1))
      .mul(tarnish.mul(-0.5).add(1))
      .mul(flank.mul(-0.45).add(1))
      .mul(float(1).sub(dark)),
    1,
  );
  material.roughnessNode = cloud.g
    .sub(0.5)
    .mul(0.3)
    .add(brushed.b.sub(0.5).mul(0.08))
    .add(tarnish.mul(0.2))
    .add(flank.mul(0.16))
    .add(dark.mul(0.3))
    .add(0.3);
  return material;
}

/** The star and the line round it, cut into the tongue of the clasp. */
function engraving() {
  const size = 256;
  const canvas = new OffscreenCanvas(size, size);
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, size, size);
  context.strokeStyle = context.fillStyle = "#000";
  context.lineJoin = context.lineCap = "round";
  // The tongue is taller than it is broad: the square picture is drawn narrowed to suit.
  const [cx, cy, wide, tall] = [size * 0.5, size * 0.5, size * 0.3, size * 0.235];
  context.beginPath();
  for (let ray = 0; ray <= 16; ray++) {
    const angle = (ray * Math.PI) / 8 - Math.PI / 2;
    const reach = ray % 2 ? 0.2 : ray % 4 ? 0.52 : 1;
    const [x, y] = [cx + Math.cos(angle) * wide * reach, cy + Math.sin(angle) * tall * reach];
    if (ray) context.lineTo(x, y);
    else context.moveTo(x, y);
  }
  context.fill();
  context.lineWidth = size * 0.022;
  context.beginPath();
  context.ellipse(cx, cy, size * 0.37, size * 0.3, 0, 0, Math.PI * 2);
  context.stroke();
  // Small points round the ring, as a burin leaves them.
  for (let dot = 0; dot < 12; dot++) {
    const angle = (dot * Math.PI) / 6 + Math.PI / 12;
    context.beginPath();
    context.arc(cx + Math.cos(angle) * size * 0.425, cy + Math.sin(angle) * size * 0.352, size * 0.011, 0, Math.PI * 2);
    context.fill();
  }
  const pixels = context.getImageData(0, 0, size, size).data;
  // Rows run down the canvas and up the surface.
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) height[(size - 1 - y) * size + x] = pixels[(y * size + x) * 4] / 255;
  }
  return { normals: normalsOf(height, size, 2.4), cuts: new CanvasTexture(canvas) };
}

/** The brass of the clasp's tongue, engraved. */
export function engraved(colour: Colour, mottle: Texture) {
  const { normals, cuts } = engraving();
  const material = brass(colour, mottle, texture(cuts).r);
  material.normalMap = normals;
  material.normalScale = new Vector2(1, 1);
  material.addEventListener("dispose", () => {
    normals.dispose();
    cuts.dispose();
  });
  return material;
}

/**
 * The shade of the book on the sheet, by day: close and dark where they nearly touch, and soft
 * and wide toward the lower right, away from the light. `half` is the book's half size, and the
 * plane's own middle is the book's.
 */
export function shade(colour: Colour, [halfWide, halfTall]: [number, number], strength: Node<"float"> = float(1)) {
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const soft = (right: number, down: number, blur: number, strength: number) => {
    const off = abs(positionLocal.xy.sub(vec2(right, -down))).sub(vec2(halfWide - 0.03, halfTall - 0.03));
    const out = length(max(off, 0)).add(min(max(off.x, off.y), 0)).sub(0.03);
    return float(1).sub(smoothstep(-blur, blur, out)).mul(strength);
  };
  const warm = colour("black").clone().lerp(colour("ochre"), 0.22);
  // Seen from below and to the right, what lies behind the cover already shows that way, so
  // the shade is offset little: it has to end inside the frame the book is drawn in.
  const near = soft(0, 0.004, 0.022, 0.34);
  const far = soft(0.002, 0.014, 0.076, 0.3);
  material.colorNode = rgb(warm);
  material.opacityNode = near.add(far.mul(float(1).sub(near))).mul(strength);
  return material;
}
