import { createHmac } from "node:crypto";
import { deflateSync } from "node:zlib";
import { expect, test, type Page } from "@playwright/test";

// The synthetic account from apps/api/tests/prepare_e2e_database.py, and the published
// development secret, which deployed environments refuse.
const EMAIL = "owner@example.test";
const PASSWORD = "synthetic owner passphrase";
const SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";

function totp(): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = Array.from(SECRET, (c) => alphabet.indexOf(c).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const digest = createHmac("sha1", key).update(counter).digest();
  const offset = (digest.at(-1) ?? 0) & 15;
  const number = (digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return String(number).padStart(6, "0");
}

/** A plain black PNG of the given size. Zeros also mark each row as unfiltered. */
function picture(width: number, height: number): Buffer {
  const crc = (data: Buffer) => {
    let value = 0xffffffff;
    for (const byte of data) {
      value ^= byte;
      for (let i = 0; i < 8; i++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
    }
    return (value ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const size = Buffer.alloc(4);
    size.writeUInt32BE(data.length);
    const check = Buffer.alloc(4);
    check.writeUInt32BE(crc(body));
    return Buffer.concat([size, body, check]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // Bits per channel. The remaining zeros mean grayscale, not interlaced.
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.alloc((width + 1) * height))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

async function signIn(page: Page, password: string, code: string) {
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(password);
  // The sixth digit sends the form.
  await page.getByLabel(/Code/).fill(code);
}

test("strangers reach nothing", async ({ page, request }) => {
  for (const path of [
    "/admin",
    "/admin/projects",
    "/admin/projects/new",
    "/admin/about",
    "/admin/experience",
    "/admin/experience/new",
    "/admin/research",
    "/admin/skills",
    "/admin/images",
    "/admin/password",
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL("/admin/sign-in");
  }
  // Not even a cookie that could never have come from here causes an error.
  for (const cookie of ["session=é", "session=x", `session=${"a".repeat(43)}`]) {
    const response = await request.get("/admin/images", { headers: { cookie } });
    expect(response.status()).toBe(200);
    expect(await response.text()).toContain("/admin/sign-in");
  }
  const upload = { multipart: { alt_text: "" } };
  expect((await request.post("/api/admin/media", upload)).status()).toBe(403);
  const origin = { origin: "http://localhost:3100" };
  expect((await request.post("/api/admin/media", { ...upload, headers: origin })).status()).toBe(
    401,
  );
});

test("the sign-in form works without motion, and can show the password", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("http://localhost:3100/admin/sign-in");
  await page.getByLabel("Password", { exact: true }).fill("visible");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "text");
  await page.getByLabel(/Code/).fill("12 34ab5");
  await expect(page.getByLabel(/Code/)).toHaveValue("12345");
  // An incomplete code is never sent.
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").first()).toBeEmpty();
  await context.close();
});

test("the owner publishes, changes, hides and deletes a project", async ({ page, browser }) => {
  // Longer than a code lasts, because the password step has to wait for a new one.
  test.setTimeout(120_000);
  // One sign-in for the whole story, because each code works only once.
  await page.goto("/admin/projects");
  await signIn(page, "wrong", "000000");
  await expect(page.getByRole("alert").first()).toContainText("wait 15 minutes");
  await expect(page.getByLabel("Email")).toHaveValue(EMAIL);
  await expect(page.getByLabel(/Code/)).toHaveValue("");
  const signInCode = totp();
  await signIn(page, PASSWORD, signInCode);
  await expect(page).toHaveURL("/admin");
  const cookie = (await page.context().cookies()).find(({ name }) => name === "session");
  if (!cookie) throw new Error("There is no session cookie.");
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Strict" });

  const visitor = await (await browser.newContext()).newPage();
  const address = "http://localhost:3100/projects/dashboard-story";

  await test.step("a visit shows in the overview, the owner's own does not", async () => {
    // The other tests visit too, so only the change is known.
    const chart = page.getByRole("slider", { name: "Visitors over time" });
    const viewsToday = async () => {
      await page.goto("/admin?days=7");
      await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
      if ((await chart.count()) === 0) return 0;
      const words = await chart.getAttribute("aria-valuetext");
      return Number(/([\d,]+) views?$/.exec(words ?? "")?.[1]);
    };
    const before = await viewsToday();
    const counted = visitor.waitForResponse("**/api/page-views");
    await visitor.goto("http://localhost:3100/skills");
    expect((await counted).status()).toBe(204);
    const ignored = page.waitForResponse("**/api/page-views");
    await page.goto("/skills");
    await ignored;
    expect(await viewsToday()).toBe(before + 1);
    await expect(page.getByRole("region", { name: "Most viewed" })).toContainText("Skills");
    const today = await chart.getAttribute("aria-valuetext");
    await chart.press("ArrowLeft");
    await expect(chart).not.toHaveAttribute("aria-valuetext", today ?? "");
    await expect(page.getByRole("region", { name: "Under the hood" })).toContainText("of 1 GB");
    await expect(page.getByRole("region", { name: "Recent activity" })).toContainText("Signed in");
    await page.getByRole("link", { name: "Projects", exact: true }).click();
    await expect(page).toHaveURL("/admin/projects");
  });

  await test.step("a cover leans towards the mouse", async () => {
    const card = page.locator(".tilt-area").first();
    // The link over the card once kept the mouse from the cover.
    await card.getByRole("link").hover();
    await expect(card.locator(".tilt")).toHaveCSS("transform", /matrix3d/);
  });

  await test.step("choose a cover and see how it fits", async () => {
    await page.getByRole("link", { name: "New project" }).click();
    await page.getByLabel("Title").fill("Dashboard story");
    await page.getByLabel("Summary").fill("Written in the dashboard.");
    await page.getByLabel("Area").fill("Example area/One");
    const file = page.locator("input[type=file]");
    await file.setInputFiles({
      name: "a.png",
      mimeType: "image/png",
      buffer: picture(1200, 1200),
    });
    await expect(page.getByRole("dialog")).toContainText("cut off the top and bottom, 53%");
    await file.setInputFiles({ name: "b.png", mimeType: "image/png", buffer: picture(954, 450) });
    await expect(page.getByRole("dialog")).toContainText("Nothing is cut off");
    await page.getByLabel(/Describe the image/).fill("A plain cover");
    await page.getByRole("button", { name: "Use this cover" }).click();
    await expect(page.getByRole("main").getByAltText("A plain cover")).toBeVisible();
  });

  await test.step("a draft stays private", async () => {
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText("Draft saved.")).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/projects\/[0-9a-f-]{36}$/);
    expect((await visitor.goto(address))?.status()).toBe(404);
  });

  await test.step("publishing and later changes show at once", async () => {
    await page.getByRole("button", { name: "Publish" }).click();
    await expect(page.getByText("Visitors can see it now.")).toBeVisible();
    await visitor.goto(address);
    await expect(visitor.getByRole("heading", { level: 1 })).toHaveText("Dashboard story");

    await expect(page.getByLabel("Web address")).not.toBeEditable();
    await page.getByLabel("Title").fill("Dashboard story, revised");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("The live page is updated.")).toBeVisible();
    await visitor.reload();
    await expect(visitor.getByRole("heading", { level: 1 })).toHaveText("Dashboard story, revised");
  });

  await test.step("a mistake is explained beside its field", async () => {
    await page.getByLabel("Live demo link").fill("http://example.test");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByLabel("Live demo link")).toHaveAttribute("aria-invalid", "true");
    await page.getByLabel("Live demo link").fill("");
  });

  await test.step("everything fits on a phone", async () => {
    const editor = page.url();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("The live page is updated.")).toBeVisible();
    await page.setViewportSize({ width: 360, height: 740 });
    for (const path of ["/admin", "/admin/projects", editor]) {
      await page.goto(path);
      const spare = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(spare).toBeLessThanOrEqual(0);
    }
    await page.getByRole("button", { name: "Preview" }).click();
    await expect(page.getByRole("region", { name: "Preview" })).toBeVisible();
    await page.getByRole("button", { name: "Write" }).click();
  });

  await test.step("hiding and deleting take it off the site", async () => {
    await page.getByRole("button", { name: "Hide from visitors" }).click();
    await expect(page.getByText("Hidden from visitors.")).toBeVisible();
    expect((await visitor.goto(address))?.status()).toBe(404);
    await page.getByRole("button", { name: "Delete project" }).click();
    await page.getByRole("button", { name: "Delete for good" }).click();
    await expect(page).toHaveURL("/admin/projects");
    await expect(page.getByRole("link", { name: /Dashboard story/ })).toHaveCount(0);
  });

  const home = "http://localhost:3100/";
  const menu = page.getByRole("navigation", { name: "Dashboard" });
  const save = async () => {
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("The live page is updated.")).toBeVisible();
  };

  await test.step("the menu follows the website's order, and the site opens apart", async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(menu.getByRole("link")).toHaveText([
      "Overview",
      "About",
      "Experience",
      "Projects",
      "Research",
      "Skills",
    ]);
    await expect(page.getByRole("link", { name: /View site/ })).toHaveAttribute("target", "_blank");
  });

  await test.step("the about text changes, and its parts stay", async () => {
    await menu.getByRole("link", { name: "About" }).click();
    await page.getByLabel("Opening").fill("An opening from the dashboard.");
    // Leaving would lose the changes, so it asks. Dismissing stays here.
    page.once("dialog", (dialog) => void dialog.dismiss());
    await menu.getByRole("link", { name: "Skills" }).click();
    await expect(page.getByLabel("Opening")).toHaveValue("An opening from the dashboard.");
    // Each part has a drawing on the site, so it cannot be emptied, added or removed.
    await expect(page.getByRole("button", { name: /^(Add|Remove|Move)/ })).toHaveCount(0);
    const heading = page.getByLabel("Heading").last();
    await heading.fill(" ");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Every part needs some text.")).toBeVisible();
    await expect(heading).toHaveAttribute("aria-invalid", "true");
    await heading.fill("A renamed facet");
    // The preview shows the whole section, inside its frame.
    const preview = page.getByRole("region", { name: "Preview" });
    const frame = await preview.boundingBox();
    const quote = await preview.locator("figure").boundingBox();
    expect(quote && frame && quote.x + quote.width <= frame.x + frame.width).toBe(true);
    await save();
    await visitor.goto(home);
    const about = visitor.locator("#about");
    await expect(about).toContainText("An opening from the dashboard.");
    await expect(about.getByRole("heading", { level: 3 }).last()).toHaveText("A renamed facet");
  });

  await test.step("the research changes its words", async () => {
    await menu.getByRole("link", { name: "Research" }).click();
    await expect(page.getByLabel("Name")).toBeVisible();
    await expect(page.getByRole("button", { name: /^(Add|Remove|Move)/ })).toHaveCount(0);
    await page.getByLabel("Name").fill("");
    await page.getByLabel("What it studies").fill("");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByLabel("Name")).toHaveAttribute("aria-invalid", "true");
    await page.getByLabel("Name").fill("SecondNet");
    await page.getByLabel("What it studies").fill("A second made-up study");
    await save();
    await visitor.goto(home);
    await expect(visitor.locator("#research")).toContainText("SecondNet");
  });

  await test.step("skills are added, moved and dragged", async () => {
    // Both ends of the drag must be in view: scrolling during it would pick up another skill.
    await page.setViewportSize({ width: 1440, height: 1800 });
    await menu.getByRole("link", { name: "Skills" }).click();
    await page.getByLabel("Add a skill to Languages").fill("Rust");
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "Rust", exact: true }).click();
    await page.getByRole("combobox", { name: "Group" }).selectOption({ label: "Tools" });
    const git = page.getByRole("button", { name: "Git", exact: true });
    await git.dragTo(page.getByRole("button", { name: "PyTorch", exact: true }));
    // Dropped on a skill, it takes that place.
    const machineLearning = page.getByRole("listitem").filter({ has: page.getByText("PyTorch") });
    await expect(machineLearning.locator("[draggable=true]").first()).toHaveText("Git");
    await save();
    await visitor.goto(home);
    const skills = visitor.locator("#skills");
    await expect(skills.getByRole("list", { name: "Tools skills" })).toContainText("Rust");
    await expect(skills.getByRole("list", { name: "Machine learning skills" })).toContainText(
      "Git",
    );
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  await test.step("a role with an event and a photo is added and deleted", async () => {
    await menu.getByRole("link", { name: "Experience" }).click();
    await page.getByRole("link", { name: "New role" }).click();
    await page.getByLabel("Role", { exact: true }).fill("Dashboard Tester");
    await page.getByRole("combobox", { name: "Kind" }).selectOption("internship");
    // Longer than a phone is wide, and without a place to break.
    await page.getByLabel("Organization").fill("Laboratory".repeat(12));
    await page.getByRole("button", { name: "Add to the site" }).click();
    await expect(page.getByLabel("Started")).toHaveAttribute("aria-invalid", "true");
    await page.getByLabel("Started").fill("2026-02-01");
    await page.getByRole("button", { name: "Add an event" }).click();
    await page.getByLabel("Event", { exact: true }).fill("Demo day");
    await page.getByRole("combobox", { name: "Kind" }).last().fill("Talk");
    await page.locator("input[type=file]").setInputFiles({
      name: "p.png",
      mimeType: "image/png",
      buffer: picture(600, 400),
    });
    await page.getByLabel(/Describe the photo/).fill("A plain photo");
    await page.getByRole("dialog").getByRole("button", { name: "Add photo" }).click();
    await expect(page.getByRole("main").getByAltText("A plain photo")).toBeVisible();
    await page.getByRole("button", { name: "Add to the site" }).click();
    await expect(page).toHaveURL(/\/admin\/experience\/[0-9a-f-]{36}$/);
    await expect(page.getByText("The live page is updated.")).toBeVisible();
    await visitor.goto(`${home}experience`);
    await expect(visitor.getByRole("heading", { name: "Professional" })).toBeVisible();
    await expect(visitor.getByRole("button", { name: /Demo day/ })).toBeVisible();
    await visitor.setViewportSize({ width: 360, height: 740 });
    for (const address of [`${home}experience`, home]) {
      await visitor.goto(address);
      const cut = await visitor
        .getByText("LaboratoryLaboratory")
        .evaluate((name) => name.getBoundingClientRect().right > window.innerWidth);
      expect(cut, address).toBe(false);
    }
  });

  await test.step("every section fits on a phone", async () => {
    const editor = page.url();
    await page.setViewportSize({ width: 360, height: 740 });
    for (const path of [
      "/admin/about",
      "/admin/experience",
      "/admin/research",
      "/admin/skills",
      "/admin/images",
      "/admin/password",
      editor,
    ]) {
      await page.goto(path);
      const spare = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(spare, path).toBeLessThanOrEqual(0);
    }
    await page.getByRole("button", { name: "Delete role" }).click();
    await page.getByRole("button", { name: "Delete for good" }).click();
    await expect(page).toHaveURL("/admin/experience");
    await expect(page.getByRole("link", { name: "Dashboard Tester" })).toHaveCount(0);
  });

  await test.step("the images page describes and deletes, but never what is in use", async () => {
    await page.getByRole("button", { name: "More" }).click();
    await page.getByRole("link", { name: "Images" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Images" })).toBeVisible();
    const files = page.getByRole("main").getByRole("listitem");
    const used = files.filter({ hasText: "Used by" }).first();
    await used.getByRole("button").click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("button", { name: "Delete" })).toHaveCount(0);
    await dialog.getByRole("button", { name: "Close" }).click();

    // The photo of the deleted role is still stored.
    const photo = files.filter({ has: page.getByAltText("A plain photo") });
    await photo.getByRole("button").click();
    await dialog.getByLabel(/Description/).fill("Described again");
    await dialog.getByRole("button", { name: "Save description" }).click();
    await expect(dialog).toBeHidden();
    const renamed = files.filter({ has: page.getByAltText("Described again") });
    await renamed.getByRole("button").click();
    await dialog.getByRole("button", { name: "Delete" }).click();
    await dialog.getByRole("button", { name: "Delete for good" }).click();
    await expect(dialog).toBeHidden();
    await expect(renamed).toHaveCount(0);
  });

  await test.step("a new password needs the old one and a new code", async () => {
    await page.getByRole("button", { name: "More" }).click();
    await page.getByRole("link", { name: "Password" }).click();
    const change = page.getByRole("button", { name: "Change password" });
    const fill = async (current: string, next: string, code: string) => {
      await page.getByLabel("Current password").fill(current);
      await page.getByLabel("New password", { exact: true }).fill(next);
      await page.getByLabel("New password again").fill(next);
      await page.getByLabel(/Code/).fill(code);
    };
    await fill(PASSWORD, "too short", "000000");
    await change.click();
    await expect(page.getByLabel("New password", { exact: true })).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await fill("wrong", PASSWORD, "000000");
    await change.click();
    await expect(page.getByText("The current password or the code is wrong.")).toBeVisible();
    // Keeps the same password, so that a repeated run can still sign in. Codes count only once.
    await expect.poll(totp, { timeout: 31_000, intervals: [500] }).not.toBe(signInCode);
    await fill(PASSWORD, PASSWORD, totp());
    await change.click();
    await expect(page.getByText("Password changed.")).toBeVisible();
    await page.goto("/admin");
    await expect(page.getByRole("region", { name: "Recent activity" })).toContainText(
      "Password changed",
    );
  });

  await test.step("signing out ends the session", async () => {
    await page.getByRole("button", { name: "More" }).click();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL("/admin/sign-in");
    await page.context().addCookies([cookie]);
    await page.goto("/admin/projects");
    await expect(page).toHaveURL("/admin/sign-in");
  });
});
