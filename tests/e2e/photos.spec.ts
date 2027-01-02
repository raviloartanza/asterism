// Photos as a visitor adds them (PRD FR-14, FR-19, FR-20, FR-49, FR-51; docs/SECURITY.md,
// Input Validation, Photos): chosen, dropped, and pasted, written anew without their metadata,
// kept, and gone once no page uses them. Real files and a real database, in flat pages. All of
// it runs on the laptop; what depends on the engine or the finger, tagged, also elsewhere.
import { expect, test, type Page } from "@playwright/test";
import { close, emptyPage, open, openBook, withoutGraphics } from "./helpers";

test.describe.configure({ timeout: 120_000 });
test.use({ contextOptions: { reducedMotion: "reduce" } });

const engines = { tag: "@engines" };

test.beforeEach(async ({ page, browserName }, info) => {
  const elsewhere = info.project.name !== "laptop" || browserName !== "chromium";
  test.skip(elsewhere && !info.tags.includes(engines.tag));
  await page.addInitScript(withoutGraphics);
  await page.goto("/");
  await open(page);
});

/** A picture made in the page: red on its left half, blue on its right, as a JPEG or a PNG. */
const drawn = async (page: Page, width: number, height: number, type = "image/jpeg", hole = false) =>
  Buffer.from(
    await page.evaluate(
      ([width, height, type, hole]) => {
        const canvas = Object.assign(document.createElement("canvas"), { width, height });
        const context = canvas.getContext("2d")!;
        context.fillStyle = "rgb(200 40 40)";
        context.fillRect(0, 0, width / 2, height);
        context.fillStyle = "rgb(40 60 200)";
        context.fillRect(width / 2, 0, width / 2, height);
        if (hole) context.clearRect(0, 0, width / 4, height);
        return canvas.toDataURL(type).split(",")[1];
      },
      [width, height, type, hole] as const,
    ),
    "base64",
  );

/**
 * The JPEG with what a phone writes into one: that it lies on its side, to be turned a quarter
 * clockwise (orientation 6), and where it was taken.
 */
function tagged(jpeg: Buffer) {
  const tiff = Buffer.alloc(56);
  tiff.write("MM");
  tiff.writeUInt16BE(42, 2);
  tiff.writeUInt32BE(8, 4);
  const entry = (at: number, tag: number, type: number, count: number, value: number) => {
    tiff.writeUInt16BE(tag, at);
    tiff.writeUInt16BE(type, at + 2);
    tiff.writeUInt32BE(count, at + 4);
    tiff.writeUInt32BE(value, at + 8);
  };
  tiff.writeUInt16BE(2, 8);
  entry(10, 0x0112, 3, 1, 6 << 16);
  entry(22, 0x8825, 4, 1, 38);
  tiff.writeUInt16BE(1, 38);
  entry(40, 0x0001, 2, 2, 0x4e000000);
  const body = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), tiff]);
  const head = Buffer.from([0xff, 0xe1, 0, 0]);
  head.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([jpeg.subarray(0, 2), head, body, jpeg.subarray(2)]);
}

const catalogue = (page: Page) => page.getByRole("complementary", { name: "Photos" });

async function showCatalogue(page: Page) {
  if (!(await catalogue(page).isVisible())) await page.getByRole("button", { name: "Photos", exact: true }).click();
  await expect(page.getByRole("button", { name: "Choose photos" })).toBeVisible();
}

async function choose(page: Page, ...files: { name: string; mimeType: string; buffer: Buffer }[]) {
  await showCatalogue(page);
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose photos" }).click();
  await (await chooser).setFiles(files);
}

const jpeg = (name: string, buffer: Buffer) => ({ name, mimeType: "image/jpeg", buffer });
const items = (page: Page) => openBook(page).locator("[data-item]");
const tiles = (page: Page) => page.getByRole("button", { name: /^Put photo \d+ of \d+ on the page$/ });

type Stored = { id: string; type: string; width: number; height: number; exif: boolean; top: number[]; bottom: number[] };

/** The photos the database holds, each looked into: its kind, size, metadata, and two pixels. */
const kept = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<Stored[]>((resolve, reject) => {
        const asked = indexedDB.open("asterism");
        asked.onerror = () => reject(asked.error);
        asked.onsuccess = () => {
          const all = asked.result.transaction("photos").objectStore("photos").getAll();
          all.onsuccess = async () => {
            asked.result.close();
            // Kept as bytes and their type (docs/ARCHITECTURE.md, Data Model).
            type Record = { id: string; blob: { bytes: ArrayBuffer; type: string }; width: number; height: number };
            const looked = (all.result as Record[]).map(async ({ id, blob, width, height }) => {
              const text = new TextDecoder("latin1").decode(blob.bytes);
              const picture = await createImageBitmap(new Blob([blob.bytes], { type: blob.type }));
              const context = new OffscreenCanvas(picture.width, picture.height).getContext("2d")!;
              context.drawImage(picture, 0, 0);
              const at = (x: number, y: number) => [...context.getImageData(x, y, 1, 1).data];
              return {
                id,
                type: blob.type,
                width,
                height,
                exif: text.includes("Exif"),
                top: at(picture.width / 2, 4),
                bottom: at(picture.width / 2, picture.height - 5),
              };
            });
            resolve(await Promise.all(looked));
          };
        };
      }),
  );

const red = ([r, g, b]: number[]) => r > 150 && g < 100 && b < 100;
const blue = ([r, , b]: number[]) => b > 150 && r < 100;

test("a photo is turned as it was taken and kept without its metadata", engines, async ({ page }) => {
  await choose(page, jpeg("side.jpg", tagged(await drawn(page, 300, 200))));
  await expect(items(page)).toHaveCount(1);
  await expect.poll(async () => (await kept(page)).length).toBe(1);
  const [photo] = await kept(page);
  expect(photo).toMatchObject({ type: "image/jpeg", width: 200, height: 300, exif: false });
  // Turned a quarter clockwise: what was on the left is at the top.
  expect(red(photo.top), `top ${photo.top}`).toBe(true);
  expect(blue(photo.bottom), `bottom ${photo.bottom}`).toBe(true);
});

test("a large photo is made 2,048 px on its longer side, and one with clear parts stays so", engines, async ({ page }) => {
  await choose(page, jpeg("wide.jpg", await drawn(page, 3000, 1500)), {
    name: "clear.png",
    mimeType: "image/png",
    buffer: await drawn(page, 400, 300, "image/png", true),
  });
  await expect(tiles(page)).toHaveCount(2);
  await expect.poll(async () => (await kept(page)).length).toBe(2);
  const photos = await kept(page);
  expect(photos.find(({ width }) => width === 2048)).toMatchObject({ height: 1024, type: "image/jpeg" });
  expect(photos.find(({ width }) => width === 400)).toMatchObject({ height: 300, type: "image/png" });
});

test("what is no picture is refused with a sentence, and nothing of it is kept", engines, async ({ page }) => {
  const drawing = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>');
  await choose(page, { name: "shape.jpg", mimeType: "image/jpeg", buffer: drawing });
  await expect(catalogue(page).getByRole("alert")).toContainText("This picture can't be read. Try a JPEG, PNG, or WebP.");
  await expect(page.getByRole("button", { name: "Choose another" })).toBeVisible();

  // One that begins as a JPEG and is none, among one that is.
  const broken = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 7)]);
  await choose(page, jpeg("broken.jpg", broken), jpeg("fine.jpg", await drawn(page, 300, 200)), jpeg("again.jpg", broken));
  // Several were chosen, so the one that could be read waits with the others' sentence.
  await expect(tiles(page)).toHaveCount(1);
  await expect(catalogue(page).getByRole("alert")).toContainText("2 of 3 pictures can't be read.");
  await expect(items(page)).toHaveCount(0);
  expect(await kept(page)).toHaveLength(1);
});

test("several wait in the catalogue, and a press or a key puts one on the page", engines, async ({ page }) => {
  await choose(page, jpeg("one.jpg", await drawn(page, 300, 200)), jpeg("two.jpg", await drawn(page, 200, 300)));
  await expect(tiles(page)).toHaveCount(2);
  await expect(items(page)).toHaveCount(0);
  await expect(tiles(page).first()).toHaveAccessibleDescription("Not on a page yet");
  await tiles(page).first().focus();
  await page.keyboard.press("Enter");
  await expect(items(page)).toHaveCount(1);
  await showCatalogue(page);
  await expect(page.locator(".photo-tile:not([aria-describedby])[data-photo-tile]")).toHaveCount(1);
});

/** A drop or a paste of the file, as the browser hands one over. */
const hand = (page: Page, how: "drop" | "paste", buffer: Buffer) =>
  page.evaluate(
    ([how, base64]) => {
      const bytes = Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0));
      const data = new DataTransfer();
      data.items.add(new File([bytes], "given.jpg", { type: "image/jpeg" }));
      const sheet = document.querySelector<HTMLElement>("[data-page]")!;
      if (how === "paste") return void document.body.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
      const box = sheet.getBoundingClientRect();
      const at = { clientX: box.x + box.width * 0.5, clientY: box.y + box.height * 0.3, bubbles: true, cancelable: true, dataTransfer: data };
      sheet.dispatchEvent(new DragEvent("dragover", at));
      sheet.dispatchEvent(new DragEvent("drop", at));
    },
    [how, buffer.toString("base64")] as const,
  );

test("a file dropped on a page lies where it was let go, and a pasted one in the middle", async ({ page }) => {
  const file = await drawn(page, 300, 200);
  await hand(page, "drop", file);
  await expect(items(page)).toHaveCount(1);
  await hand(page, "paste", file);
  await expect(items(page)).toHaveCount(2);
  const sheet = (await openBook(page).locator("[data-page]").first().boundingBox())!;
  const [dropped, pasted] = await Promise.all([0, 1].map((at) => items(page).nth(at).boundingBox()));
  expect(Math.abs(dropped!.y + dropped!.height / 2 - (sheet.y + sheet.height * 0.3))).toBeLessThan(6);
  expect(Math.abs(pasted!.y + pasted!.height / 2 - (sheet.y + sheet.height * 0.5))).toBeLessThan(6);
});

test("a photo outlives a reload, comes back with undo, and is gone once no page uses it", engines, async ({ page }) => {
  await choose(page, jpeg("stays.jpg", await drawn(page, 300, 200)));
  await expect(items(page)).toHaveCount(1);
  await expect(page.locator(".save-status")).toHaveText("Saved");
  await page.reload();
  await open(page);
  await expect(items(page)).toHaveCount(1);
  await expect(openBook(page).locator(".page-print[data-drawn]")).toHaveCount(1, { timeout: 30_000 });

  await items(page).click();
  await page.keyboard.press("Delete");
  await expect(items(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(items(page)).toHaveCount(1);
  await items(page).click();
  await page.keyboard.press("Delete");
  await expect(items(page)).toHaveCount(0);
  await close(page);
  await expect.poll(async () => (await kept(page)).length, { timeout: 30_000 }).toBe(0);
});

/** The photo's width and height as shares of its page's width, whatever size the page has. */
async function shares(page: Page) {
  const item = (await items(page).boundingBox())!;
  const sheet = (await openBook(page).locator("[data-page]").first().boundingBox())!;
  return { width: item.width / sheet.width, height: item.height / sheet.width };
}

test("a photo is cropped on its page, and one undo gives it back", engines, async ({ page }) => {
  await choose(page, jpeg("crop.jpg", await drawn(page, 1200, 900)));
  await expect(items(page)).toHaveCount(1);
  // On a tablet and a phone the catalogue comes from below, over the item bar.
  await page.getByRole("button", { name: "Close photos" }).click();
  await expect(catalogue(page)).toHaveCount(0);
  const crop = page.getByRole("button", { name: "Crop", exact: true });
  await expect(crop).toBeVisible();
  const before = await shares(page);
  await crop.click();
  const stage = page.getByRole("group", { name: /^Crop\. Arrow keys/ });
  await expect(stage).toBeFocused();
  await page.getByRole("button", { name: "Square" }).click();
  await page.keyboard.press("Escape");
  await expect(stage).toHaveCount(0);
  expect((await shares(page)).width).toBeCloseTo(before.width, 2);

  await crop.click();
  await page.getByRole("button", { name: "Square" }).click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(stage).toHaveCount(0);
  const square = await shares(page);
  expect(square.width).toBeCloseTo(square.height, 2);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(async () => (await shares(page)).width).toBeCloseTo(before.width, 2);
});

// DESIGN.md, Crop: the plate stands in the place of the bar, and never over the picture.
test("on a phone the crop's plate takes the bar's place, off the page at every width", engines, async ({ page }, info) => {
  test.skip(info.project.name !== "phone");
  await choose(page, jpeg("crop.jpg", await drawn(page, 900, 1200)));
  await expect(items(page)).toHaveCount(1);
  await page.getByRole("button", { name: "Close photos" }).click();
  await expect(catalogue(page)).toHaveCount(0);
  const write = page.getByRole("button", { name: "Write", exact: true });
  for (const size of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
    await page.setViewportSize(size);
    await page.getByRole("button", { name: "Crop", exact: true }).click();
    const plate = page.getByRole("group", { name: "Crop", exact: true });
    await expect(plate).toBeVisible();
    await expect(write).toBeHidden();
    await expect
      .poll(async () => {
        const [over, sheet] = [(await plate.boundingBox())!, (await openBook(page).locator("[data-page]").first().boundingBox())!];
        return sheet.y + sheet.height <= over.y + 1 && over.y + over.height >= size.height - 9;
      })
      .toBe(true);
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await expect(write).toBeVisible();
  }
});

test("an empty page says nothing of photos until one is there", async ({ page }) => {
  await expect(emptyPage(page)).toBeVisible();
  await showCatalogue(page);
  await expect(catalogue(page)).toContainText("Your photos will be here.");
  await expect(catalogue(page)).toContainText("They stay on this device.");
  // The catalogue's lines begin at its edge, as the headings of the stickers' do.
  await expect
    .poll(() =>
      // Not the picture of the section before, which fades over it for a moment.
      catalogue(page).locator(".side-panel-body:not([data-ghost])").evaluate((body) => {
        const words = document.createRange();
        words.selectNodeContents(body.querySelector(".hint")!);
        return words.getBoundingClientRect().left - body.getBoundingClientRect().left - parseFloat(getComputedStyle(body).paddingLeft);
      }),
    )
    .toBeCloseTo(0, 0);
});

test("each mount is shown on a piece at least 56 px wide, at the bar and in the panel", engines, async ({ page }) => {
  await choose(page, jpeg("mounts.jpg", await drawn(page, 1200, 900)));
  await expect(items(page)).toHaveCount(1);
  await page.getByRole("button", { name: "Close photos" }).click();
  await expect(catalogue(page)).toHaveCount(0);

  const pieces = page.getByRole("group", { name: "Mount" }).getByRole("button");
  const widths = async () => {
    await expect(pieces).toHaveCount(5);
    const boxes = await Promise.all([0, 1, 2, 3, 4].map((at) => pieces.nth(at).boundingBox()));
    // The one lifted by the pointer over it is still in its row.
    return { least: Math.min(...boxes.map((box) => box!.width)), rows: new Set(boxes.map((box) => Math.round(box!.y / 8))).size };
  };
  await page.getByRole("button", { name: /^Mount:/ }).click();
  expect(await widths()).toMatchObject({ rows: 1 });
  expect((await widths()).least).toBeGreaterThanOrEqual(56);
  await page.getByRole("button", { name: /^Mount:/ }).click();
  await page.getByRole("button", { name: "Details" }).press("Enter");
  await expect.poll(async () => (await widths()).least).toBeGreaterThanOrEqual(56);
  // A panel at a side is 256 px wide: three mounts and two under them. From below, on a phone,
  // one row.
  await expect.poll(async () => (await widths()).rows).toBe(page.viewportSize()!.width < 768 ? 1 : 2);
  // The ring of the keyboard is a piece's, never the panel's.
  await expect(page.getByRole("complementary", { name: "Photo" }).locator(":focus")).toHaveAttribute("aria-pressed", "true");
});

test("the catalogue is packed: no gap under a wide picture, and the newest stays first", async ({ page }) => {
  const shapes: [number, number][] = [[400, 300], [900, 200], [200, 400], [400, 300], [900, 200]];
  const files = await Promise.all(shapes.map(async ([width, height], at) => jpeg(`${at}.jpg`, await drawn(page, width, height))));
  await choose(page, ...files);
  await expect(tiles(page)).toHaveCount(5);
  await expect
    .poll(async () => {
      const boxes = await tiles(page).evaluateAll((all) => all.map((tile) => tile.getBoundingClientRect().toJSON() as DOMRect));
      const columns = new Map<number, DOMRect[]>();
      for (const box of boxes) columns.set(Math.round(box.x), [...(columns.get(Math.round(box.x)) ?? []), box]);
      const gaps = [...columns.values()].flatMap((own) => own.slice(1).map((box, at) => Math.round(box.y - own[at].bottom)));
      return { columns: columns.size, gaps: [...new Set(gaps)], inOrder: boxes.every((box, at) => !at || box.y >= boxes[at - 1].y - 1) };
    })
    .toEqual({ columns: 2, gaps: [12], inOrder: true });
});
