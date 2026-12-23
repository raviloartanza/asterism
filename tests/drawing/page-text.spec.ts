// The folder that also runs in Firefox and WebKit. Page drawing tests join it when
// there are pages to draw.
import { expect, test } from "@playwright/test";

test("the page's text is there in this browser", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Foldlore");
  await expect(page.getByText("Scroll to unfold.")).toBeVisible();
});
