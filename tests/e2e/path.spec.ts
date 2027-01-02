// The way from the closed book to the open one and back (PRD FR-04, FR-08), with nothing
// drawn in 3D: book.spec.ts draws it.
import { expect, test } from "@playwright/test";
import {
  close,
  closeButton,
  coverTitle,
  joinStars,
  open,
  openBook,
  openButton,
  openPiece,
  showTitle,
  titleField,
  withoutGraphics,
  write,
  writeTitle,
} from "./helpers";

test.beforeEach(({ page }) => page.addInitScript(withoutGraphics));

test("opens to the pages, and closes by its button with the keyboard back on the book", async ({ page }) => {
  await page.goto("/");
  await open(page);
  await expect(page.getByRole("button", { name: "Open the book" })).toHaveCount(1);
  // Behind the open book nothing is within reach.
  await expect(page.locator("main")).toHaveAttribute("inert", "");
  await expect(closeButton(page)).toBeVisible();
  await close(page);
  await expect(openButton(page)).toBeFocused();
});

test("is opened and closed from the keyboard", async ({ page }) => {
  await page.goto("/");
  await joinStars(page);
  await openButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(openBook(page)).toHaveAttribute("data-live", "true");
  await expect(openBook(page)).toBeFocused();
  await closeButton(page).press("Enter");
  await expect(openBook(page)).toHaveCount(0);
  await expect(openButton(page)).toBeFocused();
});

// Its fade never starts then, so none ends: nothing may wait to be told that one did.
test("is closed all the same when asked before it has been painted", async ({ page }) => {
  await page.goto("/");
  await joinStars(page);
  await page.evaluate(() => {
    new MutationObserver((_, watch) => {
      if (!document.querySelector("[data-live=true]")) return;
      watch.disconnect();
      history.back();
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-live"] });
  });
  await openButton(page).click();
  await expect(openBook(page)).toHaveCount(0);
  await expect(openButton(page)).toBeFocused();
});

test("is closed by the browser's Back button, which then leads away", async ({ page }) => {
  await page.goto("about:blank");
  await page.goto("/");
  await open(page);
  await write(page, "Kept on the way back");
  await page.goBack();
  await expect(openBook(page)).toHaveCount(0);
  await open(page);
  await expect(page.getByRole("group", { name: "Kept on the way back" })).toBeVisible();
  await close(page);
  await page.goBack();
  await expect(page).toHaveURL("about:blank");
});

test("takes its title above the open book, and bears it on the closed one", async ({ page }) => {
  await page.goto("/");
  await open(page);
  await showTitle(page);
  await expect(titleField(page)).toHaveAttribute("placeholder", "Give it a title");
  await titleField(page).fill("Summer by the sea");
  await titleField(page).press("Enter");
  await close(page);
  await expect(coverTitle(page)).toHaveText("Summer by the sea");
  await expect(openButton(page)).toHaveAccessibleDescription("Summer by the sea");
  await expect(openPiece(page)).toHaveAccessibleDescription("Summer by the sea");
  // The title is typed above the open book only.
  await expect(titleField(page)).toHaveCount(0);

  await open(page);
  await expect(titleField(page)).toHaveValue("Summer by the sea");
  await titleField(page).fill("Winter");
  await titleField(page).press("Enter");
  await close(page);
  await expect(coverTitle(page)).toHaveText("Winter");

  await page.reload();
  await expect(coverTitle(page)).toHaveText("Winter");
});

test("a title as long as it may be stays inside the cover", async ({ page }) => {
  await page.goto("/");
  await writeTitle(page, "The long summer we walked the whole of the northern coast");
  const cover = (await openButton(page).boundingBox())!;
  const lines = page.locator(".closed-book-title [data-line]");
  await expect.poll(() => lines.count()).toBeGreaterThan(1);
  for (const line of await lines.all()) {
    const at = (await line.boundingBox())!;
    expect(at.x).toBeGreaterThan(cover.x);
    expect(at.x + at.width).toBeLessThan(cover.x + cover.width);
    expect(at.y + at.height).toBeLessThan(cover.y + cover.height);
  }
});
