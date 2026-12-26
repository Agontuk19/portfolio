import { expect, test } from "vitest";
import { contentSecurityPolicy, createNonce } from "./headers";

test("production allows only scripts and styles that carry the nonce", () => {
  const policy = contentSecurityPolicy("abc", false);

  expect(policy).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
  expect(policy).toContain("style-src 'self' 'nonce-abc'");
  expect(policy).toContain("default-src 'none'");
  expect(policy).toContain("frame-ancestors 'none'");
  expect(policy).not.toContain("unsafe-eval");
  expect(policy).not.toMatch(/style-src [^;]*unsafe-inline/);
});

test("development loosens only what hot reloading needs", () => {
  const policy = contentSecurityPolicy("abc", true);

  expect(policy).toContain("'unsafe-eval'");
  expect(policy).toContain("connect-src 'self' ws:");
});

test("each nonce is new and carries 128 bits", () => {
  const first = createNonce();

  expect(atob(first)).toHaveLength(16);
  expect(createNonce()).not.toBe(first);
});
