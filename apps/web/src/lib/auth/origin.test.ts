import { expect, test } from "vitest";
import { clientAddress, isSameOrigin } from "./origin";

test.each([
  [{ origin: "https://site.test", host: "site.test" }, true],
  [{ origin: "https://site.test", host: "internal", "x-forwarded-host": "site.test" }, true],
  [{ origin: "https://evil.test", host: "site.test" }, false],
  [{ origin: "https://site.test.evil.test", host: "site.test" }, false],
  [{ origin: "null", host: "site.test" }, false],
  [{ host: "site.test" }, false],
])("%j", (headers, expected) => {
  expect(isSameOrigin(new Headers(headers))).toBe(expected);
});

test("takes the first forwarded address", () => {
  expect(clientAddress(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe(
    "203.0.113.7",
  );
  expect(clientAddress(new Headers())).toBe("127.0.0.1");
});
