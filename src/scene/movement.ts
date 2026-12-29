/**
 * The opening and the closing of the book, in the open book's stage: the shut book lent to it,
 * the open book under it, taken apart so that what lies on the left rides the front board, the
 * light from between the pages, the flecks of leaf, and the camera that goes from where the
 * shut book is seen to straight down (docs/ARCHITECTURE.md, "Motion"). It is one book from the
 * first frame to the last: nothing takes another's place on the way. It is stood at a moment
 * of the timeline (opening.ts); nothing is made while it plays.
 */
import {
  DoubleSide,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Shape,
  ShapeGeometry,
  Color,
  MeshBasicNodeMaterial,
  SRGBColorSpace,
  CanvasTexture,
  Vector3,
  Vector2,
  type Object3D,
} from "three/webgpu";
import { CLOSED_BOOK } from "@/book/closed-book";
import type { Constellation, Point } from "@/book/constellation";
import { gildingPath, headAt, type GildingPath } from "@/book/gilding";
import { PAGE_WIDTH } from "@/book/types";
import { boardBox } from "./binding";
import { CLOSED_Z, eased, flattened, type ClosedStage } from "./closed";
import { createFlecks, flashOf, fleckPose, onCover } from "./flecks";
import { aim, between, closedFraming, framing, openFraming, spread, widen } from "./framing";
import { glowSheets } from "./light";
import type { Lent, View } from "./open";
import type { Moment } from "./opening";
import { colourOf } from "./tokens";

export type MovementView = View & {
  /** The star chart the endpapers are printed with. */
  chart: HTMLCanvasElement;
  /** Where the shut book stands on the page. */
  frame: HTMLElement;
  /** The figure the wave runs over, or none where the book has its gold already. */
  gilding: { figure: Constellation; wave: HTMLCanvasElement } | null;
  /** The book holds still for the great wave over the sky before its clasp gives way. */
  holds: boolean;
  /** The map of the figure that flashes as a book that has its gold opens, or none. */
  flash: HTMLCanvasElement | null;
};

/** How much further off the book is seen at the height of the swing, which would else leave the window. */
const STEP_BACK = 0.2;
/** Where the seam of the open book waits, from its place: across, into the shut spine, and down. */
const WAITS = { x: 0.06, z: -0.06 };
/**
 * How far from the spine what lies on the left starts, under the shut cover's front board: the
 * round of the shut spine dips below it, and it would show through.
 */
const CLEAR = CLOSED_BOOK.spine.joint[1] / PAGE_WIDTH + 0.008;
/** How far from the spine the paper on the right starts to show while the shut spine stands. */
const CUT = 0.03;
/** The outline of a fleck of leaf, in scene units: about a fiftieth of a page across. */
const TORN: [number, number][] = [
  [-0.012, 0.003],
  [-0.005, 0.01],
  [0.001, 0.006],
  [0.008, 0.008],
  [0.012, -0.001],
  [0.003, -0.003],
  [0.005, -0.009],
  [-0.008, -0.006],
];

/** `gilding` is how long the wave takes, in milliseconds. */
export function createMovement(closed: ClosedStage, open: Lent, gilding: number) {
  const { stage, camera, binding, table, exact, lamp, pictureOf } = open;
  const laptop = window.innerWidth >= 1024;

  // ——— The open book, under the shut one ———

  const { rightBoard, leftBoard, rightLeaves, leftLeaves, seam } = binding.parts;
  const parts = [rightBoard, leftBoard, rightLeaves, leftLeaves, seam];
  const within = new Matrix4();
  /**
   * A board drawn smaller by `share` of its inset on each side: its bevel stands out past the
   * shut book, under which it lies and whose size it is until that has moved off it. `kept`,
   * 1 to 0, holds the left board's edge by the spine clear of it: all the way at 1, and at 0 it
   * is the board's own edge again, a little past the spine, where it lies at rest.
   */
  const held = (out: Matrix4, gutter: number, side: -1 | 1, share: number, kept = 0) => {
    const { x, width, height, inset } = boardBox(gutter, side);
    const from = x - width / 2;
    const edge = from + width;
    const near = from + inset * share;
    const far = Math.min(edge - inset * share, edge - (edge + CLEAR) * kept);
    const across = (far - near) / width;
    return out.makeScale(across, 1 - (2 * inset * share) / height, 1).setPosition(near - across * from, 0, 0);
  };
  /**
   * The seam waiting in the shut spine, by `share` of the way there: across, down, and drawn in
   * at head and tail as the boards are.
   */
  const waiting = (out: Matrix4, gutter: number, share: number) => {
    const { height, inset } = boardBox(gutter, 1);
    return out.makeScale(1, 1 - (2 * inset * share) / height, 1).setPosition(WAITS.x * share, 0, WAITS.z * share);
  };
  /** The left hand's leaves, held as far from the spine as their board is. */
  const drawnIn = (out: Matrix4, gutter: number, clear: number) => {
    const { x, width } = boardBox(gutter, -1);
    return out.makeScale(1 - clear / (width / 2 - x), 1, 1).setPosition(-clear, 0, 0);
  };

  let chart: { picture: HTMLCanvasElement; texture: CanvasTexture } | null = null;
  const print = (picture: HTMLCanvasElement) => {
    if (chart?.picture === picture) return chart.texture;
    chart?.texture.dispose();
    const texture = new CanvasTexture(picture);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    chart = { picture, texture };
    binding.print(texture);
    return texture;
  };

  // ——— The light, and the flecks ———

  const sheets = glowSheets(laptop);
  stage.add(...sheets.meshes);

  const count = window.innerWidth < 768 ? 24 : 60;
  // A scrap of leaf, torn not cut.
  const scrap = new ShapeGeometry(new Shape(TORN.map(([x, y]) => new Vector2(x, y))));
  // Leaf is so thin and bright that its own colour is what is seen, dull or flashing.
  const leafGold = new MeshBasicNodeMaterial({ side: DoubleSide });
  const flying = new InstancedMesh(scrap, leafGold, count);
  flying.frustumCulled = false;
  flying.visible = false;
  // Leaf flashes as gold does, not as paper would.
  const [dull, glint, shade] = [colourOf("brass").lerp(colourOf("gold"), 0.5), colourOf("gold").lerp(colourOf("white"), 0.45).multiplyScalar(1.7), new Color()];
  for (let i = 0; i < count; i++) flying.setColorAt(i, dull);
  stage.add(flying);
  const pose = fleckPose();
  const [placed, turned, sized, spot, axis] = [new Matrix4(), new Quaternion(), new Vector3(), new Vector3(), new Vector3()];

  // ——— What a view brings ———

  let view: MovementView | null = null;
  let path: GildingPath | null = null;
  let flecks: ReturnType<typeof createFlecks> | null = null;
  const [wide, straight, now, small] = [framing(), framing(), framing(), framing()];
  let gutter = 0;
  const head: Point = { x: 0, y: 0 };
  const onBoard: Point = { x: 0, y: 0 };

  return {
    /** Lays out the movement for this view; also while it plays, where the window changes. */
    set(next: MovementView, share = 1) {
      view = next;
      const { layout } = next;
      const box = next.frame.getBoundingClientRect();
      closedFraming(small);
      small.z += CLOSED_Z;
      small.plane += CLOSED_Z;
      spread(small, box, { width: layout.viewport.width, height: layout.viewport.height }, wide);
      openFraming(layout, straight);
      gutter = (layout.gutter * layout.viewport.dpr) / layout.page.width;
      print(next.chart);
      binding.shape(gutter, next.read, layout.shown === 1);
      // The pages lie where they will lie, from the first frame.
      open.lay(next.pages);
      path = next.gilding && gildingPath(next.gilding.figure);
      flecks = next.gilding && createFlecks(next.gilding.figure, Math.round(count * share), gilding);
      closed.waveMap(next.gilding?.wave ?? next.flash);
    },

    /** Every picture the movement shows that the graphics card has to have first. */
    textures() {
      if (!view) return [];
      const { left, right } = view.pages;
      const pages = [left, right].flatMap((picture) => (picture ? [pictureOf(picture)] : []));
      return [...pages, chart!.texture, ...closed.textures()];
    },

    /** Everything of its own that has a program to be built. */
    meshes(): Object3D[] {
      return [flying, ...sheets.meshes];
    },

    /** The shut book comes over, and the open one is taken apart under it. */
    start() {
      closed.lift(stage);
      binding.apart(true);
    },

    /** Stands everything at a moment, `time` milliseconds from the first star. */
    pose(moment: Moment, time: number) {
      if (!view) return;
      between(wide, straight, moment.camera, now);
      widen(now, 1 + STEP_BACK * Math.sin(Math.PI * moment.cover));
      aim(camera, now);

      if (path) onCover(headAt(path, Math.min(1, moment.wave), head), onBoard);
      closed.pose(moment, time, onBoard, !!path);

      // What lies on the left goes with the front board; the boards grow to their size as it
      // moves off them, and the seam comes up out of the spine as that flattens.
      const flat = flattened(moment.cover);
      const smaller = 1 - flat;
      // Let out again while the cover still shows its face, so that no one sees it.
      const kept = 1 - eased((moment.cover - 0.15) / 0.35);
      closed.carried(leftBoard.matrix);
      leftLeaves.matrix.multiplyMatrices(leftBoard.matrix, drawnIn(within, gutter, CLEAR * kept));
      leftBoard.matrix.multiply(held(within, gutter, -1, smaller, kept));
      held(rightBoard.matrix, gutter, 1, smaller);
      waiting(seam.matrix, gutter, smaller);
      for (const part of parts) part.matrixWorldNeedsUpdate = true;
      binding.margin.value = CUT * smaller;

      binding.shade(moment.arrive);
      table.fade(moment.arrive);
      exact.value = moment.exact;

      sheets.set(moment.glow, lamp, moment.cover);
      binding.glow.value = moment.glow * 0.7;

      // Each fleck where the time has it.
      let any = false;
      if (flecks) {
        flying.count = flecks.count;
        for (let i = 0; i < flecks.count; i++) {
          if (flecks.place(i, time, pose)) {
            any = true;
            flying.setColorAt(i, shade.copy(dull).lerp(glint, flashOf(pose)));
            turned.setFromAxisAngle(axis.set(pose.ax, pose.ay, pose.az), pose.angle);
            placed.compose(spot.set(pose.x, pose.y, pose.z + CLOSED_Z), turned, sized.setScalar(pose.scale));
          } else {
            placed.makeScale(0, 0, 0);
          }
          flying.setMatrixAt(i, placed);
        }
        flying.instanceMatrix.needsUpdate = true;
        flying.instanceColor!.needsUpdate = true;
      }
      flying.visible = any;
    },

    /** Puts everything of the movement away: the open book at rest, the shut one at home. */
    end() {
      closed.settle();
      binding.apart(false);
      binding.margin.value = 0;
      binding.shade(1);
      table.fade(1);
      exact.value = 1;
      flying.visible = false;
      sheets.set(0, lamp);
      binding.glow.value = 0;
    },

    theme: () => sheets.theme(),

    dispose() {
      chart?.texture.dispose();
      sheets.dispose();
      scrap.dispose();
      leafGold.dispose();
      flying.dispose();
    },
  };
}
