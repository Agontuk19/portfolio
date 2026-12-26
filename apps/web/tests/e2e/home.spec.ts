import { expect, test } from "@playwright/test";

test("the home page shows the profile, featured work and skills from the API", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1, name: "Sam Example" })).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Placeholder portrait made of two shapes" }),
  ).toBeVisible();
  const about = page.getByRole("region", { name: "About" });
  await expect(about.getByText("Sam Example is a made-up person", { exact: false })).toBeVisible();
  await expect(about.getByRole("heading", { level: 3 })).toHaveText([
    "A first facet",
    "A second facet",
  ]);
  await expect(about.getByRole("blockquote")).toHaveText(
    "A closing line in a quote becomes the section's signature statement.",
  );
  if (!isMobile) {
    // On a phone the links sit in the menu, which the menu test opens.
    await expect(
      page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "About" }),
    ).toHaveAttribute("href", "/#about");
  }
  const work = page.getByRole("region", { name: "Projects" });
  await expect(work.getByRole("heading", { level: 3 })).toHaveText([
    "Example chat assistant",
    "Example image labelling",
  ]);
  await expect(
    page.getByText("Example role one, Example role two, Example role three"),
  ).toBeAttached();
  const resume = page.getByRole("link", { name: "View Resume (opens in a new tab)" });
  await expect(resume).toHaveAttribute("href", /^\/media\/[0-9a-f-]{36}$/);
  await expect(resume).toHaveAttribute("rel", "noopener noreferrer");
  await expect(page.getByRole("heading", { level: 2, name: "Tech Arsenal" })).toBeVisible();
  await expect(page.getByRole("status")).toHaveCount(0);
  // Not configured in tests, so the section is left out rather than shown empty.
  await expect(page.getByRole("heading", { name: "On GitHub" })).toHaveCount(0);
});

test("a featured project leads to its case study", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("link", { name: "Example chat assistant", exact: true }).click();

  await expect(page).toHaveURL("/projects/example-chat-assistant");
  await expect(
    page.getByRole("heading", { level: 1, name: "Example chat assistant" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "What it does" })).toBeVisible();
  await expect(page.getByRole("table")).toBeVisible();
  await expect(page.getByText("alert(")).toHaveCount(0);
});

test("pages are protected by a nonce-based policy and load without violations", async ({
  page,
}) => {
  const violations: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") violations.push(message.text());
  });

  const response = await page.goto("/");

  const policy = response?.headers()["content-security-policy"] ?? "";
  expect(policy).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic';/);
  expect(policy).not.toContain("unsafe-eval");
  expect(response?.headers()["x-content-type-options"]).toBe("nosniff");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(violations).toEqual([]);
});

test("a prefetched page is protected too, and images cannot be resized by strangers", async ({
  request,
}) => {
  for (const header of ["purpose", "next-router-prefetch"]) {
    const response = await request.get("/", { headers: { [header]: "prefetch" } });
    expect(response.headers()["content-security-policy"]).toContain("'strict-dynamic'");
  }
  const resized = await request.get("/_next/image?url=%2Fopengraph-image&w=640&q=75");
  expect(resized.status()).toBe(404);
});

test("the keyboard reaches the skip link first, then the main content", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "Phones have no keyboard to tab with.");
  await page.goto("/");

  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page.locator("main")).toBeFocused();
});

test("the menu opens on a phone", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Wide screens show the links directly.");
  await page.goto("/");

  await page.getByText("Menu", { exact: true }).click();
  await page.getByRole("link", { name: "Contact" }).click();

  await expect(
    page.getByRole("heading", { level: 2, name: "Let’s collaborate!" }),
  ).toBeInViewport();
});

test("the header floats once the page scrolls, and in-page links land below it", async ({
  page,
}) => {
  await page.goto("/");
  const header = page.locator("header");
  await expect(header).not.toHaveAttribute("data-scrolled");

  await page.getByRole("link", { name: "Explore My Work" }).click();

  await expect(header).toHaveAttribute("data-scrolled", "true");
  const work = page.getByRole("heading", { level: 2, name: "Projects" });
  await expect(work).toBeInViewport();
  const headerBox = await header.boundingBox();
  const workBox = await work.boundingBox();
  expect(workBox?.y ?? 0).toBeGreaterThan((headerBox?.y ?? 0) + (headerBox?.height ?? 0));
});

test("with reduced motion, the roles hold still as one line", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("http://localhost:3100/");

  await expect(
    page.getByText("Example role one / Example role two / Example role three"),
  ).toBeVisible();
  await context.close();
});

test("nothing makes the page scroll sideways", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 2, name: "Projects" })).toBeAttached();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test("a project picture answers the mouse", async ({ page, isMobile }) => {
  test.skip(isMobile, "There is no mouse on a phone");
  await page.goto("/");
  const project = page.getByRole("region", { name: "Projects" }).getByRole("article").first();
  const badge = project.getByText("Open project");
  await expect(badge).toHaveCSS("opacity", "0");

  // Moves again until the page is ready to follow the mouse.
  await expect(async () => {
    await page.mouse.move(0, 0);
    await badge.hover({ force: true });
    await expect(badge).toHaveCSS("opacity", "1", { timeout: 1000 });
  }).toPass();

  // A click at the badge, where the pointer already is, opens the project.
  await page.mouse.down();
  await page.mouse.up();
  await expect(page).toHaveURL(/\/projects\/.+/);
});

test("research shows its title and status, and the menu leads to it", async ({
  page,
  isMobile,
}) => {
  await page.goto("/projects");
  if (isMobile) await page.locator("summary").filter({ hasText: "Menu" }).click();
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Research" })
    .click();

  await expect(page).toHaveURL("/#research");
  const section = page.getByRole("region", { name: "Research Works" });
  await expect(section.getByRole("heading", { level: 3 })).toHaveText(
    "ExampleNet: A Made-Up Study of Nothing in Particular",
  );
  await expect(section.getByText("Ongoing")).toBeVisible();
});

test("experience shows each kind that has roles, current ones first", async ({ page }) => {
  await page.goto("/");
  const experience = page.getByRole("region", { name: "Experience" });

  // The seed has no paid role, so that kind is not mentioned.
  await expect(experience.getByRole("heading", { level: 3 })).toHaveText(["Volunteering"]);
  await expect(experience.getByRole("heading", { level: 4 })).toHaveText([
    "Example Organizer",
    "Example Helper",
  ]);
  await expect(experience.getByText("Since Mar 2025")).toBeVisible();
  await expect(experience.getByText("Jan 2024 to Dec 2024")).toBeVisible();

  await experience.getByRole("link", { name: "View full experience" }).click();
  await expect(page).toHaveURL("/experience");
});

test("the experience text stays on the screen of a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  const role = page.getByRole("heading", { level: 4, name: "Example Organizer" }).locator("..");

  const box = await role.boundingBox();

  expect(box && box.x + box.width).toBeLessThanOrEqual(360);
});

test("the arsenal names every skill group and leads to the skills page", async ({ page }) => {
  await page.goto("/");
  const arsenal = page.getByRole("region", { name: "Tech Arsenal" });
  await expect(arsenal.getByRole("heading", { level: 3 })).toHaveText([
    "Languages",
    "Machine learning",
    "Tools",
  ]);
  await expect(
    arsenal.getByRole("list", { name: "Languages skills" }).getByRole("listitem"),
  ).toHaveText(["Python", "TypeScript"]);

  await arsenal.getByRole("link", { name: "See where I use them" }).click();

  await expect(page).toHaveURL("/skills");
  await expect(page.getByRole("heading", { level: 1, name: "Skills" })).toBeVisible();
});

test("the projects section leads to every project", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "View all projects" }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(page.getByRole("heading", { level: 1, name: "Projects" })).toBeVisible();
});

for (const [section, title] of [
  ["about", "About"],
  ["work", "Projects"],
  ["research", "Research Works"],
] as const) {
  test(`a link to ${title} lands with its heading just below the header`, async ({ page }) => {
    await page.goto(`/#${section}`);
    const heading = page.getByRole("heading", { level: 2, name: title });

    await expect(async () => {
      const headerBox = await page.locator("header").boundingBox();
      const headingBox = await heading.boundingBox();
      const gap = (headingBox?.y ?? 0) - (headerBox?.y ?? 0) - (headerBox?.height ?? 0);
      expect(gap).toBeGreaterThan(16);
      expect(gap).toBeLessThan(64);
    }).toPass({ timeout: 5000 });
  });
}

test("every profile is in the home page's footer, and only the main ones elsewhere", async ({
  page,
}) => {
  const footer = page.getByRole("contentinfo");
  await page.goto("/");
  await expect(footer.getByRole("heading", { level: 3 })).toHaveText([
    "Professional",
    "Problem solving",
    "Elsewhere",
  ]);
  await expect(footer.getByRole("link", { name: "Codeforces" })).toHaveAttribute(
    "href",
    "https://codeforces.com/profile/example",
  );

  // Moving on without a page load swaps the footer too.
  await page.getByRole("link", { name: "View full experience" }).click();
  await expect(page).toHaveURL("/experience");
  await expect(footer.getByRole("link", { name: "Codeforces" })).toHaveCount(0);
  await expect(footer.getByRole("listitem")).toHaveText(["GitHub", "LinkedIn", "Email"]);
});

test("Contact leads to the home page's contact section from any page", async ({
  page,
  isMobile,
}) => {
  await page.goto("/skills");
  const menu = page.getByRole("banner").getByRole("group");
  if (isMobile) await page.getByText("Menu", { exact: true }).click();

  await page.getByRole("banner").getByRole("link", { name: "Contact" }).click();

  await expect(page).toHaveURL("/#collaborate");
  await expect(
    page.getByRole("heading", { level: 2, name: "Let’s collaborate!" }),
  ).toBeInViewport();
  await expect(
    page.getByRole("contentinfo").getByRole("link", { name: "Codeforces" }),
  ).toBeInViewport();
  // The phone menu gets out of the way.
  if (isMobile) await expect(menu).not.toHaveAttribute("open");
});

test("the signature returns to the top of the home page", async ({ page }) => {
  await page.goto("/#collaborate");
  await expect(page.locator("header")).toHaveAttribute("data-scrolled", "true");

  await page.getByRole("banner").locator('a[href="/"]').click();

  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page).toHaveURL("/");

  // Again without a section in the address, where nothing would navigate.
  await page.evaluate(() => {
    window.scrollTo({ top: 1500, behavior: "instant" });
  });
  await page.getByRole("banner").locator('a[href="/"]').click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test("the signature opens the home page at its top from any page", async ({ page }) => {
  for (const address of ["/experience", "/projects", "/skills"]) {
    await page.goto(address);
    await page.getByRole("banner").locator('a[href="/"]').click();
    await expect(page).toHaveURL("/");
    await expect(page.locator("#hero-name")).toBeVisible();
    // Long enough for a stray smooth scroll to show itself.
    await page.waitForTimeout(800);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  }
});

test("the phone menu closes with Escape or a tap outside, which presses nothing else", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "Wide screens show the links directly.");
  await page.goto("/skills");
  const menu = page.locator("details[data-phone-menu]");

  await page.getByText("Menu", { exact: true }).click();
  await expect(page.getByText("Close", { exact: true })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Skills" })).toHaveAttribute("aria-current", "page");
  await page.keyboard.press("Escape");
  await expect(menu).not.toHaveAttribute("open");
  await expect(menu.locator("summary")).toBeFocused();

  await page.getByText("Menu", { exact: true }).click();
  await page.getByRole("banner").getByRole("link", { name: "Sam Example" }).click();
  await expect(menu).not.toHaveAttribute("open");
  await expect(page).toHaveURL("/skills");
});
