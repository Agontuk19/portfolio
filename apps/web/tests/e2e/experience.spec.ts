import { expect, test } from "@playwright/test";

test("a role shows its events small, and one opens at a time", async ({ page }) => {
  await page.goto("/experience");
  const workshop = page.getByRole("button", { name: "Example Workshop Workshop, Apr 2025" });
  const talk = page.getByRole("button", { name: "Example Talk Seminar" });
  await expect(page.getByRole("heading", { level: 3 })).toHaveText([
    "Example Organizer",
    "Example Helper",
  ]);
  await expect(page.getByText("A made-up workshop")).toHaveCount(0);

  await workshop.click();
  await expect(workshop).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText("12 April 2025, Example Hall")).toBeVisible();

  await talk.click();
  await expect(page.getByText("A made-up talk")).toBeVisible();
  await expect(page.getByText("A made-up workshop")).toHaveCount(0);

  await talk.click();
  await expect(talk).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByText("A made-up talk")).toHaveCount(0);
});

test("choosing a small photo brings it up large", async ({ page }) => {
  await page.goto("/experience");
  await page.getByRole("button", { name: /^Example Workshop/ }).click();
  const second = page.getByRole("button", { name: "Show photo: Example photo two" });
  await expect(page.getByRole("img", { name: "Example photo one" })).toBeVisible();

  await second.click();

  await expect(second).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("img", { name: "Example photo two" })).toBeVisible();
  // The one it replaced is out of the way of screen readers too.
  await expect(page.getByRole("img", { name: "Example photo one" })).toHaveCount(0);
});

for (const width of [360, 768]) {
  test(`nothing runs off the side at ${String(width)} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/experience");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );

    expect(extra).toBe(0);
  });
}

test("the menu leads here, and fits on one line on a tablet", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 800 });
  await page.goto("/");
  const menu = page.getByRole("navigation", { name: "Main" });

  await menu.getByRole("link", { name: "Experience" }).click();

  await expect(page).toHaveURL("/experience");
  await expect(menu.getByRole("link", { name: "Experience" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  const nav = await menu.boundingBox();
  const home = await page
    .getByRole("banner")
    .getByRole("link", { name: "Sam Example" })
    .boundingBox();
  expect(nav && nav.height).toBeLessThan(60);
  expect(nav && home && nav.x - (home.x + home.width)).toBeGreaterThan(16);
  expect(nav && nav.x + nav.width).toBeLessThan(768 - 16);
});
