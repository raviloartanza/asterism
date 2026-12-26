import { expect, test } from "@playwright/test";
import { cover, showControls, withoutGraphics } from "./helpers";

test.use({ colorScheme: "light" });
// The theme mode is the same with or without the 3D book, which would only slow this down.
test.beforeEach(({ page }) => page.addInitScript(withoutGraphics));

test("is dark at a first visit, even on a device that prefers light (FR-29)", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("radio", { name: "Dark", includeHidden: true })).toBeChecked();
});

test("remembers light and sets it before the application's scripts run", async ({ page }) => {
  await page.goto("/");
  await showControls(page);
  await page.getByRole("group", { name: "Theme mode" }).getByText("Light").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  // Without the built scripts only the inline one in <head> can have set the theme.
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(cover(page)).toBeVisible();
});

test("follows the device in system mode", async ({ page }) => {
  await page.goto("/");
  await showControls(page);
  await page.getByRole("group", { name: "Theme mode" }).getByText("System").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("can be changed with the keyboard", async ({ page }) => {
  await page.goto("/");
  await showControls(page);
  await page.getByRole("radio", { name: "Dark" }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("radio", { name: "Light" })).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("still shows which mode is chosen when the device forces its colours", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/");
  await showControls(page);
  const fill = (name: string) =>
    page
      .locator("label", { hasText: name })
      .evaluate((label) => getComputedStyle(label).backgroundColor);

  await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();
  expect(await fill("Dark")).not.toBe(await fill("Light"));
});
