import { beforeEach, expect, test, vi } from "vitest";
import { apiGet } from "./client";

const getToken = vi.hoisted(() => vi.fn<() => Promise<string>>());
vi.mock("@vercel/oidc", () => ({ getVercelOidcToken: getToken }));

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  getToken.mockReset().mockResolvedValue("signed-token");
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("API_BASE_URL", "http://api.test/");
});

test("returns the body of a successful response", async () => {
  fetchMock.mockResolvedValue(Response.json({ status: "ok" }));

  await expect(apiGet("/health/ready")).resolves.toEqual({ status: "ok" });
  expect(fetchMock.mock.calls[0]?.[0]).toBe("http://api.test/health/ready");
});

test("exposes the code of a problem response", async () => {
  fetchMock.mockResolvedValue(Response.json({ code: "unavailable" }, { status: 503 }));

  await expect(apiGet("/health/ready")).rejects.toMatchObject({ status: 503, code: "unavailable" });
});

test("handles an error that did not come from the API", async () => {
  fetchMock.mockResolvedValue(new Response("<html>", { status: 502 }));

  await expect(apiGet("/health/ready")).rejects.toMatchObject({ code: "unexpected_response" });
});

test("reports an unreachable backend", async () => {
  fetchMock.mockRejectedValue(new TypeError("fetch failed"));

  await expect(apiGet("/health/ready")).rejects.toMatchObject({
    status: null,
    code: "unreachable",
  });
});

test("retries once after a failed connection", async () => {
  fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
  fetchMock.mockResolvedValueOnce(Response.json({ status: "ok" }));

  await expect(apiGet("/health/ready")).resolves.toEqual({ status: "ok" });
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test("does not retry an error the API returned", async () => {
  fetchMock.mockResolvedValue(Response.json({ code: "unavailable" }, { status: 503 }));

  await expect(apiGet("/health/ready")).rejects.toMatchObject({ status: 503 });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test("sends no identity over plain HTTP", async () => {
  fetchMock.mockResolvedValue(Response.json({ status: "ok" }));

  await apiGet("/health/ready");

  expect(getToken).not.toHaveBeenCalled();
  expect(fetchMock.mock.calls[0]?.[1]?.headers).toEqual({});
});

test("proves its identity to a protected API", async () => {
  vi.stubEnv("API_BASE_URL", "https://api.test");
  fetchMock.mockResolvedValue(Response.json({ status: "ok" }));

  await apiGet("/health/ready");

  expect(fetchMock.mock.calls[0]?.[1]?.headers).toEqual({
    "x-vercel-trusted-oidc-idp-token": "signed-token",
  });
});

test("never calls a protected API without an identity", async () => {
  vi.stubEnv("API_BASE_URL", "https://api.test");
  getToken.mockRejectedValue(new Error("no token"));

  await expect(apiGet("/health/ready")).rejects.toMatchObject({ code: "identity_unavailable" });
  expect(fetchMock).not.toHaveBeenCalled();
});

test("treats the platform's sign-in redirect or page as an error", async () => {
  fetchMock.mockResolvedValueOnce(
    new Response(null, { status: 302, headers: { location: "https://vercel.com/sso-api" } }),
  );
  await expect(apiGet("/health/ready")).rejects.toMatchObject({
    status: 302,
    code: "unexpected_response",
  });
  expect(fetchMock.mock.calls[0]?.[1]?.redirect).toBe("manual");

  fetchMock.mockResolvedValueOnce(new Response("<html>", { status: 200 }));
  await expect(apiGet("/health/ready")).rejects.toMatchObject({
    status: 200,
    code: "unexpected_response",
  });
});
