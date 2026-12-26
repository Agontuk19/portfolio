import { beforeEach, expect, test, vi } from "vitest";
import { apiCall, apiGet, apiPath, isNotFound } from "./client";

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

test("fills and encodes path parameters", () => {
  expect(apiPath("/api/v1/projects/{slug}", { path: { slug: "a b/c" } })).toBe(
    "/api/v1/projects/a%20b%2Fc",
  );
});

test("leaves out query parameters without a value", () => {
  expect(
    apiPath("/api/v1/projects", { query: { featured: true, skill: undefined, page: 2 } }),
  ).toBe("/api/v1/projects?featured=true&page=2");
  expect(apiPath("/api/v1/projects")).toBe("/api/v1/projects");
});

test("recognizes a missing resource, and only that", async () => {
  fetchMock.mockResolvedValueOnce(Response.json({ code: "not_found" }, { status: 404 }));
  const missing = await apiGet("/api/v1/profile").catch((error: unknown) => error);
  fetchMock.mockResolvedValueOnce(Response.json({ code: "unavailable" }, { status: 503 }));
  const failed = await apiGet("/api/v1/profile").catch((error: unknown) => error);

  expect(isNotFound(missing)).toBe(true);
  expect(isNotFound(failed)).toBe(false);
});

test("sends the owner's session and body, and reads an empty answer", async () => {
  fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

  await expect(
    apiCall("put", "/api/v1/auth/password", {
      token: "t",
      body: { current_password: "a", new_password: "b", totp_code: "123456" },
    }),
  ).resolves.toBeUndefined();

  const [url, init] = fetchMock.mock.calls[0] ?? [];
  expect(url).toBe("http://api.test/api/v1/auth/password");
  expect(init).toMatchObject({ method: "PUT", cache: "no-store" });
  expect(new Headers(init?.headers).get("authorization")).toBe("Bearer t");
  expect(init?.body).toContain('"totp_code":"123456"');
});

test("never repeats a change after a failed connection", async () => {
  fetchMock.mockRejectedValue(new TypeError("fetch failed"));

  await expect(apiCall("post", "/api/v1/auth/logout", { token: "t" })).rejects.toMatchObject({
    code: "unreachable",
  });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test("exposes rejected fields and when to try again", async () => {
  fetchMock.mockResolvedValue(
    Response.json(
      { code: "validation_error", errors: [{ field: "title", message: "Too long" }, "junk"] },
      { status: 422, headers: { "retry-after": "60" } },
    ),
  );

  await expect(apiGet("/health/ready")).rejects.toMatchObject({
    fields: [{ field: "title", message: "Too long" }],
    retryAfter: 60,
  });
});
