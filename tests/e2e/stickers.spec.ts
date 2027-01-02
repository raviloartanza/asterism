// A photo cut into a sticker as a visitor does it (PRD FR-32, FR-30; DESIGN.md, Cutting out):
// the line, the piece, one undo, what is kept over a reload, and "My stickers". Real files and a
// real database, in flat pages.
import { expect, test, type Page } from "@playwright/test";
import { open, openBook, withoutGraphics } from "./helpers";

test.describe.configure({ timeout: 120_000 });
test.use({ contextOptions: { reducedMotion: "reduce" } });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(withoutGraphics);
  await page.goto("/");
  await open(page);
});

const items = (page: Page) => openBook(page).locator("[data-item]");
const pageCount = (page: Page) => page.getByRole("status", { name: /^Page \d/ }).first();

/** A JPEG made in the page: a red round on blue. */
const picture = async (page: Page) =>
  Buffer.from(
    await page.evaluate(() => {
      const canvas = Object.assign(document.createElement("canvas"), { width: 600, height: 450 });
      const context = canvas.getContext("2d")!;
      context.fillStyle = "rgb(40 60 200)";
      context.fillRect(0, 0, 600, 450);
      context.fillStyle = "rgb(200 40 40)";
      context.arc(300, 225, 140, 0, Math.PI * 2);
      context.fill();
      return canvas.toDataURL("image/jpeg").split(",")[1];
    }),
    "base64",
  );

async function putPhoto(page: Page) {
  await page.getByRole("button", { name: "Photos", exact: true }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose photos" }).click();
  await (await chooser).setFiles({ name: "round.jpg", mimeType: "image/jpeg", buffer: await picture(page) });
  await expect(items(page)).toHaveCount(1);
  const close = page.getByRole("button", { name: "Close photos" });
  if (await close.isVisible()) await close.click();
}

/** Draws on the cutting table a box about the middle of the photo, and shuts it at its start. */
async function cutRound(page: Page) {
  await items(page).first().click();
  await page.getByRole("button", { name: "Cut out", exact: true }).first().click();
  const table = page.locator(".cutting-table");
  await expect(table.locator("canvas").first()).toBeVisible();
  const [box, plate] = await Promise.all([table.boundingBox(), page.locator(".cutting-plate").boundingBox()]);
  const [x, y, half] = [box!.x + box!.width / 2, box!.y + (plate!.y - box!.y) / 2, 80];
  // The picture is there to be drawn on once the plate has said what to do and it is painted.
  await expect
    .poll(() => page.locator(".cutting-table canvas").first().evaluate((canvas: HTMLCanvasElement) => canvas.getContext("2d")!.getImageData(canvas.width / 2, canvas.height / 3, 1, 1).data[3]))
    .toBe(255);
  await page.mouse.move(x - half, y - half);
  await page.mouse.down();
  for (const [u, v] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) await page.mouse.move(x + u * half, y + v * half, { steps: 24 });
  await page.mouse.up();
  await expect(page.getByRole("status").filter({ hasText: "This is your sticker." })).toBeVisible();
}

type Kept = { cutouts: number; kinds: string[]; photos: number };

const kept = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<Kept>((resolve, reject) => {
        const asked = indexedDB.open("asterism");
        asked.onerror = () => reject(asked.error);
        asked.onsuccess = () => {
          const transaction = asked.result.transaction(["cutouts", "pages", "photos"]);
          const all = (store: string) => transaction.objectStore(store).getAll();
          const [cutouts, pages, photos] = [all("cutouts"), all("pages"), all("photos")];
          transaction.oncomplete = () => {
            asked.result.close();
            const kinds = (pages.result as { items: { kind: string }[] }[]).flatMap((one) => one.items.map((item) => item.kind));
            resolve({ cutouts: cutouts.result.length, kinds, photos: photos.result.length });
          };
        };
      }),
  );

test("a photo is cut into a sticker, which one undo gives back and a reload keeps", async ({ page }) => {
  await putPhoto(page);
  const number = await pageCount(page).textContent();
  await cutRound(page);
  // The keys are the table's while it is there: no page turns behind it.
  await page.keyboard.press("ArrowRight");
  await expect(pageCount(page)).toHaveText(number!);
  await page.getByRole("button", { name: "Use it" }).click();
  await expect(page.locator(".cutting")).toHaveCount(0);
  await expect(items(page)).toHaveAttribute("aria-label", "Cut-out 1");
  await expect.poll(() => kept(page)).toEqual({ cutouts: 1, kinds: ["sticker"], photos: 1 });

  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => kept(page)).toEqual({ cutouts: 0, kinds: ["photo"], photos: 1 });
  await page.getByRole("button", { name: "Redo" }).click();
  await expect.poll(() => kept(page)).toEqual({ cutouts: 1, kinds: ["sticker"], photos: 1 });

  await page.reload();
  await open(page);
  await expect(items(page)).toHaveAttribute("aria-label", "Cut-out 1");
});

test("My stickers puts one on a page again, and renames and takes it out without touching a page", async ({ page }) => {
  await putPhoto(page);
  await cutRound(page);
  await page.getByRole("button", { name: "Use it" }).click();
  await expect(items(page)).toHaveAttribute("aria-label", "Cut-out 1");

  await page.getByRole("button", { name: "Stickers", exact: true }).click();
  await page.getByRole("button", { name: "Put Cut-out 1 on the page" }).click();
  await expect(items(page)).toHaveCount(2);
  // The catalogue stays for the next one.
  await expect(page.getByRole("complementary", { name: "Stickers" })).toBeVisible();

  // The group's name and the line under it begin at one edge.
  const panel = page.getByRole("complementary", { name: "Stickers" });
  const begins = (locator: ReturnType<typeof panel.locator>) =>
    locator.evaluate((element) => {
      const words = document.createRange();
      words.selectNodeContents(element);
      return words.getBoundingClientRect().left;
    });
  await expect
    .poll(async () => (await begins(panel.locator(".hint"))) - (await begins(panel.getByRole("heading", { name: "My stickers" }))))
    .toBeCloseTo(0, 0);

  await page.getByRole("button", { name: "Rename or take out Cut-out 1" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Red round");
  await page.getByRole("button", { name: "Take out of My stickers" }).click();
  await expect(page.getByText("Cut one out of a photo: choose the photo, then Cut out.")).toBeVisible();
  await expect(items(page)).toHaveCount(2);
  // On the pages still, so its photo is kept.
  await expect.poll(() => kept(page)).toMatchObject({ kinds: ["sticker", "sticker"], photos: 1 });
});
