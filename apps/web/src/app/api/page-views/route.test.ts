import { beforeEach, expect, test, vi } from "vitest";
import { ApiError, apiCall } from "@/lib/api/client";
import { readSessionToken } from "@/lib/auth/session";
import { POST } from "./route";

vi.mock("@/lib/auth/session", () => ({ readSessionToken: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({
  ...(await original<typeof import("@/lib/api/client")>()),
  apiCall: vi.fn(),
}));

const PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148";

function request(headers: Record<string, string> = {}, body?: string): Request {
  return {
    headers: new Headers({
      origin: "https://site.test",
      host: "site.test",
      "user-agent": PHONE,
      "x-forwarded-for": "192.0.2.1",
      "x-vercel-ip-country": "BD",
      ...headers,
    }),
    text: () =>
      Promise.resolve(
        body ?? JSON.stringify({ path: "/", referrer: "https://www.linkedin.com/in/someone" }),
      ),
  } as Request;
}

beforeEach(() => {
  vi.mocked(apiCall).mockReset().mockResolvedValue(undefined);
  vi.mocked(readSessionToken).mockReset().mockResolvedValue(undefined);
});

test("reports a view without the address it came from", async () => {
  expect((await POST(request())).status).toBe(204);

  expect(vi.mocked(apiCall)).toHaveBeenCalledExactlyOnceWith("post", "/api/v1/page-views", {
    body: { path: "/", source_type: "linkedin", device: "phone", country: "BD" },
    headers: { "x-client-ip": "192.0.2.1", "x-client-agent": PHONE },
  });
});

test.each([
  ["another site", { origin: "https://evil.test" }, undefined],
  ["a program", { "user-agent": "Googlebot/2.1" }, undefined],
  ["a broken report", {}, "{"],
  ["a report without a page", {}, "{}"],
  ["an enormous report", {}, JSON.stringify({ path: "/", referrer: "x".repeat(5000) })],
])("ignores %s", async (_, headers, body) => {
  expect((await POST(request(headers, body))).status).toBe(204);
  expect(apiCall).not.toHaveBeenCalled();
});

test("ignores the signed-in owner", async () => {
  vi.mocked(readSessionToken).mockResolvedValue("token");

  await POST(request());

  expect(apiCall).not.toHaveBeenCalled();
});

test("an API that is away never disturbs the visitor", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.mocked(apiCall).mockRejectedValue(new ApiError(null, "unreachable"));

  expect((await POST(request())).status).toBe(204);
  expect(log).toHaveBeenCalledOnce();
});
