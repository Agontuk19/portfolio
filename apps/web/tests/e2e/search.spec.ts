import { type APIRequestContext, expect, test } from "@playwright/test";

// What search engines read, from the first response and without scripts.
const SITE = "https://portfolio.example";
const PAGES = ["/", "/projects", "/experience", "/skills", "/projects/example-chat-assistant"];

async function read(request: APIRequestContext, path: string) {
  const response = await request.get(path);
  const html = await response.text();
  const all = (pattern: RegExp) => [...html.matchAll(pattern)].map((match) => match[1] ?? "");
  return {
    status: response.status(),
    robots: all(/<meta name="robots" content="([^"]+)"/g),
    description: all(/<meta name="description" content="([^"]+)"/g),
    canonical: all(/<link rel="canonical" href="([^"]+)"/g),
    data: all(/<script type="application\/ld\+json">(.*?)<\/script>/g).map(
      (text) => JSON.parse(text) as Record<string, unknown>,
    ),
  };
}

test("every public page may be listed, under its own address and description", async ({
  request,
}) => {
  const pages = await Promise.all(PAGES.map((path) => read(request, path)));

  for (const [index, page] of pages.entries()) {
    expect(page.status).toBe(200);
    expect(page.robots).toEqual(["index, follow, max-image-preview:large"]);
    expect(page.canonical.map((url) => new URL(url).href)).toEqual([
      new URL(PAGES[index] ?? "", SITE).href,
    ]);
    expect(page.description).toHaveLength(1);
  }
  expect(new Set(pages.map((page) => page.description[0])).size).toBe(PAGES.length);
});

test("the home page carries Google's proof of ownership", async ({ request }) => {
  const html = await (await request.get("/")).text();

  expect(html).toContain(
    '<meta name="google-site-verification" content="synthetic-verification"/>',
  );
});

test("a filtered list counts as the full one", async ({ request }) => {
  const page = await read(request, "/projects?skill=python");

  expect(page.canonical).toEqual([`${SITE}/projects`]);
});

test("the dashboard and missing pages stay out of search results", async ({ request }) => {
  for (const path of ["/admin/sign-in", "/no-such-page", "/projects/no-such-project"]) {
    const { robots } = await read(request, path);
    expect(robots.join(), path).toContain("noindex");
  }
});

test("the home page says who the site is about", async ({ request }) => {
  const { data } = await read(request, "/");

  expect(data).toHaveLength(1);
  const graph = data[0]?.["@graph"] as { "@type": string; mainEntity?: unknown }[];
  const profile = graph.find((item) => item["@type"] === "ProfilePage");
  expect(profile?.mainEntity).toMatchObject({
    "@type": "Person",
    "@id": `${SITE}/#person`,
    name: "Sam Example",
    url: `${SITE}/`,
    sameAs: expect.arrayContaining([expect.stringMatching(/^https:/)]),
  });
});

test("a project is credited to the owner", async ({ request }) => {
  const { data } = await read(request, "/projects/example-chat-assistant");

  expect(data[0]).toMatchObject({
    "@type": "CreativeWork",
    url: `${SITE}/projects/example-chat-assistant`,
    author: { "@id": `${SITE}/#person`, name: "Sam Example" },
  });
});

test("the sitemap lists every public page and no draft, and the robots file leads to it", async ({
  request,
}) => {
  const robots = await (await request.get("/robots.txt")).text();
  const sitemap = await request.get("/sitemap.xml");
  const listed = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    ([, url]) => new URL(url ?? "").pathname,
  );

  expect(robots).toContain("Allow: /");
  expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  expect(listed).toEqual(expect.arrayContaining(PAGES));
  expect(listed.join()).not.toMatch(/admin|example-draft/);
  for (const path of listed) expect((await request.get(path)).status(), path).toBe(200);
});

test("images may be listed, but the résumé only through the site", async ({ page, request }) => {
  await page.goto("/");
  const robots = async (address: string | null) =>
    (await request.get(address ?? "")).headers()["x-robots-tag"];

  const image = page.locator('main img[src^="/media/"]').first();
  expect(await robots(await image.getAttribute("src"))).toBeUndefined();
  const resume = page.locator('a[href^="/media/"]').first();
  expect(await robots(await resume.getAttribute("href"))).toBe("noindex");
});
