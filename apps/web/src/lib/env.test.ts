import { expect, test } from "vitest";
import { readEnv, readGoogleVerification, readRelease, readSiteUrl } from "./env";

test.each([undefined, "", "localhost:8000", "ftp://api.test"])("rejects %j", (value) => {
  expect(() => readEnv({ API_BASE_URL: value })).toThrow("API_BASE_URL");
});

test("removes a trailing slash", () => {
  expect(readEnv({ API_BASE_URL: "https://api.test/" }).apiBaseUrl).toBe("https://api.test");
});

test("requires https when deployed", () => {
  expect(() => readEnv({ API_BASE_URL: "http://api.test", VERCEL: "1" })).toThrow("https");
  expect(readEnv({ API_BASE_URL: "https://api.test", VERCEL: "1" }).apiNeedsIdentity).toBe(true);
});

test("reports the release only when the platform provides it", () => {
  expect(readRelease({ VERCEL_GIT_COMMIT_SHA: "abc123" })).toBe("abc123");
  expect(readRelease({})).toBeUndefined();
});

test("leaves GitHub out when neither variable is set", () => {
  expect(readEnv({ API_BASE_URL: "https://api.test" }).github).toBeUndefined();
});

test("reads the GitHub account and token together", () => {
  const env = readEnv({ API_BASE_URL: "https://api.test", GITHUB_LOGIN: "a-b", GITHUB_TOKEN: "t" });

  expect(env.github).toEqual({ login: "a-b", token: "t" });
});

test.each([
  [{ GITHUB_LOGIN: "someone" }, "both"],
  [{ GITHUB_TOKEN: "t" }, "both"],
  [{ GITHUB_LOGIN: "two--hyphens", GITHUB_TOKEN: "t" }, "account name"],
  [{ GITHUB_LOGIN: "../etc", GITHUB_TOKEN: "t" }, "account name"],
])("rejects incomplete or invalid GitHub settings %j", (github, message) => {
  expect(() => readEnv({ API_BASE_URL: "https://api.test", ...github })).toThrow(message);
});

test("has a public address only on the live site", () => {
  const host = { VERCEL_PROJECT_PRODUCTION_URL: "portfolio.example" };

  expect(readSiteUrl({ ...host, VERCEL_ENV: "production" })).toBe("https://portfolio.example");
  expect(readSiteUrl({ ...host, VERCEL_ENV: "preview" })).toBeUndefined();
  expect(readSiteUrl(host)).toBeUndefined();
  expect(readSiteUrl({ VERCEL_ENV: "production" })).toBeUndefined();
});

test.each([
  ["abc_123-x", "abc_123-x"],
  [' <meta name="google-site-verification" content="abc_123-x" /> ', "abc_123-x"],
  ["", undefined],
  [undefined, undefined],
])("reads Google's verification from %j", (value, expected) => {
  expect(readGoogleVerification({ GOOGLE_SITE_VERIFICATION: value })).toBe(expected);
});
