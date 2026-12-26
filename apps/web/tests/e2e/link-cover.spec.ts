import { expect, test } from "@playwright/test";

// Messengers and social networks read these from the first response, without scripts.
for (const path of ["/", "/projects", "/skills"]) {
  test(`a shared link to ${path} carries the cover`, async ({ request }) => {
    const html = await (await request.get(path)).text();
    const content = (name: string) =>
      new RegExp(`<meta (?:property|name)="${name}" content="([^"]+)"`).exec(html)?.[1];

    expect(content("og:title")).toBeTruthy();
    expect(content("og:description")).toBeTruthy();
    expect(content("twitter:card")).toBe("summary_large_image");
    expect(content("og:image")).toContain("/opengraph-image");
  });
}

test("the cover is a picture small enough for every messenger", async ({ request }) => {
  const response = await request.get("/opengraph-image");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("image/png");
  expect(response.headers()["cache-control"]).toContain("max-age=3600");
  const picture = await response.body();
  expect([picture.readUInt32BE(16), picture.readUInt32BE(20)]).toEqual([1200, 630]);
  // WhatsApp leaves out larger ones.
  expect(picture.length).toBeLessThan(300_000);
});
