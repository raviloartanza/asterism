/**
 * Ring (DESIGN.md, Book Models): corn card boards, bowed and worn at their corners, their cut
 * edges showing, held by a twin-loop wire through a row of punched holes. Its spine is open:
 * the wire and the edges of the leaves are what the shelf sees, and the title stands on an
 * index tab out of the block. Open, the wire stays and the leaves turn about it.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  DynamicDrawUsage,
  PlaneGeometry,
  SRGBColorSpace,
} from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { DESCRIPTIONS } from "@/book/models";
import { PAGE_HEIGHT, PAGE_WIDTH } from "@/book/types";
import { codex, stuffs, type Dress, type Shut, type Stuffs } from "./codex";
import { css, seeded, sheetPicture } from "./kit";
import { BACK, BLOCK, BOARD, COVER, HEIGHT, TOP, type BookKit, type BookModel } from "./model";

/** Where the wires stand: pairs up and down the book, as far apart as a binder punches them. */
const PAIRS = 17;
const PITCH = (HEIGHT - 0.14) / (PAIRS - 1);
export const BETWEEN = 0.024;
/** The wire's own radius: drawn finely in hand, and a little heavier where the shelf shows it small. */
export const THICK = { fine: 0.0052, coarse: 0.0078 };
export const WIRES = Array.from({ length: PAIRS }, (_, i) => -HEIGHT / 2 + 0.07 + i * PITCH).flatMap((y) => [
  y - BETWEEN / 2,
  y + BETWEEN / 2,
]);
/** A hole's radius in page units. */
const HOLE = 7;
/** Closed, the wire goes through the boards this far in from where they end at the spine. */
export const IN = 0.034;
/** And comes this far out past them, so that its loops show in the outline. */
const OUT = 0.022;
/** How square the wire's round is: 1 an ellipse, less flatter along the boards. */
const SQUARE = 0.55;
/** The index tab stands out past the wire. */
const STANDS = 0.033;

const bent = (turned: number, by: number) => Math.sign(turned) * Math.abs(turned) ** by;

/**
 * Every wire in one shape, so that they are drawn at once: each a ring in the plane across the
 * spine, about (`x`, its own y, `z`), `across` by `deep`, squared off by `square` so that it
 * lies along the boards. Posed by writing its points where they stand, with nothing made.
 */
export function wires(thick: number, round: number, sides: number) {
  const points = WIRES.length * (round + 1) * (sides + 1);
  const position = new BufferAttribute(new Float32Array(points * 3), 3).setUsage(DynamicDrawUsage);
  const normal = new BufferAttribute(new Float32Array(points * 3), 3).setUsage(DynamicDrawUsage);
  const uv = new Float32Array(points * 2);
  const index: number[] = [];
  for (let wire = 0, at = 0; wire < WIRES.length; wire++) {
    for (let i = 0; i <= round; i++) {
      for (let j = 0; j <= sides; j++, at++) {
        uv.set([i / round, j / sides], at * 2);
        if (i === round || j === sides) continue;
        const [b, c, d] = [at + sides + 1, at + sides + 2, at + 1];
        index.push(at, d, c, at, c, b);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", position);
  geometry.setAttribute("normal", normal);
  geometry.setAttribute("uv", new BufferAttribute(uv, 2));
  geometry.setIndex(index);

  const shape = (x: number, z: number, across: number, deep: number, square = SQUARE) => {
    let at = 0;
    for (let wire = 0; wire < WIRES.length; wire++) {
      for (let i = 0; i <= round; i++) {
        const turn = (i / round) * Math.PI * 2;
        const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
        // Across the wire, in the plane of its ring.
        const [gx, gz] = [deep * bent(cos, 2 - square), across * bent(sin, 2 - square)];
        const length = Math.hypot(gx, gz) || 1;
        const [nx, nz] = [gx / length, gz / length];
        const [px, pz] = [x + across * bent(cos, square), z + deep * bent(sin, square)];
        for (let j = 0; j <= sides; j++, at++) {
          const about = (j / sides) * Math.PI * 2;
          const [out, along] = [Math.cos(about), Math.sin(about)];
          position.setXYZ(at, px + thick * out * nx, WIRES[wire] + thick * along, pz + thick * out * nz);
          normal.setXYZ(at, out * nx, along, out * nz);
        }
      }
    }
    position.needsUpdate = normal.needsUpdate = true;
  };
  return { geometry, shape };
}

/** The wire's round about a shut book whose front cover's face is at `face`: from its holes
 *  along both boards to past the spine. */
export const shutLoop = (face: number) => ({
  x: (IN - OUT) / 2,
  z: (BACK + face) / 2,
  across: (IN + OUT) / 2 + 0.006,
  deep: (face - BACK) / 2 + 0.017,
  square: SQUARE,
});

/**
 * Where the wire's round stands with the cover `k` open: at its full size round the spine when
 * shut, and drawing down by the time the book lies flat into the holes of the leaves, `reach`
 * either side of the spine. While the front cover swings, its `hole` must not be left without
 * the wire, so the round opens out into the ring that goes through it and through the back
 * board's. Written `into`, so that a frame makes nothing.
 */
export function loopAt(
  k: number,
  shut: ReturnType<typeof shutLoop>,
  reach: number,
  into = { ...shut },
  hole?: { x: number; z: number },
) {
  const step = (from: number, to: number) => {
    const t = Math.min(1, Math.max(0, (k - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };
  const eased = step(0.55, 1);
  into.x = shut.x * (1 - eased);
  into.z = shut.z * (1 - eased) - 0.004 * eased;
  into.across = shut.across + (reach - shut.across) * eased;
  into.deep = shut.deep + (0.02 - shut.deep) * eased;
  into.square = shut.square;
  // Opened out as the cover begins to lift, and let go of where the leaves hide the holes.
  const threaded = hole ? step(0, 0.14) * (1 - step(0.55, 0.8)) : 0;
  if (threaded > 0) {
    // The circle about a point over the spine through the back board's hole and the front's.
    const middle = (hole!.x ** 2 + hole!.z ** 2 - IN ** 2 - BACK ** 2) / (2 * (hole!.z - BACK));
    const round = Math.hypot(IN, middle - BACK);
    into.x += -into.x * threaded;
    into.z += (middle - into.z) * threaded;
    into.across += (round - into.across) * threaded;
    into.deep += (round - into.deep) * threaded;
    into.square += (1 - into.square) * threaded;
  }
  return into;
}

/** The holes punched down a leaf's strip, one for each wire, in page units. */
export function paintHoles(context: OffscreenCanvasRenderingContext2D, lip: string, dark: string) {
  const units = DESCRIPTIONS.ring.punch!;
  for (const y of WIRES) {
    const at = (HEIGHT / 2 - y) * PAGE_WIDTH;
    // Punched clean: the dark of what lies under, and the lower lip catching the light.
    context.globalAlpha = 0.82;
    context.fillStyle = dark;
    context.beginPath();
    context.arc(units / 2, at, HOLE, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 0.9;
    context.strokeStyle = lip;
    context.lineWidth = 1.6;
    context.beginPath();
    context.arc(units / 2, at, HOLE + 0.6, 0.1 * Math.PI, 0.8 * Math.PI);
    context.stroke();
  }
}

/** The picture of those holes and of nothing else: between them the leaf's own paper shows. */
function punched(kit: BookKit) {
  const fine = 1.5;
  const canvas = new OffscreenCanvas(Math.round(DESCRIPTIONS.ring.punch! * fine), Math.round(PAGE_HEIGHT * fine));
  const context = canvas.getContext("2d")!;
  context.scale(fine, fine);
  paintHoles(context, css(kit.colour("white")), css(kit.colour("black")));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/**
 * How the light lies on the card of a cover seen from outside, the wire at its left: it bows
 * toward the window, its holes dip, its corners are rubbed pale to the card's core. It
 * multiplies the card: mid grey leaves it as it is.
 */
function wornCard(label: { x: number; y: number; width: number; height: number }) {
  const [width, height] = [256, 368];
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "rgb(128 128 128)";
  context.fillRect(0, 0, width, height);
  const fill = (x0: number, y0: number, x1: number, y1: number, stops: [number, number, number][]) => {
    const shade = context.createLinearGradient(x0, y0, x1, y1);
    for (const [at, grey, alpha] of stops) shade.addColorStop(at, `rgb(${grey} ${grey} ${grey} / ${alpha})`);
    context.fillStyle = shade;
    context.fillRect(0, 0, width, height);
  };
  // Bowed: the middle stands toward the light, the fore edge and the foot fall away from it.
  fill(0, 0, width, 0, [
    [0, 0, 0.08],
    [0.36, 255, 0.22],
    [0.62, 255, 0],
    [0.86, 0, 0.18],
    [0.99, 0, 0.3],
    [1, 255, 0.25],
  ]);
  fill(0, 0, 0, height, [
    [0, 255, 0.34],
    [0.02, 255, 0],
    [0.55, 255, 0],
    [0.9, 0, 0.08],
    [0.98, 0, 0.16],
    [1, 0, 0.34],
  ]);
  context.save();
  context.shadowColor = "rgb(0 0 0 / 0.5)";
  context.shadowBlur = 5;
  context.shadowOffsetX = 2;
  context.shadowOffsetY = 3;
  context.fillStyle = "rgb(120 120 120)";
  context.fillRect(label.x * width + 3, label.y * height + 3, label.width * width - 6, label.height * height - 6);
  context.restore();
  // The corners have been knocked: the pale core shows, in specks that thicken to the tip.
  const random = seeded(307);
  for (const [x, y] of [
    [width, 0],
    [width, height],
    [2, height],
  ]) {
    for (let i = 0; i < 200; i++) {
      const [far, turn] = [random() ** 2 * 18, random() * Math.PI * 2];
      context.fillStyle = `rgb(255 255 255 / ${Math.max(0, 0.42 - far / 48).toFixed(3)})`;
      context.fillRect(x + Math.cos(turn) * far, y + Math.sin(turn) * far, 1 + random() * 1.6, 1 + random() * 1.4);
    }
  }
  return new CanvasTexture(canvas);
}

function dressing(kit: BookKit, made: Stuffs): Dress {
  const { colour, card, keep, fibres, hollow, leafMap } = made;
  const { label, channel: kept } = DESCRIPTIONS.ring;
  const channel = kept! / PAGE_WIDTH;
  const reach = channel + 1 + BLOCK + COVER;

  const corn = keep(sheetPicture(colour, "day-corn", 61));
  corn.repeat.set(1.9, 1.9);
  const stock = { map: corn, normals: fibres, relief: 0.7, roughness: 0.9 };
  const boards = card(stock);
  const face = card({
    ...stock,
    shade: {
      map: keep(
        wornCard({
          x: (channel + 0.5 + label.aside! - label.width / 2) / reach,
          y: (TOP - label.raised - label.height / 2) / (2 * TOP),
          width: label.width / reach,
          height: label.height / (2 * TOP),
        }),
      ),
      from: [0, -TOP],
      size: [reach, 2 * TOP],
    },
  });
  // The cut edge shows the card's core, paler than its faces.
  const core = card({ colour: colour("day-corn").clone().lerp(colour("white"), 0.16), roughness: 0.95 });
  const inside = keep(sheetPicture(colour, "day-cream", 67));
  inside.repeat.set(2.4, 2.4);
  const endpaper = card({ map: inside, normals: fibres, relief: 0.55 });
  endpaper.userData.flat = colour("day-cream");
  // Seen between the leaves, under the wire: the card again, in its own shade.
  const between = card({ colour: colour("day-corn-deep").clone().multiplyScalar(0.8), normals: fibres, relief: 0.4 });
  // Matt and pale, as enamelled wire is: a small soft light on it, and no mirror.
  const metal = card({ colour: colour("white").clone().lerp(colour("black"), 0.56), roughness: 0.42 });
  // The leaves at the open spine, warmer and paler than other books show theirs, for the wire
  // to be read against them. One picture with the other leaves, so no more draws.
  const open = card({ map: leafMap, colour: colour("day-corn").clone().lerp(new Color(1, 1, 1), 0.88).multiplyScalar(1.2), roughness: 0.95 });
  // What the wire keeps of the light from the leaves' edges under it.
  const shaded = card({ colour: colour("white").clone().lerp(colour("black"), 0.48), roughness: 0.95 });

  const fine = kit.lit;
  const wire = wires(fine ? THICK.fine : THICK.coarse, fine ? 28 : 7, fine ? 7 : 3);
  keep(wire.geometry);

  const bound = ({ back, front, spine: over, block, add, keep: own }: Shut) => {
    // The leaves' edges, where the other models' cloth would be.
    const edge = own(new PlaneGeometry(HEIGHT + 2 * BLOCK, block).rotateX(Math.PI / 2).rotateZ(-Math.PI / 2));
    // Read upward through the block, as the leaves' picture is.
    add(over, edge, open, channel * 0.3, 0, BACK + BOARD + block / 2);
    // Under each pair, its shade: it is what tells the wire from the leaves at a distance.
    const shade = new PlaneGeometry(block, BETWEEN * 0.8).rotateY(-Math.PI / 2);
    const pairs = WIRES.filter((_, i) => i % 2 === 0).map((y) => shade.clone().translate(0, y - BETWEEN / 2, 0));
    add(over, own(mergeGeometries(pairs)), shaded, channel * 0.3 - 0.0006, 0, BACK + BOARD + block / 2);
    shade.dispose();
    // The holes it goes through, in both boards: on the shelf no board's face is seen.
    if (!fine) return;
    const hole = new CircleGeometry(HOLE / PAGE_WIDTH + 0.0012, 12).rotateY(Math.PI);
    // A board's whole row in one shape, drawn at once.
    const holes = own(mergeGeometries(WIRES.map((y) => hole.clone().translate(0, y, 0))));
    hole.dispose();
    add(front, holes, hollow, -IN, 0, BACK - 0.001);
    add(back, holes, hollow, IN, 0, BACK - 0.001);
  };

  // The wire goes round the spine edge shut, and stands small over the leaves open.
  const laced = ({ whole, front, face: cover, add }: Shut) => {
    const ring = add(whole, wire.geometry, metal, 0, 0, 0, true);
    ring.frustumCulled = false;
    const shut = shutLoop(cover);
    const now = { ...shut };
    const hole = { x: 0, z: 0 };
    let posed = -1;
    let wide = 0;
    return (k: number, gutter: number) => {
      if (k === posed && gutter === wide) return;
      [posed, wide] = [k, gutter];
      // Where the front board's holes have swung to, the board turning about its own place.
      const [cos, sin] = [Math.cos(front.rotation.y), Math.sin(front.rotation.y)];
      hole.x = front.position.x - IN * cos + BACK * sin;
      hole.z = front.position.z + IN * sin + BACK * cos;
      // Open, its ends go down into the holes, in the middle of each leaf's strip.
      const { x, z, across, deep, square } = loopAt(k, shut, gutter - DESCRIPTIONS.ring.punch! / PAGE_WIDTH / 2, now, hole);
      wire.shape(x, z, across, deep, square);
    };
  };

  return {
    bulge: 0,
    cut: { round: 0.03, bevel: 0.004, wander: 0.0016 },
    boards,
    face,
    rim: core,
    channel: between,
    punch: kit.lit ? keep(punched(kit)) : undefined,
    stands: STANDS,
    endpaper,
    dress: bound,
    ride: laced,
  };
}

export const Ring: BookModel = (kit) => {
  const made = stuffs(kit);
  const dress = dressing(kit, made);
  return { make: (depth) => codex(kit, made, dress, DESCRIPTIONS.ring, depth), dispose: made.dispose };
};
