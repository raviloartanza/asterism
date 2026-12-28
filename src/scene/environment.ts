/**
 * The room the book is lit in, as its metals and its leather see it (DESIGN.md, The Book): a
 * museum's soft boxes by night, the noon sky round it by day, the sun behind. A picture all
 * round made here, never downloaded: a few soft panels of light on a ground that shades from
 * floor to ceiling.
 */
import {
  Color,
  DataTexture,
  DataUtils,
  EquirectangularReflectionMapping,
  HalfFloatType,
  LinearFilter,
  Vector3,
} from "three/webgpu";

type Colour = (name: string) => Color;

const WIDTH = 256;
const HEIGHT = WIDTH / 2;

const smooth = (from: number, to: number, value: number) => {
  const at = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return at * at * (3 - 2 * at);
};

/** A panel of light: where it hangs, half its breadth and height as tangents, how soft its rim. */
type Box = { to: [number, number, number]; wide: number; tall: number; soft: number; colour: Color; strength: number };

export function studio(colour: Colour, night: boolean) {
  const warm = colour("white").clone().lerp(colour("gold"), 0.18);
  const cool = colour("dusk").clone().lerp(colour("white"), 0.3);
  // By day: the sun behind, the pale of the eye round the horizon, the deep blue above, and
  // from below the light the clouds throw back.
  const sun = colour("sunlight").clone();
  const pale = colour("day-pale").clone();
  const cloud = colour("cloud-mid").clone();
  const blue = colour("day-blue").clone();
  // The sun is in all of it: gold that answered to blue alone would turn olive.
  const below = cloud.clone().lerp(sun, 0.35);
  const floor = night ? colour("midnight").clone().multiplyScalar(0.6) : below.clone().multiplyScalar(0.34);
  const wall = night ? colour("midnight").clone().multiplyScalar(2.4) : pale.clone().lerp(sun, 0.45).multiplyScalar(0.34);
  const ceiling = night ? colour("dusk").clone().multiplyScalar(0.5) : colour("day-deep").clone().multiplyScalar(0.7);

  const boxes: Box[] = [
    // The key, up and to the left: foil tilted toward it blazes, and away from it goes dull.
    { to: [-0.46, 0.52, 0.72], wide: 0.34, tall: 0.3, soft: 0.2, colour: warm, strength: 3.6 },
    // A long low fill to the right, cool from the sky or warm from the sheet.
    { to: [0.82, -0.12, 0.56], wide: 0.2, tall: 0.6, soft: 0.26, colour: night ? cool : pale, strength: night ? 0.45 : 0.6 },
    // Behind: what the edges and the gilt give back to the eye; by day the sun.
    { to: [0.45, 0.2, -0.87], wide: 0.3, tall: 0.9, soft: 0.22, colour: night ? warm : sun, strength: night ? 4 : 5.5 },
    { to: [-0.35, -0.55, -0.76], wide: 0.8, tall: 0.2, soft: 0.2, colour: night ? cool : below, strength: 2 },
    // Low on the right, to find the gilt of the tail.
    { to: [0.3, -0.92, -0.25], wide: 0.6, tall: 0.3, soft: 0.25, colour: night ? warm : sun, strength: night ? 0.5 : 1.4 },
    // Overhead.
    { to: [0.05, 0.96, 0.28], wide: 0.6, tall: 0.35, soft: 0.35, colour: night ? cool : blue, strength: 0.9 },
  ];
  const hung = boxes.map((box) => {
    const to = new Vector3(...box.to).normalize();
    const right = new Vector3(0, 1, 0).cross(to).normalize();
    const up = to.clone().cross(right);
    return { ...box, to, right, up };
  });

  const data = new Uint16Array(WIDTH * HEIGHT * 4);
  const look = new Vector3();
  const sum = new Color();
  for (let j = 0; j < HEIGHT; j++) {
    const rise = ((j + 0.5) / HEIGHT - 0.5) * Math.PI;
    for (let i = 0; i < WIDTH; i++) {
      const round = ((i + 0.5) / WIDTH - 0.5) * 2 * Math.PI;
      look.set(Math.cos(rise) * Math.cos(round), Math.sin(rise), Math.cos(rise) * Math.sin(round));
      if (look.y < 0) sum.copy(wall).lerp(floor, smooth(0, 0.6, -look.y));
      else sum.copy(wall).lerp(ceiling, smooth(0, 0.8, look.y));
      for (const box of hung) {
        const ahead = look.dot(box.to);
        if (ahead <= 0) continue;
        const across = Math.abs(look.dot(box.right) / ahead);
        const along = Math.abs(look.dot(box.up) / ahead);
        const shine =
          (1 - smooth(box.wide - box.soft, box.wide + box.soft, across)) *
          (1 - smooth(box.tall - box.soft, box.tall + box.soft, along)) *
          box.strength;
        sum.r += box.colour.r * shine;
        sum.g += box.colour.g * shine;
        sum.b += box.colour.b * shine;
      }
      const at = (j * WIDTH + i) * 4;
      data[at] = DataUtils.toHalfFloat(sum.r);
      data[at + 1] = DataUtils.toHalfFloat(sum.g);
      data[at + 2] = DataUtils.toHalfFloat(sum.b);
      data[at + 3] = DataUtils.toHalfFloat(1);
    }
  }

  const texture = new DataTexture(data, WIDTH, HEIGHT);
  texture.type = HalfFloatType;
  texture.mapping = EquirectangularReflectionMapping;
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
