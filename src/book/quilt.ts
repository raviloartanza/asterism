/**
 * The Patchwork book's quilt (DESIGN.md, Book Models): scraps of cloth in all the card
 * colours, each with its own small pattern, cut as squares a little askew, pieced so that no
 * two neighbours match, padded and quilted, running stitch along the seams, a bound edge.
 * Painted on a canvas given to it, for the drawn book and the flat one alike.
 */

type Pattern = "checks" | "stripes" | "dots" | "sprigs" | "plain";
/** A scrap of cloth: its ground and the colour of its figure, both colour tokens. */
type Cloth = [ground: string, figure: string, pattern: Pattern];

/** How far in from its seams a scrap is at its full height, in book units. */
export const SWELL = 0.085;
/** Half a binding strip's width, round the cover, in book units. */
const BINDING_STRIP = 0.034;

/**
 * The front, its columns from the spine out, and the spine, one scrap wide, under its label:
 * rows from the head down, as shares; `unit` is the pixels to a book unit at full size.
 */
export const QUILT: Record<
  "cover" | "spine",
  { size: [number, number]; unit: number; columns: number[]; rows: number[]; cloths: Cloth[][]; bound: { right?: boolean }; seed: number }
> = {
  cover: {
    size: [512, 704],
    unit: 490,
    columns: [0.35, 0.32, 0.33],
    rows: [0.26, 0.23, 0.27, 0.24],
    cloths: [
      [
        ["corn", "chili", "sprigs"],
        ["sky", "cream", "checks"],
        ["aubergine", "corn", "dots"],
      ],
      [
        ["chili", "cream", "dots"],
        ["cream", "pandan", "sprigs"],
        ["kraft", "cream", "stripes"],
      ],
      [
        ["sky", "cream", "stripes"],
        ["corn", "cream", "plain"],
        ["pandan", "cream", "checks"],
      ],
      [
        ["pandan", "cream", "sprigs"],
        ["chili", "cream", "checks"],
        ["cream", "chili", "dots"],
      ],
    ],
    bound: { right: true },
    seed: 211,
  },
  spine: {
    size: [224, 768],
    unit: 540,
    columns: [1],
    rows: [0.21, 0.18, 0.2, 0.17, 0.24],
    cloths: [
      [["sky", "cream", "dots"]],
      [["chili", "cream", "stripes"]],
      [["cream", "chili", "sprigs"]],
      [["pandan", "cream", "plain"]],
      [["corn", "cream", "checks"]],
    ],
    bound: {},
    seed: 223,
  },
};

type Point = [number, number];
type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
/** A colour token's paint. */
type Paint = (token: string) => string;

/** A figure printed on a scrap, over the square `reach` about the origin; `unit` pixels to a book unit. */
function print(context: Context, random: () => number, paint: Paint, [, figure, pattern]: Cloth, reach: number, unit: number) {
  context.fillStyle = paint(figure);
  if (pattern === "checks" || pattern === "stripes") {
    const pitch = (pattern === "checks" ? 0.056 : 0.064) * unit;
    context.globalAlpha = pattern === "checks" ? 0.5 : 0.8;
    for (let x = -reach; x < reach; x += pitch) context.fillRect(x, -reach, pitch * (pattern === "checks" ? 0.5 : 0.36), 2 * reach);
    if (pattern === "checks") for (let y = -reach; y < reach; y += pitch) context.fillRect(-reach, y, 2 * reach, pitch * 0.5);
  } else if (pattern === "dots") {
    const pitch = 0.066 * unit;
    for (let row = 0, y = -reach; y < reach; y += pitch * 0.86, row++) {
      for (let x = -reach + (row % 2 ? pitch / 2 : 0); x < reach; x += pitch) {
        context.beginPath();
        context.arc(x, y, 0.0115 * unit, 0, Math.PI * 2);
        context.fill();
      }
    }
  } else if (pattern === "sprigs") {
    const pitch = 0.094 * unit;
    for (let row = 0, y = -reach; y < reach; y += pitch * 0.9, row++) {
      for (let x = -reach + (row % 2 ? pitch / 2 : 0); x < reach; x += pitch) {
        const [cx, cy, turn] = [x + (random() - 0.5) * pitch * 0.25, y + (random() - 0.5) * pitch * 0.25, random() * Math.PI * 2];
        context.fillStyle = paint(figure);
        for (let petal = 0; petal < 5; petal++) {
          const at = turn + (petal / 5) * Math.PI * 2;
          context.beginPath();
          context.arc(cx + Math.cos(at) * 0.0095 * unit, cy + Math.sin(at) * 0.0095 * unit, 0.0078 * unit, 0, Math.PI * 2);
          context.fill();
        }
        context.fillStyle = paint(figure === "cream" ? "corn" : "corn-deep");
        context.beginPath();
        context.arc(cx, cy, 0.0062 * unit, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = paint("pandan");
        context.beginPath();
        context.ellipse(cx + Math.cos(turn + 2.4) * 0.024 * unit, cy + Math.sin(turn + 2.4) * 0.024 * unit, 0.011 * unit, 0.0048 * unit, turn + 2.4, 0, Math.PI * 2);
        context.fill();
      }
    }
  }
  context.globalAlpha = 1;
}

/** The height of a scrap's padding `edge` of the way in from a seam, 0 at the seam and 1 from a swell in. */
function swelling(edge: number) {
  const t = Math.min(1, edge);
  return Math.sqrt(t * (2 - t));
}

/**
 * A four-cornered scrap's edges, head, right, foot, left, each as the line that gives how far
 * inside it a point lies. Its corners go round with the picture's rows running down.
 */
function seams(corners: Point[]) {
  return corners.map(([ax, ay], i) => {
    const [bx, by] = corners[(i + 1) % 4];
    const long = Math.hypot(bx - ax, by - ay);
    const [u, v] = [(ay - by) / long, (bx - ax) / long];
    return [u, v, -(u * ax + v * ay)] as const;
  });
}

/** Seeded as the scene's other pictures are, so that a book is the same book every time. */
function seeded(seed: number) {
  let state = seed;
  return () => ((state = Math.imul(state ^ (state >>> 13), 1540483477) + seed) >>> 0) / 4294967296;
}

/**
 * Paints `part` of the quilt at `scale` of its full size on `context`, which is that large.
 * Gives the height of the padding at each pixel, 0 in a furrow and 1 at a scrap's swell.
 */
export function paintQuilt(context: Context, part: "cover" | "spine", scale: number, paint: Paint) {
  const { size, unit: full, columns, rows, cloths, bound, seed } = QUILT[part];
  const [width, height] = [size[0] * scale, size[1] * scale];
  const unit = full * scale;
  const random = seeded(seed);
  // Where the seams cross, none quite where a ruler would put it.
  const stray = 0.02 * unit;
  let down = 0;
  const places: Point[][] = [0, ...rows].map((row, j) => {
    down += row;
    let across = 0;
    return [0, ...columns].map((column, i) => {
      across += column;
      const x = across * width + (i > 0 && i < columns.length ? (random() - 0.5) * 2 * stray : 0);
      const y = down * height + (j > 0 && j < rows.length ? (random() - 0.5) * 2 * stray : 0);
      return [x, y] as Point;
    });
  });
  const scraps = cloths.flatMap((row, j) =>
    row.map((cloth, i) => ({ cloth, corners: [places[j][i], places[j][i + 1], places[j + 1][i + 1], places[j + 1][i]] })),
  );
  const outline = (corners: Point[]) => {
    context.beginPath();
    corners.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
    context.closePath();
  };
  for (const { cloth, corners } of scraps) {
    context.save();
    outline(corners);
    context.fillStyle = paint(cloth[0]);
    context.fill();
    context.clip();
    const [cx, cy] = [0, 1].map((axis) => corners.reduce((sum, at) => sum + at[axis], 0) / 4);
    context.translate(cx, cy);
    // A scrap is cut where the cloth happened to lie.
    context.rotate((random() - 0.5) * 0.16 + (random() < 0.25 ? Math.PI / 4 : 0));
    print(context, random, paint, cloth, Math.hypot(width / columns.length, height / rows.length), unit);
    // The weave, a little uneven.
    const reach = Math.hypot(width / columns.length, height / rows.length);
    for (let at = -reach; at < reach; at += 3) {
      context.fillStyle = random() < 0.5 ? "rgb(255 255 255 / 0.09)" : "rgb(60 40 25 / 0.07)";
      context.fillRect(at, -reach, 1.4, 2 * reach);
      context.fillRect(-reach, at, 2 * reach, 1.4);
    }
    context.restore();
  }

  // The running stitch, a little inside each scrap's edge.
  context.lineCap = "round";
  for (const { cloth, corners } of scraps) {
    const [cx, cy] = [0, 1].map((axis) => corners.reduce((sum, at) => sum + at[axis], 0) / 4);
    const sewn = corners.map(([x, y]): Point => {
      const [dx, dy] = [cx - x, cy - y];
      const far = Math.hypot(dx, dy) || 1;
      return [x + (dx / far) * 0.026 * unit, y + (dy / far) * 0.026 * unit];
    });
    context.lineWidth = 0.0068 * unit;
    context.strokeStyle = paint(cloth[0] === "cream" || cloth[0] === "corn" ? "chili-deep" : "cream");
    context.setLineDash([0.021 * unit, 0.015 * unit]);
    outline(sewn);
    context.stroke();
    context.setLineDash([]);
  }

  // The strip that binds the edges, turned over them, stitched down.
  const strip = BINDING_STRIP * unit;
  const strips: [number, number, number, number][] = [
    [0, 0, width, strip],
    [0, height - strip, width, strip],
    ...(bound.right ? [[width - strip, 0, strip, height] as [number, number, number, number]] : []),
  ];
  context.fillStyle = paint("plum");
  for (const [x, y, w, h] of strips) context.fillRect(x, y, w, h);

  // Each scrap swells between its seams: that height lights it, and shades its furrows.
  const rise = new Float32Array(width * height);
  const swell = SWELL * unit;
  for (const { corners } of scraps) {
    const xs = corners.map(([x]) => x);
    const ys = corners.map(([, y]) => y);
    const [x0, x1] = [Math.max(0, Math.floor(Math.min(...xs))), Math.min(width, Math.ceil(Math.max(...xs)))];
    const [y0, y1] = [Math.max(0, Math.floor(Math.min(...ys))), Math.min(height, Math.ceil(Math.max(...ys)))];
    const [head, right, foot, left] = seams(corners);
    const off = ([u, v, w]: (typeof head), x: number, y: number) => u * x + v * y + w;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const down = Math.min(off(head, x, y), off(foot, x, y));
        const across = Math.min(off(right, x, y), off(left, x, y));
        if (down < 0 || across < 0) continue;
        // One swell times the other: round into the corners, as a filled square is.
        rise[y * width + x] = swelling(down / swell) * swelling(across / swell);
      }
    }
  }
  // The binding is a firm little roll.
  for (const [x, y, w, h] of strips) {
    const tall = w >= h;
    for (let row = Math.floor(y); row < Math.min(height, y + h); row++) {
      for (let column = Math.floor(x); column < Math.min(width, x + w); column++) {
        const t = tall ? (row - y) / h : (column - x) / w;
        rise[row * width + column] = 0.25 + 0.7 * Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
      }
    }
  }
  const image = context.getImageData(0, 0, width, height);
  for (let i = 0, k = 0; i < rise.length; i++, k += 4) {
    const shade = 0.64 + 0.38 * rise[i];
    image.data[k] *= shade;
    image.data[k + 1] *= shade;
    image.data[k + 2] *= shade;
  }
  context.putImageData(image, 0, 0);

  return rise;
}
