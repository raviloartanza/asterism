/** The paper and bound materials of DESIGN.md (Effects), and the light of a closed book. */
import {
  Color,
  DoubleSide,
  FrontSide,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  Vector2,
  Vector3,
  type Node,
  type Side,
  type Texture,
} from "three/webgpu";
import { attribute, float, mix, neutralToneMapping, normalMap, normalWorld, output, sin, smoothstep, step, texture, uniform, uv, vec2, vec3, vec4 } from "three/tsl";

/**
 * Card, cloth, and thread under the key light. Tone mapped here, for each material, and not
 * by the renderer: a page has to reach the screen in its very own colours.
 */
export function card({
  colour,
  map,
  normals,
  relief = 0.45,
  roughness = 0.92,
  opacity,
}: {
  colour?: Color;
  map?: Texture;
  normals?: Texture;
  relief?: number;
  roughness?: number;
  /** For a sheet that fades: how much of it shows. */
  opacity?: Node<"float">;
}) {
  const material = new MeshStandardNodeMaterial({ roughness, metalness: 0 });
  if (colour) material.color = colour;
  if (map) material.map = map;
  if (normals) {
    material.normalMap = normals;
    material.normalScale = new Vector2(relief, relief);
  }
  const mapped = neutralToneMapping(output.rgb, float(1)) as unknown as Node<"vec3">;
  material.outputNode = vec4(mapped, opacity ?? 1);
  if (opacity) material.transparent = true;
  return material;
}

/**
 * What the room's light and its environment add to a page lying flat, taken out again, so
 * that a lit page is as bright and as warm as its picture and the hand-over changes only its
 * grain. Measured in linear light; measure it again if the lights in engine.ts change.
 */
const LYING_FLAT = [0.848, 0.875, 0.925] as const;

/** 1 while a page shows its exact colours, 0 while the room's light is on it. */
export const exactness = () => uniform(1);

/**
 * The material of a page: lit as card, going over to the exact colours of its picture, so
 * that a flat page can take its place without the eye seeing the change.
 */
export function paperPage({
  picture,
  normals,
  exact,
  face,
}: {
  picture: Texture;
  normals: Texture;
  exact: ReturnType<typeof exactness>;
  /** A resting page, or a side of the sheet. */
  face: "flat" | "front" | "back";
}) {
  // The back of the sheet is read from behind: its picture runs the other way.
  const where = face === "back" ? vec2(float(1).sub(uv().x), uv().y) : uv();
  const sample = texture(picture, where);
  return { material: paper(sample.rgb, where, { normals, exact, face }), sample };
}

/**
 * The strip beside a page that is on a wire: the page's own paper carried on into the
 * channel, its rules with it, and the holes punched through. It shows whatever picture its
 * page shows. `left` of the spine, a page meets its strip at its right edge.
 */
export function punchedStrip(
  page: ReturnType<typeof paperPage>,
  { holes, normals, exact, face, left = false }: {
    holes: Texture;
    normals: Texture;
    exact: ReturnType<typeof exactness>;
    face: "flat" | "front" | "back";
    left?: boolean;
  },
) {
  const edge = float(left || face === "back" ? 0.996 : 0.004);
  const punched = texture(holes, uv());
  const colour = mix(page.sample.sample(vec2(edge, uv().y)).rgb, punched.rgb, punched.a);
  // The fibres the size they are on the page, over the little of its width that this is.
  return { material: paper(colour, vec2(uv().x.mul(0.03), uv().y), { normals, exact, face }), holes: punched };
}

/** A page's paper: `colour` lit by the scene, or as it is where `exact` says so. */
function paper(
  colour: Node<"vec3">,
  where: Node<"vec2">,
  { normals, exact, face }: { normals: Texture; exact: ReturnType<typeof exactness>; face: "flat" | "front" | "back" },
) {
  const material = new MeshStandardNodeMaterial({ roughness: 0.93, metalness: 0 });
  const side: Side = FrontSide;
  material.side = side;
  material.colorNode = vec4(colour, 1);
  material.normalNode = normalMap(texture(normals, where.mul(vec2(2.4, 3.2))), vec2(0.22));

  let shade: Node<"float"> = float(1);
  if (face !== "flat") {
    const curl = attribute<"vec2">("curl", "vec2");
    const round = curl.x;
    const strength = curl.y;
    // The hollow of the roll gets less light; its crown, on the other side, a little less.
    shade =
      face === "front"
        ? float(1).sub(smoothstep(0, 0.55, round).mul(strength).mul(0.2))
        : float(1).sub(sin(round.mul(Math.PI)).mul(strength).mul(0.1));
  }
  material.outputNode = vec4(mix(output.rgb.mul(vec3(...LYING_FLAT)).mul(shade), colour, exact), 1);
  return material;
}

// ——— A closed book ———

/**
 * The lamp's light on a closed book by night (DESIGN.md, Book Models): its key and its fill,
 * and how much more a label takes of it than the book round it, so that its title reads.
 */
export const BY_NIGHT = { facing: 0.5, low: 0.24, high: 0.38, label: 1.45 };
export const LAMPWARD = new Vector3(0.45, 0.6, 0.66).normalize();

/**
 * What lights a closed book. The room on the shelf and the book's own scene each draw it,
 * and the eye must see one book: so it is lit by these numbers alone, the same in both, and
 * by no lamp of the scene it happens to be in (DESIGN.md, Effects: Book pull).
 */
export type BookLight = ReturnType<typeof bookLight>;

export function bookLight(colour: (name: string) => Color) {
  return {
    /** 0 by day, 1 by night. */
    night: uniform(0),
    /** Towards the key light, and upward, in the space the book is drawn in. */
    key: uniform(new Vector3(-0.42, 0.6, 0.67).normalize()),
    up: uniform(new Vector3(0, 1, 0)),
    /** 0: lit as on the shelf; 1: by the scene's lights, as the open book is. */
    evenness: uniform(0),
    sun: uniform(colour("white").lerp(colour("corn"), 0.1)),
    /** Towards the lamp, which hangs at the upper right; and its light, and the room's air. */
    lampward: uniform(LAMPWARD.clone()),
    lamp: uniform(colour("white").lerp(colour("lamplight"), 0.5)),
    air: uniform(colour("white").lerp(colour("lamplight"), 0.22)),
  };
}

/** The share of a picture's coordinates that a rectangle of them takes: 1 inside, 0 out. */
const within = (at: Node<"vec2">, from: Node<"vec2">, to: Node<"vec2">) => {
  const inside = step(from, at).mul(step(at, to));
  return inside.x.mul(inside.y);
};

/** What a bound material is made of, for a room that draws many books at once. */
export type Bound = {
  paint: Color;
  tint: Color;
  map?: Texture;
  normals?: Texture;
  relief: number;
  shade?: { map: Texture; from: [number, number]; size: [number, number] };
  lift: Color;
  /** Where in its picture the gain by night lies, from and to; all of it, without. */
  slip?: [number, number, number, number];
};

/**
 * A closed book's own light: one key, from the window side by day and from the lamp by night,
 * and a soft fill that is brighter from above. By night no paint is given a hue of its own:
 * `gain` is how much more of the lamp it takes than the rest, and `lift` what is added to a
 * paint too dark to stand off the niche.
 */
function lying(light: BookLight, base: Node<"vec3">, gain: Node<"vec3">, lift: Node<"vec3"> = vec3(0)) {
  const facing = normalWorld.dot(light.key).max(0);
  const sky = normalWorld.dot(light.up).mul(0.5).add(0.5);
  const byDay = light.sun.mul(facing.mul(0.78)).add(mix(float(0.36), float(0.6), sky));
  const lampward = normalWorld.dot(light.lampward).max(0);
  const byNight = light.lamp
    .mul(lampward.mul(BY_NIGHT.facing))
    .add(light.air.mul(mix(float(BY_NIGHT.low), float(BY_NIGHT.high), sky)));
  const mapped = (colour: Node<"vec3">) => neutralToneMapping(colour, float(1)) as unknown as Node<"vec3">;
  // By night a paint is the day's as the eye knows it, sunk under the lamp. It is mapped first:
  // the mapping takes much of a dim colour, and turned kraft to mustard and black to olive.
  const night = mapped(base.mul(gain)).mul(byNight).add(lift.mul(lampward.mul(0.7).add(0.6)));
  return mix(mapped(base.mul(byDay)), night, light.night);
}

/**
 * The paper, cloth, and thread of a book that is closed, or opening. By night `tint` is how
 * much of the lamp it takes beside the rest, within `slip` of its picture, and `lift` what is
 * added to it. With `lit` it goes over to the scene's own light as `evenness` rises.
 */
export function bound(
  light: BookLight,
  {
    colour,
    map,
    normals,
    relief = 0.45,
    roughness = 0.9,
    tint = new Color(1, 1, 1),
    lift = new Color(0, 0, 0),
    cut = false,
    shade,
    slip,
  }: {
    colour?: Color;
    map?: Texture;
    normals?: Texture;
    relief?: number;
    roughness?: number;
    tint?: Color;
    lift?: Color;
    /** The picture's clear parts are cut away. */
    cut?: boolean;
    /**
     * A painted light that multiplies the cloth, mid grey leaving it as it is, laid over the
     * rectangle of the geometry's own coordinates that `from` and `size` give.
     */
    shade?: { map: Texture; from: [number, number]; size: [number, number] };
    slip?: [number, number, number, number];
  },
  lit: boolean,
) {
  const material = lit ? new MeshStandardNodeMaterial({ roughness, metalness: 0 }) : new MeshBasicNodeMaterial();
  material.side = DoubleSide;
  if (cut) material.alphaTest = 0.5;
  const paint = vec3(colour?.r ?? 1, colour?.g ?? 1, colour?.b ?? 1);
  const sample = map ? texture(map) : null;
  const plain = sample ? sample.rgb.mul(paint) : paint;
  const base = shade ? plain.mul(texture(shade.map, uv().sub(vec2(...shade.from)).div(vec2(...shade.size))).r.mul(2)) : plain;
  material.colorNode = vec4(base, sample ? sample.a : 1);
  if (normals) material.normalNode = normalMap(texture(normals), vec2(relief));
  material.userData.bound = { paint: colour ?? new Color(1, 1, 1), tint, map, normals, relief: normals ? relief : 0, shade, lift, slip } satisfies Bound;

  const whole = vec3(tint.r, tint.g, tint.b);
  const gain = slip ? mix(vec3(1), whole, within(uv(), vec2(slip[0], slip[1]), vec2(slip[2], slip[3]))) : whole;
  const self = lying(light, base, gain, vec3(lift.r, lift.g, lift.b));
  const lamps = lit ? mix(self, neutralToneMapping(output.rgb, float(1)) as unknown as Node<"vec3">, light.evenness) : self;
  material.outputNode = vec4(lamps, 1);
  return { material, sample: sample! };
}

// ——— Many closed books at once (books/shelved.ts) ———

/**
 * Lit as `bound` lights one book, for every book of a model in one draw: each vertex says its
 * paint and how deep its weave shows (`paintAt`), its tint and whether the picture lies on it
 * (`tintAt`), what the night adds to it (`liftAt`), and where the painted light falls on it, if
 * it does (`shadeAt`).
 */
export function boundMany(light: BookLight, { map, normals, shade }: { map?: Texture; normals?: Texture; shade?: Texture }) {
  const material = new MeshBasicNodeMaterial({ side: DoubleSide });
  const paint = attribute<"vec4">("paintAt", "vec4");
  const tint = attribute<"vec4">("tintAt", "vec4");
  let base: Node<"vec3"> = paint.xyz;
  if (map) base = base.mul(mix(vec3(1), texture(map, uv()).rgb, tint.w));
  if (shade) {
    const at = attribute<"vec3">("shadeAt", "vec3");
    base = base.mul(mix(float(1), texture(shade, at.xy).r.mul(2), at.z));
  }
  if (normals) material.normalNode = normalMap(texture(normals, uv()), vec2(paint.w, paint.w));
  material.outputNode = vec4(lying(light, base, tint.xyz, attribute<"vec3">("liftAt", "vec3")), 1);
  return material;
}

/**
 * The labels of every book of a model in one draw, their pictures in one atlas: each book says
 * where its own lie (`spineAt`, `coverAt`: corner and size), and each vertex which of the two
 * it belongs to (the fourth of `tintAt`).
 */
export function labelsMany(light: BookLight, atlas: Texture) {
  const material = new MeshBasicNodeMaterial({ side: DoubleSide });
  material.alphaTest = 0.5;
  const tint = attribute<"vec4">("tintAt", "vec4");
  const at = mix(attribute<"vec4">("spineAt", "vec4"), attribute<"vec4">("coverAt", "vec4"), tint.w);
  const sample = texture(atlas, at.xy.add(uv().mul(at.zw)));
  material.colorNode = vec4(sample.rgb, sample.a);
  const slip = attribute<"vec4">("slipAt", "vec4");
  material.outputNode = vec4(lying(light, sample.rgb, mix(vec3(1), tint.xyz, within(uv(), slip.xy, slip.zw))), 1);
  return material;
}
