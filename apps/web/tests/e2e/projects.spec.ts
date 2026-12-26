import { expect, test } from "@playwright/test";

test("projects can be narrowed by area, and the choice survives a reload", async ({ page }) => {
  const titles = page.getByRole("main").getByRole("heading", { level: 2 });
  const areas = page.getByRole("navigation", { name: "Filter by area" });
  await page.goto("/projects");
  await expect(titles).toHaveCount(2);

  await areas.getByRole("link", { name: "Example area/One" }).click();

  await expect(page).toHaveURL("/projects?area=example-area-one");
  await expect(titles).toHaveText(["Example chat assistant"]);
  await expect(areas.getByRole("link", { name: "Example area/One" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await page.reload();
  await expect(titles).toHaveText(["Example chat assistant"]);
  await areas.getByRole("link", { name: "All" }).click();
  await expect(titles).toHaveCount(2);
  await page.goBack();
  await expect(titles).toHaveCount(1);
});

test("an area that does not exist says so", async ({ page }) => {
  await page.goto("/projects?area=never-existed");

  await expect(page.getByRole("status")).toContainText("No projects in this area yet.");
});

test("every project card is the same size", async ({ page, isMobile }) => {
  test.skip(isMobile, "Cards are stacked on a phone, each as tall as its text");
  await page.goto("/projects");
  const cards = page.getByRole("main").getByRole("article");
  await expect(cards).toHaveCount(2);

  const heights = await cards.evaluateAll((all) => all.map((card) => card.clientHeight));
  expect(new Set(heights).size).toBe(1);
});

test("a skill leads to the projects that use it", async ({ page }) => {
  await page.goto("/projects/example-image-labelling");
  await page.getByRole("list", { name: "Skills" }).getByRole("link", { name: "Docker" }).click();

  await expect(page).toHaveURL("/projects?skill=docker");
  await expect(page.getByText("Projects that use Docker.")).toBeVisible();
  await expect(page.getByRole("main").getByRole("heading", { level: 2 })).toHaveText([
    "Example image labelling",
  ]);
});

test("a filter that matches nothing says so", async ({ page }) => {
  await page.goto("/projects?skill=typescript");

  await expect(page.getByRole("status")).toContainText("No projects use TypeScript yet.");
});

test("a draft looks exactly like a page that never existed", async ({ page }) => {
  const draft = await page.goto("/projects/example-draft");
  expect(draft?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { level: 1, name: "This page doesn’t exist" }),
  ).toBeVisible();

  const missing = await page.goto("/projects/never-existed");
  expect(missing?.status()).toBe(404);
});

test("a project without a case study still shows its summary and skills", async ({ page }) => {
  await page.goto("/projects/example-image-labelling");

  await expect(page.getByText("A synthetic computer vision project")).toBeVisible();
  await expect(page.getByRole("list", { name: "Skills" }).getByRole("link")).toHaveText([
    "Python",
    "Scikit-learn",
    "Docker",
  ]);
});

test("images come through the website with a long cache", async ({ request }) => {
  const home = await request.get("/");
  const source = /src="(\/media\/[0-9a-f-]{36})"/.exec(await home.text())?.[1];
  expect(source).toBeDefined();

  const image = await request.get(source ?? "");

  expect(image.status()).toBe(200);
  expect(image.headers()["content-type"]).toBe("image/webp");
  expect(image.headers()["cache-control"]).toContain("immutable");
});

test("the resume opens as a PDF from the website, under its own name", async ({ request }) => {
  const home = await request.get("/");
  const address = /href="(\/media\/[0-9a-f-]{36})"[^>]*target="_blank"/.exec(
    await home.text(),
  )?.[1];
  expect(address).toBeDefined();

  const resume = await request.get(address ?? "");

  expect(resume.status()).toBe(200);
  expect(resume.headers()["content-type"]).toBe("application/pdf");
  expect(resume.headers()["content-disposition"]).toBe('inline; filename="Sam_Example_Resume.pdf"');
  expect(resume.headers()["x-content-type-options"]).toBe("nosniff");
});
