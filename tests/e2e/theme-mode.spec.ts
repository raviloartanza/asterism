import { expect, test } from "@playwright/test";

test.use({ colorScheme: "dark" });

test("is light at a first visit, even on a device that prefers dark (FR-29)", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("radio", { name: "Light" })).toBeChecked();
});

test("remembers dark and sets it before the application's scripts run", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("group", { name: "Theme mode" }).getByText("Dark").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  // Without the built scripts only the inline one in <head> can have set the theme.
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator(".folded-paper image.night-only")).toBeVisible();
  await expect(page.locator(".folded-paper image.day-only")).toBeHidden();
});

test("follows the device in system mode", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("group", { name: "Theme mode" }).getByText("System").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("can be changed with the keyboard", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "Light" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("still shows which mode is chosen when the device forces its colours", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/");
  const fill = (name: string) =>
    page
      .locator("label", { hasText: name })
      .evaluate((label) => getComputedStyle(label).backgroundColor);

  await expect(page.getByRole("radio", { name: "Light" })).toBeChecked();
  expect(await fill("Light")).not.toBe(await fill("Dark"));
});
