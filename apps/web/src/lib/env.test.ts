import { expect, test } from "vitest";
import { readEnv } from "./env";

test.each([undefined, "", "localhost:8000", "ftp://api.test"])("rejects %j", (value) => {
  expect(() => readEnv({ API_BASE_URL: value })).toThrow("API_BASE_URL");
});

test("removes a trailing slash", () => {
  expect(readEnv({ API_BASE_URL: "https://api.test/" }).apiBaseUrl).toBe("https://api.test");
});
