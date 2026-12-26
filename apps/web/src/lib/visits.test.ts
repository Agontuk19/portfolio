import { expect, test } from "vitest";
import { deviceOf, isBot, sourceOf } from "./visits";

test.each([
  ["", "direct"],
  ["not an address", "direct"],
  ["https://site.test/projects", "internal"],
  ["https://www.linkedin.com/feed/", "linkedin"],
  ["https://lnkd.in/x", "linkedin"],
  ["https://l.facebook.com/l.php?u=x", "facebook"],
  ["https://github.com/someone", "github"],
  ["https://www.google.com.bd/", "search"],
  ["https://duckduckgo.com/", "search"],
  ["https://www.instagram.com/", "social"],
  ["https://t.co/abc", "social"],
  ["android-app://com.linkedin.android/", "linkedin"],
  ["https://example.org/list", "other"],
  // Ends like a known name, but belongs to someone else.
  ["https://notgithub.com/", "other"],
  ["https://google.com.evil.test/", "other"],
])("%s is %s", (referrer, source) => {
  expect(sourceOf(referrer, "site.test:3000")).toBe(source);
});

test.each([
  ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148", "phone"],
  ["Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/143.0 Mobile Safari/537.36", "phone"],
  ["Mozilla/5.0 (Linux; Android 15; SM-X910) Chrome/143.0 Safari/537.36", "tablet"],
  ["Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X) Mobile/15E148", "tablet"],
  ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15", "computer"],
])("%s is a %s", (agent, device) => {
  expect(deviceOf(agent)).toBe(device);
});

test("programs that name themselves are not visitors", () => {
  expect(isBot("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
  expect(isBot("")).toBe(true);
  expect(isBot("Mozilla/5.0 (Windows NT 10.0) Chrome/143.0 Safari/537.36")).toBe(false);
});
