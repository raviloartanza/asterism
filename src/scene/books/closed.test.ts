import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ClampToEdgeWrapping, Color, DataTexture, Mesh, type Texture, Vector2, Vector3 } from "three/webgpu";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { DESCRIPTIONS } from "@/book/models";
import { MODELS, type Model } from "@/book/types";
import { BY_NIGHT, bookLight } from "../materials";
import { BOOK_MODELS } from ".";
import { DYE } from "./leather";
import { shelved } from "./shelved";

/** The threads of every weave a model asked for. */
const woven = vi.hoisted(() => [] as number[]);
vi.mock("../textures", async (original) => {
  const real = await original<typeof import("../textures")>();
  return {
    ...real,
    linen: (...[colour, size, threads = 168]: Parameters<typeof real.linen>) => {
      woven.push(threads);
      return real.linen(colour, size, threads);
    },
  };
});

/** The book of a model, closed: as the room has it, or as the hand does. */
function closed(name: Model, lit: boolean, colour: (paint: string) => Color = () => new Color(0.5, 0.4, 0.3)) {
  const model = BOOK_MODELS[name]({ colour, fibres: new DataTexture(new Uint8Array(4), 1, 1), light: bookLight(colour), lit });
  // As deep as a book stands on a wide screen's shelf.
  const body = model.make(0.37);
  body.open(0, 0);
  return body;
}

function triangles(name: Model, lit: boolean) {
  let total = 0;
  closed(name, lit).group.traverseVisible((object) => {
    if (object instanceof Mesh) total += (object.geometry.index?.count ?? object.geometry.getAttribute("position").count) / 3;
  });
  return total;
}

beforeAll(() => {
  const nothing: unknown = new Proxy(function () {}, {
    get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : nothing),
    set: () => true,
    apply: () => nothing,
  });
  const painted = (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(4 * width * height) });
  const context = new Proxy(
    {},
    { get: (_, key) => (key === "createImageData" || key === "getImageData" ? painted : nothing), set: () => true },
  );
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => context }) });
  vi.stubGlobal(
    "OffscreenCanvas",
    class {
      getContext = () => context;
    },
  );
  vi.stubGlobal("Path2D", class {});
});

describe("Ring, in hand", () => {
  it("has its row of holes drawn in one call a board, not one a hole", () => {
    let meshes = 0;
    closed("ring", true).group.traverseVisible((object) => void (object instanceof Mesh && meshes++));
    expect(meshes).toBeLessThanOrEqual(30);
  });
});

describe.each(MODELS)("%s, closed", (model) => {
  // Its pictures are painted on a canvas, which there is none of here: what is painted is not asked.
  it("is cut coarser on the shelf, where it is a few dozen pixels wide, than in the hand", () => {
    // Twenty of them stand on a full shelf, which has 60,000 triangles for them.
    const shelf = triangles(model, false);
    expect(shelf).toBeLessThan(3000);
    // A plain book has less to be fine about than a sewn one, and is finer all the same.
    expect(triangles(model, true)).toBeGreaterThan(1.5 * shelf);
  });

  it.each([true, false])("has every vertex somewhere (lit: %s)", (lit) => {
    let lost = 0;
    closed(model, lit).group.traverse((object) => {
      if (object instanceof Mesh) lost += object.geometry.getAttribute("position").array.filter((at: number) => !Number.isFinite(at)).length;
    });
    expect(lost).toBe(0);
  });

  it("is drawn on the shelf in three draws: two pictures' worth and the labels", () => {
    const made = shelved(closed(model, false));
    expect(made.parts.length).toBeLessThanOrEqual(2);
    expect(made.labels.getAttribute("position").count).toBeGreaterThan(0);
  });
});

describe("boards covered in marbled paper", () => {
  it("have it wrapped round their edges as it lies on their faces", () => {
    let boards = 0;
    closed("marbled", true).group.traverse((object) => {
      if (!(object instanceof Mesh) || object.geometry.type !== "ExtrudeGeometry") return;
      const { position, uv } = object.geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        expect(uv.getX(i)).toBeCloseTo(position.getX(i), 5);
        expect(uv.getY(i)).toBeCloseTo(position.getY(i), 5);
      }
      boards++;
    });
    expect(boards).toBe(2);
  });
});

describe.each(["leather", "flannel"] as const)("boards covered in %s", (name) => {
  it("carry its grain on round their edges, and smear none of it across them", () => {
    const corners = [new Vector3(), new Vector3(), new Vector3()];
    const least = { boards: 0, share: Infinity };
    closed(name, true).group.traverse((object) => {
      if (!(object instanceof Mesh) || object.geometry.type !== "ExtrudeGeometry") return;
      const { position, uv } = object.geometry.attributes;
      for (let i = 0; i < position.count; i += 3) {
        const [a, b, c] = corners.map((corner, j) => corner.fromBufferAttribute(position, i + j));
        const area = b.sub(a).cross(c.sub(a)).length();
        if (area < 1e-7) continue;
        // How much of the picture the same triangle takes: none, and it shows as streaks.
        const picture = Math.abs(
          (uv.getX(i + 1) - uv.getX(i)) * (uv.getY(i + 2) - uv.getY(i)) - (uv.getX(i + 2) - uv.getX(i)) * (uv.getY(i + 1) - uv.getY(i)),
        );
        least.share = Math.min(least.share, picture / area);
      }
      least.boards++;
    });
    expect(least.boards).toBe(2);
    expect(least.share).toBeGreaterThan(0.3);
  });

  // The way round an edge leads past the picture: there its last row would be drawn out.
  it("carry it past the picture's head and foot too, not one row of it drawn out", () => {
    const drawnOut = new Set<string>();
    closed(name, true).group.traverse((object) => {
      if (!(object instanceof Mesh) || object.geometry.type !== "ExtrudeGeometry") return;
      const { map } = object.material.userData.bound as { map: Texture };
      map.updateMatrix();
      const { uv } = object.geometry.attributes;
      const at = new Vector2();
      for (let i = 0; i < uv.count; i++) {
        at.fromBufferAttribute(uv, i).applyMatrix3(map.matrix);
        if (Math.abs(at.x - 0.5) > 0.501 && map.wrapS === ClampToEdgeWrapping) drawnOut.add("fore edge");
        if (Math.abs(at.y - 0.5) > 0.501 && map.wrapT === ClampToEdgeWrapping) drawnOut.add("head and foot");
      }
    });
    expect([...drawnOut]).toEqual([]);
  });
});

describe("Linen, the first of the sewn books", () => {
  it("stays as finely cut in the hand as it was made", () => {
    expect(triangles("linen", true)).toBeGreaterThan(10_000);
  });
});

describe("Board on the shelf", () => {
  it("keeps the weave of its cloth tape, so that the hand takes the book the shelf showed", () => {
    // In the room only the tape has a relief: the boards' own is for the hand.
    expect(shelved(closed("board", false)).parts.filter(({ normals }) => normals)).toHaveLength(1);
  });

  it("has as many threads in its tape as in the hand, so that the weave does not change as it is taken", () => {
    const asked = (lit: boolean) => {
      woven.length = 0;
      closed("board", lit);
      return [...woven];
    };
    expect(asked(false)).toEqual(asked(true));
  });
});

/** Each colour token of tokens.css as it is first written: the day's theme. */
const TOKENS = new Map<string, string>();
for (const [, name, value] of readFileSync(resolve(__dirname, "../../app/tokens.css"), "utf8").matchAll(/--color-([a-z0-9-]+):\s*([^;]+);/g)) {
  if (!TOKENS.has(name)) TOKENS.set(name, value);
}

/** A colour token as Three.js takes it, so that the night is judged by the real paints. */
function token(name: string): Color {
  const value = TOKENS.get(name)!;
  const alias = value.match(/^var\(--color-([a-z-]+)\)$/);
  if (alias) return token(alias[1]);
  const [light, chroma, hue] = value.match(/[\d.]+/g)!.map(Number);
  const [a, b] = [chroma * Math.cos((hue * Math.PI) / 180), chroma * Math.sin((hue * Math.PI) / 180)];
  const l = (light + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (light - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const n = (light - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return new Color(
    Math.max(0, 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * n),
    Math.max(0, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * n),
    Math.max(0, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * n),
  );
}

/** By night the books stand in the light of the lamp (DESIGN.md, Book Models). */
describe("a book by night", () => {
  const luminance = ({ r, g, b }: Color) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const contrast = (one: Color, other: Color) =>
    (Math.max(luminance(one), luminance(other)) + 0.05) / (Math.min(luminance(one), luminance(other)) + 0.05);

  /** Three's neutral tone mapping, at an exposure of 1. */
  const mapped = (colour: Color) => {
    const least = Math.min(colour.r, colour.g, colour.b);
    const off = least < 0.08 ? least - 6.25 * least * least : 0.04;
    const [r, g, b] = [colour.r - off, colour.g - off, colour.b - off];
    const peak = Math.max(r, g, b);
    if (peak < 0.76) return new Color(r, g, b);
    const top = 1 - 0.24 ** 2 / (peak + 0.24 - 0.76);
    const grey = 1 - 1 / (0.15 * (peak - top) + 1);
    const toward = (value: number) => ((value * top) / peak) * (1 - grey) + top * grey;
    return new Color(toward(r), toward(g), toward(b));
  };

  /** A paint as a spine facing the room shows it, `gain` times as bright as the book round it. */
  const seen = (paint: Color, gain = 1) => {
    const light = bookLight(token);
    const facing = new Vector3(0, 0, 1).dot(light.lampward.value);
    const lit = light.lamp.value
      .clone()
      .multiplyScalar(facing * BY_NIGHT.facing)
      .add(light.air.value.clone().multiplyScalar((BY_NIGHT.low + BY_NIGHT.high) / 2));
    return mapped(paint.clone().multiplyScalar(gain)).multiply(lit);
  };

  it("is lit warm, and not by a moon", () => {
    const { r, b } = bookLight(token).lamp.value;
    expect(r).toBeGreaterThan(2 * b);
  });

  it("is sunk, and not left as by day", () => {
    const white = seen(new Color(1, 1, 1));
    expect(luminance(white)).toBeGreaterThan(0.35);
    expect(luminance(white)).toBeLessThan(0.65);
  });

  // The mapping takes a like amount from every channel, which is much of a dim colour: after
  // the lamp it turned kraft to mustard.
  it("keeps a paint the colour it is by day, warmed by the lamp and no more", () => {
    const kraft = token("day-kraft");
    const [day, night] = [mapped(kraft.clone()), seen(kraft)];
    const warmth = bookLight(token).lamp.value;
    expect(night.r / night.b).toBeLessThan((day.r / day.b) * (warmth.r / warmth.b));
  });

  it.each(MODELS)("gives no paint of %s a hue of its own, so that each sinks and stays itself", (model) => {
    for (const { geometry } of shelved(closed(model, false, token)).parts) {
      const tint = geometry.getAttribute("tintAt");
      for (let i = 0; i < tint.count; i++) {
        expect(tint.getY(i)).toBeCloseTo(tint.getX(i), 5);
        expect(tint.getZ(i)).toBeCloseTo(tint.getX(i), 5);
      }
    }
  });

  // The niche is aubergine too, so a spine no lighter than it would be a hole in the shelf. It is
  // the room that lights the niche: its colour here is the one read off the drawn shelf by night.
  it("stands Leather's spine off the aubergine of the niche behind it", () => {
    const niche = new Color().setStyle("rgb(57, 19, 54)");
    const lift = new Color(0, 0, 0);
    for (const { geometry } of shelved(closed("leather", false, token)).parts) {
      const at = geometry.getAttribute("liftAt");
      for (let i = 0; i < at.count; i++) if (at.getX(i) > lift.r) lift.setRGB(at.getX(i), at.getY(i), at.getZ(i));
    }
    const facing = new Vector3(0, 0, 1).dot(bookLight(token).lampward.value);
    const spine = seen(token("day-aubergine").multiplyScalar(DYE)).add(lift.multiplyScalar(facing * 0.7 + 0.6));
    expect(contrast(spine, niche)).toBeGreaterThan(1.25);
    // Lifted, and still aubergine.
    expect(spine.r).toBeGreaterThan(spine.g * 2);
    expect(spine.b).toBeGreaterThan(spine.g * 2);
  });

  it("lifts Board off the niche behind it with a warm grey, and no other model", () => {
    for (const model of MODELS) {
      const lifts = shelved(closed(model, false, token)).parts.flatMap(({ geometry }) => {
        const lift = geometry.getAttribute("liftAt");
        return Array.from({ length: lift.count }, (_, i) => [lift.getX(i), lift.getZ(i)]);
      });
      // The two dark models, which would sink into the niche.
      if (model !== "board" && model !== "leather") expect(Math.max(...lifts.map(([red]) => red))).toBe(0);
      else expect(Math.max(...lifts.map(([red]) => red))).toBeGreaterThan(0);
      // A black lifted a little, never toward blue.
      if (model === "board") for (const [red, blue] of lifts) expect(red).toBeGreaterThanOrEqual(blue);
    }
  });

  it.each(MODELS)("keeps the title of %s at 4.5:1, its label dimmed less than the book", (model) => {
    expect(BY_NIGHT.label).toBeGreaterThan(1.2);
    const { paint, pressed } = DESCRIPTIONS[model];
    // A plate pressed into the hide is the hide, and takes the light the hide takes.
    const gain = pressed ? 1 : BY_NIGHT.label;
    expect(contrast(seen(token(`day-${paint.label}`), gain), seen(token(`day-${paint.ink}`), gain))).toBeGreaterThan(4.5);
    const gains: number[] = [];
    closed(model, false, token).group.traverse((object) => {
      if (object instanceof Mesh && object.userData.label) gains.push(object.material.userData.bound.tint.r);
    });
    expect(gains).toEqual([gain, gain]);
  });

  it("dims the marbled paper along the spine as it does the boards, and only the slip on it less", () => {
    const at = shelved(closed("marbled", false, token)).labels;
    const [slip, tint] = [at.getAttribute("slipAt"), at.getAttribute("tintAt")];
    const { across, along } = DESCRIPTIONS.marbled.spine.slip!;
    for (let i = 0; i < slip.count; i++) {
      const whole = tint.getW(i) === 1;
      expect(slip.getX(i)).toBeCloseTo(whole ? 0 : (1 - across) / 2, 5);
      expect(slip.getY(i)).toBeCloseTo(whole ? 0 : (1 - along) / 2, 5);
      expect(slip.getZ(i)).toBeCloseTo(whole ? 1 : (1 + across) / 2, 5);
      expect(slip.getW(i)).toBeCloseTo(whole ? 1 : (1 + along) / 2, 5);
    }
  });
});

/** A strap or a loop is undone before the cover swings, and done up again on the way back. */
describe.each(["leather", "flannel"] as const)("what holds %s shut", (model) => {
  /** Where every point of what holds it stands, and whether any of it shows. */
  const held = (body: ReturnType<typeof closed>) => {
    const at: number[] = [];
    let shows = false;
    body.group.updateMatrixWorld(true);
    body.group.traverse((object) => {
      if (!(object instanceof Mesh) || !object.userData.holds) return;
      at.push(...object.geometry.getAttribute("position").array, ...object.matrixWorld.elements);
      shows ||= object.visible;
    });
    return { at, shows };
  };
  const cover = (body: ReturnType<typeof closed>) => {
    body.group.updateMatrixWorld(true);
    let found: number[] = [];
    body.group.traverse((object) => {
      if (object.userData.label === "cover") found = [...object.matrixWorld.elements];
    });
    return found;
  };

  it("is undone before the cover swings", () => {
    const body = closed(model, true);
    const [shut, lid] = [held(body), cover(body)];
    expect(shut.shows).toBe(true);
    body.open(0.14, 0);
    expect(held(body).at).not.toEqual(shut.at);
    cover(body).forEach((value, i) => expect(value).toBeCloseTo(lid[i], 6));
  });

  it("is out of sight once the book lies open, and back as it was once it is shut", () => {
    const body = closed(model, true);
    const shut = held(body);
    body.open(1, 0);
    expect(held(body).shows).toBe(false);
    body.open(0, 0);
    expect(held(body).at).toEqual(shut.at);
  });

  it("lands in the same place when the movement is skipped", () => {
    const [stepped, skipped] = [closed(model, true), closed(model, true)];
    for (let k = 0; k <= 1; k += 0.05) stepped.open(k, 0);
    stepped.open(1, 0);
    skipped.open(1, 0);
    expect(held(stepped).at).toEqual(held(skipped).at);
  });
});

describe.each(["linen", "kraft", "marbled", "board"] as const)("%s, which nothing holds shut", (model) => {
  it("swings its cover from the first", () => {
    const body = closed(model, true);
    body.group.updateMatrixWorld(true);
    let lid: Mesh | undefined;
    body.group.traverse((object) => {
      expect(object.userData.holds).toBeFalsy();
      if (object.userData.label === "cover") lid = object as Mesh;
    });
    const before = [...lid!.matrixWorld.elements];
    body.open(0.14, 0);
    body.group.updateMatrixWorld(true);
    expect([...lid!.matrixWorld.elements]).not.toEqual(before);
  });
});
