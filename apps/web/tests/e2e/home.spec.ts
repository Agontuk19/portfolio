import { expect, test } from "@playwright/test";

test("the home page reports status from the database through the API", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1, name: "Portfolio" })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("All systems are available.");
});
