import { beforeEach, expect, test, vi } from "vitest";
import { apiGet } from "./client";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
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
