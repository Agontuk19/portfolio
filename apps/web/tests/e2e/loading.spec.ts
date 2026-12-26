import { expect, test } from "@playwright/test";

const SCREEN = ".screen";

test("the opening gives way to the page", async ({ page }) => {
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.locator(SCREEN)).toHaveAttribute("data-state", "opening");
  await expect(page.locator(SCREEN)).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
  // The signature has landed in the menu.
  await expect(page.locator("header [data-signature]")).toBeVisible();
});

test("a key opens the page at once", async ({ page }) => {
  await page.goto("/skills");
  await page.keyboard.press("Shift");
  await expect(page.locator(SCREEN)).toHaveAttribute("data-state", /leaving|gone/, {
    timeout: 1000,
  });
});

test("the page appears even if the scripts never arrive", async ({ page }) => {
  await page.route("**/*.js*", (route) => route.abort());
  await page.goto("/skills");
  await expect(page.locator(SCREEN)).toBeVisible();
  await expect(page.locator(SCREEN)).toBeHidden({ timeout: 8000 });
});

test("without scripts there is no loading screen", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("http://localhost:3100/skills");
  await expect(page.locator(SCREEN)).toBeHidden({ timeout: 500 });
  await context.close();
});

test("a slow page is announced by the loading screen", async ({ page }) => {
  await page.goto("/projects");
  await expect(page.locator(SCREEN)).toBeHidden();
  const card = page.getByRole("main").locator("a[href^='/projects/']").first();
  await page.route("**/projects/*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await card.click();
  await expect(page.locator(SCREEN)).toHaveAttribute("data-state", "waiting");
  await expect(page).toHaveURL(/\/projects\/.+/);
  await expect(page.locator(SCREEN)).toBeHidden();
});
