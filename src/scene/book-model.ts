/**
 * The open book of one model, Linen, on its paper table: cover boards in chili linen with
 * their cloth turned in, kraft endpaper, the page block, the two facing pages, and the
 * spine sewn with pale thread. One unit is a page's width; the pages lie at z = 0.
 */
import {
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
  RepeatWrapping,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
  type DataTexture,
  type Material,
  type Texture,
} from "three/webgpu";
import { BINDING } from "@/book/open-book";
import { PAGE_HEIGHT, PAGE_WIDTH } from "@/book/types";
import { card } from "./materials";
import { colourOf, cssColour } from "./tokens";
import { linen } from "./textures";

export const HEIGHT = PAGE_HEIGHT / PAGE_WIDTH;
const BLOCK = BINDING.block / PAGE_WIDTH;
const COVER = BINDING.cover / PAGE_WIDTH;
const LAYERS = 4;

/** Where each thing lies, from the pages down to the table. */
const DEPTH = { gutter: -0.0022, layer: 0.0052, endpaper: -0.0245, cover: -0.025, table: -0.056 };

function seeded(seed: number) {
  let state = seed;
  return () => ((state = Math.imul(state ^ (state >>> 13), 1540483477) + seed) >>> 0) / 4294967296;
}

/**
 * A rectangle cut by hand: its edges wander a little and its corners are not quite round.
 * `round` is the corner's radius, `wander` the farthest an edge strays.
 */
function cut(x0: number, y0: number, x1: number, y1: number, round: number, wander: number, seed: number) {
  const random = seeded(seed);
  const stray = () => (random() - 0.5) * 2 * wander;
  const shape = new Shape();
  const sides: [number, number, number, number][] = [
    [x0 + round, y0, x1 - round, y0],
    [x1, y0 + round, x1, y1 - round],
    [x1 - round, y1, x0 + round, y1],
    [x0, y1 - round, x0, y0 + round],
  ];
  const corners = [
    [x1, y0],
    [x1, y1],
    [x0, y1],
    [x0, y0],
  ];
  shape.moveTo(sides[0][0], sides[0][1]);
  sides.forEach(([fromX, fromY, toX, toY], side) => {
    const steps = 5;
    for (let step = 1; step <= steps; step++) {
      const t = step / steps;
      const flat = fromY === toY;
      const off = step === steps ? 0 : stray();
      shape.lineTo(fromX + (toX - fromX) * t + (flat ? 0 : off), fromY + (toY - fromY) * t + (flat ? off : 0));
    }
    const next = sides[(side + 1) % 4];
    shape.quadraticCurveTo(corners[side][0], corners[side][1], next[0], next[1]);
  });
  return shape;
}

/** The fold in the middle of a sewn section: paper dipping into the dark. */
function gutterPicture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 8;
  const context = canvas.getContext("2d")!;
  context.fillStyle = cssColour("white");
  context.fillRect(0, 0, 64, 8);
  const shade = context.createLinearGradient(0, 0, 64, 0);
  const dark = cssColour("black");
  // At its edges it is as dark as the pages' own shade at the spine, so no strip shows.
  for (const [stop, alpha] of [
    [0, "38"],
    [0.25, "44"],
    [0.42, "5c"],
    [0.5, "78"],
    [0.58, "5c"],
    [0.75, "44"],
    [1, "38"],
  ] as const) {
    shade.addColorStop(stop, `${dark}${alpha}`);
  }
  context.fillStyle = shade;
  context.fillRect(0, 0, 64, 8);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/**
 * A sheet of card in one colour: broad soft unevenness, and fibres of other colours lying in
 * it. It tiles without a seam.
 */
function sheetPicture(base: string, seed: number) {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  context.fillStyle = cssColour(base);
  context.fillRect(0, 0, size, size);
  const random = seeded(seed);
  const strokes = (count: number, colour: string, alpha: number, width: number, length: number) => {
    context.strokeStyle = colour;
    context.globalAlpha = alpha;
    context.lineWidth = width;
    context.lineCap = "round";
    context.beginPath();
    for (let i = 0; i < count; i++) {
      const x = random() * size;
      const y = random() * size;
      const angle = random() * Math.PI * 2;
      const long = length * (0.4 + random());
      const dx = Math.cos(angle) * long;
      const dy = Math.sin(angle) * long;
      // Drawn at the far sides too, so that the tile has no seam.
      for (const ox of [0, -size]) {
        for (const oy of [0, -size]) {
          context.moveTo(x + ox, y + oy);
          context.quadraticCurveTo(x + ox + dx / 2 - dy / 4, y + oy + dy / 2 + dx / 4, x + ox + dx, y + oy + dy);
        }
      }
    }
    context.stroke();
  };
  strokes(900, cssColour("black"), 0.08, 0.9, 8);
  strokes(700, cssColour("white"), 0.22, 1.2, 9);
  strokes(50, cssColour("kraft"), 0.34, 1.3, 7);
  strokes(16, cssColour("sky"), 0.34, 1.3, 6);
  strokes(12, cssColour("chili"), 0.3, 1.3, 6);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/**
 * The soft dark where a thing lies on what is under it: the shade of a rectangle, baked
 * once. `spread` is how far it reaches beyond the thing, as a share of the picture.
 */
function contactPicture(spread: number) {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  const edge = size * spread;
  // Only the shadow of a rectangle drawn out of sight lands on the picture.
  context.shadowColor = cssColour("black");
  context.shadowBlur = edge * 0.9;
  context.shadowOffsetX = size * 2;
  context.fillStyle = cssColour("black");
  context.fillRect(edge - size * 2, edge, size - 2 * edge, size - 2 * edge);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function bookModel(fibre: DataTexture) {
  const group = new Group();
  const owned: (BufferGeometry | Material | Texture)[] = [];
  const keep = <T extends BufferGeometry | Material | Texture>(thing: T) => {
    owned.push(thing);
    return thing;
  };
  // Shape geometry takes its coordinates for its picture's, so the fibre is tiled by them.
  const fibres = keep(fibre.clone());
  fibres.repeat.set(2.4, 2.4);
  fibres.needsUpdate = true;

  const paper = (shade: number) =>
    keep(card({ colour: colourOf("white").multiplyScalar(shade), normals: fibres, relief: 0.35 }));
  const cloth = colourOf("chili").convertLinearToSRGB();
  const weave = linen([cloth.r * 255, cloth.g * 255, cloth.b * 255]);
  keep(weave.map).repeat.set(2.2, 2.2);
  keep(weave.normals).repeat.set(2.2, 2.2);
  const linenCard = keep(card({ map: weave.map, normals: weave.normals, relief: 0.8, roughness: 0.84 }));
  // Where the cloth is creased it shows its own shade.
  const crease = keep(card({ colour: colourOf("chili").multiplyScalar(0.42), roughness: 0.9 }));
  const endMap = keep(sheetPicture("kraft", 31));
  endMap.repeat.set(2.4, 2.4);
  const endpaper = keep(card({ map: endMap, normals: fibres, relief: 0.55 }));
  const thread = keep(card({ colour: colourOf("white").multiplyScalar(1.02), roughness: 0.6 }));
  const threadShade = keep(card({ colour: colourOf("kraft").multiplyScalar(0.55), roughness: 0.8 }));
  const hollow = keep(card({ colour: colourOf("black"), roughness: 1 }));
  const gutterMap = keep(gutterPicture());
  const gutterCard = keep(card({ map: gutterMap, normals: fibres, relief: 0.25 }));
  const edges = keep(card({ colour: colourOf("kraft").multiplyScalar(0.72), roughness: 0.95 }));
  const sheets = Array.from({ length: LAYERS }, (_, layer) => paper(0.985 - layer * 0.035));
  const shadeOf = (spread: number, strength: number) => {
    const map = keep(contactPicture(spread));
    return keep(new MeshBasicNodeMaterial({ map, transparent: true, depthWrite: false, opacity: strength }));
  };
  const underCover = shadeOf(0.07, 0.34);
  const underBlock = shadeOf(0.09, 0.42);

  const mesh = (
    geometry: BufferGeometry,
    material: Material,
    x: number,
    y: number,
    z: number,
    casts = false,
  ) => {
    const made = new Mesh(keep(geometry), material);
    made.position.set(x, y, z);
    made.castShadow = casts;
    made.receiveShadow = true;
    group.add(made);
    return made;
  };

  const half = HEIGHT / 2;
  let built: Mesh[] = [];
  let stacks: Mesh[][][] = [];
  let gutterBuilt = -1;

  /** Everything whose place depends on the channel about the spine. */
  const build = (gutter: number) => {
    built.forEach((part) => group.remove(part));
    built = [];
    const add = (...given: Parameters<typeof mesh>) => {
      const made = mesh(...given);
      built.push(made);
      return made;
    };
    const reach = gutter + 1 + BLOCK + COVER;
    const top = half + BLOCK + COVER;

    // The boards, covered in linen.
    const board = new ExtrudeGeometry(cut(-reach, -top, reach, top, 0.018, 0.0016, 5), {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.009,
      bevelSize: 0.009,
      bevelSegments: 4,
      curveSegments: 6,
    });
    add(board, linenCard, 0, 0, DEPTH.cover - 0.031, true);
    // The room's light comes from the upper left, so the book's shade lies lower right.
    add(new PlaneGeometry((2 * reach) / 0.86, (2 * top) / 0.86), underCover, 0.014, -0.02, DEPTH.table + 0.001);

    // The endpaper, pasted over the cloth that is turned in all round.
    const turnIn = 0.019;
    add(
      new ShapeGeometry(cut(-reach + turnIn, -top + turnIn, reach - turnIn, top - turnIn, 0.006, 0.0022, 9)),
      endpaper,
      0,
      0,
      DEPTH.endpaper,
    );
    // At each corner the turned cloth is folded over itself: a crease, and a hair of shade.
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const fold = add(
        new PlaneGeometry(0.0014, turnIn * 1.25),
        crease,
        sx * (reach - turnIn * 0.64),
        sy * (top - turnIn * 0.64),
        DEPTH.endpaper + 0.0006,
      );
      fold.rotation.z = -sx * sy * (Math.PI / 4);
    }
    // Where the block lies on the endpaper it keeps the light from it.
    for (const side of [-1, 1]) {
      add(
        new PlaneGeometry((1 + BLOCK + gutter) / 0.82, (HEIGHT + 2 * BLOCK) / 0.82),
        underBlock,
        side * ((1 + BLOCK + gutter) / 2) + 0.005,
        -0.008,
        DEPTH.endpaper + 0.0008,
      );
    }
    // The spine's cloth shows above and below the block, with a groove at each hinge.
    add(new PlaneGeometry(0.11, 2 * top - 0.008), linenCard, 0, 0, DEPTH.endpaper + 0.0016);
    for (const side of [-1, 1]) {
      add(new PlaneGeometry(0.0026, 2 * top - 0.01), crease, side * 0.055, 0, DEPTH.endpaper + 0.002);
      add(new PlaneGeometry(0.0016, 2 * top - 0.01), threadShade, side * 0.0528, 0, DEPTH.endpaper + 0.0022);
    }

    // The page block: a few sheets under each page, each a little wider than the one above.
    stacks = [-1, 1].map((side) =>
      Array.from({ length: LAYERS }, (_, layer) => {
        const out = (BLOCK * (layer + 1)) / LAYERS;
        const inner = gutter * 0.25;
        const outer = gutter + 1 + out;
        const [x0, x1] = side > 0 ? [inner, outer] : [-outer, -inner];
        const z = -DEPTH.layer * (layer + 1) + 0.001;
        const seed = 40 + layer * 3 + side;
        const rim = add(
          new ShapeGeometry(cut(x0 - 0.0018, -half - out - 0.0022, x1 + 0.0018, half + out + 0.0018, 0.006, 0.0009, seed)),
          edges,
          0,
          0,
          z - 0.0009,
        );
        const sheet = add(
          new ShapeGeometry(cut(x0, -half - out, x1, half + out, 0.005, 0.0009, seed)),
          sheets[layer],
          0,
          0,
          z,
          true,
        );
        return [sheet, rim];
      }),
    );

    add(new PlaneGeometry(2 * gutter + 0.008, HEIGHT - 0.002), gutterCard, 0, 0, DEPTH.gutter);

    // Sewn through the fold: two plies twisted into one thread, each stitch bowed and
    // askew as a hand leaves it, going down into its holes.
    const random = seeded(61);
    const hole = new CircleGeometry(0.0042, 12);
    const length = 0.088;
    const plies = [0, Math.PI].map((phase) => {
      const points = Array.from({ length: 49 }, (_, k) => {
        const t = k / 48;
        const turn = phase + t * Math.PI * 2 * 7;
        const ends = Math.min(1, Math.sin(Math.PI * t) * 4);
        return new Vector3(
          Math.cos(turn) * 0.0012 + Math.sin(Math.PI * t) * 0.0022,
          (t - 0.5) * length,
          Math.sin(turn) * 0.0012 + ends * 0.0022 - 0.0016,
        );
      });
      return new TubeGeometry(new CatmullRomCurve3(points), 96, 0.00135, 6);
    });
    for (let k = 0; k < 7; k++) {
      const y = -half + 0.11 + (k * (HEIGHT - 0.22)) / 6 + (random() - 0.5) * 0.012;
      const lean = (random() - 0.5) * 0.06;
      const bow = random() < 0.5 ? -1 : 1;
      for (const ply of plies) {
        const stitch = add(ply, thread, 0, y, 0.0002, true);
        stitch.rotation.z = lean;
        stitch.scale.x = bow;
      }
      for (const end of [-1, 1]) {
        add(hole, hollow, -lean * end * (length / 2), y + end * (length / 2 + 0.002), DEPTH.gutter + 0.0003);
      }
    }

    // Headbands at the head and foot of the spine: silk wound close about a cord, in turns of
    // two colours.
    const wind = new TubeGeometry(
      new CatmullRomCurve3([
        new Vector3(-0.0018, -0.007, -0.004),
        new Vector3(0, -0.0025, 0.003),
        new Vector3(0.0012, 0.0025, 0.003),
        new Vector3(0.0026, 0.007, -0.004),
      ]),
      12,
      0.0019,
      6,
    );
    const span = gutter + 0.03;
    for (const end of [-1, 1]) {
      for (let k = 0, x = -span; x <= span; x += 0.0035, k++) {
        const turn = add(wind, k % 4 < 2 ? thread : linenCard, x, end * (half + BLOCK * 0.62), -0.006, true);
        turn.scale.y = end;
      }
    }
  };

  // The table's sheet, under it all. Its fibre is as fine as a page's, however wide it is.
  const tableSheet = () => {
    const map = sheetPicture("surface-dim", 77);
    map.repeat.set(16, 16);
    return map;
  };
  let tableMap = tableSheet();
  const grain = keep(fibre.clone());
  grain.repeat.set(30, 30);
  grain.needsUpdate = true;
  const tableMaterial = keep(card({ map: tableMap, normals: grain, relief: 0.3 }));
  mesh(new PlaneGeometry(24, 24), tableMaterial, 0, 0, DEPTH.table);

  return {
    group,
    /** `gutter` is half the channel between the pages; `read` how far through, 0 to 1. */
    shape(gutter: number, read: number) {
      if (Math.abs(gutter - gutterBuilt) > 1e-6) {
        build(gutter);
        gutterBuilt = gutter;
      }
      // The block moves from the right hand to the left as the book is read.
      stacks.forEach((layers, side) => {
        const thick = 1 + Math.round((LAYERS - 1) * (side === 0 ? read : 1 - read));
        layers.forEach((parts, layer) => parts.forEach((part) => (part.visible = layer < thick)));
      });
    },
    /** The table takes the theme mode's surface. */
    theme() {
      tableMap.dispose();
      tableMap = tableSheet();
      tableMaterial.map = tableMap;
      tableMaterial.needsUpdate = true;
    },
    dispose() {
      owned.forEach((thing) => thing.dispose());
      tableMap.dispose();
      fibres.dispose();
    },
  };
}
