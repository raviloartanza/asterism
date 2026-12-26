// The sky behind the closed book (PRD FR-29, FR-41, FR-47; DESIGN.md, Theme and Art Direction):
// what only a real browser can say of it.
import { expect, test, type Page } from "@playwright/test";
import { close, cover, open, openBook, titleField, withoutGraphics, write } from "./helpers";

// The open book is drawn flat, which is quicker: the sky is the same either way.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(withoutGraphics);
});

/** A book that has had so many filled pages: made by the application, and then told so. */
async function filled(page: Page, count: number) {
  await page.goto("/");
  await open(page);
  await close(page);
  // Its write is over once the closed book can be read back with its figure.
  await expect(titleField(page)).toBeVisible();
  await page.evaluate(async (count) => {
    const database = await new Promise<IDBDatabase>((done) => {
      const asked = indexedDB.open("asterism");
      asked.onsuccess = () => done(asked.result);
    });
    await new Promise<void>((done) => {
      const change = database.transaction("books", "readwrite");
      const books = change.objectStore("books");
      const all = books.getAll();
      all.onsuccess = () => books.put({ ...all.result[0], mostFilledPages: count });
      change.oncomplete = () => done();
    });
    database.close();
    localStorage.setItem("asterism.stars", String(count));
  }, count);
  await page.reload();
}

/** The gold stars: how many, how many lie under something, and how many are out of the sky. */
const layout = (page: Page) =>
  page.evaluate(() => {
    const boxes = (selector: string) =>
      [...document.querySelectorAll(selector)]
        .map((element) => element.getBoundingClientRect())
        .filter((box) => box.width && box.height);
    const stars = boxes(".page-star use.gold-star");
    const kept = boxes(".closed-book-cover, main [data-keep-clear]");
    const sky = document.querySelector(".sky")!.getBoundingClientRect();
    return {
      stars: stars.length,
      under: stars.filter((star) =>
        kept.some(
          (box) => star.left < box.right && star.right > box.left && star.top < box.bottom && star.bottom > box.top,
        ),
      ).length,
      out: stars.filter(
        (star) => star.left < sky.left || star.right > sky.right || star.top < sky.top || star.bottom > sky.bottom,
      ).length,
    };
  });

const depth = (page: Page) => page.locator('.sky-depth[data-depth="22"]');

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("has the chart, in its three depths, in the page as it is served", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".sky-depth:not(.sky-pages)")).toHaveCount(3);
    expect(await page.locator(".sky-chart path").count()).toBeGreaterThan(20);
    await expect(page.locator(".page-star")).toHaveCount(0);
  });
});

test("is headed by the name in its upper left corner, clear of the book, on a low window too", async ({ page }) => {
  await page.goto("/");
  const clear = async () => {
    const name = (await page.getByRole("heading", { level: 1, name: "Asterism" }).boundingBox())!;
    const book = (await cover(page).boundingBox())!;
    expect(name.x).toBeLessThan(40);
    expect(name.y).toBeLessThan(40);
    expect(name.x + name.width <= book.x || name.y + name.height <= book.y).toBe(true);
  };
  await clear();
  await page.setViewportSize({ width: 844, height: 390 });
  await clear();
});

test("has a gold star for each of 60 pages, none under the book, a text, or a control (FR-41)", async ({ page }) => {
  await filled(page, 60);
  await expect(page.getByText("60 filled pages.")).toBeAttached();
  await expect.poll(() => layout(page)).toEqual({ stars: 60, under: 0, out: 0 });
});

test("keeps the stars clear with text at twice the size on the narrowest phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await filled(page, 60);
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  // The stars are laid again as the window changes.
  await page.setViewportSize({ width: 320, height: 569 });
  await expect.poll(() => layout(page)).toEqual({ stars: 60, under: 0, out: 0 });
});

test("has the stars of the last visit before the application's scripts run", async ({ page }) => {
  await filled(page, 14);
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await page.reload();
  await expect(page.locator(".page-star")).toHaveCount(14);
  await expect.poll(() => layout(page)).toEqual({ stars: 14, under: 0, out: 0 });
});

test("lights a star for each page gained, one after another, as the book is closed", async ({ page }, info) => {
  await page.goto("/");
  await open(page);
  // Each is let go after it is written: what stays chosen has its own controls in place of these.
  await write(page, "Sea air", 1);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Next page" }).click();
  // A window held upright shows one page, a laptop two.
  await write(page, "Salt", info.project.name === "laptop" ? 3 : 2);
  await page.keyboard.press("Escape");
  // So slow that the first is still lighting and the second still waiting when looked at.
  await page.addStyleTag({ content: ":root { --duration-page-star: 60s; --stagger-page-star: 60s }" });
  await close(page);
  await expect(page.locator(".page-star[data-new]")).toHaveCount(2);
  const waiting = page.locator(".page-star").nth(1);
  // Not gold yet, a pale star like the others, and no ring before its turn.
  await expect(waiting.locator(".page-star-body")).toHaveCSS("opacity", "0");
  await expect(waiting.locator(".page-star-pale")).toHaveCSS("opacity", "1");
  await expect(waiting.locator(".page-star-ring")).toHaveCSS("opacity", "0");
  await expect(page.getByText("2 filled pages.")).toBeAttached();
});

test("is not drawn behind the open book, and is again when it is closed", async ({ page }) => {
  await page.goto("/");
  await open(page);
  await expect(page.locator(".sky")).toHaveCSS("visibility", "hidden");
  await close(page);
  await expect(openBook(page)).toHaveCount(0);
  await expect(page.locator(".sky")).toHaveCSS("visibility", "visible");
});

test("cuts no engraving at the window's edge, and lays none under the words", async ({ page }, info) => {
  test.skip(info.project.name !== "laptop", "the sizes are set here");
  await page.goto("/");
  const sizes = [[1440, 900], [1920, 1080], [1366, 768], [1280, 1024], [1024, 768], [390, 664], [360, 740], [390, 844], [430, 932]];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    const at = await page.evaluate(() => {
      const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const pen = box(".sky-chart .ph");
      // In sight at all: then whole, clear of the plate's frame.
      const cut = [".sky-chart .fish", ".sky-chart .lantern"].filter((selector) => {
        const b = box(selector);
        return b.width > 0 && b.left < innerWidth && (b.right > innerWidth - 8 || b.bottom > innerHeight - 8);
      });
      // A pen laid aslant: its middle says where it lies.
      return { cut, penUnder: pen.width > 0 && pen.top + pen.height / 2 < box(".joining").bottom };
    });
    expect(at, `${width}x${height}`).toEqual({ cut: [], penUnder: false });
  }
});

test("passes from night to day, and a press during it still counts", async ({ page }, info) => {
  test.skip(info.project.name !== "laptop", "the control stands in sight, and the change is at its longest");
  await page.goto("/");
  const middle = async (name: string) => {
    const box = (await page.getByRole("group", { name: "Theme mode" }).getByText(name).boundingBox())!;
    return [box.x + box.width / 2, box.y + box.height / 2] as const;
  };
  const [light, dark] = [await middle("Light"), await middle("Dark")];
  await page.mouse.click(...light);
  await expect(page.locator("html")).toHaveAttribute("data-turning", "reveal");
  // Where the pointer is: nothing waits for the change to end.
  await page.mouse.click(...dark);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();
  await expect(page.locator("html")).not.toHaveAttribute("data-turning");
});

test("shifts against the pointer, 22 px for its nearest depth, and follows no finger", async ({ page }, info) => {
  await page.goto("/");
  if (info.project.name === "laptop") {
    await expect(async () => {
      // Moved again where the application was not yet there to hear it.
      await page.mouse.move(700, 400);
      await page.mouse.move(1439, 899);
      await expect(depth(page)).toHaveAttribute("style", /translate3d\(-11px, -11px, 0px\)/, { timeout: 1000 });
    }).toPass();
    await expect(depth(page)).toHaveCSS("animation-name", "none");
  } else {
    // One slow shift as the book arrives, from the styles alone.
    await expect(depth(page)).toHaveCSS("animation-name", "sky-settle");
    await expect(depth(page)).not.toHaveAttribute("style", /translate/);
  }
});

test("holds still where less motion is asked for", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Draw one for me" })).toBeVisible();
  await page.mouse.move(10, 10);
  await page.mouse.move(300, 300);
  await expect(depth(page)).toHaveCSS("animation-name", "none");
  await expect(depth(page)).not.toHaveAttribute("style", /translate/);
});

test("gives its ground to the system's colours where they are forced", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/");
  await expect(depth(page)).toBeHidden();
  await expect(page.locator(".sky-frame")).toBeHidden();
  await expect(page.getByRole("heading", { level: 1, name: "Asterism" })).toBeVisible();
});
