import { expect, test } from "vitest";
import { readEnv, readRelease } from "./env";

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
